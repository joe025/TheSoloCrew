import React, { useState } from "react";
import { View, Text, StyleSheet, FlatList, ScrollView, Pressable } from "react-native";
import { useRaceSession } from "../state/RaceSessionContext";
import { generateId } from "../storage/id";
import Card from "../components/Card";
import BigButton from "../components/BigButton";
import LabeledInput from "../components/LabeledInput";
import NumberStepper from "../components/NumberStepper";
import { colors, spacing, typography, radii } from "../theme";
import {
  plannedTotalForHour,
  targetForHour,
  subtractNutrition,
  roundNutrition,
} from "../core/nutrition/calculations";
import type { FuelingBag } from "../types/models";

function deltaColor(delta: number): string {
  if (Math.abs(delta) < 2) return colors.onTarget;
  return delta > 0 ? colors.overTarget : colors.underTarget;
}

function BagCard({ bag }: { bag: FuelingBag }) {
  const { session, dispatch } = useRaceSession();

  const planned = plannedTotalForHour(session.bags, session.foods, bag.hour);
  const target = targetForHour(session.race.hourlyTargets, bag.hour);
  const delta = roundNutrition(subtractNutrition(planned, target));

  const location = session.locations.find((l) => l.id === bag.locationId);

  const addFood = (foodId: string) => {
    const existing = bag.items.find((i) => i.foodId === foodId);
    if (existing) {
      dispatch({ type: "UPDATE_PLANNED_ITEM", bagId: bag.id, itemId: existing.id, servings: existing.servings + 1 });
    } else {
      dispatch({ type: "ADD_PLANNED_ITEM", bagId: bag.id, item: { id: generateId("item"), foodId, servings: 1 } });
    }
  };

  return (
    <Card style={styles.bagCard}>
      <View style={styles.bagHeaderRow}>
        <Text style={styles.bagTitle}>Hour {bag.hour}</Text>
        <BigButton
          label="Delete bag"
          variant="danger"
          onPress={() => dispatch({ type: "REMOVE_BAG", bagId: bag.id })}
          style={styles.smallButton}
        />
      </View>

      <Text style={styles.fieldLabel}>Drop-bag location</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        {session.locations.map((loc) => (
          <Pressable
            key={loc.id}
            onPress={() => dispatch({ type: "UPDATE_BAG_LOCATION", bagId: bag.id, locationId: loc.id })}
            style={[styles.chip, loc.id === bag.locationId && styles.chipSelected]}
          >
            <Text style={[styles.chipText, loc.id === bag.locationId && styles.chipTextSelected]}>{loc.name}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <Text style={styles.fieldLabel}>Planned items</Text>
      {bag.items.length === 0 ? <Text style={styles.emptyText}>No foods assigned yet.</Text> : null}
      {bag.items.map((item) => {
        const food = session.foods.find((f) => f.id === item.foodId);
        return (
          <View key={item.id} style={styles.itemRow}>
            <Text style={styles.itemName}>{food ? food.name : "(deleted food)"}</Text>
            <NumberStepper
              label=""
              value={item.servings}
              step={0.25}
              formatValue={(v) => `${v} srv`}
              onChange={(v) => dispatch({ type: "UPDATE_PLANNED_ITEM", bagId: bag.id, itemId: item.id, servings: v })}
            />
            <Pressable
              onPress={() => dispatch({ type: "REMOVE_PLANNED_ITEM", bagId: bag.id, itemId: item.id })}
              style={styles.removeItemButton}
              accessibilityLabel={`Remove ${food?.name ?? "item"}`}
            >
              <Text style={styles.removeItemText}>✕</Text>
            </Pressable>
          </View>
        );
      })}

      <Text style={styles.fieldLabel}>Add a food</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        {session.foods.map((food) => (
          <Pressable key={food.id} onPress={() => addFood(food.id)} style={styles.chip}>
            <Text style={styles.chipText}>+ {food.name}</Text>
          </Pressable>
        ))}
        {session.foods.length === 0 ? (
          <Text style={styles.emptyText}>Add foods on the Inventory tab first.</Text>
        ) : null}
      </ScrollView>

      <View style={styles.totalsBox}>
        <Text style={styles.totalsTitle}>This hour: planned vs target</Text>
        <View style={styles.totalsGrid}>
          <TotalStat label="Carbs" plannedValue={planned.carbsG} targetValue={target.carbsG} delta={delta.carbsG} unit="g" />
          <TotalStat label="Sodium" plannedValue={planned.sodiumMg} targetValue={target.sodiumMg} delta={delta.sodiumMg} unit="mg" />
          <TotalStat label="Calories" plannedValue={planned.kcal} targetValue={target.kcal} delta={delta.kcal} unit="" />
          <TotalStat label="Caffeine" plannedValue={planned.caffeineMg} targetValue={target.caffeineMg} delta={delta.caffeineMg} unit="mg" />
        </View>
      </View>
    </Card>
  );
}

function TotalStat({
  label,
  plannedValue,
  targetValue,
  delta,
  unit,
}: {
  label: string;
  plannedValue: number;
  targetValue: number;
  delta: number;
  unit: string;
}) {
  const sign = delta > 0 ? "+" : "";
  return (
    <View style={styles.statBox}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>
        {Math.round(plannedValue * 10) / 10}
        {unit} / {Math.round(targetValue * 10) / 10}
        {unit}
      </Text>
      <Text style={[styles.statDelta, { color: deltaColor(delta) }]}>
        {sign}
        {delta}
        {unit} vs target
      </Text>
    </View>
  );
}

export default function FuelingPlannerScreen() {
  const { session, dispatch } = useRaceSession();
  const [newLocationName, setNewLocationName] = useState("");

  const addLocation = () => {
    if (!newLocationName.trim()) return;
    dispatch({ type: "ADD_LOCATION", location: { id: generateId("loc"), name: newLocationName.trim() } });
    setNewLocationName("");
  };

  const nextHourWithoutBag = () => {
    const usedHours = new Set(session.bags.map((b) => b.hour));
    const target = session.race.hourlyTargets.find((t) => !usedHours.has(t.hour));
    return target ? target.hour : session.race.hourlyTargets.length; // fall past the end if all hours already have a bag
  };

  const addBag = () => {
    const hour = nextHourWithoutBag();
    const defaultLocationId = session.locations[0]?.id ?? "";
    dispatch({ type: "ADD_BAG", bag: { id: generateId("bag"), hour, locationId: defaultLocationId, items: [] } });
  };

  const sortedBags = [...session.bags].sort((a, b) => a.hour - b.hour);

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={sortedBags}
      keyExtractor={(b) => b.id}
      renderItem={({ item }) => <BagCard bag={item} />}
      ListHeaderComponent={
        <View>
          <Text style={styles.pageTitle}>Fueling Planner</Text>

          <Card style={styles.locationCard}>
            <Text style={styles.sectionTitle}>Drop-Bag Locations</Text>
            {session.locations.map((loc) => (
              <Text key={loc.id} style={styles.locationItem}>
                • {loc.name}
              </Text>
            ))}
            <View style={styles.addLocationRow}>
              <View style={{ flex: 1 }}>
                <LabeledInput label="New location name" value={newLocationName} onChangeText={setNewLocationName} placeholder="e.g. Mile 50 Aid Station" />
              </View>
              <BigButton label="Add" onPress={addLocation} style={styles.addLocationButton} />
            </View>
          </Card>

          <BigButton label="Add fueling bag for next hour" onPress={addBag} style={styles.addBagButton} />
        </View>
      }
      ListEmptyComponent={
        <Text style={styles.emptyText}>
          No fueling bags yet. Tap "Add fueling bag for next hour" to start planning.
        </Text>
      }
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  pageTitle: { ...typography.title, color: colors.text, marginBottom: spacing.md },
  sectionTitle: { ...typography.heading, color: colors.text, marginBottom: spacing.sm },
  locationCard: { marginBottom: spacing.md },
  locationItem: { ...typography.body, color: colors.text, marginBottom: 2 },
  addLocationRow: { flexDirection: "row", alignItems: "flex-end", marginTop: spacing.sm },
  addLocationButton: { marginLeft: spacing.sm, minHeight: 56, paddingHorizontal: spacing.md },
  addBagButton: { marginBottom: spacing.md },
  bagCard: { marginBottom: spacing.md },
  bagHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.sm },
  bagTitle: { ...typography.heading, color: colors.text },
  smallButton: { minHeight: 40, paddingVertical: spacing.xs, paddingHorizontal: spacing.sm },
  fieldLabel: { ...typography.caption, color: colors.textMuted, marginTop: spacing.sm, marginBottom: spacing.xs },
  chipRow: { flexDirection: "row" },
  chip: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginRight: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    minHeight: 44,
    justifyContent: "center",
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.body, color: colors.text },
  chipTextSelected: { color: colors.primaryText, fontWeight: "700" },
  itemRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.xs },
  itemName: { ...typography.body, color: colors.text, flex: 1 },
  removeItemButton: { padding: spacing.sm, marginLeft: spacing.sm },
  removeItemText: { color: colors.danger, fontSize: 18, fontWeight: "700" },
  totalsBox: { marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  totalsTitle: { ...typography.caption, color: colors.textMuted, marginBottom: spacing.xs },
  totalsGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  statBox: { width: "48%", marginBottom: spacing.sm },
  statLabel: { ...typography.caption, color: colors.textMuted },
  statValue: { ...typography.bodyBold, color: colors.text },
  statDelta: { ...typography.caption, fontWeight: "700" },
  emptyText: { ...typography.body, color: colors.textMuted, textAlign: "center", marginTop: spacing.md },
});
