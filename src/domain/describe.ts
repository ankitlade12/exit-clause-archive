import type { Condition } from "./condition";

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
