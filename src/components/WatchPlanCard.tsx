import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, Pressable, Platform } from "react-native";
import { useRaceSession } from "../state/RaceSessionContext";
import { buildWatchPlan } from "../core/fueling/watchPlan";
import Card from "./Card";
import { colors, spacing, typography, radii } from "../theme";

/**
 * "Send your plan to the watch": shows the plan code for the real Garmin
 * watch app and how to paste it into the Garmin Connect app's settings.
 */
export default function WatchPlanCard() {
  const { session } = useRaceSession();
  const plan = useMemo(() => buildWatchPlan(session.bags, session.foods), [session.bags, session.foods]);
  const [copied, setCopied] = useState(false);
  const canCopy = Platform.OS === "web" && typeof navigator !== "undefined" && !!navigator.clipboard;
  const totalKcal = plan.entries.reduce((sum, e) => sum + e.kcal, 0);

  async function copy() {
    try {
      await navigator.clipboard.writeText(plan.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Card>
      <Text style={styles.heading}>Load your plan on your real Venu 4</Text>
      <Text style={styles.muted}>
        The watch next to the phone is a mock and already follows your plan. Your real watch can't get it from here
        directly yet, so you copy a short code into the Garmin Connect app.
      </Text>
      {plan.entries.length === 0 ? (
        <Text style={styles.muted}>
          No foods planned yet. Add foods in the Planner tab and your plan code will appear here. Without a plan, your
          watch uses one serving size from its settings.
        </Text>
      ) : (
        <>
          <Text style={styles.stepsTitle}>1. Copy your plan code</Text>
          <Text style={styles.muted}>
            {plan.entries.length} foods, {totalKcal} kcal, in race order. First up: {plan.entries[0].label}.
          </Text>
          <View style={styles.codeBox}>
            <Text selectable style={styles.code}>
              {plan.code}
            </Text>
          </View>
          {plan.dropped > 0 ? (
            <Text style={styles.warning}>
              The last {plan.dropped} foods don't fit in a watch setting. Re-send the plan mid-race to load them.
            </Text>
          ) : null}
          {canCopy ? (
            <Pressable accessibilityRole="button" onPress={copy} style={styles.copyBtn}>
              <Text style={styles.copyText}>{copied ? "Copied" : "Copy plan code"}</Text>
            </Pressable>
          ) : null}
          <Text style={styles.stepsTitle}>2. Paste it in Garmin Connect on your phone</Text>
          <Text style={styles.muted}>
            Your Venu 4 → Activities & Apps → SoloCrew → Settings → Food plan. Paste, save, then sync the watch.
          </Text>
          <Text style={styles.stepsTitle}>3. Check the watch</Text>
          <Text style={styles.muted}>
            It shows "PLAN LOADED" and the start screen lists {plan.entries.length} foods. During the run, START = ate
            it, BACK = skip. If you change your plan here, copy and paste the new code again.
          </Text>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.heading, color: colors.text, marginBottom: spacing.sm },
  muted: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },
  warning: { ...typography.caption, color: colors.warning, marginTop: spacing.xs },
  codeBox: {
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  code: { ...typography.caption, color: colors.text, fontFamily: Platform.OS === "web" ? "monospace" : undefined },
  copyBtn: {
    marginTop: spacing.sm,
    minHeight: 44,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  copyText: { ...typography.bodyBold, color: colors.primaryText },
  stepsTitle: { ...typography.bodyBold, color: colors.text, marginTop: spacing.md },
});
