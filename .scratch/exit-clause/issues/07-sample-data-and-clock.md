# 07: Sample project, planted cases and the sample clock

**What to build:** From the global page, the judge picks a software project and loads labelled Sample epics into it (no project creation, `write:jira-work` only): the four epics, sealed sample clauses and story in spec addendum item 6, plus a stored 12-week throughput history. 'Advance one day' and 'Advance one week' move the Sample clock, play the next story step (add children, move due dates, resolve items) and run a check. A banner shows the sample date. 'Remove sample data' permanently deletes the loader's issues and the sample rows (spec addendum items 5 and 6). Advances run in an async consumer while the page polls.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] After advancing, all four planted cases fire and no quiet Condition fires
- [ ] Judge flow from install to an answered Firing fits in ten minutes
- [ ] Load, remove, load works and leaves no sample issues or rows
- [ ] Works on a fresh second site, not only the demo site

## Comments

- 2026-12-14: Code complete and tested end to end against a simulated Jira: load (labelled epics, children, a blocker, three sealed clauses owned by the judge), advance a day or a week (story steps, one measurement per segment, daily results), remove (issues, rows, state), and retries that do nothing twice. Waiting on deploy for: the Blocks link direction, team-managed project permissions for the app user, bulk create and transitions on a real workflow, and the 10-minute judge flow.
