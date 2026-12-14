/** Test doubles for the services: an in-memory store and a Jira reader answering from a map. */
import type { ClauseStore } from "../../src/app/store";
import type { Condition, MeasuredCondition } from "../../src/domain/condition";
import type { CheckResult, ClauseEvent, StoredFiring } from "../../src/domain/history";
import type { JiraReader } from "../../src/jira/reader";

/** An in-memory ClauseStore with the SQL store's keys: (clause, seq) for events, (clause, condition, crossing) for firings. */
export function memoryStore(drafts: Record<string, readonly Condition[]> = {}) {
  const events = new Map<string, ClauseEvent[]>();
  const firings = new Map<string, StoredFiring[]>();
  const checks = new Map<string, CheckResult[]>();

  const store: ClauseStore = {
    async loadDraft(epicKey) {
      return drafts[epicKey] ?? [];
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
    async openClauseIds() {
      return [...events.entries()].filter(([, e]) => !e.some((x) => x.kind === "stop")).map(([id]) => id);
    },
  };
  return { store, drafts, events, firings, checks };
}

/** Each condition answers with the measurement in `values`, or is unmeasured when its value is a reason string. */
export function fakeReader(values: Map<string, object | string>): JiraReader {
  return {
    async measure(_epicKey, condition, at) {
      const value = values.get(condition.id);
      if (value === undefined || typeof value === "string") return { ok: false, conditionId: condition.id, reason: value ?? "not set" };
      const measurement = condition.type === "forecastSlip" ? { ...value, priorDayWasLate: at.priorDayWasLate } : value;
      return { ok: true, condition: { ...condition, measurement } as MeasuredCondition };
    },
    epic: async () => ({ projectKey: "APP", team: "Payments", dueDate: "2027-01-10" }),
    childCount: async () => 20,
    throughput: async () => Array(12).fill(2),
  };
}

