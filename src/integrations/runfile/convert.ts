/**
 * Turns a run from a watch file into the same shapes the mock watch produces, so
 * the Summary renders a real run with no special cases. Pure, unit-tested.
 *
 * Run files report total calories but not calories over time, so we spread
 * the total along the run in proportion to distance covered (for running,
 * energy cost tracks distance closely). Without a distance stream we spread
 * it evenly over time.
 */
import type { WearableSample } from "../../wearable/types";
import type { ConsumptionLog, Food, GutEvent } from "../../types/models";
import type { RunActivity, RunStreams } from "./types";

/** Rough running cost when the file has no calorie figure: ~1 kcal per kg per km. */
const FALLBACK_KCAL_PER_KM = 70;
/** Keep one sample per this many seconds; plenty for hourly charts. */
const SAMPLE_EVERY_S = 60;

export function estimatedCalories(activity: RunActivity): { kcal: number; estimated: boolean } {
  if (activity.calories && activity.calories > 0) return { kcal: activity.calories, estimated: false };
  return { kcal: (activity.distance / 1000) * FALLBACK_KCAL_PER_KM, estimated: true };
}

export function activityToSamples(activity: RunActivity, streams: RunStreams): WearableSample[] {
  const { kcal } = estimatedCalories(activity);
  const totalKm = activity.distance / 1000;
  const time = streams.time;

  if (!time || time.length < 2) {
    // No streams: a straight line from start to finish.
    const end = activity.elapsedTime / 60;
    return [
      { elapsedMin: 0, kcalBurned: 0, heartRateBpm: activity.averageHeartrate, distanceKm: 0 },
      { elapsedMin: end, kcalBurned: kcal, heartRateBpm: activity.averageHeartrate, distanceKm: totalKm },
    ];
  }

  const lastT = time[time.length - 1] || 1;
  const dist = streams.distance;
  const lastD = dist ? dist[dist.length - 1] || 1 : 1;
  const samples: WearableSample[] = [];
  let nextT = 0;

  for (let i = 0; i < time.length; i++) {
    const isLast = i === time.length - 1;
    if (time[i] < nextT && !isLast) continue;
    nextT = time[i] + SAMPLE_EVERY_S;
    const share = dist ? dist[i] / lastD : time[i] / lastT;
    samples.push({
      elapsedMin: time[i] / 60,
      kcalBurned: kcal * share,
      heartRateBpm: streams.heartrate?.[i] ?? null,
      distanceKm: dist ? dist[i] / 1000 : totalKm * share,
    });
  }
  return samples;
}

export interface AlignedEvents {
  fuelEvents: { atMin: number; kcal: number; label: string }[];
  gutMarks: { atMin: number; severity: number; label: string }[];
}

/**
 * Places SoloCrew's food and gut logs (wall-clock timestamps) on the run
 * activity's clock, keeping only those logged during the activity.
 */
export function alignLogsToActivity(
  activity: RunActivity,
  logs: ConsumptionLog[],
  foods: Food[],
  gutEvents: GutEvent[],
  symptomLabel: (type: GutEvent["symptomType"]) => string
): AlignedEvents {
  const startMs = new Date(activity.startDate).getTime();
  const endMin = activity.elapsedTime / 60;
  const toMin = (iso: string) => (new Date(iso).getTime() - startMs) / 60000;
  const inside = (m: number) => m >= 0 && m <= endMin;

  const fuelEvents = logs
    .filter((l) => l.action !== "skipped" && l.foodId)
    .map((l) => {
      const food = foods.find((f) => f.id === l.foodId);
      return {
        atMin: toMin(l.timestampIso),
        kcal: (food?.perServing.kcal ?? 0) * l.servingsConsumed,
        label: food ? food.name : "Unknown food",
      };
    })
    .filter((e) => inside(e.atMin))
    .sort((a, b) => a.atMin - b.atMin);

  const gutMarks = gutEvents
    .map((g) => ({ atMin: toMin(g.timestampIso), severity: g.severity, label: symptomLabel(g.symptomType).toLowerCase() }))
    .filter((g) => inside(g.atMin))
    .sort((a, b) => a.atMin - b.atMin);

  return { fuelEvents, gutMarks };
}
