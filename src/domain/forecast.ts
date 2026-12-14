/**
 * Monte Carlo finish forecast from weekly throughput samples, seeded so every run is repeatable.
 * Each trial draws a past week's throughput at random, week after week, until the remaining items are done.
 */

export const TRIALS = 2000;
export const PERCENTILE = 0.85;
/** Ten years: a trial that has not finished by then counts as finishing then. */
export const MAX_WEEKS = 520;

export interface Forecast {
  /** Weeks needed in 85% of trials (nearest-rank percentile). */
  readonly weeks: number;
  /** True when some trials hit MAX_WEEKS instead of finishing. */
  readonly capped: boolean;
}

/** FNV-1a: a stable 32-bit seed from text, so the same condition on the same day gets the same draws. */
export function seedFrom(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Mulberry32: small, fast, good enough for drawing sample weeks. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function forecastFinish(weeklyThroughput: readonly number[], remaining: number, seed: number): Forecast {
  if (remaining <= 0) return { weeks: 0, capped: false };
  const next = random(seed);
  const weeks: number[] = [];
  let capped = false;
  for (let trial = 0; trial < TRIALS; trial++) {
    let left = remaining;
    let week = 0;
    while (left > 0 && week < MAX_WEEKS) {
      left -= weeklyThroughput[Math.floor(next() * weeklyThroughput.length)] ?? 0;
      week++;
    }
    if (left > 0) capped = true;
    weeks.push(week);
  }
  weeks.sort((x, y) => x - y);
  return { weeks: weeks[Math.ceil(PERCENTILE * TRIALS) - 1] ?? MAX_WEEKS, capped };
}
