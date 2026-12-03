/**
 * The watch SoloCrew is prototyped on: Garmin Venu 4, 45 mm. Connect IQ
 * apps draw in device pixels, so the mock screen uses its real resolution.
 *
 * Venu 4 (45 mm): 1.4" AMOLED, 454×454 px, touchscreen, two buttons on the
 * right (START·STOP and BACK). The 41 mm model is 1.2", 390×390 px.
 * Check the Connect IQ device reference before building for real.
 */

export type PhysicalButton = "start" | "back";

export interface WatchDevice {
  id: string;
  name: string;
  /** Round screen diameter in pixels. */
  px: number;
  inches: number;
  display: "AMOLED" | "MIP";
  touchscreen: boolean;
  /** Buttons, in degrees clockwise from 12 o'clock. */
  buttons: { button: PhysicalButton; label: string; angle: number }[];
  finish: {
    /** Bezel metal. */
    bezel: "steel" | "slate";
    /** Strap colour, #RRGGBB. */
    strap: string;
  };
}

export const WATCH: WatchDevice = {
  id: "venu4-45",
  name: "Venu 4 (45 mm)",
  px: 454,
  inches: 1.4,
  display: "AMOLED",
  touchscreen: true,
  buttons: [
    { button: "start", label: "START·STOP", angle: 60 },
    { button: "back", label: "BACK", angle: 120 },
  ],
  finish: { bezel: "steel", strap: "#E3E6E9" },
};
