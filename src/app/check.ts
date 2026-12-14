/** The check runner: measure a sealed clause, evaluate it, and store the day's readings and any new firings. */
import { recordReadings, type SealedClause } from "../domain/clause";
import { evaluate, unmeasured, type Reading } from "../domain/evaluate";
import { priorDayWasLate, restoreClause } from "../domain/history";
import type { JiraReader, Measured } from "../jira/reader";
import { epicKeyOf, type ClauseStore } from "./store";

export interface CheckDeps {
  readonly store: ClauseStore;
  /** A fresh reader for one check of one epic; a sample epic's reader reads the stored throughput. */
  readonly readerFor: (epicKey: string) => JiraReader;
}

export interface CheckOutcome {
  readonly clauseId: string;
  /** False for a stopped clause, which watches nothing. */
  readonly checked: boolean;
  readonly readings: readonly Reading[];
  /** Ids of the firings this check stored. */
  readonly fired: readonly string[];
}

/** The UTC date of `now` on the clause's own clock. */
export function checkDayOf(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/** `now` is the clause's own clock: real time, or the sample clock for a sample epic. */
export async function checkClause(deps: CheckDeps, clauseId: string, now: Date): Promise<CheckOutcome> {
  const history = await deps.store.loadHistory(clauseId);
  if (history === undefined) throw new Error(`No clause ${clauseId}`);
  const clause = restoreClause(history);
  if (clause.status === "stopped") return { clauseId, checked: false, readings: [], fired: [] };
  const checkDay = checkDayOf(now);
  const reader = deps.readerFor(clause.epicKey);
  const measured = await Promise.all(
    clause.conditions.map((c) =>
      reader.measure(clause.epicKey, c, { now, priorDayWasLate: c.type === "forecastSlip" && priorDayWasLate(history.checks, c, checkDay) }),
    ),
  );
  return storeCheck(deps.store, clauseId, clause, measured, now);
}

/**
 * Evaluate the measurements and store the outcome: new firings first, then the day's readings, so a check that dies
 * between the two writes neither loses a firing nor fires it twice (see restoreClause).
 */
export async function storeCheck(
  store: ClauseStore,
  clauseId: string,
  clause: SealedClause,
  measured: readonly Measured[],
  now: Date,
): Promise<CheckOutcome> {
  const readings = measured.map((m) => (m.ok ? evaluate({ ...m.condition, baseline: clause.baseline, now }) : unmeasured(m.conditionId, m.reason)));
  const at = now.toISOString();
  const fired: string[] = [];
  for (const f of recordReadings(clause, readings, at).firings.slice(clause.firings.length)) {
    const stored = await store.addFiring(clauseId, { conditionId: f.conditionId, crossing: f.crossing, firedAt: f.firedAt, reading: f.reading });
    if (stored) fired.push(f.id);
  }
  await store.saveCheck(clauseId, { checkDay: checkDayOf(now), checkedAt: at, readings });
  return { clauseId, checked: true, readings, fired };
}

/** The daily check: every open clause in turn, each on its own clock. One clause failing does not stop the rest. */
export async function checkAll(deps: CheckDeps, nowFor: (epicKey: string) => Date): Promise<CheckOutcome[]> {
  const outcomes: CheckOutcome[] = [];
  for (const clauseId of await deps.store.openClauseIds()) {
    try {
      outcomes.push(await checkClause(deps, clauseId, nowFor(epicKeyOf(clauseId))));
    } catch (error) {
      console.error(`Checking ${clauseId} failed`, error);
    }
  }
  return outcomes;
}
