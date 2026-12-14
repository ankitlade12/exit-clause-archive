# 08: Rovo agent writes conditions

**What to build:** A `rovo:agent` with a prompt for the five types. Action `propose-conditions` (CREATE) writes the Draft for the epic in context through the shared validation and returns problems for the agent to fix; `get-clause` (GET) reads the clause. A 'Write conditions with Rovo' button opens the agent with `rovo.open`, guarded by `rovo.isEnabled()`. The agent never seals.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] From an epic, 'rethink if this drags past Q1 or keeps growing' yields a valid Draft in the panel
- [ ] Unmeasurable proposals come back with the validation reasons
- [ ] If the write action fails (FRGE-1601), the panel form still works; behaviour recorded in the ticket
