# Devpost submission: Baton (Codegeist 2026)

**Project name:** Baton
**Tagline (≤200 chars):** Handoff packets for Jira. When work changes hands, the next owner gets the decisions, open questions, blockers and who-knows-what, plus a handoff risk score that explains itself.
**Category:** Apps for Software Teams
**Bonus prizes:** Best Agents (Rovo/Assignable agents) · Best app with Atlassian MCP · Best apps with Teamwork Graph integration
**Built with:** forge, ui-kit, rovo, mcp, teamwork-graph, jira, javascript, react, node.js
**Try it out:** [Install Baton](https://developer.atlassian.com/console/install/263dffd0-bb9f-472d-93ce-f8ae15e340fc?signature=AYABeIKHQ0xykcQXOGb%2FxxwEQL8AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBC6mjEvh%2BXFHkJ7x1IZQAzAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDDItlZo6Ggx7Ovks%2FAIBEIA7oIxlUbWZN8K9Ip4KT1x%2B5aa3jbkkaRGKDaA9QbmFTFGfdbUMLHYV%2B2KessVzSB1ETUB%2B2wgpuBDAG6EAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgF0aqoud%2FpToBQuGhYcfC%2B3AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMADPOPK0%2F%2F%2FwvAFGeAgEQgDva3IIQM1JfagcE9kns7JmfbWQKYd8lC%2FXGHjogliDZfy%2BfHw7ojUlgO%2BD8FwXuwIwm5UbdpsmEx4ayEAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAYlhho6bv9X%2BWnQDRgAiFooAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxPvcRxlraP4n8V%2F%2F0CARCAO8A3vlpecP5xMQu1jZDrBEIa4F0S46MoAeINVlsamAvRVLe43ZptR4UBy2XC9dQHbgF0iNp6TS10rS%2B2AgAAAAAMAAAQAAAAAAAAAAAAAAAAACyW9Dq0Ds3AndlF%2FUVhHdH%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKoLPBo7d3oMGZ%2BTTjEB2diUh4%2B2DLOkVgUyiSRDIG%2B%2B2jdVNPSyWnGzxXrzuMsT1kWzOYFbs4QatcIG2Wq1PZyXBI%3D&product=jira) · https://github.com/currymatician/baton
**Video:** <YouTube link>

---

## Inspiration
Context dies at the handoff. Someone goes on vacation, gets pulled onto an incident, or leaves the team, and their Jira issues move to a colleague. The new owner inherits forty comments and a pile of links, and has to reconstruct what was decided, what's still open and who to ask. The usual result: settled decisions get reopened, the blocker is discovered on day three, and the person who just left gets pinged on holiday. The context exists in every issue's history. Nobody hands it over.

## What it does
Baton turns an issue's history into a **handoff packet**:
- **Handoff risk** (0–100) with the reasons spelled out: unanswered questions, open blockers, long discussion with no recorded decision, one person holding all the context, due dates, no note from the previous owner.
- **Next steps**, most urgent first.
- **Decisions already made**, quoted and attributed.
- **Open questions**, and who still owes an answer. A question stays open until the person it @mentions replies.
- **Blockers**, from issue links and recent comments.
- **Who knows what**: everyone who touched the issue, ranked by involvement, with their role.
- The outgoing owner's **handoff note**: where I left off, the next step, gotchas.

It shows up in four places:
1. **Automatically on reassignment.** When an issue moves from one person to another, Baton posts the packet as a comment that @mentions the new owner. It stays silent on low-risk issues with no history, so it doesn't add Jira noise.
2. **The Baton issue panel**: the full packet, a note form for the person leaving, and an **"I've got it"** button for the person arriving. A handoff is acknowledged, not assumed.
3. **The Baton Rovo agent**: "I'm off next week, prep handoffs for my open issues." It ranks your issues by risk, drafts notes with you, saves them once you confirm, and suggests who should take over.
4. **An MCP server** exposing the same four actions, so an AI coding assistant can ask "what do I need to know before I pick up PAY-142?" from the editor.

## How we built it
- **Forge** end to end: a UI Kit `jira:issuePanel`, a `trigger` on `avi:jira:assigned:issue`, four `action` modules shared by a `rovo:agent` and a `rovo:mcp` server, and Forge KVS for notes, acknowledgements and handoff events.
- The packet engine (`src/packet.js`) is pure functions over the Jira REST v3 issue, changelog and comments, covered by unit tests on a realistic fixture. It walks Atlassian Document Format to text and mentions, tags decisions, questions, blockers and handoff notes, resolves which questions are still open, and scores risk with a reason attached to every point.
- Data is fetched **as the current user**, so Baton never reveals what that user can't already see. That fetch doubles as the authorization check before any stored note is returned.
- **Teamwork Graph** powers "suggest new owner": Baton looks up the current owner's teams (`atlassianUserInTeams`) and their members (`atlassianTeamMembers`), boosts teammates who already worked on the issue, and fills remaining slots with teammates who haven't, each with the reason stated. If the graph isn't available, it falls back to issue history alone.
- No Forge LLM calls: the packet is deterministic and explainable, and Rovo supplies the conversation on top.
- No egress at all: Baton is eligible for **Runs on Atlassian**, so customer data never leaves Atlassian's infrastructure.

## Challenges we ran into
- **Deciding when a question is really open.** "Anyone replied after it" is wrong when the question was aimed at one person. Baton closes a question only when someone it @mentions replies, or anyone else replies if nobody was mentioned.
- **Not double-counting.** A blocker shows up both as an issue link and as "blocked on PAY-139" in a comment; Baton dedupes them.
- **Not reading itself.** Baton's own handoff comment restates the decisions and open questions. Reading it back made Baton count every decision twice and look like it had answered the question it was flagging, so app-authored comments are left out of the packet.
- **Noise.** An auto-comment on every reassignment would get the app uninstalled, so Baton only comments when there's context worth passing on.
- **Localised sites.** On a German or Chinese Jira the issue type is "Aufgabe" or "任务", not "Task", so nothing may depend on display names; Baton keys off status categories, IDs and hierarchy levels instead.

## Testing instructions
1. Install Baton with the installation link on a Jira Cloud site.
2. Open any issue that has a few comments, click the apps button next to the issue title and choose **Baton handoff**. You'll see the handoff risk, decisions, open questions, blockers and who knows what. Comments containing "decided", "agreed", "blocked on" or a question mark make the packet richer.
3. Click **Leaving this issue? Write a handoff note**, save it, and watch the risk drop.
4. Reassign the issue to another person. Within about a minute Baton comments with the packet and @mentions the new owner (it stays quiet on low-risk issues). The new owner can click **I've got it** in the panel.
5. With Rovo enabled: open Rovo Chat, pick the **Baton** agent and try "Prep handoffs for my open issues" or "Who should take over PAY-3?".
6. MCP: connect an MCP client to the Atlassian Remote MCP Server for the site; Baton's tools (get-handoff-packet, list-my-handoffs, suggest-new-owner, record-handoff-note) appear alongside Atlassian's.

## Accomplishments that we're proud of
One set of actions powers three surfaces (panel and trigger, Rovo agent, MCP server) with the same answers everywhere. And the risk score is never a black box: every point comes with a sentence saying why.

## What we learned
The most useful "AI" feature in a handoff is often not generation but **retrieval with attribution**: quoting the actual decision and its author builds more trust than a summary.

## What's next for Baton
- Deeper Teamwork Graph use: related work across Jira and Confluence, and Confluence decision pages pulled into the packet.
- Confluence decision pages and Bitbucket PR status in the packet.
- Bulk "out of office" handoff from the Baton agent, with a Confluence summary page for the team.
- Marketplace listing.

*Built with AI assistance (Claude Code); all code is in the linked repository.*
