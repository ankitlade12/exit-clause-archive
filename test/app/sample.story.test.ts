/**
 * The sample story end to end (spec addendum items 5 and 6): load into a simulated Jira, advance the sample clock a week
 * at a time through the real seal, check and notice code, then remove. All four planted cases fire by the end of week 2,
 * no quiet condition fires through week 3, and week-1 firings left unanswered show as ignored in week 2.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { advanceSample, loadSample, removeSample, sampleNowFor, sampleReaderFor, type SampleDeps } from "../../src/app/sample";
import { markIgnored } from "../../src/domain/clause";
import { restoreClause } from "../../src/domain/history";
import { ESCALATION_LABEL, SAMPLE_LABEL } from "../../src/domain/sample";
import { memoryStore } from "./fakes";
import { memorySamples, sampleWorld } from "./sampleWorld";

const DAY_MS = 86_400_000;
let real = new Date("2027-01-04T10:00:00.000Z");
const tick = () => (real = new Date(real.getTime() + 60_000));

const memory = memoryStore();
const { samples, state } = memorySamples();
const world = sampleWorld(() => real);
const notified: string[] = [];
const deps: SampleDeps = {
  store: memory.store,
  samples,
  jira: world.jira,
  readerFor: async () => sampleReaderFor(state(), world.readerWith),
  realNow: () => real,
  pause: async () => undefined,
  notify: async (clauseId) => {
    notified.push(clauseId);
  },
};
const epicKey = (id: "checkout" | "search" | "export" | "mobile") => state()?.epics[id] ?? "";
const clauseOf = async (id: "checkout" | "search" | "export") => restoreClause((await memory.store.loadHistory(`${epicKey(id)}~1`))!);
const firingDays = new Map<string, number>();

async function recordFirings(day: number) {
  for (const id of ["checkout", "search", "export"] as const) {
    for (const f of (await clauseOf(id)).firings) if (!firingDays.has(`${id} ${f.id}`)) firingDays.set(`${id} ${f.id}`, Math.round((Date.parse(f.firedAt) - Date.parse("2027-01-04T10:00:00.000Z")) / DAY_MS));
  }
  return day;
}

beforeAll(async () => {
  await loadSample(deps, { projectKey: "SAM", owner: "judge-1" });
  await recordFirings(0);
  for (const week of [1, 2, 3]) {
    tick();
    await advanceSample(deps, 7);
    await recordFirings(week * 7);
  }
});

describe("loading sample data", () => {
  it("creates four labelled epics and their children in the chosen project, with one blocker and one escalated issue", () => {
    const labelled = [...world.issues.values()].filter((i) => i.labels.includes(SAMPLE_LABEL));
    expect(labelled).toHaveLength(world.issues.size);
    expect([...world.issues.values()].filter((i) => i.labels.includes(ESCALATION_LABEL))).toHaveLength(1);
    expect(world.links).toEqual([{ blocker: expect.any(String), blocked: epicKey("export") }]);
  });

  it("seals the three story clauses for the judge, with the story's teams, and leaves Mobile onboarding for the judge", async () => {
    expect(await Promise.all((["checkout", "search", "export"] as const).map(async (id) => [(await clauseOf(id)).owner, (await clauseOf(id)).team]))).toEqual([
      ["judge-1", "Payments"],
      ["judge-1", "Search"],
      ["judge-1", "Platform"],
    ]);
    expect(await memory.store.clauseIds(epicKey("mobile"))).toEqual([]);
  });

  it("does nothing twice when retried", async () => {
    const before = world.issues.size;
    await loadSample(deps, { projectKey: "SAM", owner: "judge-1" });
    expect(world.issues.size).toBe(before);
    expect(await memory.store.clauseIds(epicKey("checkout"))).toHaveLength(1);
  });
});

describe("advancing the sample clock", () => {
  it("fires all four planted cases by the end of week 2, on the days the story promises", () => {
    expect(firingDays.get("checkout c1#1")).toBe(1);
    expect(firingDays.get("search c1#1")).toBe(1);
    expect(firingDays.get("checkout c2#1")).toBe(8);
    expect(firingDays.get("export c1#1")).toBe(11);
  });

  it("keeps every quiet condition quiet through week 3", () => {
    expect([...firingDays.keys()].sort()).toEqual(["checkout c1#1", "checkout c2#1", "export c1#1", "search c1#1"]);
  });

  it("shows week-1 firings left unanswered as ignored in week 2, on the sample clock", async () => {
    const now = sampleNowFor(state(), real)(epicKey("checkout"));
    expect(Math.round((now.getTime() - real.getTime()) / DAY_MS)).toBe(21);
    const day14 = new Date(now.getTime() - 7 * DAY_MS).toISOString();
    expect(markIgnored(await clauseOf("checkout"), day14).firings.map((f) => [f.id, f.ignoredAt !== undefined])).toEqual([
      ["c1#1", true],
      ["c2#1", false],
    ]);
  });

  it("grows Mobile onboarding from 21 to 29 children in week 1, the video's 38%", () => {
    expect([...world.issues.values()].filter((i) => i.parent === epicKey("mobile"))).toHaveLength(29);
  });

  it("posts notices for each sample clause it checks, and stops when the story is complete", async () => {
    expect(new Set(notified).size).toBe(3);
    await expect(advanceSample(deps, 1)).rejects.toThrow("The sample story is complete");
  });
});

describe("removing sample data", () => {
  it("deletes every issue the loader made, the rows of the sample clauses and the sample state", async () => {
    const clauses = await Promise.all((["checkout", "search", "export"] as const).map((id) => `${epicKey(id)}~1`));
    await removeSample(deps);
    expect(world.issues.size).toBe(0);
    expect(state()).toBeUndefined();
    for (const id of clauses) expect(await memory.store.loadHistory(id)).toBeUndefined();
  });
});
