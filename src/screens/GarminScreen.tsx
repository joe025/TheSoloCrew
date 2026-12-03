import React, { useRef, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Switch, useWindowDimensions } from "react-native";
import { useRaceSession } from "../state/RaceSessionContext";
import { useGarminRun } from "../state/GarminRunContext";
import { useWatchController } from "../state/WatchControllerContext";
import { parseVoiceCommand, COMMAND_EXAMPLES } from "../core/voice/commands";
import { canListen, listenOnce } from "../voice/speech";
import GarminWatchFace from "../components/GarminWatchFace";
import { watchGeometry } from "../components/WatchHardware";
import { WATCH } from "../wearable/devices";
import Card from "../components/Card";
import WatchPlanCard from "../components/WatchPlanCard";
import BigButton from "../components/BigButton";
import NumberStepper from "../components/NumberStepper";
import { colors, spacing, typography, radii, MIN_TOUCH_TARGET } from "../theme";

/** Simulation speeds: race minutes per real second. */
const SPEEDS = [
  { label: "Real time", value: 1 / 60 },
  { label: "1 min/sec", value: 1 },
  { label: "5 min/sec", value: 5 },
];

export default function GarminScreen() {
  const { session } = useRaceSession();
  const run = useGarminRun();
  const { sample, running, settings, fuelEvents, gutMarks } = run;
  const watch = useWatchController();
  const { advice } = watch;
  const { width } = useWindowDimensions();

  function handleTranscript(text: string) {
    setHeard(text);
    watch.handleIntent(parseVoiceCommand(text, session.foods));
  }

  // ----- Voice input -----
  const listenAvailable = canListen();
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const stopListeningRef = useRef<(() => void) | null>(null);

  function startListening() {
    setVoiceError(null);
    setListening(true);
    stopListeningRef.current = listenOnce({
      onTranscript: handleTranscript,
      onError: setVoiceError,
      onEnd: () => setListening(false),
    });
  }

  function submitTyped() {
    if (!typed.trim()) return;
    handleTranscript(typed);
    setTyped("");
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.banner}>
        <Text style={styles.bannerText}>
          {run.source.label}: calories and heart rate are simulated. A real Garmin watch can replace this later
          without changing the rest of the app.
        </Text>
      </View>

      <WatchPlanCard />

      {watch.watchBesidePhone ? (
        <Card>
          <Text style={styles.heading}>Watch connected</Text>
          <Text style={styles.muted}>
            Your {WATCH.name} is next to the phone. Use its buttons, or the voice and settings below.
          </Text>
        </Card>
      ) : (
        <>
          <ScaledWatch maxWidth={width - spacing.md * 2}>
            <GarminWatchFace {...watch.face} onButton={watch.onWatchButton} />
          </ScaledWatch>
          <Text style={styles.watchHint}>
            START runs or pauses · swipe or tap the screen to change pages · on the GUT page, START logs a
            symptom · hold START to hear your status
          </Text>
        </>
      )}

      <View style={styles.row}>
        <BigButton
          label={running ? "Pause run" : sample ? "Resume run" : "Start run"}
          onPress={run.toggleRun}
          style={styles.flex}
        />
        <BigButton label="Reset" variant="secondary" onPress={watch.resetRun} style={styles.flex} />
      </View>

      {/* Voice */}
      <Card>
        <View style={styles.cardHeader}>
          <Text style={styles.heading}>Voice</Text>
          <View style={styles.switchRow}>
            <Text style={styles.muted}>Speak replies</Text>
            <Switch value={watch.spokenAlerts} onValueChange={watch.setSpokenAlerts} />
          </View>
        </View>

        {listenAvailable ? (
          <BigButton
            label={listening ? "Listening…" : "🎤 Tap and speak"}
            variant={listening ? "warning" : "primary"}
            onPress={listening ? () => stopListeningRef.current?.() : startListening}
          />
        ) : (
          <Text style={styles.muted}>
            Speech recognition isn't available on this device. Type a command below; replies are still spoken.
          </Text>
        )}

        <View style={styles.typedRow}>
          <TextInput
            value={typed}
            onChangeText={setTyped}
            onSubmitEditing={submitTyped}
            placeholder="Or type a command, e.g. “status”"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            returnKeyType="send"
          />
          <Pressable accessibilityRole="button" onPress={submitTyped} style={styles.sendBtn}>
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>

        {voiceError ? <Text style={styles.error}>{voiceError}</Text> : null}
        {heard ? <Text style={styles.muted}>You said: “{heard}”</Text> : null}
        {watch.lastReply ? <Text style={styles.reply}>SoloCrew: {watch.lastReply}</Text> : null}

        <Text style={[styles.subheading, { marginTop: spacing.md }]}>What you can say</Text>
        {COMMAND_EXAMPLES.map((c) => (
          <Text key={c} style={styles.muted}>
            • {c}
          </Text>
        ))}
      </Card>

      {/* This run */}
      <Card>
        <Text style={styles.heading}>This run</Text>
        <Text style={styles.body}>{advice.reason}</Text>
        {fuelEvents.length === 0 && gutMarks.length === 0 ? (
          <Text style={styles.muted}>Nothing logged yet.</Text>
        ) : (
          [
            ...fuelEvents.map((e) => ({ atMin: e.atMin, text: `${e.label} (${Math.round(e.kcal)} kcal)` })),
            ...gutMarks.map((g) => ({ atMin: g.atMin, text: `⚠ ${capitalize(g.label)} ${g.severity}/5` })),
          ]
            .sort((a, b) => b.atMin - a.atMin)
            .map((e, i) => (
              <Text key={i} style={styles.muted}>
                {formatClock(e.atMin)}: {e.text}
              </Text>
            ))
        )}
        <Text style={[styles.muted, { marginTop: spacing.sm }]}>See the Summary tab for the full breakdown.</Text>
      </Card>

      {/* Settings */}
      <Card>
        <Text style={styles.heading}>Refuel rules</Text>
        <Text style={styles.muted}>
          You're prompted once the calories you're behind cover one serving of your next planned food. A gut symptom
          rated {settings.gutHoldSeverity} or higher pauses prompts for {settings.gutHoldMinutes} minutes. These are
          starting points, not medical advice.
        </Text>
        <NumberStepper
          label="Replace this share of calories burned"
          value={Math.round(settings.replacementRatio * 100)}
          step={5}
          min={10}
          max={80}
          formatValue={(v) => `${v}%`}
          onChange={(v) => run.setSettings((s) => ({ ...s, replacementRatio: v / 100 }))}
        />
        <NumberStepper
          label="Minimum minutes between fuelings"
          value={settings.minMinutesBetweenFuel}
          step={5}
          min={0}
          max={90}
          formatValue={(v) => `${v} min`}
          onChange={(v) => run.setSettings((s) => ({ ...s, minMinutesBetweenFuel: v }))}
        />
        <NumberStepper
          label="Hourly intake cap"
          value={settings.maxKcalPerHour}
          step={25}
          min={100}
          max={600}
          formatValue={(v) => `${v} kcal`}
          onChange={(v) => run.setSettings((s) => ({ ...s, maxKcalPerHour: v }))}
        />
        <NumberStepper
          label="Pause prompts after a symptom this severe"
          value={settings.gutHoldSeverity}
          step={1}
          min={1}
          max={5}
          formatValue={(v) => `${v}/5`}
          onChange={(v) => run.setSettings((s) => ({ ...s, gutHoldSeverity: v }))}
        />
      </Card>

      {/* Simulator */}
      <Card>
        <Text style={styles.heading}>Simulator</Text>
        <Text style={styles.subheading}>Speed</Text>
        <View style={styles.row}>
          {SPEEDS.map((s) => (
            <Pressable
              key={s.label}
              accessibilityRole="button"
              accessibilityState={{ selected: run.speed === s.value }}
              onPress={() => run.setSpeed(s.value)}
              style={[styles.chip, run.speed === s.value && styles.chipActive]}
            >
              <Text style={[styles.chipText, run.speed === s.value && styles.chipTextActive]}>{s.label}</Text>
            </Pressable>
          ))}
        </View>
        <NumberStepper
          label="Calorie burn rate"
          value={run.burnRate}
          step={50}
          min={300}
          max={1200}
          formatValue={(v) => `${v} kcal/hr`}
          onChange={run.setBurnRate}
        />
      </Card>
    </ScrollView>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Shrinks the watch to fit a narrow screen, keeping its proportions. */
function ScaledWatch({ maxWidth, children }: { maxWidth: number; children: React.ReactNode }) {
  const geo = watchGeometry(WATCH.px);
  const scale = Math.min(1, maxWidth / geo.width);
  return (
    <View style={{ width: geo.width * scale, height: geo.height * scale, alignSelf: "center" }}>
      <View style={{ width: geo.width, height: geo.height, transform: [{ scale }], transformOrigin: "top left" }}>
        {children}
      </View>
    </View>
  );
}

export function formatClock(min: number) {
  const h = Math.floor(min / 60);
  const m = Math.floor(min % 60);
  return `${h}:${String(m).padStart(2, "0")}`;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl },
  banner: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    padding: spacing.sm,
    borderLeftWidth: 4,
    borderLeftColor: colors.underTarget,
  },
  bannerText: { ...typography.caption, color: colors.textMuted },
  watchHint: { ...typography.caption, color: colors.textMuted, textAlign: "center" },
  row: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
  flex: { flex: 1 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.sm },
  switchRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  heading: { ...typography.heading, color: colors.text, marginBottom: spacing.sm },
  subheading: { ...typography.bodyBold, color: colors.text, marginBottom: spacing.xs },
  body: { ...typography.body, color: colors.text, marginBottom: spacing.sm },
  muted: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },
  error: { ...typography.caption, color: colors.danger, marginTop: spacing.sm },
  reply: { ...typography.bodyBold, color: colors.primary, marginTop: spacing.sm },
  typedRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  input: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    backgroundColor: colors.surfaceAlt,
    color: colors.text,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    ...typography.body,
  },
  sendBtn: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
  },
  sendText: { ...typography.bodyBold, color: colors.text },
  chip: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.bodyBold, color: colors.text },
  chipTextActive: { color: colors.primaryText },
});
