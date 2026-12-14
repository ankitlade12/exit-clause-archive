/**
 * Every Jira REST call the app makes, as typed requests. The Forge adapter (forge.ts) owns the routes; the reader and the
 * sample writer speak only these, so tests answer them from recorded or simulated bodies.
 */
export type JiraRequest =
  | { readonly op: "search"; readonly jql: string; readonly fields: readonly string[]; readonly nextPageToken?: string }
  | { readonly op: "issue"; readonly key: string; readonly fields: readonly string[] }
  | { readonly op: "changelog"; readonly key: string; readonly startAt: number }
  | { readonly op: "fields" }
  | { readonly op: "comment"; readonly key: string; readonly body: unknown }
  | { readonly op: "project"; readonly key: string }
  /** Software projects the caller can see, for the sample project picker. */
  | { readonly op: "projects" }
  | { readonly op: "createIssues"; readonly issueUpdates: readonly unknown[] }
  /** A Blocks link: on `blocked`, it reads "is blocked by `blocker`". */
  | { readonly op: "createLink"; readonly blocker: string; readonly blocked: string }
  | { readonly op: "deleteLink"; readonly id: string }
  | { readonly op: "editIssue"; readonly key: string; readonly fields: Readonly<Record<string, unknown>> }
  | { readonly op: "transitions"; readonly key: string }
  | { readonly op: "transition"; readonly key: string; readonly id: string }
  | { readonly op: "deleteIssue"; readonly key: string };

export interface JiraResponse {
  readonly status: number;
  readonly body: unknown;
}

export type JiraCall = (request: JiraRequest) => Promise<JiraResponse>;
