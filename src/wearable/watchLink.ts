/**
 * The link between the SoloCrew phone app and the watch, using the
 * browser's BroadcastChannel. It plays the part Connect IQ messaging will
 * play with a real watch: the phone sends what to show, and the watch sends
 * back button presses.
 *
 * Web only. Returns null where BroadcastChannel isn't available.
 */
import { Platform } from "react-native";
import type { WatchButton, WatchFaceState } from "../components/GarminWatchFace";

export type WatchLinkMessage =
  /** Watch is showing and wants the current state (sent every few seconds). */
  | { type: "hello" }
  /** Watch went away. */
  | { type: "bye" }
  /** Phone → watch: what to draw. */
  | { type: "state"; face: WatchFaceState }
  /** Watch → phone: a button press. */
  | { type: "button"; button: WatchButton };

const CHANNEL = "solocrew-watch";

export interface WatchLink {
  post: (msg: WatchLinkMessage) => void;
  close: () => void;
}

export function openWatchLink(onMessage: (msg: WatchLinkMessage) => void): WatchLink | null {
  if (typeof BroadcastChannel === "undefined") return null;
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (e: MessageEvent<WatchLinkMessage>) => onMessage(e.data);
  return {
    post: (msg) => channel.postMessage(msg),
    close: () => channel.close(),
  };
}

/**
 * Which page to show on the web:
 * - "demo": phone and watch side by side (the default on a wide screen)
 * - "phone": just the SoloCrew app (what the demo's phone frame loads, and
 *   the default on a narrow screen or on a real phone)
 */
export type AppView = "demo" | "phone";

/** Screens narrower than this skip the demo and show the app directly. */
const DEMO_MIN_WIDTH = 900;

export function currentView(): AppView {
  if (Platform.OS !== "web" || typeof window === "undefined") return "phone";
  const view = new URLSearchParams(window.location.search).get("view");
  if (view === "phone") return "phone";
  if (view === "demo") return "demo";
  // Inside a frame we're always the phone.
  if (window.top !== window.self) return "phone";
  return window.innerWidth >= DEMO_MIN_WIDTH ? "demo" : "phone";
}
