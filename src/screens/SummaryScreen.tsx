import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { useRaceSession } from "../state/RaceSessionContext";
import { useGarminRun } from "../state/GarminRunContext";
import { plannedTotalOverall, actualTotalConsumed, roundNutrition } from "../core/nutrition/calculations";
import { caloriesByHour, heartRateStats } from "../core/fueling/summary";
import type { HourBucket } from "../core/fueling/summary";
import { linkGutToFood, repeatSuspects, symptomLabel, SEVERITY_LABELS } from "../core/gut/insights";
import { activityToSamples, alignLogsToActivity, estimatedCalories } from "../integrations/runfile/convert";
import { labelWatchFuel } from "../integrations/runfile/fit";
import type { RunFile } from "../integrations/runfile/fit";
import { buildWatchPlan } from "../core/fueling/watchPlan";
import RunFilePanel from "../components/RunFilePanel";
import type { WearableSample } from "../wearable/types";
import { GENERIC_SNACK_LABEL } from "../state/WatchControllerContext";
import Card from "../components/Card";
import { colors, spacing, typography, radii } from "../theme";
import type { NutritionAmounts } from "../types/models";

/** Chart series colors, validated for colorblind separation on the dark card surface. */
const BURNED = "#4D8EF0";
const EATEN = "#D27A2C";

type Source = "watch" | "file";

/** Everything the summary needs about one activity, whatever it came from. */
interface ActivityView {
  title: string;
  subtitle: string;
  samples: WearableSample[];
  elapsedMin: number;
  distanceKm: number;
  kcalBurned: number;
  kcalEstimated: boolean;
  fuelEvents: { atMin: number; kcal: number; label: string }[];
  gutMarks: { atMin: number; severity: number; label: string }[];
  footnote: string;
}

export default function SummaryScreen() {
  const { session } = useRaceSession();
  const watch = useGarminRun();
  const [source, setSource] = useState<Source>("watch");
  const [runFile, setRunFile] = useState<{ run: RunFile; name: string } | null>(null);

  const watchView = useMemo<ActivityView | null>(() => {
    const { sample, history, fuelEvents, gutMarks } = watch;
    if (!sample || sample.elapsedMin <= 0) return null;
    const last = history[history.length - 1];
    const samples = last && last.elapsedMin === sample.elapsedMin ? history : [...history, sample];
    return {
      title: "Mock Garmin run",
      subtitle: "Simulated",
      samples,
      elapsedMin: sample.elapsedMin,
      distanceKm: sample.distanceKm ?? 0,
      kcalBurned: sample.kcalBurned,
      kcalEstimated: false,
      fuelEvents,
      gutMarks,
      footnote: "Simulated data from the mock watch. It resets when you reload the page.",
    };
  }, [watch]);

  const fileView = useMemo<ActivityView | null>(() => {
    if (!runFile) return null;
    const { activity, streams, fromSoloCrew, watchFuel, watchGut } = runFile.run;
    const { kcal, estimated } = estimatedCalories(activity);
    // Runs from the SoloCrew watch app carry their own food and gut log; for
    // other runs, use what was logged in SoloCrew during the run's time window.
    const aligned = alignLogsToActivity(activity, session.consumptionLogs, session.foods, session.gutEvents, symptomLabel);
    const plan = buildWatchPlan(session.bags, session.foods).entries;
    return {
      title: activity.name,
      subtitle: new Date(activity.startDate).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }),
      samples: activityToSamples(activity, streams),
      elapsedMin: activity.elapsedTime / 60,
      distanceKm: activity.distance / 1000,
      kcalBurned: kcal,
      kcalEstimated: estimated,
      fuelEvents: fromSoloCrew ? labelWatchFuel(watchFuel, plan) : aligned.fuelEvents,
      gutMarks: fromSoloCrew ? watchGut : aligned.gutMarks,
      footnote:
        (fromSoloCrew
          ? "Recorded with the SoloCrew watch app. Food names come from matching calories to your current plan."
          : "From your watch. Food and gut entries are the ones you logged in SoloCrew during this run's time window.") +
        (estimated ? " The file had no calorie figure, so burned calories are estimated from distance." : ""),
    };
  }, [runFile, session.consumptionLogs, session.foods, session.gutEvents, session.bags]);

  const view = source === "watch" ? watchView : fileView;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.segment} accessibilityRole="tablist">
        <SegmentButton label="Mock watch" active={source === "watch"} onPress={() => setSource("watch")} />
        <SegmentButton label="Run file" active={source === "file"} onPress={() => setSource("file")} />
      </View>

      {source === "file" ? (
        <RunFilePanel loadedName={runFile?.name ?? null} onLoaded={(run, name) => setRunFile({ run, name })} />
      ) : null}

      {view ? (
        <ActivitySummary view={view} />
      ) : source === "watch" ? (
        <Card>
          <Text style={styles.heading}>No watch activity yet</Text>
          <Text style={styles.muted}>
            Start a run on the Garmin tab and your calories, heart rate, food and gut log will be summarized here.
          </Text>
        </Card>
      ) : null}

      <PlanVsActual />
    </ScrollView>
  );
}

// ---------- Activity summary (mock watch or run file) ----------

function ActivitySummary({ view }: { view: ActivityView }) {
  const { settings } = useGarminRun();
  const buckets = useMemo(() => caloriesByHour(view.samples, view.fuelEvents), [view]);
  const hr = useMemo(() => heartRateStats(view.samples), [view]);
  const links = useMemo(() => linkGutToFood(view.fuelEvents, view.gutMarks), [view]);
  // A generic watch "Snack" isn't a specific food, so it can't be a suspect.
  const suspects = repeatSuspects(links).filter((s) => s.label !== GENERIC_SNACK_LABEL);

  const eaten = view.fuelEvents.reduce((s, e) => s + e.kcal, 0);
  const replacedPct = view.kcalBurned > 0 ? Math.round((eaten / view.kcalBurned) * 100) : 0;
  const goalPct = Math.round(settings.replacementRatio * 100);

  return (
    <>
      <Card>
        <Text style={styles.heading}>{view.title}</Text>
        <Text style={[styles.muted, { marginBottom: spacing.sm }]}>{view.subtitle}</Text>
        <View style={styles.tiles}>
          <Tile label="Time" value={formatDuration(view.elapsedMin)} />
          <Tile label="Distance" value={`${view.distanceKm.toFixed(1)} km`} />
          <Tile label="Burned" value={`${Math.round(view.kcalBurned)}`} unit={view.kcalEstimated ? "kcal (est.)" : "kcal"} />
          <Tile label="Eaten" value={`${Math.round(eaten)}`} unit="kcal" />
          <Tile label="Replaced" value={`${replacedPct}%`} unit={`goal ${goalPct}%`} tone={replacedPct >= goalPct ? "good" : "low"} />
          <Tile label="Heart rate" value={hr.avg ? `${hr.avg}` : "--"} unit={hr.max ? `avg · max ${hr.max}` : "avg"} />
        </View>
        <Text style={styles.verdict}>
          {eaten === 0 ? "No food logged in SoloCrew during this run." : verdict(replacedPct, goalPct)}
        </Text>
        <Text style={styles.muted}>{view.footnote}</Text>
      </Card>

      {buckets.length > 0 ? <HourlyChart buckets={buckets} /> : null}

      <Card>
        <Text style={styles.heading}>Gut</Text>
        {view.gutMarks.length === 0 ? (
          <Text style={styles.muted}>No symptoms logged during this run.</Text>
        ) : (
          <>
            <Text style={styles.body}>
              {view.gutMarks.length} symptom{view.gutMarks.length === 1 ? "" : "s"}, worst{" "}
              {Math.max(...view.gutMarks.map((g) => g.severity))}/5.
            </Text>
            <Text style={styles.subheading}>What came before each symptom</Text>
            {links.map((l, i) => (
              <Text key={i} style={styles.listItem}>
                • {formatClock(l.gut.atMin)} {capitalize(l.gut.label)} ({SEVERITY_LABELS[l.gut.severity].toLowerCase()},{" "}
                {l.gut.severity}/5): {l.food ? `${l.minutesAfter} min after ${l.food.label}` : "nothing eaten in the 45 min before"}
              </Text>
            ))}
            {suspects.length > 0 ? (
              <Text style={[styles.body, { marginTop: spacing.sm }]}>
                Worth testing in training: {suspects.map((s) => `${s.label} (before ${s.count} symptoms)`).join(", ")}.
              </Text>
            ) : null}
            <Text style={styles.muted}>This shows timing only. It doesn't mean the food caused the symptom.</Text>
          </>
        )}
      </Card>
    </>
  );
}

function PlanVsActual() {
  const { session } = useRaceSession();
  const planned = roundNutrition(plannedTotalOverall(session.bags, session.foods));
  const actual = roundNutrition(actualTotalConsumed(session.consumptionLogs, session.foods));
  const count = (a: string) => session.consumptionLogs.filter((l) => l.action === a).length;

  return (
    <Card>
      <Text style={styles.heading}>Race plan vs. actual</Text>
      <Text style={styles.muted}>
        {count("eaten")} eaten · {count("substituted")} substituted · {count("skipped")} skipped
      </Text>
      <View style={styles.table}>
        <View style={styles.tr}>
          <Text style={[styles.th, styles.tdLabel]} />
          <Text style={styles.th}>Planned</Text>
          <Text style={styles.th}>Actual</Text>
        </View>
        {NUTRIENTS.map((n) => (
          <View key={n.key} style={styles.tr}>
            <Text style={[styles.td, styles.tdLabel]}>{n.label}</Text>
            <Text style={styles.td}>
              {planned[n.key]} {n.unit}
            </Text>
            <Text style={styles.td}>
              {actual[n.key]} {n.unit}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const NUTRIENTS: { key: keyof NutritionAmounts; label: string; unit: string }[] = [
  { key: "kcal", label: "Calories", unit: "kcal" },
  { key: "carbsG", label: "Carbs", unit: "g" },
  { key: "sodiumMg", label: "Sodium", unit: "mg" },
  { key: "caffeineMg", label: "Caffeine", unit: "mg" },
];

function HourlyChart({ buckets }: { buckets: HourBucket[] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(1, ...buckets.flatMap((b) => [b.burned, b.eaten]));
  const PLOT_H = 160;
  const active = selected !== null && selected < buckets.length ? buckets[selected] : buckets[buckets.length - 1];

  return (
    <Card>
      <Text style={styles.heading}>Calories by hour</Text>
      <View style={styles.legend}>
        <LegendItem color={BURNED} label="Burned" />
        <LegendItem color={EATEN} label="Eaten" />
      </View>

      <View style={[styles.plot, { height: PLOT_H }]} accessibilityLabel="Bar chart of calories burned and eaten per hour">
        {buckets.map((b, i) => (
          <Pressable
            key={b.hour}
            onPress={() => setSelected(i)}
            onHoverIn={() => setSelected(i)}
            accessibilityRole="button"
            accessibilityLabel={`Hour ${b.hour + 1}: burned ${Math.round(b.burned)}, ate ${Math.round(b.eaten)} calories`}
            style={[styles.group, selected === i && styles.groupActive]}
          >
            <View style={styles.bars}>
              <View style={[styles.bar, { height: Math.max(2, (b.burned / max) * (PLOT_H - 8)), backgroundColor: BURNED }]} />
              <View style={[styles.bar, { height: Math.max(2, (b.eaten / max) * (PLOT_H - 8)), backgroundColor: EATEN }]} />
            </View>
          </Pressable>
        ))}
      </View>
      <View style={styles.axis}>
        {buckets.map((b) => (
          <Text key={b.hour} style={styles.axisLabel}>
            H{b.hour + 1}
          </Text>
        ))}
      </View>

      {active ? (
        <Text style={styles.readout}>
          Hour {active.hour + 1}
          {active.minutes < 60 ? ` (first ${Math.round(active.minutes)} min)` : ""}: burned {Math.round(active.burned)},
          ate {Math.round(active.eaten)} kcal ({active.burned > 0 ? Math.round((active.eaten / active.burned) * 100) : 0}%)
        </Text>
      ) : null}
      <Text style={styles.muted}>Tap or hover an hour for its numbers.</Text>
    </Card>
  );
}

function SegmentButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.segmentBtn, active && styles.segmentBtnActive]}
    >
      <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{label}</Text>
    </Pressable>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

function Tile({ label, value, unit, tone }: { label: string; value: string; unit?: string; tone?: "good" | "low" }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={[styles.tileValue, tone === "good" && { color: colors.onTarget }, tone === "low" && { color: colors.warning }]}>
        {value}
      </Text>
      {unit ? <Text style={styles.tileUnit}>{unit}</Text> : null}
    </View>
  );
}

function verdict(pct: number, goal: number) {
  if (pct >= goal) return `On target: you replaced ${pct}% of what you burned (goal ${goal}%).`;
  if (pct >= goal * 0.75) return `Close: ${pct}% replaced vs. a ${goal}% goal.`;
  return `Under-fueled: ${pct}% replaced vs. a ${goal}% goal. Try eating earlier and more often.`;
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function formatClock(min: number) {
  const h = Math.floor(min / 60);
  const m = Math.floor(min % 60);
  return `${h}:${String(m).padStart(2, "0")}`;
}

function formatDuration(min: number) {
  const h = Math.floor(min / 60);
  const m = Math.floor(min % 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl },
  heading: { ...typography.heading, color: colors.text, marginBottom: spacing.xs },
  subheading: { ...typography.bodyBold, color: colors.text, marginTop: spacing.sm, marginBottom: spacing.xs },
  body: { ...typography.body, color: colors.text, marginBottom: spacing.sm },
  muted: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },
  listItem: { ...typography.caption, color: colors.text, marginTop: spacing.xs },
  verdict: { ...typography.bodyBold, color: colors.text, marginTop: spacing.md },
  segment: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  segmentBtn: { flex: 1, minHeight: 44, borderRadius: radii.sm, alignItems: "center", justifyContent: "center" },
  segmentBtnActive: { backgroundColor: colors.surfaceAlt },
  segmentText: { ...typography.bodyBold, color: colors.textMuted },
  segmentTextActive: { color: colors.text },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tile: { flexBasis: "30%", flexGrow: 1, backgroundColor: colors.surfaceAlt, borderRadius: radii.md, padding: spacing.sm },
  tileLabel: { ...typography.caption, color: colors.textMuted },
  tileValue: { fontSize: 24, fontWeight: "800", color: colors.text, fontVariant: ["tabular-nums"] },
  tileUnit: { ...typography.caption, color: colors.textMuted },
  legend: { flexDirection: "row", gap: spacing.md, marginBottom: spacing.sm },
  legendItem: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  legendText: { ...typography.caption, color: colors.text },
  plot: { flexDirection: "row", alignItems: "flex-end", gap: 4, borderBottomWidth: 1, borderBottomColor: colors.border },
  group: { flex: 1, height: "100%", justifyContent: "flex-end", borderRadius: 6, paddingHorizontal: 2 },
  groupActive: { backgroundColor: colors.surfaceAlt },
  bars: { flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 2 },
  bar: { flex: 1, maxWidth: 22, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  axis: { flexDirection: "row", gap: 4, marginTop: spacing.xs },
  axisLabel: { flex: 1, textAlign: "center", ...typography.caption, color: colors.textMuted },
  readout: { ...typography.bodyBold, color: colors.text, marginTop: spacing.sm },
  table: { marginTop: spacing.sm },
  tr: { flexDirection: "row", paddingVertical: spacing.xs, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  th: { flex: 1, ...typography.caption, color: colors.textMuted, fontWeight: "700", textAlign: "right" },
  td: { flex: 1, ...typography.body, color: colors.text, textAlign: "right", fontVariant: ["tabular-nums"] },
  tdLabel: { textAlign: "left" },
});
