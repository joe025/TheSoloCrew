import type { WearableSample, WearableSource } from "./types";

export interface MockGarminOptions {
  /** Average burn rate. Ultrarunners commonly burn ~500–900 kcal/hour. */
  kcalPerHour: number;
  /**
   * Simulated minutes that pass per real second. 1/60 = real time;
   * 1 = one race minute per second (an hour of racing in one real minute).
   */
  simMinutesPerSecond: number;
  /** Average pace, used only for the distance readout. */
  minutesPerKm: number;
}

export const DEFAULT_MOCK_OPTIONS: MockGarminOptions = {
  kcalPerHour: 700,
  simMinutesPerSecond: 1,
  minutesPerKm: 8,
};

const TICK_MS = 1000;

/**
 * A stand-in for a Garmin watch: produces the same `WearableSample`s a real
 * Connect IQ bridge would, from a simple model (steady burn with a little
 * noise, heart rate drifting up over time). Lets the whole refuel/voice flow
 * be built and demoed without hardware.
 */
export class MockGarminSource implements WearableSource {
  readonly label = "Mock Garmin (simulated)";
  readonly isSimulated = true;

  private options: MockGarminOptions;
  private timer: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<(s: WearableSample) => void>();
  private current: WearableSample | null = null;

  constructor(options: Partial<MockGarminOptions> = {}) {
    this.options = { ...DEFAULT_MOCK_OPTIONS, ...options };
  }

  setOptions(patch: Partial<MockGarminOptions>) {
    this.options = { ...this.options, ...patch };
  }

  getOptions(): MockGarminOptions {
    return this.options;
  }

  start() {
    if (this.timer) return;
    if (!this.current) this.emit({ elapsedMin: 0, kcalBurned: 0, heartRateBpm: 120, distanceKm: 0 });
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  pause() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  reset() {
    this.pause();
    this.current = null;
    this.emit({ elapsedMin: 0, kcalBurned: 0, heartRateBpm: null, distanceKm: 0 });
    this.current = null;
  }

  isRunning() {
    return this.timer !== null;
  }

  latest() {
    return this.current;
  }

  subscribe(listener: (s: WearableSample) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Advances the simulation by one tick. Public so tests can drive it. */
  tick() {
    const prev = this.current ?? { elapsedMin: 0, kcalBurned: 0, heartRateBpm: 120, distanceKm: 0 };
    const dtMin = this.options.simMinutesPerSecond * (TICK_MS / 1000);
    // ±15% noise so the numbers look like a real sensor, never negative.
    const noise = 0.85 + Math.random() * 0.3;
    const kcalBurned = prev.kcalBurned + (this.options.kcalPerHour / 60) * dtMin * noise;
    const elapsedMin = prev.elapsedMin + dtMin;
    // Cardiac drift: heart rate creeps up ~4 bpm per hour around a 135 base.
    const hr = Math.round(135 + (elapsedMin / 60) * 4 + (Math.random() * 6 - 3));
    const distanceKm = elapsedMin / this.options.minutesPerKm;
    this.emit({ elapsedMin, kcalBurned, heartRateBpm: hr, distanceKm });
  }

  private emit(sample: WearableSample) {
    this.current = sample;
    this.listeners.forEach((l) => l(sample));
  }
}
