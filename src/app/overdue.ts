/** The overdue epics the viewer can see: past their due date, open, and watched by no open clause. */
import { daysPast, overdueEpics, type OverdueEpic } from "../domain/overdue";
import { openDueDate, searchOverdueEpics } from "../jira/overdue";
import type { JiraCall } from "../jira/requests";
import { epicKeyOf, type ClauseStore } from "./store";

export type OverdueView =
  | { readonly ok: true; readonly epics: readonly OverdueEpic[]; readonly more: boolean }
  | { readonly ok: false; readonly problem: string };

/** `call` should search as the viewer, so the list holds only epics they may browse. */
export async function loadOverdue(store: ClauseStore, call: JiraCall, now: Date): Promise<OverdueView> {
  const today = now.toISOString().slice(0, 10);
  const [search, open] = await Promise.all([searchOverdueEpics(call, today), store.openClauseIds()]);
  if (!search.ok) return search;
  return { ok: true, epics: overdueEpics(search.sightings, new Set(open.map(epicKeyOf)), today), more: search.more };
}

/** How far one open epic is past its due date. */
export interface Overdue {
  readonly dueDate: string;
  readonly days: number;
}

/** For the epic's panel: null once the epic is done, before its due date, without one, or when Jira cannot be read. */
export async function epicOverdue(call: JiraCall, epicKey: string, now: Date): Promise<Overdue | null> {
  const today = now.toISOString().slice(0, 10);
  const dueDate = await openDueDate(call, epicKey).catch((error: unknown) => {
    console.warn(`Reading the due date of ${epicKey} failed`, error);
    return null;
  });
  return dueDate !== null && dueDate < today ? { dueDate, days: daysPast(dueDate, today) } : null;
}
