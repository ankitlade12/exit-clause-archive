/**
 * What the Rovo agent's actions do (ADR 0002, ADR 0007). The agent drafts; code decides. The epic and the user come only
 * from the action's context, never from inputs, which the model writes and may hallucinate (spec addendum item 11).
 */
import { answerDeadline, markIgnored } from "../domain/clause";
import { describeCondition, describeReading } from "../domain/describe";
import { conditionAsFired, type Evidence } from "../domain/evaluate";
import { restoreClause } from "../domain/history";
import { parseConditions } from "../domain/parse";
import type { JiraReader } from "../jira/reader";
import type { ClauseStore } from "./store";
import { clauseView } from "./view";

export interface AgentContext {
  /** From the action's context: the epic the chat was opened on. */
  readonly epicKey: string | undefined;
  readonly accountId: string;
  readonly now: Date;
}

export type ProposeResult =
  | { readonly ok: true; readonly draft: readonly string[]; readonly next: string }
  | { readonly ok: false; readonly problems: readonly string[] };

const refuse = (...problems: string[]): ProposeResult => ({ ok: false, problems });
const day = (iso: string) => iso.slice(0, 10);

async function liveClauseId(store: ClauseStore, epicKey: string): Promise<string | undefined> {
  const clauseId = (await store.clauseIds(epicKey)).at(-1);
  const history = clauseId === undefined ? undefined : await store.loadHistory(clauseId);
  return history !== undefined && restoreClause(history).status === "sealed" ? clauseId : undefined;
}

/** Save the agent's proposal as the epic's draft, through the same parser as the panel form. Never seals. */
export async function proposeConditions(deps: { store: ClauseStore; reader: JiraReader }, context: AgentContext, conditionsJson: string): Promise<ProposeResult> {
  const { epicKey } = context;
  if (epicKey === undefined) return refuse("No epic in context: open Rovo from the epic's Exit Clause panel so the draft lands on the right epic");
  let input: unknown;
  try {
    input = JSON.parse(conditionsJson);
  } catch {
    input = undefined;
  }
  if (!Array.isArray(input)) return refuse('conditions must be a JSON array such as [{"type":"scopeGrowth","percent":30}]');
  if ((await liveClauseId(deps.store, epicKey)) !== undefined) return refuse("This epic's exit clause is already sealed; the Owner amends it in the panel, with a reason");

  // The server assigns ids, so a proposal cannot collide with or overwrite a condition by naming its id.
  const withoutIds = input.map((item: unknown) => {
    if (typeof item !== "object" || item === null) return item;
    const { id: _id, ...rest } = item as Record<string, unknown>;
    return rest;
  });
  const { conditions, problems } = parseConditions(withoutIds);
  if (problems.length > 0) return refuse(...problems);
  const queries = await Promise.all(
    conditions.map(async (c, i) => (c.type === "customCount" ? { i, measured: await deps.reader.measure(epicKey, c, context.now) } : undefined)),
  );
  const broken = queries.flatMap((q) => (q === undefined || q.measured.ok ? [] : [`Condition ${q.i + 1}'s query does not run: ${q.measured.reason}`]));
  if (broken.length > 0) return refuse(...broken);

  await deps.store.saveDraft(epicKey, conditions, context.accountId, context.now.toISOString());
  return {
    ok: true,
    draft: conditions.map(describeCondition),
    next: "The draft is saved on the epic. Ask the Owner to review it in the epic's Exit Clause panel and seal it there; only a person can seal.",
  };
}

export type AgentClause =
  | { readonly status: "none"; readonly draft: readonly string[] }
  | {
      readonly status: "sealed" | "stopped";
      readonly team: string;
      readonly sealedOn: string;
      readonly conditions: ReadonlyArray<{ readonly description: string; readonly state: string; readonly reading: string | null }>;
      readonly openFirings: ReadonlyArray<{ readonly id: string; readonly description: string; readonly firedOn: string; readonly answerBy: string; readonly ignored: boolean }>;
      readonly draft: readonly string[];
    };

/** The epic's clause in words, for the agent to explain. Owners are not named: the agent talks about the clause, not people. */
export async function clauseForAgent(store: ClauseStore, epicKey: string, now: Date): Promise<AgentClause> {
  const draft = (await store.loadDraft(epicKey)).map(describeCondition);
  const clauseId = (await store.clauseIds(epicKey)).at(-1);
  const history = clauseId === undefined ? undefined : await store.loadHistory(clauseId);
  if (history === undefined) return { status: "none", draft };
  const view = clauseView(history, now, "");
  return {
    status: view.status,
    team: view.team,
    sealedOn: day(view.sealedAt),
    conditions: view.conditions.map((c) => ({ description: c.description, state: c.state, reading: c.reading })),
    openFirings: view.firings
      .filter((f) => f.answer === null)
      .map((f) => ({ id: f.id, description: f.description, firedOn: day(f.firedAt), answerBy: day(f.answerBy), ignored: f.ignoredAt !== null })),
    draft,
  };
}

export interface FiringEvidence {
  readonly id: string;
  readonly condition: string;
  readonly reading: string;
  /** The stored numbers behind the reading: everything a brief may cite. */
  readonly evidence: Evidence;
  readonly firedOn: string;
  readonly answerBy: string;
  readonly ignored: boolean;
  readonly sealedOn: string;
  readonly decision: string;
}

/** The evidence of one firing, or of every unanswered one: what a review brief may cite, and nothing else. */
export async function firingEvidence(store: ClauseStore, epicKey: string, firingId: string | undefined, now: Date): Promise<FiringEvidence[]> {
  const clauseId = (await store.clauseIds(epicKey)).at(-1);
  const history = clauseId === undefined ? undefined : await store.loadHistory(clauseId);
  if (history === undefined) return [];
  const clause = markIgnored(restoreClause(history), now.toISOString());
  return clause.firings
    .filter((f) => (firingId === undefined || firingId === "" ? f.answer === undefined : f.id === firingId))
    .flatMap((f) => {
      const condition = clause.conditions.find((c) => c.id === f.conditionId);
      if (condition === undefined) return [];
      return [
        {
          id: f.id,
          condition: describeCondition(conditionAsFired(condition, f.reading)),
          reading: describeReading(condition, f.reading),
          evidence: f.reading.evidence,
          firedOn: day(f.firedAt),
          answerBy: day(new Date(answerDeadline(f.firedAt)).toISOString()),
          ignored: f.ignoredAt !== undefined,
          sealedOn: day(clause.baseline.sealedAt),
          decision: "The Owner answers continue, change or stop, with a reason. The agent drafts; it never decides.",
        },
      ];
    });
}
