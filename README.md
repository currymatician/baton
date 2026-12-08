# Baton — hand work over without dropping context

When a Jira issue changes hands (vacation, reassignment, someone leaving the team), the new owner inherits a ticket with forty comments, three linked issues and no idea what was already decided. They re-ask settled questions, miss the blocker, and ping the person who just left.

Baton reads the issue's history and hands the next owner a **handoff packet**:

- **Handoff risk** (0–100, low/medium/high) with the reasons spelled out: unanswered questions, open blockers, no recorded decision, one person holding all the context, due dates.
- **Next steps**, most urgent first.
- **Decisions already made**, quoted and attributed, so nobody reopens them.
- **Open questions**, and who still owes an answer. A question counts as open until the person it @mentions replies.
- **Blockers**, from issue links and recent comments.
- **Who knows what**: everyone who touched the issue, ranked by involvement, with their role (previous owner, decision maker, reporter).
- The **outgoing owner's note**: where I left off, the next step, gotchas.

## How it works

| Surface | What it does |
|---|---|
| Jira issue panel | The full packet, a "write handoff note" form for the person leaving, and an **"I've got it"** button for the person arriving, so a handoff is acknowledged rather than assumed. |
| Assignee-change trigger | When an issue moves from one person to another, Baton posts the packet as a comment that @mentions the new owner. It stays quiet on low-risk issues with no history. |
| Rovo agent "Baton" | "I'm off next week, prep handoffs for my open issues" ranks your issues by handoff risk, drafts notes with you, saves them and suggests who should take over. |
| Teamwork Graph | "Who should take over?" ranks people who worked on the issue, boosted by shared team membership, and suggests teammates who haven't touched it yet. |
| MCP server | The same four tools for any MCP client (Claude, Cursor, VS Code), e.g. "what do I need to know before I pick up PAY-142?" |

Actions: `get-handoff-packet`, `list-my-handoffs`, `suggest-new-owner`, `record-handoff-note`. The Rovo agent and the MCP server share them.

The packet is built with deterministic, explainable rules: no LLM calls, no Forge LLM cost, and every claim cites the comment or link it came from. Rovo adds the conversation on top.

## Privacy and data

Baton runs entirely on Atlassian Forge. Issue data is read at request time as the current user, so Baton never shows anything that user can't already see. The only data Baton stores, in Forge storage, is handoff notes, acknowledgements and the last handoff event per issue. Nothing leaves Atlassian's infrastructure.

## Develop

```powershell
npm install
npm test                 # pure packet logic, node:test
npx forge register       # once, creates the app id
npx forge deploy
npx forge install --product jira --site <yoursite>.atlassian.net
$env:JIRA_SITE="<yoursite>.atlassian.net"; $env:JIRA_EMAIL="you@example.com"; $env:JIRA_TOKEN="<api token>"
node scripts/seed.mjs    # demo story: PAY project, blocked payment-retry issue
```

`src/packet.js` holds all the logic as pure functions (tested in `test/`). `src/index.js` holds the Forge resolvers, actions and trigger. `src/frontend/index.jsx` is the UI Kit panel.

Built for Codegeist 2026 with AI assistance (Claude Code).
