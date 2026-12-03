/**
 * Post-run numbers from a watch activity. Pure, unit-tested.
 */
import type { WearableSample } from "../../wearable/types";
import type { FuelEvent } from "./refuel";

/** Cumulative kcal at `min`, linearly interpolated between samples. */
export function kcalAt(samples: WearableSample[], min: number): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a.elapsedMin - b.elapsedMin);
  if (min <= sorted[0].elapsedMin) return min <= 0 ? 0 : sorted[0].kcalBurned * (min / sorted[0].elapsedMin || 0);
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1];
    const b = sorted[i];
    if (min <= b.elapsedMin) {
      const t = (min - a.elapsedMin) / (b.elapsedMin - a.elapsedMin || 1);
      return a.kcalBurned + t * (b.kcalBurned - a.kcalBurned);
    }
  }
  return sorted[sorted.length - 1].kcalBurned;
}

export interface HourBucket {
  /** 0-based hour of the activity. */
  hour: number;
  /** Minutes of this hour actually covered (60 except the last). */
  minutes: number;
  burned: number;
  eaten: number;
}

/** Calories burned and eaten in each hour of the activity so far. */
export function caloriesByHour(samples: WearableSample[], fuelEvents: FuelEvent[]): HourBucket[] {
  if (samples.length === 0) return [];
  const end = Math.max(...samples.map((s) => s.elapsedMin));
  if (end <= 0) return [];
  const hours = Math.ceil(end / 60);
  return Array.from({ length: hours }, (_, hour) => {
    const from = hour * 60;
    const to = Math.min(end, from + 60);
    return {
      hour,
      minutes: to - from,
      burned: kcalAt(samples, to) - kcalAt(samples, from),
      eaten: fuelEvents.filter((e) => e.atMin >= from && (e.atMin < to || (to === end && e.atMin <= end))).reduce((s, e) => s + e.kcal, 0),
    };
  });
}

export interface HeartRateStats {
  avg: number | null;
  max: number | null;
}

export function heartRateStats(samples: WearableSample[]): HeartRateStats {
  const hrs = samples.map((s) => s.heartRateBpm).filter((h): h is number => typeof h === "number");
  if (hrs.length === 0) return { avg: null, max: null };
  return { avg: Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length), max: Math.max(...hrs) };
}
