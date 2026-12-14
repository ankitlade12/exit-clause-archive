import { describe, expect, it } from "vitest";
import { noticeComment, noticesDue, sendNotices, type AdfDoc } from "../../src/app/notices";
import type { SealedClause } from "../../src/domain/clause";
import type { Reading } from "../../src/domain/evaluate";
import { memoryStore } from "./fakes";

const reading: Reading = { conditionId: "c1", state: "fired", value: 0.4, progress: 1.33, evidence: { childCountAtSeal: 20, childCountNow: 28 } };
const firing = { id: "c1#1", conditionId: "c1", crossing: 1, firedAt: "2026-12-02T09:00:00.000Z", reading };

const clause: SealedClause = {
  status: "sealed",
  epicKey: "APP-1",
  owner: "owner-1",
  team: "Payments",
  conditions: [{ id: "c1", type: "scopeGrowth", threshold: 0.3 }],
  baseline: { childCount: 20, sealedAt: "2026-12-01T09:00:00.000Z" },
  amendments: [],
  firings: [firing],
  lastStates: { c1: "fired" },
};

const textOf = (doc: AdfDoc) => JSON.stringify(doc);

describe("which notices a clause owes", () => {
  it("owes a fired notice per firing, an answered notice per answer it was given, and an ignored notice per ignored firing", () => {
    const answered = { ...firing, id: "c1#2", crossing: 2, answer: { kind: "continue" as const, reason: "Planned", by: "owner-1", at: "2026-12-03T09:00:00.000Z", late: false } };
    const settled = { ...firing, id: "c1#3", crossing: 3, answer: { kind: "stop" as const, reason: "Done", by: "owner-1", at: "2026-12-04T09:00:00.000Z", late: false, settledBy: "c2#1" } };
    const ignored = { ...firing, id: "c1#4", crossing: 4, ignoredAt: "2026-12-09T09:00:00.000Z" };
    expect(noticesDue({ ...clause, firings: [firing, answered, settled, ignored] }).map((n) => `${n.firingId} ${n.kind}`)).toEqual([
      "c1#1 fired",
      "c1#2 fired",
      "c1#2 answered",
      "c1#3 fired",
      "c1#4 fired",
      "c1#4 ignored",
    ]);
  });
});

describe("the epic comments", () => {
  it("mentions the Owner when a condition fires, with the evidence and the deadline", () => {
    const doc = noticeComment(clause, { firingId: "c1#1", conditionId: "c1", crossing: 1, kind: "fired" });
    expect(doc).toMatchObject({ type: "doc", version: 1 });
    expect(textOf(doc)).toContain('{"type":"mention","attrs":{"id":"owner-1"}}');
    expect(textOf(doc)).toContain("Child items grow more than 30% after sealing");
    expect(textOf(doc)).toContain("Grew 40% since the seal: 20 child items then, 28 now");
    expect(textOf(doc)).toContain("by 2026-12-09");
  });

  it("records the answer, its reason and its look-again level", () => {
    const answered = {
      ...clause,
      firings: [{ ...firing, answer: { kind: "continue" as const, reason: "Planned growth", by: "owner-1", at: "2026-12-03T09:00:00.000Z", late: false, lookAgainAt: { id: "c1", type: "scopeGrowth" as const, threshold: 0.5 } } }],
    };
    const text = textOf(noticeComment(answered, { firingId: "c1#1", conditionId: "c1", crossing: 1, kind: "answered" }));
    expect(text).toContain("Continue");
    expect(text).toContain("Planned growth");
    expect(text).toContain("Child items grow more than 50% after sealing");
  });
});

describe("sending notices", () => {
  const now = new Date("2026-12-02T09:05:00.000Z");

  it("posts each notice once, however many checks run", async () => {
    const { store } = memoryStore();
    const posted: string[] = [];
    const deps = { store, realNow: now, post: async (epicKey: string) => (posted.push(epicKey), `comment-${posted.length}`) };
    await sendNotices(deps, "APP-1~1", clause);
    await sendNotices(deps, "APP-1~1", clause);
    expect(posted).toEqual(["APP-1"]);
  });

  it("retries a notice whose post failed, but only once its claim is ten minutes old", async () => {
    const { store } = memoryStore();
    const failing = { store, realNow: now, post: async (): Promise<string> => Promise.reject(new Error("Jira down")) };
    await sendNotices(failing, "APP-1~1", clause);
    const posted: string[] = [];
    const working = (at: string) => ({ store, realNow: new Date(at), post: async (epicKey: string) => (posted.push(epicKey), "comment-1") });
    await sendNotices(working("2026-12-02T09:14:00.000Z"), "APP-1~1", clause);
    expect(posted).toEqual([]);
    await sendNotices(working("2026-12-02T09:16:00.000Z"), "APP-1~1", clause);
    expect(posted).toEqual(["APP-1"]);
  });
});
