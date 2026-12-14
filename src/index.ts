import Resolver from "@forge/resolver";
import { amendClause, answerClause, type ActionResult } from "./app/actions";
import { checkAll, checkClause } from "./app/check";
import { loadLedger } from "./app/ledger";
import { sendNotices } from "./app/notices";
import { sealClause } from "./app/seal";
import { clauseView, type PanelState } from "./app/view";
import { markIgnored, type AnswerKind } from "./domain/clause";
import type { Condition } from "./domain/condition";
import { restoreClause } from "./domain/history";
import { parseConditions } from "./domain/parse";
import { commentAsApp, jiraAs } from "./jira/forge";
import { jiraReader } from "./jira/reader";
import { sqlClauseStore as store } from "./store/clauses";
import { saveDraft } from "./store/drafts";

interface IssueContext {
  readonly accountId: string;
  readonly extension: { readonly issue: { readonly key: string } };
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

/** Post the epic comments the clause owes. The action that called this has already been stored, so a failure here only logs. */
async function notify(clauseId: string | undefined): Promise<void> {
  if (clauseId === undefined) return;
  try {
    const history = await store.loadHistory(clauseId);
    if (history === undefined) return;
    const clause = restoreClause(history);
    const now = clauseNow(clause.epicKey).toISOString();
    await sendNotices({ store, post: commentAsApp(), realNow: new Date() }, clauseId, markIgnored(clause, now));
  } catch (error) {
    console.error(`Notices for ${clauseId} failed; the next check retries them`, error);
  }
}

const latestClauseId = async (epicKey: string) => (await store.clauseIds(epicKey)).at(-1);

/** A look-again level arrives in the form's shape, like a draft condition, and goes through the same parser. */
function lookAgainLevel(input: unknown): { level?: Condition; problems: string[] } {
  if (input === undefined || input === null) return { problems: [] };
  const { conditions, problems } = parseConditions([input]);
  const level = conditions[0];
  return { ...(level === undefined ? {} : { level }), problems: problems.map((p) => p.replace(/^Condition 1: /, "Look-again level: ")) };
}

const ANSWER_KINDS: readonly AnswerKind[] = ["continue", "change", "stop"];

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
  if (!result.ok) return result;
  await notify(result.clauseId);
  return { ok: true, panel: await panelState(epicKey, accountId) };
});

resolver.define("checkNow", async ({ context }) => {
  const { accountId, extension } = context as IssueContext;
  const epicKey = extension.issue.key;
  const clauseId = await latestClauseId(epicKey);
  if (clauseId !== undefined) await checkClause({ store, readerFor: appReader }, clauseId, clauseNow(epicKey));
  await notify(clauseId);
  return panelState(epicKey, accountId);
});

resolver.define("answer", async ({ payload, context }) => {
  const { accountId, extension } = context as IssueContext;
  const epicKey = extension.issue.key;
  const input = payload as { firingId?: unknown; kind?: unknown; reason?: unknown; lookAgainAt?: unknown };
  const kind = ANSWER_KINDS.find((k) => k === input.kind);
  if (kind === undefined) return { ok: false, problems: ["Choose continue, change or stop"] };
  const { level, problems } = lookAgainLevel(input.lookAgainAt);
  if (problems.length > 0) return { ok: false, problems };
  const result: ActionResult = await answerClause(store, epicKey, {
    firingId: String(input.firingId ?? ""),
    kind,
    reason: String(input.reason ?? ""),
    ...(level === undefined ? {} : { lookAgainAt: level }),
    by: accountId,
    now: clauseNow(epicKey),
  });
  if (!result.ok) return result;
  await notify(result.clauseId);
  return { ok: true, panel: await panelState(epicKey, accountId) };
});

resolver.define("amend", async ({ payload, context }) => {
  const { accountId, extension } = context as IssueContext;
  const epicKey = extension.issue.key;
  const input = payload as { conditions?: unknown; reason?: unknown };
  const parsed = parseConditions(Array.isArray(input.conditions) ? input.conditions : []);
  if (parsed.problems.length > 0) return { ok: false, problems: parsed.problems };
  const result = await amendClause(store, epicKey, { conditions: parsed.conditions, reason: String(input.reason ?? ""), by: accountId, now: clauseNow(epicKey) });
  return result.ok ? { ok: true, panel: await panelState(epicKey, accountId) } : result;
});

/** The ledger page: counts over every clause, each judged on its own clock. */
resolver.define("getLedger", async () => loadLedger(store, clauseNow));

export const handler = resolver.getDefinitions();
export { handler as resolver };

/** The daily scheduled trigger: check every open clause, each on its own clock. */
export async function dailyCheck(): Promise<void> {
  const outcomes = await checkAll({ store, readerFor: appReader }, clauseNow);
  for (const outcome of outcomes) await notify(outcome.clauseId);
  console.log(`Daily check: ${outcomes.length} clauses checked, ${outcomes.flatMap((o) => o.fired).length} new firings`);
}
