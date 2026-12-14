import { describe, expect, it } from "vitest";
import { checkAll, checkClause, checkDays } from "../../src/app/check";
import type { Condition } from "../../src/domain/condition";
import type { ClauseEvent } from "../../src/domain/history";
import type { JiraReader } from "../../src/jira/reader";
import { fakeReader, memoryStore } from "./fakes";

const scope: Condition = { id: "c1", type: "scopeGrowth", threshold: 0.3 };
const forecast: Condition = { id: "c2", type: "forecastSlip", targetDate: "2027-01-15" };

const sealEvent = (epicKey = "APP-1", conditions: readonly Condition[] = [scope, forecast]): ClauseEvent => ({
  kind: "seal",
  seq: 1,
  at: "2026-12-01T09:00:00.000Z",
  by: "owner-1",
  epicKey,
  projectKey: "APP",
  team: "Payments",
  conditions,
  baseline: { childCount: 20, sealedAt: "2026-12-01T09:00:00.000Z", weeklyThroughput: Array(12).fill(2) },
});

const day = (d: number, time = "09:00") => new Date(`2026-12-${String(d).padStart(2, "0")}T${time}:00.000Z`);

async function setUp() {
  const memory = memoryStore();
  await memory.store.appendEvent("APP-1~1", sealEvent());
  const values = new Map<string, object | string>([
    ["c1", { childCount: 20 }],
    ["c2", { weeklyThroughput: Array(12).fill(2), remainingCount: 4 }],
  ]);
  return { ...memory, values, deps: { store: memory.store, readerFor: () => fakeReader(values) } };
}

describe("checking a sealed clause", () => {
  it("fires a condition once when it crosses, and a second check that day changes nothing", async () => {
    const { deps, values, firings, checks } = await setUp();
    values.set("c1", { childCount: 28 });
    expect((await checkClause(deps, "APP-1~1", day(2))).fired).toEqual(["c1#1"]);
    expect((await checkClause(deps, "APP-1~1", day(2, "15:00"))).fired).toEqual([]);
    expect(firings.get("APP-1~1")).toHaveLength(1);
    expect(checks.get("APP-1~1")?.map((c) => c.checkedAt)).toEqual(["2026-12-02T15:00:00.000Z"]);
  });

  it("fires again only after the condition dropped below its threshold and crossed it again", async () => {
    const { deps, values } = await setUp();
    values.set("c1", { childCount: 28 });
    await checkClause(deps, "APP-1~1", day(2));
    expect((await checkClause(deps, "APP-1~1", day(3))).fired).toEqual([]);
    values.set("c1", { childCount: 20 });
    await checkClause(deps, "APP-1~1", day(4));
    values.set("c1", { childCount: 29 });
    expect((await checkClause(deps, "APP-1~1", day(5))).fired).toEqual(["c1#2"]);
  });

  it("stores an unmeasured reading with its reason, and it changes nothing", async () => {
    const { deps, values, firings } = await setUp();
    values.set("c1", { childCount: 28 });
    await checkClause(deps, "APP-1~1", day(2));
    values.set("c1", "Jira asked the app to slow down; the next check will retry");
    const outcome = await checkClause(deps, "APP-1~1", day(3));
    expect(outcome.readings[0]).toMatchObject({ state: "unmeasured", evidence: { reason: "Jira asked the app to slow down; the next check will retry" } });
    values.set("c1", { childCount: 28 });
    await checkClause(deps, "APP-1~1", day(4));
    expect(firings.get("APP-1~1")).toHaveLength(1);
  });

  it("fires a forecast on its second late day in a row", async () => {
    const { deps, values } = await setUp();
    values.set("c2", { weeklyThroughput: Array(12).fill(2), remainingCount: 400 });
    const first = await checkClause(deps, "APP-1~1", day(2));
    expect(first.readings[1]?.state).toBe("near");
    expect((await checkClause(deps, "APP-1~1", day(3))).fired).toEqual(["c2#1"]);
  });

  it("does not check a stopped clause", async () => {
    const { deps, values, store, checks } = await setUp();
    values.set("c1", { childCount: 28 });
    await checkClause(deps, "APP-1~1", day(2));
    await store.appendEvent("APP-1~1", { kind: "stop", seq: 2, at: day(3).toISOString(), by: "owner-1", firingId: "c1#1", reason: "Not worth it" });
    expect((await checkClause(deps, "APP-1~1", day(4))).checked).toBe(false);
    expect(checks.get("APP-1~1")?.map((c) => c.checkDay)).toEqual(["2026-12-02"]);
  });
});

describe("checking several days on one measurement (advancing the sample clock)", () => {
  it("measures Jira once and stores one result per day, so a forecast late every day fires on the second", async () => {
    const { deps, values, checks } = await setUp();
    let measured = 0;
    const counting = { ...deps, readerFor: () => {
      const reader = fakeReader(values);
      return { ...reader, measure: (...args: Parameters<typeof reader.measure>) => (measured++, reader.measure(...args)) };
    } };
    values.set("c2", { weeklyThroughput: Array(12).fill(2), remainingCount: 400 });
    const outcomes = await checkDays(counting, "APP-1~1", [day(2), day(3), day(4)]);
    expect(measured).toBe(2);
    expect(outcomes.map((o) => o.fired)).toEqual([[], ["c2#1"], []]);
    expect(checks.get("APP-1~1")?.map((c) => c.checkDay)).toEqual(["2026-12-02", "2026-12-03", "2026-12-04"]);
  });

  it("stops at a stop answered part-way through", async () => {
    const { deps, values, store } = await setUp();
    values.set("c1", { childCount: 28 });
    await checkClause(deps, "APP-1~1", day(2));
    const stopping = { ...deps, readerFor: () => fakeReader(values) };
    await store.appendEvent("APP-1~1", { kind: "stop", seq: 2, at: day(2, "10:00").toISOString(), by: "owner-1", firingId: "c1#1", reason: "Stop" });
    expect((await checkDays(stopping, "APP-1~1", [day(3), day(4)])).map((o) => o.checked)).toEqual([false]);
  });
});

describe("the daily check", () => {
  it("checks every open clause on its own clock, and one failure does not stop the rest", async () => {
    const { deps, store, checks } = await setUp();
    await store.appendEvent("BAD-1~1", sealEvent("BAD-1"));
    await store.appendEvent("SAM-1~1", sealEvent("SAM-1"));
    const failing = { ...deps, readerFor: (epicKey: string) => (epicKey === "BAD-1" ? ({} as JiraReader) : deps.readerFor()) };
    const outcomes = await checkAll(failing, (epicKey) => (epicKey === "SAM-1" ? day(9) : day(2)));
    expect(outcomes.map((o) => o.clauseId)).toEqual(["APP-1~1", "SAM-1~1"]);
    expect(checks.get("SAM-1~1")?.[0]?.checkDay).toBe("2026-12-09");
  });
});
