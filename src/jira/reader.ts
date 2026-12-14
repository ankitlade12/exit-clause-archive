/**
 * The Jira reader: measures an epic for each condition type through Jira Cloud REST v3.
 * It speaks to Jira through `JiraCall`, one typed request at a time, so the Forge adapter owns the routes and the
 * tests answer from recorded bodies. Anything Jira cannot answer becomes an unmeasured reason, never a guess.
 */
import type { Condition, DueDateChange, MeasuredCondition, OpenBlocker } from "../domain/condition";
import { weeklyThroughput, WEEKS } from "../domain/throughput";

export type JiraRequest =
  | { readonly op: "search"; readonly jql: string; readonly fields: readonly string[]; readonly nextPageToken?: string }
  | { readonly op: "issue"; readonly key: string; readonly fields: readonly string[] }
  | { readonly op: "changelog"; readonly key: string; readonly startAt: number }
  | { readonly op: "fields" }
  | { readonly op: "comment"; readonly key: string; readonly body: unknown };

export interface JiraResponse {
  readonly status: number;
  readonly body: unknown;
}

export type JiraCall = (request: JiraRequest) => Promise<JiraResponse>;

export type Measured =
  | { readonly ok: true; readonly condition: MeasuredCondition }
  | { readonly ok: false; readonly conditionId: string; readonly reason: string };

export interface EpicFacts {
  readonly projectKey: string;
  /** The epic's Team field value, else its project's name. */
  readonly team: string;
  readonly dueDate: string | null;
}

export interface JiraReader {
  /** `now` is the clause's own clock; it sets the throughput window. */
  measure(epicKey: string, condition: Condition, now: Date): Promise<Measured>;
  /** An exact count of the query's results. */
  count(jql: string): Promise<number>;
  epic(epicKey: string): Promise<EpicFacts>;
  childCount(epicKey: string): Promise<number>;
  throughput(epicKey: string, now: Date): Promise<number[]>;
}

/** Why a measurement could not be taken, in words for the person reading the panel. */
export class Unmeasurable extends Error {
  override readonly name = "Unmeasurable";
}

/** Exact counts only: a count is paged to the end, and refused past this many. */
const MAX_COUNT = 1_000;
const DAY_MS = 86_400_000;
/** Jira's Team field (Atlassian teams) and the older Advanced Roadmaps team field. */
const TEAM_FIELD_TYPES = ["com.atlassian.jira.plugin.system.customfieldtypes:atlassian-team", "com.atlassian.teams:rm-teams-custom-field-team"];

interface Issue {
  readonly key: string;
  readonly fields?: Readonly<Record<string, unknown>>;
}
interface SearchPage {
  readonly issues?: readonly Issue[];
  readonly nextPageToken?: string;
}
interface ChangelogPage {
  readonly startAt?: number;
  readonly total?: number;
  readonly isLast?: boolean;
  readonly values?: ReadonlyArray<{ readonly created: string; readonly items?: ReadonlyArray<ChangeItem> }>;
}
interface ChangeItem {
  readonly field?: string;
  readonly fieldId?: string;
  readonly from?: string | null;
  readonly to?: string | null;
}
interface IssueLink {
  readonly type?: { readonly name?: string };
  readonly inwardIssue?: { readonly key?: string };
}
interface Field {
  readonly id: string;
  readonly schema?: { readonly custom?: string };
}

/**
 * A reader for one check or one seal. It asks Jira once for any request it repeats.
 * `throughput`, when given, replaces Jira's throughput history (sample epics, ADR 0004).
 */
export function jiraReader(call: JiraCall, options: { throughput?: readonly number[] } = {}): JiraReader {
  const asked = new Map<string, Promise<unknown>>();

  function get<T>(request: JiraRequest): Promise<T> {
    const key = JSON.stringify(request);
    let answer = asked.get(key);
    if (answer === undefined) {
      answer = call(request).then(({ status, body }) => {
        if (status >= 200 && status < 300) return body;
        throw new Unmeasurable(reasonFor(status, body));
      });
      asked.set(key, answer);
    }
    return answer as Promise<T>;
  }

  async function search(jql: string, fields: readonly string[] = []): Promise<Issue[]> {
    const issues: Issue[] = [];
    let nextPageToken: string | undefined;
    do {
      const page = await get<SearchPage>({ op: "search", jql, fields, ...(nextPageToken === undefined ? {} : { nextPageToken }) });
      issues.push(...(page.issues ?? []));
      if (issues.length > MAX_COUNT) throw new Unmeasurable("More than 1,000 issues match; too many to count exactly");
      nextPageToken = page.nextPageToken;
    } while (nextPageToken !== undefined);
    return issues;
  }

  const children = (epicKey: string) => search(`parent = ${quote(epicKey)}`, ["issuetype"]);
  const openChildren = (epicKey: string) => search(`parent = ${quote(epicKey)} AND statusCategory != Done`, ["issuelinks"]);

  async function dueDateChanges(epicKey: string): Promise<DueDateChange[]> {
    const changes: DueDateChange[] = [];
    for (let startAt = 0; ; ) {
      const page = await get<ChangelogPage>({ op: "changelog", key: epicKey, startAt });
      const entries = page.values ?? [];
      for (const entry of entries) {
        for (const item of entry.items ?? []) {
          if (item.fieldId === "duedate" || item.field?.toLowerCase() === "duedate") {
            changes.push({ at: jiraTime(entry.created), from: item.from ?? null, to: item.to ?? null });
          }
        }
      }
      startAt += entries.length;
      if (entries.length === 0 || (page.isLast ?? startAt >= (page.total ?? 0))) return changes;
    }
  }

  async function openBlockers(epicKey: string): Promise<OpenBlocker[]> {
    const epic = await get<Issue>({ op: "issue", key: epicKey, fields: ["issuelinks"] });
    const blocked = [epic, ...(await openChildren(epicKey))];
    // On issue X, a Blocks link whose inwardIssue is Y reads "X is blocked by Y".
    const pairs = blocked.flatMap((issue) =>
      ((issue.fields?.["issuelinks"] ?? []) as IssueLink[]).flatMap((link) =>
        link.type?.name === "Blocks" && link.inwardIssue?.key !== undefined ? [{ blockerKey: link.inwardIssue.key, blockedKey: issue.key }] : [],
      ),
    );
    const created = new Map<string, string>();
    const keys = [...new Set(pairs.map((p) => p.blockerKey))];
    for (let i = 0; i < keys.length; i += 50) {
      const chunk = keys.slice(i, i + 50).map(quote).join(", ");
      for (const issue of await search(`key in (${chunk}) AND statusCategory != Done`, ["created"])) {
        created.set(issue.key, jiraTime(String(issue.fields?.["created"])));
      }
    }
    return pairs.flatMap((p) => {
      const createdAt = created.get(p.blockerKey);
      return createdAt === undefined ? [] : [{ ...p, createdAt }];
    });
  }

  async function throughput(epicKey: string, now: Date): Promise<number[]> {
    if (options.throughput !== undefined) return [...options.throughput];
    const types = [...new Set((await children(epicKey)).map((i) => (i.fields?.["issuetype"] as { name?: string } | undefined)?.name))];
    const named = types.filter((t): t is string => t !== undefined);
    if (named.length === 0) return Array.from({ length: WEEKS }, () => 0);
    const epic = await get<Issue>({ op: "issue", key: epicKey, fields: ["project"] });
    const projectKey = (epic.fields?.["project"] as { key?: string } | undefined)?.key ?? "";
    // One day early, so a site time zone west of UTC cannot clip the first week; the weekly count trims it exactly.
    const since = new Date(windowStart(now) - DAY_MS).toISOString().slice(0, 10);
    const resolved = await search(
      `project = ${quote(projectKey)} AND issuetype in (${named.map(quote).join(", ")}) AND resolved >= "${since}"`,
      ["resolutiondate"],
    );
    return weeklyThroughput(resolved.map((i) => jiraTime(String(i.fields?.["resolutiondate"]))), now);
  }

  async function measured(epicKey: string, condition: Condition, now: Date): Promise<MeasuredCondition> {
    switch (condition.type) {
      case "scopeGrowth":
        return { ...condition, measurement: { childCount: (await children(epicKey)).length } };
      case "dateChurn":
        return { ...condition, measurement: { dueDateChanges: await dueDateChanges(epicKey) } };
      case "blockerAge":
        return { ...condition, measurement: { openBlockers: await openBlockers(epicKey) } };
      case "customCount":
        return { ...condition, measurement: { count: (await search(condition.jql)).length } };
      case "forecastSlip":
        return {
          ...condition,
          measurement: { remainingCount: (await openChildren(epicKey)).length, weeklyThroughput: await throughput(epicKey, now) },
        };
    }
  }

  return {
    async measure(epicKey, condition, now) {
      try {
        return { ok: true, condition: await measured(epicKey, condition, now) };
      } catch (error) {
        if (!(error instanceof Unmeasurable)) console.error(`Measuring ${condition.id} on ${epicKey} failed`, error);
        const reason = error instanceof Unmeasurable ? error.message : "The app could not reach Jira; the next check will retry";
        return { ok: false, conditionId: condition.id, reason };
      }
    },

    async epic(epicKey) {
      const teamField = (await get<Field[]>({ op: "fields" })).find((f) => TEAM_FIELD_TYPES.includes(f.schema?.custom ?? ""));
      const fields = ["duedate", "project", ...(teamField === undefined ? [] : [teamField.id])];
      const epic = await get<Issue>({ op: "issue", key: epicKey, fields });
      const project = (epic.fields?.["project"] ?? {}) as { key?: string; name?: string };
      const team = teamField === undefined ? undefined : (epic.fields?.[teamField.id] as { name?: string; title?: string } | null | undefined);
      return {
        projectKey: project.key ?? "",
        team: team?.name ?? team?.title ?? project.name ?? "",
        dueDate: (epic.fields?.["duedate"] as string | null | undefined) ?? null,
      };
    },

    async childCount(epicKey) {
      return (await children(epicKey)).length;
    },

    async count(jql) {
      return (await search(jql)).length;
    },

    throughput,
  };
}

/** Midnight UTC on the Monday twelve complete weeks before the week containing `now`. */
function windowStart(now: Date): number {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return midnight - ((new Date(midnight).getUTCDay() + 6) % 7) * DAY_MS - WEEKS * 7 * DAY_MS;
}

function quote(value: string): string {
  return `"${value.replace(/["\\]/g, "\\$&")}"`;
}

/** Jira writes offsets as +0000; read them as ISO timestamps in UTC. */
function jiraTime(value: string): string {
  const at = Date.parse(value.replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
  if (Number.isNaN(at)) throw new Unmeasurable(`Jira returned a time the app cannot read: ${value}`);
  return new Date(at).toISOString();
}

function reasonFor(status: number, body: unknown): string {
  if (status === 400) {
    const { errorMessages = [], errors = {} } = (body ?? {}) as { errorMessages?: string[]; errors?: Record<string, string> };
    const said = [...errorMessages, ...Object.values(errors)].join(" ");
    return said === "" ? "Jira rejected the request" : `Jira rejected the request: ${said}`;
  }
  if (status === 401 || status === 403) return "The app is not allowed to read this yet; check that it can browse the project";
  if (status === 404) return "Jira could not find the issue; it may have been deleted or moved";
  if (status === 429) return "Jira asked the app to slow down; the next check will retry";
  return `Jira answered with an error (${status}); the next check will retry`;
}
