/** The overdue epics the viewer can see: past their due date, open, and watched by no open clause. */
import { overdueEpics, type OverdueEpic } from "../domain/overdue";
import { searchOverdueEpics } from "../jira/overdue";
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
