import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet, useWindowDimensions } from "react-native";
import GarminWatchFace from "../components/GarminWatchFace";
import type { WatchButton, WatchFaceState } from "../components/GarminWatchFace";
import WatchHardware, { watchGeometry } from "../components/WatchHardware";
import PhoneFrame, { PHONE_SIZE } from "../components/PhoneFrame";
import { WATCH } from "../wearable/devices";
import { openWatchLink } from "../wearable/watchLink";
import type { WatchLink } from "../wearable/watchLink";

/**
 * The web demo: the SoloCrew phone app (running for real inside a phone
 * frame) next to the Venu 4. The phone runs all the logic; the watch
 * only draws what the phone sends and reports button presses, the same split
 * a real Connect IQ watch app will have.
 */

/** How often the watch tells the phone it's still showing. */
const HELLO_EVERY_MS = 3000;
const GAP = 90;
const CAPTION_H = 44;
const PAD = 32;
const PAGE_BG = "#07090C";

/** Keyboard shortcuts for the watch (when the phone screen doesn't have focus). */
const KEYS: Record<string, WatchButton> = {
  Enter: "start",
  ArrowUp: "up",
  ArrowDown: "down",
  Escape: "back",
  l: "light",
  L: "light",
};

export default function DemoScreen() {
  const [face, setFace] = useState<WatchFaceState | null>(null);
  const linkRef = useRef<WatchLink | null>(null);
  const geo = watchGeometry(WATCH.px);
  const phoneSrc = useMemo(phoneUrl, []);

  // Scale the whole scene to fit the browser window.
  const { width: vw, height: vh } = useWindowDimensions();
  const sceneW = PHONE_SIZE.width + GAP + geo.width;
  const sceneH = Math.max(PHONE_SIZE.height, geo.height) + CAPTION_H;
  const scale = Math.min(1, (vw - PAD * 2) / sceneW, (vh - PAD * 2) / sceneH);

  useEffect(() => {
    document.title = "SoloCrew · phone + watch";
    const link = openWatchLink((msg) => {
      if (msg.type === "state") setFace(msg.face);
    });
    linkRef.current = link;
    link?.post({ type: "hello" });
    const hello = setInterval(() => link?.post({ type: "hello" }), HELLO_EVERY_MS);
    const bye = () => link?.post({ type: "bye" });
    window.addEventListener("beforeunload", bye);
    return () => {
      clearInterval(hello);
      window.removeEventListener("beforeunload", bye);
      bye();
      link?.close();
    };
  }, []);

  function press(button: WatchButton) {
    linkRef.current?.post({ type: "button", button });
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const button = KEYS[e.key];
      if (!button) return;
      e.preventDefault();
      press(button);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <View style={styles.page}>
      <View style={{ width: sceneW * scale, height: sceneH * scale }}>
        <View style={[styles.scene, { width: sceneW, height: sceneH, transform: [{ scale }] }]}>
          <View style={styles.column}>
            <PhoneFrame>
              {React.createElement("iframe", {
                src: phoneSrc,
                title: "SoloCrew phone app",
                style: { border: 0, width: "100%", height: "100%", display: "block", background: "#0F1419" },
              })}
            </PhoneFrame>
            <Text style={styles.caption}>Phone · SoloCrew app</Text>
          </View>

          <View style={styles.column}>
            {face ? (
              <GarminWatchFace {...face} onButton={press} />
            ) : (
              <View style={{ width: geo.width, height: geo.height }}>
                <WatchHardware device={WATCH} pressed={null} />
                <View style={[styles.waiting, { left: geo.cx - WATCH.px / 2, top: geo.cy - WATCH.px / 2, width: WATCH.px, height: WATCH.px }]}>
                  <Text style={styles.waitingText}>Connecting to phone…</Text>
                </View>
              </View>
            )}
            <Text style={styles.caption}>
              Watch · {WATCH.name} · {WATCH.px}×{WATCH.px} {WATCH.display} · keys: ↑/↓ swipe, Enter START, Esc BACK, L hold START
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

/**
 * The phone frame loads the app itself (?view=phone). Anything else in the
 * address is handed to it.
 */
function phoneUrl() {
  const params = new URLSearchParams(window.location.search);
  params.delete("view");
  params.set("view", "phone");
  const extra = new URLSearchParams(window.location.search);
  extra.delete("view");
  if ([...extra.keys()].length) window.history.replaceState(null, "", window.location.pathname);
  return `${window.location.pathname}?${params.toString()}`;
}

const styles = StyleSheet.create({
  page: { flex: 1, minHeight: "100%", backgroundColor: PAGE_BG, alignItems: "center", justifyContent: "center", padding: PAD },
  scene: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    transformOrigin: "top left",
  },
  column: { alignItems: "center", justifyContent: "center", gap: 14 },
  caption: { color: "#8A939E", fontSize: 13, fontWeight: "600", letterSpacing: 0.5 },
  waiting: { position: "absolute", borderRadius: 9999, alignItems: "center", justifyContent: "center" },
  waitingText: { color: "#8A939E", fontSize: 20, fontWeight: "700" },
});
