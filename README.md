# SoloCrew

An adaptive fueling assistant for triathlon athletes and ultramarathon runners — a personal race crew that
lives on your phone.
## 09/11/26
This week, I focused on defining SoloCrew’s core problem: helping endurance athletes follow and adjust their fueling plans during long activities. I began researching carbohydrate intake guidelines, glucose and fructose absorption, GI distress, and gut training. I also reviewed existing fueling applications and began outlining the project’s functional requirements and minimum viable product.
## 09/18/26
I focused on SoloCrew’s system design, including the technology stack, overall architecture, and database structure. I worked on defining how races, foods, drop bags, and fueling events will be represented, along with the requirements for tracking carbohydrates, sodium, fluids, and calories. I also began outlining the application’s screens and user flow to prepare for implementing the fueling plan prototype.
## 09/25/26
This week, I focused on refining the requirements and scope of SoloCrew, my race-fueling application. I clarified how the phone app and Garmin component would work together: the runner would enter their profile, race details, and available foods, then organize those foods into numbered bags. During the race, the watch would use race progress to display reminders for specific bags. I narrowed the first version to whole-bag tracking, with individual food tracking, nutrition-label scanning, and voice input planned as possible future features. I also began investigating Garmin’s development tools and limitations. One unresolved question is whether SoloCrew should run as a data field within Garmin’s existing running activity or as a standalone watch app. Direct access to the watch microphone has not yet been confirmed.
## 10/02/26
This week, I presented SoloCrew's problem, scope, and planned design, and began implementing the phone app prototype in React Native, Expo, and TypeScript. I built the initial project structure, including a Race Setup screen where the runner enters race details and a shared race session state that holds the plan during a race. I also added default hourly fueling targets for carbohydrates, sodium, and calories based on race duration, which the runner can edit for each hour. These values are example starting points, not medical advice. On the Garmin side, I decided to build SoloCrew as a standalone Connect IQ watch app rather than a data field, since I won't carry a phone during races. I am still investigating the watch's limitations for displaying bag reminders from race progress, and whether the microphone can be accessed directly.
## 10/09/26
This week, I focused on building the core data and nutrition logic for the phone app. I added the Food Inventory screen, where the runner enters each food's carbohydrates, sodium, calories, and caffeine per serving, along with how many servings they have. I also added a set of example foods for testing. I then refactored the project structure so that all nutrition calculations live in plain TypeScript functions, separate from the screens, which makes them easy to unit test. In the same refactor, I moved storage behind a single interface so a race plan is saved locally and survives closing the app. Finally, I created a small set of large, high-contrast buttons and inputs designed for use while running.
## 10/23/26
This week, I built the Fueling Planner, where the runner sorts their foods into numbered bags and the app compares each hour of the plan against their hourly targets. I started on rule-based substitution suggestions that fill gaps from the remaining inventory. On the Garmin side, I set up the Connect IQ developer tools and compared several watches, including the Forerunner 965 and Fenix 7, for screen size, buttons and touch support. I also sketched different watch screen layouts for showing reminders. None of these were final, and I didn't pick a watch or a design yet.
## 10/30/26
This week, I finished the substitution suggestions and began the Race Day dashboard. It shows the next bag due and lets the runner log each item as eaten, substituted or skipped, with every entry editable or undoable. I also looked into publishing SoloCrew on the app stores. Because it's a health and fitness app, the stores require detailed disclosures and review around user data. SoloCrew doesn't collect or send any data, but the process still wasn't worth it for this project, so I'll keep it as a web and Expo app. During the week I came down with the flu, so the dashboard was left partly finished.
## 11/06/26
I was sick with the flu for most of this week and missed Sprint 2. The only project work I did was reading Garmin's documentation, where I confirmed that third-party watch apps cannot use the watch's microphone. Because of that, any voice features will run on the phone, and the watch will handle buttons and alerts. My plan is to finish the Race Day dashboard and Gut Log first when I'm back, then catch up on the watch work.
## 11/13/26
This week, I caught up on the work from Sprint 2. I finished the Race Day dashboard and unit-tested its logging and plan-versus-actual calculations. I also built the Gut Log, which records nausea, bloating, cramps or difficulty eating with a severity from 1 to 5. Then I replaced time-based bag reminders with calorie-based refuel prompts. The refuel engine compares calories burned with calories eaten and prompts the runner once they fall a serving behind their goal. It holds back prompts after eating, at an hourly limit, or after a severe gut symptom. To test it without hardware, I built a simulated watch inside the web prototype.
## 11/20/26
This week, I made the simulated watch realistic and built the post-run Summary. I chose the Garmin Venu 4 (45 mm) and drew it at its real 454×454 pixel screen size with its two buttons. On a computer, the phone app and the watch now appear side by side, linked so the phone runs the logic and the watch displays it. I added spoken status updates and simple voice commands such as "nausea 3." The Summary shows calories burned versus eaten by hour, heart rate, and which food came before each gut symptom. I also began connecting Strava for real runs and started the real Connect IQ watch app in Monkey C.
## 11/27/26
_Thanksgiving Break - No status needed_
## 12/04/26
After Thanksgiving break, I added a short plan code that the phone app produces and the watch loads through its settings, so the runner's own foods appear on the watch. I tested the full flow on my Venu 4: loading the plan, logging food and gut symptoms during a run, then importing the run into the Summary. Finally, I removed the unused Strava code, cleaned up the documentation, and published the project to a private GitHub repository.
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

## What I Plan on Doing Next

- Login, cloud sync, Garmin integration, voice input, AI-generated insights

**Voice input specifically** has an initial research pass (not implemented,
not a dependency of anything above) — see `docs/research/voice-input-garmin-twilio.md`,
`docs/architecture-voice-input.md`, and `docs/backlog/voice-input-backlog.md`
at the project root. The proposed design keeps voice as a thin layer that
produces structured requests only; validation and persistence stay in
ordinary app code, through the same `ConsumptionLog` path touch logging
already uses.
