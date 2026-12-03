import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRaceSession } from "./RaceSessionContext";
import { useGarminRun } from "./GarminRunContext";
import { useGutLogging } from "./useGutLogging";
import { generateId } from "../storage/id";
import { plannedItemQueue } from "../core/nutrition/calculations";
import { computeRefuelAdvice } from "../core/fueling/refuel";
import type { RefuelAdvice } from "../core/fueling/refuel";
import type { VoiceIntent } from "../core/voice/commands";
import { GUT_SYMPTOMS, SEVERITY_LABELS, symptomLabel } from "../core/gut/insights";
import { speak } from "../voice/speech";
import { WATCH_PAGES, GUT_PAGE } from "../components/GarminWatchFace";
import type { WatchButton, GutMenuState, WatchFaceState } from "../components/GarminWatchFace";
import { openWatchLink } from "../wearable/watchLink";
import type { WatchLink } from "../wearable/watchLink";
import type { ConsumptionLog, GutSeverity, GutSymptomType } from "../types/models";

/**
 * The watch's brain: what it shows, what its buttons do, refuel alerts, and
 * voice commands. It lives above the tabs so the watch keeps working on any
 * tab, and so the watch beside the phone on the demo page can mirror it.
 */

/** Label for food logged from the watch when there's no plan to name it. */
export const GENERIC_SNACK_LABEL = "Snack";

/** Watch pages (FUEL, NEXT) where START means "ate it". */
const FUEL_PAGES = [1, 2];

/** After skipping an alert, don't alert again for this many race minutes. */
const SNOOZE_MIN = 10;

/** The watch window counts as closed after this long without a hello. */
const WATCH_QUIET_MS = 7000;

interface WatchControllerValue {
  face: WatchFaceState;
  advice: RefuelAdvice;
  nextFoodLabel: string | null;
  onWatchButton: (button: WatchButton) => void;
  handleIntent: (intent: VoiceIntent) => void;
  resetRun: () => void;
  spokenAlerts: boolean;
  setSpokenAlerts: (v: boolean) => void;
  lastReply: string | null;
  /** True while the watch is shown next to the phone (the demo page). */
  watchBesidePhone: boolean;
}

const WatchControllerContext = createContext<WatchControllerValue | undefined>(undefined);

export function WatchControllerProvider({ children }: { children: React.ReactNode }) {
  const { session, dispatch } = useRaceSession();
  const run = useGarminRun();
  const { sample, running, settings, fuelEvents, gutMarks } = run;
  const { logGut } = useGutLogging();

  // ----- Fueling -----
  const queue = useMemo(
    () => plannedItemQueue(session.bags, session.consumptionLogs),
    [session.bags, session.consumptionLogs]
  );
  const next = queue.find((e) => !e.resolved) ?? null;
  const nextFood = next ? session.foods.find((f) => f.id === next.foodId) : undefined;
  const nextKcal = next && nextFood ? nextFood.perServing.kcal * next.servings : null;
  const nextFoodLabel = next && nextFood ? `${formatServings(next.servings)} ${nextFood.name}` : null;

  const elapsedMin = sample?.elapsedMin ?? 0;
  const advice = useMemo(
    () =>
      computeRefuelAdvice({
        elapsedMin,
        kcalBurned: sample?.kcalBurned ?? 0,
        fuelEvents,
        gutMarks,
        nextServingKcal: nextKcal,
        settings,
      }),
    [elapsedMin, sample?.kcalBurned, fuelEvents, gutMarks, nextKcal, settings]
  );

  const lastGutMark = gutMarks[gutMarks.length - 1];
  const lastGut = lastGutMark
    ? {
        label: lastGutMark.label,
        severity: lastGutMark.severity,
        minutesAgo: Math.max(0, Math.round(elapsedMin - lastGutMark.atMin)),
      }
    : null;

  // ----- Watch UI state -----
  const [page, setPage] = useState(0);
  const [gutMenu, setGutMenu] = useState<GutMenuState | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function flash(text: string) {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1200);
  }
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  // ----- Alerts -----
  const [alertActive, setAlertActive] = useState(false);
  const [snoozeUntilMin, setSnoozeUntilMin] = useState(0);
  const [spokenAlerts, setSpokenAlerts] = useState(true);
  /** True once we've alerted for the current stretch of "now"; cleared when it ends or is snoozed. */
  const alertedRef = useRef(false);

  useEffect(() => {
    if (advice.status !== "now") {
      alertedRef.current = false;
      setAlertActive(false);
      return;
    }
    if (alertedRef.current || elapsedMin < snoozeUntilMin) return;
    alertedRef.current = true;
    setAlertActive(true);
    if (spokenAlerts) {
      speak(`Time to refuel. ${nextFoodLabel ? `Next up: ${nextFoodLabel}.` : ""} ${advice.reason}`);
    }
  }, [advice.status, advice.reason, elapsedMin, snoozeUntilMin, spokenAlerts, nextFoodLabel]);

  // ----- Actions (shared by watch buttons, voice and on-screen buttons) -----
  const [lastReply, setLastReply] = useState<string | null>(null);

  function reply(text: string) {
    setLastReply(text);
    if (spokenAlerts) speak(text);
  }

  function addFuel(kcal: number, label: string, log: ConsumptionLog | null) {
    if (log) dispatch({ type: "ADD_CONSUMPTION_LOG", log });
    run.addFuelEvent({ kcal, label, logId: log?.id ?? null });
    setAlertActive(false);
    flash("LOGGED");
  }

  function logNext() {
    if (next && nextFood && nextKcal !== null) {
      addFuel(nextKcal, nextFoodLabel ?? nextFood.name, {
        id: generateId("log"),
        plannedItemId: next.itemId,
        foodId: next.foodId,
        servingsConsumed: next.servings,
        action: "eaten",
        timestampIso: new Date().toISOString(),
        note: "Logged from Garmin",
      });
      reply(`Logged ${nextFoodLabel}. ${Math.round(nextKcal)} calories.`);
    } else {
      // No plan yet: count a generic serving so the demo still works.
      const kcal = settings.fallbackServingKcal;
      addFuel(kcal, GENERIC_SNACK_LABEL, null);
      reply(`Logged a ${kcal} calorie snack. Add foods in the Planner to log specific items.`);
    }
  }

  function logFood(foodId: string) {
    const food = session.foods.find((f) => f.id === foodId);
    if (!food) return;
    const matchesPlan = next && next.foodId === foodId;
    const servings = matchesPlan ? next.servings : 1;
    const kcal = food.perServing.kcal * servings;
    addFuel(kcal, `${formatServings(servings)} ${food.name}`, {
      id: generateId("log"),
      plannedItemId: matchesPlan ? next.itemId : null,
      foodId,
      servingsConsumed: servings,
      action: "eaten",
      timestampIso: new Date().toISOString(),
      note: "Logged by voice",
    });
    reply(`Logged ${food.name}. ${Math.round(kcal)} calories.`);
  }

  function skip() {
    if (next) {
      dispatch({
        type: "ADD_CONSUMPTION_LOG",
        log: {
          id: generateId("log"),
          plannedItemId: next.itemId,
          foodId: null,
          servingsConsumed: 0,
          action: "skipped",
          timestampIso: new Date().toISOString(),
          note: "Skipped from Garmin",
        },
      });
    }
    setAlertActive(false);
    alertedRef.current = false; // re-alert once the snooze ends, if still behind
    setSnoozeUntilMin(elapsedMin + SNOOZE_MIN);
    reply(`Skipped${nextFoodLabel ? ` ${nextFoodLabel}` : ""}. I'll remind you again in ${SNOOZE_MIN} minutes.`);
  }

  function recordGut(symptom: GutSymptomType, severity: GutSeverity, source: string) {
    logGut(symptom, severity, source);
    flash("LOGGED");
    const name = symptomLabel(symptom).toLowerCase();
    const pausing = severity >= settings.gutHoldSeverity && sample !== null;
    reply(
      `Logged ${name}, ${SEVERITY_LABELS[severity].toLowerCase()}, ${severity} out of 5.` +
        (pausing ? ` I'll pause fuel reminders for ${settings.gutHoldMinutes} minutes.` : "")
    );
  }

  function statusText() {
    return `${formatClockSpoken(elapsedMin)} in. You've burned ${Math.round(sample?.kcalBurned ?? 0)} calories and eaten ${Math.round(
      advice.kcalEaten
    )}. ${advice.reason}`;
  }

  function nextText() {
    return nextFoodLabel
      ? `Next up: ${nextFoodLabel}, ${Math.round(nextKcal ?? 0)} calories.`
      : "There's nothing planned. Add foods in the Planner tab.";
  }

  function handleIntent(intent: VoiceIntent) {
    switch (intent.kind) {
      case "log_next":
        return logNext();
      case "log_food":
        return logFood(intent.foodId);
      case "skip_next":
        return skip();
      case "log_gut":
        return recordGut(intent.symptom, intent.severity, "voice");
      case "status":
        return reply(statusText());
      case "next":
        return reply(nextText());
      case "help":
        return reply("You can say: log it, ate a gel, skip, status, what's next, or a symptom like nausea 3.");
      case "unknown":
        return reply(`Sorry, I didn't catch "${intent.transcript}". Say help for the command list.`);
    }
  }

  function resetRun() {
    run.resetRun();
    setAlertActive(false);
    alertedRef.current = false;
    setSnoozeUntilMin(0);
    setPage(0);
    setGutMenu(null);
    setLastReply(null);
  }

  function onGutMenuButton(menu: GutMenuState, button: WatchButton) {
    const n = GUT_SYMPTOMS.length;
    if (button === "back") {
      return setGutMenu(menu.step === "severity" ? { ...menu, step: "symptom" } : null);
    }
    if (menu.step === "symptom") {
      if (button === "up") return setGutMenu({ ...menu, symptomIndex: (menu.symptomIndex + n - 1) % n });
      if (button === "down") return setGutMenu({ ...menu, symptomIndex: (menu.symptomIndex + 1) % n });
      if (button === "start") return setGutMenu({ ...menu, step: "severity" });
    } else {
      if (button === "up") return setGutMenu({ ...menu, severity: Math.min(5, menu.severity + 1) });
      if (button === "down") return setGutMenu({ ...menu, severity: Math.max(1, menu.severity - 1) });
      if (button === "start") {
        setGutMenu(null);
        return recordGut(GUT_SYMPTOMS[menu.symptomIndex].type, menu.severity as GutSeverity, "Garmin");
      }
    }
  }

  function onWatchButton(button: WatchButton) {
    if (gutMenu) return onGutMenuButton(gutMenu, button);
    if (alertActive) {
      if (button === "start") return logNext();
      if (button === "back") return skip();
    }
    switch (button) {
      case "start":
        if (page === GUT_PAGE) return setGutMenu({ step: "symptom", symptomIndex: 0, severity: 3 });
        // On FUEL and NEXT, START logs the next food (like the real watch app).
        if (FUEL_PAGES.includes(page) && sample !== null) return logNext();
        return run.toggleRun();
      case "up":
        return setPage((p) => (p + WATCH_PAGES.length - 1) % WATCH_PAGES.length);
      case "down":
        return setPage((p) => (p + 1) % WATCH_PAGES.length);
      case "light":
        // On a real watch this is where a "talk to SoloCrew" shortcut would live.
        return reply(statusText());
      case "back":
        return setPage(0);
    }
  }

  const face: WatchFaceState = {
    sample,
    advice,
    page,
    running,
    alertActive,
    nextFoodLabel,
    gutMenu,
    lastGut,
    toast,
  };

  // ----- Link to the stand-alone watch window -----
  const linkRef = useRef<WatchLink | null>(null);
  const onButtonRef = useRef(onWatchButton);
  onButtonRef.current = onWatchButton;
  const stateRef = useRef({ face });
  stateRef.current = { face };
  const [watchBesidePhone, setWatchBesidePhone] = useState(false);

  useEffect(() => {
    // The watch window says hello every few seconds; if it goes quiet, it's closed.
    let lastHello = 0;
    const quietCheck = setInterval(() => {
      if (lastHello && Date.now() - lastHello > WATCH_QUIET_MS) {
        lastHello = 0;
        setWatchBesidePhone(false);
      }
    }, 2000);
    const link = openWatchLink((msg) => {
      if (msg.type === "hello") {
        if (!lastHello) link?.post({ type: "state", ...stateRef.current });
        lastHello = Date.now();
        setWatchBesidePhone(true);
      } else if (msg.type === "bye") {
        lastHello = 0;
        setWatchBesidePhone(false);
      } else if (msg.type === "button") {
        onButtonRef.current(msg.button);
      }
    });
    linkRef.current = link;
    return () => {
      clearInterval(quietCheck);
      link?.close();
    };
  }, []);

  // This provider re-renders when watch state changes (about once a second
  // while running), so sending on every render keeps the window in step.
  useEffect(() => {
    if (watchBesidePhone) linkRef.current?.post({ type: "state", face });
  });

  const value: WatchControllerValue = {
    face,
    advice,
    nextFoodLabel,
    onWatchButton,
    handleIntent,
    resetRun,
    spokenAlerts,
    setSpokenAlerts,
    lastReply,
    watchBesidePhone,
  };

  return <WatchControllerContext.Provider value={value}>{children}</WatchControllerContext.Provider>;
}

export function useWatchController() {
  const ctx = useContext(WatchControllerContext);
  if (!ctx) throw new Error("useWatchController must be used inside WatchControllerProvider");
  return ctx;
}

function formatServings(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "");
}

function formatClockSpoken(min: number) {
  const h = Math.floor(min / 60);
  const m = Math.floor(min % 60);
  if (h === 0) return `${m} minutes`;
  return `${h} hour${h === 1 ? "" : "s"} ${m} minutes`;
}
