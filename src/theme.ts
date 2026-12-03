/**
 * Design tokens. Kept in one file so "readable, high contrast, large touch
 * targets" is enforced structurally rather than re-decided per screen.
 *
 * Contrast: text/background pairs below meet WCAG AA (4.5:1) at minimum;
 * primary actions meet AAA (7:1) since they're what a fatigued runner in
 * bright sun or a dark night aid station most needs to hit reliably.
 */
export const colors = {
  background: "#0B0F14", // near-black, easy on the eyes at night, no glare
  surface: "#161D26",
  surfaceAlt: "#1E2733",
  text: "#F5F7FA",
  textMuted: "#A9B4C0",
  primary: "#3DDC84", // high-contrast green for primary actions (log/confirm)
  primaryText: "#04140A",
  warning: "#FFB020",
  warningText: "#1A1200",
  danger: "#FF5D5D",
  dangerText: "#1A0000",
  border: "#2A3644",
  overTarget: "#FF8A5D",
  underTarget: "#5DA9FF",
  onTarget: "#3DDC84",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const typography = {
  huge: { fontSize: 40, fontWeight: "800" as const },
  title: { fontSize: 28, fontWeight: "700" as const },
  heading: { fontSize: 20, fontWeight: "700" as const },
  body: { fontSize: 17, fontWeight: "400" as const },
  bodyBold: { fontSize: 17, fontWeight: "700" as const },
  caption: { fontSize: 14, fontWeight: "400" as const },
};

/** Minimum touch target size (Apple HIG / Android both recommend 44-48pt). */
export const MIN_TOUCH_TARGET = 56;

export const radii = {
  sm: 8,
  md: 12,
  lg: 20,
};
