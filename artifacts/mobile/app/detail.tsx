import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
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
  negative: "#ef4444",
  negativeDim: "rgba(239,68,68,0.12)",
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
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  return `${months[d.getMonth()]} ${day}`;
}

type Entry = { id: string; value: number; timestamp: number };

interface EntryRowProps {
  entry: Entry;
  index: number;
  exerciseColor: string;
  unitLabel: string;
  onDelete: (id: string) => void;
  onEdit: (id: string, newValue: number) => void;
}

function EntryRow({ entry, index, exerciseColor, unitLabel, onDelete, onEdit }: EntryRowProps) {
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState(String(entry.value));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const startEdit = useCallback(() => {
    setEditValue(String(entry.value));
    setEditing(true);
    setTimeout(() => inputRef.current?.focus(), 80);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [entry.value]);

  const cancelEdit = useCallback(() => {
    setEditing(false);
    setEditValue(String(entry.value));
  }, [entry.value]);

  const confirmEdit = useCallback(() => {
    const num = parseInt(editValue, 10);
    if (!isNaN(num) && num > 0 && num !== entry.value) {
      onEdit(entry.id, num);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setEditing(false);
  }, [editValue, entry.id, entry.value, onEdit]);

  const handleDelete = useCallback(() => {
    if (confirmDelete) {
      onDelete(entry.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 2500);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  }, [confirmDelete, entry.id, onDelete]);

  if (editing) {
    return (
      <View style={[styles.entryRow, styles.entryRowEditing]}>
        <View style={styles.entryIndex}>
          <Text style={styles.entryIndexText}>{index + 1}</Text>
        </View>
        <TextInput
          ref={inputRef}
          style={[styles.editInput, { borderColor: exerciseColor }]}
          value={editValue}
          onChangeText={setEditValue}
          keyboardType="number-pad"
          returnKeyType="done"
          onSubmitEditing={confirmEdit}
          selectTextOnFocus
        />
        <Text style={styles.entryUnit}>{unitLabel}</Text>
        <View style={styles.editActions}>
          <Pressable
            onPress={confirmEdit}
            style={({ pressed }) => [
              styles.editActionBtn,
              { backgroundColor: exerciseColor, opacity: pressed ? 0.7 : 1 },
            ]}
            hitSlop={6}
          >
            <Feather name="check" size={14} color="#fff" />
          </Pressable>
          <Pressable
            onPress={cancelEdit}
            style={({ pressed }) => [
              styles.editActionBtn,
              { backgroundColor: COLORS.border, opacity: pressed ? 0.7 : 1 },
            ]}
            hitSlop={6}
          >
            <Feather name="x" size={14} color={COLORS.textMuted} />
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.entryRow, confirmDelete && styles.entryRowDeleting]}>
      <View style={styles.entryIndex}>
        <Text style={styles.entryIndexText}>{index + 1}</Text>
      </View>
      <Text style={[styles.entryValue, { color: exerciseColor }]}>
        {entry.value}
      </Text>
      <Text style={styles.entryUnit}>{unitLabel}</Text>
      <Text style={styles.entryTime}>{formatTime(entry.timestamp)}</Text>
      <View style={styles.rowActions}>
        <Pressable
          onPress={startEdit}
          hitSlop={8}
          style={({ pressed }) => [styles.rowActionBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Feather name="edit-2" size={14} color={COLORS.textDim} />
        </Pressable>
        <Pressable
          onPress={handleDelete}
          hitSlop={8}
          style={({ pressed }) => [
            styles.rowActionBtn,
            confirmDelete && styles.rowActionBtnDeleteConfirm,
            { opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Feather
            name={confirmDelete ? "alert-circle" : "trash-2"}
            size={14}
            color={confirmDelete ? COLORS.negative : COLORS.textDim}
          />
        </Pressable>
      </View>
    </View>
  );
}

export default function DetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { type } = useLocalSearchParams<{ type: string }>();
  const {
    selectedDate,
    get7DayTotals,
    getEntriesForDate,
    setSelectedDate,
    removeEntry,
    editEntry,
  } = useApp();

  const exercise = EXERCISES.find((e) => e.type === type as ExerciseType);
  const [chartData, setChartData] = useState<Record<string, number>>({});
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewDate, setViewDate] = useState(selectedDate);

  const loadData = useCallback(async (date: string) => {
    if (!exercise) return;
    setLoading(true);
    const [chart, dateEntries] = await Promise.all([
      get7DayTotals(exercise.type),
      getEntriesForDate(exercise.type, date),
    ]);
    setChartData(chart);
    setEntries(dateEntries);
    setLoading(false);
  }, [exercise, get7DayTotals, getEntriesForDate]);

  useEffect(() => {
    loadData(viewDate);
  }, [loadData, viewDate]);

  const handleDelete = useCallback(
    async (id: string) => {
      await removeEntry(id);
      const updated = await getEntriesForDate(exercise!.type, viewDate);
      setEntries(updated);
      const chart = await get7DayTotals(exercise!.type);
      setChartData(chart);
    },
    [removeEntry, getEntriesForDate, get7DayTotals, exercise, viewDate]
  );

  const handleEdit = useCallback(
    async (id: string, newValue: number) => {
      await editEntry(id, newValue);
      const updated = await getEntriesForDate(exercise!.type, viewDate);
      setEntries(updated);
      const chart = await get7DayTotals(exercise!.type);
      setChartData(chart);
    },
    [editEntry, getEntriesForDate, get7DayTotals, exercise, viewDate]
  );

  if (!exercise) {
    router.back();
    return null;
  }

  const totalForDate = entries.reduce((sum, e) => sum + e.value, 0);
  const days = getLast7Days(selectedDate);
  const sevenDaySum = days.reduce((sum, d) => sum + (chartData[d] || 0), 0);
  const avg = days.length > 0 ? Math.round(sevenDaySum / days.length) : 0;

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
            <Text style={styles.emojiIcon}>{exercise.emoji}</Text>
          </View>
          <Text style={styles.headerTitle}>{exercise.label}</Text>
        </View>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding + 40 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>TODAY</Text>
            <Text style={[styles.statValue, { color: exercise.color }]}>
              {totalForDate}
            </Text>
            <Text style={styles.statUnit}>{exercise.unitLabel}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>7-DAY AVG</Text>
            <Text style={[styles.statValue, { color: exercise.color }]}>
              {avg}
            </Text>
            <Text style={styles.statUnit}>{exercise.unitLabel}/day</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>7-DAY SUM</Text>
            <Text style={[styles.statValue, { color: exercise.color }]}>
              {sevenDaySum}
            </Text>
            <Text style={styles.statUnit}>{exercise.unitLabel}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Last 7 days</Text>
          <BarChart
            data={chartData}
            color={exercise.color}
            unitLabel={exercise.unitLabel}
            selectedDate={viewDate}
            onSelectDate={(date) => {
              setViewDate(date);
              setSelectedDate(date);
            }}
          />
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{formatDateFull(viewDate)}</Text>
            {entries.length > 0 && (
              <Text style={styles.entryCount}>{entries.length} entries</Text>
            )}
          </View>

          {loading ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>Loading...</Text>
            </View>
          ) : entries.length === 0 ? (
            <View style={styles.emptyState}>
              <Feather name="inbox" size={28} color={COLORS.textDim} />
              <Text style={styles.emptyText}>No entries for this day</Text>
            </View>
          ) : (
            <View style={styles.entriesList}>
              {entries.map((entry, idx) => (
                <EntryRow
                  key={entry.id}
                  entry={entry}
                  index={idx}
                  exerciseColor={exercise.color}
                  unitLabel={exercise.unitLabel}
                  onDelete={handleDelete}
                  onEdit={handleEdit}
                />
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
  emojiIcon: {
    fontSize: 16,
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
    fontSize: 26,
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
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitle: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  entryCount: {
    color: COLORS.textDim,
    fontSize: 11,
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
    gap: 2,
  },
  entryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#1e293b",
  },
  entryRowEditing: {
    backgroundColor: "rgba(255,255,255,0.03)",
    borderBottomColor: "transparent",
  },
  entryRowDeleting: {
    backgroundColor: COLORS.negativeDim,
    borderBottomColor: "transparent",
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
    minWidth: 36,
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
  rowActions: {
    flexDirection: "row",
    gap: 2,
  },
  rowActionBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  rowActionBtnDeleteConfirm: {
    backgroundColor: COLORS.negativeDim,
  },
  editInput: {
    backgroundColor: COLORS.surfaceElevated,
    color: COLORS.text,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 16,
    fontWeight: "700",
    borderWidth: 1.5,
    width: 70,
    fontVariant: ["tabular-nums"],
  },
  editActions: {
    flexDirection: "row",
    gap: 4,
  },
  editActionBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
});
