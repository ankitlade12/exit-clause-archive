import { describe, expect, it } from "vitest";
import type { Condition } from "../../src/domain/condition";
import type { Reading } from "../../src/domain/evaluate";
import { priorDayWasLate, restoreClause, type ClauseEvent, type ClauseHistory } from "../../src/domain/history";

const scope: Condition = { id: "c1", type: "scopeGrowth", threshold: 0.3 };
const churn: Condition = { id: "c2", type: "dateChurn", threshold: 3 };

const sealEvent: ClauseEvent = {
  kind: "seal",
  seq: 1,
  at: "2026-12-01T09:00:00.000Z",
  by: "owner-1",
  epicKey: "APP-1",
  projectKey: "APP",
  team: "Payments",
  conditions: [scope, churn],
  baseline: { childCount: 20, sealedAt: "2026-12-01T09:00:00.000Z" },
};

function reading(conditionId: string, state: Reading["state"], value: number | string = 0, evidence: Reading["evidence"] = {}): Reading {
  return { conditionId, state, value, progress: 0, evidence };
}

function history(parts: Partial<ClauseHistory>): ClauseHistory {
  return { clauseId: "APP-1~1", events: [sealEvent], firings: [], checks: [], ...parts };
}

const firedScope = { conditionId: "c1", crossing: 1, firedAt: "2026-12-03T09:00:00.000Z", reading: reading("c1", "fired", 0.4) };
const firedChurn = { conditionId: "c2", crossing: 1, firedAt: "2026-12-03T09:00:00.000Z", reading: reading("c2", "fired", 3) };
const checkFired = { checkDay: "2026-12-03", checkedAt: "2026-12-03T09:00:00.000Z", readings: [reading("c1", "fired", 0.4)] };

describe("restoring a sealed clause from its history", () => {
  it("restores the seal's owner, team, conditions and baseline, with every condition armed", () => {
    const clause = restoreClause(history({}));
    expect(clause).toMatchObject({ status: "sealed", epicKey: "APP-1", owner: "owner-1", team: "Payments", firings: [], amendments: [] });
    expect(clause.conditions).toEqual([scope, churn]);
    expect(clause.baseline.childCount).toBe(20);
    expect(clause.lastStates).toEqual({});
  });

  it("takes each condition's state from its newest measured reading", () => {
    const clause = restoreClause(
      history({
        checks: [
          { checkDay: "2026-12-02", checkedAt: "2026-12-02T09:00:00.000Z", readings: [reading("c1", "near"), reading("c2", "armed")] },
          { checkDay: "2026-12-03", checkedAt: "2026-12-03T09:00:00.000Z", readings: [reading("c1", "fired"), reading("c2", "unmeasured")] },
        ],
      }),
    );
    expect(clause.lastStates).toEqual({ c1: "fired", c2: "armed" });
  });

  it("counts a stored firing as its condition's state, even when its check result was never saved", () => {
    expect(restoreClause(history({ firings: [firedScope] })).lastStates).toEqual({ c1: "fired" });
  });

  it("re-arms a condition answered with a look-again level, until a later check measures it", () => {
    const raised: Condition = { ...scope, threshold: 0.5 };
    const answer: ClauseEvent = { kind: "continue", seq: 2, at: "2026-12-04T10:00:00.000Z", by: "owner-1", firingId: "c1#1", reason: "Planned growth", lookAgainAt: raised };
    const answered = restoreClause(history({ events: [sealEvent, answer], firings: [firedScope], checks: [checkFired] }));
    expect(answered.conditions[0]).toEqual(raised);
    expect(answered.lastStates["c1"]).toBe("armed");
    expect(answered.firings[0]?.answer).toMatchObject({ kind: "continue", reason: "Planned growth", late: false });

    const later = { checkDay: "2026-12-05", checkedAt: "2026-12-05T09:00:00.000Z", readings: [reading("c1", "near")] };
    const checked = restoreClause(history({ events: [sealEvent, answer], firings: [firedScope], checks: [checkFired, later] }));
    expect(checked.lastStates["c1"]).toBe("near");
  });

  it("replays a stop, settling the other open firings, and drops a firing a racing check stored after it", () => {
    const stop: ClauseEvent = { kind: "stop", seq: 2, at: "2026-12-04T10:00:00.000Z", by: "owner-1", firingId: "c1#1", reason: "Not worth it" };
    const racing = { conditionId: "c1", crossing: 2, firedAt: "2026-12-05T09:00:00.000Z", reading: reading("c1", "fired", 0.6) };
    const clause = restoreClause(history({ events: [sealEvent, stop], firings: [firedScope, firedChurn, racing] }));
    expect(clause.status).toBe("stopped");
    expect(clause.firings.map((f) => f.id)).toEqual(["c1#1", "c2#1"]);
    expect(clause.firings[1]?.answer).toMatchObject({ kind: "stop", settledBy: "c1#1" });
  });

  it("replays amendments, keeping moved goalposts", () => {
    const amendment: ClauseEvent = { kind: "amend", seq: 2, at: "2026-12-02T10:00:00.000Z", by: "owner-1", reason: "Scope was mis-sized", conditions: [{ ...scope, threshold: 0.5 }, churn] };
    const clause = restoreClause(history({ events: [sealEvent, amendment] }));
    expect(clause.amendments).toMatchObject([{ conditionId: "c1", movedGoalpost: true, reason: "Scope was mis-sized" }]);
  });

  it("refuses a history that does not start with a seal", () => {
    expect(() => restoreClause(history({ events: [] }))).toThrow("APP-1~1 has no seal");
  });
});

describe("whether a forecast was late on the day before", () => {
  const forecast = { id: "c3", type: "forecastSlip", targetDate: "2027-01-15" } as const;
  const late = (checkDay: string, targetDate: string, isLate = true) => ({
    checkDay,
    checkedAt: `${checkDay}T09:00:00.000Z`,
    readings: [reading("c3", isLate ? "near" : "armed", "2027-02-01", { late: isLate, targetDate })],
  });

  it("is true when the newest earlier day was late against the same target", () => {
    expect(priorDayWasLate([late("2026-12-01", "2027-01-15", false), late("2026-12-02", "2027-01-15")], forecast, "2026-12-03")).toBe(true);
  });

  it("ignores a re-run on the same day and a lateness measured against an earlier target", () => {
    expect(priorDayWasLate([late("2026-12-03", "2027-01-15")], forecast, "2026-12-03")).toBe(false);
    expect(priorDayWasLate([late("2026-12-02", "2027-01-01")], forecast, "2026-12-03")).toBe(false);
  });

  it("uses only the newest earlier day", () => {
    expect(priorDayWasLate([late("2026-12-01", "2027-01-15"), late("2026-12-02", "2027-01-15", false)], forecast, "2026-12-03")).toBe(false);
  });
});
