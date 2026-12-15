/** The one Jira search behind the overdue epics list: open epics due before a day, longest overdue first, one page. */
import type { EpicSighting } from "../domain/overdue";
import type { JiraCall } from "./requests";

export type OverdueSearch =
  | { readonly ok: true; readonly sightings: readonly EpicSighting[]; readonly more: boolean }
  | { readonly ok: false; readonly problem: string };

interface Fields {
  readonly summary?: string;
  readonly duedate?: string | null;
  readonly updated?: string;
  readonly status?: { readonly name?: string; readonly statusCategory?: { readonly key?: string } };
  readonly project?: { readonly key?: string; readonly name?: string };
  readonly labels?: readonly string[];
}

const FIELDS = ["summary", "duedate", "updated", "status", "project", "labels"];

/** `today` is yyyy-mm-dd; Jira compares due dates to it as written, so the search and the ranking agree on the day. */
export async function searchOverdueEpics(call: JiraCall, today: string): Promise<OverdueSearch> {
  const { status, body } = await call({
    op: "search",
    jql: `issuetype = Epic AND statusCategory != Done AND duedate < "${today}" ORDER BY duedate ASC, key ASC`,
    fields: FIELDS,
  });
  if (status < 200 || status >= 300) return { ok: false, problem: problemFor(status, body) };
  const page = body as { issues?: ReadonlyArray<{ key: string; fields?: Fields }>; nextPageToken?: string };
  const sightings = (page.issues ?? []).flatMap(({ key, fields = {} }) =>
    typeof fields.duedate === "string"
      ? [
          {
            key,
            summary: fields.summary ?? "",
            projectKey: fields.project?.key ?? key.slice(0, key.lastIndexOf("-")),
            projectName: fields.project?.name ?? "",
            dueDate: fields.duedate,
            updated: fields.updated ?? "",
            status: fields.status?.name ?? "",
            statusCategory: fields.status?.statusCategory?.key ?? "",
            labels: fields.labels ?? [],
          },
        ]
      : [],
  );
  return { ok: true, sightings, more: page.nextPageToken !== undefined };
}

/** The epic's due date while it is open; null once it is done, when it has none, or when Jira will not say. */
export async function openDueDate(call: JiraCall, epicKey: string): Promise<string | null> {
  const { status, body } = await call({ op: "issue", key: epicKey, fields: ["duedate", "status"] });
  if (status !== 200) return null;
  const { fields = {} } = body as { fields?: Fields };
  return fields.status?.statusCategory?.key !== "done" && typeof fields.duedate === "string" ? fields.duedate : null;
}

function problemFor(status: number, body: unknown): string {
  if (status === 400) {
    const { errorMessages = [] } = (body ?? {}) as { errorMessages?: string[] };
    return errorMessages.length === 0 ? "Jira rejected the search" : `Jira rejected the search: ${errorMessages.join(" ")}`;
  }
  if (status === 429) return "Jira asked the app to slow down; reload the page in a minute";
  return `Jira answered the search with an error (${status}); reload the page to try again`;
}
