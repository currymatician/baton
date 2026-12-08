import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adfToText, classify, buildPacket, packetToMarkdown, packetToAdf, openQuestions, lastHandoff, rankOwners } from '../src/packet.js';
import { issue, comments, NOW } from './fixture.js';

test('adfToText flattens text and collects mentions', () => {
  const r = adfToText(comments[4].body);
  assert.match(r.text, /^@Chen Wei should a hard decline/);
  assert.deepEqual(r.mentions, ['u-chen']);
  assert.equal(adfToText(null).text, '');
});

test('classify tags decisions, blockers, questions', () => {
  assert.deepEqual(classify('Decided: we use the queue.'), ['decision']);
  assert.ok(classify('Blocked on PAY-139 for now').includes('blocker'));
  assert.ok(classify('Should we retry twice?').includes('question'));
  assert.deepEqual(classify('Looks good.'), []);
});

test('packet finds decisions, the open question, blockers and people', () => {
  const p = buildPacket(issue, comments, null, NOW);
  assert.equal(p.decisions.length, 2);
  assert.match(p.decisions[1].excerpt, /job queue/);
  assert.equal(p.openQuestions.length, 1, 'mentioned Chen never replied');
  assert.equal(p.openQuestions[0].author, 'Ana Ruiz');
  assert.equal(p.blockers.length, 1, 'comment about PAY-139 is deduped against the link');
  assert.equal(p.blockers[0].key, 'PAY-139');
  assert.ok(!p.blockers.some((b) => b.key === 'PAY-120'), 'done/relates links are not blockers');
  const ana = p.people.find((x) => x.name === 'Ana Ruiz');
  assert.ok(ana.roles.includes('Previous owner') && ana.roles.includes('Knows the most'));
  assert.equal(p.risk.level, 'high');
  assert.ok(p.risk.reasons.includes('No handoff note from the previous owner'));
  assert.match(p.nextSteps[0], /PAY-139/);
});

test('a reply from the mentioned person closes the question', () => {
  const replied = [...comments, { id: '7', author: { accountId: 'u-chen', displayName: 'Chen Wei' }, created: '2026-12-05T09:00:00.000+0000', body: 'Only on the first failure.' }];
  assert.equal(buildPacket(issue, replied, null, NOW).openQuestions.length, 0);
});

test('unmentioned question is answered by anyone else, not by the asker', () => {
  const c = (id, who, text) => ({ id, authorId: who, author: who, created: id, text, mentions: [], tags: classify(text) });
  assert.equal(openQuestions([c('1', 'a', 'Do we ship Friday?'), c('2', 'a', 'Bump')]).length, 1);
  assert.equal(openQuestions([c('1', 'a', 'Do we ship Friday?'), c('2', 'b', 'Yes')]).length, 0);
});

test('a handoff note lowers risk and leads the next steps', () => {
  const note = { whereILeftOff: 'Queue consumer done, tests green', nextStep: 'Wire retry scheduling once PAY-139 merges', gotchas: 'Sandbox gateway rate-limits at 5 rps', authorName: 'Ana Ruiz' };
  const without = buildPacket(issue, comments, null, NOW);
  const withNote = buildPacket(issue, comments, note, NOW);
  assert.ok(withNote.risk.score < without.risk.score);
  assert.match(withNote.nextSteps[0], /^Previous owner says/);
  const md = packetToMarkdown(withNote);
  assert.match(md, /Handoff risk: \*\*/);
  assert.match(md, /Watch out: Sandbox gateway/);
});

test('handoff comment is valid-shaped ADF that mentions the new owner', () => {
  const adf = packetToAdf(buildPacket(issue, comments, null, NOW), { toId: 'u-ben', fromName: 'Ana Ruiz' });
  assert.equal(adf.type, 'doc');
  const panel = adf.content[0];
  assert.equal(panel.type, 'panel');
  const mention = panel.content[0].content.find((n) => n.type === 'mention');
  assert.equal(mention.attrs.id, 'u-ben');
  const walk = (n) => (n.content || []).flatMap(walk).concat(n.type === 'text' ? [n] : []);
  assert.ok(walk(adf).every((n) => typeof n.text === 'string' && n.text.length > 0), 'ADF rejects empty text nodes');
});

test('lastHandoff finds the latest person-to-person reassignment only', () => {
  const h = lastHandoff(issue);
  assert.deepEqual([h.from, h.to, h.fromName], ['u-ana', 'u-ben', 'Ana Ruiz']);
  const unassigned = { changelog: { histories: [...issue.changelog.histories, { created: '2026-12-05T00:00:00.000+0000', items: [{ field: 'assignee', from: 'u-ben', to: null }] }] } };
  assert.equal(lastHandoff(unassigned), null);
  assert.equal(lastHandoff({ changelog: { histories: [issue.changelog.histories[0]] } }), null, 'first assignment is not a handoff');
});

test('rankOwners boosts teammates and fills with teammates who never touched the issue', () => {
  const p = buildPacket(issue, comments, null, NOW);
  const plain = rankOwners(p);
  assert.ok(!plain.some((c) => ['u-ben', 'u-ana'].includes(c.accountId)), 'skips current and previous owner');
  assert.equal(plain[0].accountId, 'u-chen'); // made decisions; ties with Dee broken by order
  const team = { ids: ['u-dee', 'u-eve'], names: { 'u-eve': 'Eve Stone' }, ofName: 'Ben Okafor' };
  const withTeam = rankOwners(p, team);
  assert.equal(withTeam[0].accountId, 'u-dee');
  assert.match(withTeam[0].why, /Teamwork Graph/);
  assert.ok(withTeam.some((c) => c.name === 'Eve Stone' && /hasn't touched/.test(c.why)));
  assert.ok(withTeam.length <= 3);
});

test('fresh issue with no history is low risk and gets a sane next step', () => {
  const fresh = { key: 'X-1', fields: { summary: 'New', status: { name: 'To Do', statusCategory: { key: 'new' } }, created: '2026-12-07T00:00:00.000Z', description: 'A sufficiently long description of what needs to happen here.' } };
  const p = buildPacket(fresh, [], null, NOW);
  assert.equal(p.risk.level, 'low');
  assert.equal(p.nextSteps[0], 'Nothing in flight yet: start from the description.');
});

test("Baton's own comment is not read as a source", () => {
  const p0 = buildPacket(issue, comments, null, NOW);
  const own = { id: '8', author: { accountId: 'app-baton', displayName: 'Baton', accountType: 'app' }, created: '2026-12-05T09:00:00.000+0000', body: 'Decided: queue. Still open: should a hard decline trigger dunning?' };
  const p = buildPacket(issue, [...comments, own], null, NOW);
  assert.equal(p.decisions.length, p0.decisions.length);
  assert.equal(p.openQuestions.length, 1);
  assert.equal(p.openQuestions[0].author, 'Ana Ruiz');
});
