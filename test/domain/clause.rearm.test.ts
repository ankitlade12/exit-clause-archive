import { describe, expect, it } from "vitest";
import { answerFiring, draft, recordReadings, seal, type SealedClause } from "../../src/domain/clause";
import type { Condition } from "../../src/domain/condition";
import type { Reading } from "../../src/domain/evaluate";

const owner = "acct-owner";
const scope: Condition = { id: "c1", type: "scopeGrowth", threshold: 0.3 };
const at = (day: number) => `2027-01-${String(day).padStart(2, "0")}T10:00:00Z`;
const reading = (state: Reading["state"], value: number): Reading => ({ conditionId: "c1", state, value, progress: value / 0.3, evidence: {} });

function firedAt38(): SealedClause {
  const baseline = { childCount: 21, sealedAt: at(4) };
  const clause = seal(draft("APP-1", [scope]), { owner, team: "Payments", baseline, at: at(4) });
  return recordReadings(clause, [reading("fired", 0.38)], at(11));
}

describe("continuing past a fired condition", () => {
  it("sets a new level to look again at, so a growing measure can fire again", () => {
    let clause = answerFiring(firedAt38(), "c1#1", { kind: "continue", reason: "Sales deal needs it", lookAgainAt: { ...scope, threshold: 0.6 } }, owner, at(12));
    expect(clause.conditions).toEqual([{ ...scope, threshold: 0.6 }]);
    clause = recordReadings(clause, [reading("fired", 0.9)], at(13));
    expect(clause.firings.map((f) => f.id)).toEqual(["c1#1", "c1#2"]);
  });

  it("needs that new level", () => {
    expect(() => answerFiring(firedAt38(), "c1#1", { kind: "continue", reason: "fine" }, owner, at(12))).toThrow(/look again/);
  });

  it("refuses a level the measure has already passed", () => {
    expect(() =>
      answerFiring(firedAt38(), "c1#1", { kind: "continue", reason: "fine", lookAgainAt: { ...scope, threshold: 0.35 } }, owner, at(12)),
    ).toThrow(/already/);
  });
});

describe("readings that could not be measured", () => {
  it("change nothing: no firing, and the last state stays", () => {
    const clause = recordReadings(firedAt38(), [reading("unmeasured", 0)], at(12));
    expect(clause.firings).toHaveLength(1);
    expect(clause.lastStates.c1).toBe("fired");
  });
});

describe("sealing a forecast", () => {
  it("refuses without at least 4 of the last 12 weeks showing resolved items", () => {
    const thin = { childCount: 10, sealedAt: at(4), weeklyThroughput: [0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 2] };
    const forecast: Condition = { id: "c2", type: "forecastSlip", targetDate: "2027-03-31" };
    expect(() => seal(draft("APP-1", [forecast]), { owner, team: "Payments", baseline: thin, at: at(4) })).toThrow(/history/);
  });
});
