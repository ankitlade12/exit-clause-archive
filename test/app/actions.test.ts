import { describe, expect, it } from "vitest";
import { amendClause, answerClause } from "../../src/app/actions";
import type { Condition } from "../../src/domain/condition";
import { restoreClause } from "../../src/domain/history";
import { memoryStore } from "./fakes";

const scope: Condition = { id: "c1", type: "scopeGrowth", threshold: 0.3 };
const at = new Date("2026-12-04T10:00:00.000Z");

async function setUp() {
  const memory = memoryStore();
  await memory.store.appendEvent("APP-1~1", {
    kind: "seal",
    seq: 1,
    at: "2026-12-01T09:00:00.000Z",
    by: "owner-1",
    epicKey: "APP-1",
    projectKey: "APP",
    team: "Payments",
    conditions: [scope],
    baseline: { childCount: 20, sealedAt: "2026-12-01T09:00:00.000Z" },
  });
  await memory.store.addFiring("APP-1~1", {
    conditionId: "c1",
    crossing: 1,
    firedAt: "2026-12-03T09:00:00.000Z",
    reading: { conditionId: "c1", state: "fired", value: 0.4, progress: 1.33, evidence: {} },
  });
  const restored = async () => restoreClause((await memory.store.loadHistory("APP-1~1"))!);
  return { ...memory, restored };
}

const raised: Condition = { ...scope, threshold: 0.5 };

describe("answering a firing", () => {
  it("stores the Owner's answer as the clause's next event, re-arming at the look-again level", async () => {
    const { store, restored } = await setUp();
    const result = await answerClause(store, "APP-1", { firingId: "c1#1", kind: "continue", reason: " Growth was planned ", lookAgainAt: raised, by: "owner-1", now: at });
    expect(result).toEqual({ ok: true, clauseId: "APP-1~1" });
    const clause = await restored();
    expect(clause.firings[0]?.answer).toMatchObject({ kind: "continue", reason: "Growth was planned", by: "owner-1", late: false });
    expect(clause.conditions).toEqual([raised]);
  });

  it("refuses anyone but the Owner, an empty reason, and a second answer", async () => {
    const { store } = await setUp();
    const answer = { firingId: "c1#1", kind: "change" as const, reason: "Re-planned", by: "owner-1", now: at };
    expect(await answerClause(store, "APP-1", { ...answer, by: "someone-else" })).toEqual({ ok: false, problems: ["Only the clause owner can answer a firing"] });
    expect(await answerClause(store, "APP-1", { ...answer, reason: "  " })).toEqual({ ok: false, problems: ["To answer a firing, give a reason"] });
    await answerClause(store, "APP-1", answer);
    expect(await answerClause(store, "APP-1", answer)).toEqual({ ok: false, problems: ["This firing already has an answer"] });
  });

  it("lets only one of two racing actions through", async () => {
    const { store } = await setUp();
    const results = await Promise.all([
      answerClause(store, "APP-1", { firingId: "c1#1", kind: "stop", reason: "Out of budget", by: "owner-1", now: at }),
      amendClause(store, "APP-1", { conditions: [raised], reason: "Re-sized", by: "owner-1", now: at }),
    ]);
    expect(results).toContainEqual({ ok: false, problems: ["This clause changed elsewhere; reload and try again"] });
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it("closes the clause on a stop, so the daily check passes it by", async () => {
    const { store, restored } = await setUp();
    await answerClause(store, "APP-1", { firingId: "c1#1", kind: "stop", reason: "Out of budget", by: "owner-1", now: at });
    expect((await restored()).status).toBe("stopped");
    expect(await store.openClauseIds()).toEqual([]);
  });
});

describe("amending a sealed clause", () => {
  it("stores the change with its reason, flagging a loosening as a moved goalpost", async () => {
    const { store, restored } = await setUp();
    expect(await amendClause(store, "APP-1", { conditions: [raised], reason: "Re-sized after discovery", by: "owner-1", now: at })).toEqual({ ok: true, clauseId: "APP-1~1" });
    expect((await restored()).amendments).toMatchObject([{ conditionId: "c1", movedGoalpost: true, reason: "Re-sized after discovery" }]);
  });

  it("refuses an amendment without a reason, and any amendment to a stopped clause", async () => {
    const { store } = await setUp();
    expect(await amendClause(store, "APP-1", { conditions: [raised], reason: "", by: "owner-1", now: at })).toEqual({ ok: false, problems: ["To amend a sealed clause, give a reason"] });
    await answerClause(store, "APP-1", { firingId: "c1#1", kind: "stop", reason: "Out of budget", by: "owner-1", now: at });
    expect(await amendClause(store, "APP-1", { conditions: [raised], reason: "Too late", by: "owner-1", now: at })).toEqual({
      ok: false,
      problems: ["This clause was stopped; it can no longer be amended"],
    });
  });

  it("refuses an amendment that changes nothing", async () => {
    const { store, events } = await setUp();
    expect(await amendClause(store, "APP-1", { conditions: [scope], reason: "Just checking", by: "owner-1", now: at })).toEqual({
      ok: false,
      problems: ["Nothing changed; edit a condition first"],
    });
    expect(events.get("APP-1~1")).toHaveLength(1);
  });

  it("refuses on an epic with no sealed clause", async () => {
    const { store } = memoryStore();
    expect(await amendClause(store, "APP-9", { conditions: [raised], reason: "x", by: "owner-1", now: at })).toEqual({ ok: false, problems: ["This epic has no sealed exit clause"] });
  });
});
