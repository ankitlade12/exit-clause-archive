import Resolver from "@forge/resolver";
import { parseConditions } from "./domain/parse";
import { loadDraft, saveDraft } from "./store/drafts";

interface IssueContext {
  readonly accountId: string;
  readonly extension: { readonly issue: { readonly key: string } };
}

const resolver = new Resolver();

resolver.define("getPanel", async ({ context }) => {
  const { extension } = context as IssueContext;
  return { epicKey: extension.issue.key, draft: await loadDraft(extension.issue.key) };
});

/** Saves the whole draft, or returns the reasons it cannot be saved. The same rules apply to the Rovo action. */
resolver.define("saveDraft", async ({ payload, context }) => {
  const { accountId, extension } = context as IssueContext;
  const input = (payload as { conditions?: unknown }).conditions;
  const parsed = parseConditions(Array.isArray(input) ? input : []);
  if (parsed.problems.length > 0) return { ok: false, problems: parsed.problems };
  await saveDraft(extension.issue.key, parsed.conditions, accountId, new Date().toISOString());
  return { ok: true, draft: parsed.conditions };
});

export const handler = resolver.getDefinitions();
export { handler as resolver };
