import React from "react";
import {
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "@/context/AppContext";
import { EXERCISES } from "@/types/exercise";
import { ExerciseCard } from "@/components/ExerciseCard";

const COLORS = {
  background: "#020617",
  surface: "#0f172a",
  border: "#334155",
  text: "#f1f5f9",
  textMuted: "#94a3b8",
  textDim: "#64748b",
  tint: "#10b981",
  blue: "#3b82f6",
};

function formatDisplayDate(dateStr: string): string {
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  if (dateStr === todayStr) return "Today";

  const d = new Date(dateStr + "T00:00:00");
  const day = d.getDate();
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  return `${day} ${months[d.getMonth()]}`;
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { selectedDate, totals, yesterdayTotals } = useApp();

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : 0;

  const totalToday = totals.pushups + totals.planks + totals.squats;

  return (
    <View style={[styles.container, { paddingTop: topPadding }]}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <View style={styles.headerBar}>
        <View>
          <Text style={styles.appTitle}>Rep Market</Text>
          <Text style={styles.dateSubtitle}>{formatDisplayDate(selectedDate)}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.summaryBanner}>
          <Text style={styles.summaryLabel}>Today's total</Text>
          <Text style={styles.summaryValue}>{totalToday}</Text>
          <Text style={styles.summaryUnit}>actions</Text>
        </View>

        {EXERCISES.map((exercise) => {
          const total = totals[exercise.type];
          const yesterday = yesterdayTotals[exercise.type];

          return (
            <ExerciseCard
              key={exercise.type}
              exercise={exercise}
              total={total}
              yesterdayTotal={yesterday}
              onInfoPress={() => {
                router.push({
                  pathname: "/detail",
                  params: { type: exercise.type },
                });
              }}
            />
          );
        })}
      </ScrollView>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#020617",
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1e293b",
  },
  appTitle: {
    color: "#f1f5f9",
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  dateSubtitle: {
    color: "#64748b",
    fontSize: 13,
    marginTop: 1,
  },
  scrollContent: {
    paddingTop: 16,
  },
  summaryBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 12,
    backgroundColor: "#0f172a",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#1e293b",
  },
  summaryLabel: {
    color: "#64748b",
    fontSize: 13,
    flex: 1,
  },
  summaryValue: {
    color: "#f1f5f9",
    fontSize: 20,
    fontWeight: "800",
  },
  summaryUnit: {
    color: "#64748b",
    fontSize: 13,
  },
});
