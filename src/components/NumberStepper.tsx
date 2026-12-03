import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { colors, spacing, typography, radii, MIN_TOUCH_TARGET } from "../theme";

interface Props {
  label: string;
  value: number;
  step?: number;
  min?: number;
  max?: number;
  /** How to render the number, e.g. servings show "1.5", grams show "1.5 g". */
  formatValue?: (v: number) => string;
  onChange: (v: number) => void;
}

/**
 * A tired runner should not have to type a decimal on a tiny keyboard.
 * This gives big tap targets for +/- with a configurable step so fractional
 * servings (0.25, 0.5) are one tap away instead of a math problem.
 */
export default function NumberStepper({
  label,
  value,
  step = 0.5,
  min = 0,
  max = Infinity,
  formatValue,
  onChange,
}: Props) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          style={styles.stepButton}
          onPress={() => onChange(clamp(value - step))}
        >
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Text style={styles.value}>{formatValue ? formatValue(value) : value}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          style={styles.stepButton}
          onPress={() => onChange(clamp(value + step))}
        >
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.md },
  label: { ...typography.caption, color: colors.textMuted, marginBottom: spacing.xs },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  stepButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  stepText: { fontSize: 28, color: colors.text, fontWeight: "700" },
  value: { ...typography.heading, color: colors.text, minWidth: 90, textAlign: "center" },
});
