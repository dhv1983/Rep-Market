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
  const [infoVisible, setInfoVisible] = useState(false);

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
            <Text style={styles.emojiIcon}>{exercise.emoji}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.nameLine}>
              <Text style={styles.exerciseName}>{exercise.label}</Text>
              <Pressable
                onPress={() => setInfoVisible((v) => !v)}
                hitSlop={8}
                style={({ pressed }) => [styles.infoBtn, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.infoBtnText, infoVisible && { color: exercise.color }]}>ⓘ</Text>
              </Pressable>
            </View>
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

      {infoVisible && (
        <View style={[styles.infoPanel, { borderLeftColor: exercise.color }]}>
          <Text style={styles.infoText}>{exercise.description}</Text>
          <View style={styles.muscleRow}>
            <Text style={styles.muscleLabel}>Muscle target:</Text>
            <View style={styles.muscleTags}>
              {exercise.muscles.map((m) => (
                <View
                  key={m}
                  style={[styles.muscleTag, { backgroundColor: `${exercise.color}20`, borderColor: `${exercise.color}40` }]}
                >
                  <Text style={[styles.muscleTagText, { color: exercise.color }]}>{m}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}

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
  emojiIcon: {
    fontSize: 20,
  },
  nameLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  infoBtn: {
    paddingHorizontal: 2,
  },
  infoBtnText: {
    fontSize: 13,
    color: COLORS.textDim,
    fontWeight: "500",
  },
  infoPanel: {
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 8,
    borderLeftWidth: 3,
  },
  infoText: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
  muscleRow: {
    gap: 6,
  },
  muscleLabel: {
    color: COLORS.textDim,
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  muscleTags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 2,
  },
  muscleTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  muscleTagText: {
    fontSize: 12,
    fontWeight: "600",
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
