import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from "react-native";
import { useRaceSession } from "../state/RaceSessionContext";
import { useTicker, elapsedHoursSince, formatElapsed } from "../state/useTicker";
import { generateId } from "../storage/id";
import {
  planVsActualSoFar,
  plannedItemQueue,
  suggestSubstitutions,
  roundNutrition,
} from "../core/nutrition/calculations";
import type { SubstitutionSuggestion } from "../core/nutrition/calculations";
import Card from "../components/Card";
import BigButton from "../components/BigButton";
import NumberStepper from "../components/NumberStepper";
import { colors, spacing, typography, radii, MIN_TOUCH_TARGET } from "../theme";
import type { FuelingBag, ConsumptionLog } from "../types/models";

export default function ActiveDashboardScreen() {
  const { session, dispatch } = useRaceSession();
  const nowMs = useTicker(15_000);
  const [substituting, setSubstituting] = useState(false);
  const [substituteFoodId, setSubstituteFoodId] = useState<string | null>(null);
  const [substituteServings, setSubstituteServings] = useState(1);

  const elapsedHours = elapsedHoursSince(session.race.startDateTimeIso, nowMs);
  const currentHour = Math.floor(elapsedHours);

  const soFar = useMemo(
    () => planVsActualSoFar(session.race, session.bags, session.foods, session.consumptionLogs, currentHour),
    [session.race, session.bags, session.foods, session.consumptionLogs, currentHour]
  );

  const queue = useMemo(
    () => plannedItemQueue(session.bags, session.consumptionLogs),
    [session.bags, session.consumptionLogs]
  );
  const next = queue.find((entry) => !entry.resolved) ?? null;
  const nextFood = next ? session.foods.find((f) => f.id === next.foodId) : undefined;
  const nextIsOverdue = next ? next.hour < currentHour : false;

  const suggestionResult = useMemo(
    () => suggestSubstitutions(session.race, session.foods, session.consumptionLogs, currentHour),
    [session.race, session.foods, session.consumptionLogs, currentHour]
  );

  const recentLogs = [...session.consumptionLogs]
    .sort((a, b) => new Date(b.timestampIso).getTime() - new Date(a.timestampIso).getTime())
    .slice(0, 5);

  function resetSubstituteForm() {
    setSubstituting(false);
    setSubstituteFoodId(null);
    setSubstituteServings(1);
  }

  function logNextAsPlanned() {
    if (!next) return;
    const log: ConsumptionLog = {
      id: generateId("log"),
      plannedItemId: next.itemId,
      foodId: next.foodId,
      servingsConsumed: next.servings,
      action: "eaten",
      timestampIso: new Date().toISOString(),
    };
    dispatch({ type: "ADD_CONSUMPTION_LOG", log });
  }

  function skipNext() {
    if (!next) return;
    const log: ConsumptionLog = {
      id: generateId("log"),
      plannedItemId: next.itemId,
      foodId: null,
      servingsConsumed: 0,
      action: "skipped",
      timestampIso: new Date().toISOString(),
    };
    dispatch({ type: "ADD_CONSUMPTION_LOG", log });
  }

  function confirmSubstitute() {
    if (!next || !substituteFoodId) return;
    const substituteFood = session.foods.find((f) => f.id === substituteFoodId);
    const log: ConsumptionLog = {
      id: generateId("log"),
      plannedItemId: next.itemId,
      foodId: substituteFoodId,
      servingsConsumed: substituteServings,
      action: "substituted",
      timestampIso: new Date().toISOString(),
      note: substituteFood && nextFood ? `Ate ${substituteFood.name} instead of ${nextFood.name}` : undefined,
    };
    dispatch({ type: "ADD_CONSUMPTION_LOG", log });
    resetSubstituteForm();
  }

  function applySuggestions() {
    if (suggestionResult.suggestions.length === 0) return;
    Alert.alert(
      "Apply suggested changes?",
      "This replaces your planned foods for the affected upcoming hours with these suggestions. Your logged history won't change, and you can always re-edit the plan afterward.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Apply", onPress: () => doApplySuggestions(suggestionResult.suggestions) },
      ]
    );
  }

  function doApplySuggestions(suggestions: SubstitutionSuggestion[]) {
    const byHour = new Map<number, SubstitutionSuggestion[]>();
    for (const s of suggestions) {
      const list = byHour.get(s.hour) ?? [];
      list.push(s);
      byHour.set(s.hour, list);
    }

    const replacedHours = new Set(byHour.keys());
    const untouchedBags = session.bags.filter((b) => !replacedHours.has(b.hour));

    const replacementBags: FuelingBag[] = Array.from(byHour.entries()).map(([hour, hourSuggestions]) => {
      // If any bag already existed for this hour, keep its id and location;
      // multiple bags at the same hour collapse into one here for
      // simplicity — split back out on the Planner screen if you need
      // per-location detail restored.
      const existing = session.bags.find((b) => b.hour === hour);
      return {
        id: existing?.id ?? generateId("bag"),
        hour,
        locationId: existing?.locationId ?? session.locations[0]?.id ?? "",
        items: hourSuggestions.map((s) => ({
          id: generateId("item"),
          foodId: s.foodId,
          servings: s.suggestedServings,
        })),
      };
    });

    dispatch({ type: "SET_BAGS", bags: [...untouchedBags, ...replacementBags] });
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>{session.race.name || "Race Day"}</Text>
      <Text style={styles.elapsedText}>Elapsed: {formatElapsed(elapsedHours)}</Text>

      <Card style={styles.totalsCard}>
        <Text style={styles.sectionTitle}>Planned vs. Consumed (so far)</Text>
        <View style={styles.totalsGrid}>
          <StatPair label="Carbs" planned={soFar.plannedSoFar.carbsG} actual={soFar.actualSoFar.carbsG} unit="g" />
          <StatPair label="Sodium" planned={soFar.plannedSoFar.sodiumMg} actual={soFar.actualSoFar.sodiumMg} unit="mg" />
          <StatPair label="Calories" planned={soFar.plannedSoFar.kcal} actual={soFar.actualSoFar.kcal} unit="" />
          <StatPair label="Caffeine" planned={soFar.plannedSoFar.caffeineMg} actual={soFar.actualSoFar.caffeineMg} unit="mg" />
        </View>
      </Card>

      <Card style={styles.nextCard}>
        <Text style={styles.sectionTitle}>Next Planned Food</Text>
        {next ? (
          <>
            <Text style={styles.nextFoodName}>{nextFood ? nextFood.name : "(unknown food)"}</Text>
            <Text style={styles.nextFoodMeta}>
              {next.servings} serving{next.servings === 1 ? "" : "s"} · Hour {next.hour}
              {nextIsOverdue ? " · overdue" : ""}
            </Text>

            {!substituting ? (
              <View style={styles.actionRow}>
                <BigButton label="Log" onPress={logNextAsPlanned} style={styles.actionButton} />
                <BigButton label="Skip" variant="warning" onPress={skipNext} style={styles.actionButton} />
                <BigButton label="Substitute" variant="secondary" onPress={() => setSubstituting(true)} style={styles.actionButton} />
              </View>
            ) : (
              <View style={styles.substitutePanel}>
                <Text style={styles.fieldLabel}>What did you actually eat?</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                  {session.foods.map((food) => (
                    <Pressable
                      key={food.id}
                      onPress={() => setSubstituteFoodId(food.id)}
                      style={[styles.chip, substituteFoodId === food.id && styles.chipSelected]}
                    >
                      <Text style={[styles.chipText, substituteFoodId === food.id && styles.chipTextSelected]}>
                        {food.name}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
                <NumberStepper
                  label="Servings"
                  value={substituteServings}
                  step={0.25}
                  formatValue={(v) => `${v}`}
                  onChange={setSubstituteServings}
                />
                <View style={styles.actionRow}>
                  <BigButton label="Confirm" onPress={confirmSubstitute} disabled={!substituteFoodId} style={styles.actionButton} />
                  <BigButton label="Cancel" variant="secondary" onPress={resetSubstituteForm} style={styles.actionButton} />
                </View>
              </View>
            )}
          </>
        ) : (
          <Text style={styles.emptyText}>Nothing left in the plan — everything's been logged.</Text>
        )}
      </Card>

      {suggestionResult.suggestions.length > 0 || suggestionResult.shortfall ? (
        <Card style={styles.suggestionCard}>
          <Text style={styles.sectionTitle}>Adaptive Suggestions</Text>
          <Text style={styles.helperText}>
            Based on what's actually been eaten and what's left in your inventory, here's how to adjust the
            remaining plan. Nothing changes until you apply it.
          </Text>
          {suggestionResult.shortfall ? (
            <View style={styles.shortfallBanner}>
              <Text style={styles.shortfallText}>
                Available food can't fully cover the remaining carb target — short by{" "}
                {roundNutrition(suggestionResult.shortfallAmount).carbsG}g across the hours below.
              </Text>
            </View>
          ) : null}
          {suggestionResult.suggestions.map((s, idx) => {
            const food = session.foods.find((f) => f.id === s.foodId);
            return (
              <Text key={idx} style={styles.suggestionLine}>
                Hour {s.hour}: {s.suggestedServings} × {food ? food.name : "(unknown food)"} (
                {Math.round(s.contributes.carbsG * 10) / 10}g carbs)
              </Text>
            );
          })}
          <BigButton label="Apply to Plan" onPress={applySuggestions} style={styles.applyButton} />
        </Card>
      ) : null}

      <Card style={styles.logsCard}>
        <Text style={styles.sectionTitle}>Recent Logs</Text>
        {recentLogs.length === 0 ? <Text style={styles.emptyText}>Nothing logged yet.</Text> : null}
        {recentLogs.map((log) => {
          const food = session.foods.find((f) => f.id === log.foodId);
          return (
            <View key={log.id} style={styles.logRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.logText}>
                  {log.action === "skipped" ? "Skipped" : `${log.servingsConsumed} × ${food ? food.name : "(unknown)"}`}
                  {log.action === "substituted" ? " (substituted)" : ""}
                </Text>
                <Text style={styles.logTime}>{new Date(log.timestampIso).toLocaleTimeString()}</Text>
              </View>
              <Pressable
                onPress={() => dispatch({ type: "REMOVE_CONSUMPTION_LOG", logId: log.id })}
                style={styles.undoButton}
                accessibilityLabel="Undo this log"
              >
                <Text style={styles.undoText}>Undo</Text>
              </Pressable>
            </View>
          );
        })}
      </Card>
    </ScrollView>
  );
}

function StatPair({ label, planned, actual, unit }: { label: string; planned: number; actual: number; unit: string }) {
  const r = (v: number) => Math.round(v * 10) / 10;
  return (
    <View style={styles.statBox}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>
        {r(actual)}
        {unit} / {r(planned)}
        {unit}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  pageTitle: { ...typography.title, color: colors.text },
  elapsedText: { ...typography.huge, color: colors.primary, marginBottom: spacing.md },
  sectionTitle: { ...typography.heading, color: colors.text, marginBottom: spacing.sm },
  totalsCard: { marginBottom: spacing.md },
  totalsGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  statBox: { width: "48%", marginBottom: spacing.sm },
  statLabel: { ...typography.caption, color: colors.textMuted },
  statValue: { ...typography.bodyBold, color: colors.text },
  nextCard: { marginBottom: spacing.md },
  nextFoodName: { ...typography.title, color: colors.text },
  nextFoodMeta: { ...typography.body, color: colors.textMuted, marginBottom: spacing.md },
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  actionButton: { flexGrow: 1, minWidth: 100 },
  substitutePanel: { marginTop: spacing.sm },
  fieldLabel: { ...typography.caption, color: colors.textMuted, marginBottom: spacing.xs },
  chipRow: { flexDirection: "row", marginBottom: spacing.sm },
  chip: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginRight: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: "center",
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.body, color: colors.text },
  chipTextSelected: { color: colors.primaryText, fontWeight: "700" },
  suggestionCard: { marginBottom: spacing.md },
  helperText: { ...typography.caption, color: colors.textMuted, marginBottom: spacing.sm },
  shortfallBanner: {
    backgroundColor: colors.warning,
    borderRadius: radii.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  shortfallText: { ...typography.bodyBold, color: colors.warningText },
  suggestionLine: { ...typography.body, color: colors.text, marginBottom: spacing.xs },
  applyButton: { marginTop: spacing.sm },
  logsCard: { marginBottom: spacing.md },
  logRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  logText: { ...typography.body, color: colors.text },
  logTime: { ...typography.caption, color: colors.textMuted },
  undoButton: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  undoText: { color: colors.danger, fontWeight: "700" },
  emptyText: { ...typography.body, color: colors.textMuted },
});
