/** Test doubles for the services: an in-memory store and a Jira reader answering from a map. */
import type { Notice } from "../../src/app/notices";
import type { ClauseStore } from "../../src/app/store";
import type { Condition, MeasuredCondition } from "../../src/domain/condition";
import type { CheckResult, ClauseEvent, StoredFiring } from "../../src/domain/history";
import type { JiraReader } from "../../src/jira/reader";

/** An in-memory ClauseStore with the SQL store's keys: (clause, seq) for events, (clause, condition, crossing) for firings. */
export function memoryStore(drafts: Record<string, readonly Condition[]> = {}) {
  const events = new Map<string, ClauseEvent[]>();
  const firings = new Map<string, StoredFiring[]>();
  const checks = new Map<string, CheckResult[]>();
  const notices = new Map<string, { claimedAt: string; postedAt?: string; commentId?: string }>();
  const noticeKey = (clauseId: string, n: Notice) => `${clauseId}|${n.conditionId}|${n.crossing}|${n.kind}`;

  const store: ClauseStore = {
    async loadDraft(epicKey) {
      return drafts[epicKey] ?? [];
    },
    async saveDraft(epicKey, conditions) {
      drafts[epicKey] = conditions;
    },
    async purgeEpic(epicKey) {
      for (const id of [...events.keys()].filter((k) => k.startsWith(`${epicKey}~`))) {
        events.delete(id);
        firings.delete(id);
        checks.delete(id);
        for (const key of [...notices.keys()].filter((k) => k.startsWith(`${id}|`))) notices.delete(key);
      }
      delete drafts[epicKey];
    },
    async clauseIds(epicKey) {
      return [...events.keys()].filter((id) => id.startsWith(`${epicKey}~`)).sort((a, b) => Number(a.split("~")[1]) - Number(b.split("~")[1]));
    },
    async loadHistory(clauseId) {
      const stored = events.get(clauseId);
      if (stored === undefined) return undefined;
      return { clauseId, events: [...stored], firings: [...(firings.get(clauseId) ?? [])], checks: [...(checks.get(clauseId) ?? [])] };
    },
    async appendEvent(clauseId, event) {
      const stored = events.get(clauseId) ?? [];
      if (stored.some((e) => e.seq === event.seq)) return false;
      events.set(clauseId, [...stored, event]);
      return true;
    },
    async addFiring(clauseId, firing) {
      const stored = firings.get(clauseId) ?? [];
      if (stored.some((f) => f.conditionId === firing.conditionId && f.crossing === firing.crossing)) return false;
      firings.set(clauseId, [...stored, firing]);
      return true;
    },
    async saveCheck(clauseId, check) {
      checks.set(clauseId, [...(checks.get(clauseId) ?? []).filter((c) => c.checkDay !== check.checkDay), check]);
    },
    async allClauseIds() {
      return [...events.keys()];
    },
    async openClauseIds() {
      return [...events.entries()].filter(([, e]) => !e.some((x) => x.kind === "stop")).map(([id]) => id);
    },
    async claimNotice(clauseId, notice, now, staleBefore) {
      const held = notices.get(noticeKey(clauseId, notice));
      if (held !== undefined && (held.postedAt !== undefined || held.claimedAt >= staleBefore)) return false;
      notices.set(noticeKey(clauseId, notice), { claimedAt: now });
      return true;
    },
    async markNoticePosted(clauseId, notice, commentId, now) {
      const held = notices.get(noticeKey(clauseId, notice));
      if (held !== undefined) notices.set(noticeKey(clauseId, notice), { ...held, postedAt: now, commentId });
    },
  };
  return { store, drafts, events, firings, checks, notices };
}

/** Each condition answers with the measurement in `values`, or is unmeasured when its value is a reason string. */
export function fakeReader(values: Map<string, object | string>): JiraReader {
  return {
    async measure(_epicKey, condition) {
      const value = values.get(condition.id);
      if (value === undefined || typeof value === "string") return { ok: false, conditionId: condition.id, reason: value ?? "not set" };
      return { ok: true, condition: { ...condition, measurement: value } as MeasuredCondition };
    },
    count: async () => 0,
    epic: async () => ({ projectKey: "APP", team: "Payments", dueDate: "2027-01-10" }),
    childCount: async () => 20,
    throughput: async () => Array(12).fill(2),
  };
}

