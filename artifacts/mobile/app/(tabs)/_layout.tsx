import { BlurView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Tabs } from "expo-router";
import { Icon, Label, NativeTabs } from "expo-router/unstable-native-tabs";
import { SymbolView } from "expo-symbols";
import { Feather } from "@expo/vector-icons";
import React from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ACTIVE = "#10b981";
const INACTIVE = "#64748b";
const BAR_BG = "#0b1120";
const BORDER = "#1e293b";

type TabItem = {
  name: string;
  label: string;
  icon: string;
  sfIcon?: string;
  isModal?: boolean;
};

const TABS: TabItem[] = [
  { name: "index", label: "Market", icon: "trending-up", sfIcon: "chart.line.uptrend.xyaxis" },
  { name: "session", label: "Sessions", icon: "play-circle", sfIcon: "play.circle" },
  { name: "reps", label: "Reps", icon: "activity", sfIcon: "figure.strengthtraining.traditional" },
  { name: "progress", label: "Progress", icon: "bar-chart-2", sfIcon: "chart.bar" },
  { name: "profile", label: "Profile", icon: "user", sfIcon: "person" },
];

function CustomTabBar({ navigation, state }: { navigation: any; state: any }) {
  const insets = useSafeAreaInsets();
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";

  const activeRoute = state.routes[state.index]?.name ?? "index";

  const barHeight = 58;
  const bottomPad = isWeb ? 0 : insets.bottom;

  return (
    <View
      style={[
        styles.bar,
        {
          height: barHeight + bottomPad,
          paddingBottom: bottomPad,
        },
      ]}
    >
      {isIOS && (
        <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
      )}
      <View style={[StyleSheet.absoluteFill, styles.barBg]} />

      {TABS.map((tab) => {
        const isActive = activeRoute === tab.name;
        const iconColor = isActive ? ACTIVE : INACTIVE;
        const labelColor = isActive ? ACTIVE : INACTIVE;

        return (
          <Pressable
            key={tab.name}
            style={({ pressed }) => [styles.tabItem, { opacity: pressed ? 0.7 : 1 }]}
            onPress={() => navigation.navigate(tab.name)}
          >
            {isIOS && tab.sfIcon ? (
              <SymbolView name={tab.sfIcon} tintColor={iconColor} size={24} />
            ) : (
              <Feather name={tab.icon as any} size={22} color={iconColor} />
            )}
            <Text style={[styles.tabLabel, { color: labelColor }]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function NativeTabLayout() {
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index">
        <Icon sf={{ default: "chart.line.uptrend.xyaxis", selected: "chart.line.uptrend.xyaxis" }} />
        <Label>Market</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="session">
        <Icon sf={{ default: "play.circle", selected: "play.circle.fill" }} />
        <Label>Sessions</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="reps">
        <Icon sf={{ default: "figure.strengthtraining.traditional", selected: "figure.strengthtraining.traditional" }} />
        <Label>Reps</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="progress">
        <Icon sf={{ default: "chart.bar", selected: "chart.bar.fill" }} />
        <Label>Progress</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <Icon sf={{ default: "person", selected: "person.fill" }} />
        <Label>Profile</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="session" />
      <Tabs.Screen name="reps" />
      <Tabs.Screen name="progress" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

export default function TabLayout() {
  if (isLiquidGlassAvailable()) {
    return <NativeTabLayout />;
  }
  return <ClassicTabLayout />;
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
    overflow: "hidden",
  },
  barBg: {
    backgroundColor: BAR_BG,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-start",
    paddingTop: 6,
    gap: 3,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: "500",
    letterSpacing: 0.2,
  },
});
