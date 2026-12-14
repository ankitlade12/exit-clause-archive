import { describe, expect, it } from "vitest";
import { amend, answerFiring, draft, ledger, markIgnored, recordReadings, seal, type SealedClause } from "../../src/domain/clause";
import type { Condition } from "../../src/domain/condition";
import type { Reading } from "../../src/domain/evaluate";

const owner = "acct-owner";
const scope: Condition = { id: "c1", type: "scopeGrowth", threshold: 0.3 };
const churn: Condition = { id: "c2", type: "dateChurn", threshold: 3 };
const fired = (conditionId: string): Reading => ({ conditionId, state: "fired", value: 1, progress: 1, evidence: {} });

function sealedFor(team: string, conditions: Condition[] = [scope, churn]): SealedClause {
  const baseline = { childCount: 20, sealedAt: "2027-01-04T10:00:00Z", weeklyThroughput: Array(12).fill(3) };
  return seal(draft(`${team}-1`, conditions), { owner, team, baseline, at: baseline.sealedAt });
}

// 2027-01-11 is a Monday.
const monday = "2027-01-11T10:00:00Z";

describe("ignored after five working days", () => {
  const firedMonday = () => recordReadings(sealedFor("Payments"), [fired("c1")], monday);

  it("is not ignored at the deadline, five working days later", () => {
    expect(markIgnored(firedMonday(), "2027-01-18T10:00:00Z").firings[0]!.ignoredAt).toBeUndefined();
  });

  it("is ignored once the deadline passes", () => {
    expect(markIgnored(firedMonday(), "2027-01-18T10:00:01Z").firings[0]!.ignoredAt).toBe("2027-01-18T10:00:00.000Z");
  });

  it("skips weekends: fired on a Saturday, the deadline is the next Friday", () => {
    const saturday = recordReadings(sealedFor("Payments"), [fired("c1")], "2027-01-16T10:00:00Z");
    expect(markIgnored(saturday, "2027-01-22T10:00:00Z").firings[0]!.ignoredAt).toBeUndefined();
    expect(markIgnored(saturday, "2027-01-22T10:00:01Z").firings[0]!.ignoredAt).toBeDefined();
  });

  it("records a late answer but keeps the firing ignored, even if no daily check marked it", () => {
    const clause = firedMonday();
    const answered = answerFiring(clause, clause.firings[0]!.id, { kind: "change", reason: "Saw it late" }, owner, "2027-01-19T09:00:00Z");
    expect(answered.firings[0]).toMatchObject({ ignoredAt: "2027-01-18T10:00:00.000Z", answer: { late: true } });
  });
});

describe("amendments", () => {
  const change = (clause: SealedClause, conditions: Condition[]) =>
    amend(clause, conditions, "New information from sales", owner, "2027-01-12T10:00:00Z");

  it("counts loosening as a moved goalpost: a higher threshold, a later date, a removed condition", () => {
    const clause = sealedFor("Payments", [scope, churn, { id: "c3", type: "forecastSlip", targetDate: "2027-03-31" }]);
    const amended = change(clause, [{ ...scope, threshold: 0.5 }, { id: "c3", type: "forecastSlip", targetDate: "2027-04-30" }]);
    expect(amended.amendments.map((a) => [a.conditionId, a.movedGoalpost])).toEqual([
      ["c1", true],
      ["c3", true],
      ["c2", true],
    ]);
    expect(amended.conditions.map((c) => c.id)).toEqual(["c1", "c3"]);
  });

  it("logs tightening with its reason but does not count it as a moved goalpost", () => {
    const amended = change(sealedFor("Payments"), [{ ...scope, threshold: 0.2 }, churn]);
    expect(amended.amendments).toEqual([
      expect.objectContaining({ conditionId: "c1", movedGoalpost: false, reason: "New information from sales", by: owner }),
    ]);
  });

  it("needs the owner and a reason, and refuses a stopped clause", () => {
    const clause = sealedFor("Payments");
    expect(() => amend(clause, [scope], "why", "someone-else", monday)).toThrow(/owner/);
    expect(() => amend(clause, [scope], " ", owner, monday)).toThrow(/reason/);
    const stopped = answerFiring(recordReadings(clause, [fired("c1")], monday), "c1#1", { kind: "stop", reason: "done" }, owner, monday);
    expect(() => amend(stopped, [scope], "why", owner, monday)).toThrow(/stopped/);
  });
});

describe("ledger", () => {
  it("counts per team: answered on time, ignored, awaiting, moved goalposts, and follow-through", () => {
    let payments = recordReadings(sealedFor("Payments"), [fired("c1"), fired("c2")], monday);
    payments = answerFiring(payments, "c1#1", { kind: "change", reason: "Cut scope" }, owner, "2027-01-12T10:00:00Z");
    payments = amend(payments, [{ ...scope, threshold: 0.5 }, churn], "Sales asked for more", owner, "2027-01-12T11:00:00Z");
    const search = recordReadings(sealedFor("Search"), [fired("c1")], "2027-01-25T10:00:00Z");

    expect(ledger([search, payments], () => "2027-01-26T10:00:00Z")).toEqual([
      { group: "Payments", fired: 2, answeredOnTime: 1, ignored: 1, awaiting: 0, movedGoalposts: 1, answers: { continue: 0, change: 1, stop: 0 }, followThrough: 0.5 },
      { group: "Search", fired: 1, answeredOnTime: 0, ignored: 0, awaiting: 1, movedGoalposts: 0, answers: { continue: 0, change: 0, stop: 0 }, followThrough: null },
    ]);
  });
  it("can group by project instead of team", () => {
    const checkout = recordReadings({ ...sealedFor("Payments"), epicKey: "APP-7" }, [fired("c1")], monday);
    const search = recordReadings({ ...sealedFor("Payments"), epicKey: "SRCH-4" }, [fired("c1")], monday);
    const project = (clause: SealedClause) => clause.epicKey.slice(0, clause.epicKey.lastIndexOf("-"));
    expect(ledger([checkout, search], () => "2027-01-12T10:00:00Z", project).map((t) => [t.group, t.fired])).toEqual([
      ["APP", 1],
      ["SRCH", 1],
    ]);
  });

  it("judges each clause by its own clock, so a sample clause advanced a week shows ignored while a real one still waits", () => {
    const real = recordReadings(sealedFor("Payments"), [fired("c1")], monday);
    const sample = recordReadings(sealedFor("Sample team"), [fired("c1")], monday);
    const nowFor = (clause: SealedClause) => (clause.team === "Sample team" ? "2027-01-25T10:00:00Z" : "2027-01-12T10:00:00Z");
    expect(ledger([real, sample], nowFor).map((t) => [t.group, t.ignored, t.awaiting])).toEqual([
      ["Payments", 0, 1],
      ["Sample team", 1, 0],
    ]);
  });

});
