# Atlassian Marketplace listing: Baton (free, Forge, Jira Cloud)

**App name:** Baton – Handoff Packets for Jira
**Tagline (≤90):** When work changes hands, the next owner gets the context. Automatically.
**Category:** Project management · Workflow · Communication
**Hosting:** Cloud, Forge ("Runs on Atlassian" eligible: no egress, data stays in Forge storage)
**Price:** Free

## Summary (≤250)
Baton turns an issue's history into a handoff packet: decisions already made, open questions and who owes the answer, blockers, who knows what, and a handoff risk score that explains itself. It's posted automatically when the assignee changes.

## Highlights (3, each with a screenshot)
1. **Handoff packet on every issue.** Decisions quoted and attributed, open questions, blockers and who knows what, with a 0–100 handoff risk score that spells out its reasons.
   Image: marketplace/highlight-1-1840x900.png (panel: decisions, open questions, blockers).
2. **Automatic on reassignment.** When an issue moves to someone new, Baton comments with the packet and @mentions them. The new owner clicks "I've got it", so a handoff is acknowledged, not assumed.
   Image: marketplace/highlight-2-1840x900.png (comment posted on reassignment).
3. **Vacation prep with Rovo, or from your editor via MCP.** "I'm off next week, prep my handoffs" ranks your issues by risk, drafts notes with you and suggests who should take over, using Teamwork Graph team membership.
   Image: marketplace/highlight-3-1840x900.png (Baton agent in Rovo).

## More details
Context gets lost when work changes hands: vacations, reassignments, people moving teams. Baton reads each issue's comments, changelog and links as the current user and builds a handoff packet with deterministic, explainable rules. No AI guesswork, and every line cites its source.

- Issue panel with the packet, a three-line handoff note (where I left off, next step, gotchas) and an "I've got it" acknowledgement
- Automatic comment on reassignment, quiet on low-risk issues
- Rovo agent: rank my open issues by handoff risk, draft and save notes, suggest a new owner
- MCP server: the same tools for Claude, Cursor and VS Code
- Teamwork Graph: suggests teammates as new owners

## Links
- Documentation: https://github.com/currymatician/baton#readme
- Privacy policy: https://github.com/currymatician/baton/blob/main/marketplace/PRIVACY.md
- Support: https://github.com/currymatician/baton/issues
- Terms: https://github.com/currymatician/baton/blob/main/marketplace/TERMS.md

## Assets
- Logo: marketplace/logo-144.png
- Banner: marketplace/banner-1120x548.png
- Highlights: marketplace/highlight-{1,2,3}-1840x900.png
- More screenshots: video/shots/04-panel, 06-note, 07-rovo (captured from the deployed app)

## Submitting (your steps, ~15 min)
A Marketplace-listed app can't keep its installation link, and the Codegeist judges need that link. So list a **copy** of Baton under its own app ID:

1. Make the copy and give it a new app ID (run in `C:\Users\Tim\Desktop\Business`):
   `robocopy baton baton-marketplace /E /XD node_modules .git` then `cd baton-marketplace; npm install; npx forge register "Baton"; npx forge deploy -e production`
2. Create a Marketplace partner profile at https://marketplace.atlassian.com/manage (free).
3. In the partner console: **Create app** → **Forge** → pick the new "Baton" app → paste the text above, upload the logo, banner and three highlight images → **Submit for approval**.
4. Put the listing link into the Devpost submission so it counts for the Marketplace prize.
