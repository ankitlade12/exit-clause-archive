import { describe, expect, it } from "vitest";
import { weeklyThroughput } from "../../src/domain/throughput";

// 2027-01-20 is a Wednesday; the current week began Monday 2027-01-18, so the last complete week is Jan 11-17.
const now = new Date("2027-01-20T10:00:00Z");

describe("weekly throughput", () => {
  it("counts resolved items in each of the last 12 complete weeks, oldest first", () => {
    const weeks = weeklyThroughput(
      [
        "2027-01-17T23:59:59Z", // last complete week (index 11)
        "2027-01-11T00:00:00Z", // same week, its first second
        "2027-01-10T12:00:00Z", // the week before (index 10)
        "2026-10-26T08:00:00Z", // first of the 12 weeks (index 0)
      ],
      now,
    );
    expect(weeks).toHaveLength(12);
    expect(weeks[11]).toBe(2);
    expect(weeks[10]).toBe(1);
    expect(weeks[0]).toBe(1);
    expect(weeks.reduce((a, b) => a + b, 0)).toBe(4);
  });

  it("leaves out the current, unfinished week and anything older than 12 weeks", () => {
    const weeks = weeklyThroughput(["2027-01-18T09:00:00Z", "2026-10-25T23:59:59Z"], now);
    expect(weeks.every((n) => n === 0)).toBe(true);
  });
});
