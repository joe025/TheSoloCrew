import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { MockGarminSource } from "../wearable/MockGarminSource";
import type { WearableSample } from "../wearable/types";
import { DEFAULT_REFUEL_SETTINGS } from "../core/fueling/refuel";
import type { FuelEvent, GutMark, RefuelSettings } from "../core/fueling/refuel";

/**
 * The current watch activity, shared by the Garmin, Gut Log and Summary tabs.
 *
 * Everything here is on the *activity clock* (minutes since START), which
 * can run faster than real time in the simulator. The race session
 * (RaceSessionContext) still receives normal ConsumptionLog / GutEvent
 * records with wall-clock timestamps, so the rest of the app is unaffected.
 *
 * Held in memory only: reloading the page starts a fresh activity.
 */

export interface WatchFuelEvent extends FuelEvent {
  logId: string | null;
  label: string;
}

export interface WatchGutMark extends GutMark {
  gutEventId: string;
}

/** Keep one history point per this many activity minutes, for charts. */
const HISTORY_EVERY_MIN = 5;

interface GarminRunValue {
  source: MockGarminSource;
  sample: WearableSample | null;
  history: WearableSample[];
  running: boolean;
  speed: number;
  burnRate: number;
  settings: RefuelSettings;
  fuelEvents: WatchFuelEvent[];
  gutMarks: WatchGutMark[];
  setSpeed: (v: number) => void;
  setBurnRate: (v: number) => void;
  setSettings: React.Dispatch<React.SetStateAction<RefuelSettings>>;
  toggleRun: () => void;
  resetRun: () => void;
  addFuelEvent: (e: Omit<WatchFuelEvent, "atMin">) => void;
  addGutMark: (m: Omit<WatchGutMark, "atMin">) => void;
  removeGutMark: (gutEventId: string) => void;
}

const GarminRunContext = createContext<GarminRunValue | undefined>(undefined);

export function GarminRunProvider({ children }: { children: React.ReactNode }) {
  const sourceRef = useRef<MockGarminSource | null>(null);
  if (!sourceRef.current) sourceRef.current = new MockGarminSource();
  const source = sourceRef.current;

  const [sample, setSample] = useState<WearableSample | null>(null);
  const [history, setHistory] = useState<WearableSample[]>([]);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(source.getOptions().simMinutesPerSecond);
  const [burnRate, setBurnRate] = useState(source.getOptions().kcalPerHour);
  const [settings, setSettings] = useState<RefuelSettings>(DEFAULT_REFUEL_SETTINGS);
  const [fuelEvents, setFuelEvents] = useState<WatchFuelEvent[]>([]);
  const [gutMarks, setGutMarks] = useState<WatchGutMark[]>([]);

  // Latest activity minute, readable from callbacks without re-creating them.
  const elapsedRef = useRef(0);

  useEffect(() => {
    const unsubscribe = source.subscribe((s) => {
      setSample(s);
      elapsedRef.current = s.elapsedMin;
      setHistory((h) => {
        const last = h[h.length - 1];
        if (s.elapsedMin === 0) return [s];
        if (!last || s.elapsedMin - last.elapsedMin >= HISTORY_EVERY_MIN) return [...h, s];
        return h;
      });
    });
    return () => {
      unsubscribe();
      source.pause();
    };
  }, [source]);

  useEffect(() => source.setOptions({ simMinutesPerSecond: speed, kcalPerHour: burnRate }), [source, speed, burnRate]);

  const toggleRun = useCallback(() => {
    if (source.isRunning()) {
      source.pause();
      setRunning(false);
    } else {
      source.start();
      setRunning(true);
    }
  }, [source]);

  const resetRun = useCallback(() => {
    source.reset();
    setRunning(false);
    setSample(null);
    setHistory([]);
    setFuelEvents([]);
    setGutMarks([]);
    elapsedRef.current = 0;
  }, [source]);

  const addFuelEvent = useCallback((e: Omit<WatchFuelEvent, "atMin">) => {
    setFuelEvents((prev) => [...prev, { ...e, atMin: elapsedRef.current }]);
  }, []);

  const addGutMark = useCallback((m: Omit<WatchGutMark, "atMin">) => {
    setGutMarks((prev) => [...prev, { ...m, atMin: elapsedRef.current }]);
  }, []);

  const removeGutMark = useCallback((gutEventId: string) => {
    setGutMarks((prev) => prev.filter((m) => m.gutEventId !== gutEventId));
  }, []);

  const value = useMemo(
    () => ({
      source,
      sample,
      history,
      running,
      speed,
      burnRate,
      settings,
      fuelEvents,
      gutMarks,
      setSpeed,
      setBurnRate,
      setSettings,
      toggleRun,
      resetRun,
      addFuelEvent,
      addGutMark,
      removeGutMark,
    }),
    [source, sample, history, running, speed, burnRate, settings, fuelEvents, gutMarks, toggleRun, resetRun, addFuelEvent, addGutMark, removeGutMark]
  );

  return <GarminRunContext.Provider value={value}>{children}</GarminRunContext.Provider>;
}

export function useGarminRun() {
  const ctx = useContext(GarminRunContext);
  if (!ctx) throw new Error("useGarminRun must be used within a GarminRunProvider");
  return ctx;
}
