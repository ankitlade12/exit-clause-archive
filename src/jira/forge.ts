/** The Forge side of the Jira reader: each typed request becomes an escaped route, called as the app or as the user. */
import { asApp, asUser, route, type APIResponse } from "@forge/api";
import type { JiraCall, JiraRequest } from "./requests";

const PAGE_SIZE = "100";
const JSON_HEADERS = { Accept: "application/json", "Content-Type": "application/json" };

/** Checks run as the app, so a daily check needs no user; custom queries are also validated as the user who writes them. */
export function jiraAs(who: "app" | "user"): JiraCall {
  const requestJira = who === "app" ? asApp().requestJira : asUser().requestJira;
  return async (request) => {
    const response = await send(requestJira, request);
    const text = await response.text();
    return { status: response.status, body: parse(text) };
  };
}

function send(requestJira: ReturnType<typeof asApp>["requestJira"], request: JiraRequest): Promise<APIResponse> {
  switch (request.op) {
    case "search":
      return requestJira(route`/rest/api/3/search/jql`, {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({
          jql: request.jql,
          maxResults: Number(PAGE_SIZE),
          ...(request.fields.length > 0 ? { fields: request.fields } : {}),
          ...(request.nextPageToken === undefined ? {} : { nextPageToken: request.nextPageToken }),
        }),
      });
    case "issue":
      return requestJira(route`/rest/api/3/issue/${request.key}?${new URLSearchParams({ fields: request.fields.join(",") })}`, { headers: JSON_HEADERS });
    case "changelog":
      return requestJira(
        route`/rest/api/3/issue/${request.key}/changelog?${new URLSearchParams({ startAt: String(request.startAt), maxResults: PAGE_SIZE })}`,
        { headers: JSON_HEADERS },
      );
    case "fields":
      return requestJira(route`/rest/api/3/field`, { headers: JSON_HEADERS });
    case "comment":
      return requestJira(route`/rest/api/3/issue/${request.key}/comment`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ body: request.body }) });
    case "project":
      return requestJira(route`/rest/api/3/project/${request.key}`, { headers: JSON_HEADERS });
    case "projects":
      return requestJira(route`/rest/api/3/project/search?${new URLSearchParams({ typeKey: "software", orderBy: "name", maxResults: "50" })}`, { headers: JSON_HEADERS });
    case "createIssues":
      return requestJira(route`/rest/api/3/issue/bulk`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ issueUpdates: request.issueUpdates }) });
    case "createLink":
      return requestJira(route`/rest/api/3/issueLink`, {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ type: { name: "Blocks" }, inwardIssue: { key: request.blocker }, outwardIssue: { key: request.blocked } }),
      });
    case "deleteLink":
      return requestJira(route`/rest/api/3/issueLink/${request.id}`, { method: "DELETE", headers: JSON_HEADERS });
    case "editIssue":
      return requestJira(route`/rest/api/3/issue/${request.key}`, { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify({ fields: request.fields }) });
    case "transitions":
      return requestJira(route`/rest/api/3/issue/${request.key}/transitions`, { headers: JSON_HEADERS });
    case "transition":
      return requestJira(route`/rest/api/3/issue/${request.key}/transitions`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ transition: { id: request.id } }) });
    case "deleteIssue":
      return requestJira(route`/rest/api/3/issue/${request.key}`, { method: "DELETE", headers: JSON_HEADERS });
  }
}

/** Error pages are not always JSON; the reader only needs the status then. */
function parse(text: string): unknown {
  if (text === "") return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Post an epic comment as the app; returns the comment's id. */
export function commentAsApp(): (epicKey: string, body: unknown) => Promise<string> {
  const call = jiraAs("app");
  return async (epicKey, body) => {
    const response = await call({ op: "comment", key: epicKey, body });
    if (response.status < 200 || response.status >= 300) throw new Error(`Jira refused the comment on ${epicKey} (${response.status})`);
    return String((response.body as { id?: unknown } | null)?.id ?? "");
  };
}
