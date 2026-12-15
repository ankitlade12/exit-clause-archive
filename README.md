# Exit Clause

A Forge app for Jira, built for Atlassian Codegeist 2026 (Apps for Software Teams; Best Agents bonus).

A team writes, before work starts, the conditions under which it will stop and look again at an epic. Exit Clause seals them, checks them daily in live Jira data, and when one fires, the epic's Owner must answer continue, change or stop, with a reason. A ledger keeps score of fired, answered, ignored and moved-goalpost conditions, by team and by project.

## How it works

- **Epic panel (UI Kit):** draft one to three conditions (scope growth, forecast slip, date churn, blocker age, custom JQL count), seal them, see each condition's state and reading in words, answer firings, and amend with a reason.
- **Rovo agent:** turns plain language into conditions through the same validation as the form, finds overdue epics with no exit clause and drafts on the one the user picks (only an epic they can see), and drafts review briefs from stored evidence. The agent drafts; only code measures and fires, and only the Owner seals or answers (ADR 0002).
- **Daily check (scheduled trigger):** measures every open clause; a firing is keyed to its condition and crossing, so it fires once (ADR 0001).
- **Forge SQL:** clauses are stored as numbered events and replayed to rebuild state; racing actions collide instead of overwriting (ADR 0008).
- **Global page:** an Overdue epics tab that lists open epics past their due date with no exit clause, searched as the viewer (an overdue epic's panel also says how far past due it is); the Ledger, which leads with the follow-through rate; and a Sample data tab that loads four sample epics and advances a sample clock through a 21-day story (ADR 0004). Sample jobs run on an async events queue.

The domain language is in [GLOSSARY.md](GLOSSARY.md); decisions are in [docs/adr/](docs/adr/).

## Layout

- `src/domain/`: conditions, evaluation, forecasts, clause lifecycle, history replay. No platform code.
- `src/app/`: services for sealing, checking, answering, amending, notices, the ledger, sample data and the agent's actions, over store and Jira ports.
- `src/jira/`: the Jira REST reader and sample-data writer, and the Forge adapter.
- `src/store/`: Forge SQL migrations and stores.
- `src/frontend/`: the UI Kit panel and global page.
- `src/index.ts`: Forge entry points (resolvers, queue consumer, scheduled trigger, Rovo actions).

## Develop

Requires Node 22 or 24 through [mise](https://mise.jdx.dev/) (`mise.toml` pins it); the Forge CLI refuses newer Node versions.

```sh
npm install
npx vitest run       # tests
npx tsc --noEmit     # typecheck
mise exec -- npx forge lint
mise exec -- npx forge deploy
mise exec -- npx forge install --demo-site
```

## Try it

Judge setup steps are in [docs/submission.md](docs/submission.md#testing-instructions-for-judges).
