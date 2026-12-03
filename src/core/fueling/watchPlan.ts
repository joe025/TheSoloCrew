/**
 * Turns the fueling plan into a short "plan code" the Garmin watch app can
 * read, e.g. "2 Gel:200;Bar:250". You paste it into SoloCrew's settings in
 * the Garmin Connect phone app, and the watch works through the list in
 * order. (A live phone ↔ watch link needs the native Connect IQ Mobile SDK;
 * this works today with no extra software.)
 *
 * Format: entries separated by ";", each "label:kcal". Labels never contain
 * ":" or ";". The watch's parser is watch/source/Plan.mc; keep them in step.
 */
import type { ConsumptionLog, FuelingBag, Food } from "../../types/models";
import { plannedItemQueue } from "../nutrition/calculations";

/** Longest label that fits on the watch's NEXT FUEL page. */
export const WATCH_LABEL_MAX = 16;
/** Garmin Connect text settings are short; stay well inside the limit. */
export const WATCH_PLAN_MAX_CHARS = 480;

export interface WatchPlanEntry {
  label: string;
  kcal: number;
}

export interface WatchPlan {
  entries: WatchPlanEntry[];
  code: string;
  /** Planned items left out because the code would be too long. */
  dropped: number;
}

function formatServings(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "");
}

export function watchLabel(servings: number, foodName: string): string {
  const name = foodName.replace(/[:;]/g, " ").replace(/\s+/g, " ").trim();
  const label = servings === 1 ? name : `${formatServings(servings)} ${name}`;
  // Plain cut: Garmin's fonts may not include "…".
  return label.slice(0, WATCH_LABEL_MAX).trimEnd();
}

/**
 * Plan entries in race order. Pass `logs` to leave out items already eaten
 * or skipped (useful when re-sending mid-race); omit them for a fresh start.
 */
export function buildWatchPlan(bags: FuelingBag[], foods: Food[], logs: ConsumptionLog[] = []): WatchPlan {
  const entries: WatchPlanEntry[] = [];
  for (const item of plannedItemQueue(bags, logs)) {
    if (item.resolved) continue;
    const food = foods.find((f) => f.id === item.foodId);
    if (!food) continue;
    entries.push({ label: watchLabel(item.servings, food.name), kcal: Math.round(food.perServing.kcal * item.servings) });
  }

  const parts: string[] = [];
  let length = 0;
  for (const e of entries) {
    const part = `${e.label}:${e.kcal}`;
    const added = part.length + (parts.length ? 1 : 0);
    if (length + added > WATCH_PLAN_MAX_CHARS) break;
    parts.push(part);
    length += added;
  }
  return { entries: entries.slice(0, parts.length), code: parts.join(";"), dropped: entries.length - parts.length };
}
