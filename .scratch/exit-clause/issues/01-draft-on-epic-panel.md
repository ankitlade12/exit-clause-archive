# 01: Exit Clause panel on epics saves a draft

**What to build:** An epic shows an Exit Clause panel. The Owner adds one to three Conditions with a plain form; each is validated with the shared rules and refused with a reason; the Draft is saved in Forge SQL and reloads on the next visit. Includes the Forge skeleton: manifest (issue panel limited to epics, `sql` module, scopes `read:jira-work` and `write:jira-work`, `nodejs24.x`, no license) and install-time migrations with a 'storage is still being set up' state.

**Blocked by:** None (can start immediately). Deploying needs the user's `forge login` and demo site.

**Status:** ready-for-agent

- [ ] Panel appears on epics only
- [ ] Invalid conditions show the shared validation messages
- [ ] A saved Draft survives reload
- [ ] `npx forge lint` passes; domain tests still pass
- [ ] Manual check on the demo site recorded in the ticket
