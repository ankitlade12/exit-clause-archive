import { describe, expect, it } from "vitest";
import { sealClause } from "../../src/app/seal";
import type { Condition } from "../../src/domain/condition";
import type { JiraReader } from "../../src/jira/reader";
import { fakeReader, memoryStore } from "./fakes";

const scope: Condition = { id: "c1", type: "scopeGrowth", threshold: 0.3 };
const custom: Condition = { id: "c2", type: "customCount", jql: "labels = escalation", threshold: 5 };
const realNow = new Date("2026-12-14T15:00:00.000Z");

function setUp(draft: readonly Condition[] = [scope], overrides: Partial<JiraReader> = {}) {
  const memory = memoryStore({ "APP-1": draft });
  const values = new Map<string, object | string>([
    ["c1", { childCount: 20 }],
    ["c2", { count: 1 }],
  ]);
  const reader = { ...fakeReader(values), ...overrides };
  const deps = { store: memory.store, reader, userReader: fakeReader(values) };
  const seal = (seen: readonly Condition[] = draft) => sealClause(deps, { epicKey: "APP-1", seen, by: "owner-1", realNow, clauseNow: realNow });
  return { ...memory, values, deps, seal };
}

describe("sealing a draft", () => {
  it("seals the stored draft with its Owner, Team and Baseline, and stores its first check", async () => {
    const { seal, events, checks } = setUp();
    expect(await seal()).toEqual({ ok: true, clauseId: "APP-1~1" });
    expect(events.get("APP-1~1")).toEqual([
      {
        kind: "seal",
        seq: 1,
        at: "2026-12-14T15:00:00.000Z",
        by: "owner-1",
        epicKey: "APP-1",
        projectKey: "APP",
        team: "Payments",
        conditions: [scope],
        baseline: { childCount: 20, sealedAt: "2026-12-14T15:00:00.000Z", dueDate: "2027-01-10", weeklyThroughput: Array(12).fill(2) },
      },
    ]);
    expect(checks.get("APP-1~1")).toMatchObject([{ checkDay: "2026-12-14", readings: [{ conditionId: "c1", state: "armed", value: 0 }] }]);
  });

  it("seals once when Seal is clicked twice", async () => {
    const { seal, events, checks } = setUp();
    expect(await Promise.all([seal(), seal()])).toEqual([
      { ok: true, clauseId: "APP-1~1" },
      { ok: true, clauseId: "APP-1~1" },
    ]);
    expect(events.get("APP-1~1")).toHaveLength(1);
    expect(checks.get("APP-1~1")).toHaveLength(1);
  });

  it("refuses when the draft changed since the Owner opened it", async () => {
    const { seal, events } = setUp();
    expect(await seal([{ ...scope, threshold: 0.5 }])).toEqual({
      ok: false,
      problems: ["The draft changed since you opened it (perhaps by Rovo); review it and seal again"],
    });
    expect(events.size).toBe(0);
  });

  it("refuses a condition the app cannot measure, saying why", async () => {
    const { seal, values } = setUp();
    values.set("c1", "The app is not allowed to read this yet; check that it can browse the project");
    expect(await seal()).toEqual({
      ok: false,
      problems: ['Could not check "Child items grow more than 30% after sealing": The app is not allowed to read this yet; check that it can browse the project'],
    });
  });

  it("refuses a custom query that does not run as the Owner", async () => {
    const { deps, events } = setUp([custom]);
    const userReader = fakeReader(new Map([["c2", "Jira rejected the request: Field 'labels' is unknown."]]));
    const result = await sealClause({ ...deps, userReader }, { epicKey: "APP-1", seen: [custom], by: "owner-1", realNow, clauseNow: realNow });
    expect(result).toEqual({ ok: false, problems: ["Your query does not run as you: Jira rejected the request: Field 'labels' is unknown."] });
    expect(events.size).toBe(0);
  });

  it("refuses scope growth on an epic with no children, and an empty draft", async () => {
    expect(await setUp([scope], { childCount: async () => 0 }).seal()).toEqual({
      ok: false,
      problems: ["Scope growth cannot be measured on an epic with no children yet; add its first items, then seal"],
    });
    expect(await setUp([]).seal()).toEqual({ ok: false, problems: ["An exit clause needs one to three conditions"] });
  });

  it("refuses while the epic has a live clause, and seals a new one after a stop", async () => {
    const { seal, store } = setUp();
    await seal();
    expect(await seal()).toEqual({ ok: false, problems: ["This epic already has a sealed exit clause"] });
    await store.addFiring("APP-1~1", { conditionId: "c1", crossing: 1, firedAt: "2026-12-15T09:00:00.000Z", reading: { conditionId: "c1", state: "fired", value: 0.4, progress: 1.3, evidence: {} } });
    await store.appendEvent("APP-1~1", { kind: "stop", seq: 2, at: "2026-12-16T09:00:00.000Z", by: "owner-1", firingId: "c1#1", reason: "Out of budget" });
    expect(await seal()).toEqual({ ok: true, clauseId: "APP-1~2" });
  });
});
