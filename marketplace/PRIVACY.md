# Baton privacy policy

*Last updated: 8 December 2026*

Baton is an Atlassian Forge app for Jira Cloud. It runs entirely on Atlassian's Forge platform.

**What Baton reads.** When you open the Baton panel, ask the Baton Rovo agent, or call Baton's MCP tools, Baton reads the relevant Jira issue (fields, comments, changelog, links) as you, using your existing Jira permissions. When an issue is reassigned, Baton reads that issue as the app to prepare a handoff comment. With Teamwork Graph enabled, Baton reads team membership to suggest new owners.

**What Baton stores.** Inside your site's Forge storage only: handoff notes that users write, "I've got it" acknowledgements (account ID, display name, time), and the last handoff event per issue (previous and new assignee account IDs, time). Baton stores no other issue content.

**What leaves Atlassian.** Nothing. Baton makes no requests outside Atlassian's infrastructure, uses no analytics or trackers, and doesn't sell or share data.

**Retention and deletion.** Stored data stays until the app is uninstalled, at which point Forge deletes the app's storage for that site.

**Contact.** Open an issue on the project's repository: https://github.com/currymatician/baton/issues.
