/** A simulated Jira for the sample loader: issues, Blocks links and due-date history in memory, measured like the reader does. */
import type { SampleJira, SampleJobKind, SampleState, SampleStore } from "../../src/app/sample";
import type { DueDateChange, MeasuredCondition } from "../../src/domain/condition";
import type { JiraReader } from "../../src/jira/reader";

interface Issue {
  readonly key: string;
  readonly projectKey: string;
  readonly summary: string;
  readonly labels: readonly string[];
  readonly parent?: string;
  readonly createdAt: string;
  dueDate: string | null;
  done: boolean;
  readonly dueChanges: DueDateChange[];
}

export function sampleWorld(realNow: () => Date) {
  const issues = new Map<string, Issue>();
  const links: Array<{ blocker: string; blocked: string }> = [];
  const writes: string[] = [];
  let next = 1;

  const children = (epicKey: string) => [...issues.values()].filter((i) => i.parent === epicKey);
  const open = (epicKey: string) => children(epicKey).filter((i) => !i.done);

  /** The few query shapes the loader and the sample clauses use. */
  function count(jql: string): number {
    const parent = /^parent = "([^"]+)"( AND statusCategory != Done)?$/.exec(jql);
    if (parent?.[1] !== undefined) return (parent[2] === undefined ? children(parent[1]) : open(parent[1])).length;
    const label = /^project = "([^"]+)" AND labels = "([^"]+)"$/.exec(jql);
    if (label?.[1] !== undefined && label[2] !== undefined) {
      const [, project, name] = label;
      return [...issues.values()].filter((i) => i.projectKey === project && i.labels.includes(name)).length;
    }
    throw new Error(`The simulated Jira cannot run: ${jql}`);
  }

  const jira: SampleJira = {
    async issueTypes() {
      return { epic: "10000", child: "10001" };
    },
    async createIssues(list) {
      writes.push(`create ${list.length}`);
      const keys = list.map((n) => {
        const key = `SAM-${next++}`;
        issues.set(key, { key, projectKey: n.projectKey, summary: n.summary, labels: n.labels, ...(n.parentKey === undefined ? {} : { parent: n.parentKey }), createdAt: realNow().toISOString(), dueDate: n.dueDate ?? null, done: false, dueChanges: [] });
        return key;
      });
      return { keys, problems: [] };
    },
    async linkBlocks(blocker, blocked) {
      if (!links.some((l) => l.blocker === blocker && l.blocked === blocked)) {
        writes.push(`link ${blocker} blocks ${blocked}`);
        links.push({ blocker, blocked });
      }
    },
    async dueDate(key) {
      return issues.get(key)?.dueDate ?? null;
    },
    async setDueDate(key, date) {
      const issue = issues.get(key);
      if (issue === undefined || issue.dueDate === date) return;
      writes.push(`due ${key} ${date}`);
      issue.dueChanges.push({ at: realNow().toISOString(), from: issue.dueDate, to: date });
      issue.dueDate = date;
    },
    async resolve(key) {
      writes.push(`resolve ${key}`);
      const issue = issues.get(key);
      if (issue !== undefined) issue.done = true;
    },
    async deleteIssue(key) {
      writes.push(`delete ${key}`);
      issues.delete(key);
    },
    async count(jql) {
      return count(jql);
    },
  };

  /** Reads the simulated Jira as the app's reader would; `throughput` stands in for Jira's history, as for sample epics. */
  const readerWith = (options: { throughput?: readonly number[] }): JiraReader => {
    const throughput = [...(options.throughput ?? Array(12).fill(0))];
    const measured = (epicKey: string, condition: Parameters<JiraReader["measure"]>[1]): MeasuredCondition => {
      switch (condition.type) {
        case "scopeGrowth":
          return { ...condition, measurement: { childCount: children(epicKey).length } };
        case "dateChurn":
          return { ...condition, measurement: { dueDateChanges: [...(issues.get(epicKey)?.dueChanges ?? [])] } };
        case "blockerAge": {
          const blocked = new Set([epicKey, ...open(epicKey).map((i) => i.key)]);
          const openBlockers = links.flatMap((l) => {
            const blocker = issues.get(l.blocker);
            return blocked.has(l.blocked) && blocker !== undefined && !blocker.done ? [{ blockerKey: l.blocker, blockedKey: l.blocked, createdAt: blocker.createdAt }] : [];
          });
          return { ...condition, measurement: { openBlockers } };
        }
        case "customCount":
          return { ...condition, measurement: { count: count(condition.jql) } };
        case "forecastSlip":
          return { ...condition, measurement: { remainingCount: open(epicKey).length, weeklyThroughput: throughput } };
      }
    };
    return {
      measure: async (epicKey, condition) => ({ ok: true, condition: measured(epicKey, condition) }),
      count: async (jql) => count(jql),
      epic: async (key) => ({ projectKey: issues.get(key)?.projectKey ?? "", team: "Project team", dueDate: issues.get(key)?.dueDate ?? null }),
      childCount: async (key) => children(key).length,
      throughput: async () => [...throughput],
    };
  };

  return { jira, readerWith, issues, links, writes };
}

export function memorySamples() {
  let state: SampleState | undefined;
  let running: { kind: SampleJobKind; startedAt: string } | null = null;
  let error: string | null = null;
  const samples: SampleStore = {
    loadSample: async () => state,
    saveSample: async (s) => {
      state = s;
    },
    deleteSample: async () => {
      state = undefined;
    },
    claimJob: async (kind, now, staleBefore) => {
      if (running !== null && running.startedAt >= staleBefore) return false;
      running = { kind, startedAt: now };
      error = null;
      return true;
    },
    finishJob: async (failure) => {
      running = null;
      error = failure;
    },
    job: async () => ({ running: running?.kind ?? null, error }),
  };
  return { samples, state: () => state };
}
