/**
 * The exit clause lifecycle: draft, seal, record readings (firings), answer.
 * Pure functions over immutable values; callers persist the returned clause.
 */
import type { Condition } from "./condition";
import { wouldFire, type Baseline, type Reading, type State } from "./evaluate";

/** A rule of the clause lifecycle was broken. The message is written for the person (or agent) who broke it. */
export class ClauseRuleError extends Error {
  override readonly name = "ClauseRuleError";
}

export interface DraftClause {
  readonly status: "draft";
  readonly epicKey: string;
  readonly conditions: readonly Condition[];
}

export type AnswerKind = "continue" | "change" | "stop";

export interface Answer {
  readonly kind: AnswerKind;
  readonly reason: string;
  readonly by: string;
  readonly at: string;
  /** Given after the firing was marked ignored. */
  readonly late: boolean;
  /** Set when a stop on another firing settled this one. */
  readonly settledBy?: string;
  /** The condition as re-armed by this answer: the level at which to look again. */
  readonly lookAgainAt?: Condition;
}

export interface Firing {
  /** `${conditionId}#${crossing}`: one firing per crossing, so a racing check collides instead of duplicating. */
  readonly id: string;
  readonly conditionId: string;
  /** 1 for the condition's first crossing, 2 for the next, and so on. */
  readonly crossing: number;
  readonly firedAt: string;
  /** The reading that fired, kept as evidence for the review. */
  readonly reading: Reading;
  readonly answer?: Answer;
  readonly ignoredAt?: string;
}

export interface Amendment {
  readonly conditionId: string;
  /** Null when the amendment added the condition. */
  readonly before: Condition | null;
  /** Null when the amendment removed the condition. */
  readonly after: Condition | null;
  /** True when the change makes the condition harder to fire. */
  readonly movedGoalpost: boolean;
  readonly reason: string;
  readonly by: string;
  readonly at: string;
}

export interface SealedClause {
  readonly status: "sealed" | "stopped";
  readonly epicKey: string;
  readonly owner: string;
  readonly team: string;
  readonly conditions: readonly Condition[];
  readonly baseline: Baseline;
  readonly amendments: readonly Amendment[];
  readonly firings: readonly Firing[];
  /** Each condition's state at its latest reading; absent means armed. */
  readonly lastStates: Readonly<Record<string, State>>;
}

/** One firing per crossing: a racing check stores the same id and collides instead of duplicating. */
export function firingId(conditionId: string, crossing: number): string {
  return `${conditionId}#${crossing}`;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function problemsWith(condition: Condition): string[] {
  const positive = (value: number, label: string) =>
    Number.isFinite(value) && value > 0 ? [] : [`${condition.id}: ${label} must be a number above zero`];
  switch (condition.type) {
    case "scopeGrowth":
    case "dateChurn":
      return positive(condition.threshold, "threshold");
    case "blockerAge":
      return positive(condition.thresholdDays, "threshold in days");
    case "customCount":
      return [
        ...positive(condition.threshold, "threshold"),
        ...(condition.jql.trim() === "" ? [`${condition.id}: custom count needs a JQL query`] : []),
      ];
    case "forecastSlip":
      return ISO_DATE.test(condition.targetDate) && !Number.isNaN(Date.parse(condition.targetDate))
        ? []
        : [`${condition.id}: forecast slip needs a target date written as YYYY-MM-DD`];
  }
}

/** Every reason the conditions cannot be drafted; empty when they can. Shared by the panel form and the agent's action. */
export function conditionProblems(conditions: readonly Condition[]): string[] {
  const count = conditions.length >= 1 && conditions.length <= 3 ? [] : ["An exit clause needs one to three conditions"];
  return [...count, ...conditions.flatMap(problemsWith)];
}

export function draft(epicKey: string, conditions: readonly Condition[]): DraftClause {
  const problems = conditionProblems(conditions);
  if (problems.length > 0) throw new ClauseRuleError(problems.join("; "));
  return { status: "draft", epicKey, conditions };
}

export function seal(
  clause: DraftClause,
  seal: { owner: string; team: string; baseline: Baseline; at: string },
): SealedClause {
  requireMeasurableScope(clause.conditions, seal.baseline);
  requireForecastHistory(clause.conditions, seal.baseline);
  return {
    status: "sealed",
    epicKey: clause.epicKey,
    owner: seal.owner,
    team: seal.team,
    conditions: clause.conditions,
    baseline: seal.baseline,
    amendments: [],
    firings: [],
    lastStates: {},
  };
}

/** Store the latest readings; a condition crossing into fired creates a firing. A stopped clause watches nothing. */
export function recordReadings(clause: SealedClause, readings: readonly Reading[], at: string): SealedClause {
  if (clause.status === "stopped") return clause;
  const lastStates = { ...clause.lastStates };
  const firings = [...clause.firings];
  for (const reading of readings) {
    if (reading.state === "unmeasured") continue;
    const before = lastStates[reading.conditionId] ?? "armed";
    if (reading.state === "fired" && before !== "fired") {
      const crossing = firings.filter((f) => f.conditionId === reading.conditionId).length + 1;
      firings.push({ id: firingId(reading.conditionId, crossing), conditionId: reading.conditionId, crossing, firedAt: at, reading });
    }
    lastStates[reading.conditionId] = reading.state;
  }
  return { ...clause, firings, lastStates };
}

/**
 * The level at which to look again after a continue (required) or a change (optional). Without it, a measure that only grows,
 * such as date churn, could never fire again after one continue.
 */
function lookAgainAt(firing: Firing, current: Condition | undefined, answer: { kind: AnswerKind; lookAgainAt?: Condition }): Condition | undefined {
  const next = answer.lookAgainAt;
  if (next === undefined) {
    if (answer.kind === "continue") throw new ClauseRuleError("To continue, set the level at which to look again");
    return undefined;
  }
  if (answer.kind === "stop") return undefined;
  if (current === undefined || next.id !== current.id || next.type !== current.type) {
    throw new ClauseRuleError("The new level must be for the condition that fired, with the same type");
  }
  const problems = problemsWith(next);
  if (problems.length > 0) throw new ClauseRuleError(problems.join("; "));
  if (wouldFire(next, firing.reading.value)) {
    throw new ClauseRuleError("That level is already passed; choose one beyond the value that fired");
  }
  return next;
}

const MIN_THROUGHPUT_WEEKS = 4;

function requireForecastHistory(conditions: readonly Condition[], baseline: Baseline): void {
  if (!conditions.some((c) => c.type === "forecastSlip")) return;
  const active = (baseline.weeklyThroughput ?? []).filter((n) => n > 0).length;
  if (active < MIN_THROUGHPUT_WEEKS) {
    throw new ClauseRuleError(
      `A forecast needs history: at least ${MIN_THROUGHPUT_WEEKS} of the last 12 weeks with resolved items (this team has ${active})`,
    );
  }
}

function requireMeasurableScope(conditions: readonly Condition[], baseline: Baseline): void {
  if (baseline.childCount === 0 && conditions.some((c) => c.type === "scopeGrowth")) {
    throw new ClauseRuleError("Scope growth cannot be measured on an epic with no children yet; add its first items, then seal");
  }
}

function requireOwnerAndReason(clause: SealedClause, by: string, reason: string, what: string): string {
  if (by !== clause.owner) throw new ClauseRuleError(`Only the clause owner can ${what}`);
  const trimmed = reason.trim();
  if (trimmed === "") throw new ClauseRuleError(`To ${what}, give a reason`);
  return trimmed;
}

export function answerFiring(
  current: SealedClause,
  firingId: string,
  answer: { kind: AnswerKind; reason: string; lookAgainAt?: Condition },
  by: string,
  at: string,
): SealedClause {
  const reason = requireOwnerAndReason(current, by, answer.reason, "answer a firing");
  const clause = markIgnored(current, at);
  const firing = clause.firings.find((f) => f.id === firingId);
  if (firing === undefined) throw new ClauseRuleError(`No firing ${firingId} on this clause`);
  if (firing.answer !== undefined) throw new ClauseRuleError("This firing already has an answer");
  const rearmed = lookAgainAt(firing, clause.conditions.find((c) => c.id === firing.conditionId), answer);
  const firings = clause.firings.map((f): Firing => {
    if (f.id === firingId) {
      const given = { kind: answer.kind, reason, by, at, late: f.ignoredAt !== undefined };
      return { ...f, answer: rearmed === undefined ? given : { ...given, lookAgainAt: rearmed } };
    }
    if (answer.kind === "stop" && f.answer === undefined) {
      return { ...f, answer: { kind: "stop", reason, by, at, late: f.ignoredAt !== undefined, settledBy: firingId } };
    }
    return f;
  });
  const status = answer.kind === "stop" ? "stopped" : clause.status;
  if (rearmed === undefined) return { ...clause, firings, status };
  return {
    ...clause,
    firings,
    status,
    conditions: clause.conditions.map((c) => (c.id === rearmed.id ? rearmed : c)),
    lastStates: { ...clause.lastStates, [rearmed.id]: "armed" },
  };
}

const DAY_MS = 86_400_000;

/** The moment five working days (Monday to Friday, UTC) after `from` have passed. */
export function answerDeadline(from: string): number {
  let at = Date.parse(from);
  for (let counted = 0; counted < 5; ) {
    at += DAY_MS;
    const weekday = new Date(at).getUTCDay();
    if (weekday !== 0 && weekday !== 6) counted++;
  }
  return at;
}

/** Mark every unanswered firing past its deadline as ignored, for good, as of that deadline. Derived from time alone, so it never needs storing. */
export function markIgnored(clause: SealedClause, now: string): SealedClause {
  const at = Date.parse(now);
  let changed = false;
  const firings = clause.firings.map((f): Firing => {
    if (f.answer !== undefined || f.ignoredAt !== undefined || at <= answerDeadline(f.firedAt)) return f;
    changed = true;
    return { ...f, ignoredAt: new Date(answerDeadline(f.firedAt)).toISOString() };
  });
  return changed ? { ...clause, firings } : clause;
}

/** True when `after` is harder to fire than `before`. */
function loosens(before: Condition, after: Condition): boolean {
  switch (before.type) {
    case "scopeGrowth":
    case "dateChurn":
      return after.type !== before.type || after.threshold > before.threshold;
    case "blockerAge":
      return after.type !== before.type || after.thresholdDays > before.thresholdDays;
    case "customCount":
      // A new query measures something else, so it cannot count as tightening.
      return after.type !== before.type || after.threshold > before.threshold || after.jql !== before.jql;
    case "forecastSlip":
      return after.type !== before.type || after.targetDate > before.targetDate;
  }
}

function sameCondition(a: Condition, b: Condition): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Replace the sealed conditions. Every difference is kept as an amendment with its reason. */
export function amend(
  clause: SealedClause,
  conditions: readonly Condition[],
  reason: string,
  by: string,
  at: string,
): SealedClause {
  const why = requireOwnerAndReason(clause, by, reason, "amend a sealed clause");
  if (clause.status === "stopped") throw new ClauseRuleError("This clause was stopped; it can no longer be amended");
  const problems = conditionProblems(conditions);
  if (problems.length > 0) throw new ClauseRuleError(problems.join("; "));
  requireMeasurableScope(conditions, clause.baseline);

  const record = (conditionId: string, before: Condition | null, after: Condition | null): Amendment => ({
    conditionId,
    before,
    after,
    movedGoalpost: before === null ? false : after === null ? true : loosens(before, after),
    reason: why,
    by,
    at,
  });
  const changed = conditions.flatMap((after) => {
    const before = clause.conditions.find((c) => c.id === after.id) ?? null;
    return before !== null && sameCondition(before, after) ? [] : [record(after.id, before, after)];
  });
  const removed = clause.conditions
    .filter((before) => !conditions.some((c) => c.id === before.id))
    .map((before) => record(before.id, before, null));
  if (changed.length + removed.length === 0) throw new ClauseRuleError("Nothing changed; edit a condition first");
  return { ...clause, conditions, amendments: [...clause.amendments, ...changed, ...removed] };
}

export interface LedgerRow {
  /** The team, or whatever the ledger was grouped by. */
  readonly group: string;
  readonly fired: number;
  readonly answeredOnTime: number;
  readonly ignored: number;
  /** Unanswered and still inside the five working days. */
  readonly awaiting: number;
  readonly movedGoalposts: number;
  readonly answers: Readonly<Record<AnswerKind, number>>;
  /** Answered on time out of those whose window closed; null when none has. */
  readonly followThrough: number | null;
}

/**
 * Counts per team, or per any other group. Never names a person. Each clause is judged by its own clock (sample clauses run
 * on the sample clock).
 */
export function ledger(
  clauses: readonly SealedClause[],
  nowFor: (clause: SealedClause) => string,
  groupOf: (clause: SealedClause) => string = (clause) => clause.team,
): LedgerRow[] {
  const byGroup = new Map<string, SealedClause[]>();
  for (const clause of clauses) byGroup.set(groupOf(clause), [...(byGroup.get(groupOf(clause)) ?? []), markIgnored(clause, nowFor(clause))]);
  return [...byGroup.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([group, teamClauses]) => {
      const firings = teamClauses.flatMap((c) => c.firings);
      const answeredOnTime = firings.filter((f) => f.answer !== undefined && !f.answer.late).length;
      const ignored = firings.filter((f) => f.ignoredAt !== undefined).length;
      const answers = { continue: 0, change: 0, stop: 0 };
      for (const f of firings) if (f.answer !== undefined) answers[f.answer.kind]++;
      return {
        group,
        fired: firings.length,
        answeredOnTime,
        ignored,
        awaiting: firings.filter((f) => f.answer === undefined && f.ignoredAt === undefined).length,
        movedGoalposts: teamClauses.flatMap((c) => c.amendments).filter((a) => a.movedGoalpost).length,
        answers,
        followThrough: answeredOnTime + ignored === 0 ? null : answeredOnTime / (answeredOnTime + ignored),
      };
    });
}
