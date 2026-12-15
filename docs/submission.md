# Devpost submission: Exit Clause

Paste-ready text for the Codegeist 2026 "Enter Submission" form. Before pasting, check the item marked **verify**: it depends on the production install, and the text must only claim what the video shows working.

## Form fields

- **Project name:** Exit Clause
- **Elevator pitch (under 200 characters):** Alerts are cheap; answers are rare. Exit Clause seals an epic's stop conditions before work starts, fires them from live Jira data, and tracks whether teams answer: continue, change or stop.
- **Category:** Apps for Software Teams
- **Bonus prize:** Best Agents (Rovo/Assignable agents)
- **Installation link:** the production link from the developer console, distribution set to Sharing, Jira only. **Verify** it installs on a site outside your organization.
- **Video:** public YouTube link, under five minutes, no third-party music.
- **Built with:** atlassian-forge, forge-ui-kit, forge-sql, rovo, jira, jira-cloud-rest-api, typescript, react, vitest
- **AI tools question:** Claude Code (Anthropic) was used to research the Forge platform, write code and tests, and review the work. Product idea, scope and every decision recorded in the repository are mine.

## About the project

### Inspiration

Every team has an epic that everyone knew should have stopped months ago. Nobody agreed in advance what stopping would look like, so every slip was explained away one at a time. Risk flags and forecasts already exist, and they fire into the void: alerts are cheap, answers are rare. What is missing is a promise, made while everyone is still calm, that binds a decision to the conditions under which it gets looked at again, and a record of whether the promise was kept.

### What it does

Exit Clause attaches an exit clause to a Jira epic: one to three conditions under which the Owner agrees, in advance, to stop and look again. Most tools stop at the alert. Exit Clause is built around the answer: a decision owed by the epic's Owner, a deadline for it, and a team-level record of whether answers came.

- **Find:** the Overdue epics tab lists the open epics on the site that are past their due date with no exit clause watching them, longest overdue first. It searches as the viewer, so it lists only epics they can see, and an overdue epic's own panel says how many days it is past due. On our One Atlassian test site it found 14 open epics, the longest more than 900 days past due.
- **Write:** five condition types, each a rule code can measure: scope growth (child items grow more than X% after sealing), forecast slip (the 85% forecast finish date passes a target on two daily checks in a row), date churn (the due date moves N times), blocker age (a blocking issue stays open more than N days) and custom count (a JQL query returns N or more issues).
- **Seal:** sealing records a baseline (child items, due date) and the first reading of every condition. From then on the clause cannot change quietly.
- **Watch:** a daily check measures every open clause in live Jira data. Each condition shows its state, its progress toward firing, and its reading in words: "Grew 40% since the seal: 20 child items then, 28 now".
- **Fire:** when a condition crosses its threshold it fires once, posts a comment on the epic that mentions the Owner, and opens a review in the epic's panel with the evidence in view.
- **Answer:** the Owner answers continue, change or stop, with a reason, within five working days. Continue sets the level at which to look again; stop closes the clause. An unanswered firing is marked ignored, on the record.
- **Amend:** the Owner can edit a sealed clause, but every amendment needs a reason, and loosening a threshold is recorded as a moved goalpost in the clause's amendment log.
- **Ledger:** a global page leads with one sentence, such as "33% follow-through: 1 of 3 firings answered within five working days, 2 ignored", then counts, by team or by project, how many conditions fired, how many were answered on time, how many were ignored, how often goalposts moved, and whether the answers were followed through.

### The Rovo agent

The Exit Clause agent turns plain language into conditions: "rethink if this drags past Q1 or keeps growing" becomes a forecast slip and a scope growth condition. It saves its proposal as the epic's draft through the same validation the form uses; anything the app cannot measure comes back to the agent as a reason to fix. When a condition fires, the agent drafts a review brief from the stored evidence only.

It also works away from the epic. Ask it, from the Overdue epics tab or any Rovo chat, which epics need an exit clause: it lists the overdue ones the user can see, and drafts conditions for the epic they pick, after checking that the user can see it and that it is an epic.

One rule runs through the design: code decides, the agent drafts. Only code measures and fires conditions, and only the Owner seals, answers or amends. The agent has four actions (find overdue epics, propose conditions, read the clause, read a firing's evidence) and none of them can seal or answer.

### Try it in ten minutes

A Sample data tab on the Exit Clause page loads four sample epics into a software project you choose, with child items, a blocker and three sealed clauses. A sample clock then advances one day or one week at a time through a 21-day story: scope grows, due dates move, a blocker ages, and conditions fire on the days the story plants them. Remove deletes every sample issue and record.

### How we built it

Exit Clause is a Forge app for Jira, written in TypeScript:

- **Forge UI Kit:** the epic issue panel and the global page (Overdue epics, Ledger and Sample data tabs).
- **Rovo:** an agent with four actions; the panel opens it with the epic in context, and the Overdue epics tab opens it on the list.
- **Forge SQL:** stores clauses as numbered events (seal, amend, continue, change, stop) and replays them to rebuild a clause. Two people acting on the same clause at once collide on the event number instead of overwriting each other, and a firing is keyed to its condition and crossing, so a retried check never fires twice.
- **Scheduled trigger:** runs the daily check.
- **Async events queue:** runs sample-data jobs that outlast a resolver's time limit.
- **Jira REST API:** exact paged counts, due-date changelogs, Blocks links, bulk create and workflow transitions.

Forecasts come from a seeded Monte Carlo simulation over the epic's weekly throughput, so the same data always gives the same date. The domain logic is tested in isolation, and the sample story is tested end to end against a simulated Jira.

### Challenges we ran into

- **Time limits:** loading and advancing sample data takes longer than a resolver may run, so it became an idempotent job on a queue. Every step records what it made, so a retried job never does anything twice.
- **Days that never happened:** the 21-day story is demonstrated on a sample clock that applies only to sample epics, so real epics on the same site keep real time.
- **Noise:** making "fires once" true took firing keys and a rule that forecast slip must be late on two daily checks in a row, so one bad day does not fire it.

### Accomplishments that we're proud of

The clause is a record, not a dashboard: every seal, amendment and answer is an event with a reason, and the ledger is computed from those events, never edited.

### What we learned

Keeping the agent on drafting and the code on deciding made both easier to trust. The agent can be generous in what it suggests because nothing it writes takes effect until the Owner seals.

### What's next for Exit Clause

Goal health from Atlassian Goals and Teamwork Graph, conditions on Confluence decision pages, and a weekly digest for directors.

## Testing instructions for judges

The app needs Jira with Rovo, and installing it needs a site admin.

1. Install Exit Clause with the installation link (Jira only).
2. Open **Apps > Exit Clause**. The first tab, **Overdue epics**, lists the open epics on your site that are past their due date with no exit clause, longest overdue first. Open one: its Exit Clause panel (step 4 says where to find it) says how many days it is past due. Optionally, select **Ask Rovo where to start**: the agent lists the overdue epics and, for the one you pick, saves a draft that the epic's Owner reviews and seals.
3. Select the **Sample data** tab. Choose a Jira software project, team-managed or company-managed, and select **Load sample data**. Loading takes about a minute and creates four sample epics, each labelled exit-clause-sample.
4. Open the **Mobile onboarding** epic from the Sample data tab. If the epic shows no Exit Clause panel, select the **Apps** button under the epic's title, then **Exit Clause**. As a site admin you can then choose **Show for all work items** from the panel's ••• menu, so the panel appears on every epic in that space.
5. In the panel, select **Write conditions with Rovo** and describe the clause in your own words, for example "Rethink this if it grows more than 30% or the forecast slips past June 30, 2027". Rovo shows the conditions it will save; select **Confirm selected**, and the draft appears in the panel within a few seconds. You can also add conditions with the form. Then select **Seal exit clause**.
6. Optionally, select **Amend conditions**, raise a level and give a reason. The amendment log records it as a moved goalpost.
7. On the Sample data tab, select **Advance one week**; it takes up to a minute. Planted conditions fire on the sample epics, and each firing posts an epic comment that mentions the Owner. The Mobile epic grows from 21 to 29 child items, 38% above the seal.
8. On a fired epic, select **Review and answer**. Try **Draft brief with Rovo**, then choose continue, change or stop, give a reason and select **Record answer**.
9. Advance one more week. Firings left unanswered for five working days are marked ignored. The **Ledger** tab leads with the follow-through rate, then shows the record by team and by project.
10. Select **Remove sample data** when done; it takes a minute or two.
