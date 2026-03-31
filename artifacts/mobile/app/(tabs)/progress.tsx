import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { getActivityForDates, getRecordsByDate } from "@/storage/db";
import { EXERCISE_GROUPS, ExerciseMeta } from "@/types/exercise";

const C = {
  bg: "#020617",
  surface: "#0f172a",
  elevated: "#1e293b",
  border: "#1e293b",
  accent: "#10b981",
  accentDim: "rgba(16,185,129,0.08)",
  accentBorder: "rgba(16,185,129,0.2)",
  text: "#f1f5f9",
  dim: "#64748b",
  dimMid: "#94a3b8",
  today: "#10b981",
};

const SESSIONS_LOG_KEY = "repmarket_sessions_log";

interface SavedSession {
  id: string;
  date: string;
  timestamp: number;
  durationSeconds: number;
  entries: { type: string; value: number }[];
}

const EXERCISE_META: Record<string, ExerciseMeta> = Object.fromEntries(
  EXERCISE_GROUPS.flatMap((g) => g.exercises).map((e) => [e.type, e])
);

const GROUP_META: Record<string, { label: string; color: string; key: string }> = {
  upper: { key: "upper", label: "UPPER", color: "#10b981" },
  lower: { key: "lower", label: "LOWER", color: "#f59e0b" },
  core: { key: "core", label: "CORE", color: "#3b82f6" },
};

const TYPE_TO_GROUP: Record<string, string> = {};
EXERCISE_GROUPS.forEach((g) => g.exercises.forEach((e) => (TYPE_TO_GROUP[e.type] = g.key)));

function todayString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function dateString(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return "";
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m}min ${s}s` : `${m}min`;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

const HEAT_COLORS = [
  "transparent",
  "rgba(16,185,129,0.14)",
  "rgba(16,185,129,0.30)",
  "rgba(16,185,129,0.50)",
  "rgba(16,185,129,0.70)",
  "rgba(16,185,129,0.90)",
];

function getHeatLevel(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  const ratio = value / max;
  if (ratio <= 0.2) return 1;
  if (ratio <= 0.4) return 2;
  if (ratio <= 0.6) return 3;
  if (ratio <= 0.8) return 4;
  return 5;
}

const MONTH_NAMES = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];
const DAY_LABELS = ["Mo","Tu","We","Th","Fr","Sa","Su"];

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getStartDayOfWeek(year: number, month: number) {
  const d = new Date(year, month, 1).getDay();
  return d === 0 ? 6 : d - 1;
}

function buildMonthDates(year: number, month: number): string[] {
  const count = getDaysInMonth(year, month);
  return Array.from({ length: count }, (_, i) => dateString(year, month, i + 1));
}

export default function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const topPad = insets.top + 12;

  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(todayString());
  const [activityMap, setActivityMap] = useState<Record<string, number>>({});
  const [sessions, setSessions] = useState<SavedSession[]>([]);
  const [groupData, setGroupData] = useState<
    { groupKey: string; exercises: { meta: ExerciseMeta; total: number }[] }[]
  >([]);
  const [loading, setLoading] = useState(false);

  const loadMonthActivity = useCallback(async (year: number, month: number) => {
    const dates = buildMonthDates(year, month);
    const totals = await getActivityForDates(dates);
    const map: Record<string, number> = {};
    dates.forEach((d) => { map[d] = totals[d] ?? 0; });
    try {
      const raw = await AsyncStorage.getItem(SESSIONS_LOG_KEY);
      const all: SavedSession[] = raw ? JSON.parse(raw) : [];
      all.forEach((s) => {
        if (dates.includes(s.date) && map[s.date] === 0) map[s.date] = 1;
      });
    } catch {}
    setActivityMap(map);
  }, []);

  const loadDayDetail = useCallback(async (date: string) => {
    setLoading(true);
    try {
      const [records, raw] = await Promise.all([
        getRecordsByDate(date),
        AsyncStorage.getItem(SESSIONS_LOG_KEY),
      ]);

      const allSessions: SavedSession[] = raw ? JSON.parse(raw) : [];
      const daySessions = allSessions
        .filter((s) => s.date === date)
        .sort((a, b) => b.timestamp - a.timestamp);
      setSessions(daySessions);

      const totalsPerType: Record<string, number> = {};
      records.forEach((r) => {
        totalsPerType[r.exercise_type] = (totalsPerType[r.exercise_type] ?? 0) + r.value;
      });

      const built = EXERCISE_GROUPS.map((g) => ({
        groupKey: g.key,
        exercises: g.exercises
          .map((e) => ({ meta: e, total: totalsPerType[e.type] ?? 0 }))
          .filter((x) => x.total > 0),
      })).filter((g) => g.exercises.length > 0);

      setGroupData(built);
    } catch {
      setSessions([]);
      setGroupData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadMonthActivity(viewYear, viewMonth);
      loadDayDetail(selectedDate);
    }, [viewYear, viewMonth, selectedDate])
  );

  useEffect(() => {
    loadMonthActivity(viewYear, viewMonth);
  }, [viewYear, viewMonth]);

  useEffect(() => {
    loadDayDetail(selectedDate);
  }, [selectedDate]);

  const goToPrevMonth = () => {
    if (viewMonth === 0) { setViewYear((y) => y - 1); setViewMonth(11); }
    else setViewMonth((m) => m - 1);
  };
  const goToNextMonth = () => {
    if (viewMonth === 11) { setViewYear((y) => y + 1); setViewMonth(0); }
    else setViewMonth((m) => m + 1);
  };

  const today = todayString();
  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const startOffset = getStartDayOfWeek(viewYear, viewMonth);
  const monthMax = Math.max(...Object.values(activityMap).filter((v) => v > 0), 1);

  const cells: (string | null)[] = [
    ...Array(startOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => dateString(viewYear, viewMonth, i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const selectedLabel = (() => {
    if (!selectedDate) return "";
    const d = new Date(selectedDate + "T00:00:00");
    return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  })();

  const totalSessionDuration = sessions.reduce((s, ses) => s + (ses.durationSeconds ?? 0), 0);

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      <View style={styles.header}>
        <Text style={styles.title}>Progress</Text>
        <Text style={styles.subtitle}>Activity overview</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Calendar card */}
        <View style={styles.calCard}>
          <View style={styles.calHeader}>
            <Pressable onPress={goToPrevMonth} style={styles.navBtn} hitSlop={12}>
              <Feather name="chevron-left" size={20} color={C.dimMid} />
            </Pressable>
            <Text style={styles.calTitle}>
              {MONTH_NAMES[viewMonth]} {viewYear}
            </Text>
            <Pressable onPress={goToNextMonth} style={styles.navBtn} hitSlop={12}>
              <Feather name="chevron-right" size={20} color={C.dimMid} />
            </Pressable>
          </View>

          <View style={styles.dayLabelsRow}>
            {DAY_LABELS.map((l) => (
              <Text key={l} style={styles.dayLabel}>{l}</Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((date, idx) => {
              if (!date) return <View key={`empty-${idx}`} style={styles.cell} />;
              const isToday = date === today;
              const isSelected = date === selectedDate;
              const val = activityMap[date] ?? 0;
              const level = getHeatLevel(val, monthMax);
              const heatBg = HEAT_COLORS[level];
              return (
                <Pressable
                  key={date}
                  style={[
                    styles.cell,
                    { backgroundColor: isSelected ? C.accent : heatBg },
                    isToday && !isSelected && styles.cellToday,
                  ]}
                  onPress={() => setSelectedDate(date)}
                >
                  <Text
                    style={[
                      styles.cellText,
                      isSelected && styles.cellTextSelected,
                      isToday && !isSelected && styles.cellTextToday,
                      !isSelected && level >= 4 && styles.cellTextHot,
                    ]}
                  >
                    {parseInt(date.split("-")[2], 10)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Heatmap legend */}
          <View style={styles.legend}>
            <Text style={styles.legendLabel}>Less</Text>
            {HEAT_COLORS.map((color, i) => (
              <View
                key={i}
                style={[
                  styles.legendDot,
                  { backgroundColor: i === 0 ? C.elevated : color },
                ]}
              />
            ))}
            <Text style={styles.legendLabel}>More</Text>
          </View>
        </View>

        {/* Day detail */}
        <View style={styles.detailSection}>
          <Text style={styles.detailTitle}>{selectedLabel}</Text>

          {loading ? (
            <Text style={styles.emptyText}>Loading…</Text>
          ) : sessions.length === 0 && groupData.length === 0 ? (
            <View style={styles.emptyCard}>
              <Feather name="calendar" size={28} color={C.dim} />
              <Text style={styles.emptyText}>No activity on this day</Text>
            </View>
          ) : (
            <>
              {/* Session summary chips */}
              {sessions.length > 0 && (
                <View style={styles.chipsRow}>
                  <View style={styles.chip}>
                    <Feather name="layers" size={12} color={C.accent} />
                    <Text style={styles.chipText}>
                      {sessions.length} {sessions.length === 1 ? "session" : "sessions"}
                    </Text>
                  </View>
                  {totalSessionDuration > 0 && (
                    <View style={styles.chip}>
                      <Feather name="clock" size={12} color={C.accent} />
                      <Text style={styles.chipText}>{formatDuration(totalSessionDuration)} total</Text>
                    </View>
                  )}
                </View>
              )}

              {/* Muscle group totals */}
              {groupData.length > 0 && (
                <View style={styles.groupsCard}>
                  {groupData.map((g, gi) => {
                    const gm = GROUP_META[g.groupKey];
                    return (
                      <View
                        key={g.groupKey}
                        style={[styles.groupBlock, gi < groupData.length - 1 && styles.groupBorder]}
                      >
                        <View style={styles.groupHeader}>
                          <View style={[styles.groupDot, { backgroundColor: gm.color }]} />
                          <Text style={[styles.groupLabel, { color: gm.color }]}>{gm.label}</Text>
                        </View>
                        {g.exercises.map(({ meta, total }) => (
                          <View key={meta.type} style={styles.exRow}>
                            <Text style={styles.exEmoji}>{meta.emoji}</Text>
                            <Text style={styles.exName}>{meta.label}</Text>
                            <Text style={[styles.exValue, { color: meta.color }]}>
                              {meta.inputType === "stopwatch"
                                ? formatDuration(total)
                                : `${total} ${meta.unitLabel}`}
                            </Text>
                          </View>
                        ))}
                      </View>
                    );
                  })}
                </View>
              )}

              {/* Session log */}
              {sessions.length > 0 && (
                <View style={styles.sessionsCard}>
                  <View style={styles.sessionsHeader}>
                    <Feather name="list" size={13} color={C.dim} />
                    <Text style={styles.sessionsHeaderText}>SESSIONS</Text>
                  </View>
                  {sessions.map((ses, si) => (
                    <View
                      key={ses.id}
                      style={[styles.sesBlock, si < sessions.length - 1 && styles.sesBorder]}
                    >
                      <View style={styles.sesHeader}>
                        <Feather name="clock" size={11} color={C.accent} />
                        <Text style={styles.sesTime}>{formatTime(ses.timestamp)}</Text>
                        {(ses.durationSeconds ?? 0) > 0 && (
                          <Text style={styles.sesDuration}>
                            · {formatDuration(ses.durationSeconds)}
                          </Text>
                        )}
                      </View>
                      <View style={styles.sesEntries}>
                        {ses.entries.map(({ type, value }) => {
                          const meta = EXERCISE_META[type];
                          if (!meta) return null;
                          return (
                            <View key={type} style={styles.sesEntry}>
                              <Text style={styles.sesEntryEmoji}>{meta.emoji}</Text>
                              <Text style={styles.sesEntryName}>{meta.label}</Text>
                              <Text style={[styles.sesEntryValue, { color: meta.color }]}>
                                {meta.inputType === "stopwatch"
                                  ? formatDuration(value)
                                  : `${value} ${meta.unitLabel}`}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: { paddingHorizontal: 20, paddingBottom: 16 },
  title: { fontSize: 26, fontWeight: "800", color: C.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 13, color: C.dim, marginTop: 2 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 40 },

  calCard: {
    backgroundColor: C.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
  },
  calHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  calTitle: { fontSize: 16, fontWeight: "700", color: C.text },
  navBtn: { padding: 4 },
  dayLabelsRow: { flexDirection: "row", marginBottom: 6 },
  dayLabel: {
    flex: 1,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "600",
    color: C.dim,
    letterSpacing: 0.3,
  },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    gap: 2,
  },
  cellSelected: { backgroundColor: C.accent },
  cellToday: { borderWidth: 1.5, borderColor: C.accent },
  cellText: { fontSize: 13, fontWeight: "500", color: C.dimMid },
  cellTextSelected: { color: "#020617", fontWeight: "800" },
  cellTextToday: { color: C.accent, fontWeight: "700" },
  cellTextHot: { color: "#f1f5f9", fontWeight: "700" },
  legend: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 5,
    marginTop: 12,
  },
  legendLabel: { fontSize: 10, color: C.dim, fontWeight: "500" },
  legendDot: {
    width: 14,
    height: 14,
    borderRadius: 4,
  },

  detailSection: { marginTop: 20 },
  detailTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: C.text,
    marginBottom: 14,
    letterSpacing: -0.2,
  },
  emptyCard: {
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 36,
    alignItems: "center",
    gap: 10,
  },
  emptyText: { color: C.dim, fontSize: 14, textAlign: "center" },

  chipsRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.accentDim,
    borderWidth: 1,
    borderColor: C.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flex: 1,
    justifyContent: "center",
  },
  chipText: { color: C.accent, fontSize: 13, fontWeight: "700" },

  groupsCard: {
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 14,
    overflow: "hidden",
  },
  groupBlock: { padding: 14 },
  groupBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
  },
  groupHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  groupDot: { width: 8, height: 8, borderRadius: 4 },
  groupLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  exRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 5,
    gap: 8,
  },
  exEmoji: { fontSize: 16, width: 24, textAlign: "center" },
  exName: { flex: 1, color: C.dimMid, fontSize: 14, fontWeight: "500" },
  exValue: { fontSize: 14, fontWeight: "700" },

  sessionsCard: {
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
  },
  sessionsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
  },
  sessionsHeaderText: {
    fontSize: 11,
    fontWeight: "800",
    color: C.dim,
    letterSpacing: 1,
  },
  sesBlock: { padding: 14 },
  sesBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
  },
  sesHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  sesTime: { fontSize: 12, fontWeight: "700", color: C.accent },
  sesDuration: { fontSize: 12, color: C.dim, fontWeight: "500" },
  sesEntries: { gap: 4 },
  sesEntry: { flexDirection: "row", alignItems: "center", gap: 8 },
  sesEntryEmoji: { fontSize: 14, width: 20, textAlign: "center" },
  sesEntryName: { flex: 1, color: C.dim, fontSize: 13 },
  sesEntryValue: { fontSize: 13, fontWeight: "700" },
});
