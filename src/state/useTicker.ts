import { useEffect, useState } from "react";

/**
 * Re-renders its caller once per `intervalMs` so elapsed-time displays stay
 * current without every screen managing its own setInterval. Returns the
 * current timestamp (ms) purely so callers have a reason to re-derive
 * elapsed time from it — the value itself isn't otherwise meaningful.
 */
export function useTicker(intervalMs: number = 15_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function elapsedHoursSince(startIso: string, nowMs: number): number {
  const startMs = new Date(startIso).getTime();
  return Math.max(0, (nowMs - startMs) / 3_600_000);
}

/** Formats elapsed hours as "3h 42m" for display. */
export function formatElapsed(elapsedHours: number): string {
  const totalMinutes = Math.floor(elapsedHours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}
