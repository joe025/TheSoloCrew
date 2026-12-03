import { kcalAt, caloriesByHour, heartRateStats } from "./summary";

const s = (elapsedMin: number, kcalBurned: number, heartRateBpm: number | null = 140) => ({
  elapsedMin,
  kcalBurned,
  heartRateBpm,
  distanceKm: null,
});

// 600 kcal/hour, steady, for 90 minutes
const samples = [s(0, 0), s(30, 300), s(60, 600), s(90, 900, 150)];

describe("kcalAt", () => {
  it("interpolates between samples", () => {
    expect(kcalAt(samples, 45)).toBeCloseTo(450);
  });
  it("clamps past the end", () => {
    expect(kcalAt(samples, 200)).toBe(900);
  });
  it("is zero with no samples", () => {
    expect(kcalAt([], 10)).toBe(0);
  });
});

describe("caloriesByHour", () => {
  it("splits burned and eaten calories into hours", () => {
    const buckets = caloriesByHour(samples, [
      { atMin: 20, kcal: 100 },
      { atMin: 50, kcal: 100 },
      { atMin: 80, kcal: 250 },
    ]);
    expect(buckets).toHaveLength(2);
    expect(buckets[0]).toMatchObject({ hour: 0, minutes: 60, eaten: 200 });
    expect(buckets[0].burned).toBeCloseTo(600);
    expect(buckets[1]).toMatchObject({ hour: 1, minutes: 30, eaten: 250 });
    expect(buckets[1].burned).toBeCloseTo(300);
  });

  it("counts food logged at the very last moment", () => {
    const buckets = caloriesByHour(samples, [{ atMin: 90, kcal: 100 }]);
    expect(buckets[1].eaten).toBe(100);
  });

  it("is empty before the activity starts", () => {
    expect(caloriesByHour([s(0, 0)], [])).toEqual([]);
  });
});

describe("heartRateStats", () => {
  it("averages and finds the max, ignoring missing readings", () => {
    expect(heartRateStats([...samples, s(95, 950, null)])).toEqual({ avg: 143, max: 150 });
  });
  it("returns nulls with no readings", () => {
    expect(heartRateStats([])).toEqual({ avg: null, max: null });
  });
});
