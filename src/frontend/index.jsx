import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, Heading, Inline, Lozenge, SectionMessage, Spinner, Stack, Text, TextArea, User, Label, useProductContext,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const LEVEL = { high: 'removed', medium: 'moved', low: 'success' };
// Jira's language, not the browser's: a site set to English shouldn't show "8. Dez.".
const fmt = (iso, locale) => (iso ? new Date(iso).toLocaleDateString(locale, { month: 'short', day: 'numeric' }) : '');

function Section({ title, items, render, empty = null }) {
  if (!items?.length && !empty) return null;
  return (
    <Stack space="space.075">
      <Heading size="xsmall">{title}</Heading>
      {items?.length ? items.map(render) : <Text color="color.text.subtlest">{empty}</Text>}
    </Stack>
  );
}

function NoteForm({ onSave, onCancel, busy }) {
  const [v, setV] = useState({ whereILeftOff: '', nextStep: '', gotchas: '' });
  const field = (name, label, ph) => (
    <Stack space="space.050">
      <Label labelFor={name}>{label}</Label>
      <TextArea id={name} name={name} placeholder={ph} minimumRows={2} value={v[name]} onChange={(e) => setV({ ...v, [name]: e.target.value })} />
    </Stack>
  );
  return (
    <Stack space="space.100">
      {field('whereILeftOff', 'Where I left off', 'Queue consumer is done, tests green, PR #412 open')}
      {field('nextStep', 'The very next step', 'Wire retry scheduling once PAY-139 merges')}
      {field('gotchas', 'Gotchas', 'Sandbox gateway rate-limits at 5 rps')}
      <Inline space="space.100">
        <Button appearance="primary" isDisabled={busy} onClick={() => onSave(v)}>Save handoff note</Button>
        <Button appearance="subtle" onClick={onCancel}>Cancel</Button>
      </Inline>
    </Stack>
  );
}

function App() {
  const ctx = useProductContext();
  const day = (iso) => fmt(iso, ctx?.locale?.replace('_', '-'));
  const [p, setP] = useState(null);
  const [err, setErr] = useState(null);
  const [writing, setWriting] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async (fn, payload) => {
    setBusy(true);
    try { setP(await invoke(fn, payload)); setErr(null); } catch (e) { setErr(e.message || String(e)); } finally { setBusy(false); }
  };
  useEffect(() => { run('getPacket'); }, []);

  if (err) return <SectionMessage appearance="error" title="Baton couldn't read this issue"><Text>{err}</Text></SectionMessage>;
  if (!p) return <Spinner label="Reading the issue history" />;

  const me = ctx?.accountId;
  const pending = p.pass && !p.ack;
  return (
    <Stack space="space.200">
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Text weight="bold">Handoff risk</Text>
        <Lozenge appearance={LEVEL[p.risk.level]} isBold>{p.risk.level} · {p.risk.score}/100</Lozenge>
        {p.ack && <Lozenge appearance="success">Received by {p.ack.byName} · {day(p.ack.at)}</Lozenge>}
      </Inline>
      {p.risk.reasons.length > 0 && <Text size="small" color="color.text.subtle">{p.risk.reasons.join(' · ')}</Text>}

      {pending && (
        <SectionMessage appearance="information" title={`Baton passed${p.pass.fromName ? ' from ' + p.pass.fromName : ''} on ${day(p.pass.at)}`}>
          <Stack space="space.100">
            <Text>Read the packet below, then confirm you have the context.</Text>
            {(!me || me === p.pass.toId) && <Box><Button appearance="primary" isDisabled={busy} onClick={() => run('acknowledge')}>I've got it</Button></Box>}
          </Stack>
        </SectionMessage>
      )}

      {p.note && !writing && (
        <SectionMessage appearance="discovery" title={`Note from ${p.note.authorName} · ${day(p.note.at)}`}>
          <Stack space="space.050">
            {p.note.whereILeftOff && <Text><Text weight="bold">Where I left off:</Text> {p.note.whereILeftOff}</Text>}
            {p.note.nextStep && <Text><Text weight="bold">Next step:</Text> {p.note.nextStep}</Text>}
            {p.note.gotchas && <Text><Text weight="bold">Gotchas:</Text> {p.note.gotchas}</Text>}
          </Stack>
        </SectionMessage>
      )}
      {writing
        ? <NoteForm busy={busy} onCancel={() => setWriting(false)} onSave={async (v) => { await run('saveNote', v); setWriting(false); }} />
        : <Box><Button onClick={() => setWriting(true)}>{p.note ? 'Update handoff note' : 'Leaving this issue? Write a handoff note'}</Button></Box>}

      <Section title="Next steps" items={p.nextSteps} render={(s, i) => <Text key={i}>{i + 1}. {s}</Text>} />
      <Section title="Decisions already made" items={p.decisions} empty="No decision recorded in comments yet."
        render={(d) => <Text key={d.id}>✔ {d.excerpt} <Text color="color.text.subtlest">— {d.author}, {day(d.created)}</Text></Text>} />
      <Section title="Open questions" items={p.openQuestions}
        render={(q) => <Text key={q.id}>? {q.excerpt} <Text color="color.text.subtlest">— {q.author}, {day(q.created)}</Text></Text>} />
      <Section title="Blockers" items={p.blockers}
        render={(b, i) => <Text key={b.key || i}>⛔ {b.key ? `${b.key} ${b.summary || ''} [${b.status}]` : b.excerpt}</Text>} />
      <Section title="Who knows what" items={p.people}
        render={(x) => (
          <Inline key={x.id} space="space.100" alignBlock="center" shouldWrap>
            <User accountId={x.id} />
            <Text color="color.text.subtle">{x.roles.join(', ') || 'Contributor'}</Text>
          </Inline>
        )} />
      <Section title="Recent changes" items={p.timeline}
        render={(t, i) => <Text key={i} size="small">{day(t.when)} · {t.who} changed {t.field}{t.from ? ` from ${t.from}` : ''} to {t.to || 'none'}</Text>} />
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
