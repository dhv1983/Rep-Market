import React, { useState } from "react";
import {
  Platform,
  Pressable,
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
import { EXERCISE_GROUPS } from "@/types/exercise";
import { ExerciseCard } from "@/components/ExerciseCard";

type FilterKey = "all" | "upper" | "lower" | "core";
type SortKey = "alpha" | "reps";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "upper", label: "Upper" },
  { key: "lower", label: "Lower" },
  { key: "core", label: "Core" },
];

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
  const [activeFilter, setActiveFilter] = useState<FilterKey>("all");
  const [sortKey, setSortKey] = useState<SortKey>("alpha");

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : 0;

  const query = searchQuery.trim().toLowerCase();

  const allExercises = EXERCISE_GROUPS.flatMap((group) =>
    group.exercises.map((e) => ({ ...e, groupKey: group.key }))
  );

  const filteredExercises = allExercises
    .filter((e) => {
      const matchesGroup = activeFilter === "all" || e.groupKey === activeFilter;
      const matchesQuery =
        !query ||
        e.label.toLowerCase().includes(query) ||
        e.muscles.some((m) => m.toLowerCase().includes(query));
      return matchesGroup && matchesQuery;
    })
    .sort((a, b) => {
      if (sortKey === "alpha") return a.label.localeCompare(b.label);
      return (totals[b.type] ?? 0) - (totals[a.type] ?? 0);
    });

  return (
    <View style={[styles.container, { paddingTop: topPadding }]}>
      <StatusBar barStyle="light-content" backgroundColor="#020617" />

      <View style={styles.headerBar}>
        <View>
          <Text style={styles.appTitle}>Rep Market</Text>
          <Text style={styles.dateSubtitle}>{formatDisplayDate(selectedDate)}</Text>
        </View>
      </View>

      <View style={styles.searchWrapper}>
        <Feather name="search" size={16} color="#64748b" />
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
          />
        )}
      </View>

      <View style={styles.filtersRow}>
        <View style={styles.chipsGroup}>
          {FILTERS.map((f) => {
            const active = activeFilter === f.key;
            return (
              <Pressable
                key={f.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setActiveFilter(f.key)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          style={styles.sortBtn}
          onPress={() => setSortKey((s) => (s === "alpha" ? "reps" : "alpha"))}
        >
          <Feather
            name={sortKey === "alpha" ? "type" : "bar-chart-2"}
            size={14}
            color={sortKey !== "alpha" ? "#10b981" : "#64748b"}
          />
          <Text style={[styles.sortBtnText, sortKey !== "alpha" && styles.sortBtnTextActive]}>
            {sortKey === "alpha" ? "A–Z" : "Reps"}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding + 100 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {filteredExercises.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="search" size={28} color="#334155" />
            <Text style={styles.emptyText}>No exercises found</Text>
          </View>
        ) : (
          filteredExercises.map((exercise) => (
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
  searchInput: {
    flex: 1,
    color: "#f1f5f9",
    fontSize: 15,
    padding: 0,
  },
  filtersRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  chipsGroup: {
    flexDirection: "row",
    gap: 8,
    flex: 1,
    flexWrap: "wrap",
  },
  sortBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "#0f172a",
    borderWidth: 1,
    borderColor: "#1e293b",
  },
  sortBtnText: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: "600",
  },
  sortBtnTextActive: {
    color: "#10b981",
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "#0f172a",
    borderWidth: 1,
    borderColor: "#1e293b",
  },
  chipActive: {
    backgroundColor: "#10b981",
    borderColor: "#10b981",
  },
  chipText: {
    color: "#64748b",
    fontSize: 13,
    fontWeight: "600",
  },
  chipTextActive: {
    color: "#020617",
  },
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
    paddingTop: 4,
  },
});
