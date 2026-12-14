# 08: Rovo agent writes conditions

**What to build:** A `rovo:agent` with a prompt for the five types. Action `propose-conditions` (CREATE) writes the Draft for the epic in context through the shared validation and returns problems for the agent to fix; `get-clause` (GET) reads the clause. A 'Write conditions with Rovo' button opens the agent with `rovo.open`, guarded by `rovo.isEnabled()`. The agent never seals.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] From an epic, 'rethink if this drags past Q1 or keeps growing' yields a valid Draft in the panel
- [ ] Unmeasurable proposals come back with the validation reasons
- [ ] If the write action fails (FRGE-1601), the panel form still works; behaviour recorded in the ticket

## Comments

- 2026-12-14: Code complete. `rovo:agent` "Exit Clause" with actions `propose-conditions` (CREATE: strips incoming ids, refuses a sealed clause or a missing epic, checks custom JQL, saves the Draft or returns the problems), `get-clause` and `get-firing-evidence`. The panel shows "Write conditions with Rovo" only where `rovo.isEnabled()` says so, then watches for a saved draft for five minutes (polls that overlap a save from the panel are discarded). The agent cannot seal: sealing stays a panel button. Waiting on deploy for: the action context fields (`context.jira.issueKey`, `principal.accountId`), FRGE-1601 (whether a CREATE action runs), and `rovo.open` from UI Kit.
