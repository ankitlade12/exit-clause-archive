/** Conditions as sealed in an exit clause, and the measurement each type needs. */

export type Condition =
  | {
      readonly id: string;
      readonly type: "scopeGrowth";
      /** Fires when growth is more than this fraction, e.g. 0.3 for 30%. */
      readonly threshold: number;
    }
  | {
      readonly id: string;
      readonly type: "dateChurn";
      /** Fires when the due date has changed this many times or more since the seal. */
      readonly threshold: number;
    }
  | {
      readonly id: string;
      readonly type: "blockerAge";
      /** Fires when the oldest open blocking issue is more than this many whole days old. */
      readonly thresholdDays: number;
    }
  | {
      readonly id: string;
      readonly type: "customCount";
      readonly jql: string;
      /** Fires when the query returns this many issues or more. */
      readonly threshold: number;
    }
  | {
      readonly id: string;
      readonly type: "forecastSlip";
      /** ISO date. Fires when the 85% forecast falls after it on two daily checks in a row. */
      readonly targetDate: string;
    };

export type ConditionType = Condition["type"];

export interface DueDateChange {
  readonly at: string;
  readonly from: string | null;
  readonly to: string | null;
}

export interface OpenBlocker {
  readonly blockerKey: string;
  readonly blockedKey: string;
  /** ISO timestamp when the blocking issue was created. Jira exposes no link creation time. */
  readonly createdAt: string;
}

export interface MeasurementByType {
  readonly scopeGrowth: { readonly childCount: number };
  readonly dateChurn: { readonly dueDateChanges: readonly DueDateChange[] };
  readonly blockerAge: { readonly openBlockers: readonly OpenBlocker[] };
  /** The count only: a review never lists issue keys the viewer may not be allowed to see. */
  readonly customCount: { readonly count: number };
  readonly forecastSlip: {
    readonly weeklyThroughput: readonly number[];
    readonly remainingCount: number;
    /** Whether the latest reading from an earlier day was late. Comes from reading history, not Jira. */
    readonly priorDayWasLate: boolean;
  };
}

/** A condition flattened together with its measurement, so `type` narrows both. */
export type MeasuredCondition = {
  [K in ConditionType]: Extract<Condition, { type: K }> & { readonly measurement: MeasurementByType[K] };
}[ConditionType];
