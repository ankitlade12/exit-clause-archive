import { expect, it } from "vitest";
import { describeCondition } from "../../src/domain/describe";

it("says each condition in the words a team would use", () => {
  expect(describeCondition({ id: "c1", type: "scopeGrowth", threshold: 0.3 })).toBe("Child items grow more than 30% after sealing");
  expect(describeCondition({ id: "c2", type: "forecastSlip", targetDate: "2027-03-31" })).toBe(
    "The 85% forecast finish date passes 2027-03-31 on two daily checks in a row",
  );
  expect(describeCondition({ id: "c3", type: "dateChurn", threshold: 3 })).toBe("The due date moves 3 or more times after sealing");
  expect(describeCondition({ id: "c4", type: "blockerAge", thresholdDays: 10 })).toBe("A blocking issue stays open more than 10 days");
  expect(describeCondition({ id: "c5", type: "customCount", jql: "labels = escalation", threshold: 5 })).toBe(
    "This query returns 5 or more issues: labels = escalation",
  );
});
