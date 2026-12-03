import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors, spacing, typography } from "../theme";

/**
 * Shared placeholder for the screens this first slice doesn't implement yet
 * (Active Dashboard, Gut Tracking, Post-Run Summary, Adaptive Substitutions
 * UI). The underlying data model and nutrition math already support these —
 * see src/types/models.ts (ConsumptionLog, GutEvent) and
 * src/core/nutrition/calculations.ts (planVsActualSoFar, suggestSubstitutions)
 * — so building these screens next is wiring, not redesign.
 */
export default function ComingSoonScreen({ title, description }: { title: string; description: string }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg, justifyContent: "center" },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.md, textAlign: "center" },
  description: { ...typography.body, color: colors.textMuted, textAlign: "center" },
});
