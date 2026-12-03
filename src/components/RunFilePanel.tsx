import React, { useRef, useState } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator, Platform } from "react-native";
import { readRunFile } from "../integrations/runfile/fit";
import type { RunFile } from "../integrations/runfile/fit";
import Card from "./Card";
import { colors, spacing, typography, radii } from "../theme";

/**
 * Pick or drop a run file exported from Garmin Connect (.zip or .fit).
 * Everything is read in the browser; the file isn't uploaded anywhere.
 */
export default function RunFilePanel({
  loadedName,
  onLoaded,
}: {
  loadedName: string | null;
  onLoaded: (run: RunFile, fileName: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  if (Platform.OS !== "web") {
    return (
      <Card>
        <Text style={styles.heading}>Run files</Text>
        <Text style={styles.muted}>Opening run files works in the browser version of SoloCrew for now.</Text>
      </Card>
    );
  }

  async function open(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const run = await readRunFile(new Uint8Array(await file.arrayBuffer()));
      onLoaded(run, file.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : "SoloCrew couldn't read that file.");
    } finally {
      setBusy(false);
    }
  }

  const dropZone = React.createElement(
    "div",
    {
      onDragOver: (e: DragEvent) => {
        e.preventDefault();
        setDragging(true);
      },
      onDragLeave: () => setDragging(false),
      onDrop: (e: DragEvent) => {
        e.preventDefault();
        setDragging(false);
        void open(e.dataTransfer?.files?.[0]);
      },
      onClick: () => inputRef.current?.click(),
      role: "button",
      "aria-label": "Choose a run file",
      style: {
        border: `2px dashed ${dragging ? colors.primary : colors.border}`,
        borderRadius: radii.md,
        padding: 20,
        cursor: "pointer",
        textAlign: "center",
        background: dragging ? "rgba(61,220,132,0.08)" : "transparent",
      },
    },
    <View style={styles.dropInner} pointerEvents="none">
      {busy ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <>
          <Text style={styles.dropTitle}>{loadedName ? "Open a different run" : "Drop your run file here"}</Text>
          <Text style={styles.muted}>or click to choose a .zip or .fit file</Text>
        </>
      )}
    </View>,
    React.createElement("input", {
      ref: inputRef,
      type: "file",
      accept: ".zip,.fit",
      style: { display: "none" },
      onChange: (e: { target: HTMLInputElement }) => {
        void open(e.target.files?.[0]);
        e.target.value = "";
      },
    })
  );

  return (
    <Card>
      <Text style={styles.heading}>Open a run from your watch</Text>
      <Text style={styles.muted}>
        On a computer, open the run in Garmin Connect (connect.garmin.com), click the gear icon, then{" "}
        <Text style={styles.bold}>Export Original</Text>. Drop the downloaded file here. Runs recorded with the SoloCrew
        watch app include what you ate and your gut log.
      </Text>
      <View style={styles.dropWrap}>{dropZone}</View>
      {loadedName && !busy ? <Text style={styles.success}>Showing {loadedName}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Text style={styles.muted}>The file is read in your browser. It isn't uploaded anywhere.</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.heading, color: colors.text, marginBottom: spacing.sm },
  muted: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },
  bold: { fontWeight: "700", color: colors.text },
  dropWrap: { marginTop: spacing.md },
  dropInner: { alignItems: "center", gap: spacing.xs, minHeight: 48, justifyContent: "center" },
  dropTitle: { ...typography.bodyBold, color: colors.text },
  success: { ...typography.caption, color: colors.primary, marginTop: spacing.sm },
  error: { ...typography.caption, color: colors.danger, marginTop: spacing.sm },
});
