# Garmin integration: mock now, real watch later

The **Garmin** tab runs on a simulated watch (`MockGarminSource`). Everything
else (the refuel engine, watch UI, and voice) only talks to the
`WearableSource` interface in `src/wearable/types.ts`. Connecting a real watch
means writing one new class that implements that interface.

## How the pieces fit

```
Garmin watch ──(Connect IQ app)──► phone bridge ──► WearableSource ──► GarminScreen
                                                    ▲                     │
MockGarminSource (today) ───────────────────────────┘                     ▼
                                              core/fueling/refuel.ts (pure)
                                              core/voice/commands.ts (pure)
                                              voice/speech.ts (device speech)
```

- `src/core/fueling/refuel.ts`: decides "ok / soon / now / hold" from calories
  burned vs. eaten. Unit-tested and has no device dependencies.
- `src/core/voice/commands.ts`: turns a spoken phrase into an intent. Works
  offline and is unit-tested.
- `src/voice/speech.ts`: speaks replies with `expo-speech` and listens with the
  browser's Web Speech API (Chrome/Edge).
- `src/components/GarminWatchFace.tsx`: the mock watch. Its four pages
  (RUN / FUEL / NEXT / GUT) and controls (two buttons plus swipes) are also
  the design spec for the real watch app.
- `src/state/WatchControllerContext.tsx`: the watch's logic (pages, buttons,
  alerts, voice intents), running on the phone side. On the web demo
  (`src/screens/DemoScreen.tsx`) the watch only draws and sends button
  presses over `src/wearable/watchLink.ts`, which stands in for Connect IQ
  phone messaging.
- `src/wearable/devices.ts`: the target watch, Garmin Venu 4 (45 mm):
  454×454 AMOLED, touchscreen, START·STOP and BACK buttons. The 41 mm model
  is 390×390, so check layouts there too before release.

## Why live data needs a watch app

Garmin's cloud APIs (the Health and Activity APIs in the Garmin Connect
Developer Program) deliver data **after** an activity syncs, so they can't
drive mid-race prompts. Live calories come from a **Connect IQ** app running
on the watch, which can read `Activity.Info.calories`, heart rate and distance
while you run.

## Steps once you have a watch

1. **Connect IQ watch app: done (first version).** See `watch/README.md`.
   It records the run, shows the four pages, buzzes for "REFUEL" on its
   own and logs gut symptoms into the saved activity. Still to do: send
   readings to the phone with `Communications.transmit`.
2. **Add the phone side.** Receiving watch messages needs Garmin's Connect IQ
   Mobile SDK, which is native code, so the app can no longer run in Expo Go:
   switch to an Expo development build (`npx expo run:android` / `run:ios`)
   with a small native module.
3. **Write `ConnectIqSource implements WearableSource`** that converts each
   watch message into a `WearableSample` and emits it. Then swap it in where
   `GarminScreen` creates `MockGarminSource`. Nothing else changes.
4. **Voice through earbuds.** Garmin watch apps can't use the microphone, so
   voice stays on the phone. For speech recognition on a phone (not just in
   the browser), add `expo-speech-recognition` behind `listenOnce` in
   `src/voice/speech.ts`.

## Known limits of the mock

- The simulated clock can run faster than real time. Fuel events on the
  Garmin tab use the simulated clock, while the shared race log (Race Day tab)
  stores real timestamps. At "Real time" speed the two match.
- Watch calorie numbers, real or simulated, are estimates. Treat the prompts
  as reminders, not prescriptions.
