/** What the services need from storage. The Forge SQL store implements it; tests use an in-memory one. */
import type { Condition } from "../domain/condition";
import type { CheckResult, ClauseEvent, ClauseHistory, StoredFiring } from "../domain/history";
import type { Notice } from "./notices";

export interface ClauseStore {
  loadDraft(epicKey: string): Promise<readonly Condition[]>;
  saveDraft(epicKey: string, conditions: readonly Condition[], by: string, at: string): Promise<void>;
  /** Delete every row of the epic's clauses and its draft: only for removing sample data. */
  purgeEpic(epicKey: string): Promise<void>;
  /** Every clause sealed on the epic, oldest first. Ids are `<epicKey>~<n>`. */
  clauseIds(epicKey: string): Promise<string[]>;
  loadHistory(clauseId: string): Promise<ClauseHistory | undefined>;
  /** False when the event's number is taken: another action on the clause got there first. */
  appendEvent(clauseId: string, event: ClauseEvent): Promise<boolean>;
  /** False when that crossing is already stored. */
  addFiring(clauseId: string, firing: StoredFiring): Promise<boolean>;
  /** Replaces the clause's result for the same check day. */
  saveCheck(clauseId: string, check: CheckResult): Promise<void>;
  /** Every clause ever sealed, for the ledger. */
  allClauseIds(): Promise<string[]>;
  /** Clauses sealed and not stopped, for the daily check. */
  openClauseIds(): Promise<string[]>;
  /** True when this call claimed the notice: never claimed, or claimed before `staleBefore` and never posted. */
  claimNotice(clauseId: string, notice: Notice, now: string, staleBefore: string): Promise<boolean>;
  markNoticePosted(clauseId: string, notice: Notice, commentId: string, now: string): Promise<void>;
}

/** The epic a clause belongs to: the part of its id before the last `~`. */
export function epicKeyOf(clauseId: string): string {
  return clauseId.slice(0, clauseId.lastIndexOf("~"));
}
