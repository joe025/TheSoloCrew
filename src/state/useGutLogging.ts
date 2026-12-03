import { useCallback } from "react";
import { useRaceSession } from "./RaceSessionContext";
import { useGarminRun } from "./GarminRunContext";
import { generateId } from "../storage/id";
import { symptomLabel } from "../core/gut/insights";
import type { GutSeverity, GutSymptomType } from "../types/models";

/**
 * One way to log or undo a gut symptom, shared by the watch, voice and the
 * Gut Log tab. Writes a GutEvent to the race session (wall clock) and, when
 * a watch activity has started, a matching mark on the activity clock so
 * the refuel engine and Summary can line it up with calories and food.
 */
export function useGutLogging() {
  const { dispatch } = useRaceSession();
  const { sample, addGutMark, removeGutMark } = useGarminRun();
  const activityStarted = sample !== null;

  const logGut = useCallback(
    (symptomType: GutSymptomType, severity: GutSeverity, source: string, note?: string) => {
      const id = generateId("gut");
      dispatch({
        type: "ADD_GUT_EVENT",
        event: {
          id,
          symptomType,
          severity,
          timestampIso: new Date().toISOString(),
          note: note?.trim() ? note.trim() : `Logged from ${source}`,
        },
      });
      if (activityStarted) addGutMark({ gutEventId: id, severity, label: symptomLabel(symptomType).toLowerCase() });
      return id;
    },
    [dispatch, activityStarted, addGutMark]
  );

  const removeGut = useCallback(
    (id: string) => {
      dispatch({ type: "REMOVE_GUT_EVENT", eventId: id });
      removeGutMark(id);
    },
    [dispatch, removeGutMark]
  );

  return { logGut, removeGut };
}
