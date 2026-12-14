# 04: Firings open a review that the Owner answers

**What to build:** A crossing creates one Firing and an epic comment that mentions the Owner. The panel lists open Firings; Review expands inline with the evidence and the answer form (continue, change, stop, reason required). The Answer is stored once and posted as a comment. Stop closes the clause and settles other open Firings. Ignored and late answers are shown from the computed deadline.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] One Firing and one comment per crossing, none while it stays over
- [ ] Non-owners cannot answer; empty reasons refused
- [ ] Stop closes the clause; checks stop
- [ ] Ignored shows after five working days; late answers are marked late
- [ ] Check runner tests with in-memory fakes cover the above

## Comments

- 2026-12-14: Code complete and tested with in-memory fakes: one firing and one comment per crossing (notice claims), Owner-only answers with a reason, stop closes the clause, ignored and late from the computed deadline, inline review in the panel. Waiting on deploy for the on-site check.
