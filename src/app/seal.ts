/** Sealing: freeze the Owner's draft with the epic's Baseline, once every condition has been shown to be measurable. */
import { ClauseRuleError, draft, seal } from "../domain/clause";
import type { Condition } from "../domain/condition";
import { describeCondition } from "../domain/describe";
import type { Baseline } from "../domain/evaluate";
import { restoreClause, type SealEvent } from "../domain/history";
import { Unmeasurable, type JiraReader } from "../jira/reader";
import { storeCheck } from "./check";
import type { ClauseStore } from "./store";

export interface SealDeps {
  readonly store: ClauseStore;
  /** Reads Jira as the app, as every later check will. */
  readonly reader: JiraReader;
  /** Reads Jira as the Owner, to prove their custom queries run with their own permissions. */
  readonly userReader: JiraReader;
}

export interface SealRequest {
  readonly epicKey: string;
  /** The conditions the Owner was looking at when they clicked Seal. */
  readonly seen: readonly Condition[];
  readonly by: string;
  /** The seal time is real: it is compared with Jira's own timestamps. */
  readonly realNow: Date;
  /** The clause's own clock, for its first check: the sample clock on a sample epic. */
  readonly clauseNow: Date;
}

export type SealResult = { readonly ok: true; readonly clauseId: string } | { readonly ok: false; readonly problems: readonly string[] };

const refuse = (...problems: string[]): SealResult => ({ ok: false, problems });

export async function sealClause(deps: SealDeps, request: SealRequest): Promise<SealResult> {
  const { store, reader, userReader } = deps;
  const { epicKey, by, clauseNow } = request;
  const conditions = await store.loadDraft(epicKey);
  if (!sameConditions(conditions, request.seen)) return refuse("The draft changed since you opened it (perhaps by Rovo); review it and seal again");
  const ids = await store.clauseIds(epicKey);
  if (await isLive(store, ids.at(-1))) return refuse("This epic already has a sealed exit clause");

  try {
    const drafted = draft(epicKey, conditions);
    const at = { now: clauseNow, priorDayWasLate: false };
    const [facts, childCount, measured, asOwner] = await Promise.all([
      reader.epic(epicKey),
      reader.childCount(epicKey),
      Promise.all(conditions.map((c) => reader.measure(epicKey, c, at))),
      Promise.all(conditions.filter((c) => c.type === "customCount").map((c) => userReader.measure(epicKey, c, at))),
    ]);
    const label = (id: string) => {
      const condition = conditions.find((c) => c.id === id);
      return condition === undefined ? id : describeCondition(condition);
    };
    const problems = [
      ...measured.flatMap((m) => (m.ok ? [] : [`Could not check "${label(m.conditionId)}": ${m.reason}`])),
      ...asOwner.flatMap((m) => (m.ok ? [] : [`Your query does not run as you: ${m.reason}`])),
    ];
    if (problems.length > 0) return refuse(...problems);

    // Throughput is kept for display and the forecast history rule; without a forecast, failing to read it is no reason to refuse.
    const throughput = await reader.throughput(epicKey, clauseNow).catch((error: unknown) => {
      if (error instanceof Unmeasurable) return undefined;
      throw error;
    });
    const sealedAt = request.realNow.toISOString();
    const baseline: Baseline = { childCount, sealedAt, dueDate: facts.dueDate, ...(throughput === undefined ? {} : { weeklyThroughput: throughput }) };
    const clause = seal(drafted, { owner: by, team: facts.team, baseline, at: sealedAt });
    const clauseId = `${epicKey}~${ids.length + 1}`;
    const event: SealEvent = { kind: "seal", seq: 1, at: sealedAt, by, epicKey, projectKey: facts.projectKey, team: facts.team, conditions, baseline };
    // A second click loses this race and the first seal stands, so both clicks get the same answer.
    if (await store.appendEvent(clauseId, event)) await storeCheck(store, clauseId, clause, measured, clauseNow);
    return { ok: true, clauseId };
  } catch (error) {
    if (error instanceof ClauseRuleError) return refuse(error.message);
    if (error instanceof Unmeasurable) return refuse(`Could not read the epic: ${error.message}`);
    throw error;
  }
}

async function isLive(store: ClauseStore, clauseId: string | undefined): Promise<boolean> {
  if (clauseId === undefined) return false;
  const history = await store.loadHistory(clauseId);
  return history !== undefined && restoreClause(history).status !== "stopped";
}

/** Equal as conditions, whatever order their fields arrived in. */
function sameConditions(a: readonly Condition[], b: readonly Condition[]): boolean {
  const canonical = (cs: readonly Condition[]) => JSON.stringify(cs.map((c) => Object.entries(c).sort(([x], [y]) => x.localeCompare(y))));
  return canonical(a) === canonical(b);
}
