/**
 * Fixed voice commands. Pure: turns a transcript into a structured intent.
 *
 * Voice is deliberately a thin layer — it never writes data itself. The
 * screen turns an intent into the same ConsumptionLog a button tap would
 * create, so validation, undo and persistence stay in one place.
 *
 * Works fully offline: no network or AI needed to understand a command.
 */
import type { Food, GutSymptomType, GutSeverity } from "../../types/models";

export type VoiceIntent =
  | { kind: "log_next" }
  | { kind: "log_food"; foodId: string; foodName: string }
  | { kind: "skip_next" }
  | { kind: "log_gut"; symptom: GutSymptomType; severity: GutSeverity }
  | { kind: "status" }
  | { kind: "next" }
  | { kind: "help" }
  | { kind: "unknown"; transcript: string };

/** Phrases shown in the UI so runners know what they can say. */
export const COMMAND_EXAMPLES = [
  "“Log it” or “Ate it”: log the next planned food",
  "“Ate a gel”: log a specific food from your inventory",
  "“Skip”: skip the next planned food",
  "“Status” or “How am I doing?”: calories burned vs. eaten",
  "“What's next?”: hear the next planned food",
  "“Nausea 3”, “bad cramps”, “bloated”, “can't eat”: log a gut symptom (1–5)",
  "“Help”: hear the command list",
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const LOG_WORDS = /\b(log|logged|ate|eat|eaten|had|took|take|drank|finished)\b/;
const SKIP_WORDS = /\b(skip|skipped|pass|no thanks|not now)\b/;
const STATUS_WORDS = /\b(status|how am i doing|how'm i doing|calories|burned|burnt|fuel debt|update)\b/;
const NEXT_WORDS = /\b(what's next|whats next|what is next|next up|next food|what do i eat)\b/;
const HELP_WORDS = /\b(help|commands|what can i say)\b/;

/** Words that carry no food meaning, removed before matching a food name. */
const FILLER = new Set(["a", "an", "the", "my", "one", "some", "it", "that", "this", "of", "just", "i", "ve", "i've", "please"]);

function singular(word: string): string {
  return word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
}

/**
 * Finds the inventory food whose name best matches the words spoken, or
 * null if nothing matches well. Scores by how many of the spoken words
 * appear in the food's name.
 */
export function matchFood(spoken: string, foods: Food[]): Food | null {
  const words = normalize(spoken)
    .split(" ")
    .filter((w) => w && !FILLER.has(w) && !LOG_WORDS.test(w))
    .map(singular);
  if (words.length === 0) return null;

  let best: Food | null = null;
  let bestScore = 0;
  for (const food of foods) {
    const nameWords = normalize(food.name).split(" ").map(singular);
    const score = words.filter((w) => nameWords.includes(w)).length;
    if (score > bestScore) {
      best = food;
      bestScore = score;
    }
  }
  return best;
}

const GUT_PATTERNS: [GutSymptomType, RegExp][] = [
  // "can't eat" must be checked before the log words, which include "eat".
  ["difficulty_eating", /\b(can't eat|cant eat|cannot eat|can't get (food|anything) down|no appetite|difficulty eating|hard to eat)\b/],
  ["nausea", /\b(nausea|nauseous|nauseated|queasy|sick to my stomach|feel sick|feeling sick|throw up|throwing up|vomit|vomiting|puke)\b/],
  ["bloating", /\b(bloat|bloated|bloating|full stomach|stomach full|gassy)\b/],
  ["cramps", /\b(cramp|cramps|cramping|stomach ache|stomachache|side stitch|stitch)\b/],
];

const SEVERITY_WORDS: [GutSeverity, RegExp][] = [
  [5, /\b(five|terrible|awful|extreme|very bad|really bad|worst)\b/],
  [4, /\b(four|bad|severe|strong)\b/],
  [3, /\b(three|moderate|medium|some)\b/],
  [2, /\b(two|mild|slight|slightly|little)\b/],
  [1, /\b(one|barely|tiny)\b/],
];

/** Severity 1–5 from a digit or word; defaults to 3 (moderate). */
export function parseSeverity(text: string): GutSeverity {
  const digit = text.match(/\b([1-5])\b/);
  if (digit) return Number(digit[1]) as GutSeverity;
  for (const [level, re] of SEVERITY_WORDS) if (re.test(text)) return level;
  return 3;
}

export function parseVoiceCommand(transcript: string, foods: Food[]): VoiceIntent {
  const t = normalize(transcript);
  if (!t) return { kind: "unknown", transcript };

  if (HELP_WORDS.test(t)) return { kind: "help" };

  for (const [symptom, re] of GUT_PATTERNS) {
    if (re.test(t)) return { kind: "log_gut", symptom, severity: parseSeverity(t) };
  }
  if (SKIP_WORDS.test(t)) return { kind: "skip_next" };
  if (NEXT_WORDS.test(t)) return { kind: "next" };

  if (LOG_WORDS.test(t)) {
    const food = matchFood(t, foods);
    return food ? { kind: "log_food", foodId: food.id, foodName: food.name } : { kind: "log_next" };
  }

  if (STATUS_WORDS.test(t)) return { kind: "status" };

  return { kind: "unknown", transcript };
}
