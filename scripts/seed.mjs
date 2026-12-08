// Seeds a demo story into a Jira Cloud site so Baton has real history to read.
// Usage (PowerShell):  $env:JIRA_SITE="yoursite.atlassian.net"; node scripts/seed.mjs
// Auth: JIRA_EMAIL + JIRA_TOKEN (you), optional JIRA_EMAIL_2 + JIRA_TOKEN_2 (a teammate, plays the previous owner).
// Never commit tokens; set them in your own shell.
const site = process.env.JIRA_SITE?.replace(/^https?:\/\//, '').replace(/\/$/, '');
const me = { email: process.env.JIRA_EMAIL, token: process.env.JIRA_TOKEN };
const mate = process.env.JIRA_TOKEN_2 ? { email: process.env.JIRA_EMAIL_2, token: process.env.JIRA_TOKEN_2 } : me;
if (!site || !me.email || !me.token) throw new Error('Set JIRA_SITE, JIRA_EMAIL, JIRA_TOKEN');
const PROJECT = process.env.JIRA_PROJECT || 'PAY';

async function api(who, method, path, body) {
  const res = await fetch(`https://${site}${path}`, {
    method,
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${who.email}:${who.token}`).toString('base64'),
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}
const doc = (...content) => ({ type: 'doc', version: 1, content: [{ type: 'paragraph', content }] });
const t = (text) => ({ type: 'text', text });
const mention = (u) => ({ type: 'mention', attrs: { id: u.accountId, text: '@' + u.displayName } });

const A = await api(me, 'GET', '/rest/api/3/myself');
const B = await api(mate, 'GET', '/rest/api/3/myself');
console.log(`You: ${A.displayName}. Previous owner: ${B.displayName}${A.accountId === B.accountId ? ' (same account: add JIRA_TOKEN_2 for a two-person story)' : ''}`);

let project;
try {
  project = await api(me, 'GET', `/rest/api/3/project/${PROJECT}`);
} catch {
  project = await api(me, 'POST', '/rest/api/3/project', {
    key: PROJECT, name: 'Payments', projectTypeKey: 'software', leadAccountId: A.accountId,
    projectTemplateKey: 'com.pyxis.greenhopper.jira:gh-simplified-kanban-classic',
  });
}
const meta = await api(me, 'GET', `/rest/api/3/issue/createmeta/${PROJECT}/issuetypes`);
const types = meta.issueTypes || meta.values || [];
// Names are localised (e.g. 任务/故事), so pick by hierarchy: a standard, non-subtask type, Task/Story first.
const standard = types.filter((x) => !x.subtask && (x.hierarchyLevel ?? 0) === 0);
const taskType = standard.find((x) => /task|story|任务|故事|aufgabe/i.test(x.name)) || standard[0];
if (!taskType) throw new Error(`No usable issue type in ${PROJECT}: ${JSON.stringify(types.map((x) => [x.name, x.hierarchyLevel, x.subtask]))}`);
console.log(`Project ${project.key} (id ${project.id}), issue type "${taskType.name}" (${taskType.id})`);

// A freshly created project can take a few seconds before Jira accepts issues in it.
const create = async (who, fields, tries = 10) => {
  try {
    return await api(who, 'POST', '/rest/api/3/issue', { fields: { project: { id: project.id }, issuetype: { id: taskType.id }, ...fields } });
  } catch (e) {
    if (tries <= 1 || !/-> 400 .*project/.test(e.message)) {
      const perms = await api(who, 'GET', `/rest/api/3/mypermissions?projectKey=${PROJECT}&permissions=BROWSE_PROJECTS,CREATE_ISSUES`).catch((x) => x.message);
      const p = await api(who, 'GET', `/rest/api/3/project/${PROJECT}`).catch((x) => x.message);
      console.error('Diagnostics:', JSON.stringify({ perms: perms.permissions || perms, project: p.key ? { key: p.key, id: p.id, style: p.style, type: p.projectTypeKey, archived: p.archived } : p, types: types.map((x) => [x.id, x.name, x.hierarchyLevel, x.subtask]) }));
      throw e;
    }
    await new Promise((r) => setTimeout(r, 3000));
    return create(who, fields, tries - 1);
  }
};
const due = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);

const taxonomy = await create(B, { summary: 'Payment error taxonomy', description: doc(t('Map gateway decline codes to soft/hard categories.')) });
const blocker = await create(B, { summary: 'Expose idempotency keys in gateway client', description: doc(t('Gateway client needs to accept and forward an idempotency key on charge calls.')) });
const main = await create(B, {
  summary: 'Retry failed card payments without double-charging',
  description: doc(t('When a card payment fails with a soft decline we should retry up to 3 times. Retries must be idempotent so customers are never charged twice.')),
  duedate: due,
});
await api(me, 'PUT', `/rest/api/3/issue/${main.key}/assignee`, { accountId: B.accountId });
await api(me, 'POST', '/rest/api/3/issueLink', { type: { name: 'Blocks' }, inwardIssue: { key: main.key }, outwardIssue: { key: blocker.key } });
// Jira's inward/outward naming is easy to get backwards: check how the link reads from the main issue and flip if needed.
const links = (await api(me, 'GET', `/rest/api/3/issue/${main.key}?fields=issuelinks`)).fields.issuelinks;
const bl = links.find((l) => (l.inwardIssue || l.outwardIssue).key === blocker.key);
const reads = bl.inwardIssue ? bl.type.inward : bl.type.outward;
if (!/blocked by/i.test(reads)) {
  await api(me, 'DELETE', `/rest/api/3/issueLink/${bl.id}`);
  await api(me, 'POST', '/rest/api/3/issueLink', { type: { name: 'Blocks' }, inwardIssue: { key: blocker.key }, outwardIssue: { key: main.key } });
}
await api(me, 'POST', '/rest/api/3/issueLink', { type: { name: 'Relates' }, inwardIssue: { key: main.key }, outwardIssue: { key: taxonomy.key } });

const say = (who, body) => api(who, 'POST', `/rest/api/3/issue/${main.key}/comment`, { body });
await say(B, doc(t('Two options: exponential backoff in the worker, or schedule retries through the job queue. Queue gives us visibility.')));
await say(A, doc(t('Queue is fine by me. We agreed to cap retries at 3 and only retry soft declines (codes 05, 51, 91).')));
await say(B, doc(t('Decided: retries go through the job queue, keyed by payment_intent id so a retry can never create a second charge.')));
await say(B, doc(t(`Blocked on ${blocker.key} until the gateway client exposes idempotency keys.`)));
await say(B, doc(mention(A), t(' should a hard decline after a retry trigger the dunning email, or only on the first failure?')));

console.log(`Seeded ${main.key} (blocked by ${blocker.key}, relates to ${taxonomy.key}), assigned to ${B.displayName}.`);
console.log(`Demo: reassign ${main.key} to ${A.displayName} and watch the Baton comment arrive (up to ~1 min).`);
