/**
 * The boundary for conditions written by people (the panel form) or the Rovo agent (action inputs).
 * Untrusted, loosely typed input in; valid conditions or reasons out. Uses the same rules as sealing.
 */
import { problemsWith } from "./clause";
import type { Condition, ConditionType } from "./condition";

const TYPES: readonly ConditionType[] = ["scopeGrowth", "forecastSlip", "dateChurn", "blockerAge", "customCount"];

type Raw = Readonly<Record<string, unknown>>;

const num = (value: unknown): number => (typeof value === "number" ? value : typeof value === "string" ? Number(value.trim()) : Number.NaN);
const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

function build(raw: Raw, id: string, type: ConditionType): Condition {
  switch (type) {
    case "scopeGrowth":
      return { id, type, threshold: num(raw.percent) / 100 };
    case "dateChurn":
      return { id, type, threshold: num(raw.count) };
    case "blockerAge":
      return { id, type, thresholdDays: num(raw.days) };
    case "customCount":
      return { id, type, jql: text(raw.jql), threshold: num(raw.count) };
    case "forecastSlip":
      return { id, type, targetDate: text(raw.targetDate) };
  }
}

export interface Parsed {
  readonly conditions: readonly Condition[];
  readonly problems: readonly string[];
}

export function parseConditions(input: readonly unknown[]): Parsed {
  const conditions: Condition[] = [];
  const problems: string[] = [];
  // A draft may hold none, so its last condition can be removed; sealing and amending need one to three (conditionProblems).
  if (input.length > 3) problems.push("An exit clause needs one to three conditions");
  for (const [i, item] of input.entries()) {
    const label = `Condition ${i + 1}`;
    if (typeof item !== "object" || item === null) {
      problems.push(`${label}: not a condition`);
      continue;
    }
    const raw = item as Raw;
    const type = TYPES.find((t) => t === raw.type);
    if (type === undefined) {
      problems.push(`${label}: unknown type ${String(raw.type)}; use ${TYPES.slice(0, -1).join(", ")} or ${TYPES.at(-1)}`);
      continue;
    }
    const condition = build(raw, text(raw.id) || `c${i + 1}`, type);
    const own = problemsWith(condition);
    if (own.length > 0) problems.push(...own.map((p) => `${label}: ${p}`));
    else conditions.push(condition);
  }
  return { conditions, problems };
}
