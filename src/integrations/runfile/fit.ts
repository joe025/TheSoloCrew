/**
 * Reads a run file exported from Garmin Connect (.fit, or the .zip that
 * "Export Original" downloads) for the Summary, plus what the SoloCrew watch app recorded: calories eaten
 * and gut symptoms (its "kcal_eaten" and "gut_symptom" data fields, see
 * watch/source/RunModel.mc).
 *
 * Decoding uses Garmin's official FIT SDK (@garmin/fitsdk).
 */
import { Decoder, Stream } from "@garmin/fitsdk";
import type { RunActivity, RunStreams } from "./types";
import type { WatchPlanEntry } from "../../core/fueling/watchPlan";
import { isZip, extractFromZip } from "./unzip";

/** Order matches the watch app's SYMPTOMS list: code = (index + 1) * 10 + severity. */
const WATCH_SYMPTOMS = ["nausea", "bloating", "cramps", "difficulty eating"];

export const WATCH_FUEL_FALLBACK_LABEL = "Snack";

export interface RunFile {
  activity: RunActivity;
  streams: RunStreams;
  /** True when the file was recorded by the SoloCrew watch app. */
  fromSoloCrew: boolean;
  /** Food logged on the watch, minutes from the start. Labels filled in by labelWatchFuel. */
  watchFuel: { atMin: number; kcal: number; label: string }[];
  watchGut: { atMin: number; severity: number; label: string }[];
}

/** Accepts the raw bytes of a .fit or .zip file. */
export async function readRunFile(bytes: Uint8Array): Promise<RunFile> {
  let fit = bytes;
  if (isZip(bytes)) {
    const inner = await extractFromZip(bytes, ".fit");
    if (!inner) throw new Error("There's no .fit file in this zip.");
    fit = inner;
  }
  return parseFit(fit);
}

export function parseFit(bytes: Uint8Array): RunFile {
  const stream = Stream.fromByteArray(Array.from(bytes));
  if (!Decoder.isFIT(stream)) throw new Error("That isn't a Garmin run file (.fit or .zip).");

  // Developer fields are keyed by number; remember which number is which name.
  const devNames: Record<string, string> = {};
  const { messages, errors } = new Decoder(stream).read({
    fieldDescriptionListener: (key: number, _id: unknown, desc: { fieldName?: string }) => {
      if (desc?.fieldName) devNames[String(key)] = desc.fieldName;
    },
  });

  // The decoder turns FIT timestamps into Dates (convertDateTimesToDates is on by default).
  const records = ((messages.recordMesgs ?? []) as unknown as FitRecord[]).filter((r) => r.timestamp instanceof Date);
  const session = ((messages.sessionMesgs ?? []) as unknown as FitSession[])[0];
  if (!records.length && !session) {
    throw new Error(errors?.length ? "This run file is damaged." : "This file has no run data in it.");
  }

  const start = session?.startTime ?? records[0].timestamp;
  const startMs = start.getTime();
  const lastMs = records.length ? records[records.length - 1].timestamp.getTime() : startMs;
  const elapsed = session?.totalElapsedTime ?? (lastMs - startMs) / 1000;
  const distance = session?.totalDistance ?? lastNumber(records, "distance") ?? 0;

  const time: number[] = [];
  const heartrate: number[] = [];
  const dist: number[] = [];
  let hasHr = false;
  let hasDist = false;
  const watchFuel: RunFile["watchFuel"] = [];
  const watchGut: RunFile["watchGut"] = [];
  let lastEaten = 0;
  let fromSoloCrew = false;

  for (const r of records) {
    const t = (r.timestamp.getTime() - startMs) / 1000;
    time.push(t);
    heartrate.push(r.heartRate ?? NaN);
    dist.push(r.distance ?? NaN);
    if (r.heartRate != null) hasHr = true;
    if (r.distance != null) hasDist = true;

    for (const [key, value] of Object.entries(r.developerFields ?? {})) {
      const name = devNames[key];
      if (typeof value !== "number") continue;
      if (name === "kcal_eaten") {
        fromSoloCrew = true;
        if (value > lastEaten) watchFuel.push({ atMin: t / 60, kcal: value - lastEaten, label: WATCH_FUEL_FALLBACK_LABEL });
        lastEaten = Math.max(lastEaten, value);
      } else if (name === "gut_symptom") {
        fromSoloCrew = true;
        const symptom = WATCH_SYMPTOMS[Math.floor(value / 10) - 1];
        const severity = value % 10;
        if (symptom && severity >= 1 && severity <= 5) watchGut.push({ atMin: t / 60, severity, label: symptom });
      }
    }
  }

  const activity: RunActivity = {
    id: startMs,
    name: fromSoloCrew ? "SoloCrew run" : `${prettySport(session?.sport)} from your watch`,
    sportType: session?.sport ?? "running",
    startDate: start.toISOString(),
    elapsedTime: elapsed,
    movingTime: session?.totalTimerTime ?? elapsed,
    distance,
    averageHeartrate: session?.avgHeartRate ?? null,
    maxHeartrate: session?.maxHeartRate ?? null,
    calories: session?.totalCalories ?? null,
    totalElevationGain: session?.totalAscent ?? null,
  };

  return {
    activity,
    streams: {
      time: records.length ? time : null,
      heartrate: hasHr ? fillGaps(heartrate) : null,
      distance: hasDist ? fillGaps(dist) : null,
    },
    fromSoloCrew,
    watchFuel,
    watchGut,
  };
}

/**
 * The watch only records calories, not food names. It works through the
 * plan in order (skipping some), so match each fueling to the next plan item
 * with the same calories to recover the name.
 */
export function labelWatchFuel(fuel: RunFile["watchFuel"], plan: WatchPlanEntry[]): RunFile["watchFuel"] {
  let next = 0;
  return fuel.map((f) => {
    for (let i = next; i < plan.length; i++) {
      if (plan[i].kcal === Math.round(f.kcal)) {
        next = i + 1;
        return { ...f, label: plan[i].label };
      }
    }
    return f;
  });
}

interface FitRecord {
  timestamp: Date;
  heartRate?: number;
  distance?: number;
  developerFields?: Record<string, unknown>;
}

interface FitSession {
  startTime?: Date;
  totalElapsedTime?: number;
  totalTimerTime?: number;
  totalDistance?: number;
  totalCalories?: number;
  avgHeartRate?: number;
  maxHeartRate?: number;
  totalAscent?: number;
  sport?: string;
}

function lastNumber(records: FitRecord[], field: "distance"): number | null {
  for (let i = records.length - 1; i >= 0; i--) {
    const v = records[i][field];
    if (typeof v === "number") return v;
  }
  return null;
}

/** Carry the last known value over missing samples (and backfill the start). */
function fillGaps(values: number[]): number[] {
  const firstKnown = values.find((v) => !Number.isNaN(v)) ?? 0;
  let last = firstKnown;
  return values.map((v) => (Number.isNaN(v) ? last : (last = v)));
}

function prettySport(sport?: string) {
  if (!sport) return "Activity";
  return sport.charAt(0).toUpperCase() + sport.slice(1).replace(/([A-Z])/g, " $1").toLowerCase();
}
