/**
 * Calorie-based refuel suggestions.
 *
 * Pure and deterministic, like core/nutrition: no React, no timers, no
 * device access. Given how many calories the wearable says you've burned
 * and what you've eaten, it answers "should I eat now?" with a reason that
 * fits in one spoken sentence.
 *
 * The model: the gut can only absorb a fraction of what an ultrarunner burns
 * (commonly cited as roughly a third), so we aim to replace
 * `replacementRatio` of burned calories. The gap between that goal and what
 * you've eaten is your "fuel debt". When the debt is at least one serving of
 * your next planned food, it's time to eat it. Two guards stop nagging:
 * a minimum gap between fuelings, and an hourly intake cap.
 *
 * These are example defaults, not medical advice; all are user-editable.
 */

export interface RefuelSettings {
  /** Fraction of burned kcal to aim to replace (0–1). */
  replacementRatio: number;
  /** Don't prompt again sooner than this many minutes after eating. */
  minMinutesBetweenFuel: number;
  /** Don't prompt once this many kcal were eaten in the last 60 minutes. */
  maxKcalPerHour: number;
  /** Debt threshold to use when there's no planned food to size it by. */
  fallbackServingKcal: number;
  /** A gut symptom at or above this severity (1–5) pauses refuel prompts... */
  gutHoldSeverity: number;
  /** ...for this many minutes after it's logged. */
  gutHoldMinutes: number;
}

export const DEFAULT_REFUEL_SETTINGS: RefuelSettings = {
  replacementRatio: 0.35,
  minMinutesBetweenFuel: 20,
  maxKcalPerHour: 300,
  fallbackServingKcal: 100,
  gutHoldSeverity: 4,
  gutHoldMinutes: 30,
};

/** A gut symptom, on the activity clock. */
export interface GutMark {
  atMin: number;
  severity: number;
  /** Human-readable symptom, e.g. "nausea". */
  label: string;
}

/** One thing eaten, on the activity clock. */
export interface FuelEvent {
  atMin: number;
  kcal: number;
}

export interface RefuelInput {
  elapsedMin: number;
  kcalBurned: number;
  fuelEvents: FuelEvent[];
  /** kcal in one serving of the next planned food, if there is one. */
  nextServingKcal: number | null;
  /** Gut symptoms logged so far; a recent severe one pauses prompts. */
  gutMarks?: GutMark[];
  settings?: RefuelSettings;
}

export type RefuelStatus = "ok" | "soon" | "now" | "hold";

export interface RefuelAdvice {
  status: RefuelStatus;
  kcalEaten: number;
  /** kcal we aim to have replaced by now. */
  replacementGoal: number;
  /** replacementGoal − kcalEaten; negative means you're ahead. */
  fuelDebt: number;
  /** Debt level at which we say "now". */
  triggerKcal: number;
  minutesSinceLastFuel: number | null;
  kcalLastHour: number;
  /** One short sentence explaining the status, suitable for speech. */
  reason: string;
}

/** Fraction of `triggerKcal` at which status becomes "soon". */
const SOON_FRACTION = 0.6;

export function computeRefuelAdvice(input: RefuelInput): RefuelAdvice {
  const settings = input.settings ?? DEFAULT_REFUEL_SETTINGS;
  const past = input.fuelEvents.filter((e) => e.atMin <= input.elapsedMin);

  const kcalEaten = past.reduce((sum, e) => sum + e.kcal, 0);
  const replacementGoal = input.kcalBurned * settings.replacementRatio;
  const fuelDebt = replacementGoal - kcalEaten;
  const triggerKcal =
    input.nextServingKcal && input.nextServingKcal > 0 ? input.nextServingKcal : settings.fallbackServingKcal;

  const lastFuelMin = past.length ? Math.max(...past.map((e) => e.atMin)) : null;
  const minutesSinceLastFuel = lastFuelMin === null ? null : input.elapsedMin - lastFuelMin;
  const kcalLastHour = past
    .filter((e) => e.atMin > input.elapsedMin - 60)
    .reduce((sum, e) => sum + e.kcal, 0);

  const base = { kcalEaten, replacementGoal, fuelDebt, triggerKcal, minutesSinceLastFuel, kcalLastHour };
  const debt = Math.round(fuelDebt);

  if (fuelDebt < triggerKcal * SOON_FRACTION) {
    return {
      ...base,
      status: "ok",
      reason:
        debt === 0
          ? "You're right on your fuel goal."
          : fuelDebt < 0
          ? `You're ahead on fuel by ${Math.abs(debt)} calories.`
          : `You're ${debt} calories behind your goal. No need to eat yet.`,
    };
  }

  const recentSevere = (input.gutMarks ?? [])
    .filter(
      (g) =>
        g.severity >= settings.gutHoldSeverity &&
        g.atMin <= input.elapsedMin &&
        input.elapsedMin - g.atMin < settings.gutHoldMinutes
    )
    .sort((a, b) => b.atMin - a.atMin)[0];
  if (recentSevere) {
    const ago = Math.round(input.elapsedMin - recentSevere.atMin);
    return {
      ...base,
      status: "hold",
      reason: `You reported ${recentSevere.label} ${ago} minute${ago === 1 ? "" : "s"} ago, so I'm pausing fuel reminders. Small sips if you can.`,
    };
  }

  if (kcalLastHour >= settings.maxKcalPerHour) {
    return {
      ...base,
      status: "hold",
      reason: `You've had ${Math.round(kcalLastHour)} calories in the last hour, so give your gut time before eating more.`,
    };
  }

  if (minutesSinceLastFuel !== null && minutesSinceLastFuel < settings.minMinutesBetweenFuel) {
    return {
      ...base,
      status: "hold",
      reason: `You ate ${Math.round(minutesSinceLastFuel)} minutes ago. Wait a little before the next one.`,
    };
  }

  if (fuelDebt >= triggerKcal) {
    return { ...base, status: "now", reason: `You're ${debt} calories behind. Time to refuel.` };
  }

  return { ...base, status: "soon", reason: `You're ${debt} calories behind. Plan to eat soon.` };
}
