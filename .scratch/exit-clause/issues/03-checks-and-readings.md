# 03: Check a sealed clause and show readings

**What to build:** The Jira reader measures all five types as the app; the check runner evaluates, stores one check result per clause per check day, and the panel shows value vs Threshold, State lozenge, progress and last-check time. Checks run daily (scheduled trigger), on 'Check now', and on panel open when stale.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Jira reader tests pass against recorded REST responses for each type
- [ ] Running a check twice on the same day changes nothing
- [ ] Panel shows last-check time and a Check now button
- [ ] Daily trigger declared with a 900 s timeout and verified on the demo site

## Comments

- 2026-12-14: Code complete and tested with in-memory fakes and documented REST shapes (see `docs/worklog.md`). Waiting on deploy: verify on the demo site after `npx forge login`, and re-record the Jira fixtures there.
