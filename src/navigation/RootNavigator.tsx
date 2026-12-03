import React from "react";
import { NavigationContainer, DarkTheme } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import RaceSetupScreen from "../screens/RaceSetupScreen";
import FoodInventoryScreen from "../screens/FoodInventoryScreen";
import FuelingPlannerScreen from "../screens/FuelingPlannerScreen";
import ActiveDashboardScreen from "../screens/ActiveDashboardScreen";
import GarminScreen from "../screens/GarminScreen";
import GutTrackingScreen from "../screens/GutTrackingScreen";
import SummaryScreen from "../screens/SummaryScreen";
import { colors } from "../theme";

export type RootTabParamList = {
  RaceSetup: undefined;
  FoodInventory: undefined;
  FuelingPlanner: undefined;
  ActiveDashboard: undefined;
  Garmin: undefined;
  GutTracking: undefined;
  Summary: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    primary: colors.primary,
  },
};

export default function RootNavigator() {
  return (
    <NavigationContainer theme={navTheme}>
      <Tab.Navigator
        initialRouteName="RaceSetup"
        screenOptions={{
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
        }}
      >
        <Tab.Screen name="RaceSetup" component={RaceSetupScreen} options={{ title: "Race Setup" }} />
        <Tab.Screen name="FoodInventory" component={FoodInventoryScreen} options={{ title: "Inventory" }} />
        <Tab.Screen name="FuelingPlanner" component={FuelingPlannerScreen} options={{ title: "Planner" }} />
        <Tab.Screen name="ActiveDashboard" component={ActiveDashboardScreen} options={{ title: "Race Day" }} />
        <Tab.Screen name="Garmin" component={GarminScreen} options={{ title: "Garmin" }} />
        <Tab.Screen name="GutTracking" component={GutTrackingScreen} options={{ title: "Gut Log" }} />
        <Tab.Screen name="Summary" component={SummaryScreen} options={{ title: "Summary" }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
