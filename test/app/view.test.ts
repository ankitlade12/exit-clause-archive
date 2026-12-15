import { describe, expect, it } from "vitest";
import { clauseView } from "../../src/app/view";
import type { Condition } from "../../src/domain/condition";
import type { Reading } from "../../src/domain/evaluate";
import type { ClauseHistory } from "../../src/domain/history";

const scope: Condition = { id: "c1", type: "scopeGrowth", threshold: 0.3 };
const churn: Condition = { id: "c2", type: "dateChurn", threshold: 3 };
const fired: Reading = { conditionId: "c1", state: "fired", value: 0.4, progress: 0.4 / 0.3, evidence: { childCountAtSeal: 20, childCountNow: 28, threshold: 0.3 } };
const rateLimited: Reading = { conditionId: "c2", state: "unmeasured", value: "", progress: 0, evidence: { reason: "Jira asked the app to slow down" } };

const history: ClauseHistory = {
  clauseId: "APP-1~1",
  events: [
    {
      kind: "seal",
      seq: 1,
      at: "2026-12-01T09:00:00.000Z",
      by: "owner-1",
      epicKey: "APP-1",
      projectKey: "APP",
      team: "Payments",
      conditions: [scope, churn],
      baseline: { childCount: 20, sealedAt: "2026-12-01T09:00:00.000Z", dueDate: "2027-01-10" },
    },
  ],
  firings: [{ conditionId: "c1", crossing: 1, firedAt: "2026-12-02T09:00:00.000Z", reading: fired }],
  checks: [{ checkDay: "2026-12-02", checkedAt: "2026-12-02T09:00:00.000Z", readings: [fired, rateLimited] }],
};

describe("the panel's view of a sealed clause", () => {
  it("shows each condition's state and latest reading in words, or why it could not be checked", () => {
    const view = clauseView(history, new Date("2026-12-02T12:00:00.000Z"), "owner-1");
    expect(view).toMatchObject({ clauseId: "APP-1~1", status: "sealed", owner: "owner-1", team: "Payments", isOwner: true, childCountAtSeal: 20, dueDateAtSeal: "2027-01-10" });
    expect(view.sealed).toEqual([scope, churn]);
    expect(view.conditions).toEqual([
      { id: "c1", description: "Child items grow more than 30% after sealing", state: "fired", reading: "Grew 40% since the seal: 20 child items then, 28 now", progress: 0.4 / 0.3 },
      { id: "c2", description: "The due date moves 3 or more times after sealing", state: "unmeasured", reading: "Could not check: Jira asked the app to slow down", progress: null },
    ]);
  });

  it("is stale when the clause has no check for today on its own clock", () => {
    expect(clauseView(history, new Date("2026-12-02T23:59:00.000Z"), "owner-1")).toMatchObject({ stale: false, lastCheckedAt: "2026-12-02T09:00:00.000Z" });
    expect(clauseView(history, new Date("2026-12-03T00:01:00.000Z"), "owner-1").stale).toBe(true);
  });

  it("lists firings with their answer deadline, and marks one unanswered past five working days as ignored", () => {
    const view = clauseView(history, new Date("2026-12-10T12:00:00.000Z"), "someone-else");
    expect(view.isOwner).toBe(false);
    expect(view.firings).toEqual([
      {
        id: "c1#1",
        conditionId: "c1",
        type: "scopeGrowth",
        description: "Child items grow more than 30% after sealing",
        firedAt: "2026-12-02T09:00:00.000Z",
        reading: "Grew 40% since the seal: 20 child items then, 28 now",
        answerBy: "2026-12-09T09:00:00.000Z",
        answer: null,
        ignoredAt: "2026-12-09T09:00:00.000Z",
      },
    ]);
  });
});

describe("the amendment log", () => {
  it("words each amendment's before and after, with its reason, and flags a moved goalpost", () => {
    const amended: ClauseHistory = {
      ...history,
      events: [
        ...history.events,
        { kind: "amend", seq: 2, at: "2026-12-02T10:00:00.000Z", by: "owner-1", reason: "Discovery doubled the scope", conditions: [{ ...scope, threshold: 0.6 }, churn] },
      ],
    };
    expect(clauseView(amended, new Date("2026-12-02T12:00:00.000Z"), "owner-1").amendments).toEqual([
      {
        at: "2026-12-02T10:00:00.000Z",
        by: "owner-1",
        before: "Child items grow more than 30% after sealing",
        after: "Child items grow more than 60% after sealing",
        movedGoalpost: true,
        reason: "Discovery doubled the scope",
      },
    ]);
  });
});

describe("a condition whose level moved after it fired", () => {
  const changed: ClauseHistory = {
    ...history,
    events: [
      ...history.events,
      { kind: "change", seq: 2, at: "2026-12-03T10:00:00.000Z", by: "owner-1", firingId: "c1#1", reason: "Cutting offline mode", lookAgainAt: { ...scope, threshold: 0.5 } },
    ],
  };
  const view = clauseView(changed, new Date("2026-12-03T12:00:00.000Z"), "owner-1");

  it("measures the latest reading against the level as it stands now", () => {
    expect(view.conditions[0]).toMatchObject({ description: "Child items grow more than 50% after sealing", progress: 0.4 / 0.5 });
  });

  it("words the firing at the level it fired at", () => {
    expect(view.firings[0]?.description).toBe("Child items grow more than 30% after sealing");
  });
});
