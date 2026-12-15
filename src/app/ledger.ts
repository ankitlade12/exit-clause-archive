/** The follow-through ledger over every stored clause: counts by team and by project, never a person's name. */
import { ledger, type LedgerRow, type SealedClause } from "../domain/clause";
import { restoreClause } from "../domain/history";
import type { ClauseStore } from "./store";

export interface LedgerView {
  readonly clauses: number;
  readonly byTeam: readonly LedgerRow[];
  readonly byProject: readonly LedgerRow[];
  /** Every clause as one group, for the page's summary; null before the first seal. */
  readonly overall: LedgerRow | null;
}

/** A Jira issue key is its project's key, a dash, and a number. */
const projectOf = (clause: SealedClause) => clause.epicKey.slice(0, clause.epicKey.lastIndexOf("-"));

/** `nowFor` gives each epic's clock: the sample clock for sample epics, real time otherwise. */
export async function loadLedger(store: ClauseStore, nowFor: (epicKey: string) => Date): Promise<LedgerView> {
  const histories = await Promise.all((await store.allClauseIds()).map((id) => store.loadHistory(id)));
  const clauses = histories.flatMap((h) => (h === undefined ? [] : [restoreClause(h)]));
  const now = (clause: SealedClause) => nowFor(clause.epicKey).toISOString();
  return {
    clauses: clauses.length,
    byTeam: ledger(clauses, now),
    byProject: ledger(clauses, now, projectOf),
    overall: ledger(clauses, now, () => "All teams")[0] ?? null,
  };
}
