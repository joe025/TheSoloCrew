import React, { useState } from "react";
import { View, Text, StyleSheet, FlatList } from "react-native";
import { useRaceSession, buildDefaultHourlyTargets } from "../state/RaceSessionContext";
import LabeledInput from "../components/LabeledInput";
import NumberStepper from "../components/NumberStepper";
import Card from "../components/Card";
import BigButton from "../components/BigButton";
import { colors, spacing, typography } from "../theme";
import type { HourlyTarget } from "../types/models";

/**
 * Date/time entry: rather than pull in a native date-picker dependency for
 * the first slice, we take date and time as two plain text fields and
 * combine them into an ISO string. This is a deliberate MVP simplification —
 * swap in @react-native-community/datetimepicker later without touching
 * anything else, since the rest of the app only ever reads
 * race.startDateTimeIso.
 */
function combineDateAndTime(dateStr: string, timeStr: string): string {
  // dateStr: "YYYY-MM-DD", timeStr: "HH:MM" (24h). Falls back gracefully.
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  const date = new Date();
  if (y && m && d) date.setFullYear(y, m - 1, d);
  if (!Number.isNaN(hh) && !Number.isNaN(mm)) date.setHours(hh, mm, 0, 0);
  return date.toISOString();
}

function splitIso(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

function HourTargetCard({
  target,
  onChange,
}: {
  target: HourlyTarget;
  onChange: (t: HourlyTarget) => void;
}) {
  return (
    <Card style={styles.hourCard}>
      <Text style={styles.hourTitle}>Hour {target.hour}</Text>
      <View style={styles.hourGrid}>
        <NumberStepper
          label="Carbs"
          value={target.targets.carbsG}
          step={5}
          formatValue={(v) => `${v} g`}
          onChange={(v) => onChange({ ...target, targets: { ...target.targets, carbsG: v } })}
        />
        <NumberStepper
          label="Sodium"
          value={target.targets.sodiumMg}
          step={50}
          formatValue={(v) => `${v} mg`}
          onChange={(v) => onChange({ ...target, targets: { ...target.targets, sodiumMg: v } })}
        />
        <NumberStepper
          label="Calories"
          value={target.targets.kcal}
          step={10}
          formatValue={(v) => `${v} kcal`}
          onChange={(v) => onChange({ ...target, targets: { ...target.targets, kcal: v } })}
        />
        <NumberStepper
          label="Caffeine"
          value={target.targets.caffeineMg}
          step={10}
          formatValue={(v) => `${v} mg`}
          onChange={(v) => onChange({ ...target, targets: { ...target.targets, caffeineMg: v } })}
        />
      </View>
    </Card>
  );
}

export default function RaceSetupScreen() {
  const { session, dispatch } = useRaceSession();
  const { race } = session;
  const { date, time } = splitIso(race.startDateTimeIso);
  const [dateStr, setDateStr] = useState(date);
  const [timeStr, setTimeStr] = useState(time);
  const [durationStr, setDurationStr] = useState(String(race.expectedDurationHours));

  const commitDateTime = (nextDate: string, nextTime: string) => {
    setDateStr(nextDate);
    setTimeStr(nextTime);
    dispatch({ type: "UPDATE_RACE_CONFIG", patch: { startDateTimeIso: combineDateAndTime(nextDate, nextTime) } });
  };

  const commitDuration = (text: string) => {
    setDurationStr(text);
    const hours = parseFloat(text);
    if (Number.isNaN(hours) || hours <= 0) return;
    // Regenerate hourly targets for the new duration, but keep any existing
    // per-hour edits for hours that still exist so changing "26" to "27"
    // doesn't wipe out the 26 hours you already customized.
    const existingByHour = new Map(race.hourlyTargets.map((t) => [t.hour, t]));
    const rebuilt = buildDefaultHourlyTargets(hours).map((t) => existingByHour.get(t.hour) ?? t);
    dispatch({ type: "UPDATE_RACE_CONFIG", patch: { expectedDurationHours: hours } });
    dispatch({ type: "SET_HOURLY_TARGETS", hourlyTargets: rebuilt });
  };

  const updateHourTarget = (updated: HourlyTarget) => {
    dispatch({
      type: "SET_HOURLY_TARGETS",
      hourlyTargets: race.hourlyTargets.map((t) => (t.hour === updated.hour ? updated : t)),
    });
  };

  const applyToAllHours = () => {
    if (race.hourlyTargets.length === 0) return;
    const template = race.hourlyTargets[0].targets;
    dispatch({
      type: "SET_HOURLY_TARGETS",
      hourlyTargets: race.hourlyTargets.map((t) => ({ ...t, targets: { ...template } })),
    });
  };

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={race.hourlyTargets}
      keyExtractor={(t) => String(t.hour)}
      renderItem={({ item }) => <HourTargetCard target={item} onChange={updateHourTarget} />}
      ListHeaderComponent={
        <View>
          <Text style={styles.pageTitle}>Race Setup</Text>
          <LabeledInput
            label="Race name"
            value={race.name}
            onChangeText={(name) => dispatch({ type: "UPDATE_RACE_CONFIG", patch: { name } })}
            placeholder="e.g. Western States 100"
          />
          <LabeledInput
            label="Start date (YYYY-MM-DD)"
            value={dateStr}
            onChangeText={(v) => commitDateTime(v, timeStr)}
            placeholder="2026-06-27"
          />
          <LabeledInput
            label="Start time (24h, HH:MM)"
            value={timeStr}
            onChangeText={(v) => commitDateTime(dateStr, v)}
            placeholder="05:00"
          />
          <LabeledInput
            label="Expected duration"
            value={durationStr}
            onChangeText={commitDuration}
            keyboardType="decimal-pad"
            suffix="hours"
          />
          <View style={styles.hourlyHeaderRow}>
            <Text style={styles.sectionTitle}>Hourly Targets</Text>
            <BigButton label="Copy hour 0 to all" onPress={applyToAllHours} variant="secondary" style={styles.copyButton} />
          </View>
          <Text style={styles.helperText}>
            These are your own configured targets — SoloCrew never changes them automatically to "catch up" on a
            missed hour. Edit any hour below.
          </Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  pageTitle: { ...typography.title, color: colors.text, marginBottom: spacing.md },
  sectionTitle: { ...typography.heading, color: colors.text },
  hourlyHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  copyButton: { minHeight: 40, paddingVertical: spacing.xs, paddingHorizontal: spacing.sm },
  helperText: { ...typography.caption, color: colors.textMuted, marginBottom: spacing.md },
  hourCard: { marginBottom: spacing.sm },
  hourTitle: { ...typography.bodyBold, color: colors.text, marginBottom: spacing.sm },
  hourGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
});
