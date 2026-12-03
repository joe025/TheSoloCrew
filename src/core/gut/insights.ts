/**
 * Gut symptom labels and post-run gut insights. Pure, like core/nutrition.
 *
 * The insight is deliberately simple and explainable: for each symptom,
 * name the food eaten most recently before it (within a window). It reports
 * timing only and never claims a food *caused* a symptom.
 */
import type { GutSymptomType } from "../../types/models";

export const GUT_SYMPTOMS: { type: GutSymptomType; label: string; short: string }[] = [
  { type: "nausea", label: "Nausea", short: "NAUSEA" },
  { type: "bloating", label: "Bloating", short: "BLOATING" },
  { type: "cramps", label: "Cramps", short: "CRAMPS" },
  { type: "difficulty_eating", label: "Difficulty eating", short: "CAN'T EAT" },
];

export const SEVERITY_LABELS: Record<number, string> = {
  1: "Barely",
  2: "Mild",
  3: "Moderate",
  4: "Bad",
  5: "Severe",
};

export function symptomLabel(type: GutSymptomType): string {
  return GUT_SYMPTOMS.find((s) => s.type === type)?.label ?? type;
}

export interface TimedFuel {
  atMin: number;
  label: string;
}

export interface TimedGut {
  atMin: number;
  label: string;
  severity: number;
}

export interface GutFoodLink {
  gut: TimedGut;
  /** Most recent food eaten within the window before the symptom, if any. */
  food: TimedFuel | null;
  minutesAfter: number | null;
}

/** Default look-back window: symptoms often follow food within ~45 minutes. */
export const GUT_LINK_WINDOW_MIN = 45;

export function linkGutToFood(
  fuel: TimedFuel[],
  gut: TimedGut[],
  windowMin: number = GUT_LINK_WINDOW_MIN
): GutFoodLink[] {
  return [...gut]
    .sort((a, b) => a.atMin - b.atMin)
    .map((g) => {
      const before = fuel
        .filter((f) => f.atMin <= g.atMin && g.atMin - f.atMin <= windowMin)
        .sort((a, b) => b.atMin - a.atMin)[0];
      return before
        ? { gut: g, food: before, minutesAfter: Math.round(g.atMin - before.atMin) }
        : { gut: g, food: null, minutesAfter: null };
    });
}

/**
 * Foods that preceded two or more symptoms, most frequent first. Useful as
 * "maybe test this one in training" hints, not conclusions.
 */
export function repeatSuspects(links: GutFoodLink[]): { label: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const l of links) if (l.food) counts.set(l.food.label, (counts.get(l.food.label) ?? 0) + 1);
  return [...counts.entries()]
    .filter(([, c]) => c >= 2)
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}
