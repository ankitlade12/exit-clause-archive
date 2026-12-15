import { describe, expect, it } from "vitest";
import type { LedgerRow } from "../../src/domain/clause";
import { describeCondition, describeLedger, describeReading } from "../../src/domain/describe";
import type { Reading } from "../../src/domain/evaluate";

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

describe("the current reading, in words", () => {
  const reading = (value: number | string, evidence: Reading["evidence"], state: Reading["state"] = "armed"): Reading => ({
    conditionId: "c1",
    state,
    value,
    progress: 0,
    evidence,
  });

  it("says what each type measured", () => {
    expect(describeReading({ id: "c1", type: "scopeGrowth", threshold: 0.3 }, reading(0.4, { childCountAtSeal: 20, childCountNow: 28 }))).toBe(
      "Grew 40% since the seal: 20 child items then, 28 now",
    );
    expect(describeReading({ id: "c2", type: "dateChurn", threshold: 3 }, reading(1, { changesSinceSeal: 1 }))).toBe("The due date has moved 1 time since the seal");
    expect(describeReading({ id: "c3", type: "blockerAge", thresholdDays: 10 }, reading(12, { oldestBlockerKey: "OPS-9", blockedKey: "APP-2" }))).toBe(
      "OPS-9 has been open for 12 days, blocking APP-2",
    );
    expect(describeReading({ id: "c3", type: "blockerAge", thresholdDays: 10 }, reading(0, { oldestBlockerKey: null }))).toBe("No open issue blocks this epic");
    expect(describeReading({ id: "c4", type: "customCount", jql: "x", threshold: 5 }, reading(2, { count: 2 }))).toBe("The query returns 2 issues");
  });

  it("says whether the forecast is on time, and when a late forecast will fire", () => {
    const forecast = { id: "c5", type: "forecastSlip", targetDate: "2027-01-15" } as const;
    expect(describeReading(forecast, reading("2027-01-10", { late: false }))).toBe("85% forecast: done by 2027-01-10, on time");
    expect(describeReading(forecast, reading("2027-02-01", { late: true, daysLate: 17 }, "near"))).toBe(
      "85% forecast: done by 2027-02-01, 17 days late; it fires if still late at the next daily check",
    );
    expect(describeReading(forecast, reading("2027-02-01", { late: true, daysLate: 17 }, "fired"))).toBe("85% forecast: done by 2027-02-01, 17 days late");
  });

  it("gives the reason when the condition could not be checked", () => {
    expect(describeReading({ id: "c1", type: "scopeGrowth", threshold: 0.3 }, reading("", { reason: "Jira asked the app to slow down" }, "unmeasured"))).toBe(
      "Could not check: Jira asked the app to slow down",
    );
  });
});

describe("the ledger's summary, in words", () => {
  const row = (over: Partial<LedgerRow>): LedgerRow => ({
    group: "All teams",
    fired: 5,
    answeredOnTime: 1,
    ignored: 2,
    awaiting: 2,
    movedGoalposts: 1,
    answers: { continue: 0, change: 1, stop: 0 },
    followThrough: 1 / 3,
    ...over,
  });

  it("leads with follow-through, then what is still open and how often goalposts moved", () => {
    expect(describeLedger(row({}))).toEqual({
      headline: "33% follow-through: 1 of 3 firings answered within five working days, 2 ignored.",
      detail: "5 conditions fired in all, and 2 still await an answer. Goalposts moved once.",
    });
  });

  it("says when no firing has reached its five working days yet", () => {
    expect(describeLedger(row({ fired: 1, answeredOnTime: 0, ignored: 0, awaiting: 1, movedGoalposts: 0, followThrough: null }))).toEqual({
      headline: "1 condition fired, still within its five working days.",
      detail: "No goalposts moved.",
    });
  });

  it("counts moved goalposts past two", () => {
    expect(describeLedger(row({ awaiting: 0, fired: 3, movedGoalposts: 3 })).detail).toBe("3 conditions fired in all. Goalposts moved 3 times.");
  });
});
