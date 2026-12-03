import React from "react";
import { Pressable, Text, StyleSheet, ViewStyle, StyleProp } from "react-native";
import { colors, spacing, typography, MIN_TOUCH_TARGET, radii } from "../theme";

export type ButtonVariant = "primary" | "secondary" | "warning" | "danger";

interface Props {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Optional second line, e.g. "1.5 servings" under "GEL". */
  subLabel?: string;
}

const variantStyles: Record<ButtonVariant, { bg: string; fg: string }> = {
  primary: { bg: colors.primary, fg: colors.primaryText },
  secondary: { bg: colors.surfaceAlt, fg: colors.text },
  warning: { bg: colors.warning, fg: colors.warningText },
  danger: { bg: colors.danger, fg: colors.dangerText },
};

/**
 * A button sized for someone running/walking, possibly in the dark, possibly
 * with cold or shaking hands. Never smaller than MIN_TOUCH_TARGET, and text
 * is bold and large rather than relying on color alone to convey meaning.
 */
export default function BigButton({ label, onPress, variant = "primary", disabled, style, subLabel }: Props) {
  const v = variantStyles[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: v.bg, opacity: disabled ? 0.4 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      <Text style={[styles.label, { color: v.fg }]}>{label}</Text>
      {subLabel ? <Text style={[styles.subLabel, { color: v.fg }]}>{subLabel}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    ...typography.bodyBold,
    fontSize: 18,
  },
  subLabel: {
    ...typography.caption,
    marginTop: 2,
    opacity: 0.85,
  },
});
