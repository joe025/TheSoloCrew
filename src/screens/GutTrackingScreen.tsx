import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput } from "react-native";
import { useRaceSession } from "../state/RaceSessionContext";
import { useGutLogging } from "../state/useGutLogging";
import { GUT_SYMPTOMS, SEVERITY_LABELS, symptomLabel } from "../core/gut/insights";
import Card from "../components/Card";
import BigButton from "../components/BigButton";
import { colors, spacing, typography, radii, MIN_TOUCH_TARGET } from "../theme";
import type { GutSeverity, GutSymptomType } from "../types/models";

const SEVERITY_COLORS: Record<number, string> = {
  1: "#3DDC84",
  2: "#A7E36B",
  3: "#FFD166",
  4: "#FF8A3D",
  5: "#FF5D5D",
};

/**
 * Phone-side gut logging. The same events can come from the watch's GUT page
 * or by voice ("nausea 3"); all three paths go through useGutLogging, so
 * everything shows up here and can be undone here.
 */
export default function GutTrackingScreen() {
  const { session } = useRaceSession();
  const { logGut, removeGut } = useGutLogging();
  const [symptom, setSymptom] = useState<GutSymptomType | null>(null);
  const [severity, setSeverity] = useState<GutSeverity>(3);
  const [note, setNote] = useState("");
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const events = [...session.gutEvents].sort(
    (a, b) => new Date(b.timestampIso).getTime() - new Date(a.timestampIso).getTime()
  );

  function submit() {
    if (!symptom) return;
    logGut(symptom, severity, "phone", note);
    setConfirmation(`Logged ${symptomLabel(symptom).toLowerCase()} (${severity}/5).`);
    setSymptom(null);
    setSeverity(3);
    setNote("");
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card>
        <Text style={styles.heading}>How's your stomach?</Text>
        <Text style={styles.muted}>
          Also works from the watch (GUT page, then START) or by voice on the Garmin tab: “nausea 3”, “bad cramps”.
        </Text>

        <View style={styles.grid}>
          {GUT_SYMPTOMS.map((s) => {
            const selected = symptom === s.type;
            return (
              <Pressable
                key={s.type}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  setSymptom(s.type);
                  setConfirmation(null);
                }}
                style={[styles.symptomBtn, selected && styles.symptomBtnActive]}
              >
                <Text style={[styles.symptomText, selected && styles.symptomTextActive]}>{s.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {symptom ? (
          <>
            <Text style={styles.subheading}>How bad? {SEVERITY_LABELS[severity]}</Text>
            <View style={styles.sevRow}>
              {([1, 2, 3, 4, 5] as GutSeverity[]).map((n) => {
                const selected = severity === n;
                return (
                  <Pressable
                    key={n}
                    accessibilityRole="button"
                    accessibilityLabel={`Severity ${n}, ${SEVERITY_LABELS[n]}`}
                    accessibilityState={{ selected }}
                    onPress={() => setSeverity(n)}
                    style={[
                      styles.sevBtn,
                      { borderColor: SEVERITY_COLORS[n] },
                      selected && { backgroundColor: SEVERITY_COLORS[n] },
                    ]}
                  >
                    <Text style={[styles.sevText, selected && { color: "#0B0F14" }]}>{n}</Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Note (optional), e.g. after the caffeine gel"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
            <BigButton label={`Log ${symptomLabel(symptom).toLowerCase()} (${severity}/5)`} onPress={submit} />
          </>
        ) : null}

        {confirmation ? <Text style={styles.confirm}>{confirmation}</Text> : null}
      </Card>

      <Card>
        <Text style={styles.heading}>Logged symptoms</Text>
        {events.length === 0 ? (
          <Text style={styles.muted}>Nothing logged. Here's hoping it stays that way.</Text>
        ) : (
          events.map((e) => (
            <View key={e.id} style={styles.eventRow}>
              <View style={[styles.sevBadge, { backgroundColor: SEVERITY_COLORS[e.severity] }]}>
                <Text style={styles.sevBadgeText}>{e.severity}</Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.eventTitle}>
                  {symptomLabel(e.symptomType)} · {SEVERITY_LABELS[e.severity]}
                </Text>
                <Text style={styles.muted}>
                  {new Date(e.timestampIso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                  {e.note ? ` · ${e.note}` : ""}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${symptomLabel(e.symptomType)} entry`}
                onPress={() => removeGut(e.id)}
                style={styles.removeBtn}
              >
                <Text style={styles.removeText}>Undo</Text>
              </Pressable>
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl },
  heading: { ...typography.heading, color: colors.text, marginBottom: spacing.xs },
  subheading: { ...typography.bodyBold, color: colors.text, marginTop: spacing.md, marginBottom: spacing.sm },
  muted: { ...typography.caption, color: colors.textMuted },
  confirm: { ...typography.bodyBold, color: colors.primary, marginTop: spacing.md },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.md },
  symptomBtn: {
    flexBasis: "47%",
    flexGrow: 1,
    minHeight: MIN_TOUCH_TARGET + 8,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.sm,
  },
  symptomBtnActive: { backgroundColor: colors.warning, borderColor: colors.warning },
  symptomText: { ...typography.bodyBold, color: colors.text, textAlign: "center" },
  symptomTextActive: { color: colors.warningText },
  sevRow: { flexDirection: "row", gap: spacing.sm },
  sevBtn: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radii.md,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  sevText: { ...typography.heading, color: colors.text },
  input: {
    minHeight: MIN_TOUCH_TARGET,
    backgroundColor: colors.surfaceAlt,
    color: colors.text,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    marginVertical: spacing.md,
    ...typography.body,
  },
  eventRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  flex: { flex: 1 },
  sevBadge: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  sevBadgeText: { ...typography.bodyBold, color: "#0B0F14" },
  eventTitle: { ...typography.bodyBold, color: colors.text },
  removeBtn: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
  },
  removeText: { ...typography.bodyBold, color: colors.text },
});
