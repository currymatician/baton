import Resolver from '@forge/resolver';
import { asUser, asApp, route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { buildPacket, packetToMarkdown, packetToAdf } from './packet.js';

const FIELDS = 'summary,status,priority,duedate,created,updated,assignee,reporter,description,issuelinks';
const ISSUE_KEY = /^[A-Z][A-Z0-9_]+-\d+$/;

async function jira(as, path, init) {
  const res = await as().requestJira(path, init);
  if (!res.ok) throw new Error(`Jira answered ${res.status} for ${path}`);
  return res.status === 204 ? null : res.json();
}

/**
 * Loads issue + comments. Fetching as the user first is the authorization check:
 * a user who can't see the issue gets an error before any stored note is read.
 */
async function loadPacket(issueKey, as = asUser) {
  if (!ISSUE_KEY.test(issueKey || '')) throw new Error(`"${issueKey}" is not a Jira issue key`);
  const [issue, c] = await Promise.all([
    jira(as, route`/rest/api/3/issue/${issueKey}?expand=changelog&fields=${FIELDS}`),
    jira(as, route`/rest/api/3/issue/${issueKey}/comment?orderBy=created&maxResults=100`),
  ]);
  const [note, ack, pass] = await Promise.all([
    kvs.get(`note:${issue.id}`),
    kvs.get(`ack:${issue.id}`),
    kvs.get(`pass:${issue.id}`),
  ]);
  const packet = buildPacket(issue, c.comments || [], note || null);
  return { issue, packet: { ...packet, ack: ack || null, pass: pass || null } };
}

async function me() {
  return jira(asUser, route`/rest/api/3/myself`);
}

async function saveNote(issueKey, { whereILeftOff, nextStep, gotchas }) {
  const { issue } = await loadPacket(issueKey);
  const user = await me();
  const clean = (s) => String(s || '').trim().slice(0, 1000);
  const note = {
    whereILeftOff: clean(whereILeftOff),
    nextStep: clean(nextStep),
    gotchas: clean(gotchas),
    authorId: user.accountId,
    authorName: user.displayName,
    at: new Date().toISOString(),
  };
  if (!note.whereILeftOff && !note.nextStep && !note.gotchas) throw new Error('Handoff note is empty');
  await kvs.set(`note:${issue.id}`, note);
  return note;
}

// ---------- Issue panel resolvers ----------
const resolver = new Resolver();
const keyFrom = (req) => req.context.extension.issue.key; // never trust a key from the payload here

resolver.define('getPacket', async (req) => (await loadPacket(keyFrom(req))).packet);

resolver.define('saveNote', async (req) => {
  await saveNote(keyFrom(req), req.payload || {});
  return (await loadPacket(keyFrom(req))).packet;
});

resolver.define('acknowledge', async (req) => {
  const { issue } = await loadPacket(keyFrom(req));
  const user = await me();
  await kvs.set(`ack:${issue.id}`, { byId: user.accountId, byName: user.displayName, at: new Date().toISOString() });
  return (await loadPacket(keyFrom(req))).packet;
});

export const handler = resolver.getDefinitions();

// ---------- Rovo actions (also exposed as MCP tools) ----------
const keyOf = (payload) => String(payload?.issueKey || payload?.context?.jira?.issueKey || '').trim().toUpperCase();

export async function getHandoffPacket(payload) {
  const { packet } = await loadPacket(keyOf(payload));
  return { markdown: packetToMarkdown(packet, { max: 5 }), risk: packet.risk, nextSteps: packet.nextSteps };
}

export async function recordHandoffNote(payload) {
  const note = await saveNote(keyOf(payload), payload);
  return `Saved handoff note on ${keyOf(payload)} as ${note.authorName}. The next owner will see it in the Baton panel.`;
}

export async function suggestNewOwner(payload) {
  const { packet } = await loadPacket(keyOf(payload));
  const candidates = packet.people
    .filter((p) => p.id !== packet.assignee?.id && !p.roles.includes('Previous owner'))
    .slice(0, 3)
    .map((p) => ({ name: p.name, accountId: p.id, why: p.roles.join(', ') || `${p.comments} comments, ${p.edits} edits` }));
  return candidates.length
    ? { issueKey: packet.key, candidates }
    : { issueKey: packet.key, candidates: [], hint: 'Nobody besides the current/previous owner has touched this issue. Pick a teammate and have them read the packet.' };
}

export async function listMyHandoffs() {
  const res = await jira(asUser, route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jql: 'assignee = currentUser() AND statusCategory != Done ORDER BY priority DESC, updated DESC',
      maxResults: 15,
      fields: ['summary'],
    }),
  });
  // ponytail: one packet per issue (2 calls each), capped at 15; batch via bulk changelog API if users have hundreds
  const rows = await Promise.all(
    (res.issues || []).map(async (i) => {
      try {
        const { packet } = await loadPacket(i.key);
        return { key: i.key, summary: packet.summary, risk: packet.risk.score, level: packet.risk.level, why: packet.risk.reasons.slice(0, 3), hasNote: !!packet.note };
      } catch (e) {
        return { key: i.key, error: e.message };
      }
    })
  );
  rows.sort((a, b) => (b.risk || 0) - (a.risk || 0));
  return { count: rows.length, issues: rows };
}

// ---------- Trigger: assignee changed ----------
function assigneeChange(event) {
  const items = event.changelog?.items || (event.changelog ? [event.changelog] : []);
  const it = items.find((x) => !x.field || x.field === 'assignee' || x.fieldId === 'assignee');
  return it ? { from: it.from || null, to: it.to || null, fromName: it.fromString || null } : null;
}

export async function onAssigned(event) {
  const change = assigneeChange(event);
  if (!change?.from || !change?.to || change.from === change.to) return; // first assignment or unassign: not a handoff
  const key = event.issue?.key;
  const { issue, packet } = await loadPacket(key, asApp);
  await kvs.set(`pass:${issue.id}`, { fromId: change.from, toId: change.to, fromName: change.fromName, at: new Date().toISOString() });
  await kvs.delete(`ack:${issue.id}`);
  const quiet = packet.risk.level === 'low' && !packet.decisions.length && !packet.openQuestions.length;
  if (quiet) return; // nothing worth a comment: keep Jira noise down
  const fromName = change.fromName || packet.people.find((p) => p.id === change.from)?.name;
  await jira(asApp, route`/rest/api/3/issue/${key}/comment`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: packetToAdf(packet, { toId: change.to, fromName }) }),
  });
}
