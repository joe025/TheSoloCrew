/**
 * Device speech I/O: the only file that knows which speech APIs exist.
 *
 * - Speaking uses expo-speech, which works in Expo Go, native builds and web.
 * - Listening uses the browser's Web Speech API (Chrome and Edge). In Expo Go
 *   on a phone there is no speech recognition, so `canListen()` is false and
 *   the UI falls back to typed/tapped commands. A native dev build could add
 *   recognition later (e.g. expo-speech-recognition) behind this same API.
 */
import { Platform } from "react-native";
import * as Speech from "expo-speech";

export function speak(text: string) {
  Speech.stop();
  Speech.speak(text, { rate: 1.0, pitch: 1.0, language: "en-US" });
}

export function stopSpeaking() {
  Speech.stop();
}

// Minimal typing for the browser API, which isn't in React Native's types.
interface BrowserRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

function recognitionConstructor(): (new () => BrowserRecognition) | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as (new () => BrowserRecognition) | null;
}

export function canListen(): boolean {
  return recognitionConstructor() !== null;
}

export interface ListenHandlers {
  onTranscript: (text: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

/** Listens for one phrase. Returns a function that stops listening early. */
export function listenOnce(handlers: ListenHandlers): () => void {
  const Ctor = recognitionConstructor();
  if (!Ctor) {
    handlers.onError("Speech recognition isn't available here. Type the command instead.");
    handlers.onEnd();
    return () => {};
  }
  const rec = new Ctor();
  rec.lang = "en-US";
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.onresult = (event) => {
    const text = event.results[0]?.[0]?.transcript ?? "";
    if (text) handlers.onTranscript(text);
  };
  rec.onerror = (event) => {
    const message =
      event.error === "not-allowed"
        ? "Microphone access was blocked. Allow it in the browser's address bar."
        : event.error === "no-speech"
          ? "Didn't hear anything. Try again."
          : `Speech recognition error: ${event.error}`;
    handlers.onError(message);
  };
  rec.onend = () => handlers.onEnd();
  rec.start();
  return () => rec.stop();
}
