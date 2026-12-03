# SoloCrew watch app (Garmin Connect IQ)

The real watch app for the **Garmin Venu 4** (45 mm and 41 mm). It records a
run and tells you when to eat, based on the calories the watch says you've
burned. It works on its own: no phone is needed during the run.

It's the real version of the mock watch in the phone app
(`src/components/GarminWatchFace.tsx`), with the same pages and controls.

## What it does

- **Start screen**: GPS status, heart rate and your food plan, so you know
  it's ready before pressing START.
- **Your food plan**: the phone app's **Garmin tab → Send your plan to the
  watch** shows a plan code like `2 Gel:200;Bar:250`. Paste it into
  SoloCrew's **Food plan** setting in the Garmin Connect app (your Venu 4 →
  Activities & Apps → SoloCrew → Settings). The watch then works through
  your foods in order: the REFUEL alert names the next one and is sized by
  its calories. With no plan the food list offers common race foods (Gel,
  Chews, Bar, Banana, Drink mix, Waffle) and alerts use the serving size
  from settings.
- **Fuel ring**: the edge of the screen fills toward your next fueling,
  coloured by status. The time of day and a red recording dot sit at the top.
- **Run summary** after saving: time, distance, calories burned and eaten,
  foods eaten and skipped, and your worst gut symptom.
- **Pages** (swipe up/down, or tap the bottom/top half of the screen):
  - **RUN**: time, calories, heart rate, distance
  - **FUEL**: status (FUELED / EAT SOON / REFUEL / DIGESTING) and how far
    ahead or behind you are
  - **NEXT FUEL**: the next planned food, its calories, how far through the
    plan you are, what comes after it, and why reminders are paused, if
    they are
  - **STOMACH**: your last gut symptom
- **Logging food**: on the **FUEL** or **NEXT FUEL** page (any time, not
  only when alerted), press START to open **What did you eat?**. The next
  planned food is highlighted, so START, START logs it; or swipe to another
  of your plan's foods or "Snack" (one serving). BACK cancels. Eating the
  next planned food moves the plan on.
- **REFUEL alert**: vibrates and beeps when you're behind by the next
  food's calories. START opens the food list, BACK = skip it (reminds you again in 10
  minutes).
- **Gut log**: on the STOMACH page press START, swipe to the symptom, START,
  swipe to set severity 1–5, START. A severity of 4 or more pauses fuel
  reminders for 30 minutes.
- **Recording**: on the RUN page, START starts and pauses the run. With the run paused,
  BACK offers Resume / Save / Discard. Saved runs go to Garmin Connect (and
  on to Strava, if you've linked them), with GPS, heart rate and calories.
  If the app closes mid-run, the run is saved, not lost.
- **Saved with each run** (Connect IQ data fields): calories eaten over
  time (shown as a chart in Garmin Connect), total calories eaten, and gut
  symptoms coded as `symptom × 10 + severity` (1 = nausea, 2 = bloating,
  3 = cramps, 4 = can't eat; so 34 = cramps, severity 4).
- **Settings**, changeable in the Garmin Connect phone app under the
  installed app: calories per serving, % of burned calories to replace,
  minimum minutes between fuelings, hourly cap, and gut pause severity.

The refuel rules in `source/Refuel.mc` are a port of the phone app's
`src/core/fueling/refuel.ts`, and `source/RefuelTests.mc` mirrors its tests.
The plan code is made by `src/core/fueling/watchPlan.ts` and read by
`source/Plan.mc` (tests: `watchPlan.test.ts` / `PlanTests.mc`).
**If you change one side, change the other.**

## Building

You need Java 17+, the Connect IQ SDK (via the SDK Manager) with the Venu 4
device files, and a developer key. On this computer they're set up as:

- SDK: `%APPDATA%\Garmin\ConnectIQ\Sdks\connectiq-sdk-win-9.3.0-…`
- Developer key: `%USERPROFILE%\.connectiq\developer_key.der` (kept outside
  the project; never commit it, and back it up privately)

**In VS Code** (Garmin's Monkey C extension): open this `watch` folder's
`monkey.jungle`, then Ctrl+Shift+P → **Monkey C: Build for Device** or
**Run → Run Without Debugging** and pick *Venu 4 45mm*.

**From a terminal** (Git Bash), in this folder:

```bash
SDK="$APPDATA/Garmin/ConnectIQ/Sdks/connectiq-sdk-win-9.3.0-2026-10-20-95888f262/bin"
KEY="$USERPROFILE/.connectiq/developer_key.der"

# Build (use venu441mm for the 41 mm watch)
"$SDK/monkeyc.bat" -d venu445mm -f monkey.jungle -o bin/SoloCrew.prg -y "$KEY"

# Run in the simulator (start it first with "$SDK/connectiq.bat")
MSYS2_ARG_CONV_EXCL='*' "$SDK/monkeydo.bat" bin/SoloCrew.prg venu445mm

# Unit tests
"$SDK/monkeyc.bat" -d venu445mm -f monkey.jungle -o bin/SoloCrew-test.prg -y "$KEY" -t
MSYS2_ARG_CONV_EXCL='*' "$SDK/monkeydo.bat" bin/SoloCrew-test.prg venu445mm /t
```

In the simulator, click the watch's buttons and drag on the screen to swipe.
To fake a run, use **Simulation → Activity Data** (set calories, heart rate
and distance) or **Simulation → FIT Data → Simulate Data**.

## Putting it on your watch

1. Build for your size (`venu445mm` or `venu441mm`).
2. Connect the Venu 4 to the computer with its charging cable. It appears in
   File Explorer as **Venu 4**.
3. Copy `bin/SoloCrew.prg` into the watch's `GARMIN\APPS` folder.
4. Unplug. SoloCrew appears in the watch's activity/app list.

Apps copied this way are for testing on your own watch. Publishing to the
Connect IQ Store needs a review by Garmin (see the developer agreement:
privacy policy, no medical claims, no Garmin branding).

## Not in this version yet

- **Live plan updates.** The plan travels by pasting a code into Garmin
  Connect; the watch doesn't tell the phone what you ate. That needs the
  live phone ↔ watch link below.
- **Talking to the phone app.** That needs Garmin's Connect IQ Mobile SDK
  and a native build of the phone app (see `docs/garmin-integration.md`).
- **Voice.** Garmin doesn't let watch apps use the microphone.
