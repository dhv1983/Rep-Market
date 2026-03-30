import React, { useEffect, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { getActivityForDates } from "@/storage/db";

const C = Colors.dark;

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function formatYMD(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function getTodayYMD(): string {
  const now = new Date();
  return formatYMD(now.getFullYear(), now.getMonth(), now.getDate());
}

function heatmapOpacity(value: number): number {
  if (value <= 0) return 0;
  if (value < 15) return 0.35;
  if (value < 40) return 0.65;
  return 1;
}

interface Props {
  visible: boolean;
  selectedDate: string;
  onClose: () => void;
  onSelectDate: (date: string) => void;
}

export function CalendarModal({ visible, selectedDate, onClose, onSelectDate }: Props) {
  const parsed = selectedDate.split("-");
  const [viewYear, setViewYear] = useState(parseInt(parsed[0]));
  const [viewMonth, setViewMonth] = useState(parseInt(parsed[1]) - 1);
  const [activityMap, setActivityMap] = useState<Record<string, number>>({});

  const today = getTodayYMD();
  const todayDate = new Date(today + "T00:00:00");

  const isCurrentOrFutureMonth =
    viewYear > todayDate.getFullYear() ||
    (viewYear === todayDate.getFullYear() && viewMonth >= todayDate.getMonth());

  useEffect(() => {
    if (!visible) return;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const dates: string[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      dates.push(formatYMD(viewYear, viewMonth, d));
    }
    getActivityForDates(dates).then(setActivityMap);
  }, [visible, viewYear, viewMonth]);

  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const startOffset = (firstDay + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(viewYear - 1);
    } else {
      setViewMonth(viewMonth - 1);
    }
  }

  function nextMonth() {
    if (isCurrentOrFutureMonth) return;
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(viewYear + 1);
    } else {
      setViewMonth(viewMonth + 1);
    }
  }

  const cells: (number | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const rows: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    rows.push(cells.slice(i, i + 7));
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.container} onPress={() => {}}>
          <View style={styles.header}>
            <Pressable onPress={prevMonth} style={styles.navBtn} hitSlop={12}>
              <Feather name="chevron-left" size={20} color={C.text} />
            </Pressable>
            <Text style={styles.monthTitle}>
              {MONTHS[viewMonth]} {viewYear}
            </Text>
            <Pressable
              onPress={nextMonth}
              style={[styles.navBtn, isCurrentOrFutureMonth && styles.navBtnDisabled]}
              hitSlop={12}
              disabled={isCurrentOrFutureMonth}
            >
              <Feather
                name="chevron-right"
                size={20}
                color={isCurrentOrFutureMonth ? C.textDim : C.text}
              />
            </Pressable>
          </View>

          <View style={styles.dayLabels}>
            {DAYS.map((d) => (
              <Text key={d} style={styles.dayLabel}>{d}</Text>
            ))}
          </View>

          {rows.map((row, ri) => (
            <View key={ri} style={styles.row}>
              {Array.from({ length: 7 }).map((_, ci) => {
                const day = row[ci] ?? null;
                if (day === null) {
                  return <View key={ci} style={styles.cell} />;
                }
                const dateStr = formatYMD(viewYear, viewMonth, day);
                const isSelected = dateStr === selectedDate;
                const isToday = dateStr === today;
                const isFuture = dateStr > today;
                const activity = activityMap[dateStr] ?? 0;
                const opacity = heatmapOpacity(activity);

                return (
                  <Pressable
                    key={ci}
                    style={[
                      styles.cell,
                      isSelected && styles.cellSelected,
                      !isSelected && isToday && styles.cellToday,
                      isFuture && styles.cellFuture,
                    ]}
                    onPress={() => {
                      if (isFuture) return;
                      onSelectDate(dateStr);
                      onClose();
                    }}
                    disabled={isFuture}
                  >
                    {!isSelected && opacity > 0 && (
                      <View
                        style={[
                          styles.heatDot,
                          { opacity, backgroundColor: "#10b981" },
                        ]}
                      />
                    )}
                    <Text
                      style={[
                        styles.dayText,
                        isSelected && styles.dayTextSelected,
                        !isSelected && isToday && styles.dayTextToday,
                        isFuture && styles.dayTextFuture,
                      ]}
                    >
                      {day}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const CELL_SIZE = 40;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
  container: {
    backgroundColor: C.surfaceElevated,
    borderRadius: 20,
    padding: 20,
    width: 320,
    borderWidth: 1,
    borderColor: C.border,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  navBtn: {
    padding: 6,
  },
  navBtnDisabled: {
    opacity: 0.3,
  },
  monthTitle: {
    color: C.text,
    fontSize: 16,
    fontWeight: "600",
  },
  dayLabels: {
    flexDirection: "row",
    marginBottom: 8,
  },
  dayLabel: {
    width: CELL_SIZE,
    textAlign: "center",
    color: C.textDim,
    fontSize: 12,
    fontWeight: "500",
  },
  row: {
    flexDirection: "row",
    marginBottom: 4,
  },
  cell: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
  },
  cellSelected: {
    backgroundColor: C.tint,
  },
  cellToday: {
    backgroundColor: "rgba(59,130,246,0.2)",
    borderWidth: 1,
    borderColor: C.blue,
  },
  cellFuture: {
    opacity: 0.25,
  },
  heatDot: {
    position: "absolute",
    bottom: 5,
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  dayText: {
    color: C.text,
    fontSize: 14,
  },
  dayTextSelected: {
    color: "#fff",
    fontWeight: "700",
  },
  dayTextToday: {
    color: C.blue,
    fontWeight: "600",
  },
  dayTextFuture: {
    color: C.textDim,
  },
});
