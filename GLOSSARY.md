# Exit Clause

Exit Clause binds stop conditions, written before work starts, to the decision behind a Jira epic. It seals them, watches them, and records whether the team answered when they fired.

## Language

### Clauses and conditions

**Decision**:
The commitment an epic represents: to fund and build it. An **Exit clause** is attached to it.
_Avoid_: plan, bet

**Exit clause**:
One to three **Conditions** attached to one epic, under which its **Owner** agreed in advance to stop and look again.
_Avoid_: tripwire, kill criteria, risk, alert rule

**Condition**:
One measurable rule in an **Exit clause**: a **Condition type** plus a **Threshold**.
_Avoid_: trigger, rule, criterion

**Condition type**:
The kind of measurement a **Condition** uses: **Scope growth**, **Forecast slip**, **Date churn**, **Blocker age** or **Custom count**.
_Avoid_: metric, signal

**Threshold**:
The number, or for **Forecast slip** the date, at which a **Condition** fires, with the comparison its type uses: "more than" excludes the threshold, "or more" includes it.
_Avoid_: limit, trigger point

**Owner**:
The person who seals an **Exit clause**, and the only one who can amend it or give **Answers** on its **Firings**.
_Avoid_: assignee, approver, decision maker

**Team**:
The name an **Exit clause** records at its **Seal**: the epic's Team field when set, otherwise its project's name. The **Ledger** groups by it.
_Avoid_: squad, group

### Condition types

**Scope growth**:
How much an epic's child count has grown since the **Baseline**, as a fraction of the baseline count.

**Forecast slip**:
Whether the date by which the epic finishes with 85% likelihood, forecast from its **Team**'s throughput, falls after the **Threshold** date on two daily **Checks** in a row.

**Date churn**:
How many times the epic's due date has changed since the **Seal**.

**Blocker age**:
How old, in days, the oldest open issue is that blocks the epic or one of its open children ("is blocked by").

**Custom count**:
How many issues a saved JQL query returns.

### Sealing and amendments

**Draft**:
An **Exit clause** before its **Seal**, whose **Conditions** can still change freely.
_Avoid_: proposal, pending clause

**Seal**:
The **Owner**'s act that fixes an **Exit clause** and records its **Baseline**. Every later change is an **Amendment**.
_Avoid_: lock, commit, publish, approve

**Baseline**:
What was true at the **Seal** (the epic's child count and due date, and its **Team**'s throughput history), which later **Readings** compare against.
_Avoid_: starting point

**Amendment**:
A change to a sealed **Exit clause**, kept with who made it, when, the old and new values, and a reason.
_Avoid_: edit, revision

**Moved goalpost**:
An **Amendment** that makes a **Condition** harder to fire: raising a **Threshold**, moving a **Forecast slip** date later, or removing a **Condition**. Tightening amendments are not moved goalposts.

### Watching

**Check**:
One evaluation of every **Condition** of a sealed **Exit clause**, run daily, on demand, or when the epic panel opens. It produces one **Reading** per **Condition**.
_Avoid_: scan, run

**Reading**:
The outcome of one **Check** for one **Condition**: its value, its **State**, and the evidence behind the value.
_Avoid_: result, score

**State**:
Where a **Condition** stands at its latest **Reading**: armed (below 75% of the **Threshold**), near (from 75% up to the **Threshold**), or fired. A **Check** that cannot measure a **Condition** gives an unmeasured **Reading**, which changes nothing.
_Avoid_: status, level

**Firing**:
A **Condition** crossing its **Threshold** from armed or near. It opens a **Review**. Staying over the **Threshold** creates no new **Firing**; the **Condition** must drop back under and cross again.
_Avoid_: alert, breach, incident

### Answering

**Review**:
What a **Firing** asks of the **Owner**: look at the evidence and the **Brief**, then give an **Answer**.
_Avoid_: approval, task

**Brief**:
A short account of a **Firing**, drafted by the Rovo agent when the **Owner** asks, that cites only values and issue keys found in that **Firing**'s evidence.
_Avoid_: summary, report

**Answer**:
The **Owner**'s continue, change or stop on one **Firing**, with a reason. A stop closes the **Exit clause** and settles its other open **Firings**.
_Avoid_: decision, resolution, response

**Look-again level**:
The new **Threshold** an **Owner** sets when answering continue (required) or change (optional), at which the **Condition** re-arms.
_Avoid_: snooze, new goalpost

**Ignored**:
The permanent mark on a **Firing** that got no **Answer** within five working days (Monday to Friday, UTC). It takes effect at that deadline.
_Avoid_: expired, overdue, missed

**Late answer**:
An **Answer** given after its **Firing** was marked **Ignored**. It is kept, and the **Firing** still counts as **Ignored**.

### Reporting

**Ledger**:
The per-**Team** count of **Firings**, **Answers**, **Ignored** firings and **Moved goalposts**. It never names individuals.
_Avoid_: scorecard, leaderboard

**Follow-through**:
The share of a **Team**'s **Firings** answered within five working days.
_Avoid_: compliance, score, performance

**Overdue epic**:
An open epic past its due date that no sealed, unstopped **Exit clause** watches: a commitment that came due with no decision on record. The Overdue epics tab lists the ones the viewer can see, longest overdue first, leaving out **Sample epics**.
_Avoid_: late epic, stale epic, zombie epic

### Sample data

**Sample epic**:
An epic made by the sample data loader, in a project the person picks. Its **Exit clause** runs on the **Sample clock**.
_Avoid_: demo epic, test data

**Sample clock**:
One clock for the whole installation, applied to clauses on **Sample epics**. A person moves it forward by hand so that time-based **Conditions** can fire in minutes. Every other clause uses real time.
_Avoid_: simulated time, demo mode
