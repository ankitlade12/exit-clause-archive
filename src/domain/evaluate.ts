/**
 * The evaluator: given a sealed condition with a fresh measurement, its baseline and the time,
 * decide the condition's state. Pure: no I/O, no clock, no randomness it does not seed itself.
 */
import type { Condition, MeasuredCondition } from "./condition";
import { forecastFinish, seedFrom, TRIALS } from "./forecast";

export type State = "armed" | "near" | "fired";

/** The numbers and issue keys behind a reading, kept so a person can check it by hand. */
export type Evidence = Readonly<Record<string, number | string | boolean | null | readonly string[]>>;

export interface Reading {
  readonly conditionId: string;
  /** "unmeasured" when the check could not measure the condition; such a reading changes nothing. */
  readonly state: State | "unmeasured";
  /** The measured value: a fraction, a count, a number of days, or an ISO date. */
  readonly value: number | string;
  /** The value as a share of the threshold; 1 means exactly at it. */
  readonly progress: number;
  readonly evidence: Evidence;
}

export interface Baseline {
  readonly childCount: number;
  /** ISO timestamp of the seal, in real time: it is compared with Jira's own timestamps. */
  readonly sealedAt: string;
  /** The epic's due date at the seal, shown for reference. */
  readonly dueDate?: string | null;
  /** The team's last 12 weeks of throughput at the seal, oldest first. */
  readonly weeklyThroughput?: readonly number[];
}

/** A reading for a condition the check could not measure. It changes nothing; the panel shows the reason. */
export function unmeasured(conditionId: string, reason: string): Reading {
  return { conditionId, state: "unmeasured", value: "", progress: 0, evidence: { reason } };
}

export type EvaluationInput = MeasuredCondition & {
  readonly baseline: Baseline;
  readonly now: Date;
  /** Forecast slip only: whether the newest reading from an earlier check day was late. From reading history, not Jira. */
  readonly priorDayWasLate?: boolean;
};

const NEAR_FROM = 0.75;
const DAY_MS = 86_400_000;

function nearOrArmed(value: number, threshold: number): State {
  return value >= NEAR_FROM * threshold ? "near" : "armed";
}

type NumericCondition = Exclude<Condition, { type: "forecastSlip" }>;

/** How each numeric type compares with its threshold: "more than" excludes the threshold, "or more" includes it. */
const COMPARISON: Readonly<Record<NumericCondition["type"], "moreThan" | "orMore">> = {
  scopeGrowth: "moreThan",
  dateChurn: "orMore",
  blockerAge: "moreThan",
  customCount: "orMore",
};

function thresholdOf(condition: NumericCondition): number {
  return condition.type === "blockerAge" ? condition.thresholdDays : condition.threshold;
}

/** Whether a measured value is over the condition's threshold. The single place that decides it. */
export function wouldFire(condition: Condition, value: number | string): boolean {
  if (condition.type === "forecastSlip") return typeof value === "string" && value > condition.targetDate;
  if (typeof value !== "number") return false;
  const threshold = thresholdOf(condition);
  return COMPARISON[condition.type] === "moreThan" ? value > threshold : value >= threshold;
}

function stateFor(condition: NumericCondition, value: number): State {
  return wouldFire(condition, value) ? "fired" : nearOrArmed(value, thresholdOf(condition));
}

function forecastProgress(forecastDate: string, targetDate: string, sealedAt: string): number {
  const sealed = Date.parse(sealedAt);
  return (Date.parse(forecastDate) - sealed) / (Date.parse(targetDate) - sealed);
}

/** A reading's progress against the condition as it stands now: an answer or amendment may have moved the level since the check. */
export function progressAgainst(condition: Condition, reading: Reading, baseline: Baseline): number {
  if (condition.type === "forecastSlip") {
    return typeof reading.value === "string" && reading.value !== "" ? forecastProgress(reading.value, condition.targetDate, baseline.sealedAt) : reading.progress;
  }
  return typeof reading.value === "number" ? reading.value / thresholdOf(condition) : reading.progress;
}

/** The condition at the level it fired at, read back from the firing's evidence: later answers and amendments may have moved it. */
export function conditionAsFired(condition: Condition, reading: Reading): Condition {
  const { threshold, thresholdDays, targetDate } = reading.evidence;
  switch (condition.type) {
    case "forecastSlip":
      return typeof targetDate === "string" ? { ...condition, targetDate } : condition;
    case "blockerAge":
      return typeof thresholdDays === "number" ? { ...condition, thresholdDays } : condition;
    default:
      return typeof threshold === "number" ? { ...condition, threshold } : condition;
  }
}

function reading(conditionId: string, state: State, value: number, threshold: number, evidence: Evidence): Reading {
  return { conditionId, state, value, progress: value / threshold, evidence };
}

export function evaluate(input: EvaluationInput): Reading {
  const { baseline, now } = input;
  switch (input.type) {
    case "scopeGrowth": {
      const growth = (input.measurement.childCount - baseline.childCount) / baseline.childCount;
      return reading(input.id, stateFor(input, growth), growth, input.threshold, {
        childCountAtSeal: baseline.childCount,
        childCountNow: input.measurement.childCount,
        growth,
        threshold: input.threshold,
      });
    }
    case "dateChurn": {
      const sealed = Date.parse(baseline.sealedAt);
      const since = input.measurement.dueDateChanges.filter((c) => Date.parse(c.at) > sealed);
      return reading(input.id, stateFor(input, since.length), since.length, input.threshold, {
        changesSinceSeal: since.length,
        changedAt: since.map((c) => c.at),
        threshold: input.threshold,
      });
    }
    case "blockerAge": {
      const aged = input.measurement.openBlockers.map((b) => ({
        ...b,
        days: Math.floor((now.getTime() - Date.parse(b.createdAt)) / DAY_MS),
      }));
      const oldest = aged.reduce<(typeof aged)[number] | undefined>(
        (max, b) => (max === undefined || b.days > max.days ? b : max),
        undefined,
      );
      const days = oldest?.days ?? 0;
      return reading(input.id, stateFor(input, days), days, input.thresholdDays, {
        oldestBlockerKey: oldest?.blockerKey ?? null,
        blockedKey: oldest?.blockedKey ?? null,
        openBlockerKeys: aged.map((b) => b.blockerKey),
        thresholdDays: input.thresholdDays,
      });
    }
    case "customCount": {
      const { count } = input.measurement;
      return reading(input.id, stateFor(input, count), count, input.threshold, { jql: input.jql, count, threshold: input.threshold });
    }
    case "forecastSlip":
      return evaluateForecastSlip(input, baseline, now);
  }
}

function isoDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function evaluateForecastSlip(
  input: Extract<MeasuredCondition, { type: "forecastSlip" }> & { readonly priorDayWasLate?: boolean },
  baseline: Baseline,
  now: Date,
): Reading {
  const { weeklyThroughput, remainingCount } = input.measurement;
  const priorDayWasLate = input.priorDayWasLate ?? false;
  const seed = seedFrom(`${input.id}|${isoDay(now.getTime())}`);
  const { weeks, capped } = forecastFinish(weeklyThroughput, remainingCount, seed);
  const forecastDate = isoDay(now.getTime() + weeks * 7 * DAY_MS);
  const late = forecastDate > input.targetDate;
  const progress = forecastProgress(forecastDate, input.targetDate, baseline.sealedAt);
  const state: State = late ? (priorDayWasLate ? "fired" : "near") : nearOrArmed(progress, 1);
  return {
    conditionId: input.id,
    state,
    value: forecastDate,
    progress,
    evidence: {
      forecastDate,
      targetDate: input.targetDate,
      late,
      daysLate: late ? Math.round((Date.parse(forecastDate) - Date.parse(input.targetDate)) / DAY_MS) : 0,
      priorDayWasLate,
      weeksAt85Percent: weeks,
      capped,
      trials: TRIALS,
      seed,
      remainingCount,
      weeklyThroughput: weeklyThroughput.join(","),
    },
  };
}
