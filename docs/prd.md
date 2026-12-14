# Exit Clause PRD for Codegeist 2026

> Text transcription of `Tripwire PRD for Codegeist 2026.pdf` (9 pages), made on 2026-12-14 so agents and reviewers can read it as text. The PDF is the source; if they disagree, the PDF wins. LaTeX in the original is rendered as plain formulas here.

Dec 14, 2026 · Ankit Hemant Lade

## Summary

Exit Clause lets a team write, at the moment it commits to a plan, the conditions under which it will stop and look again. It then seals those conditions, watches them in live Jira and Teamwork Graph data, and records whether the team kept its word.

**What is new:** risk flags and forecasts already exist. Nothing found binds stop conditions written in advance to a decision, locks them against quiet edits, and keeps score of whether teams act when they fire.

**Name:** the working name changed from Tripwire to Exit Clause. A Marketplace app called Tripwire, Dependency Slip Alerts for Jira already exists. Exit Clause has not been checked for conflicts yet.

**Category:** Apps for Software Teams.

**Bonus target:** Best Agents (a Rovo agent plus shared actions). Teamwork Graph and MCP use are shown too, but one submission can win only one bonus.

**Deadline:** Dec 22, 2026 at 12:00pm PST, which is 2:00pm in Dallas.

**One line pitch:** every big decision gets an exit clause, and Exit Clause makes sure someone reads it when it matters.

## Novelty check

The individual signals are not new; the commitment around them is. Exit Clause must never pitch itself as risk detection or forecasting, as the Marketplace is full of both.

| Existing thing | What it does | What it lacks |
|---|---|---|
| Tripwire, Dependency Slip Alerts | Alerts when a dependency slips | Fixed signal, no decision, no commitment |
| Epic Progress Bars | Flags epics at risk, overdue, stalled or growing in scope | Thresholds set by the tool, not by the team in advance |
| Stuck Issues Guard | Threshold alerts on stuck or blocked issues | Issue level, no decision or review |
| Monte Carlo apps such as FinishLine Forecast | Probability of hitting a date | Shows odds, asks nothing of anyone |
| Premortem, Risk Assessment | Lists what could go wrong with an issue | Risks are listed, never watched or resolved |
| Decision logs such as Simple Decision Log | Record decisions and their status | No conditions, no monitoring |
| Anchorr | Checks new issues against past product decisions | Tests new work, not the decision itself |
| Kill criteria practice (Mind the Product) | Advice to write exit conditions before launch | A method on paper, no product |

Four things together have no match in the searches:

1. Conditions are written by decision makers before work starts and attached to the decision.
2. Conditions are sealed. Any later change is logged as a moved goalpost with a reason.
3. When a condition fires, the owner must choose continue, change or stop. Silence is recorded as ignored.
4. A ledger shows, per team, how often fired conditions were acted on.

Searches ran on Dec 13 and 14, 2026. This is not proof that nothing similar exists, and the Codegeist gallery is still unpublished.

## Problem and users

Teams keep funding work long after the reasons for it have gone, because nobody agreed in advance what "gone" would look like.

The fix is well known: Mind the Product argues for defining exit conditions alongside success metrics before a feature ships, and minware lists missing kill criteria as an anti pattern that lets work persist past its usefulness. The practice fails in day to day work for three reasons:

- The criteria live in a document nobody reopens.
- Nobody is watching the data that would trigger them.
- When the moment comes, the bar quietly moves instead of the plan.

Users have asked for parts of this inside Atlassian for years, including a way to mark assumptions on any page and collect them in one list, and a way to record assumption tests and whether they passed.

| Who | What hurts today | What Exit Clause gives them |
|---|---|---|
| Engineering or product lead who owns the decision | Finds out late that the plan stopped making sense | A review request the day a condition fires, with evidence |
| Team doing the work | Keeps building something everyone privately doubts | A legitimate, agreed way to stop |
| Director or portfolio owner | Cannot see which commitments still hold | A ledger of fired, resolved and ignored conditions |

## Goals, non goals and success metrics

The submission succeeds if a judge can attach an exit clause to an epic, watch it fire on sample data, and resolve it, all within ten minutes of installing.

### Goals

- Make writing measurable exit conditions take under two minutes per decision.
- Detect every fired condition within one day.
- Force an explicit continue, change or stop answer for every fired condition.
- Show follow through per team in one report.

### Non goals

- Exit Clause does not decide whether to stop. People do.
- It is not a forecasting tool or a risk register; it uses simple versions of both only as inputs.
- It does not score individuals.
- Confluence decision pages are out of scope for the hackathon build (see Architecture).

### Success metrics for the demo

| Metric | Target |
|---|---|
| Time from install link to first sealed clause | Under 10 minutes |
| Conditions written by the agent that the evaluator can measure | 100% |
| Fired conditions detected on seeded data | All 4 planted cases |
| False fires on seeded data | 0 |

After launch, the metric that matters is the share of fired conditions resolved within five working days.

## Product

An exit clause is one to three conditions attached to a Jira epic or initiative, each with a threshold, a window and an owner.

### User stories

1. As a decision owner, I describe in plain words when I would want to rethink this epic, and the agent turns it into measurable conditions I can accept or edit.
2. As a decision owner, I seal the clause so later edits are visible to everyone.
3. As a decision owner, I get a review request when a condition fires, with evidence and a drafted brief.
4. As a decision owner, I answer continue, change or stop with a reason, and the answer is recorded on the epic.
5. As a team member, I can see on the epic which conditions are armed and how close each one is.
6. As a director, I see which teams act on fired conditions and which let them sit.

### Condition types for the hackathon build

| Type | Example a team would write | Measured from |
|---|---|---|
| Scope growth | Child items grow more than 30% after sealing | Jira search on the epic's children |
| Forecast slip | The 85% forecast date passes March 31 | Team throughput and remaining items |
| Date churn | The epic's due date moves 3 or more times | Jira changelog |
| Blocker age | Any blocking issue stays open more than 10 days | Issue links |
| Goal health | The linked goal is reported off track twice in a row | Teamwork Graph goal updates |
| Custom count | A JQL query returns 5 or more results | Jira search |

### Screens

- An epic panel showing each condition, its current value against its threshold, and its state.
- A setup flow where the owner talks to the agent, reviews conditions, then seals.
- A review screen with the fired condition, evidence, the brief and three answers.
- A project page with the follow through ledger.

If time allows: Confluence decision pages as a second place to attach clauses, and a weekly digest for directors.

## Signals and math

Every condition is evaluated by plain code once a day, and each result stores the numbers behind it so a judge can check by hand.

**Baseline at sealing.** When a clause is sealed, the app saves the epic's child count, due date, linked goal and the team's throughput history. All later comparisons use that snapshot, so the bar cannot drift.

**Scope growth.**

    growth = (children_now - children_sealed) / children_sealed

The condition fires when growth is above the threshold. Story points replace counts if the project uses them.

**Forecast slip.** A Monte Carlo simulation runs 2,000 trials. Each trial draws weekly throughput at random from the team's last 12 weeks of resolved items and counts the weeks needed to finish the remaining items. The 85th percentile finish date is compared to the date in the clause. The condition fires only after it is late on two daily checks in a row, to avoid noise from one bad week.

**Date churn.** The number of due date changes on the epic since sealing, read from the changelog.

**Blocker age.** The oldest open issue linked as "is blocked by", in days.

**Goal health.** The linked Atlassian goal's last two status updates, read through Teamwork Graph. If status values are not exposed on goal updates, the type is dropped from the build.

**Custom count.** The result count of a saved JQL query, compared to the threshold.

**States.** Each check sets a condition to armed (below 75% of the threshold), near (75% to 100%), or fired. Near is shown on the epic panel but sends nothing.

## Deterministic versus AI boundary

Code decides whether a condition fired; the agent only helps people write conditions and read results.

| Job | Done by | Rule |
|---|---|---|
| Turn a plain sentence into conditions | Rovo agent | Must output one of the six condition types with a number and a window, or ask a question |
| Check a condition is measurable | Code | Rejects any condition the evaluator cannot compute |
| Seal and log amendments | Code | Any change after sealing needs a reason and is shown as a moved goalpost |
| Evaluate conditions | Code | Formulas in Signals and math |
| Draft the review brief | Rovo agent | May only cite values and issue keys the evaluator returned |
| Continue, change or stop | A person | Required within five working days, otherwise recorded as ignored |
| Ledger figures | Code | Counts only, by team and project |

The app makes no Forge LLM calls, as Forge LLM usage is billed to the developer per token with no free quota. Rovo covers the language work.

## Rules and submission checklist

Everything below comes from the official rules, the overview, and organizer replies in the forum.

- Register on Devpost and enter as an individual. The work must be original and solely yours, so keep employer code out.
- Build on a Rovo enabled site from `forge site provision`, not a standard trial.
- Install in Jira only. A known bug blocks MCP tools when an app sits in both Jira and Confluence.
- Create the install link through Forge sharing and test it on a second site.
- Write setup steps for judges: it needs Jira and Rovo, an org admin to grant graph scopes, then the sample data loader.
- Record a demo under five minutes, public on YouTube, with no third party trademarks or copyrighted music.
- State the category (Software Teams) and the bonus entered (Best Agents) in the materials.
- Explain how the app uses Forge, Jira, Rovo and Teamwork Graph.
- Answer the required form question on AI coding tools used.
- Add `app.rovo` metadata if the app ships a `rovo:mcp` module. From Jan 5, 2027 deploys without it are blocked, and judging starts that day.
- Submit before Dec 22, 12:00pm PST. No edits are allowed afterwards.

Judging is a pass or fail viability check, then five equal criteria: technological implementation, design, potential impact, innovation, presentation. Judges' sites will have Rovo, the Teamwork Graph API and Forge LLMs.

## Demo video script

The video follows one epic from commitment to an honest stop in under five minutes.

| Time | On screen | Words |
|---|---|---|
| 0:00 to 0:25 | An epic in its eighth month, still "in progress" | Everyone on the team knew it should have stopped in March. Nobody had agreed what stopping would look like. |
| 0:25 to 1:20 | Owner types "rethink if this drags past Q1 or keeps growing"; agent proposes two conditions; owner seals | Exit conditions, written while everyone is still calm. |
| 1:20 to 1:50 | Owner tries to raise a threshold; the edit asks for a reason and shows a moved goalpost | The bar can move, but never quietly. |
| 1:50 to 2:50 | Sample data advances; scope grows 38%; the condition fires; the review opens with evidence and a drafted brief | The app watched so nobody had to. |
| 2:50 to 3:30 | Owner chooses change, cuts scope, writes a reason; the epic panel updates | A real decision, on the record. |
| 3:30 to 4:15 | Ledger: fired, resolved, ignored, goalposts moved, by team | Leaders see which commitments still hold. |
| 4:15 to 4:45 | Built on Forge with a Rovo agent, shared actions and Teamwork Graph | Every big decision gets an exit clause. |

Record in the real product on a dev site, with captions, and upload two days early.

## Risks and open questions

The biggest risk is that judges see a risk flag app; the pitch and demo must lead with sealing and resolution, not detection.

| Risk | Why it matters | Fallback |
|---|---|---|
| Judges see another risk or forecast app | Innovation score drops | Open the video on the moved goalpost and forced answer, not on the alert |
| Scheduled triggers stop firing silently | A developer reported a trigger dead for about 36 hours | Also evaluate when the epic panel opens, and show the last check time |
| Goal status not readable through the graph | Goal health type fails | Drop the type, keep the graph linking epics to goals and teams |
| Graph queries return nothing | A missing scope gives empty results with no error | Test each persisted query on day one |
| Throughput history too thin on a judge's site | Forecast slip looks broken | The sample data loader seeds 12 weeks of history |
| Teams feel judged by the ledger | Adoption and ethics | Team level figures only, no individual scores |
| Name conflict | Exit Clause is unchecked | Check the Marketplace and Devpost on Dec 14 |

### Open questions to settle on Dec 14

- Does `AtlassianGoalUpdate` expose a status value through a persisted query?
- Can the agent's actions write a sealed clause directly, or must the owner confirm in the panel?
- Forge SQL or key value storage for clause snapshots?
