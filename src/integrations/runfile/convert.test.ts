import { activityToSamples, alignLogsToActivity, estimatedCalories } from "./convert";
import type { RunActivity } from "./types";
import type { ConsumptionLog, Food, GutEvent } from "../../types/models";

const activity: RunActivity = {
  id: 1,
  name: "Long run",
  sportType: "TrailRun",
  startDate: "2026-11-28T13:00:00Z",
  elapsedTime: 2 * 3600,
  movingTime: 7000,
  distance: 20000,
  calories: 1400,
  averageHeartrate: 140,
  maxHeartrate: 165,
  totalElevationGain: 500,
};

describe("estimatedCalories", () => {
  it("uses the file's figure when present", () => {
    expect(estimatedCalories(activity)).toEqual({ kcal: 1400, estimated: false });
  });
  it("estimates from distance when missing", () => {
    expect(estimatedCalories({ ...activity, calories: null })).toEqual({ kcal: 1400, estimated: true });
  });
});

describe("activityToSamples", () => {
  it("spreads calories by distance and downsamples to about a minute", () => {
    // 2 hours of 1-second points, but the first half covers only 5 of 20 km.
    const time = Array.from({ length: 7201 }, (_, i) => i);
    const distance = time.map((t) => (t <= 3600 ? (t / 3600) * 5000 : 5000 + ((t - 3600) / 3600) * 15000));
    const samples = activityToSamples(activity, { time, distance, heartrate: time.map(() => 150) });

    expect(samples.length).toBe(121);
    const atHour = samples.find((s) => s.elapsedMin === 60)!;
    expect(atHour.kcalBurned).toBeCloseTo(350); // 5/20 of 1400
    expect(samples[samples.length - 1].kcalBurned).toBeCloseTo(1400);
    expect(atHour.heartRateBpm).toBe(150);
  });

  it("falls back to a straight line without streams", () => {
    const samples = activityToSamples(activity, { time: null, distance: null, heartrate: null });
    expect(samples).toHaveLength(2);
    expect(samples[1]).toMatchObject({ elapsedMin: 120, kcalBurned: 1400, distanceKm: 20 });
  });
});

describe("alignLogsToActivity", () => {
  const gel: Food = {
    id: "gel",
    name: "Gel",
    isCustom: false,
    servingDescription: "1",
    perServing: { carbsG: 25, sodiumMg: 50, kcal: 100, caffeineMg: 0 },
    totalServingsAvailable: 5,
  };
  const log = (id: string, iso: string, action: ConsumptionLog["action"] = "eaten"): ConsumptionLog => ({
    id,
    plannedItemId: null,
    foodId: action === "skipped" ? null : "gel",
    servingsConsumed: action === "skipped" ? 0 : 1.5,
    action,
    timestampIso: iso,
  });
  const gut: GutEvent[] = [
    { id: "g1", symptomType: "nausea", severity: 3, timestampIso: "2026-11-28T13:50:00Z" },
    { id: "g2", symptomType: "cramps", severity: 2, timestampIso: "2026-11-28T18:00:00Z" },
  ];

  it("places logs on the activity clock and drops ones outside it", () => {
    const out = alignLogsToActivity(
      activity,
      [
        log("a", "2026-11-28T13:30:00Z"),
        log("b", "2026-11-28T12:00:00Z"), // before start
        log("c", "2026-11-28T14:10:00Z", "skipped"),
      ],
      [gel],
      gut,
      (t) => (t === "nausea" ? "Nausea" : "Cramps")
    );
    expect(out.fuelEvents).toEqual([{ atMin: 30, kcal: 150, label: "Gel" }]);
    expect(out.gutMarks).toEqual([{ atMin: 50, severity: 3, label: "nausea" }]);
  });
});
