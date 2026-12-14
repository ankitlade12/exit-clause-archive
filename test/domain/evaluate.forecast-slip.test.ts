import { describe, expect, it } from "vitest";
import { evaluate } from "../../src/domain/evaluate";

const now = new Date("2027-01-20T10:00:00Z");
const baseline = { childCount: 30, sealedAt: "2027-01-04T10:00:00Z" };

function forecast(opts: {
  weeklyThroughput: number[];
  remaining: number;
  targetDate: string;
  priorDayWasLate?: boolean;
}) {
  return evaluate({
    id: "c5",
    type: "forecastSlip",
    targetDate: opts.targetDate,
    measurement: {
      weeklyThroughput: opts.weeklyThroughput,
      remainingCount: opts.remaining,
      priorDayWasLate: opts.priorDayWasLate ?? false,
    },
    baseline,
    now,
  });
}

const steady = Array(12).fill(5); // 5 items every week

describe("forecast slip", () => {
  it("forecasts the 85% finish date: 20 items at 5 a week takes 4 weeks", () => {
    const reading = forecast({ weeklyThroughput: steady, remaining: 20, targetDate: "2027-03-31" });
    expect(reading.value).toBe("2027-02-17"); // now + 28 days
    expect(reading.state).toBe("armed");
  });

  it("uses the 85th percentile: with 11 of 12 weeks finishing 10 items, 85% of trials finish in one week", () => {
    const weeks = [...Array(11).fill(10), 0];
    expect(forecast({ weeklyThroughput: weeks, remaining: 10, targetDate: "2027-03-31" }).value).toBe("2027-01-27");
  });

  it("uses the 85th percentile: with 9 of 12 weeks finishing 10 items, it takes two weeks", () => {
    const weeks = [...Array(9).fill(10), 0, 0, 0]; // P(done in 1 week) = 75% < 85%; in 2 weeks = 93.75%
    expect(forecast({ weeklyThroughput: weeks, remaining: 10, targetDate: "2027-03-31" }).value).toBe("2027-02-03");
  });

  it("does not fire on the first late day, to avoid noise from one bad week", () => {
    const reading = forecast({ weeklyThroughput: steady, remaining: 20, targetDate: "2027-02-10" });
    expect(reading.state).toBe("near");
    expect(reading.evidence).toMatchObject({ late: true, daysLate: 7 });
  });

  it("fires when late on two daily checks in a row", () => {
    const reading = forecast({ weeklyThroughput: steady, remaining: 20, targetDate: "2027-02-10", priorDayWasLate: true });
    expect(reading.state).toBe("fired");
  });

  it("is near when the forecast uses 75% or more of the time between the seal and the target", () => {
    // seal Jan 4, target Feb 20 (47 days); forecast Feb 17 is 44 days in: 94%
    expect(forecast({ weeklyThroughput: steady, remaining: 20, targetDate: "2027-02-20" }).state).toBe("near");
  });

  it("treats a team that finished nothing in 12 weeks as never finishing, which is late", () => {
    const reading = forecast({ weeklyThroughput: Array(12).fill(0), remaining: 5, targetDate: "2027-12-31", priorDayWasLate: true });
    expect(reading.state).toBe("fired");
  });

  it("gives the same answer when re-run, and records the seed and inputs so a person can re-run it", () => {
    const opts = { weeklyThroughput: [3, 0, 7, 2, 5, 9, 1, 4, 6, 0, 8, 2], remaining: 25, targetDate: "2027-03-31" };
    const first = forecast(opts);
    expect(forecast(opts)).toEqual(first);
    expect(first.evidence).toMatchObject({ trials: 2000, remainingCount: 25, weeklyThroughput: "3,0,7,2,5,9,1,4,6,0,8,2" });
    expect(typeof first.evidence.seed).toBe("number");
  });

  it("forecasts today when nothing remains", () => {
    expect(forecast({ weeklyThroughput: steady, remaining: 0, targetDate: "2027-03-31" }).value).toBe("2027-01-20");
  });
});
