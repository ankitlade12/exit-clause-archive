/** The Forge side of the Jira reader: each typed request becomes an escaped route, called as the app or as the user. */
import { asApp, asUser, route, type APIResponse } from "@forge/api";
import type { JiraCall, JiraRequest } from "./reader";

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
