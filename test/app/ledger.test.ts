import { expect, it } from "vitest";
import { loadLedger } from "../../src/app/ledger";
import type { ClauseEvent } from "../../src/domain/history";
import { memoryStore } from "./fakes";

const seal = (epicKey: string, team: string): ClauseEvent => ({
  kind: "seal",
  seq: 1,
  at: "2026-12-01T09:00:00.000Z",
  by: "owner-1",
  epicKey,
  projectKey: epicKey.split("-")[0] ?? "",
  team,
  conditions: [{ id: "c1", type: "scopeGrowth", threshold: 0.3 }],
  baseline: { childCount: 20, sealedAt: "2026-12-01T09:00:00.000Z" },
});

it("counts every stored clause by team and by project, each on its own clock, naming no one", async () => {
  const { store } = memoryStore();
  await store.appendEvent("APP-1~1", seal("APP-1", "Payments"));
  await store.appendEvent("SRCH-4~1", seal("SRCH-4", "Payments"));
  await store.addFiring("APP-1~1", { conditionId: "c1", crossing: 1, firedAt: "2026-12-02T09:00:00.000Z", reading: { conditionId: "c1", state: "fired", value: 0.4, progress: 1.3, evidence: {} } });
  const nowFor = (epicKey: string) => new Date(epicKey === "APP-1" ? "2026-12-10T09:00:00.000Z" : "2026-12-03T09:00:00.000Z");

  const view = await loadLedger(store, nowFor);
  expect(view.clauses).toBe(2);
  expect(view.byTeam).toMatchObject([{ group: "Payments", fired: 1, ignored: 1, awaiting: 0, followThrough: 0 }]);
  expect(view.overall).toMatchObject({ group: "All teams", fired: 1, ignored: 1, awaiting: 0, followThrough: 0 });
  expect(view.byProject.map((r) => [r.group, r.fired])).toEqual([
    ["APP", 1],
    ["SRCH", 0],
  ]);
  expect(JSON.stringify(view)).not.toContain("owner-1");
});
