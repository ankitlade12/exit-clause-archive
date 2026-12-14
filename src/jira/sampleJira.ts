/** The sample loader's Jira writes over REST (spec addendum item 5): `write:jira-work` only, never project creation. */
import { SampleError, type NewIssue, type SampleJira } from "../app/sample";
import { jiraReader } from "./reader";
import type { JiraCall, JiraRequest } from "./requests";

interface IssueType {
  readonly id: string;
  readonly name?: string;
  readonly subtask?: boolean;
  readonly hierarchyLevel?: number;
}
interface Link {
  readonly id?: string;
  readonly type?: { readonly name?: string };
  readonly inwardIssue?: { readonly key?: string };
  readonly outwardIssue?: { readonly key?: string };
}
interface BulkResult {
  readonly issues?: ReadonlyArray<{ readonly key: string }>;
  readonly errors?: ReadonlyArray<{ readonly elementErrors?: { readonly errorMessages?: readonly string[]; readonly errors?: Readonly<Record<string, string>> } }>;
}

export function sampleJira(call: JiraCall): SampleJira {
  async function send(request: JiraRequest, what: string): Promise<unknown> {
    const { status, body } = await call(request);
    if (status >= 200 && status < 300) return body;
    const said = jiraSays(body);
    throw new SampleError(`Jira refused to ${what} (${status})${said === "" ? "" : `: ${said}`}`);
  }

  async function linksOf(key: string): Promise<readonly Link[]> {
    const issue = (await send({ op: "issue", key, fields: ["issuelinks"] }, `read ${key}`)) as { fields?: { issuelinks?: Link[] } };
    return issue.fields?.issuelinks ?? [];
  }

  // On the blocked issue, a Blocks link from the blocker shows the blocker as its inward issue (see the reader).
  const readsBlockedBy = (links: readonly Link[], blocker: string) => links.some((l) => l.type?.name === "Blocks" && l.inwardIssue?.key === blocker);

  return {
    async issueTypes(projectKey) {
      const project = (await send({ op: "project", key: projectKey }, `read project ${projectKey}`)) as { issueTypes?: IssueType[] };
      const types = project.issueTypes ?? [];
      const epic = types.find((t) => t.hierarchyLevel === 1);
      const standard = types.filter((t) => t.subtask !== true && (t.hierarchyLevel ?? 0) === 0);
      const child = standard.find((t) => t.name === "Story") ?? standard.find((t) => t.name === "Task") ?? standard[0];
      if (epic === undefined || child === undefined) throw new SampleError(`${projectKey} has no epic issue type; pick a Jira software project`);
      return { epic: epic.id, child: child.id };
    },

    async createIssues(issues) {
      const result = (await send({ op: "createIssues", issueUpdates: issues.map(updateOf) }, "create the sample issues")) as BulkResult;
      const problems = (result.errors ?? []).flatMap((e) => [...(e.elementErrors?.errorMessages ?? []), ...Object.values(e.elementErrors?.errors ?? {})]);
      return { keys: (result.issues ?? []).map((i) => i.key), problems };
    },

    async linkBlocks(blocker, blocked) {
      if (readsBlockedBy(await linksOf(blocked), blocker)) return;
      await send({ op: "createLink", blocker, blocked }, `link ${blocker} to ${blocked}`);
      const links = await linksOf(blocked);
      if (readsBlockedBy(links, blocker)) return;
      // The words for a link's two ends are easily swapped; if the new link reads the wrong way round, replace it once.
      const reversed = links.find((l) => l.type?.name === "Blocks" && l.outwardIssue?.key === blocker);
      if (reversed?.id !== undefined) await send({ op: "deleteLink", id: reversed.id }, "replace the reversed sample link");
      await send({ op: "createLink", blocker: blocked, blocked: blocker }, `link ${blocker} to ${blocked}`);
      if (!readsBlockedBy(await linksOf(blocked), blocker)) throw new SampleError(`Could not make ${blocker} block ${blocked}`);
    },

    async dueDate(key) {
      const issue = (await send({ op: "issue", key, fields: ["duedate"] }, `read ${key}`)) as { fields?: { duedate?: string | null } };
      return issue.fields?.duedate ?? null;
    },

    async setDueDate(key, date) {
      await send({ op: "editIssue", key, fields: { duedate: date } }, `move the due date of ${key}`);
    },

    async resolve(key) {
      const { transitions = [] } = (await send({ op: "transitions", key }, `read the workflow of ${key}`)) as {
        transitions?: ReadonlyArray<{ id: string; to?: { statusCategory?: { key?: string } } }>;
      };
      const done = transitions.find((t) => t.to?.statusCategory?.key === "done");
      if (done === undefined) throw new SampleError(`The workflow offers ${key} no transition to a done status`);
      await send({ op: "transition", key, id: done.id }, `resolve ${key}`);
    },

    async deleteIssue(key) {
      const { status } = await call({ op: "deleteIssue", key });
      if ((status >= 200 && status < 300) || status === 404) return;
      const why = status === 401 || status === 403 ? ": the app needs permission to delete issues in this project" : "";
      throw new SampleError(`Jira refused to delete ${key} (${status})${why}`);
    },

    async count(jql) {
      // A fresh reader each time: the reader remembers answers, and a wait for the search index needs new ones.
      return jiraReader(call).count(jql);
    },
  };
}

function updateOf(issue: NewIssue): unknown {
  return {
    fields: {
      project: { key: issue.projectKey },
      issuetype: { id: issue.typeId },
      summary: issue.summary,
      labels: issue.labels,
      ...(issue.parentKey === undefined ? {} : { parent: { key: issue.parentKey } }),
      ...(issue.dueDate === undefined ? {} : { duedate: issue.dueDate }),
    },
  };
}

function jiraSays(body: unknown): string {
  const { errorMessages = [], errors = {} } = (body ?? {}) as { errorMessages?: string[]; errors?: Record<string, string> };
  return [...errorMessages, ...Object.values(errors)].join(" ");
}
