/** A team's weekly throughput: items resolved in each of the last 12 complete weeks (Monday to Sunday, UTC). */

export const WEEKS = 12;
const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;

/** Midnight UTC on the Monday that starts the week containing `at`. */
function startOfWeek(at: Date): number {
  const midnight = Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate());
  const daysSinceMonday = (new Date(midnight).getUTCDay() + 6) % 7;
  return midnight - daysSinceMonday * DAY_MS;
}

/** Counts per week, oldest first. `resolvedAt` holds ISO timestamps of resolved items. */
export function weeklyThroughput(resolvedAt: readonly string[], now: Date): number[] {
  const end = startOfWeek(now);
  const start = end - WEEKS * WEEK_MS;
  const weeks: number[] = Array.from({ length: WEEKS }, () => 0);
  for (const iso of resolvedAt) {
    const at = Date.parse(iso);
    if (at < start || at >= end) continue;
    const index = Math.floor((at - start) / WEEK_MS);
    weeks[index] = (weeks[index] ?? 0) + 1;
  }
  return weeks;
}
