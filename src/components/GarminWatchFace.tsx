import React, { useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import type { WearableSample } from "../wearable/types";
import type { RefuelAdvice, RefuelStatus } from "../core/fueling/refuel";
import { GUT_SYMPTOMS, SEVERITY_LABELS } from "../core/gut/insights";
import { WATCH } from "../wearable/devices";
import type { PhysicalButton } from "../wearable/devices";
import WatchHardware, { polar, watchGeometry } from "./WatchHardware";

/**
 * A mock Garmin Venu 4 (45 mm), seen from the front. Like the real one it
 * has a touchscreen and two buttons on the right:
 * - START·STOP: start/pause, "ate it" on an alert, select in menus.
 *   Hold it to hear your status (the controller's "light" action).
 * - BACK: back, or "skip" on an alert.
 * - Swipe the screen (or tap its top / bottom half) to change pages or
 *   adjust a menu (the controller's "up" / "down").
 *
 * Purely presentational: it renders what it's given and reports button
 * presses. A real Connect IQ watch app would show the same four pages and
 * map the same buttons, so this doubles as its design spec.
 *
 * The screen is drawn at the Venu 4's real 454 px resolution.
 */

export type WatchButton = "light" | "up" | "down" | "start" | "back";
export const WATCH_PAGES = ["RUN", "FUEL", "NEXT", "GUT"] as const;
export const GUT_PAGE = 3;

/** The two-step Garmin-style menu for logging a gut symptom. */
export interface GutMenuState {
  step: "symptom" | "severity";
  symptomIndex: number;
  severity: number;
}

interface Props {
  sample: WearableSample | null;
  advice: RefuelAdvice;
  page: number;
  running: boolean;
  alertActive: boolean;
  nextFoodLabel: string | null;
  gutMenu: GutMenuState | null;
  /** Most recent gut symptom this activity, for the GUT page. */
  lastGut: { label: string; severity: number; minutesAgo: number } | null;
  /** Brief confirmation shown over the screen, e.g. "LOGGED". */
  toast: string | null;
  onButton: (button: WatchButton) => void;
}

/** Everything the watch draws, minus the device and button handler. Sent to the watch window as-is. */
export type WatchFaceState = Omit<Props, "onButton">;

/** The screen size the layout was designed at; text scales from it. */
const DESIGN_PX = 266;
/** Click target around each physical button. */
const HIT = 44;
/** Vertical drag, in px, that counts as a swipe rather than a tap. */
const SWIPE_PX = 24;
/** Hold START this long to hear your status. */
const HOLD_MS = 600;
const GEO = watchGeometry(WATCH.px);

const STATUS_COLOR: Record<RefuelStatus, string> = {
  ok: "#3DDC84",
  soon: "#FFD166",
  now: "#FF8A3D",
  hold: "#5DA9FF",
};

const STATUS_LABEL: Record<RefuelStatus, string> = {
  ok: "FUELED",
  soon: "EAT SOON",
  now: "REFUEL",
  hold: "DIGESTING",
};

function fmtClock(min: number) {
  const totalSec = Math.floor(min * 60);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function GarminWatchFace({
  sample,
  advice,
  page,
  running,
  alertActive,
  nextFoodLabel,
  gutMenu,
  lastGut,
  toast,
  onButton,
}: Props) {
  const [pressed, setPressed] = useState<PhysicalButton | null>(null);
  const color = STATUS_COLOR[advice.status];
  const elapsed = sample?.elapsedMin ?? 0;

  return (
    <View style={styles.wrap} accessibilityLabel="Mock Garmin watch">
      <WatchHardware device={WATCH} pressed={pressed} />

      <View style={styles.screen}>
          {toast ? (
            <View style={styles.center}>
              <Text style={styles.toast}>{toast}</Text>
            </View>
          ) : gutMenu ? (
            <GutMenu menu={gutMenu} styles={styles} />
          ) : alertActive ? (
            <View style={[styles.center, styles.alert]}>
              <Text style={[styles.alertTitle, { color: STATUS_COLOR.now }]}>REFUEL</Text>
              <Text style={styles.alertFood} numberOfLines={2}>
                {nextFoodLabel ?? "Eat ~" + Math.round(advice.triggerKcal) + " kcal"}
              </Text>
              <Text style={styles.small}>{Math.round(advice.fuelDebt)} kcal behind</Text>
              <View style={styles.alertHints}>
                <Text style={styles.hint}>START = ate it</Text>
                <Text style={styles.hint}>BACK = skip</Text>
              </View>
            </View>
          ) : (
            <View style={styles.center}>
              <Text style={styles.pageLabel}>
                {WATCH_PAGES[page]} {running ? "" : "· PAUSED"}
              </Text>

              {page === 0 && (
                <>
                  <Text style={styles.bigNum}>{fmtClock(elapsed)}</Text>
                  <View style={styles.row}>
                    <Metric value={Math.round(sample?.kcalBurned ?? 0)} unit="KCAL" styles={styles} />
                    <Metric value={sample?.heartRateBpm ?? "--"} unit="BPM" styles={styles} />
                  </View>
                  <Text style={styles.small}>{(sample?.distanceKm ?? 0).toFixed(2)} km</Text>
                </>
              )}

              {page === 1 && (
                <>
                  <Text style={[styles.status, { color }]}>{STATUS_LABEL[advice.status]}</Text>
                  <Text style={[styles.bigNum, { color }]}>
                    {advice.fuelDebt > 0 ? "-" : "+"}
                    {Math.abs(Math.round(advice.fuelDebt))}
                  </Text>
                  <Text style={styles.small}>kcal vs goal</Text>
                  <DebtBar advice={advice} color={color} styles={styles} />
                  <Text style={styles.small}>
                    ate {Math.round(advice.kcalEaten)} / goal {Math.round(advice.replacementGoal)}
                  </Text>
                  <Text style={[styles.hint, { marginTop: 6 }]}>{sample ? "START = ate it" : "START the run first"}</Text>
                </>
              )}

              {page === 2 && (
                <>
                  <Text style={styles.small}>NEXT FUEL</Text>
                  <Text style={styles.nextFood} numberOfLines={2}>
                    {nextFoodLabel ?? "No plan · any ~" + Math.round(advice.triggerKcal) + " kcal"}
                  </Text>
                  <Text style={styles.small}>
                    last ate{" "}
                    {advice.minutesSinceLastFuel === null ? "never" : `${Math.round(advice.minutesSinceLastFuel)} min ago`}
                  </Text>
                  <Text style={styles.small}>{Math.round(advice.kcalLastHour)} kcal last hr</Text>
                  <Text style={[styles.hint, { marginTop: 6 }]}>{sample ? "START = ate it" : "START the run first"}</Text>
                </>
              )}

              {page === GUT_PAGE && (
                <>
                  <Text style={styles.small}>STOMACH</Text>
                  {lastGut ? (
                    <>
                      <Text style={styles.nextFood}>{lastGut.label.toUpperCase()}</Text>
                      <Text style={styles.small}>
                        {SEVERITY_LABELS[lastGut.severity]} ({lastGut.severity}/5) · {lastGut.minutesAgo} min ago
                      </Text>
                    </>
                  ) : (
                    <Text style={styles.nextFood}>All good</Text>
                  )}
                  <Text style={[styles.hint, { marginTop: 8 }]}>START = log symptom</Text>
                </>
              )}

              <View style={styles.dots}>
                {WATCH_PAGES.map((p, i) => (
                  <View key={p} style={[styles.dot, i === page && styles.dotActive]} />
                ))}
              </View>
            </View>
          )}
      </View>

      {/* Touchscreen: top and bottom halves, each taking taps and swipes. */}
      <TouchZone half="top" onButton={onButton} />
      <TouchZone half="bottom" onButton={onButton} />

      {WATCH.buttons.map((b) => {
        const p = polar(GEO.cx, GEO.cy, GEO.caseR + GEO.btnLen / 2, b.angle);
        return (
          <Pressable
            key={b.button}
            accessibilityRole="button"
            accessibilityLabel={`Watch ${b.button.toUpperCase()} button`}
            accessibilityHint={b.button === "start" ? "Hold to hear your status" : undefined}
            onPress={() => onButton(b.button)}
            onLongPress={b.button === "start" ? () => onButton("light") : undefined}
            delayLongPress={HOLD_MS}
            onPressIn={() => setPressed(b.button)}
            onPressOut={() => setPressed(null)}
            style={[styles.hit, { left: p.x - HIT / 2, top: p.y - HIT / 2 }]}
          />
        );
      })}
    </View>
  );
}

/**
 * Half of the touchscreen. A swipe anywhere changes page the way a Venu
 * scrolls (swipe up = next); a tap on the top half goes back a page and a
 * tap on the bottom half goes forward.
 */
function TouchZone({ half, onButton }: { half: "top" | "bottom"; onButton: (b: WatchButton) => void }) {
  const startY = useRef<number | null>(null);
  const tapButton: WatchButton = half === "top" ? "up" : "down";
  return (
    <View
      accessibilityRole="button"
      accessibilityLabel={`Watch screen ${half}`}
      style={[styles.touch, half === "top" ? styles.touchTop : styles.touchBottom]}
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        startY.current = e.nativeEvent.pageY;
      }}
      onResponderRelease={(e) => {
        const dy = startY.current === null ? 0 : e.nativeEvent.pageY - startY.current;
        startY.current = null;
        if (Math.abs(dy) >= SWIPE_PX) onButton(dy < 0 ? "down" : "up");
        else onButton(tapButton);
      }}
    />
  );
}

function GutMenu({ menu, styles }: { menu: GutMenuState; styles: Styles }) {
  const symptom = GUT_SYMPTOMS[menu.symptomIndex];
  if (menu.step === "symptom") {
    return (
      <View style={styles.center}>
        <Text style={styles.pageLabel}>LOG SYMPTOM</Text>
        {GUT_SYMPTOMS.map((s, i) => (
          <Text key={s.type} style={[styles.menuItem, i === menu.symptomIndex && styles.menuItemActive]}>
            {s.short}
          </Text>
        ))}
        <Text style={[styles.hint, { marginTop: 8 }]}>START = select · BACK = cancel</Text>
      </View>
    );
  }
  return (
    <View style={styles.center}>
      <Text style={styles.pageLabel}>{symptom.short}</Text>
      <Text style={[styles.bigNum, { color: SEVERITY_COLOR[menu.severity] }]}>{menu.severity}</Text>
      <Text style={styles.nextFood}>{SEVERITY_LABELS[menu.severity]}</Text>
      <View style={styles.dots}>
        {[1, 2, 3, 4, 5].map((n) => (
          <View key={n} style={[styles.sevDot, n <= menu.severity && { backgroundColor: SEVERITY_COLOR[menu.severity] }]} />
        ))}
      </View>
      <Text style={[styles.hint, { marginTop: 8 }]}>Swipe = severity · START = log</Text>
    </View>
  );
}

const SEVERITY_COLOR: Record<number, string> = {
  1: "#3DDC84",
  2: "#A7E36B",
  3: "#FFD166",
  4: "#FF8A3D",
  5: "#FF5D5D",
};

function Metric({ value, unit, styles }: { value: number | string; unit: string; styles: Styles }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricUnit}>{unit}</Text>
    </View>
  );
}

function DebtBar({ advice, color, styles }: { advice: RefuelAdvice; color: string; styles: Styles }) {
  const pct = Math.max(0, Math.min(1, advice.fuelDebt / advice.triggerKcal));
  return (
    <View style={styles.barTrack}>
      <View style={[styles.barFill, { width: `${pct * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

type Styles = ReturnType<typeof makeStyles>;

/**
 * Styles for one screen size. Text and spacing scale with the screen, but
 * text never drops below 11 px, about as small as a Garmin font gets, so
 * small screens get crowded the way they would on the wrist.
 */
function makeStyles(px: number) {
  const k = px / DESIGN_PX;
  const fs = (n: number) => Math.max(Math.round(n * k), Math.min(n, 11));
  const sp = (n: number) => Math.round(n * k);
  return StyleSheet.create({
    wrap: { width: GEO.width, height: GEO.height, alignSelf: "center" },
    hit: { position: "absolute", width: HIT, height: HIT, borderRadius: HIT / 2 },
    touch: { position: "absolute", left: GEO.cx - px / 2, width: px, height: px / 2, cursor: "pointer" },
    touchTop: { top: GEO.cy - px / 2, borderTopLeftRadius: px / 2, borderTopRightRadius: px / 2 },
    touchBottom: { top: GEO.cy, borderBottomLeftRadius: px / 2, borderBottomRightRadius: px / 2 },
    screen: {
      position: "absolute",
      left: GEO.cx - px / 2,
      top: GEO.cy - px / 2,
      width: px,
      height: px,
      borderRadius: px / 2,
      backgroundColor: "#000",
      overflow: "hidden",
      alignItems: "center",
      justifyContent: "center",
    },
    center: { alignItems: "center", justifyContent: "center", paddingHorizontal: sp(28), width: "100%" },
    pageLabel: { color: "#8A939E", fontSize: fs(13), fontWeight: "700", letterSpacing: 1.5, marginBottom: sp(6) },
    bigNum: { color: "#FFF", fontSize: fs(44), fontWeight: "800", fontVariant: ["tabular-nums"] },
    row: { flexDirection: "row", gap: sp(28), marginTop: sp(6) },
    metric: { alignItems: "center" },
    metricValue: { color: "#FFF", fontSize: fs(26), fontWeight: "700", fontVariant: ["tabular-nums"] },
    metricUnit: { color: "#8A939E", fontSize: fs(11), fontWeight: "700", letterSpacing: 1 },
    small: { color: "#C9D1DA", fontSize: fs(13), marginTop: sp(4), textAlign: "center" },
    status: { fontSize: fs(18), fontWeight: "800", letterSpacing: 1.5 },
    nextFood: { color: "#FFF", fontSize: fs(24), fontWeight: "800", textAlign: "center", marginVertical: sp(6) },
    barTrack: {
      width: sp(150),
      height: sp(8),
      borderRadius: sp(4),
      backgroundColor: "#262B31",
      marginTop: sp(8),
      overflow: "hidden",
    },
    barFill: { height: sp(8), borderRadius: sp(4) },
    dots: { flexDirection: "row", gap: sp(6), marginTop: sp(12) },
    dot: { width: sp(6), height: sp(6), borderRadius: sp(3), backgroundColor: "#3A4048" },
    dotActive: { backgroundColor: "#FFF" },
    sevDot: { width: sp(14), height: sp(6), borderRadius: sp(3), backgroundColor: "#3A4048" },
    menuItem: { color: "#6B7480", fontSize: fs(17), fontWeight: "800", letterSpacing: 1, paddingVertical: sp(2) },
    menuItemActive: { color: "#FFF", fontSize: fs(21) },
    toast: { color: "#3DDC84", fontSize: fs(30), fontWeight: "900", letterSpacing: 2, textAlign: "center" },
    alert: { backgroundColor: "#1A0E00", width: "100%", height: "100%" },
    alertTitle: { fontSize: fs(34), fontWeight: "900", letterSpacing: 2 },
    alertFood: { color: "#FFF", fontSize: fs(22), fontWeight: "800", textAlign: "center", marginTop: sp(4) },
    alertHints: { marginTop: sp(10), alignItems: "center" },
    hint: { color: "#FFB27A", fontSize: fs(12), fontWeight: "700" },
  });
}

const styles = makeStyles(WATCH.px);
