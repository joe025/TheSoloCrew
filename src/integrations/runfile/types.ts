/** A run read from a watch file, in the shape the Summary uses. */

export interface RunActivity {
  id: number;
  name: string;
  sportType: string;
  /** ISO 8601, UTC. */
  startDate: string;
  /** Seconds. */
  elapsedTime: number;
  movingTime: number;
  /** Meters. */
  distance: number;
  averageHeartrate: number | null;
  maxHeartrate: number | null;
  calories: number | null;
  totalElevationGain: number | null;
}

/** Parallel arrays, one entry per recorded point. */
export interface RunStreams {
  /** Seconds since start. */
  time: number[] | null;
  heartrate: number[] | null;
  /** Meters since start. */
  distance: number[] | null;
}
