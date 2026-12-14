# 09: Rovo drafts the review brief

**What to build:** In the inline Review section, 'Draft brief with Rovo' opens the agent with the Firing named; action `get-firing-evidence` (GET) returns only evidence. Stretch: `save-brief` (CREATE) stores the Brief after a citation check that rejects any issue key or number not in the evidence.

**Blocked by:** 04, 08

**Status:** ready-for-agent

- [ ] The agent's brief cites only evidence values and keys in the manual test
- [ ] Citation check unit tests (if save-brief ships)

## Comments

- 2026-12-14: Code complete without the stretch. "Draft brief with Rovo" sits in the inline review, naming the firing; `get-firing-evidence` returns only stored evidence and states that the Owner decides. `save-brief` and its citation check are not built; revisit after deploy if time allows.
