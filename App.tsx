import React from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { RaceSessionProvider } from "./src/state/RaceSessionContext";
import { GarminRunProvider } from "./src/state/GarminRunContext";
import { WatchControllerProvider } from "./src/state/WatchControllerContext";
import RootNavigator from "./src/navigation/RootNavigator";
import DemoScreen from "./src/screens/DemoScreen";
import { currentView } from "./src/wearable/watchLink";

export default function App() {
  // On a wide browser window, show the phone and watch side by side. The
  // demo page holds no data itself: its phone frame loads this app again
  // with ?view=phone, and its watch mirrors that phone.
  if (currentView() === "demo") {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <DemoScreen />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <RaceSessionProvider>
        <GarminRunProvider>
          <WatchControllerProvider>
            <StatusBar style="light" />
            <RootNavigator />
          </WatchControllerProvider>
        </GarminRunProvider>
      </RaceSessionProvider>
    </SafeAreaProvider>
  );
}
