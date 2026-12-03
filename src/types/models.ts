/**
 * Core domain types for SoloCrew.
 *
 * Design decision: "planned" and "actual" are always separate object graphs.
 * We never mutate a planned item to reflect what actually happened — instead
 * we create a ConsumptionLog entry that references the planned item (or
 * stands alone, for unplanned food). This keeps the deterministic math in
 * core/nutrition honest: it can always answer "what did we plan?" and
 * "what really happened?" as two independent questions.
 */

// ---------- Units ----------
// All nutrition quantities are stored as absolute amounts in these units.
// A "serving" is a property of a Food (see servingSize), not a unit of the
// totals — totals are always in grams/mg/kcal so partial servings don't
// require re-deriving a unit at read time.
export type GramsCarbs = number; // grams of carbohydrate
export type MilligramsSodium = number; // mg of sodium
export type Kcal = number; // kilocalories
export type MilligramsCaffeine = number; // mg of caffeine

export interface NutritionAmounts {
  carbsG: GramsCarbs;
  sodiumMg: MilligramsSodium;
  kcal: Kcal;
  caffeineMg: MilligramsCaffeine;
}

export const ZERO_NUTRITION: NutritionAmounts = {
  carbsG: 0,
  sodiumMg: 0,
  kcal: 0,
  caffeineMg: 0,
};

// ---------- Race setup ----------
export interface HourlyTarget {
  /** Hour index into the race, 0-based (hour 0 = start..60min). */
  hour: number;
  targets: NutritionAmounts;
}

export interface RaceConfig {
  id: string;
  name: string;
  /** ISO 8601 date-time string for race start. */
  startDateTimeIso: string;
  /** Expected total duration of the race, in hours (may be fractional). */
  expectedDurationHours: number;
  /**
   * Hourly targets, one per hour of the race (ceil(expectedDurationHours)).
   * Editable per-hour so a runner can front-load carbs early and taper late,
   * for example.
   */
  hourlyTargets: HourlyTarget[];
  createdAtIso: string;
  updatedAtIso: string;
}

// ---------- Food inventory ----------
export interface Food {
  id: string;
  name: string;
  /** True for foods the runner typed in themselves rather than from a preset list. */
  isCustom: boolean;
  /** Human-readable description of one serving, e.g. "1 gel (32g)". */
  servingDescription: string;
  /** Nutrition amounts for exactly ONE serving as described above. */
  perServing: NutritionAmounts;
  /**
   * How many servings the runner is carrying in total, across all locations,
   * before any are assigned to bags. Fractional servings are allowed
   * (e.g. 0.5 for half a banana).
   */
  totalServingsAvailable: number;
}

// ---------- Fueling plan ----------
export interface DropBagLocation {
  id: string;
  name: string; // e.g. "Start", "Mile 26 Aid Station", "Drop Bag A"
}

export interface FuelingBag {
  id: string;
  /** Which hour of the race this bag is intended to cover. */
  hour: number;
  locationId: string;
  items: PlannedItem[];
}

export interface PlannedItem {
  id: string;
  foodId: string;
  /** Number of servings planned, may be fractional (e.g. 1.5). */
  servings: number;
}

// ---------- Actual consumption ----------
export type ConsumptionAction = "eaten" | "skipped" | "substituted";

export interface ConsumptionLog {
  id: string;
  /** The planned item this log corresponds to, if any (null = unplanned food). */
  plannedItemId: string | null;
  /** The food actually eaten (may differ from the planned item's food). */
  foodId: string | null;
  /** Servings actually consumed. 0 servings + action "skipped" records a skip. */
  servingsConsumed: number;
  action: ConsumptionAction;
  timestampIso: string;
  /** Free-text note, e.g. "ate orange slices instead of gel". */
  note?: string;
}

// ---------- Gut response tracking ----------
export type GutSymptomType = "nausea" | "bloating" | "cramps" | "difficulty_eating";
export type GutSeverity = 1 | 2 | 3 | 4 | 5;

export interface GutEvent {
  id: string;
  symptomType: GutSymptomType;
  severity: GutSeverity;
  timestampIso: string;
  note?: string;
}

// ---------- Aggregate "race session" ----------
// One race + its inventory + plan + logs, persisted as a unit.
export interface RaceSession {
  race: RaceConfig;
  foods: Food[];
  locations: DropBagLocation[];
  bags: FuelingBag[];
  consumptionLogs: ConsumptionLog[];
  gutEvents: GutEvent[];
}
