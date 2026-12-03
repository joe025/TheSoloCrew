import { computeRefuelAdvice, DEFAULT_REFUEL_SETTINGS } from "./refuel";

const s = DEFAULT_REFUEL_SETTINGS; // ratio 0.35, 20 min gap, 300 kcal/h cap, 100 fallback

describe("computeRefuelAdvice", () => {
  it("is ok at the start with nothing burned", () => {
    const a = computeRefuelAdvice({ elapsedMin: 0, kcalBurned: 0, fuelEvents: [], nextServingKcal: 100 });
    expect(a.status).toBe("ok");
    expect(a.fuelDebt).toBe(0);
  });

  it("says soon once debt reaches 60% of the next serving", () => {
    // 200 kcal burned * 0.35 = 70 debt ≥ 60
    const a = computeRefuelAdvice({ elapsedMin: 17, kcalBurned: 200, fuelEvents: [], nextServingKcal: 100 });
    expect(a.status).toBe("soon");
  });

  it("says now once debt covers one serving of the next food", () => {
    // 300 * 0.35 = 105 ≥ 100
    const a = computeRefuelAdvice({ elapsedMin: 26, kcalBurned: 300, fuelEvents: [], nextServingKcal: 100 });
    expect(a.status).toBe("now");
    expect(a.fuelDebt).toBeCloseTo(105);
    expect(a.reason).toContain("105");
  });

  it("sizes the trigger by the next planned food", () => {
    // 105 debt is below 60% of a 250 kcal bar (150), so not even "soon" yet
    const a = computeRefuelAdvice({ elapsedMin: 26, kcalBurned: 300, fuelEvents: [], nextServingKcal: 250 });
    expect(a.status).toBe("ok");
    expect(a.triggerKcal).toBe(250);
  });

  it("falls back to the default serving size with no planned food", () => {
    const a = computeRefuelAdvice({ elapsedMin: 26, kcalBurned: 300, fuelEvents: [], nextServingKcal: null });
    expect(a.triggerKcal).toBe(s.fallbackServingKcal);
    expect(a.status).toBe("now");
  });

  it("subtracts what you've eaten", () => {
    const a = computeRefuelAdvice({
      elapsedMin: 60,
      kcalBurned: 700,
      fuelEvents: [{ atMin: 30, kcal: 100 }, { atMin: 50, kcal: 100 }],
      nextServingKcal: 100,
    });
    // 245 goal − 200 eaten = 45
    expect(a.fuelDebt).toBeCloseTo(45);
    expect(a.status).toBe("ok");
  });

  it("holds when you ate too recently", () => {
    const a = computeRefuelAdvice({
      elapsedMin: 100,
      kcalBurned: 1200,
      fuelEvents: [{ atMin: 90, kcal: 100 }],
      nextServingKcal: 100,
    });
    expect(a.status).toBe("hold");
    expect(a.minutesSinceLastFuel).toBe(10);
  });

  it("holds when the hourly cap is reached", () => {
    const a = computeRefuelAdvice({
      elapsedMin: 200,
      kcalBurned: 3000,
      fuelEvents: [
        { atMin: 150, kcal: 150 },
        { atMin: 175, kcal: 150 },
      ],
      nextServingKcal: 100,
    });
    expect(a.kcalLastHour).toBe(300);
    expect(a.status).toBe("hold");
  });

  it("ignores fuel events from the future", () => {
    const a = computeRefuelAdvice({
      elapsedMin: 26,
      kcalBurned: 300,
      fuelEvents: [{ atMin: 40, kcal: 500 }],
      nextServingKcal: 100,
    });
    expect(a.kcalEaten).toBe(0);
    expect(a.status).toBe("now");
  });

  it("reports being ahead when debt is negative", () => {
    const a = computeRefuelAdvice({
      elapsedMin: 30,
      kcalBurned: 100,
      fuelEvents: [{ atMin: 5, kcal: 200 }],
      nextServingKcal: 100,
    });
    expect(a.fuelDebt).toBeLessThan(0);
    expect(a.reason).toContain("ahead");
  });

  describe("gut symptoms", () => {
    const behind = { elapsedMin: 60, kcalBurned: 700, fuelEvents: [], nextServingKcal: 100 };

    it("pauses prompts after a recent severe symptom", () => {
      const a = computeRefuelAdvice({ ...behind, gutMarks: [{ atMin: 50, severity: 4, label: "nausea" }] });
      expect(a.status).toBe("hold");
      expect(a.reason).toContain("nausea 10 minutes ago");
    });

    it("ignores mild symptoms", () => {
      const a = computeRefuelAdvice({ ...behind, gutMarks: [{ atMin: 50, severity: 2, label: "bloating" }] });
      expect(a.status).toBe("now");
    });

    it("resumes prompts once the hold window passes", () => {
      const a = computeRefuelAdvice({ ...behind, gutMarks: [{ atMin: 25, severity: 5, label: "cramps" }] });
      expect(a.status).toBe("now");
    });

    it("doesn't hold when you're not behind anyway", () => {
      const a = computeRefuelAdvice({ ...behind, kcalBurned: 50, gutMarks: [{ atMin: 55, severity: 5, label: "nausea" }] });
      expect(a.status).toBe("ok");
    });
  });
});
