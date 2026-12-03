/**
 * Deterministic nutrition math for SoloCrew.
 *
 * RULES FOR THIS FILE (do not violate these when editing):
 *  1. Every function here is a PURE function: same input -> same output,
 *     no reading the clock, no randomness, no network/AI calls, no mutation
 *     of its arguments. This is what makes it safe to trust mid-race.
 *  2. This module never invents medical/nutrition advice. It only reports
 *     arithmetic facts (totals, deltas, shortfalls) and mechanical
 *     redistribution of a runner's OWN configured targets across their OWN
 *     remaining inventory. It never raises a target to "catch up".
 *  3. All amounts are NutritionAmounts (carbsG, sodiumMg, kcal, caffeineMg).
 */

import type {
  Food,
  FuelingBag,
  ConsumptionLog,
  HourlyTarget,
  NutritionAmounts,
  RaceConfig,
} from "../../types/models";
import { ZERO_NUTRITION } from "../../types/models";

// ---------- Basic arithmetic on NutritionAmounts ----------

export function addNutrition(a: NutritionAmounts, b: NutritionAmounts): NutritionAmounts {
  return {
    carbsG: a.carbsG + b.carbsG,
    sodiumMg: a.sodiumMg + b.sodiumMg,
    kcal: a.kcal + b.kcal,
    caffeineMg: a.caffeineMg + b.caffeineMg,
  };
}

export function subtractNutrition(a: NutritionAmounts, b: NutritionAmounts): NutritionAmounts {
  return {
    carbsG: a.carbsG - b.carbsG,
    sodiumMg: a.sodiumMg - b.sodiumMg,
    kcal: a.kcal - b.kcal,
    caffeineMg: a.caffeineMg - b.caffeineMg,
  };
}

export function scaleNutrition(a: NutritionAmounts, factor: number): NutritionAmounts {
  return {
    carbsG: a.carbsG * factor,
    sodiumMg: a.sodiumMg * factor,
    kcal: a.kcal * factor,
    caffeineMg: a.caffeineMg * factor,
  };
}

export function sumNutrition(items: NutritionAmounts[]): NutritionAmounts {
  return items.reduce(addNutrition, ZERO_NUTRITION);
}

/** Round for display only. Never use rounded values in further math. */
export function roundNutrition(a: NutritionAmounts): NutritionAmounts {
  return {
    carbsG: Math.round(a.carbsG * 10) / 10,
    sodiumMg: Math.round(a.sodiumMg),
    kcal: Math.round(a.kcal),
    caffeineMg: Math.round(a.caffeineMg),
  };
}

// ---------- Lookups ----------

function foodById(foods: Food[], foodId: string | null): Food | undefined {
  if (!foodId) return undefined;
  return foods.find((f) => f.id === foodId);
}

/** Nutrition contributed by one planned item (foodId + servings), or ZERO if the food is missing. */
export function nutritionForServings(food: Food | undefined, servings: number): NutritionAmounts {
  if (!food) return ZERO_NUTRITION;
  return scaleNutrition(food.perServing, servings);
}

// ---------- Planned totals ----------

export interface HourPlanTotal {
  hour: number;
  planned: NutritionAmounts;
  target: NutritionAmounts;
  /** planned - target. Positive = over target, negative = under. */
  deltaVsTarget: NutritionAmounts;
}

/** Total planned nutrition for a single hour, from whichever bags cover that hour. */
export function plannedTotalForHour(bags: FuelingBag[], foods: Food[], hour: number): NutritionAmounts {
  const bagsForHour = bags.filter((b) => b.hour === hour);
  const items = bagsForHour.flatMap((b) => b.items);
  return sumNutrition(items.map((item) => nutritionForServings(foodById(foods, item.foodId), item.servings)));
}

export function targetForHour(hourlyTargets: HourlyTarget[], hour: number): NutritionAmounts {
  const match = hourlyTargets.find((t) => t.hour === hour);
  return match ? match.targets : ZERO_NUTRITION;
}

/** Planned vs target for every hour of the race, in hour order. */
export function planVsTargetByHour(race: RaceConfig, bags: FuelingBag[], foods: Food[]): HourPlanTotal[] {
  return race.hourlyTargets
    .slice()
    .sort((a, b) => a.hour - b.hour)
    .map((ht) => {
      const planned = plannedTotalForHour(bags, foods, ht.hour);
      return {
        hour: ht.hour,
        planned,
        target: ht.targets,
        deltaVsTarget: subtractNutrition(planned, ht.targets),
      };
    });
}

// ---------- Actual consumption totals ----------

/** Total actually consumed nutrition, from consumption logs, across the whole race so far. */
export function actualTotalConsumed(logs: ConsumptionLog[], foods: Food[]): NutritionAmounts {
  const consumedLogs = logs.filter((l) => l.action !== "skipped");
  return sumNutrition(
    consumedLogs.map((l) => nutritionForServings(foodById(foods, l.foodId), l.servingsConsumed))
  );
}

/** Total planned nutrition across the whole race (sum of all bags). */
export function plannedTotalOverall(bags: FuelingBag[], foods: Food[]): NutritionAmounts {
  const items = bags.flatMap((b) => b.items);
  return sumNutrition(items.map((item) => nutritionForServings(foodById(foods, item.foodId), item.servings)));
}

/**
 * Planned-vs-actual up through a given elapsed hour (inclusive), used by the
 * active dashboard. "Planned so far" only counts bags for hours <= elapsedHour,
 * so a runner isn't shown as "behind" on hour 8 targets while still in hour 3.
 */
export function planVsActualSoFar(
  race: RaceConfig,
  bags: FuelingBag[],
  foods: Food[],
  logs: ConsumptionLog[],
  elapsedHour: number
): { plannedSoFar: NutritionAmounts; actualSoFar: NutritionAmounts; delta: NutritionAmounts } {
  const relevantBags = bags.filter((b) => b.hour <= elapsedHour);
  const plannedSoFar = plannedTotalOverall(relevantBags, foods);
  const actualSoFar = actualTotalConsumed(logs, foods);
  return {
    plannedSoFar,
    actualSoFar,
    delta: subtractNutrition(actualSoFar, plannedSoFar),
  };
}

// ---------- Remaining inventory ----------

/** Servings of each food still unconsumed, after subtracting what's been logged as eaten/substituted. */
export function remainingInventory(foods: Food[], logs: ConsumptionLog[]): Map<string, number> {
  const remaining = new Map<string, number>();
  for (const f of foods) remaining.set(f.id, f.totalServingsAvailable);
  for (const log of logs) {
    if (log.action === "skipped" || !log.foodId) continue;
    const current = remaining.get(log.foodId) ?? 0;
    remaining.set(log.foodId, current - log.servingsConsumed);
  }
  return remaining;
}

// ---------- Planned-item queue (for the active dashboard) ----------

export interface PlannedItemQueueEntry {
  bagId: string;
  hour: number;
  itemId: string;
  foodId: string;
  servings: number;
  /** True once a consumption log references this planned item (eaten, skipped, or substituted). */
  resolved: boolean;
}

/**
 * Every planned item across all bags, in hour order, tagged with whether a
 * consumption log already exists for it. The dashboard uses this to find
 * "the next thing that hasn't been logged yet" without caring whether the
 * runner is running ahead or behind schedule.
 */
export function plannedItemQueue(bags: FuelingBag[], logs: ConsumptionLog[]): PlannedItemQueueEntry[] {
  const resolvedItemIds = new Set(logs.filter((l) => l.plannedItemId).map((l) => l.plannedItemId as string));
  return [...bags]
    .sort((a, b) => a.hour - b.hour)
    .flatMap((bag) =>
      bag.items.map((item) => ({
        bagId: bag.id,
        hour: bag.hour,
        itemId: item.id,
        foodId: item.foodId,
        servings: item.servings,
        resolved: resolvedItemIds.has(item.id),
      }))
    );
}

// ---------- Adaptive substitution ----------
// This is still pure, rule-based arithmetic. It never calls out to an LLM
// and it never proposes anything beyond "given what's left in your bags,
// here is a combination that gets you closer to your existing targets."

export interface RemainingHourNeed {
  hour: number;
  /** Original target minus everything actually consumed and everything skipped-and-gone. */
  need: NutritionAmounts;
}

/**
 * Nutrition actually consumed during one specific race-hour, derived from log
 * timestamps relative to race start. Used to avoid double-counting the hour
 * the runner is currently mid-way through: if they already ate part of what
 * hour N needed, the remaining need for hour N should reflect that, not the
 * full original target again.
 */
export function nutritionConsumedInHour(
  race: RaceConfig,
  foods: Food[],
  logs: ConsumptionLog[],
  hour: number
): NutritionAmounts {
  const raceStartMs = new Date(race.startDateTimeIso).getTime();
  const hourLogs = logs.filter((l) => {
    if (l.action === "skipped" || !l.foodId) return false;
    const elapsedHours = (new Date(l.timestampIso).getTime() - raceStartMs) / 3_600_000;
    return Math.floor(elapsedHours) === hour;
  });
  return sumNutrition(hourLogs.map((l) => nutritionForServings(foodById(foods, l.foodId), l.servingsConsumed)));
}

/**
 * Recompute what's still needed for each upcoming hour, given the targets the
 * runner already configured and what has actually been consumed so far.
 * This does NOT add extra amounts to "catch up" on a missed hour — it only
 * ever reports the arithmetic shortfall against hours that haven't happened
 * yet, and only subtracts consumption from the CURRENT (fromHour) hour, since
 * a future hour cannot yet have any logged consumption. Whether/how to
 * address a shortfall from an hour that's already fully passed is left to
 * the runner — this function never reaches backward past fromHour.
 */
export function remainingNeedsFromHour(
  race: RaceConfig,
  foods: Food[],
  logs: ConsumptionLog[],
  fromHour: number
): RemainingHourNeed[] {
  return race.hourlyTargets
    .filter((t) => t.hour >= fromHour)
    .sort((a, b) => a.hour - b.hour)
    .map((t) => {
      const consumedThisHour = t.hour === fromHour ? nutritionConsumedInHour(race, foods, logs, t.hour) : ZERO_NUTRITION;
      const rawNeed = subtractNutrition(t.targets, consumedThisHour);
      const need: NutritionAmounts = {
        carbsG: Math.max(0, rawNeed.carbsG),
        sodiumMg: Math.max(0, rawNeed.sodiumMg),
        kcal: Math.max(0, rawNeed.kcal),
        caffeineMg: Math.max(0, rawNeed.caffeineMg),
      };
      return { hour: t.hour, need };
    });
}

export interface SubstitutionSuggestion {
  hour: number;
  foodId: string;
  suggestedServings: number;
  /** Nutrition this suggested amount contributes. */
  contributes: NutritionAmounts;
}

export interface SubstitutionResult {
  suggestions: SubstitutionSuggestion[];
  /** True if remaining inventory cannot fully cover the remaining carb target for these hours. */
  shortfall: boolean;
  /** The gap that could not be covered (carbsG only is used for the shortfall flag; full vector reported for transparency). */
  shortfallAmount: NutritionAmounts;
}

/**
 * Greedy, deterministic substitution: for each upcoming hour (in order),
 * consume from remaining inventory (in the order provided) to try to hit
 * that hour's carb target, then move to the next hour with whatever
 * inventory is left. Greedy-by-hour-order is a deliberate, explainable
 * choice over something like linear programming: a runner mid-race needs to
 * understand *why* a suggestion was made, and "we used what's left, in bag
 * order, hour by hour" is easy to explain and to override.
 *
 * The carbohydrate target is used as the primary driver (carbs are what
 * most directly need continuous replacement); sodium/kcal/caffeine are
 * reported as whatever those chosen servings happen to contribute, not
 * separately optimized. This keeps the algorithm single-objective and easy
 * to reason about; a future iteration could make the driving nutrient
 * configurable.
 */
export function suggestSubstitutions(
  race: RaceConfig,
  foods: Food[],
  logs: ConsumptionLog[],
  fromHour: number
): SubstitutionResult {
  const inventory = remainingInventory(foods, logs);
  const needs = remainingNeedsFromHour(race, foods, logs, fromHour);
  const suggestions: SubstitutionSuggestion[] = [];
  let totalShortfallCarbs = 0;

  for (const { hour, need } of needs) {
    let carbsStillNeeded = need.carbsG;
    if (carbsStillNeeded <= 0) continue;

    for (const food of foods) {
      if (carbsStillNeeded <= 0) break;
      const available = inventory.get(food.id) ?? 0;
      if (available <= 0) continue;
      if (food.perServing.carbsG <= 0) continue;

      const servingsToFullyCover = carbsStillNeeded / food.perServing.carbsG;
      const servingsUsed = Math.min(available, servingsToFullyCover);
      if (servingsUsed <= 0) continue;

      // Round to nearest quarter-serving for something a tired runner can act on.
      const roundedServings = Math.round(servingsUsed * 4) / 4;
      if (roundedServings <= 0) continue;

      suggestions.push({
        hour,
        foodId: food.id,
        suggestedServings: roundedServings,
        contributes: scaleNutrition(food.perServing, roundedServings),
      });

      inventory.set(food.id, available - roundedServings);
      carbsStillNeeded -= roundedServings * food.perServing.carbsG;
    }

    if (carbsStillNeeded > 0) {
      totalShortfallCarbs += carbsStillNeeded;
    }
  }

  return {
    suggestions,
    shortfall: totalShortfallCarbs > 0,
    shortfallAmount: { ...ZERO_NUTRITION, carbsG: Math.round(totalShortfallCarbs * 10) / 10 },
  };
}
