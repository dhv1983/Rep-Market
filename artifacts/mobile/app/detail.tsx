import React, { useCallback, useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp, getLast7Days } from "@/context/AppContext";
import { EXERCISES, ExerciseType } from "@/types/exercise";
import { BarChart } from "@/components/BarChart";

const COLORS = {
  background: "#020617",
  surface: "#0f172a",
  surfaceElevated: "#1e293b",
  border: "#334155",
  text: "#f1f5f9",
  textMuted: "#94a3b8",
  textDim: "#64748b",
};

function formatTime(timestamp: number): string {
  const d = new Date(timestamp);
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  const s = String(d.getSeconds()).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function formatDateFull(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  const day = d.getDate();
  const months = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
  ];
  return `${day} de ${months[d.getMonth()]}`;
}

export default function DetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { type } = useLocalSearchParams<{ type: string }>();
  const { selectedDate, get7DayTotals, getEntriesForDate, setSelectedDate } = useApp();

  const exercise = EXERCISES.find((e) => e.type === type as ExerciseType);
  const [chartData, setChartData] = useState<Record<string, number>>({});
  const [entries, setEntries] = useState<Array<{ id: string; value: number; timestamp: number }>>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!exercise) return;
    setLoading(true);
    const [chart, dateEntries] = await Promise.all([
      get7DayTotals(exercise.type),
      getEntriesForDate(exercise.type, selectedDate),
    ]);
    setChartData(chart);
    setEntries(dateEntries);
    setLoading(false);
  }, [exercise, get7DayTotals, getEntriesForDate, selectedDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!exercise) {
    router.back();
    return null;
  }

  const totalForDate = entries.reduce((sum, e) => sum + e.value, 0);
  const days = getLast7Days(selectedDate);
  const avg = days.length > 0
    ? Math.round(
        days.reduce((sum, d) => sum + (chartData[d] || 0), 0) / days.length
      )
    : 0;

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : 0;

  return (
    <View style={[styles.container, { paddingTop: topPadding }]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.6 : 1 }]}
          hitSlop={8}
        >
          <Feather name="arrow-left" size={22} color={COLORS.text} />
        </Pressable>
        <View style={styles.headerInfo}>
          <View
            style={[styles.iconCircle, { backgroundColor: `${exercise.color}20` }]}
          >
            <Feather name={exercise.icon as any} size={16} color={exercise.color} />
          </View>
          <Text style={styles.headerTitle}>{exercise.label}</Text>
        </View>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>HOY</Text>
            <Text style={[styles.statValue, { color: exercise.color }]}>
              {totalForDate}
            </Text>
            <Text style={styles.statUnit}>{exercise.unitLabel}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>MEDIA 7 DÍAS</Text>
            <Text style={[styles.statValue, { color: exercise.color }]}>
              {avg}
            </Text>
            <Text style={styles.statUnit}>{exercise.unitLabel}/día</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Últimos 7 días</Text>
          <BarChart
            data={chartData}
            color={exercise.color}
            unitLabel={exercise.unitLabel}
            selectedDate={selectedDate}
            onSelectDate={(date) => {
              setSelectedDate(date);
              getEntriesForDate(exercise.type, date).then(setEntries);
            }}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{formatDateFull(selectedDate)}</Text>

          {loading ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>Cargando...</Text>
            </View>
          ) : entries.length === 0 ? (
            <View style={styles.emptyState}>
              <Feather name="inbox" size={28} color={COLORS.textDim} />
              <Text style={styles.emptyText}>Sin registros para este día</Text>
            </View>
          ) : (
            <View style={styles.entriesList}>
              {entries.map((entry, idx) => (
                <View key={entry.id} style={styles.entryRow}>
                  <View style={styles.entryIndex}>
                    <Text style={styles.entryIndexText}>{idx + 1}</Text>
                  </View>
                  <Text style={[styles.entryValue, { color: exercise.color }]}>
                    {entry.value}
                  </Text>
                  <Text style={styles.entryUnit}>{exercise.unitLabel}</Text>
                  <Text style={styles.entryTime}>{formatTime(entry.timestamp)}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#020617",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1e293b",
  },
  backBtn: {
    padding: 4,
    width: 36,
  },
  headerInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "700",
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  statsRow: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
  },
  statBox: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: COLORS.border,
  },
  statLabel: {
    color: COLORS.textDim,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 1,
  },
  statValue: {
    fontSize: 32,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  statUnit: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: 12,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 24,
    gap: 8,
  },
  emptyText: {
    color: COLORS.textDim,
    fontSize: 14,
  },
  entriesList: {
    gap: 8,
  },
  entryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#1e293b",
  },
  entryIndex: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#1e293b",
    alignItems: "center",
    justifyContent: "center",
  },
  entryIndexText: {
    color: COLORS.textDim,
    fontSize: 11,
    fontWeight: "600",
  },
  entryValue: {
    fontSize: 18,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  entryUnit: {
    color: COLORS.textMuted,
    fontSize: 13,
    flex: 1,
  },
  entryTime: {
    color: COLORS.textDim,
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
});
