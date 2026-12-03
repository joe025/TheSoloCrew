import { buildWatchPlan, watchLabel, WATCH_LABEL_MAX, WATCH_PLAN_MAX_CHARS } from "./watchPlan";
import type { ConsumptionLog, FuelingBag, Food } from "../../types/models";

const food = (id: string, name: string, kcal: number): Food => ({
  id,
  name,
  isCustom: false,
  servingDescription: "1",
  perServing: { carbsG: 0, sodiumMg: 0, kcal, caffeineMg: 0 },
  totalServingsAvailable: 10,
});

const gel = food("gel", "Gel", 100);
const bar = food("bar", "Bar", 250);

const bags: FuelingBag[] = [
  { id: "b2", hour: 2, locationId: "x", items: [{ id: "i3", foodId: "bar", servings: 1 }] },
  {
    id: "b1",
    hour: 1,
    locationId: "x",
    items: [
      { id: "i1", foodId: "gel", servings: 2 },
      { id: "i2", foodId: "bar", servings: 0.5 },
    ],
  },
];

describe("buildWatchPlan", () => {
  it("lists planned foods in race order with their calories", () => {
    const plan = buildWatchPlan(bags, [gel, bar]);
    expect(plan.code).toBe("2 Gel:200;0.5 Bar:125;Bar:250");
    expect(plan.dropped).toBe(0);
  });

  it("leaves out items already eaten or skipped", () => {
    const logs: ConsumptionLog[] = [
      { id: "l", plannedItemId: "i1", foodId: "gel", servingsConsumed: 2, action: "eaten", timestampIso: "2026-01-01T00:00:00Z" },
    ];
    expect(buildWatchPlan(bags, [gel, bar], logs).code).toBe("0.5 Bar:125;Bar:250");
  });

  it("is empty with no plan", () => {
    expect(buildWatchPlan([], [gel]).code).toBe("");
  });

  it("strips the separators from food names", () => {
    expect(watchLabel(1, "Gel: salted;caramel")).toBe("Gel salted caram");
    expect(watchLabel(1, "Gel: salted;caramel")).not.toMatch(/[:;]/);
  });

  it("shortens long names to fit the watch", () => {
    expect(watchLabel(1, "Extremely Long Energy Bar Name").length).toBeLessThanOrEqual(WATCH_LABEL_MAX);
  });

  it("drops items that would make the code too long", () => {
    const many: FuelingBag[] = [
      { id: "b", hour: 1, locationId: "x", items: Array.from({ length: 100 }, (_, i) => ({ id: `i${i}`, foodId: "gel", servings: 1 })) },
    ];
    const plan = buildWatchPlan(many, [gel]);
    expect(plan.code.length).toBeLessThanOrEqual(WATCH_PLAN_MAX_CHARS);
    expect(plan.dropped).toBeGreaterThan(0);
    expect(plan.entries.length + plan.dropped).toBe(100);
  });
});
