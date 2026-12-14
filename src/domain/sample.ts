/**
 * The sample story (spec addendum item 6): four labelled epics in a project the judge picks, the clauses sealed on
 * three of them, a stored throughput history (ADR 0004), and what each week of the sample clock does in Jira.
 */
import type { Condition } from "./condition";

export type SampleEpicId = "checkout" | "search" | "export" | "mobile";

export interface SampleEpic {
  readonly id: SampleEpicId;
  readonly summary: string;
  readonly team: string;
  /** Children created at load. */
  readonly children: number;
  /** Children labelled with the escalation label at load. */
  readonly escalated: number;
  /** Open issues created at load that block the epic. */
  readonly openBlockers: number;
  /** False for the epic the judge writes their own clause on. */
  readonly sealed: boolean;
}

/** Every issue the loader creates carries this label, so sample data is easy to recognise and remove. */
export const SAMPLE_LABEL = "exit-clause-sample";
export const ESCALATION_LABEL = "exit-clause-sample-escalation";

export const SAMPLE_EPICS: readonly SampleEpic[] = [
  { id: "checkout", summary: "Checkout redesign", team: "Payments", children: 20, escalated: 1, openBlockers: 0, sealed: true },
  { id: "search", summary: "Search relevance", team: "Search", children: 12, escalated: 0, openBlockers: 0, sealed: true },
  { id: "export", summary: "Data export", team: "Platform", children: 8, escalated: 0, openBlockers: 1, sealed: true },
  { id: "mobile", summary: "Mobile onboarding", team: "Growth", children: 21, escalated: 0, openBlockers: 0, sealed: false },
];

/** About two items a week for twelve weeks, oldest first: late for Search's 30-day target, on time for Data export's year. */
export const SAMPLE_THROUGHPUT: readonly number[] = [2, 2, 1, 3, 2, 2, 2, 1, 2, 3, 2, 2];

const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);

/** The clause the loader seals on each sample epic; none on the epic the judge seals. */
export function sampleConditions(epic: SampleEpicId, loadDay: string, projectKey: string): Condition[] {
  switch (epic) {
    case "checkout":
      return [
        { id: "c1", type: "scopeGrowth", threshold: 0.3 },
        { id: "c2", type: "dateChurn", threshold: 3 },
        { id: "c3", type: "customCount", jql: `project = "${projectKey}" AND labels = "${ESCALATION_LABEL}"`, threshold: 5 },
      ];
    case "search":
      return [
        { id: "c1", type: "forecastSlip", targetDate: addDays(loadDay, 30) },
        { id: "c2", type: "scopeGrowth", threshold: 0.5 },
        { id: "c3", type: "blockerAge", thresholdDays: 30 },
      ];
    case "export":
      return [
        { id: "c1", type: "blockerAge", thresholdDays: 10 },
        { id: "c2", type: "dateChurn", threshold: 3 },
        { id: "c3", type: "forecastSlip", targetDate: addDays(loadDay, 365) },
      ];
    case "mobile":
      return [];
  }
}

/** Each epic's due date at load, and after its nth move: each move pushes it two weeks later. */
export function sampleDueDate(loadDay: string, moves = 0): string {
  return addDays(loadDay, 60 + 14 * moves);
}

export interface StoryStep {
  /** The sample day the step plays on: the first day of its week. */
  readonly day: number;
  readonly addChildren: ReadonlyArray<{ readonly epic: SampleEpicId; readonly count: number }>;
  /** Due-date moves, numbered from 1 per epic, so a retried step sets the same dates and changes nothing twice. */
  readonly moveDueDate: ReadonlyArray<{ readonly epic: SampleEpicId; readonly move: number }>;
  readonly resolve: ReadonlyArray<{ readonly epic: SampleEpicId; readonly count: number }>;
}

export const STORY: readonly StoryStep[] = [
  { day: 1, addChildren: [{ epic: "checkout", count: 8 }, { epic: "mobile", count: 8 }], moveDueDate: [{ epic: "checkout", move: 1 }], resolve: [] },
  { day: 8, addChildren: [], moveDueDate: [{ epic: "checkout", move: 2 }, { epic: "checkout", move: 3 }], resolve: [{ epic: "search", count: 2 }] },
  { day: 15, addChildren: [], moveDueDate: [], resolve: [] },
];

/** After week 3 the story is complete and the sample clock stops. */
export const STORY_DAYS = 21;
