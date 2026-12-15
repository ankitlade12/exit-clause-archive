# Exit Clause

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue)](LICENSE)
[![Atlassian Forge](https://img.shields.io/badge/Atlassian-Forge-0052CC?logo=atlassian&logoColor=white)](https://developer.atlassian.com/platform/forge/)
[![Jira](https://img.shields.io/badge/Jira-issue_panel_and_global_page-0052CC?logo=jira&logoColor=white)](manifest.yml)
[![Rovo agent](https://img.shields.io/badge/Rovo-agent_with_4_actions-6554C0)](manifest.yml)
[![Tests](https://img.shields.io/badge/tests-159_passing-2ea44f)](test)

Alerts are cheap; answers are rare. Exit Clause seals an epic's stop conditions before work starts, fires them from live Jira data, and keeps score of whether the team answers: continue, change or stop.

**Built for:** [Atlassian Codegeist 2026](https://codegeist2026.devpost.com) (Apps for Software Teams) · **Runs on:** Atlassian Forge, in Jira Cloud with Rovo · **Decisions:** [docs/adr](docs/adr/)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/architecture-dark.png">
  <img src="docs/images/architecture-light.png" alt="Architecture diagram. An epic owner, in the browser, works in Jira Cloud through three surfaces: the Epic panel (an issue panel), the Exit Clause page (overdue epics and the ledger) and Rovo chat with the Exit Clause agent. The panel and the page invoke the Resolver, and Rovo chat calls the Rovo actions; both are functions on Atlassian Forge. The Resolver hands sample jobs to a queue consumer, the Sample worker, and a scheduled trigger runs the Daily check. Every function writes insert-only rows to Forge SQL, which holds the clause history, and reads and writes Jira through the Jira REST API, as the user or as the app." width="100%">
</picture>

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/images/overdue.png" alt="The Overdue epics tab of the Exit Clause page. It reads: 14 open epics are past their due date with no exit clause; the longest is 939 days overdue. An Ask Rovo where to start button sits above a table of epics, longest overdue first, with project, status, due date, days overdue and last update; MOBL-1 iOS Platform Update leads at 939 days." width="100%">
<p><b>Find.</b> Open epics past their due date with no exit clause, longest overdue first, searched as the viewer. No setup.</p>
</td>
<td width="50%" valign="top">
<img src="docs/images/panel-overdue.png" alt="The Exit Clause panel on epic MOBL-1. A warning reads 939 days past its due date: due 2024-05-20 and still open, with no exit clause watching it. Below it, a Write conditions with Rovo button and a form to add a scope-growth condition." width="100%">
<p><b>Write.</b> The epic's panel says how far past due it is. Draft one to three conditions with the form, or in plain words with Rovo, then seal them.</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/images/fired.png" alt="A sealed exit clause on a sample epic. A warning reads Fired: child items grow more than 30% after sealing. Fired 2026-12-16; grew 40% since the seal, 20 child items then and 28 now; the Owner answers continue, change or stop by 2026-12-23, or it is recorded as ignored. A Review and answer button is followed by the three conditions, each with a progress bar, a Fired or Armed label and its reading in words." width="100%">
<p><b>Fire.</b> Code checks the sealed conditions every day. A crossing fires once, comments on the epic for the Owner, and starts a five-working-day clock.</p>
</td>
<td width="50%" valign="top">
<img src="docs/images/answer.png" alt="The answer form under a fired condition. A Draft brief with Rovo button notes that Rovo cites only the stored evidence and the decision is yours. Change is selected among continue, change and stop, the level to look again stays at 30%, and the reason reads: Payments added the wallet work; splitting it into its own epic, this one keeps the date. A Record answer button follows." width="100%">
<p><b>Answer.</b> Continue, change or stop, with a reason posted on the epic. Rovo can draft a brief from the stored evidence; only the Owner decides.</p>
</td>
</tr>
<tr>
<td colspan="2" valign="top">
<img src="docs/images/ledger.png" alt="The follow-through ledger. It leads: 50% follow-through, 1 of 2 firings answered within five working days, 1 ignored; 4 conditions fired in all, 2 still await an answer, and no goalposts moved. Tables by team and by project count fired, answered on time, ignored, awaiting answer, continue, change, stop, moved goalposts and follow-through." width="100%">
<p><b>Keep score.</b> The ledger leads with follow-through, then counts answers, ignored firings and moved goalposts by team and by project. Counts only: no person is named.</p>
</td>
</tr>
</table>

Exit Clause is a Forge app for Jira. Before work starts, a team writes down when an epic should stop and be looked at again: child items grow by more than a percentage, the forecast slips past a date, the due date moves too often, a blocker sits too long, or a JQL count passes a line. The Owner seals those conditions. From then on, code checks them every day against live Jira data, and when one fires, the Owner has five working days to answer continue, change or stop, with a reason. A firing left unanswered is recorded as ignored, and loosening a sealed condition counts as a moved goalpost.

Plenty of tools raise alerts. Exit Clause is about what happens next: it records whether anyone answered, and the ledger shows each team's follow-through.

Exit Clause is an entry in Atlassian Codegeist 2026, in Apps for Software Teams, with a Rovo agent.

## Try it

You need a Jira Cloud site with Rovo, and a site admin to install the app.

1. Install Exit Clause from the installation link on the Codegeist submission (Jira only).
2. Open **Apps > Exit Clause**. The **Overdue epics** tab lists the open epics on your site that are past their due date with no exit clause. Open one: its Exit Clause panel says how many days it is past due. Optionally, select **Ask Rovo where to start**: the agent lists the overdue epics and, for the one you pick, saves a draft for the epic's Owner to review and seal.
3. On the **Sample data** tab, choose a Jira software project and select **Load sample data**. In about a minute it creates four sample epics labelled `exit-clause-sample`, three of them already sealed.
4. Open the **Mobile onboarding** sample epic. If it shows no Exit Clause panel, select **Apps** under the epic's title, then **Exit Clause**.
5. Select **Write conditions with Rovo** and describe the clause in your own words, for example "Rethink this if it grows more than 30% or the forecast slips past June 30, 2027". Confirm the conditions Rovo shows; the draft appears in the panel. Then select **Seal exit clause**.
6. On the Sample data tab, select **Advance one week**. Planted conditions fire, and each firing comments on its epic for the Owner. The Mobile epic grows from 21 to 29 child items, 38% above the seal.
7. On a fired epic, select **Review and answer**. Try **Draft brief with Rovo**, then choose continue, change or stop, give a reason and select **Record answer**.
8. Advance one more week. Firings left unanswered for five working days become ignored. The **Ledger** tab leads with the follow-through rate.
9. Select **Remove sample data** when you are done.

## How it works

The rules live in `src/domain`: plain TypeScript with no Forge code, so every rule is tested without Jira.

- **Code decides, the agent drafts** ([ADR 0002](docs/adr/0002-code-decides-agent-drafts.md)). The Rovo agent turns plain words into conditions through the same validation as the form, finds overdue epics, and drafts review briefs from stored evidence. Only code measures and fires, and only a person seals or answers.
- **One firing per crossing** ([ADR 0001](docs/adr/0001-firings-once-per-crossing.md)). A firing is keyed to its condition and the crossing, so a repeated or racing check changes nothing.
- **Insert-only history** ([ADR 0008](docs/adr/0008-forge-sql-insert-only.md)). Seals, amendments, check results, firings and answers are rows in Forge SQL. Unique keys stand in for transactions, so an answer can never be overwritten by a check.
- **Moved goalposts** ([ADR 0003](docs/adr/0003-moved-goalpost-means-loosening.md)). Every amendment needs a reason and is logged; the ledger counts the ones that loosen a condition.
- **A sample clock** ([ADR 0004](docs/adr/0004-sample-clock.md)). Sample epics run on their own clock, so the whole three-week story plays in minutes while the rest of Jira keeps real time.

```mermaid
flowchart TD
  overdue["Overdue epics:<br/>open, past due, no exit clause"] --> draft["Draft one to three conditions,<br/>by form or with Rovo"]
  draft --> seal["The Owner seals them;<br/>the baseline is recorded"]
  seal --> check{"Daily check:<br/>code reads live Jira data"}
  check -->|nothing crossed| check
  check -->|a condition crosses| fire["Fires once:<br/>a comment for the Owner"]
  fire --> wait{"Answered within<br/>five working days?"}
  wait -->|continue, change or stop| answered["Answer and reason<br/>posted on the epic"]
  wait -->|no| ignored["Recorded as ignored"]
  answered --> ledger[("Ledger:<br/>follow-through by team and project")]
  ignored --> ledger
  answered -.->|continue or change| check
  seal -.->|amend, with a reason| moved["Logged; loosening<br/>counts as a moved goalpost"]
  moved --> ledger
```

The Rovo agent has four actions: **propose-conditions** saves a draft on an epic the user can see, **get-clause** and **get-firing-evidence** read what is stored, and **find-overdue-epics** runs the same search as the Overdue epics tab, as the user.

## Verification

- 159 tests in 23 files pass (`npm test`), the typecheck is clean (`npx tsc --noEmit`), and `forge lint` reports no issues.
- On a Jira Cloud site, on 2026-12-14: the Overdue epics tab listed 14 epics, longest 939 days overdue; the agent listed the same epics and saved a draft on the one named; the sample story fired, took an answer, marked an unanswered firing ignored, and the ledger read 50% follow-through. The screenshots above are from that run.

## Privacy

- **Stored, in Forge SQL on Atlassian's platform:** drafts, sealed conditions, amendments, daily readings, firings, answers and the reasons people give, with the Atlassian account IDs of the people who drafted, sealed, amended or answered.
- **Read from Jira:** epics and their child items, due dates, statuses and change history. Searches and visibility checks run as the signed-in user, so the Overdue epics tab and the agent show only epics that person can see; measuring conditions, in the panel and in the daily check, reads as the app.
- **Written to Jira:** a comment on the epic when a condition fires and when it is answered, and sample issues only when you load sample data.
- **Nowhere else:** the manifest declares no external hosts, so no data leaves Atlassian. The ledger shows counts only and names no person.

## Prior work

Exit Clause builds on known ideas and doesn't claim to have invented them: kill criteria, which Annie Duke describes in *Quit*; tripwires, from Chip and Dan Heath's *Decisive*; the pre-mortem; and pre-registration, where a study's analysis is fixed before the data arrives. What Exit Clause adds is the follow-through: a deadline for the answer, an ignored firing kept on the record, and a ledger that counts both.

## Setup

Every command runs through [mise](https://mise.jdx.dev), which pins Node 24 for this repository only. The Forge CLI refuses newer Node versions.

```sh
brew install mise
mise install
mise exec -- npm ci
mise exec -- npm test
mise exec -- npx tsc --noEmit
mise exec -- npx forge lint
```

To run your own copy, register it under your Atlassian developer account, then deploy and install it:

```sh
mise exec -- npx forge register
mise exec -- npx forge deploy
mise exec -- npx forge install
```

Run the Forge CLI as `npx forge` inside mise: another tool named `forge` may be on your PATH.

## Layout

- `src/domain`: conditions, evaluation, forecasts, the clause lifecycle, the ledger and history replay. No platform code.
- `src/app`: sealing, checking, answering, amending, notices, the ledger, overdue epics, sample data and the agent's actions, over store and Jira ports.
- `src/jira`: the Jira REST reader, the sample-data writer and the Forge adapter.
- `src/store`: Forge SQL migrations and stores.
- `src/frontend`: the UI Kit epic panel and the Exit Clause page.
- `src/index.ts`: Forge entry points (resolvers, the queue consumer, the scheduled trigger and the Rovo actions).
- `test`: Vitest suites for the domain, the services and the Jira reader.
- [`GLOSSARY.md`](GLOSSARY.md): the domain language. [`docs/adr`](docs/adr/): the decisions.

## License

Apache License 2.0. See [LICENSE](LICENSE).

The architecture diagram was drawn with [stack-diagram](https://github.com/caru-ini/stack-diagram), with the Jira and Rovo logos from Atlassian's [@atlaskit/logo](https://www.npmjs.com/package/@atlaskit/logo) package, the Atlassian logo from [svgl](https://svgl.app) and icons from [Lucide](https://lucide.dev). Atlassian, Jira, Rovo and Forge are trademarks of Atlassian, and showing them implies no endorsement.
