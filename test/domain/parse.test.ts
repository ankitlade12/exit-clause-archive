import { describe, expect, it } from "vitest";
import { parseConditions } from "../../src/domain/parse";

describe("parsing conditions from the form or the agent", () => {
  it("turns plain inputs into conditions, with scope growth given in percent", () => {
    const { conditions, problems } = parseConditions([
      { type: "scopeGrowth", percent: "30" },
      { type: "forecastSlip", targetDate: "2027-03-31" },
      { type: "blockerAge", days: 10 },
    ]);
    expect(problems).toEqual([]);
    expect(conditions).toEqual([
      { id: "c1", type: "scopeGrowth", threshold: 0.3 },
      { id: "c2", type: "forecastSlip", targetDate: "2027-03-31" },
      { id: "c3", type: "blockerAge", thresholdDays: 10 },
    ]);
  });

  it("keeps ids it is given, so edits match the conditions they change", () => {
    const { conditions } = parseConditions([{ id: "c7", type: "dateChurn", count: 3 }]);
    expect(conditions).toEqual([{ id: "c7", type: "dateChurn", threshold: 3 }]);
  });

  it("reads custom count as a JQL query and a count", () => {
    const { conditions } = parseConditions([{ type: "customCount", jql: "project = APP AND labels = escalation", count: 5 }]);
    expect(conditions).toEqual([{ id: "c1", type: "customCount", jql: "project = APP AND labels = escalation", threshold: 5 }]);
  });

  it("explains what is wrong instead of guessing", () => {
    const { problems } = parseConditions([{ type: "goalHealth" }, { type: "scopeGrowth", percent: "lots" }, "nonsense"]);
    expect(problems).toEqual([
      "Condition 1: unknown type goalHealth; use scopeGrowth, forecastSlip, dateChurn, blockerAge or customCount",
      "Condition 2: c2: threshold must be a number above zero",
      "Condition 3: not a condition",
    ]);
  });

  it("lets a draft hold no conditions, so its last one can be removed, but never more than three", () => {
    expect(parseConditions([])).toEqual({ conditions: [], problems: [] });
    const four = Array.from({ length: 4 }, () => ({ type: "dateChurn", count: 2 }));
    expect(parseConditions(four).problems).toContain("An exit clause needs one to three conditions");
  });
});
