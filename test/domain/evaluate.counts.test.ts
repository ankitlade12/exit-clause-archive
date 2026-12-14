import { describe, expect, it } from "vitest";
import { evaluate } from "../../src/domain/evaluate";

const sealedAt = "2027-01-04T10:00:00Z";
const now = new Date("2027-01-20T10:00:00Z");

describe("date churn", () => {
  const churn = (changeTimes: string[]) =>
    evaluate({
      id: "c2", type: "dateChurn", threshold: 3,
      baseline: { childCount: 10, sealedAt },
      measurement: {
        dueDateChanges: changeTimes.map((at) => ({ at, from: "2027-03-01", to: "2027-03-15" })),
      },
      now,
    });

  it("fires when the due date moves 3 or more times after the seal", () => {
    const reading = churn(["2027-01-05T00:00:00Z", "2027-01-08T00:00:00Z", "2027-01-12T00:00:00Z"]);
    expect(reading.state).toBe("fired");
    expect(reading.value).toBe(3);
  });

  it("ignores changes made before the seal", () => {
    const reading = churn(["2026-12-20T00:00:00Z", "2027-01-05T00:00:00Z", "2027-01-08T00:00:00Z"]);
    expect(reading.value).toBe(2);
    expect(reading.state).toBe("armed"); // 2 of 3 is below 75%
  });
});

describe("blocker age", () => {
  const blockers = (createdAt: string[]) =>
    evaluate({
      id: "c3", type: "blockerAge", thresholdDays: 10,
      baseline: { childCount: 10, sealedAt },
      measurement: {
        openBlockers: createdAt.map((at, i) => ({ blockerKey: `OPS-${i + 1}`, blockedKey: "APP-7", createdAt: at })),
      },
      now,
    });

  it("fires when the oldest open blocking issue is more than 10 whole days old", () => {
    const reading = blockers(["2027-01-15T10:00:00Z", "2027-01-09T09:00:00Z"]); // 5 days, 11 days
    expect(reading.state).toBe("fired");
    expect(reading.value).toBe(11);
    expect(reading.evidence).toMatchObject({ oldestBlockerKey: "OPS-2", blockedKey: "APP-7" });
  });

  it("does not fire at exactly 10 days, because 'more than' excludes it", () => {
    expect(blockers(["2027-01-10T10:00:00Z"]).state).toBe("near");
  });

  it("is armed with no open blockers", () => {
    const reading = blockers([]);
    expect(reading.state).toBe("armed");
    expect(reading.value).toBe(0);
  });
});

describe("custom count", () => {
  const count = (n: number) =>
    evaluate({
      id: "c4", type: "customCount", jql: "project = APP AND labels = escalation", threshold: 5,
      baseline: { childCount: 10, sealedAt },
      measurement: { count: n },
      now,
    });

  it("fires when the query returns 5 or more issues", () => {
    expect(count(5).state).toBe("fired");
  });

  it("is near at 4 of 5", () => {
    expect(count(4).state).toBe("near");
  });

  it("keeps the query and the count as evidence, never issue keys the viewer may not be allowed to see", () => {
    expect(count(5).evidence).toStrictEqual({ jql: "project = APP AND labels = escalation", count: 5, threshold: 5 });
  });
});
