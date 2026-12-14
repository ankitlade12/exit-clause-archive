# Spec: Exit Clause for Jira (Codegeist 2026 build)

Status: ready-for-agent

Sources: `docs/prd.md` (product), `GLOSSARY.md` (terms), `docs/adr/0001`-`0008` (decisions), `docs/research/` (platform facts, cited). Where this spec and the PRD differ, this spec reflects a later decision recorded in an ADR.

## Problem Statement

Teams keep funding an epic long after the reasons for it are gone, because nobody agreed in advance what "gone" would look like. When teams do write kill criteria, the criteria sit in a document nobody reopens, nobody watches the data that would trigger them, and when the moment comes the bar quietly moves instead of the plan. Leads find out late; teams keep building what they privately doubt; directors cannot see which commitments still hold.

## Solution

On a Jira epic, the Owner writes an Exit clause of one to three Conditions, alone or with the Rovo agent, and seals it. Sealing records a Baseline. From then on, code checks the Conditions daily, on demand, and when the epic panel opens. Each Reading shows value against Threshold and a State (armed, near, fired). When a Condition crosses its Threshold, a Firing opens a Review. The app comments on the epic, mentioning the Owner. The Owner must give an Answer (continue, change or stop) with a reason within five working days, or the Firing is marked Ignored for good. Every change after sealing is an Amendment with a reason, and loosening ones are flagged as Moved goalposts. A Ledger page shows, per Team, how many Firings were answered on time, ignored or awaiting, and how often goalposts moved. A Sample project with a Sample clock lets a judge see all of this in ten minutes.

## User Stories

1. As an Owner, I want to describe in plain words when I would rethink an epic, and have the Rovo agent turn it into measurable Conditions, so that writing exit conditions takes under two minutes.
2. As an Owner, I want to open Rovo from the epic panel with the epic already in context, so that I do not have to explain which epic I mean.
3. As an Owner, I want to add or edit Conditions with a plain form, so that I can write them without Rovo or correct what the agent proposed.
4. As an Owner, I want every Condition validated as I write it, with a reason when it is refused, so that nothing unmeasurable can be sealed.
5. As an Owner, I want to choose from five Condition types (Scope growth, Forecast slip, Date churn, Blocker age, Custom count), so that I can express the stop signals that matter for this epic.
6. As an Owner, I want to seal the Draft with one deliberate click, so that the commitment is mine and not the agent's.
7. As an Owner, I want the Baseline (child count, due date, team and throughput) recorded at the Seal and shown on the panel, so that the bar cannot drift.
8. As an Owner, I want to be refused when sealing Scope growth on an epic with no children, so that growth is never computed from zero.
9. As a team member, I want to see on the epic each Condition's current value against its Threshold, its State and the time of the last Check, so that I know how close we are.
10. As a team member, I want a "Check now" button, so that I can see current values without waiting for the daily Check.
11. As an Owner, I want Conditions checked every day even when nobody opens the epic, so that no Firing waits for someone to look.
12. As an Owner, I want a Condition to fire once when it crosses its Threshold, and not again while it stays over, so that one fact demands one Answer.
13. As an Owner, I want a comment on the epic that mentions me when a Condition fires, so that Jira notifies me and the team sees it.
14. As an Owner, I want a Review screen with the Firing's evidence (the numbers and issue keys behind it), so that I can check it by hand.
15. As an Owner, I want to ask the Rovo agent to draft a Brief from the evidence, so that I can understand the Firing quickly, and I want it to cite only values and issue keys in the evidence.
16. As an Owner, I want to answer continue, change or stop with a required reason, so that the decision is on the record.
17. As an Owner, I want my Answer posted as a comment on the epic, so that the team sees the decision.
18. As an Owner, I want a stop to close the Exit clause and settle its other open Firings, so that a stopped epic is not watched any more.
19. As a team member, I want to see that a Firing was Ignored once five working days passed without an Answer, so that silence is visible.
20. As an Owner, I want to answer late if I missed the deadline, and have it recorded as late, so that the decision is kept even though the Firing stays Ignored.
21. As an Owner, I want to amend a sealed Condition only by giving a reason, so that the bar can move but never quietly.
22. As a team member, I want each Amendment shown on the epic with before, after, who, when and why, and a Moved goalpost flag when it loosened the Condition, so that I can tell raising the bar from escaping it.
23. As a director, I want a Ledger page with, per Team, Firings, Answers on time, Ignored, awaiting, Answers by kind, Moved goalposts and Follow-through, so that I can see which commitments hold.
24. As a team member, I want the Ledger to show counts only and never name individuals, so that it judges commitments, not people.
25. As a judge, I want one button that loads a labelled Sample project with planted cases, so that I can try the app without preparing data.
26. As a judge, I want to advance the Sample clock by a day or a week and see the sample story play out, so that time-based Conditions fire in minutes.
27. As a judge, I want a banner showing the sample date, so that I never confuse sample time with real time.
28. As a judge, I want all four planted cases (Scope growth +38%, Date churn 3 moves, Blocker age 11 sample days, Forecast slip late two days running) to fire and every quiet planted Condition to stay quiet, so that I can trust the evaluator.
29. As a judge, I want one button that removes all sample data, so that my site is left clean.
30. As a judge, I want to attach an Exit clause to an epic, watch it fire and answer it within ten minutes of installing, so that I can judge the full loop.
31. As a site admin installing the app, I want every permission requested at install, so that nothing silently fails later.

## Implementation Decisions

- **Domain core (built).** Pure functions, no I/O:
  - *Evaluator*: a measured Condition, Baseline and "now" go in; a Reading (value, State, progress, evidence) comes out.
  - *Forecast*: seeded 2,000-trial Monte Carlo, 85th percentile by nearest rank, seed from condition id and check day, a 520-week cap.
  - *Clause lifecycle*: draft, seal, recordReadings, answerFiring, markIgnored, amend.
  - *Ledger* and *weekly throughput* complete the core.
  - Boundaries follow the PRD's wording: "more than" is strict, "or more" includes the Threshold.
- **Condition types.** Five types. Goal health is dropped (ADR 0006). Blocker age is the age of the oldest open blocking issue since it was created, because Jira exposes no link creation time. The PRD's per-condition windows and owners are gone: one Owner per clause, and every measure runs from the Seal.
- **Jira reader.** Turns each Condition into a measured Condition using Jira REST v3 as the app:
  - children via `parent = KEY`;
  - remaining items via `parent = KEY AND statusCategory != Done`;
  - counts via approximate-count with bounded JQL;
  - due-date changes from the changelog;
  - open blockers from `issuelinks` on the epic and its open children;
  - throughput from issues resolved in the project over 12 complete weeks, or for a Sample project from the stored sample history (ADR 0004).
  - `priorDayWasLate` comes from earlier check results, not Jira.
- **Store.** Forge SQL, insert-only (ADR 0008):
  - Tables: clause events (seal, amendment, stop), check results (one per clause per check day, upserted), firings (one per crossing), answers (one per firing), drafts (one per epic, upserted), sample projects (clock offset, story step, sample throughput).
  - Ignored is computed, never stored.
  - Migrations run on install. Resolvers report "storage is still being set up" until the schema is ready.
  - The repository rebuilds the clause aggregate from rows and inserts only new events.
- **Check runner.** Loads a clause, measures, evaluates with the project's clock (Sample clock or real), records readings, inserts new firings and the check result, and comments on the epic for each new Firing. It is idempotent per clause and check day.
  - Triggers: one daily scheduled trigger (900 s timeout, fan out per clause if needed); "Check now"; panel open when the last Check is older than a few hours; each Sample clock advance.
- **Identity and permissions.** The Owner is the account that clicks Seal (resolver context). Only the Owner can seal, amend and answer. Daily checks run as the app. Sample data loading runs as the user, who must be an admin. Scopes, all requested in the first production deploy: `read:jira-work`, `write:jira-work`, plus the `sql` module.
- **Team.** Recorded at the Seal: the epic's Team field value when present, else the project name.
- **Notifications.** An ADF comment on the epic mentions the Owner on each Firing and records each Answer.
- **UI (UI Kit, ADR 0005):**
  - `jira:issuePanel` limited to epics: draft form, "Write conditions with Rovo", Seal, sealed view with readings and last-check time, amendments log, and open Firings with a Review modal holding evidence, a "Draft brief with Rovo" button and the answer form.
  - One `jira:globalPage` with two tabs: Ledger, and Sample data (load, advance one day or one week, sample date banner, remove).
  - A `jira:issueContext` status lozenge only if time allows.
- **Rovo (ADR 0002, 0007).** One `rovo:agent` and these actions:
  - `propose-conditions` (CREATE): writes the Draft for the epic in context, through the same validation as the form, and returns the problems for the agent to fix.
  - `get-clause` (GET): the clause, readings and open Firings for the epic.
  - `get-firing-evidence` (GET): the evidence for one Firing.
  - `save-brief` (CREATE, stretch): stores the Brief after a citation check rejects any issue key or number not in the evidence.
  - `rovo.open` buttons open the agent with a prompt that names the epic or Firing.
  - The agent never seals and never answers. There are no backend agent calls and no Forge LLM calls. No `rovo:mcp` or `rovo:skill`.
- **Sample data.** A labelled project created by the user. It holds epics with children, blockers, a seeded 12-week throughput history, and sealed sample clauses for the four planted cases, plus one quiet Condition per type. A story script runs on each clock advance: add children, move due dates, resolve items. Removal deletes everything the loader created.
- **Distribution.** Production deploy with sharing status "Sharing", Jira only, no license in the manifest. The link is tested on a second site under a different admin account and left untouched until judging ends on 2027-02-03.

## Testing Decisions

- A good test calls a module the way its user does and checks what that user would see. Expected values come from the PRD's numbers, worked examples or probability, never from re-running the code's own method.
- **Seams (agreed in round 1, Q15):**
  1. *Evaluator*: done, 21 tests.
  2. *Clause lifecycle*: done, 17 tests. It extends to the check runner with in-memory fakes for the store, the Jira client and the clock.
  3. *Jira reader*: tested against recorded Jira REST responses, captured from the demo site once it exists.
- Not automated: UI, Rovo and Forge SQL. Each gets a scripted manual check on the demo site, written into its ticket.
- Prior art: `test/domain/*.test.ts`.

## Out of Scope

Goal health and Teamwork Graph; `rovo:mcp`, `rovo:skill` and `app.rovo`; Confluence decision pages; the weekly director digest; story points; initiatives; Forge LLM calls; automatic briefs on firing; holiday calendars; individual scores of any kind.

## Further Notes

- Risks carried from research:
  - Rovo write actions are not reliably invoked (FRGE-1601). The form is the fallback.
  - Scheduled triggers can stall, so the panel shows the last-check time and checks when opened.
  - SQL schema readiness on a fresh install.
  - `rovo.open` is in Preview.
  - Day-one tests for each are listed in `docs/research/forge-platform.md` and `docs/research/forge-rovo-graph.md` under "Open questions".
- Novelty: Codegeist 2026 already has entries named "Decision Tripwire" and "Prereg" ("without moving the goalposts"). The pitch leads with the Seal, the forced Answer, Ignored and the Ledger, never with detection.
- Rules that shape delivery are in `docs/research/codegeist-2026-rules.md`: the app must function as shown in the video; materials in English; a text description and a bonus write-up for Best Agents.

## Addendum: decisions from review 1 (2026-12-14)

Two fresh-context EGM reviewers (design, implementation readiness) found the spec not ready. Every finding was checked and accepted. These decisions override the sections above where they differ.

1. **Check identity.**
   - A check day is the UTC date on the clause's clock. Each clause has one check result per check day, and a re-run on the same day replaces it.
   - Firings are keyed by (clause, condition, crossing), where crossing is the number of earlier firings of that condition plus one. A racing duplicate insert hits the key and is ignored. Built and tested.
   - `priorDayWasLate` is the `late` flag in the newest result from an earlier check day.
   - "Advance one week" measures Jira once, then stores seven daily evaluations.
2. **Unmeasured readings.**
   - A Jira error, missing permission, invalid JQL, or 401/403/429 gives an `unmeasured` reading with its reason. It changes nothing (built and tested), the panel shows "Could not check: reason", and the next Check retries.
   - Sealing first measures every condition once and refuses any that come back unmeasured.
3. **Store DDL.** Ids and ISO timestamps are stored verbatim as TEXT, and JSON goes in TEXT columns.
   - `clause_event(clause_id, seq, kind, epic_key, project_key, team, actor, reason, body, at)` with key (clause_id, seq). `clause_id` is `<epicKey>~<n>`, n being that epic's number of seals plus one, so a double-clicked Seal collides.
   - `check_result(clause_id, check_day, readings, checked_at)` with key (clause_id, check_day).
   - `firing(clause_id, condition_id, crossing, fired_at, reading)` with key (clause_id, condition_id, crossing).
   - ~~`answer(...)` table~~ (changed 2026-12-14 while building): an answer is a clause event of kind `continue`, `change` or `stop`, with the firing id, reason and look-again level in `body`. Every owner action on a clause then takes the next seq, so any two racing actions (two answers, or an answer and an amendment) collide, and one is refused with "This clause changed elsewhere; reload".
   - `notice(clause_id, condition_id, crossing, kind, comment_id, claimed_at, posted_at)` with key (clause_id, condition_id, crossing, kind).
   - `draft(epic_key, conditions, updated_by, updated_at)` keyed by epic_key.
   - `sample_state(id, state)`, a single row whose JSON holds the project, the Owner, the load time, the clock offset, every created key, and the story steps done (changed 2026-12-14 while building: one JSON row is enough for a single-writer record). `sample_job(id, kind, started_at, error)` is the one job slot: a job is claimed before it is queued, so two clicks cannot run two jobs. The throughput history is a constant in code, not a stored column.
   - Exceptions to insert-only: draft (upsert), check_result (same-day replace), sample_state (clock and step), and the sample purge. A stop is one answer row; the settling of other open firings is derived when the clause is loaded.
   - An amendment is one insert at seq = max + 1. A key conflict returns "This clause changed elsewhere; reload".
4. **Ledger and storage gate.**
   - The ledger is computed in memory by the tested domain `ledger()` over loaded clauses. SQL is chosen for unique keys, not aggregation (ADR 0008 amended).
   - Schema migration runs in one place (`ensureSchema`).
   - Go/no-go on 2026-12-16: if a fresh install on the second site is not ready within 2 minutes, switch to key-value storage plus custom entities.
5. **Sample data without creating a project.**
   - The judge picks a software project. The loader creates labelled sample epics and children there with `write:jira-work` only, so judges are never asked for `manage:jira-configuration`.
   - The Sample clock is a single installation-wide offset, applied to clauses on sample epics.
   - The seal time stays real, because it is compared with Jira's timestamps. Check days, firing times, answer times and Ignored deadlines use the clause's own clock. The ledger takes each clause's own "now" (built and tested).
6. **Sample story.** Teams and baselines below. "Fires" are the four planted cases; "Quiet" conditions must never fire.

   | Epic (team) | Sealed at load | Fires | Quiet |
   |---|---|---|---|
   | Checkout redesign (Payments), 20 children | scope > 30%, date churn ≥ 3, custom count ≥ 5 on its escalation label (1 issue) | scope (week 1, +8 = 40%); date churn (third move in week 2) | custom count |
   | Search relevance (Search), 12 open children | forecast target = load day + 30; scope > 50%; blocker > 30 days | forecast (late on day 0 and day 1) | scope, blocker |
   | Data export (Platform), 8 children, 1 open blocker made at load | blocker > 10 days; date churn ≥ 3; forecast target = load day + 365 | blocker (day 11, in week 2) | date churn, forecast |
   | Mobile onboarding (Growth), 21 children, not sealed | the judge writes their own clause | n/a | n/a |

   - The stored sample throughput (12 weeks, about 2 a week) makes the Search forecast late and keeps Data export's on time.
   - Week 1: add 8 children to Checkout and 8 to Mobile onboarding (21 to 29, the video's 38%), and move Checkout's due date once.
   - Week 2: move Checkout's due date twice more, and resolve 2 Search children.
   - Week 3: no Jira change. After week 3 the advance buttons are disabled, with "The sample story is complete".
   - Expected: all four planted cases fire by the end of week 2; no quiet condition fires through week 3; week-1 firings left unanswered show as Ignored in week 2.
   - Each advance runs in an async consumer (900 s) while the page polls. Issues are tagged with their step number so a retried step does nothing twice. Counts after a step use exact paged `search/jql`, retried until they match the step's expected totals (at most 30 s).
   - "Remove sample data" permanently deletes the loader's issues by their stored keys, plus the rows for clauses on sample epics and the sample state. To be tested as load, remove, load on the second site.
7. **Jira reader.**
   - Exact counts come from paged `search/jql` (keys only, 100 a page, capped at 1,000). Approximate-count is not used.
   - Custom JQL is validated as the user, at draft and at Seal, by running the count. Reviews show the count and the JQL, never issue keys the viewer might not be allowed to see.
   - Throughput counts the project's resolved issues of the same issue types as the epic's children.
   - A forecast cannot be sealed with fewer than 4 active weeks in the last 12 (built and tested).
8. **Notifications.**
   - For each kind of notice (fired, answered, ignored), the app claims the notice row first, and only the claimer posts the comment and stores its id.
   - Each check reposts any notice that was claimed but not posted within 10 minutes.
   - The ignored notice is posted once, by the first check after the deadline.
   - A day-3 reminder is a stretch goal.
9. **Re-arming (ADR 0001 amended).** "Continue" requires a look-again level and "change" may give one. The condition re-arms at that level, and a level that has already been passed is refused. Built and tested.
10. **Draft integrity.** Seal sends the conditions the Owner sees, and the server seals only if they equal the stored draft. Otherwise it says: "The draft changed since you opened it (perhaps by Rovo); review it and seal again". The open panel polls for draft changes.
11. **Rovo inputs.** `propose-conditions` takes one string input, `conditions`: a JSON array in the form's shape, run through `parseConditions`. Ids are assigned by the server. The epic and the user come only from the action context. Story 15's code check holds only if `save-brief` ships; until then the brief lives in Rovo chat, and the GET action returns evidence only.
12. **Wording.** Scope growth and date churn measure from the Seal. Blocker age, custom count and forecast slip are point-in-time measures, checked from the Seal onward.
13. **Goals.** The judge completes the loop in 10 minutes; 4 of 4 planted cases fire; there are 0 false fires; every firing ends with an answer or Ignored.
14. **Alternatives rejected.**
    - Jira event triggers instead of polling: time-based types still need the clock, and per-issue events add volume.
    - Creating a sample project: needs a broad permission from judges.
    - An automatic brief when a condition fires: impossible, because Forge cannot call a Rovo agent from backend code (ADR 0007).
    - Key-value storage: kept as the fallback in ADR 0008.
15. **Team lookup.** At the Seal, the team is the value of the epic's Atlassian Team field: the field whose schema custom type is Atlassian's team field, looked up once through the field list. Otherwise it is the project name. Sample clauses store the team names given in item 6. The Baseline's due date and throughput are kept for display and for the forecast history rule; only the child count and the seal time feed the evaluator.
