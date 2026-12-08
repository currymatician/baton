// Pure handoff-packet logic. No Forge imports: everything here is unit-tested in test/packet.test.js.

const DAY = 86400000;

/** Flatten Atlassian Document Format (or a plain string) to text; collect @mentions. */
export function adfToText(node, mentions = []) {
  if (node == null) return { text: '', mentions };
  if (typeof node === 'string') return { text: node, mentions };
  const parts = [];
  const walk = (n) => {
    if (!n) return;
    if (n.type === 'text') parts.push(n.text || '');
    else if (n.type === 'mention') {
      mentions.push(n.attrs?.id);
      parts.push(n.attrs?.text || '@someone');
    } else if (n.type === 'hardBreak') parts.push('\n');
    else if (n.type === 'inlineCard' || n.type === 'blockCard') parts.push(n.attrs?.url || '');
    (n.content || []).forEach(walk);
    if (['paragraph', 'heading', 'listItem', 'codeBlock', 'blockquote'].includes(n.type)) parts.push('\n');
  };
  walk(node);
  return { text: parts.join('').replace(/\n{2,}/g, '\n').trim(), mentions: mentions.filter(Boolean) };
}

const DECISION = /\b(decided|decision|we agreed|agreed (to|on|that)|we('| wi)ll go with|let'?s go with|going with|settled on|approved|final call|conclusion:|resolution:|we chose|chosen approach)\b/i;
const BLOCKER = /\b(blocked|blocker|blocking|waiting (on|for)|depends on|can'?t (proceed|continue|move)|stuck on|on hold)\b/i;
const QUESTION = /\?\s*$|\?\s|\b(can you|could you|does anyone|do we|should we|is it ok|any idea|thoughts\?)\b/i;
const HANDOFF = /\b(where i left off|next step|handoff|hand(ing)? over|todo:|to do:|left to do|remaining work)\b/i;

/** Tag a comment's text. A comment can carry several tags. */
export function classify(text) {
  const tags = [];
  if (DECISION.test(text)) tags.push('decision');
  if (BLOCKER.test(text)) tags.push('blocker');
  if (QUESTION.test(text)) tags.push('question');
  if (HANDOFF.test(text)) tags.push('handoff');
  return tags;
}

/** First sentence-ish snippet that carries the signal, max ~180 chars. */
export function excerpt(text, re) {
  const sentences = text.split(/(?<=[.!?])\s+|\n/).map((s) => s.trim()).filter(Boolean);
  const hit = (re && sentences.find((s) => re.test(s))) || sentences[0] || '';
  return hit.length > 180 ? hit.slice(0, 177) + '…' : hit;
}

/**
 * A question is open when nobody other than the asker commented after it,
 * or when it @mentions people and none of them has commented since.
 */
export function openQuestions(comments) {
  const out = [];
  comments.forEach((c, i) => {
    if (!c.tags.includes('question')) return;
    const later = comments.slice(i + 1);
    const answered = c.mentions.length
      ? later.some((l) => c.mentions.includes(l.authorId))
      : later.some((l) => l.authorId !== c.authorId);
    if (!answered) out.push({ ...pick(c), askedOf: c.mentions, excerpt: excerpt(c.text, QUESTION) });
  });
  return out;
}

const pick = (c) => ({ id: c.id, author: c.author, authorId: c.authorId, created: c.created });

/** Normalise a Jira REST v3 issue (with expand=changelog) + its comments into plain records. */
export function normalise(issue, rawComments = []) {
  const f = issue.fields || {};
  // App comments (Baton's own handoff comment, automation) restate or echo the thread: reading them
  // would double-count decisions and make Baton look like it answered the open question.
  const comments = rawComments.filter((c) => c.author?.accountType !== 'app').map((c) => {
    const { text, mentions } = adfToText(c.body);
    return {
      id: c.id,
      author: c.author?.displayName || 'Unknown',
      authorId: c.author?.accountId,
      created: c.created,
      text,
      mentions,
      tags: classify(text),
    };
  });
  const histories = (issue.changelog?.histories || []).map((h) => ({
    author: h.author?.displayName || 'Automation',
    authorId: h.author?.accountId,
    created: h.created,
    items: (h.items || []).map((it) => ({
      field: it.field,
      from: it.from,
      to: it.to,
      fromString: it.fromString,
      toString: it.toString,
    })),
  }));
  histories.sort((a, b) => Date.parse(a.created) - Date.parse(b.created));
  comments.sort((a, b) => Date.parse(a.created) - Date.parse(b.created));
  const links = (f.issuelinks || []).map((l) => {
    const other = l.inwardIssue || l.outwardIssue;
    return {
      key: other?.key,
      summary: other?.fields?.summary,
      status: other?.fields?.status?.name,
      done: other?.fields?.status?.statusCategory?.key === 'done',
      relation: l.inwardIssue ? l.type?.inward : l.type?.outward,
    };
  });
  return {
    key: issue.key,
    summary: f.summary,
    status: f.status?.name,
    statusCategory: f.status?.statusCategory?.key,
    priority: f.priority?.name,
    due: f.duedate || null,
    created: f.created,
    updated: f.updated,
    assignee: f.assignee ? { name: f.assignee.displayName, id: f.assignee.accountId } : null,
    reporter: f.reporter ? { name: f.reporter.displayName, id: f.reporter.accountId } : null,
    description: adfToText(f.description).text,
    comments,
    histories,
    links,
  };
}

/** Everyone who touched the issue, ranked by involvement, with the role they played. */
export function people(n) {
  const map = new Map();
  const get = (id, name) => {
    if (!id) return null;
    if (!map.has(id)) map.set(id, { id, name, comments: 0, edits: 0, decisions: 0, roles: new Set(), score: 0 });
    return map.get(id);
  };
  n.comments.forEach((c) => {
    const p = get(c.authorId, c.author);
    if (!p) return;
    p.comments++;
    if (c.tags.includes('decision')) { p.decisions++; p.roles.add('Made decisions'); }
  });
  n.histories.forEach((h) => {
    const p = get(h.authorId, h.author);
    if (p) p.edits += h.items.length;
    h.items.filter((it) => it.field === 'assignee' && it.from).forEach((it) => {
      const prev = get(it.from, it.fromString || 'Previous assignee');
      prev?.roles.add('Previous owner');
    });
  });
  if (n.reporter) get(n.reporter.id, n.reporter.name).roles.add('Reporter');
  if (n.assignee) get(n.assignee.id, n.assignee.name).roles.add('Current owner');
  const list = [...map.values()].map((p) => {
    p.score = p.comments * 2 + p.edits + p.decisions * 4 + (p.roles.has('Previous owner') ? 5 : 0) + (p.roles.has('Reporter') ? 2 : 0);
    return { ...p, roles: [...p.roles] };
  });
  list.sort((a, b) => b.score - a.score);
  if (list[0] && list[0].score > 0) list[0].roles.unshift('Knows the most');
  return list;
}

const TIMELINE_FIELDS = new Set(['status', 'assignee', 'priority', 'duedate', 'resolution', 'Fix Version', 'Sprint']);

export function timeline(n) {
  const ev = [];
  n.histories.forEach((h) =>
    h.items.filter((it) => TIMELINE_FIELDS.has(it.field)).forEach((it) =>
      ev.push({ when: h.created, who: h.author, field: it.field, from: it.fromString, to: it.toString })
    )
  );
  return ev.slice(-12);
}

/** Days the issue has been in its current status. */
export function daysInStatus(n, now) {
  const last = [...n.histories].reverse().find((h) => h.items.some((it) => it.field === 'status'));
  const since = Date.parse(last?.created || n.created);
  return Math.max(0, Math.floor((now - since) / DAY));
}

/**
 * Handoff risk 0-100: how likely the next owner is to lose context.
 * Each reason is a sentence shown to the user, so the score is never a black box.
 */
export function risk(n, parts, note, now) {
  const reasons = [];
  let score = 0;
  const add = (pts, why) => { score += pts; reasons.push(why); };
  const q = parts.openQuestions.length;
  if (q) add(Math.min(30, q * 12), `${q} unanswered question${q > 1 ? 's' : ''}`);
  const b = parts.blockers.length;
  if (b) add(Math.min(25, b * 12), `${b} open blocker${b > 1 ? 's' : ''}`);
  if (!parts.decisions.length && n.comments.length >= 4) add(10, 'Long discussion, no recorded decision');
  if (!n.description || n.description.length < 40) add(10, 'Thin or missing description');
  const active = parts.people.filter((p) => p.comments + p.edits > 0);
  if (active.length === 1 && n.comments.length >= 3) add(10, 'Only one person holds the context');
  if (!note && n.comments.length >= 2) add(15, 'No handoff note from the previous owner');
  if (n.due) {
    const left = Math.floor((Date.parse(n.due) - now) / DAY);
    if (left < 0) add(15, `Overdue by ${-left} day${left === -1 ? '' : 's'}`);
    else if (left <= 3) add(10, `Due in ${left} day${left === 1 ? '' : 's'}`);
  }
  if (parts.daysInStatus >= 14 && n.statusCategory !== 'done') add(5, `Unchanged status for ${parts.daysInStatus} days`);
  score = Math.min(100, score);
  const level = score >= 50 ? 'high' : score >= 25 ? 'medium' : 'low';
  return { score, level, reasons };
}

/** Concrete next steps, most urgent first. */
export function nextSteps(n, parts, note) {
  const steps = [];
  if (note?.nextStep) steps.push(`Previous owner says: ${note.nextStep}`);
  parts.blockers.filter((x) => x.key).forEach((x) => steps.push(`Chase ${x.key} (${x.status}) — it blocks this work`));
  parts.openQuestions.slice(0, 3).forEach((x) =>
    steps.push(`Get an answer to ${x.author}'s question: "${x.excerpt}"`)
  );
  const expert = parts.people.find((p) => p.id !== n.assignee?.id && p.score > 0);
  if (expert && steps.length < 5) steps.push(`Talk to ${expert.name} first — ${expert.roles.join(', ').toLowerCase()}`);
  if (!steps.length) steps.push(n.statusCategory === 'new' ? 'Nothing in flight yet: start from the description.' : 'No loose ends found: pick up from the last update.');
  return steps.slice(0, 6);
}

/** Build the full packet from a Jira issue, its comments and an optional stored handoff note. */
export function buildPacket(issue, rawComments, note = null, now = Date.now()) {
  const n = normalise(issue, rawComments);
  const decisions = n.comments
    .filter((c) => c.tags.includes('decision'))
    .map((c) => ({ ...pick(c), excerpt: excerpt(c.text, DECISION) }));
  const blockerLinks = n.links
    .filter((l) => /blocked by|depends on/i.test(l.relation || '') && !l.done)
    .map((l) => ({ key: l.key, summary: l.summary, status: l.status, source: 'link' }));
  const linkedKeys = blockerLinks.map((l) => l.key);
  const recentBlockerComments = n.comments
    .filter((c) => c.tags.includes('blocker') && now - Date.parse(c.created) < 21 * DAY)
    .filter((c) => !linkedKeys.some((k) => c.text.includes(k))) // already listed via its issue link
    .slice(-3)
    .map((c) => ({ ...pick(c), excerpt: excerpt(c.text, BLOCKER), source: 'comment' }));
  const parts = {
    decisions: decisions.slice(-8),
    openQuestions: openQuestions(n.comments),
    blockers: [...blockerLinks, ...recentBlockerComments],
    people: people(n),
    timeline: timeline(n),
    daysInStatus: daysInStatus(n, now),
  };
  const last = n.comments[n.comments.length - 1];
  return {
    key: n.key,
    summary: n.summary,
    status: n.status,
    priority: n.priority,
    due: n.due,
    assignee: n.assignee,
    lastActivity: last ? { who: last.author, when: last.created, excerpt: excerpt(last.text) } : null,
    ...parts,
    people: parts.people.slice(0, 6),
    note,
    risk: risk(n, parts, note, now),
    nextSteps: nextSteps(n, parts, note),
    generatedAt: new Date(now).toISOString(),
  };
}

/**
 * Rank who could take an issue over. `team` = { ids: accountIds sharing a team with `ofName`, names: {id: name} }
 * from Teamwork Graph (may be empty). People who worked on the issue rank first; teammates get a boost,
 * and teammates who never touched it fill remaining slots.
 */
export function rankOwners(packet, team = { ids: [], names: {} }, max = 3) {
  const out = packet.people.filter((p) => p.id !== packet.assignee?.id && !p.roles.includes('Previous owner'));
  const same = new Set(team.ids);
  const ranked = out.map((p) => {
    const why = [...(p.roles.length ? p.roles : [`${p.comments} comments, ${p.edits} edits`])];
    if (same.has(p.id)) why.push(`same team as ${team.ofName} (Teamwork Graph)`);
    return { name: p.name, accountId: p.id, score: p.score + (same.has(p.id) ? 10 : 0), why: why.join(', ') };
  });
  const known = new Set([...packet.people.map((p) => p.id), packet.assignee?.id]);
  team.ids.filter((id) => !known.has(id)).forEach((id) =>
    ranked.push({ name: team.names[id] || 'Teammate', accountId: id, score: 1, why: `same team as ${team.ofName} (Teamwork Graph), hasn't touched this issue yet` })
  );
  return ranked.sort((a, b) => b.score - a.score).slice(0, max);
}

/** Most recent person-to-person reassignment in the changelog, or null. */
export function lastHandoff(issue) {
  const hs = [...(issue.changelog?.histories || [])].sort((a, b) => Date.parse(b.created) - Date.parse(a.created));
  for (const h of hs) {
    const it = (h.items || []).find((x) => x.field === 'assignee');
    if (!it) continue;
    return it.from && it.to && it.from !== it.to
      ? { from: it.from, to: it.to, fromName: it.fromString || null, at: h.created }
      : null; // latest assignee change wasn't a handoff
  }
  return null;
}

/** ADF comment posted when the assignee changes: @mentions the new owner so they get notified. */
export function packetToAdf(p, { toId, fromName, max = 3 }) {
  const t = (text, marks) => ({ type: 'text', text, ...(marks ? { marks } : {}) });
  const bold = [{ type: 'strong' }];
  const para = (...content) => ({ type: 'paragraph', content });
  const list = (items) => ({ type: 'bulletList', content: items.map((s) => ({ type: 'listItem', content: [para(t(s))] })) });
  const content = [
    para(t('🏃 Baton passed', bold), t(` from ${fromName || 'the previous owner'} to `), { type: 'mention', attrs: { id: toId } }, t('.')),
    para(t(`Handoff risk: ${p.risk.level.toUpperCase()} (${p.risk.score}/100)`, bold), t(p.risk.reasons.length ? ' — ' + p.risk.reasons.join('; ') : '')),
  ];
  const sec = (title, arr) => { if (arr.length) content.push(para(t(title, bold)), list(arr.slice(0, max))); };
  sec('Next steps', p.nextSteps);
  sec('Decisions already made', p.decisions.map((d) => `${d.excerpt} (${d.author})`));
  sec('Still open', p.openQuestions.map((q) => `${q.excerpt} (asked by ${q.author})`));
  content.push(para(t('Full packet in the Baton panel on this issue. Click “I’ve got it” there once you’ve read it.')));
  return { type: 'doc', version: 1, content: [{ type: 'panel', attrs: { panelType: 'info' }, content }] };
}

/** Markdown version of a packet, used for Rovo/MCP answers. */
export function packetToMarkdown(p, { max = 3 } = {}) {
  const lines = [`**Baton handoff — ${p.key}: ${p.summary}**`, `Handoff risk: **${p.risk.level.toUpperCase()}** (${p.risk.score}/100)${p.risk.reasons.length ? ' — ' + p.risk.reasons.join('; ') : ''}`];
  const sec = (title, arr, fmt) => { if (arr.length) lines.push('', `**${title}**`, ...arr.slice(0, max).map((x) => '- ' + fmt(x))); };
  if (p.note) lines.push('', `**Note from ${p.note.authorName || 'previous owner'}:** ${[p.note.whereILeftOff, p.note.gotchas && 'Watch out: ' + p.note.gotchas].filter(Boolean).join(' — ')}`);
  sec('Next steps', p.nextSteps, (s) => s);
  sec('Decisions made', p.decisions, (d) => `${d.excerpt} (${d.author})`);
  sec('Open questions', p.openQuestions, (q) => `${q.excerpt} (asked by ${q.author})`);
  sec('Blockers', p.blockers, (b) => (b.key ? `${b.key} ${b.summary || ''} [${b.status}]` : `${b.excerpt} (${b.author})`));
  sec('Who knows what', p.people, (x) => `${x.name}: ${x.roles.join(', ') || 'contributor'}`);
  return lines.join('\n');
}
