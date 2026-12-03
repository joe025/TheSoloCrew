/**
 * The contract between SoloCrew and any wearable (mock or real Garmin).
 *
 * Everything above this layer (refuel engine, watch UI, voice) only sees
 * `WearableSample`s, so swapping MockGarminSource for a real Connect IQ
 * bridge later means writing one new class against `WearableSource` — no
 * screen or calculation changes. See docs/garmin-integration.md.
 */

export interface WearableSample {
  /** Minutes since the activity started (activity clock, not wall clock). */
  elapsedMin: number;
  /** Cumulative active calories burned since the activity started. */
  kcalBurned: number;
  heartRateBpm: number | null;
  distanceKm: number | null;
}

export type WearableConnectionState = "disconnected" | "connecting" | "connected";

export interface WearableSource {
  /** Shown in the UI, e.g. "Mock Garmin (simulated)". */
  readonly label: string;
  /** True when samples are simulated rather than read from a real device. */
  readonly isSimulated: boolean;
  start(): void;
  pause(): void;
  reset(): void;
  isRunning(): boolean;
  /** Subscribe to samples. Returns an unsubscribe function. */
  subscribe(listener: (sample: WearableSample) => void): () => void;
  /** Most recent sample, or null before the first one. */
  latest(): WearableSample | null;
}
