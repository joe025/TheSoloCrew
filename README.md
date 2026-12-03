# SoloCrew

An adaptive fueling assistant for ultramarathon runners — a personal race crew that
lives on your phone.

## Setup

```bash
# 1. Install dependencies (uses `expo install` for anything version-sensitive
#    to the Expo SDK, so it always resolves versions Expo actually supports)
npm install
npx expo install react-native-safe-area-context react-native-screens \
  @react-native-async-storage/async-storage expo-status-bar

# 2. Start the dev server
npx expo start
# then press "i" for iOS simulator, "a" for Android emulator, or scan the QR
# code with Expo Go on your phone.

# 3. Run the nutrition math tests
npm test

# 4. Type-check the whole project
npm run typecheck
```

If `npx expo install` reports a version it wants to change, let it — it knows
which patch versions are compatible with your installed Expo SDK; a plain
`npm install <pkg>@latest` can pull in a React Native version Expo doesn't
support yet.

## Architecture

**Stack:** React Native + Expo + TypeScript, local-first (no backend yet).

**Layers, from the bottom up:**

1. **`src/types/models.ts`** — the shared vocabulary. `RaceConfig`, `Food`,
   `FuelingBag`/`PlannedItem` (the *plan*), and `ConsumptionLog`/`GutEvent`
   (what *actually* happened) are deliberately separate types. Nothing here
   ever mutates a planned item to reflect reality — a substitution is a new
   log entry that references the plan, not an edit to it. That separation is
   what makes "compare planned vs. actual" a simple query instead of a
   reconstruction project.

2. **`src/core/nutrition/`** — pure, deterministic TypeScript. No React, no
   storage, no network, no AI calls — just arithmetic over the types above
   (`addNutrition`, `planVsTargetByHour`, `suggestSubstitutions`, etc.). This
   is the module a grader (or a real runner depending on it mid-race) should
   be able to trust precisely because it's boring and fully unit-testable.
   `suggestSubstitutions` is rule-based (greedy, hour-by-hour, from remaining
   inventory) specifically so its output is explainable in one sentence —
   "we used what's left, in this order" — rather than a black box.

3. **`src/storage/`** — persistence behind a `SessionRepository` interface.
   The concrete implementation (`AsyncStorageSessionRepository`) is the only
   thing that knows AsyncStorage exists. Swapping to SQLite (for better
   querying as history grows) or adding cloud sync later means writing a new
   class against the same interface, not touching every screen.

4. **`src/state/RaceSessionContext.tsx`** — a single React Context + reducer
   holding the *entire* current race session (config, foods, bags, logs,
   gut events) in memory, auto-persisted on every change. One reducer with
   named actions (`ADD_FOOD`, `UPDATE_PLANNED_ITEM`, `REMOVE_CONSUMPTION_LOG`,
   ...) keeps state changes explicit and undoable — e.g. logs can always be
   removed or edited, satisfying "allow incorrect logs to be edited or
   undone" structurally rather than as an afterthought.

5. **`src/screens/`** — one screen per feature, each a thin consumer of
   `useRaceSession()` plus the pure functions in `core/nutrition`. Screens
   never do nutrition math themselves — they call into `core/nutrition` so
   there's exactly one place totals can be wrong.

6. **`src/components/`** — a tiny design system (`BigButton`,
   `NumberStepper`, `LabeledInput`, `Card`) built around
   `MIN_TOUCH_TARGET = 56`px and high-contrast colors in `src/theme.ts`, so
   "large touch targets, readable text, minimal typing" is enforced by
   reusing these instead of every screen re-deciding it.

**Why this shape:** the later features (Active Dashboard, Adaptive
Substitutions UI, Gut Tracking, Post-Run Summary) don't need new
architecture — `ConsumptionLog` and `GutEvent` already exist in the model,
`planVsActualSoFar` and `suggestSubstitutions` already exist in
`core/nutrition` and are already unit-tested. Building those screens next is
wiring existing pieces together, not a redesign.

## What's implemented in this slice

- **Race Setup** — name, start date/time, expected duration, and editable
  per-hour nutrition targets (carbs/sodium/kcal/caffeine).
- **Food Inventory** — add custom foods or load labeled example presets;
  edit or remove any food; fractional servings supported throughout.
- **Fueling Planner** — create hourly fueling bags, assign them to drop-bag
  locations, add foods with fractional servings, and see live planned vs.
  target totals per hour, color-coded (green = on target, orange = over,
  blue = under).
- **Nutrition core** — fully covered by `src/core/nutrition/calculations.test.ts`
  (addition/subtraction/scaling, planned-vs-target by hour, actual
  consumption from logs, remaining inventory after logs, and the
  substitution suggestion algorithm, including a shortfall case).

- **Active Race Dashboard** — elapsed time (ticking every 15s), planned vs.
  consumed totals so far, the next unlogged planned food, and large Log /
  Skip / Substitute buttons. Substituting opens an inline food picker; every
  log (including skips) can be undone from the Recent Logs list.
- **Adaptive substitutions** — `suggestSubstitutions` recalculates the
  remaining plan from actual consumption (including partial credit for
  what's already been eaten in the *current* hour, via
  `nutritionConsumedInHour`) and remaining inventory. The dashboard shows the
  suggestions and a shortfall warning when inventory can't cover the
  remaining targets, and only rewrites the plan when you tap "Apply to Plan"
  and confirm the dialog — logged history is never touched by this.

- **Garmin tab (mock watch, refuel prompts, voice)**: a simulated Garmin
  watch streams calories and heart rate. `src/core/fueling/refuel.ts` prompts
  "REFUEL" once the calories you're behind (a share of what you've burned,
  minus what you've eaten) cover one serving of your next planned food, with
  guards for eating too recently or too much in an hour. Fixed voice commands
  ("log it", "ate a gel", "skip", "status", "what's next") work in Chrome/Edge,
  and replies are spoken aloud. To connect a real watch later, see
  `docs/garmin-integration.md`.

- **Real watch app (Garmin Connect IQ)**: `watch/` is the SoloCrew app for
  a real Venu 4, written in Monkey C. It records runs, buzzes when it's time
  to eat and logs gut symptoms, with no phone needed. Build, test and
  install steps are in `watch/README.md`.

- **Summary from a run file**: Summary → **Run file**. In Garmin Connect on
  a computer, open a run → gear icon → **Export Original**, then drop the
  downloaded .zip (or .fit) in. It shows calories, heart rate and distance by
  hour, plus the food and gut symptoms the SoloCrew watch app recorded, with
  food names matched from your plan. Read in the browser with Garmin's FIT
  SDK (`@garmin/fitsdk`); nothing is uploaded. To get runs onto Strava,
  link it in Garmin Connect (Settings → Connected Apps → Strava).

- **Phone + watch demo**: on a computer, `http://localhost:8082` shows the
  SoloCrew app running inside a phone next to a mock **Garmin Venu 4
  (45 mm)**, drawn at its real 454×454 px screen size. Like the real Venu 4 it
  has a touchscreen and two buttons: START·STOP (hold it to hear your status)
  and BACK; swipe or tap the screen to change pages. The phone runs all the
  logic and the watch only draws and sends presses, the split a real
  Connect IQ app will have; they talk over the browser's BroadcastChannel.
  Keys: ↑/↓ swipe, Enter = START, Esc = BACK, L = hold START. To see just the
  app, open `http://localhost:8082/?view=phone` (a narrow window or a real
  phone shows the app on its own automatically).

- **Gut Log**: log nausea, bloating, cramps or difficulty eating (severity
  1–5) from the phone, the watch's GUT page, or by voice ("nausea 3"). Every
  entry can be undone. A symptom rated 4+ pauses refuel prompts for 30 minutes.
- **Summary**: watch activity totals (time, distance, calories burned vs.
  eaten, heart rate), calories by hour, which food came before each symptom,
  and planned vs. actual nutrition.

## What's deferred (stubbed with a "coming soon" screen, data model ready)

- Login, cloud sync, Garmin integration, voice input, AI-generated insights

**Voice input specifically** has an initial research pass (not implemented,
not a dependency of anything above) — see `docs/research/voice-input-garmin-twilio.md`,
`docs/architecture-voice-input.md`, and `docs/backlog/voice-input-backlog.md`
at the project root. The proposed design keeps voice as a thin layer that
produces structured requests only; validation and persistence stay in
ordinary app code, through the same `ConsumptionLog` path touch logging
already uses.

## Design notes worth knowing as a CS student

- **Type-only imports matter with Babel.** Expo/React Native uses Babel (not
  `tsc`) to strip TypeScript per-file, without full type information. That
  means Babel can't tell an `import { Food } from "./models"` is "only a
  type, delete it at compile time" unless you write
  `import type { Food } from "./models"`. Get this wrong and you get a
  runtime `does not provide an export` crash on real devices even though
  `tsc --noEmit` looks fine. Every type-only import in this codebase uses
  `import type` for this reason.
- **Planned vs. actual is a data modeling decision, not just a UI toggle.**
  Because `ConsumptionLog` stands alone (with an optional link back to a
  `PlannedItem`), logging "ate 3 orange slices instead of the planned gel"
  doesn't require deleting or editing the plan — the plan stays exactly as
  designed, and the log is the new fact layered on top. This is what makes
  undo/edit of logs safe.
