import {
  addNutrition,
  subtractNutrition,
  scaleNutrition,
  sumNutrition,
  plannedTotalForHour,
  planVsTargetByHour,
  actualTotalConsumed,
  remainingInventory,
  suggestSubstitutions,
  planVsActualSoFar,
  nutritionConsumedInHour,
  plannedItemQueue,
} from "./calculations";
import type { Food, FuelingBag, ConsumptionLog, RaceConfig, NutritionAmounts } from "../../types/models";

// ---------- Test fixtures ----------

const gel: Food = {
  id: "gel",
  name: "Test Gel",
  isCustom: false,
  servingDescription: "1 gel",
  perServing: { carbsG: 25, sodiumMg: 50, kcal: 100, caffeineMg: 25 },
  totalServingsAvailable: 10,
};

const orange: Food = {
  id: "orange",
  name: "Orange Slices",
  isCustom: false,
  servingDescription: "1 slice",
  perServing: { carbsG: 4, sodiumMg: 0, kcal: 16, caffeineMg: 0 },
  totalServingsAvailable: 8,
};

const foods: Food[] = [gel, orange];

const race: RaceConfig = {
  id: "race1",
  name: "Test 100",
  startDateTimeIso: "2026-01-01T06:00:00.000Z",
  expectedDurationHours: 3,
  hourlyTargets: [
    { hour: 0, targets: { carbsG: 25, sodiumMg: 50, kcal: 100, caffeineMg: 0 } },
    { hour: 1, targets: { carbsG: 25, sodiumMg: 50, kcal: 100, caffeineMg: 0 } },
    { hour: 2, targets: { carbsG: 25, sodiumMg: 50, kcal: 100, caffeineMg: 0 } },
  ],
  createdAtIso: "2026-01-01T00:00:00.000Z",
  updatedAtIso: "2026-01-01T00:00:00.000Z",
};

const bags: FuelingBag[] = [
  { id: "b0", hour: 0, locationId: "start", items: [{ id: "i0", foodId: "gel", servings: 1 }] },
  { id: "b1", hour: 1, locationId: "start", items: [{ id: "i1", foodId: "gel", servings: 1 }] },
];

// ---------- Tiny assert helpers (works under plain node or jest) ----------
let failures = 0;
let passes = 0;
function approxEqual(a: number, b: number, msg: string) {
  if (Math.abs(a - b) > 1e-6) {
    failures++;
    console.error(`FAIL: ${msg} — expected ${b}, got ${a}`);
  } else {
    passes++;
  }
}
function assertEqual<T>(a: T, b: T, msg: string) {
  if (a !== b) {
    failures++;
    console.error(`FAIL: ${msg} — expected ${b}, got ${a}`);
  } else {
    passes++;
  }
}
function nutritionEqual(a: NutritionAmounts, b: NutritionAmounts, msg: string) {
  approxEqual(a.carbsG, b.carbsG, `${msg} (carbsG)`);
  approxEqual(a.sodiumMg, b.sodiumMg, `${msg} (sodiumMg)`);
  approxEqual(a.kcal, b.kcal, `${msg} (kcal)`);
  approxEqual(a.caffeineMg, b.caffeineMg, `${msg} (caffeineMg)`);
}

// ---------- Tests ----------

function testAddSubtractScale() {
  const a: NutritionAmounts = { carbsG: 10, sodiumMg: 100, kcal: 40, caffeineMg: 5 };
  const b: NutritionAmounts = { carbsG: 5, sodiumMg: 50, kcal: 20, caffeineMg: 5 };
  nutritionEqual(addNutrition(a, b), { carbsG: 15, sodiumMg: 150, kcal: 60, caffeineMg: 10 }, "addNutrition");
  nutritionEqual(subtractNutrition(a, b), { carbsG: 5, sodiumMg: 50, kcal: 20, caffeineMg: 0 }, "subtractNutrition");
  nutritionEqual(scaleNutrition(a, 0.5), { carbsG: 5, sodiumMg: 50, kcal: 20, caffeineMg: 2.5 }, "scaleNutrition(0.5)");
  nutritionEqual(sumNutrition([a, b, a]), { carbsG: 25, sodiumMg: 250, kcal: 100, caffeineMg: 15 }, "sumNutrition");
}

function testPlannedTotalForHour() {
  const total = plannedTotalForHour(bags, foods, 0);
  nutritionEqual(total, gel.perServing, "plannedTotalForHour hour 0 (one gel)");
  const emptyHour = plannedTotalForHour(bags, foods, 2);
  nutritionEqual(emptyHour, { carbsG: 0, sodiumMg: 0, kcal: 0, caffeineMg: 0 }, "plannedTotalForHour hour 2 (no bag)");
}

function testPlanVsTargetByHour() {
  const results = planVsTargetByHour(race, bags, foods);
  assertEqual(results.length, 3, "planVsTargetByHour returns one row per hourly target");
  // hour 0: planned 25 carbs vs target 25 carbs -> delta 0
  approxEqual(results[0].deltaVsTarget.carbsG, 0, "hour 0 delta carbs");
  // hour 2: planned 0 vs target 25 -> delta -25 (under target)
  approxEqual(results[2].deltaVsTarget.carbsG, -25, "hour 2 delta carbs (nothing planned)");
}

function testActualVsPlanned_orangeInsteadOfGel() {
  // Scenario from the spec: planned a gel at hour 0, actually ate orange slices instead.
  const logs: ConsumptionLog[] = [
    {
      id: "log1",
      plannedItemId: "i0",
      foodId: "orange",
      servingsConsumed: 3,
      action: "substituted",
      timestampIso: "2026-01-01T06:10:00.000Z",
      note: "ate orange slices instead of gel",
    },
  ];
  const actual = actualTotalConsumed(logs, foods);
  // 3 orange slices = 12 carbs, vs planned 25 carbs from the gel.
  nutritionEqual(actual, { carbsG: 12, sodiumMg: 0, kcal: 48, caffeineMg: 0 }, "actual consumption = 3 oranges");

  const soFar = planVsActualSoFar(race, bags, foods, logs, 0);
  approxEqual(soFar.plannedSoFar.carbsG, 25, "plannedSoFar at hour 0 = 1 gel");
  approxEqual(soFar.actualSoFar.carbsG, 12, "actualSoFar at hour 0 = 3 oranges");
  approxEqual(soFar.delta.carbsG, -13, "actual is 13g carbs short of planned so far");
}

function testRemainingInventory() {
  const logs: ConsumptionLog[] = [
    { id: "log1", plannedItemId: "i0", foodId: "orange", servingsConsumed: 3, action: "substituted", timestampIso: "t" },
  ];
  const remaining = remainingInventory(foods, logs);
  assertEqual(remaining.get("orange"), 5, "5 orange slices remain after eating 3 of 8");
  assertEqual(remaining.get("gel"), 10, "all 10 gels remain untouched");
}

function testSuggestSubstitutions_coversShortfallFromInventory() {
  // Runner is at hour 1 (just finished hour 0), only ate oranges instead of the gel.
  const logs: ConsumptionLog[] = [
    { id: "log1", plannedItemId: "i0", foodId: "orange", servingsConsumed: 3, action: "substituted", timestampIso: "t" },
  ];
  const result = suggestSubstitutions(race, foods, logs, 1); // recompute needs from hour 1 onward
  // Hours 1 and 2 both need 25g carbs each = 50g total, to be drawn from
  // remaining inventory: 10 gels (25g each) and 5 oranges (4g each).
  assertEqual(result.shortfall, false, "enough inventory remains to cover hours 1-2");
  const totalSuggestedCarbs = result.suggestions.reduce(
    (sum, s) => sum + s.contributes.carbsG,
    0
  );
  approxEqual(totalSuggestedCarbs, 50, "suggestions sum to the 50g needed across hours 1-2");
}

function testSuggestSubstitutions_flagsShortfall() {
  // Deplete almost everything, then ask for a lot of hours.
  const scarceFoods: Food[] = [
    { ...gel, totalServingsAvailable: 1 },
    { ...orange, totalServingsAvailable: 1 },
  ];
  const bigRace: RaceConfig = {
    ...race,
    hourlyTargets: [
      { hour: 0, targets: { carbsG: 25, sodiumMg: 0, kcal: 0, caffeineMg: 0 } },
      { hour: 1, targets: { carbsG: 25, sodiumMg: 0, kcal: 0, caffeineMg: 0 } },
      { hour: 2, targets: { carbsG: 25, sodiumMg: 0, kcal: 0, caffeineMg: 0 } },
    ],
  };
  const result = suggestSubstitutions(bigRace, scarceFoods, [], 0);
  assertEqual(result.shortfall, true, "insufficient inventory correctly flagged as shortfall");
}

function testNutritionConsumedInHour_and_partialHourSuggestion() {
  // Race starts at t=0. Runner eats 2 gels (50g carbs) nine minutes in,
  // during hour 0, whose target is only 25g carbs. The remaining need for
  // hour 0 should be clamped to 0 (never negative), not "carry over" as a
  // credit into hour 1.
  const logs: ConsumptionLog[] = [
    {
      id: "log1",
      plannedItemId: null,
      foodId: "gel",
      servingsConsumed: 2,
      action: "eaten",
      timestampIso: "2026-01-01T06:09:00.000Z", // 9 minutes after 06:00 start
    },
  ];
  const consumedHour0 = nutritionConsumedInHour(race, foods, logs, 0);
  approxEqual(consumedHour0.carbsG, 50, "nutritionConsumedInHour sums the 2 gels eaten in hour 0");

  const result = suggestSubstitutions(race, foods, logs, 0);
  const hour0Suggestions = result.suggestions.filter((s) => s.hour === 0);
  assertEqual(hour0Suggestions.length, 0, "no further suggestions for hour 0 once its target is already exceeded");
  // Hours 1 and 2 are untouched by hour-0 consumption and should still need their full 25g each.
  const hour1And2Carbs = result.suggestions
    .filter((s) => s.hour === 1 || s.hour === 2)
    .reduce((sum, s) => sum + s.contributes.carbsG, 0);
  approxEqual(hour1And2Carbs, 50, "hours 1-2 still need their full targets despite hour 0 overconsumption");
}

function testPlannedItemQueue() {
  const queue = plannedItemQueue(bags, []);
  assertEqual(queue.length, 2, "queue has one entry per planned item across both bags");
  assertEqual(queue[0].resolved, false, "unlogged planned item is unresolved");

  const logs: ConsumptionLog[] = [
    { id: "l1", plannedItemId: "i0", foodId: "gel", servingsConsumed: 1, action: "eaten", timestampIso: "t" },
  ];
  const queueAfterLog = plannedItemQueue(bags, logs);
  assertEqual(queueAfterLog[0].resolved, true, "logging against a planned item marks it resolved");
  assertEqual(queueAfterLog[1].resolved, false, "the other planned item is still unresolved");
}

function run() {
  testAddSubtractScale();
  testPlannedTotalForHour();
  testPlanVsTargetByHour();
  testActualVsPlanned_orangeInsteadOfGel();
  testRemainingInventory();
  testSuggestSubstitutions_coversShortfallFromInventory();
  testSuggestSubstitutions_flagsShortfall();
  testNutritionConsumedInHour_and_partialHourSuggestion();
  testPlannedItemQueue();

  console.log(`\n${passes} passed, ${failures} failed`);
  if (failures > 0) process.exit(1);
}

run();
