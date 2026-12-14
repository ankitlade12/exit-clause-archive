# Product

<!-- impeccable:product-schema 1 -->

> Drafted on 2026-12-14 from `docs/prd.md`, `GLOSSARY.md` and `docs/adr/`, then put to the owner for approval. Nothing here is invented beyond those sources.

## Platform

web

## Stack

Forge UI Kit (`@forge/react`) inside Jira Cloud; decided in `docs/adr/0005-ui-kit.md`. Screens render with Atlassian's own components, so the visual world is the Atlassian Design System as Jira shows it.

## Users

- **Owner**: the engineering or product lead who owns the decision behind an epic. They write and seal the exit clause, and answer when a condition fires.
- **Team**: the people doing the work, who look at the epic to see which conditions are armed and how close each one is.
- **Director or portfolio owner**: reads the ledger to see which teams act on fired conditions.
- **Codegeist judge**: installs the app on a fresh demo site and must complete the whole loop within ten minutes.

## Product Purpose

Teams keep funding work after the reasons for it have gone, because nobody agreed in advance what "gone" would look like. Exit Clause binds stop conditions, written before work starts, to the epic. It seals them and checks them daily, and it records whether the Owner answered continue, change or stop when one fired. Success: every fired condition gets an explicit answer within five working days.

## Positioning

The individual signals are not new. What is new is the commitment around them: conditions written in advance and sealed; every later change logged with a reason, and loosening ones flagged as moved goalposts; a forced answer, with silence recorded as Ignored; and a ledger of follow-through per team. It is never pitched as risk detection or forecasting.

## Operating Context

- Lives on the Jira epic, in an issue panel, and on one Jira global page for the ledger and sample data.
- Used at two moments: commitment (calm, deliberate, writing conditions, possibly with the Rovo agent) and review (a condition fired; evidence first, then a decision with a reason).
- Notifications arrive as comments on the epic that mention the Owner.

## Capabilities and Constraints

- Five condition types: Scope growth, Forecast slip, Date churn, Blocker age, Custom count.
- Code decides whether a condition fired. The Rovo agent only drafts conditions and briefs. People seal and answer.
- Counts only in the ledger; it never names individuals.
- Sample projects run on a Sample clock, shown by a banner, so time-based conditions fire in minutes.

## Brand Commitments

- Name: Exit Clause. One-line pitch: "Every big decision gets an exit clause, and Exit Clause makes sure someone reads it when it matters."
- Tone in the video and copy: calm and plain. "The bar can move, but never quietly."

## Evidence on Hand

No customers, testimonials or usage data exist. The only evidence is the sample data and the evaluator's stored numbers. Do not invent any.

## Product Principles

1. The commitment comes before the alert: sealing and answering lead, detection follows.
2. Every number on screen can be checked by hand from the evidence beside it.
3. Silence is visible: an unanswered firing is shown as Ignored, not hidden.
4. Team-level accountability, never individual scores.
5. Native to Jira: familiar components, Jira's own vocabulary, no invented affordances.

## Accessibility & Inclusion

No product-specific requirement was set. UI Kit components carry the Atlassian Design System's accessibility.
