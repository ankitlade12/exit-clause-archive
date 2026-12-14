import { describe, expect, it } from "vitest";
import { answerFiring, draft, recordReadings, seal, type SealedClause } from "../../src/domain/clause";
import type { Condition } from "../../src/domain/condition";
import type { Reading, State } from "../../src/domain/evaluate";

const owner = "acct-owner";
const scope: Condition = { id: "c1", type: "scopeGrowth", threshold: 0.3 };
const churn: Condition = { id: "c2", type: "dateChurn", threshold: 3 };
const baseline = { childCount: 21, sealedAt: "2027-01-04T10:00:00Z" };

function sealed(conditions: Condition[] = [scope, churn]): SealedClause {
  return seal(draft("APP-1", conditions), { owner, team: "Payments", baseline, at: baseline.sealedAt });
}

const read = (conditionId: string, state: State): Reading => ({
  conditionId,
  state,
  value: 0,
  progress: 0,
  evidence: {},
});

describe("drafting", () => {
  it("needs one to three conditions", () => {
    expect(() => draft("APP-1", [])).toThrow(/one to three/);
    expect(() =>
      draft("APP-1", [scope, churn, { ...churn, id: "c3" }, { ...churn, id: "c4" }]),
    ).toThrow(/one to three/);
  });

  it("rejects conditions the evaluator cannot compute, and says why", () => {
    expect(() => draft("APP-1", [{ id: "c1", type: "scopeGrowth", threshold: 0 }])).toThrow(/threshold/);
    expect(() => draft("APP-1", [{ id: "c1", type: "customCount", jql: " ", threshold: 5 }])).toThrow(/JQL/);
    expect(() => draft("APP-1", [{ id: "c1", type: "forecastSlip", targetDate: "March 31" }])).toThrow(/date/);
  });
});

describe("sealing", () => {
  it("records the owner, team and baseline, with every condition armed", () => {
    const clause = sealed();
    expect(clause).toMatchObject({ status: "sealed", owner, team: "Payments", baseline });
    expect(clause.firings).toEqual([]);
  });

  it("refuses scope growth on an epic with no children, since growth from zero cannot be computed", () => {
    const empty = { childCount: 0, sealedAt: baseline.sealedAt };
    expect(() => seal(draft("APP-1", [scope]), { owner, team: "Payments", baseline: empty, at: baseline.sealedAt })).toThrow(
      /no children/,
    );
  });
});

describe("firings", () => {
  it("fires once per crossing, not on every check that stays over", () => {
    let clause = sealed();
    clause = recordReadings(clause, [read("c1", "fired"), read("c2", "armed")], "2027-01-11T10:00:00Z");
    clause = recordReadings(clause, [read("c1", "fired"), read("c2", "armed")], "2027-01-12T10:00:00Z");
    expect(clause.firings.map((f) => f.conditionId)).toEqual(["c1"]);
  });

  it("fires again after dropping back under and crossing again", () => {
    let clause = sealed();
    for (const [state, at] of [
      ["fired", "2027-01-11T10:00:00Z"],
      ["near", "2027-01-12T10:00:00Z"],
      ["fired", "2027-01-13T10:00:00Z"],
    ] as const) {
      clause = recordReadings(clause, [read("c1", state)], at);
    }
    expect(clause.firings.map((f) => [f.id, f.firedAt])).toEqual([
      ["c1#1", "2027-01-11T10:00:00Z"],
      ["c1#2", "2027-01-13T10:00:00Z"],
    ]);
  });
});

describe("answers", () => {
  const firedClause = () => recordReadings(sealed(), [read("c1", "fired"), read("c2", "fired")], "2027-01-11T10:00:00Z");

  it("records the owner's answer and reason on the firing", () => {
    const clause = firedClause();
    const id = clause.firings[0]!.id;
    const answered = answerFiring(clause, id, { kind: "change", reason: "Cut the export work" }, owner, "2027-01-12T09:00:00Z");
    expect(answered.firings[0]!.answer).toMatchObject({ kind: "change", reason: "Cut the export work", late: false });
  });

  it("accepts answers only from the owner, and only with a reason", () => {
    const clause = firedClause();
    const id = clause.firings[0]!.id;
    expect(() => answerFiring(clause, id, { kind: "continue", reason: "ok" }, "someone-else", "2027-01-12T09:00:00Z")).toThrow(
      /owner/,
    );
    expect(() => answerFiring(clause, id, { kind: "continue", reason: "  " }, owner, "2027-01-12T09:00:00Z")).toThrow(/reason/);
  });

  it("closes the clause on stop, settles its other open firings, and watches nothing more", () => {
    let clause = firedClause();
    clause = answerFiring(clause, clause.firings[0]!.id, { kind: "stop", reason: "No longer worth it" }, owner, "2027-01-12T09:00:00Z");
    expect(clause.status).toBe("stopped");
    expect(clause.firings[1]!.answer).toMatchObject({ kind: "stop", settledBy: clause.firings[0]!.id });
    const after = recordReadings(clause, [read("c1", "armed"), read("c1", "fired")], "2027-01-13T10:00:00Z");
    expect(after.firings).toHaveLength(2);
  });
});
