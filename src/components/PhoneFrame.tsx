import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet } from "react-native";

/**
 * A generic modern phone seen from the front: thin black bezel, rounded
 * corners, punch-hole camera, status bar and side buttons. Whatever is
 * passed as children fills the screen below the status bar.
 */

export const PHONE_SCREEN = { width: 390, height: 844 };
const BEZEL = 12;
const STATUS_H = 34;
export const PHONE_SIZE = { width: PHONE_SCREEN.width + BEZEL * 2, height: PHONE_SCREEN.height + BEZEL * 2 };

export default function PhoneFrame({ children }: { children: React.ReactNode }) {
  const time = useClock();
  return (
    <View style={styles.wrap}>
      {/* Side buttons: volume on the left, power on the right. */}
      <View style={[styles.sideBtn, { left: -3, top: 170, height: 60 }]} />
      <View style={[styles.sideBtn, { left: -3, top: 245, height: 60 }]} />
      <View style={[styles.sideBtn, { right: -3, top: 210, height: 90 }]} />

      <View style={styles.body}>
        <View style={styles.screen}>
          <View style={styles.statusBar}>
            <Text style={styles.statusText}>{time}</Text>
            <View style={styles.camera} />
            <View style={styles.statusIcons}>
              <Signal />
              <Battery />
            </View>
          </View>
          <View style={styles.content}>{children}</View>
          <View style={styles.homeBar} />
        </View>
      </View>
    </View>
  );
}

function useClock() {
  const fmt = () => new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M$/i, "");
  const [time, setTime] = useState(fmt);
  useEffect(() => {
    const t = setInterval(() => setTime(fmt()), 15000);
    return () => clearInterval(t);
  }, []);
  return time;
}

function Signal() {
  return (
    <View style={styles.signal}>
      {[5, 7, 9, 11].map((h) => (
        <View key={h} style={[styles.signalBar, { height: h }]} />
      ))}
    </View>
  );
}

function Battery() {
  return (
    <View style={styles.batteryRow}>
      <View style={styles.battery}>
        <View style={styles.batteryFill} />
      </View>
      <View style={styles.batteryCap} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: PHONE_SIZE.width, height: PHONE_SIZE.height },
  sideBtn: { position: "absolute", width: 4, borderRadius: 2, backgroundColor: "#3C3F44" },
  body: {
    flex: 1,
    borderRadius: 54,
    backgroundColor: "#0B0C0E",
    borderWidth: 2,
    borderColor: "#4A4E55",
    padding: BEZEL - 2,
    // Soft shadow under the phone, like a product shot.
    boxShadow: "0 30px 60px rgba(0,0,0,0.55)",
  },
  screen: { flex: 1, borderRadius: 44, overflow: "hidden", backgroundColor: "#0F1419" },
  statusBar: {
    height: STATUS_H,
    paddingHorizontal: 26,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#0F1419",
  },
  statusText: { color: "#FFF", fontSize: 14, fontWeight: "600", width: 60 },
  camera: { width: 11, height: 11, borderRadius: 6, backgroundColor: "#000", borderWidth: 1, borderColor: "#1C1F24" },
  statusIcons: { flexDirection: "row", alignItems: "center", gap: 6, width: 60, justifyContent: "flex-end" },
  signal: { flexDirection: "row", alignItems: "flex-end", gap: 1.5 },
  signalBar: { width: 3, borderRadius: 1, backgroundColor: "#FFF" },
  batteryRow: { flexDirection: "row", alignItems: "center" },
  battery: { width: 22, height: 11, borderRadius: 3, borderWidth: 1, borderColor: "#FFFFFF99", padding: 1 },
  batteryFill: { flex: 1, width: "80%", borderRadius: 1.5, backgroundColor: "#FFF" },
  batteryCap: { width: 2, height: 4, borderTopRightRadius: 1, borderBottomRightRadius: 1, backgroundColor: "#FFFFFF99" },
  content: { flex: 1, paddingBottom: 16, backgroundColor: "#161D26" },
  homeBar: {
    position: "absolute",
    bottom: 7,
    alignSelf: "center",
    width: 130,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#FFFFFFB0",
  },
});
