import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Colors from "@/constants/colors";

const C = Colors.dark;

const DAYS_ES_SHORT = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];

function getDayLabel(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  const dayIndex = (d.getDay() + 6) % 7;
  return DAYS_ES_SHORT[dayIndex];
}

function formatShortDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

interface Props {
  data: Record<string, number>;
  color: string;
  unitLabel: string;
  selectedDate: string;
  onSelectDate?: (date: string) => void;
}

export function BarChart({ data, color, unitLabel, selectedDate, onSelectDate }: Props) {
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const dates = Object.keys(data).sort();
  const maxVal = Math.max(...Object.values(data), 1);

  return (
    <View style={styles.container}>
      {hoveredDate && data[hoveredDate] !== undefined && (
        <View style={styles.tooltip}>
          <Text style={styles.tooltipDate}>{formatShortDate(hoveredDate)}</Text>
          <Text style={[styles.tooltipValue, { color }]}>
            {data[hoveredDate]} {unitLabel}
          </Text>
        </View>
      )}
      <View style={styles.chart}>
        {dates.map((date) => {
          const value = data[date] ?? 0;
          const heightPct = maxVal > 0 ? (value / maxVal) * 100 : 0;
          const isSelected = date === selectedDate;
          const isHovered = date === hoveredDate;

          return (
            <TouchableOpacity
              key={date}
              style={styles.barWrapper}
              onPress={() => {
                setHoveredDate(isHovered ? null : date);
                onSelectDate?.(date);
              }}
              activeOpacity={0.7}
            >
              <View style={styles.barColumn}>
                {value > 0 && (
                  <View style={styles.barBackground}>
                    <View
                      style={[
                        styles.bar,
                        {
                          height: `${Math.max(heightPct, 4)}%` as any,
                          backgroundColor: isSelected || isHovered ? color : `${color}80`,
                          borderRadius: 4,
                        },
                      ]}
                    />
                  </View>
                )}
                {value === 0 && (
                  <View style={styles.barBackground}>
                    <View style={[styles.emptyBar, { borderColor: C.border }]} />
                  </View>
                )}
              </View>
              <Text style={[styles.label, isSelected && { color: C.text }]}>
                {getDayLabel(date)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
  },
  tooltip: {
    alignItems: "center",
    marginBottom: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: C.surfaceElevated,
    borderRadius: 8,
    alignSelf: "center",
    borderWidth: 1,
    borderColor: C.border,
  },
  tooltipDate: {
    color: C.textMuted,
    fontSize: 11,
  },
  tooltipValue: {
    fontSize: 16,
    fontWeight: "700",
  },
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: 120,
  },
  barWrapper: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  barColumn: {
    width: "80%",
    height: 100,
    justifyContent: "flex-end",
  },
  barBackground: {
    flex: 1,
    justifyContent: "flex-end",
  },
  bar: {
    width: "100%",
    minHeight: 4,
  },
  emptyBar: {
    width: "100%",
    height: 2,
    borderTopWidth: 1,
    marginBottom: 1,
    opacity: 0.3,
  },
  label: {
    color: C.textDim,
    fontSize: 10,
    marginTop: 4,
    fontWeight: "500",
  },
});
