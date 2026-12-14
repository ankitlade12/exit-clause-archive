# Goal health is out of the build

The PRD's fallback applied: goal health is dropped. The Teamwork Graph API runs only as the signed-in user (no `asApp`), so the daily check cannot read goals; a goal update records its state only when the state changes; and a sample data loader cannot plant goals on a judge's site. The rules need only one Atlassian product besides Forge, and Jira covers it. See `docs/research/forge-rovo-graph.md` sections 4-5.
