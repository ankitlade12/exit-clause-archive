# Exit Clause

A Forge app for Jira, built solo for Atlassian Codegeist 2026 (submission deadline 2026-12-22, 12:00pm PST). Teams attach sealed exit conditions to an epic; code watches them, and a person must answer continue, change or stop when one fires.

- **Product source:** `Tripwire PRD for Codegeist 2026.pdf`; `docs/prd.md` is its text transcription. The PDF wins where they differ.
- **Research notes** (cited, dated): `docs/research/`. Read the relevant note before trusting a platform fact from memory: Forge, Rovo and Teamwork Graph change monthly.

## Gotchas

- The `forge` on PATH is Foundry, an Ethereum toolkit, and the shell's default Node (25) is one the Forge CLI refuses. Run Atlassian's Forge CLI through the project's own install under the pinned Node: `mise exec -- npx forge …` from the repo root. Usage analytics are set off (`forge settings set usage-analytics false`).

## Agent skills

### Issue tracker

Local markdown: one file per ticket under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default roles, label string equal to role name. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
