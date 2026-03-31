import { BlurView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Tabs, usePathname } from "expo-router";
import { Icon, Label, NativeTabs } from "expo-router/unstable-native-tabs";
import { SymbolView } from "expo-symbols";
import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CalendarModal } from "@/components/CalendarModal";
import { useApp } from "@/context/AppContext";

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
  { name: "index", label: "Today", icon: "home", sfIcon: "house" },
  { name: "session", label: "Session", icon: "play-circle", sfIcon: "play.circle" },
  { name: "progress", label: "Progress", icon: "bar-chart-2", sfIcon: "chart.bar" },
  { name: "calendar-tab", label: "Calendar", icon: "calendar", sfIcon: "calendar", isModal: true },
  { name: "profile", label: "Profile", icon: "user", sfIcon: "person" },
];

function CustomTabBar({ navigation, state }: { navigation: any; state: any }) {
  const insets = useSafeAreaInsets();
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";
  const pathname = usePathname();
  const [calendarVisible, setCalendarVisible] = useState(false);
  const { selectedDate, setSelectedDate } = useApp();

  const activeRoute = state.routes[state.index]?.name ?? "index";

  const barHeight = 58;
  const bottomPad = isWeb ? 0 : insets.bottom;

  return (
    <>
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
          const isActive = activeRoute === tab.name && !calendarVisible;
          const isCalendar = tab.isModal;
          const iconColor = isActive || (isCalendar && calendarVisible) ? ACTIVE : INACTIVE;
          const labelColor = isActive || (isCalendar && calendarVisible) ? ACTIVE : INACTIVE;

          return (
            <Pressable
              key={tab.name}
              style={({ pressed }) => [styles.tabItem, { opacity: pressed ? 0.7 : 1 }]}
              onPress={() => {
                if (isCalendar) {
                  setCalendarVisible(true);
                } else {
                  navigation.navigate(tab.name);
                }
              }}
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

      <CalendarModal
        visible={calendarVisible}
        selectedDate={selectedDate}
        onClose={() => setCalendarVisible(false)}
        onSelectDate={(date) => {
          setSelectedDate(date);
          setCalendarVisible(false);
        }}
      />
    </>
  );
}

function NativeTabLayout() {
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index">
        <Icon sf={{ default: "house", selected: "house.fill" }} />
        <Label>Today</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="session">
        <Icon sf={{ default: "play.circle", selected: "play.circle.fill" }} />
        <Label>Session</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="progress">
        <Icon sf={{ default: "chart.bar", selected: "chart.bar.fill" }} />
        <Label>Progress</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="calendar-tab">
        <Icon sf={{ default: "calendar", selected: "calendar" }} />
        <Label>Calendar</Label>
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
      <Tabs.Screen name="progress" />
      <Tabs.Screen name="calendar-tab" />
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
