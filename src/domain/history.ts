/**
 * What the store keeps of a sealed clause, and how the clause is rebuilt from it.
 * Owner actions are numbered events, so two racing actions collide on their number; firings are kept one per
 * crossing; and each check day keeps one check result. Replaying through the lifecycle functions keeps one set of rules.
 */
import { amend, answerFiring, firingId, type AnswerKind, type SealedClause } from "./clause";
import type { Condition } from "./condition";
import type { Baseline, Reading } from "./evaluate";

interface EventBase {
  /** 1 for the seal; each later owner action takes the next number. */
  readonly seq: number;
  readonly at: string;
  readonly by: string;
}

export interface SealEvent extends EventBase {
  readonly kind: "seal";
  readonly epicKey: string;
  /** Kept for the ledger's project view; the clause itself does not need it. */
  readonly projectKey: string;
  readonly team: string;
  readonly conditions: readonly Condition[];
  readonly baseline: Baseline;
}

export interface AmendEvent extends EventBase {
  readonly kind: "amend";
  readonly reason: string;
  readonly conditions: readonly Condition[];
}

export interface AnswerEvent extends EventBase {
  readonly kind: AnswerKind;
  readonly firingId: string;
  readonly reason: string;
  readonly lookAgainAt?: Condition;
}

export type ClauseEvent = SealEvent | AmendEvent | AnswerEvent;

export interface StoredFiring {
  readonly conditionId: string;
  readonly crossing: number;
  readonly firedAt: string;
  readonly reading: Reading;
}

export interface CheckResult {
  /** The UTC date of the check on the clause's own clock. */
  readonly checkDay: string;
  readonly checkedAt: string;
  readonly readings: readonly Reading[];
}

export interface ClauseHistory {
  readonly clauseId: string;
  readonly events: readonly ClauseEvent[];
  readonly firings: readonly StoredFiring[];
  readonly checks: readonly CheckResult[];
}

interface Step {
  readonly at: string;
  readonly order: number;
  readonly apply: (clause: SealedClause) => SealedClause;
}

/** Rebuild the clause by replaying its history in time order. Timestamps are ISO strings in UTC, so they sort as text. */
export function restoreClause(history: ClauseHistory): SealedClause {
  const [first, ...actions] = [...history.events].sort((a, b) => a.seq - b.seq);
  if (first?.kind !== "seal") throw new Error(`Clause ${history.clauseId} has no seal event`);
  const sealed: SealedClause = {
    status: "sealed",
    epicKey: first.epicKey,
    owner: first.by,
    team: first.team,
    conditions: first.conditions,
    baseline: first.baseline,
    amendments: [],
    firings: [],
    lastStates: {},
  };
  const steps: Step[] = [
    ...history.firings.map((f) => ({ at: f.firedAt, order: 0, apply: (c: SealedClause) => withFiring(c, f) })),
    ...history.checks.map((r) => ({ at: r.checkedAt, order: 1, apply: (c: SealedClause) => withStates(c, r.readings) })),
    ...actions.map((e) => ({ at: e.at, order: 2, apply: (c: SealedClause) => replay(c, e) })),
  ];
  return steps.sort((a, b) => a.at.localeCompare(b.at) || a.order - b.order).reduce((c, step) => step.apply(c), sealed);
}

/**
 * A stopped clause watches nothing, so a firing a racing check stored after the stop is dropped.
 * A firing also sets its condition's state: a check stores its firings before its readings, so one that dies between
 * the two writes neither loses the firing nor fires it again.
 */
function withFiring(clause: SealedClause, f: StoredFiring): SealedClause {
  if (clause.status === "stopped") return clause;
  const firing = { id: firingId(f.conditionId, f.crossing), conditionId: f.conditionId, crossing: f.crossing, firedAt: f.firedAt, reading: f.reading };
  return { ...clause, firings: [...clause.firings, firing], lastStates: { ...clause.lastStates, [f.conditionId]: "fired" } };
}

function withStates(clause: SealedClause, readings: readonly Reading[]): SealedClause {
  const lastStates = { ...clause.lastStates };
  for (const r of readings) if (r.state !== "unmeasured") lastStates[r.conditionId] = r.state;
  return { ...clause, lastStates };
}

function replay(clause: SealedClause, event: ClauseEvent): SealedClause {
  switch (event.kind) {
    case "seal":
      throw new Error("A clause is sealed once");
    case "amend":
      return amend(clause, event.conditions, event.reason, event.by, event.at);
    default:
      return answerFiring(clause, event.firingId, event, event.by, event.at);
  }
}

/** A forecast fires on its second late day in a row: was the newest earlier day late, against the same target? */
export function priorDayWasLate(
  checks: readonly CheckResult[],
  condition: Extract<Condition, { type: "forecastSlip" }>,
  checkDay: string,
): boolean {
  const earlier = checks.filter((c) => c.checkDay < checkDay).sort((a, b) => b.checkDay.localeCompare(a.checkDay))[0];
  const previous = earlier?.readings.find((r) => r.conditionId === condition.id);
  return previous?.evidence["late"] === true && previous.evidence["targetDate"] === condition.targetDate;
}
