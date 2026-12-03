import React, { useState } from "react";
import { View, Text, StyleSheet, FlatList, Pressable } from "react-native";
import { useRaceSession } from "../state/RaceSessionContext";
import { generateId } from "../storage/id";
import { EXAMPLE_FOODS } from "../data/sampleFoods";
import LabeledInput from "../components/LabeledInput";
import NumberStepper from "../components/NumberStepper";
import Card from "../components/Card";
import BigButton from "../components/BigButton";
import { colors, spacing, typography } from "../theme";
import type { Food } from "../types/models";

function emptyDraft() {
  return {
    name: "",
    servingDescription: "",
    carbsG: "",
    sodiumMg: "",
    kcal: "",
    caffeineMg: "",
    totalServingsAvailable: 1,
  };
}

export default function FoodInventoryScreen() {
  const { session, dispatch } = useRaceSession();
  const [draft, setDraft] = useState(emptyDraft());
  const [editingId, setEditingId] = useState<string | null>(null);

  const resetDraft = () => {
    setDraft(emptyDraft());
    setEditingId(null);
  };

  const startEditing = (food: Food) => {
    setEditingId(food.id);
    setDraft({
      name: food.name,
      servingDescription: food.servingDescription,
      carbsG: String(food.perServing.carbsG),
      sodiumMg: String(food.perServing.sodiumMg),
      kcal: String(food.perServing.kcal),
      caffeineMg: String(food.perServing.caffeineMg),
      totalServingsAvailable: food.totalServingsAvailable,
    });
  };

  const saveDraft = () => {
    if (!draft.name.trim()) return;
    const perServing = {
      carbsG: parseFloat(draft.carbsG) || 0,
      sodiumMg: parseFloat(draft.sodiumMg) || 0,
      kcal: parseFloat(draft.kcal) || 0,
      caffeineMg: parseFloat(draft.caffeineMg) || 0,
    };
    if (editingId) {
      dispatch({
        type: "UPDATE_FOOD",
        foodId: editingId,
        patch: {
          name: draft.name.trim(),
          servingDescription: draft.servingDescription.trim() || "1 serving",
          perServing,
          totalServingsAvailable: draft.totalServingsAvailable,
        },
      });
    } else {
      const food: Food = {
        id: generateId("food"),
        name: draft.name.trim(),
        isCustom: true,
        servingDescription: draft.servingDescription.trim() || "1 serving",
        perServing,
        totalServingsAvailable: draft.totalServingsAvailable,
      };
      dispatch({ type: "ADD_FOOD", food });
    }
    resetDraft();
  };

  const loadExamples = () => {
    const existingNames = new Set(session.foods.map((f) => f.name));
    for (const example of EXAMPLE_FOODS) {
      if (existingNames.has(example.name)) continue; // avoid duplicate loads
      dispatch({ type: "ADD_FOOD", food: { ...example, id: generateId("food") } });
    }
  };

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={session.foods}
      keyExtractor={(f) => f.id}
      renderItem={({ item }) => (
        <Pressable onPress={() => startEditing(item)}>
          <Card style={styles.foodCard}>
            <View style={styles.foodRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.foodName}>
                  {item.name} {item.isCustom ? <Text style={styles.customBadge}>(custom)</Text> : null}
                </Text>
                <Text style={styles.foodMeta}>{item.servingDescription}</Text>
                <Text style={styles.foodMeta}>
                  {item.perServing.carbsG}g carb · {item.perServing.sodiumMg}mg Na · {item.perServing.kcal} kcal
                  {item.perServing.caffeineMg ? ` · ${item.perServing.caffeineMg}mg caffeine` : ""}
                </Text>
                <Text style={styles.qtyText}>{item.totalServingsAvailable} servings available</Text>
              </View>
              <BigButton
                label="Remove"
                variant="danger"
                onPress={() => dispatch({ type: "REMOVE_FOOD", foodId: item.id })}
                style={styles.removeButton}
              />
            </View>
          </Card>
        </Pressable>
      )}
      ListHeaderComponent={
        <View>
          <Text style={styles.pageTitle}>Food Inventory</Text>
          <BigButton label="Load example foods" variant="secondary" onPress={loadExamples} style={styles.loadButton} />
          <Card style={styles.formCard}>
            <Text style={styles.sectionTitle}>{editingId ? "Edit Food" : "Add a Food"}</Text>
            <LabeledInput label="Name" value={draft.name} onChangeText={(v) => setDraft((d) => ({ ...d, name: v }))} placeholder="e.g. Salted Caramel Gel" />
            <LabeledInput
              label="Serving size description"
              value={draft.servingDescription}
              onChangeText={(v) => setDraft((d) => ({ ...d, servingDescription: v }))}
              placeholder="e.g. 1 gel (32g)"
            />
            <View style={styles.nutrientRow}>
              <LabeledInputCompact label="Carbs (g)" value={draft.carbsG} onChangeText={(v) => setDraft((d) => ({ ...d, carbsG: v }))} />
              <LabeledInputCompact label="Sodium (mg)" value={draft.sodiumMg} onChangeText={(v) => setDraft((d) => ({ ...d, sodiumMg: v }))} />
            </View>
            <View style={styles.nutrientRow}>
              <LabeledInputCompact label="Calories" value={draft.kcal} onChangeText={(v) => setDraft((d) => ({ ...d, kcal: v }))} />
              <LabeledInputCompact label="Caffeine (mg)" value={draft.caffeineMg} onChangeText={(v) => setDraft((d) => ({ ...d, caffeineMg: v }))} />
            </View>
            <NumberStepper
              label="Servings available (fractional OK)"
              value={draft.totalServingsAvailable}
              step={0.5}
              formatValue={(v) => `${v}`}
              onChange={(v) => setDraft((d) => ({ ...d, totalServingsAvailable: v }))}
            />
            <View style={styles.formButtonRow}>
              <BigButton label={editingId ? "Save Changes" : "Add Food"} onPress={saveDraft} style={{ flex: 1 }} />
              {editingId ? (
                <BigButton label="Cancel" variant="secondary" onPress={resetDraft} style={[{ flex: 1 }, styles.cancelButton]} />
              ) : null}
            </View>
          </Card>
          <Text style={styles.sectionTitle}>Your Foods ({session.foods.length})</Text>
        </View>
      }
      ListEmptyComponent={<Text style={styles.emptyText}>No foods yet — add one above or load examples.</Text>}
    />
  );
}

// Small helper so two numeric inputs can sit side by side without repeating styles.
function LabeledInputCompact(props: { label: string; value: string; onChangeText: (t: string) => void }) {
  return (
    <View style={{ flex: 1, marginRight: spacing.sm }}>
      <LabeledInput label={props.label} value={props.value} onChangeText={props.onChangeText} keyboardType="decimal-pad" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  pageTitle: { ...typography.title, color: colors.text, marginBottom: spacing.md },
  sectionTitle: { ...typography.heading, color: colors.text, marginTop: spacing.lg, marginBottom: spacing.sm },
  loadButton: { marginBottom: spacing.md },
  formCard: { marginBottom: spacing.md },
  nutrientRow: { flexDirection: "row" },
  formButtonRow: { flexDirection: "row", marginTop: spacing.sm },
  cancelButton: { marginLeft: spacing.sm },
  foodCard: { marginBottom: spacing.sm },
  foodRow: { flexDirection: "row", alignItems: "center" },
  foodName: { ...typography.bodyBold, color: colors.text },
  customBadge: { ...typography.caption, color: colors.textMuted },
  foodMeta: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  qtyText: { ...typography.caption, color: colors.onTarget, marginTop: 2 },
  removeButton: { minHeight: 44, paddingHorizontal: spacing.md, marginLeft: spacing.sm },
  emptyText: { ...typography.body, color: colors.textMuted, textAlign: "center", marginTop: spacing.lg },
});
