// A realistic Jira REST v3 issue (expand=changelog) + comments, shared by tests and the demo seed.
const p = (text) => ({ type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });
const pm = (before, id, name, after) => ({
  type: 'doc', version: 1,
  content: [{ type: 'paragraph', content: [{ type: 'text', text: before }, { type: 'mention', attrs: { id, text: '@' + name } }, { type: 'text', text: after }] }],
});
const U = {
  ana: { accountId: 'u-ana', displayName: 'Ana Ruiz' },
  ben: { accountId: 'u-ben', displayName: 'Ben Okafor' },
  chen: { accountId: 'u-chen', displayName: 'Chen Wei' },
  dee: { accountId: 'u-dee', displayName: 'Dee Patel' },
};

export const issue = {
  key: 'PAY-142',
  fields: {
    summary: 'Retry failed card payments without double-charging',
    status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
    priority: { name: 'High' },
    duedate: '2026-12-10',
    created: '2026-11-02T09:00:00.000+0000',
    updated: '2026-12-04T16:20:00.000+0000',
    assignee: U.ben,
    reporter: U.dee,
    description: p('When a card payment fails with a soft decline we should retry up to 3 times. Retries must be idempotent so customers are never charged twice.'),
    issuelinks: [
      { type: { inward: 'is blocked by', outward: 'blocks' }, inwardIssue: { key: 'PAY-139', fields: { summary: 'Expose idempotency keys in gateway client', status: { name: 'In Review', statusCategory: { key: 'indeterminate' } } } } },
      { type: { inward: 'relates to', outward: 'relates to' }, outwardIssue: { key: 'PAY-120', fields: { summary: 'Payment error taxonomy', status: { name: 'Done', statusCategory: { key: 'done' } } } } },
    ],
  },
  changelog: {
    histories: [
      { author: U.dee, created: '2026-11-02T09:05:00.000+0000', items: [{ field: 'assignee', from: null, to: 'u-ana', fromString: null, toString: 'Ana Ruiz' }] },
      { author: U.ana, created: '2026-11-05T10:00:00.000+0000', items: [{ field: 'status', fromString: 'To Do', toString: 'In Progress' }] },
      { author: U.ana, created: '2026-11-20T11:00:00.000+0000', items: [{ field: 'priority', fromString: 'Medium', toString: 'High' }] },
      { author: U.dee, created: '2026-12-04T16:20:00.000+0000', items: [{ field: 'assignee', from: 'u-ana', to: 'u-ben', fromString: 'Ana Ruiz', toString: 'Ben Okafor' }] },
    ],
  },
};

export const comments = [
  { id: '1', author: U.ana, created: '2026-11-06T09:00:00.000+0000', body: p('Two options: exponential backoff in the worker, or schedule retries through the job queue. Queue gives us visibility.') },
  { id: '2', author: U.chen, created: '2026-11-07T14:00:00.000+0000', body: p('Queue is fine by me. We agreed to cap retries at 3 and only retry soft declines (codes 05, 51, 91).') },
  { id: '3', author: U.ana, created: '2026-11-12T10:30:00.000+0000', body: p('Decided: retries go through the job queue, keyed by payment_intent id so a retry can never create a second charge.') },
  { id: '4', author: U.ana, created: '2026-11-25T15:00:00.000+0000', body: p('Blocked on PAY-139 until the gateway client exposes idempotency keys.') },
  { id: '5', author: U.ana, created: '2026-12-01T12:00:00.000+0000', body: pm('', 'u-chen', 'Chen Wei', ' should a hard decline after a retry trigger the dunning email, or only on the first failure?') },
  { id: '6', author: U.dee, created: '2026-12-04T16:19:00.000+0000', body: p('Ana is out from Monday, moving this to Ben.') },
];

export const NOW = Date.parse('2026-12-08T09:00:00.000Z');
