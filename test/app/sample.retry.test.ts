import { expect, it } from "vitest";
import { advanceSample, loadSample, sampleReaderFor, type SampleDeps } from "../../src/app/sample";
import { memoryStore } from "./fakes";
import { memorySamples, sampleWorld } from "./sampleWorld";

it("finishes a story step that failed part-way without repeating what it already did", async () => {
  let real = new Date("2027-01-04T10:00:00.000Z");
  const memory = memoryStore();
  const { samples, state } = memorySamples();
  const world = sampleWorld(() => real);
  const jira = { ...world.jira };
  const deps: SampleDeps = {
    store: memory.store,
    samples,
    jira,
    readerFor: async () => sampleReaderFor(state(), world.readerWith),
    realNow: () => real,
    pause: async () => undefined,
    notify: async () => undefined,
  };
  await loadSample(deps, { projectKey: "SAM", owner: "judge-1" });
  real = new Date(real.getTime() + 60_000);
  await advanceSample(deps, 7);

  // Week 2 moves the due date twice; the second move fails, and the job is run again.
  real = new Date(real.getTime() + 60_000);
  const moves = () => world.writes.filter((w) => w.startsWith("due ")).length;
  const before = moves();
  let calls = 0;
  jira.setDueDate = async (key, date) => {
    if (++calls === 2) throw new Error("Jira timed out");
    await world.jira.setDueDate(key, date);
  };
  await expect(advanceSample(deps, 7)).rejects.toThrow("Jira timed out");
  expect(state()?.offsetDays).toBe(7);
  await advanceSample(deps, 7);

  expect(moves() - before).toBe(2);
  expect(state()?.offsetDays).toBe(14);
  const checkout = state()?.epics.checkout ?? "";
  expect(world.issues.get(checkout)?.dueChanges).toHaveLength(3);
});

it("keeps the issues a partly failed bulk create made, so loading again creates only the rest", async () => {
  const real = new Date("2027-01-04T10:00:00.000Z");
  const memory = memoryStore();
  const { samples, state } = memorySamples();
  const world = sampleWorld(() => real);
  let refuseOnce = true;
  const jira = {
    ...world.jira,
    createIssues: async (issues: Parameters<typeof world.jira.createIssues>[0]) => {
      if (refuseOnce && issues.length > 1) {
        refuseOnce = false;
        const made = await world.jira.createIssues(issues.slice(0, 5));
        return { keys: made.keys, problems: ["Summary is too long."] };
      }
      return world.jira.createIssues(issues);
    },
  };
  const deps: SampleDeps = {
    store: memory.store,
    samples,
    jira,
    readerFor: async () => sampleReaderFor(state(), world.readerWith),
    realNow: () => real,
    pause: async () => undefined,
    notify: async () => undefined,
  };
  await expect(loadSample(deps, { projectKey: "SAM", owner: "judge-1" })).rejects.toThrow("Jira created 5 of 20 sample issues: Summary is too long.");
  await loadSample(deps, { projectKey: "SAM", owner: "judge-1" });
  expect([...world.issues.values()].filter((i) => i.parent === state()?.epics.checkout)).toHaveLength(20);
});
