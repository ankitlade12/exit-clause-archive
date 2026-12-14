/**
 * The sample story, played through the real check runner against a simulated Jira (spec addendum item 6):
 * all four planted cases fire by the end of week 2, no quiet condition fires through week 3, and week-1 firings
 * left unanswered show as ignored in week 2.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { checkClause } from "../../src/app/check";
import type { MeasuredCondition } from "../../src/domain/condition";
import { markIgnored } from "../../src/domain/clause";
import { restoreClause } from "../../src/domain/history";
import { SAMPLE_EPICS, SAMPLE_THROUGHPUT, STORY, STORY_DAYS, sampleConditions, sampleDueDate, type SampleEpicId } from "../../src/domain/sample";
import type { JiraReader } from "../../src/jira/reader";
import { memoryStore } from "./fakes";

const DAY_MS = 86_400_000;
const loadedAt = new Date("2027-01-04T10:00:00.000Z");
const loadDay = "2027-01-04";
const sampleDay = (d: number) => new Date(loadedAt.getTime() + d * DAY_MS);

interface EpicState {
  children: number;
  open: number;
  escalated: number;
  dueMoves: { at: string; from: string; to: string }[];
  blockersCreatedAt: string[];
}

const { store } = memoryStore();
const state = new Map<SampleEpicId, EpicState>();
const sealed = SAMPLE_EPICS.filter((e) => e.sealed);

function reader(epic: SampleEpicId): JiraReader {
  const s = state.get(epic)!;
  const measured = (condition: Parameters<JiraReader["measure"]>[1], priorDayWasLate: boolean): MeasuredCondition => {
    switch (condition.type) {
      case "scopeGrowth":
        return { ...condition, measurement: { childCount: s.children } };
      case "dateChurn":
        return { ...condition, measurement: { dueDateChanges: s.dueMoves } };
      case "blockerAge":
        return { ...condition, measurement: { openBlockers: s.blockersCreatedAt.map((createdAt) => ({ blockerKey: "SAM-B", blockedKey: epic, createdAt })) } };
      case "customCount":
        return { ...condition, measurement: { count: s.escalated } };
      case "forecastSlip":
        return { ...condition, measurement: { remainingCount: s.open, weeklyThroughput: SAMPLE_THROUGHPUT, priorDayWasLate } };
    }
  };
  return {
    measure: async (_key, condition, at) => ({ ok: true, condition: measured(condition, at.priorDayWasLate) }),
    epic: async () => ({ projectKey: "SAM", team: "", dueDate: sampleDueDate(loadDay) }),
    childCount: async () => s.children,
    throughput: async () => [...SAMPLE_THROUGHPUT],
  };
}

const deps = { store, readerFor: (epicKey: string) => reader(epicKey as SampleEpicId) };
const firedOn = new Map<string, number>();

async function checkAllOn(day: number) {
  for (const epic of sealed) {
    const outcome = await checkClause(deps, `${epic.id}~1`, sampleDay(day));
    for (const id of outcome.fired) firedOn.set(`${epic.id} ${id}`, day);
  }
}

beforeAll(async () => {
  for (const epic of SAMPLE_EPICS) {
    const createdAt = loadedAt.toISOString();
    state.set(epic.id, { children: epic.children, open: epic.children, escalated: epic.escalated, dueMoves: [], blockersCreatedAt: Array(epic.openBlockers).fill(createdAt) });
  }
  for (const epic of sealed) {
    await store.appendEvent(`${epic.id}~1`, {
      kind: "seal",
      seq: 1,
      at: loadedAt.toISOString(),
      by: "judge",
      epicKey: epic.id,
      projectKey: "SAM",
      team: epic.team,
      conditions: sampleConditions(epic.id, loadDay, "SAM"),
      baseline: { childCount: epic.children, sealedAt: loadedAt.toISOString(), weeklyThroughput: SAMPLE_THROUGHPUT },
    });
  }
  await checkAllOn(0);
  for (let day = 1; day <= STORY_DAYS; day++) {
    const step = STORY.find((s) => s.day === day);
    // A step plays minutes after the load in real time; only the sample clock jumps by days.
    const realAt = new Date(loadedAt.getTime() + day * 60_000).toISOString();
    for (const add of step?.addChildren ?? []) {
      const s = state.get(add.epic)!;
      s.children += add.count;
      s.open += add.count;
    }
    for (const move of step?.moveDueDate ?? []) {
      state.get(move.epic)!.dueMoves.push({ at: realAt, from: sampleDueDate(loadDay, move.move - 1), to: sampleDueDate(loadDay, move.move) });
    }
    for (const resolve of step?.resolve ?? []) state.get(resolve.epic)!.open -= resolve.count;
    await checkAllOn(day);
  }
});

describe("the sample story", () => {
  it("fires all four planted cases by the end of week 2, on the days the story promises", () => {
    expect(firedOn.get("checkout c1#1")).toBe(1); // scope +40%
    expect(firedOn.get("search c1#1")).toBe(1); // forecast late on day 0 and day 1
    expect(firedOn.get("checkout c2#1")).toBe(8); // third due-date move
    expect(firedOn.get("export c1#1")).toBe(11); // blocker older than 10 days
  });

  it("keeps every quiet condition quiet through week 3, and fires nothing twice", () => {
    expect([...firedOn.keys()].sort()).toEqual(["checkout c1#1", "checkout c2#1", "export c1#1", "search c1#1"]);
  });

  it("shows week-1 firings left unanswered as ignored in week 2", async () => {
    const checkout = markIgnored(restoreClause((await store.loadHistory("checkout~1"))!), sampleDay(14).toISOString());
    expect(checkout.firings.find((f) => f.id === "c1#1")?.ignoredAt).toBeDefined();
    expect(checkout.firings.find((f) => f.id === "c2#1")?.ignoredAt).toBeUndefined();
  });

  it("leaves Mobile onboarding unsealed for the judge, growing 21 to 29 in week 1 (38%)", () => {
    expect(SAMPLE_EPICS.find((e) => e.id === "mobile")).toMatchObject({ sealed: false, children: 21 });
    expect(state.get("mobile")?.children).toBe(29);
  });
});
