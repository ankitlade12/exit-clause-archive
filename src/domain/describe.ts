import type { Condition } from "./condition";
import type { Reading } from "./evaluate";

/** One sentence per condition, in the team's words. Used by the panel, epic comments and the agent. */
export function describeCondition(condition: Condition): string {
  switch (condition.type) {
    case "scopeGrowth":
      return `Child items grow more than ${Math.round(condition.threshold * 100)}% after sealing`;
    case "forecastSlip":
      return `The 85% forecast finish date passes ${condition.targetDate} on two daily checks in a row`;
    case "dateChurn":
      return `The due date moves ${condition.threshold} or more times after sealing`;
    case "blockerAge":
      return `A blocking issue stays open more than ${condition.thresholdDays} days`;
    case "customCount":
      return `This query returns ${condition.threshold} or more issues: ${condition.jql}`;
  }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** What the latest reading measured, in words; the state and threshold are shown beside it. */
export function describeReading(condition: Condition, reading: Reading): string {
  const { evidence } = reading;
  if (reading.state === "unmeasured") return `Could not check: ${String(evidence["reason"])}`;
  switch (condition.type) {
    case "scopeGrowth":
      return `Grew ${Math.round(Number(reading.value) * 100)}% since the seal: ${plural(Number(evidence["childCountAtSeal"]), "child item")} then, ${Number(evidence["childCountNow"])} now`;
    case "dateChurn":
      return `The due date has moved ${plural(Number(reading.value), "time")} since the seal`;
    case "blockerAge":
      return evidence["oldestBlockerKey"] == null
        ? "No open issue blocks this epic"
        : `${String(evidence["oldestBlockerKey"])} has been open for ${plural(Number(reading.value), "day")}, blocking ${String(evidence["blockedKey"])}`;
    case "customCount":
      return `The query returns ${plural(Number(reading.value), "issue")}`;
    case "forecastSlip": {
      const done = `85% forecast: done by ${String(reading.value)}`;
      if (evidence["late"] !== true) return `${done}, on time`;
      const late = `${done}, ${plural(Number(evidence["daysLate"]), "day")} late`;
      return reading.state === "fired" ? late : `${late}; it fires if still late at the next daily check`;
    }
  }
}
