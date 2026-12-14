/**
 * The Owner's actions on a sealed clause: answer a firing, amend the conditions. The lifecycle rules check each one,
 * and it is stored as the clause's next numbered event, so of two racing actions only one gets through.
 */
import { amend, answerFiring, ClauseRuleError, type AnswerKind, type SealedClause } from "../domain/clause";
import type { Condition } from "../domain/condition";
import { restoreClause, type ClauseEvent } from "../domain/history";
import type { ClauseStore } from "./store";

export type ActionResult = { readonly ok: true; readonly clauseId: string } | { readonly ok: false; readonly problems: readonly string[] };

interface Actor {
  readonly by: string;
  /** The clause's own clock. */
  readonly now: Date;
}

export interface AnswerRequest extends Actor {
  readonly firingId: string;
  readonly kind: AnswerKind;
  readonly reason: string;
  readonly lookAgainAt?: Condition;
}

export interface AmendRequest extends Actor {
  readonly conditions: readonly Condition[];
  readonly reason: string;
}

const refuse = (...problems: string[]): ActionResult => ({ ok: false, problems });

export function answerClause(store: ClauseStore, epicKey: string, request: AnswerRequest): Promise<ActionResult> {
  return act(store, epicKey, request, (clause, seq, at) => {
    const { kind, reason, firingId, by, lookAgainAt } = request;
    const answered = answerFiring(clause, firingId, { kind, reason, ...(lookAgainAt === undefined ? {} : { lookAgainAt }) }, by, at);
    // Store what the rules kept: a stop, for one, keeps no look-again level.
    const kept = answered.firings.find((f) => f.id === firingId)?.answer?.lookAgainAt;
    return { kind, seq, at, by, firingId, reason: reason.trim(), ...(kept === undefined ? {} : { lookAgainAt: kept }) };
  });
}

export function amendClause(store: ClauseStore, epicKey: string, request: AmendRequest): Promise<ActionResult> {
  return act(store, epicKey, request, (clause, seq, at) => {
    amend(clause, request.conditions, request.reason, request.by, at);
    return { kind: "amend", seq, at, by: request.by, reason: request.reason.trim(), conditions: request.conditions };
  });
}

async function act(
  store: ClauseStore,
  epicKey: string,
  actor: Actor,
  eventFor: (clause: SealedClause, seq: number, at: string) => ClauseEvent,
): Promise<ActionResult> {
  const clauseId = (await store.clauseIds(epicKey)).at(-1);
  const history = clauseId === undefined ? undefined : await store.loadHistory(clauseId);
  if (clauseId === undefined || history === undefined) return refuse("This epic has no sealed exit clause");
  let event: ClauseEvent;
  try {
    event = eventFor(restoreClause(history), Math.max(...history.events.map((e) => e.seq)) + 1, actor.now.toISOString());
  } catch (error) {
    if (error instanceof ClauseRuleError) return refuse(error.message);
    throw error;
  }
  return (await store.appendEvent(clauseId, event)) ? { ok: true, clauseId } : refuse("This clause changed elsewhere; reload and try again");
}
