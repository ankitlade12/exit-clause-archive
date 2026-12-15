/** The panel's view of a sealed clause: plain data, worded on the server so the panel and epic comments say the same. */
import { answerDeadline, markIgnored, type Answer, type SealedClause } from "../domain/clause";
import type { Condition, ConditionType } from "../domain/condition";
import { describeCondition, describeReading } from "../domain/describe";
import { conditionAsFired, progressAgainst, type Reading, type State } from "../domain/evaluate";
import { restoreClause, type CheckResult, type ClauseHistory } from "../domain/history";
import { checkDayOf } from "./check";
import type { Overdue } from "./overdue";

export interface ConditionView {
  readonly id: string;
  readonly description: string;
  readonly state: State | "unmeasured";
  /** The latest reading in words; null before the first check. */
  readonly reading: string | null;
  /** Share of the threshold reached; null when there is no measured reading. */
  readonly progress: number | null;
}

export interface FiringView {
  readonly id: string;
  readonly conditionId: string;
  readonly type: ConditionType;
  readonly description: string;
  readonly firedAt: string;
  readonly reading: string;
  /** Five working days after the firing. */
  readonly answerBy: string;
  readonly answer: Answer | null;
  readonly ignoredAt: string | null;
}

export interface AmendmentView {
  readonly at: string;
  readonly by: string;
  /** Null when the amendment added the condition. */
  readonly before: string | null;
  /** Null when the amendment removed the condition. */
  readonly after: string | null;
  readonly movedGoalpost: boolean;
  readonly reason: string;
}

export interface ClauseView {
  readonly clauseId: string;
  readonly status: SealedClause["status"];
  readonly owner: string;
  readonly team: string;
  /** Only the Owner may answer firings and amend the clause. */
  readonly isOwner: boolean;
  readonly sealedAt: string;
  readonly childCountAtSeal: number;
  readonly dueDateAtSeal: string | null;
  readonly conditions: readonly ConditionView[];
  /** The conditions as sealed (and since amended or re-armed), for the look-again and amend forms. */
  readonly sealed: readonly Condition[];
  readonly lastCheckedAt: string | null;
  /** No check yet today on the clause's clock, so opening the panel should run one. */
  readonly stale: boolean;
  readonly firings: readonly FiringView[];
  readonly amendments: readonly AmendmentView[];
}

/** Everything the epic panel shows. */
export interface PanelState {
  readonly epicKey: string;
  /** The epic's newest clause, sealed or stopped; null before the first seal. */
  readonly clause: ClauseView | null;
  readonly draft: readonly Condition[];
  /** Set on a sample epic: its clause runs on the sample clock. */
  readonly sample: { readonly day: number; readonly date: string } | null;
  /** Set while no open clause watches the epic and its due date has passed. */
  readonly overdue: Overdue | null;
}

/** `now` is the clause's own clock; `viewer` is the account looking at the panel. */
export function clauseView(history: ClauseHistory, now: Date, viewer: string): ClauseView {
  const clause = markIgnored(restoreClause(history), now.toISOString());
  const latest = newest(history.checks);
  const conditionFor = (id: string) => clause.conditions.find((c) => c.id === id);
  return {
    clauseId: history.clauseId,
    status: clause.status,
    owner: clause.owner,
    team: clause.team,
    isOwner: viewer === clause.owner,
    sealedAt: clause.baseline.sealedAt,
    childCountAtSeal: clause.baseline.childCount,
    dueDateAtSeal: clause.baseline.dueDate ?? null,
    conditions: clause.conditions.map((c) => conditionView(c, clause, latest?.readings.find((r) => r.conditionId === c.id))),
    sealed: clause.conditions,
    lastCheckedAt: latest?.checkedAt ?? null,
    stale: clause.status === "sealed" && latest?.checkDay !== checkDayOf(now),
    firings: clause.firings.flatMap((f) => {
      const condition = conditionFor(f.conditionId);
      if (condition === undefined) return [];
      return [
        {
          id: f.id,
          conditionId: f.conditionId,
          type: condition.type,
          description: describeCondition(conditionAsFired(condition, f.reading)),
          firedAt: f.firedAt,
          reading: describeReading(condition, f.reading),
          answerBy: new Date(answerDeadline(f.firedAt)).toISOString(),
          answer: f.answer ?? null,
          ignoredAt: f.ignoredAt ?? null,
        },
      ];
    }),
    amendments: clause.amendments.map((a) => ({
      at: a.at,
      by: a.by,
      before: a.before === null ? null : describeCondition(a.before),
      after: a.after === null ? null : describeCondition(a.after),
      movedGoalpost: a.movedGoalpost,
      reason: a.reason,
    })),
  };
}

function conditionView(condition: Condition, clause: SealedClause, reading: Reading | undefined): ConditionView {
  const base = { id: condition.id, description: describeCondition(condition) };
  if (reading?.state === "unmeasured") return { ...base, state: "unmeasured", reading: describeReading(condition, reading), progress: null };
  return {
    ...base,
    // The restored state, not the reading's: an answer may have re-armed the condition since this reading.
    state: clause.lastStates[condition.id] ?? "armed",
    reading: reading === undefined ? null : describeReading(condition, reading),
    progress: reading === undefined ? null : progressAgainst(condition, reading, clause.baseline),
  };
}

function newest(checks: readonly CheckResult[]): CheckResult | undefined {
  return [...checks].sort((a, b) => b.checkDay.localeCompare(a.checkDay))[0];
}
