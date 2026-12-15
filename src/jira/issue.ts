/** Single-issue lookups made as the caller, so what they return is what that person may see. */
import type { JiraCall } from "./requests";

/** The issue's type name, or Jira's HTTP status when it will not say. */
export async function issueTypeName(call: JiraCall, key: string): Promise<{ readonly ok: true; readonly type: string } | { readonly ok: false; readonly status: number }> {
  const { status, body } = await call({ op: "issue", key, fields: ["issuetype"] });
  if (status !== 200) return { ok: false, status };
  return { ok: true, type: (body as { fields?: { issuetype?: { name?: string } } }).fields?.issuetype?.name ?? "" };
}
