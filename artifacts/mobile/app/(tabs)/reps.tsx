import React, { useState } from "react";
import {
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "@/context/AppContext";
import { EXERCISES, EXERCISE_GROUPS } from "@/types/exercise";
import { ExerciseCard } from "@/components/ExerciseCard";

const COLORS = {
  background: "#020617",
  surface: "#0f172a",
  border: "#334155",
  text: "#f1f5f9",
  textMuted: "#94a3b8",
  textDim: "#64748b",
  tint: "#10b981",
};

function formatDisplayDate(dateStr: string): string {
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  if (dateStr === todayStr) return "Today";
  const d = new Date(dateStr + "T00:00:00");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d.getDate()} ${months[d.getMonth()]}`;
}

export default function RepsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { selectedDate, totals, yesterdayTotals } = useApp();
  const [searchQuery, setSearchQuery] = useState("");

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : 0;

  const query = searchQuery.trim().toLowerCase();
  const filteredGroups = EXERCISE_GROUPS.map((group) => ({
    ...group,
    exercises: group.exercises.filter(
      (e) =>
        !query ||
        e.label.toLowerCase().includes(query) ||
        e.muscles.some((m) => m.toLowerCase().includes(query)) ||
        group.label.toLowerCase().includes(query)
    ),
  })).filter((g) => g.exercises.length > 0);

  return (
    <View style={[styles.container, { paddingTop: topPadding }]}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <View style={styles.headerBar}>
        <View>
          <Text style={styles.appTitle}>Rep Market</Text>
          <Text style={styles.dateSubtitle}>{formatDisplayDate(selectedDate)}</Text>
        </View>
      </View>

      <View style={styles.searchWrapper}>
        <Feather name="search" size={16} color="#64748b" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search exercises, muscles…"
          placeholderTextColor="#475569"
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
        {searchQuery.length > 0 && Platform.OS !== "ios" && (
          <Feather
            name="x"
            size={16}
            color="#64748b"
            onPress={() => setSearchQuery("")}
            style={styles.clearIcon}
          />
        )}
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding + 100 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {filteredGroups.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="search" size={28} color="#334155" />
            <Text style={styles.emptyText}>No exercises found</Text>
          </View>
        ) : (
          filteredGroups.map((group) => (
            <View key={group.key} style={styles.group}>
              <View style={styles.groupHeaderRow}>
                <View style={[styles.groupAccent, { backgroundColor: group.color }]} />
                <Text style={styles.groupLabel}>{group.label}</Text>
              </View>
              {group.exercises.map((exercise) => (
                <ExerciseCard
                  key={exercise.type}
                  exercise={exercise}
                  total={totals[exercise.type] ?? 0}
                  yesterdayTotal={yesterdayTotals[exercise.type] ?? 0}
                  onInfoPress={() => {
                    router.push({
                      pathname: "/detail",
                      params: { type: exercise.type },
                    });
                  }}
                />
              ))}
            </View>
          ))
        )}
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
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    backgroundColor: "#0f172a",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#1e293b",
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  searchIcon: { flexShrink: 0 },
  searchInput: {
    flex: 1,
    color: "#f1f5f9",
    fontSize: 15,
    padding: 0,
  },
  clearIcon: { flexShrink: 0, padding: 2 },
  empty: {
    alignItems: "center",
    paddingTop: 60,
    gap: 12,
  },
  emptyText: {
    color: "#475569",
    fontSize: 14,
  },
  scrollContent: {
    paddingTop: 8,
  },
  group: {
    marginBottom: 4,
  },
  groupHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
  },
  groupAccent: {
    width: 3,
    height: 14,
    borderRadius: 2,
  },
  groupLabel: {
    color: "#94a3b8",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
});
