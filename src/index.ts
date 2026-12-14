import Resolver from "@forge/resolver";
import { checkAll, checkClause } from "./app/check";
import { sealClause } from "./app/seal";
import { clauseView, type ClauseView } from "./app/view";
import type { Condition } from "./domain/condition";
import { parseConditions } from "./domain/parse";
import { jiraAs } from "./jira/forge";
import { jiraReader } from "./jira/reader";
import { sqlClauseStore as store } from "./store/clauses";
import { saveDraft } from "./store/drafts";

interface IssueContext {
  readonly accountId: string;
  readonly extension: { readonly issue: { readonly key: string } };
}

export interface PanelState {
  readonly epicKey: string;
  /** The epic's newest clause, sealed or stopped; null before the first seal. */
  readonly clause: ClauseView | null;
  readonly draft: readonly Condition[];
}

/** The clause's own clock. Real time until the sample clock arrives (ticket 07). */
function clauseNow(_epicKey: string): Date {
  return new Date();
}

const appReader = () => jiraReader(jiraAs("app"));

async function panelState(epicKey: string, viewer: string): Promise<PanelState> {
  const clauseId = (await store.clauseIds(epicKey)).at(-1);
  const history = clauseId === undefined ? undefined : await store.loadHistory(clauseId);
  return {
    epicKey,
    clause: history === undefined ? null : clauseView(history, clauseNow(epicKey), viewer),
    draft: await store.loadDraft(epicKey),
  };
}

const resolver = new Resolver();

resolver.define("getPanel", async ({ context }) => {
  const { accountId, extension } = context as IssueContext;
  return panelState(extension.issue.key, accountId);
});

/** Saves the whole draft, or returns the reasons it cannot be saved. The same rules apply to the Rovo action. */
resolver.define("saveDraft", async ({ payload, context }) => {
  const { accountId, extension } = context as IssueContext;
  const input = (payload as { conditions?: unknown }).conditions;
  const parsed = parseConditions(Array.isArray(input) ? input : []);
  if (parsed.problems.length > 0) return { ok: false, problems: parsed.problems };
  // A custom query must run as the person who writes it, so the app's wider view cannot count issues they cannot see.
  const asUser = jiraReader(jiraAs("user"));
  const at = { now: new Date(), priorDayWasLate: false };
  const refused = await Promise.all(
    parsed.conditions.filter((c) => c.type === "customCount").map((c) => asUser.measure(extension.issue.key, c, at)),
  );
  const problems = refused.flatMap((m) => (m.ok ? [] : [`Your query does not run as you: ${m.reason}`]));
  if (problems.length > 0) return { ok: false, problems };
  await saveDraft(extension.issue.key, parsed.conditions, accountId, new Date().toISOString());
  return { ok: true, draft: parsed.conditions };
});

resolver.define("seal", async ({ payload, context }) => {
  const { accountId, extension } = context as IssueContext;
  const epicKey = extension.issue.key;
  const seen = (payload as { conditions?: unknown }).conditions;
  const result = await sealClause(
    { store, reader: appReader(), userReader: jiraReader(jiraAs("user")) },
    { epicKey, seen: Array.isArray(seen) ? (seen as Condition[]) : [], by: accountId, realNow: new Date(), clauseNow: clauseNow(epicKey) },
  );
  return result.ok ? { ok: true, panel: await panelState(epicKey, accountId) } : result;
});

resolver.define("checkNow", async ({ context }) => {
  const { accountId, extension } = context as IssueContext;
  const epicKey = extension.issue.key;
  const clauseId = (await store.clauseIds(epicKey)).at(-1);
  if (clauseId !== undefined) await checkClause({ store, readerFor: appReader }, clauseId, clauseNow(epicKey));
  return panelState(epicKey, accountId);
});

export const handler = resolver.getDefinitions();
export { handler as resolver };

/** The daily scheduled trigger: check every open clause, each on its own clock. */
export async function dailyCheck(): Promise<void> {
  const outcomes = await checkAll({ store, readerFor: appReader }, clauseNow);
  console.log(`Daily check: ${outcomes.length} clauses checked, ${outcomes.flatMap((o) => o.fired).length} new firings`);
}
