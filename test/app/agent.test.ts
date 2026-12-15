import { describe, expect, it } from "vitest";
import { clauseForAgent, epicForProposal, firingEvidence, overdueForAgent, proposeConditions } from "../../src/app/agent";
import type { JiraRequest, JiraResponse } from "../../src/jira/requests";
import type { Condition } from "../../src/domain/condition";
import { fakeReader, memoryStore } from "./fakes";

const now = new Date("2026-12-14T15:00:00.000Z");
const reader = fakeReader(new Map([["c1", { count: 2 }]]));

describe("the agent proposing conditions", () => {
  it("saves the proposal as the epic's draft, with ids the server assigns, and says how to seal", async () => {
    const { store, drafts } = memoryStore();
    const result = await proposeConditions({ store, reader }, { epicKey: "APP-1", accountId: "owner-1", now }, JSON.stringify([
      { id: "x9", type: "scopeGrowth", percent: 30 },
      { type: "forecastSlip", targetDate: "2027-03-31" },
    ]));
    expect(result).toEqual({
      ok: true,
      draft: ["Child items grow more than 30% after sealing", "The 85% forecast finish date passes 2027-03-31 on two daily checks in a row"],
      next: "The draft is saved on APP-1. Ask the Owner to review it in that epic's Exit Clause panel and seal it there; only a person can seal.",
    });
    expect(drafts["APP-1"]?.map((c: Condition) => c.id)).toEqual(["c1", "c2"]);
  });

  it("refuses an empty proposal, which would only clear the draft", async () => {
    const { store } = memoryStore({ "APP-1": [{ id: "c1", type: "dateChurn", threshold: 2 }] });
    expect(await proposeConditions({ store, reader }, { epicKey: "APP-1", accountId: "owner-1", now }, "[]")).toEqual({
      ok: false,
      problems: ["Propose one to three conditions"],
    });
    expect(await store.loadDraft("APP-1")).toHaveLength(1);
  });

  it("returns the reasons a proposal cannot be measured, so the agent can fix it", async () => {
    const { store, drafts } = memoryStore();
    const result = await proposeConditions({ store, reader }, { epicKey: "APP-1", accountId: "owner-1", now }, JSON.stringify([{ type: "scopeGrowth", percent: -5 }, { type: "velocity" }]));
    expect(result).toMatchObject({ ok: false });
    expect(result.ok ? [] : result.problems.join(" ")).toContain("Condition 2");
    expect(drafts["APP-1"]).toBeUndefined();
  });

  it("refuses text that is not a JSON array, a missing epic, and an epic whose clause is already sealed", async () => {
    const { store } = memoryStore();
    const context = { epicKey: "APP-1", accountId: "owner-1", now };
    expect(await proposeConditions({ store, reader }, context, "grow 30%")).toEqual({
      ok: false,
      problems: ['conditions must be a JSON array such as [{"type":"scopeGrowth","percent":30}]'],
    });
    expect(await proposeConditions({ store, reader }, { ...context, epicKey: undefined }, "[]")).toEqual({
      ok: false,
      problems: ["No epic in context: open Rovo from the epic's Exit Clause panel so the draft lands on the right epic"],
    });
    await store.appendEvent("APP-1~1", { kind: "seal", seq: 1, at: now.toISOString(), by: "owner-1", epicKey: "APP-1", projectKey: "APP", team: "T", conditions: [], baseline: { childCount: 1, sealedAt: now.toISOString() } });
    expect(await proposeConditions({ store, reader }, context, JSON.stringify([{ type: "dateChurn", count: 3 }]))).toEqual({
      ok: false,
      problems: ["This epic's exit clause is already sealed; the Owner amends it in the panel, with a reason"],
    });
  });

  it("checks a custom query runs, and passes on Jira's reason when it does not", async () => {
    const { store } = memoryStore();
    const failing = fakeReader(new Map([["c1", "Jira rejected the request: Field 'lables' does not exist."]]));
    const result = await proposeConditions({ store, reader: failing }, { epicKey: "APP-1", accountId: "owner-1", now }, JSON.stringify([{ type: "customCount", jql: "lables = x", count: 3 }]));
    expect(result).toEqual({ ok: false, problems: ["Condition 1's query does not run: Jira rejected the request: Field 'lables' does not exist."] });
  });
});

describe("what the agent can read", () => {
  async function sealedWithFiring() {
    const memory = memoryStore();
    await memory.store.appendEvent("APP-1~1", {
      kind: "seal",
      seq: 1,
      at: "2026-12-01T09:00:00.000Z",
      by: "owner-1",
      epicKey: "APP-1",
      projectKey: "APP",
      team: "Payments",
      conditions: [{ id: "c1", type: "scopeGrowth", threshold: 0.3 }],
      baseline: { childCount: 20, sealedAt: "2026-12-01T09:00:00.000Z" },
    });
    await memory.store.addFiring("APP-1~1", {
      conditionId: "c1",
      crossing: 1,
      firedAt: "2026-12-02T09:00:00.000Z",
      reading: { conditionId: "c1", state: "fired", value: 0.4, progress: 1.33, evidence: { childCountAtSeal: 20, childCountNow: 28, growth: 0.4, threshold: 0.3 } },
    });
    return memory;
  }

  it("gives the clause in words: status, conditions with their latest readings, and open firings with deadlines", async () => {
    const { store } = await sealedWithFiring();
    expect(await clauseForAgent(store, "APP-1", new Date("2026-12-03T09:00:00.000Z"))).toMatchObject({
      status: "sealed",
      team: "Payments",
      conditions: [{ description: "Child items grow more than 30% after sealing" }],
      openFirings: [{ id: "c1#1", description: "Child items grow more than 30% after sealing", firedOn: "2026-12-02", answerBy: "2026-12-09" }],
    });
    expect(await clauseForAgent(memoryStore().store, "APP-9", new Date())).toEqual({ status: "none", draft: [] });
  });

  it("gives a firing's evidence and nothing else: the numbers behind it, the baseline, and the decision still open", async () => {
    const { store } = await sealedWithFiring();
    expect(await firingEvidence(store, "APP-1", "c1#1", new Date("2026-12-03T09:00:00.000Z"))).toEqual([
      {
        id: "c1#1",
        condition: "Child items grow more than 30% after sealing",
        reading: "Grew 40% since the seal: 20 child items then, 28 now",
        evidence: { childCountAtSeal: 20, childCountNow: 28, growth: 0.4, threshold: 0.3 },
        firedOn: "2026-12-02",
        answerBy: "2026-12-09",
        ignored: false,
        sealedOn: "2026-12-01",
        decision: "The Owner answers continue, change or stop, with a reason. The agent drafts; it never decides.",
      },
    ]);
  });
});

function jira(answer: JiraResponse) {
  const asked: JiraRequest[] = [];
  return { asked, call: async (request: JiraRequest) => (asked.push(request), answer) };
}
const ofType = (name: string) => jira({ status: 200, body: { fields: { issuetype: { name } } } });

describe("the epic a proposal lands on", () => {
  it("is the epic the user names, once Jira shows them it is an epic", async () => {
    const { asked, call } = ofType("Epic");
    expect(await epicForProposal(call, "PLAT-7", " mobl-1 ")).toEqual({ ok: true, epicKey: "MOBL-1" });
    expect(asked).toEqual([{ op: "issue", key: "MOBL-1", fields: ["issuetype"] }]);
  });

  it("is otherwise the epic the chat was opened on", async () => {
    expect(await epicForProposal(ofType("Epic").call, "PLAT-7", undefined)).toEqual({ ok: true, epicKey: "PLAT-7" });
  });

  it("is refused when it is not an epic, the user cannot see it, it is not a key, or there is none", async () => {
    expect(await epicForProposal(ofType("Story").call, "MOBL-5", undefined)).toEqual({ ok: false, problem: "MOBL-5 is a Story, not an epic; exit clauses go on epics" });
    expect(await epicForProposal(jira({ status: 404, body: {} }).call, undefined, "MOBL-99")).toEqual({ ok: false, problem: "MOBL-99 does not exist, or you cannot see it" });
    const notAKey = jira({ status: 200, body: {} });
    expect(await epicForProposal(notAKey.call, undefined, "MOBL 1")).toEqual({ ok: false, problem: "MOBL 1 is not an issue key such as MOBL-1" });
    expect(notAKey.asked).toEqual([]);
    expect(await epicForProposal(ofType("Epic").call, undefined, undefined)).toEqual({
      ok: false,
      problem: "Name the epic, such as MOBL-1, or open Rovo from the epic's Exit Clause panel",
    });
  });
});

describe("the agent finding overdue epics", () => {
  it("lists the fifteen longest overdue and says how many there are", async () => {
    const issues = Array.from({ length: 20 }, (_, i) => ({
      key: `MOBL-${i + 1}`,
      fields: { summary: "Epic", duedate: "2025-01-01", updated: "2025-01-01T00:00:00.000+0000", status: { name: "To Do", statusCategory: { key: "new" } }, project: { key: "MOBL", name: "Mobile Dev" }, labels: [] },
    }));
    const result = await overdueForAgent(memoryStore().store, jira({ status: 200, body: { issues } }).call, now);
    expect(result).toMatchObject({ count: 20, atLeast: false });
    expect("epics" in result ? result.epics.map((e) => e.key) : []).toEqual(Array.from({ length: 15 }, (_, i) => `MOBL-${i + 1}`));
  });
});
