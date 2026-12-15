/**
 * Overdue epics: open epics whose due date has passed while no exit clause watches them. A due date is a
 * commitment; once it passes with no decision on record, the epic is the work an exit clause is for.
 */
import { SAMPLE_LABEL } from "./sample";

/** An open epic with a due date, as Jira search reports it. */
export interface EpicSighting {
  readonly key: string;
  readonly summary: string;
  readonly projectKey: string;
  readonly projectName: string;
  /** yyyy-mm-dd. */
  readonly dueDate: string;
  /** Jira's timestamp of the last change to the epic. */
  readonly updated: string;
  readonly status: string;
  /** Jira's status category key: "new" or "indeterminate" for open work. */
  readonly statusCategory: string;
  readonly labels: readonly string[];
}

export interface OverdueEpic {
  readonly key: string;
  readonly summary: string;
  readonly projectKey: string;
  readonly projectName: string;
  readonly dueDate: string;
  readonly daysOverdue: number;
  /** yyyy-mm-dd of the last change to the epic. */
  readonly lastActivity: string;
  readonly status: string;
  readonly statusCategory: string;
}

const DAY_MS = 86_400_000;

/** Whole days from a due date to `today`, both yyyy-mm-dd. */
export const daysPast = (dueDate: string, today: string): number => Math.round((Date.parse(today) - Date.parse(dueDate)) / DAY_MS);

/**
 * Epics due before `today` (yyyy-mm-dd) that no open clause watches, longest overdue first. Sample epics run on the
 * sample clock, so real dates say nothing about them.
 */
export function overdueEpics(sightings: readonly EpicSighting[], watched: ReadonlySet<string>, today: string): OverdueEpic[] {
  return sightings
    .filter((s) => s.dueDate < today && !watched.has(s.key) && !s.labels.includes(SAMPLE_LABEL))
    .map((s) => ({
      key: s.key,
      summary: s.summary,
      projectKey: s.projectKey,
      projectName: s.projectName,
      dueDate: s.dueDate,
      daysOverdue: daysPast(s.dueDate, today),
      lastActivity: s.updated.slice(0, 10),
      status: s.status,
      statusCategory: s.statusCategory,
    }))
    .sort((a, b) => b.daysOverdue - a.daysOverdue || a.key.localeCompare(b.key, "en", { numeric: true }));
}
