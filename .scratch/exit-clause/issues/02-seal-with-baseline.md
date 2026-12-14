# 02: Seal a draft with its baseline

**What to build:** The Owner clicks Seal. The app records the Owner (the clicking account), the Team (epic Team field, else project name) and the Baseline (child count, due date, 12-week throughput, seal time) as a seal event. The panel switches to the sealed view showing each Condition and the Baseline. Scope growth on an epic with no children is refused.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Seal creates exactly one seal event, even on a double click
- [ ] Sealed view shows Conditions, Baseline, Owner and Team
- [ ] Only the Owner sees amend and answer controls later
- [ ] Refusal message for zero children
