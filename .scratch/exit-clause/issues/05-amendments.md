# 05: Amend a sealed clause with a reason

**What to build:** The Owner edits sealed Conditions; the edit requires a reason and is stored as Amendments. The panel shows the amendment log (before, after, who, when, why) with a Moved goalpost flag on loosening changes.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Amend without a reason is refused
- [ ] Loosening is flagged; tightening is logged but not flagged
- [ ] A stopped clause cannot be amended

## Comments

- 2026-12-14: Code complete: amend needs a reason, refuses a no-op and a stopped clause, flags loosening as a moved goalpost; the panel has an amend form (Owner only) and an amendment log. Waiting on deploy for the on-site check.
