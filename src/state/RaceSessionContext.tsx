import React, { createContext, useContext, useEffect, useMemo, useReducer, useRef } from "react";
import type {
  RaceSession,
  RaceConfig,
  Food,
  FuelingBag,
  DropBagLocation,
  PlannedItem,
  ConsumptionLog,
  GutEvent,
  HourlyTarget,
} from "../types/models";
import { generateId } from "../storage/id";
import { sessionRepository } from "../storage/repository";

// ---------- Default / empty state ----------

function nowIso() {
  return new Date().toISOString();
}

export function buildDefaultHourlyTargets(durationHours: number): HourlyTarget[] {
  const hours = Math.max(1, Math.ceil(durationHours));
  // Reasonable starting defaults for an ultramarathon: ~60g carbs/hour,
  // ~500mg sodium/hour, ~240 kcal/hour. These are EXAMPLE starting points,
  // not medical advice — every value here is editable per hour on the
  // Race Setup screen, and nothing about this app treats them as a
  // recommendation.
  return Array.from({ length: hours }, (_, hour) => ({
    hour,
    targets: { carbsG: 60, sodiumMg: 500, kcal: 240, caffeineMg: 0 },
  }));
}

function emptySession(): RaceSession {
  const id = generateId("race");
  const timestamp = nowIso();
  return {
    race: {
      id,
      name: "",
      startDateTimeIso: timestamp,
      expectedDurationHours: 24,
      hourlyTargets: buildDefaultHourlyTargets(24),
      createdAtIso: timestamp,
      updatedAtIso: timestamp,
    },
    foods: [],
    locations: [{ id: generateId("loc"), name: "Start / Drop Bag" }],
    bags: [],
    consumptionLogs: [],
    gutEvents: [],
  };
}

// ---------- Actions ----------

type Action =
  | { type: "LOAD_SESSION"; session: RaceSession }
  | { type: "UPDATE_RACE_CONFIG"; patch: Partial<Omit<RaceConfig, "id" | "createdAtIso">> }
  | { type: "SET_HOURLY_TARGETS"; hourlyTargets: HourlyTarget[] }
  | { type: "ADD_FOOD"; food: Food }
  | { type: "UPDATE_FOOD"; foodId: string; patch: Partial<Food> }
  | { type: "REMOVE_FOOD"; foodId: string }
  | { type: "ADD_LOCATION"; location: DropBagLocation }
  | { type: "REMOVE_LOCATION"; locationId: string }
  | { type: "ADD_BAG"; bag: FuelingBag }
  | { type: "UPDATE_BAG_LOCATION"; bagId: string; locationId: string }
  | { type: "REMOVE_BAG"; bagId: string }
  | { type: "SET_BAGS"; bags: FuelingBag[] }
  | { type: "ADD_PLANNED_ITEM"; bagId: string; item: PlannedItem }
  | { type: "UPDATE_PLANNED_ITEM"; bagId: string; itemId: string; servings: number }
  | { type: "REMOVE_PLANNED_ITEM"; bagId: string; itemId: string }
  | { type: "ADD_CONSUMPTION_LOG"; log: ConsumptionLog }
  | { type: "UPDATE_CONSUMPTION_LOG"; logId: string; patch: Partial<ConsumptionLog> }
  | { type: "REMOVE_CONSUMPTION_LOG"; logId: string }
  | { type: "ADD_GUT_EVENT"; event: GutEvent }
  | { type: "REMOVE_GUT_EVENT"; eventId: string };

function reducer(state: RaceSession, action: Action): RaceSession {
  switch (action.type) {
    case "LOAD_SESSION":
      return action.session;

    case "UPDATE_RACE_CONFIG":
      return { ...state, race: { ...state.race, ...action.patch, updatedAtIso: nowIso() } };

    case "SET_HOURLY_TARGETS":
      return { ...state, race: { ...state.race, hourlyTargets: action.hourlyTargets, updatedAtIso: nowIso() } };

    case "ADD_FOOD":
      return { ...state, foods: [...state.foods, action.food] };

    case "UPDATE_FOOD":
      return {
        ...state,
        foods: state.foods.map((f) => (f.id === action.foodId ? { ...f, ...action.patch } : f)),
      };

    case "REMOVE_FOOD":
      return {
        ...state,
        foods: state.foods.filter((f) => f.id !== action.foodId),
        // Removing a food also removes it from any bag it was planned in,
        // so the planner never points at a food that no longer exists.
        bags: state.bags.map((b) => ({ ...b, items: b.items.filter((i) => i.foodId !== action.foodId) })),
      };

    case "ADD_LOCATION":
      return { ...state, locations: [...state.locations, action.location] };

    case "REMOVE_LOCATION":
      return { ...state, locations: state.locations.filter((l) => l.id !== action.locationId) };

    case "ADD_BAG":
      return { ...state, bags: [...state.bags, action.bag] };

    case "UPDATE_BAG_LOCATION":
      return {
        ...state,
        bags: state.bags.map((b) => (b.id === action.bagId ? { ...b, locationId: action.locationId } : b)),
      };

    case "REMOVE_BAG":
      return { ...state, bags: state.bags.filter((b) => b.id !== action.bagId) };

    case "SET_BAGS":
      // Used to apply an adaptive substitution plan: the caller computes the
      // full replacement bags array (see ActiveDashboardScreen's
      // applySuggestions), leaving already-passed hours untouched, so this
      // is a plain replace rather than a merge.
      return { ...state, bags: action.bags };

    case "ADD_PLANNED_ITEM":
      return {
        ...state,
        bags: state.bags.map((b) => (b.id === action.bagId ? { ...b, items: [...b.items, action.item] } : b)),
      };

    case "UPDATE_PLANNED_ITEM":
      return {
        ...state,
        bags: state.bags.map((b) =>
          b.id === action.bagId
            ? { ...b, items: b.items.map((i) => (i.id === action.itemId ? { ...i, servings: action.servings } : i)) }
            : b
        ),
      };

    case "REMOVE_PLANNED_ITEM":
      return {
        ...state,
        bags: state.bags.map((b) =>
          b.id === action.bagId ? { ...b, items: b.items.filter((i) => i.id !== action.itemId) } : b
        ),
      };

    case "ADD_CONSUMPTION_LOG":
      return { ...state, consumptionLogs: [...state.consumptionLogs, action.log] };

    case "UPDATE_CONSUMPTION_LOG":
      return {
        ...state,
        consumptionLogs: state.consumptionLogs.map((l) =>
          l.id === action.logId ? { ...l, ...action.patch } : l
        ),
      };

    case "REMOVE_CONSUMPTION_LOG":
      // Explicit support for "allow incorrect logs to be edited or undone".
      return { ...state, consumptionLogs: state.consumptionLogs.filter((l) => l.id !== action.logId) };

    case "ADD_GUT_EVENT":
      return { ...state, gutEvents: [...state.gutEvents, action.event] };

    case "REMOVE_GUT_EVENT":
      return { ...state, gutEvents: state.gutEvents.filter((e) => e.id !== action.eventId) };

    default:
      return state;
  }
}

// ---------- Context plumbing ----------

interface RaceSessionContextValue {
  session: RaceSession;
  dispatch: React.Dispatch<Action>;
  isLoaded: boolean;
}

const RaceSessionContext = createContext<RaceSessionContextValue | undefined>(undefined);

export function RaceSessionProvider({ children }: { children: React.ReactNode }) {
  const [session, dispatch] = useReducer(reducer, undefined, emptySession);
  const [isLoaded, setIsLoaded] = React.useState(false);
  const hasHydrated = useRef(false);

  // Load the most recent active race on mount (if any).
  useEffect(() => {
    (async () => {
      const activeId = await sessionRepository.getActiveRaceId();
      if (activeId) {
        const loaded = await sessionRepository.loadSession(activeId);
        if (loaded) dispatch({ type: "LOAD_SESSION", session: loaded });
      }
      hasHydrated.current = true;
      setIsLoaded(true);
    })();
  }, []);

  // Persist on every change, once initial hydration has happened (so we
  // don't immediately overwrite a saved session with the blank default
  // before the load completes).
  useEffect(() => {
    if (!hasHydrated.current) return;
    sessionRepository.saveSession(session);
    sessionRepository.setActiveRaceId(session.race.id);
  }, [session]);

  const value = useMemo(() => ({ session, dispatch, isLoaded }), [session, isLoaded]);

  return <RaceSessionContext.Provider value={value}>{children}</RaceSessionContext.Provider>;
}

export function useRaceSession() {
  const ctx = useContext(RaceSessionContext);
  if (!ctx) throw new Error("useRaceSession must be used within a RaceSessionProvider");
  return ctx;
}
