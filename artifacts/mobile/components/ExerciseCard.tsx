import React, { useCallback, useState } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useApp } from "@/context/AppContext";
import { ExerciseMeta } from "@/types/exercise";
import { SliderInput } from "@/components/SliderInput";
import { StopwatchInput } from "@/components/StopwatchInput";

const COLORS = {
  background: "#020617",
  surface: "#0f172a",
  surfaceElevated: "#1e293b",
  border: "#334155",
  text: "#f1f5f9",
  textMuted: "#94a3b8",
  textDim: "#64748b",
  positive: "#10b981",
  negative: "#ef4444",
};

interface Props {
  exercise: ExerciseMeta;
  total: number;
  yesterdayTotal: number;
  onInfoPress: () => void;
}

export function ExerciseCard({ exercise, total, yesterdayTotal, onInfoPress }: Props) {
  const { logExercise } = useApp();
  const [expanded, setExpanded] = useState(false);

  const pct =
    yesterdayTotal === 0
      ? total > 0
        ? 100
        : 0
      : Math.round(((total - yesterdayTotal) / yesterdayTotal) * 100);

  const handleSave = useCallback(
    async (value: number) => {
      await logExercise(exercise.type, value);
    },
    [exercise.type, logExercise]
  );

  const handleToggle = useCallback(() => {
    setExpanded((prev) => !prev);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const pctLabel =
    yesterdayTotal === 0 && total === 0 ? "—" : `${pct > 0 ? "+" : ""}${pct}%`;
  const isPositive = pct >= 0;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.leftSection}>
          <View
            style={[styles.iconCircle, { backgroundColor: `${exercise.color}20` }]}
          >
            <Feather
              name={exercise.icon as any}
              size={18}
              color={exercise.color}
            />
          </View>
          <View>
            <Text style={styles.exerciseName}>{exercise.label}</Text>
            <View style={styles.totalRow}>
              <Text style={[styles.totalValue, { color: exercise.color }]}>
                {total}
              </Text>
              <Text style={styles.unitText}>{exercise.unitLabel}</Text>
              <Text
                style={[
                  styles.pctBadge,
                  {
                    color: isPositive ? COLORS.positive : COLORS.negative,
                    backgroundColor: isPositive
                      ? "rgba(16,185,129,0.1)"
                      : "rgba(239,68,68,0.1)",
                  },
                ]}
              >
                {pctLabel}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={onInfoPress}
            hitSlop={8}
            style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Feather name="bar-chart-2" size={18} color={COLORS.textMuted} />
          </Pressable>
          <Pressable
            onPress={handleToggle}
            hitSlop={8}
            style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Feather
              name={expanded ? "chevron-up" : "chevron-down"}
              size={20}
              color={COLORS.textMuted}
            />
          </Pressable>
        </View>
      </View>

      {expanded && (
        <View style={styles.expandedContent}>
          <View style={styles.divider} />
          {exercise.inputType === "stopwatch" ? (
            <StopwatchInput onSave={handleSave} color={exercise.color} />
          ) : (
            <SliderInput
              onSave={handleSave}
              unitLabel={exercise.unitLabel}
              color={exercise.color}
            />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
  },
  leftSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  exerciseName: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "500",
    marginBottom: 2,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  totalRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },
  totalValue: {
    fontSize: 28,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  unitText: {
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: "500",
  },
  pctBadge: {
    fontSize: 12,
    fontWeight: "600",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  actions: {
    flexDirection: "row",
    gap: 4,
  },
  iconBtn: {
    padding: 6,
  },
  expandedContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginBottom: 14,
  },
});
