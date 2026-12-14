import { describe, expect, it } from "vitest";
import { evaluate } from "../../src/domain/evaluate";

const now = new Date("2027-01-10T09:00:00Z");

function scopeGrowth(childrenAtSeal: number, childrenNow: number, threshold = 0.3) {
  return evaluate({
    id: "c1", type: "scopeGrowth", threshold,
    baseline: { childCount: childrenAtSeal, sealedAt: "2027-01-04T10:00:00Z" },
    measurement: { childCount: childrenNow },
    now,
  });
}

describe("scope growth", () => {
  it("fires when children grow more than the threshold since the seal (the PRD demo: 21 → 29 is 38%)", () => {
    const reading = scopeGrowth(21, 29);
    expect(reading.state).toBe("fired");
    expect(reading.value).toBeCloseTo(0.381, 3);
    expect(reading.evidence).toMatchObject({ childCountAtSeal: 21, childCountNow: 29 });
  });

  it("is armed below 75% of the threshold", () => {
    expect(scopeGrowth(20, 24).state).toBe("armed"); // 20% of a 30% threshold
  });

  it("is near from 75% of the threshold", () => {
    expect(scopeGrowth(20, 25).state).toBe("near"); // 25% of 30%
  });

  it("does not fire at exactly the threshold, because 'more than' excludes it", () => {
    expect(scopeGrowth(20, 26).state).toBe("near"); // exactly 30%
  });

  it("is armed when scope shrinks", () => {
    expect(scopeGrowth(20, 18).state).toBe("armed");
  });
});
