import React, { useCallback, useEffect, useRef, useState } from "react";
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useApp } from "@/context/AppContext";
import { EXERCISE_GROUPS, ExerciseMeta } from "@/types/exercise";

const C = {
  bg: "#020617",
  surface: "#0f172a",
  elevated: "#1e293b",
  border: "#334155",
  text: "#f1f5f9",
  muted: "#94a3b8",
  dim: "#64748b",
  accent: "#10b981",
  accentDim: "rgba(16,185,129,0.12)",
  accentBorder: "rgba(16,185,129,0.25)",
  danger: "#ef4444",
  dangerDim: "rgba(239,68,68,0.12)",
};

type Phase = "idle" | "active" | "logging";

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function pickOne(group: typeof EXERCISE_GROUPS[0]): ExerciseMeta {
  const idx = Math.floor(Math.random() * group.exercises.length);
  return group.exercises[idx];
}

function buildSession(): ExerciseMeta[] {
  return EXERCISE_GROUPS.map(pickOne);
}

export default function SessionScreen() {
  const insets = useSafeAreaInsets();
  const { logExercise } = useApp();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : 0;

  const [phase, setPhase] = useState<Phase>("idle");
  const [exercises, setExercises] = useState<ExerciseMeta[]>(buildSession);
  const [elapsed, setElapsed] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (phase === "active") {
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed((e) => e + 1), 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [phase]);

  const handleShuffle = useCallback(() => {
    setExercises(buildSession());
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const handleStart = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setPhase("active");
  }, []);

  const handleEnd = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const initial: Record<string, string> = {};
    exercises.forEach((e) => { initial[e.type] = ""; });
    setValues(initial);
    setPhase("logging");
  }, [exercises]);

  const handleSave = useCallback(async () => {
    const promises = exercises.map((e) => {
      const raw = parseInt(values[e.type] || "0", 10);
      const v = isNaN(raw) ? 0 : raw;
      if (v > 0) return logExercise(e.type, v);
      return Promise.resolve();
    });
    await Promise.all(promises);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      setPhase("idle");
      setExercises(buildSession());
    }, 1800);
  }, [exercises, values, logExercise]);

  const allFilled = exercises.every((e) => {
    const v = parseInt(values[e.type] || "0", 10);
    return !isNaN(v) && v > 0;
  });

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      <View style={styles.header}>
        <Text style={styles.title}>Session</Text>
        {phase === "idle" && (
          <Pressable
            onPress={handleShuffle}
            hitSlop={10}
            style={({ pressed }) => [styles.shuffleBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Feather name="shuffle" size={18} color={C.dim} />
          </Pressable>
        )}
        {phase === "active" && (
          <View style={styles.timerBadge}>
            <Feather name="clock" size={13} color={C.accent} />
            <Text style={styles.timerText}>{formatElapsed(elapsed)}</Text>
          </View>
        )}
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: botPad + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {saved ? (
          <View style={styles.savedBanner}>
            <Feather name="check-circle" size={32} color={C.accent} />
            <Text style={styles.savedText}>Session saved!</Text>
          </View>
        ) : (
          <>
            <View style={styles.exerciseList}>
              {exercises.map((ex, i) => {
                const group = EXERCISE_GROUPS[i];
                return (
                  <View
                    key={ex.type}
                    style={[styles.exCard, phase === "active" && styles.exCardActive]}
                  >
                    <View style={styles.exLeft}>
                      <View style={[styles.exIconCircle, { backgroundColor: `${ex.color}20` }]}>
                        <Text style={styles.exEmoji}>{ex.emoji}</Text>
                      </View>
                      <View>
                        <Text style={[styles.groupTag, { color: group.color }]}>
                          {group.label}
                        </Text>
                        <Text style={styles.exName}>{ex.label}</Text>
                        <Text style={styles.exUnit}>{ex.unitLabel}</Text>
                      </View>
                    </View>
                    {phase === "active" && (
                      <View style={[styles.activeDot, { backgroundColor: ex.color }]} />
                    )}
                  </View>
                );
              })}
            </View>

            {phase === "logging" && (
              <View style={styles.logSection}>
                <Text style={styles.logTitle}>How many did you do?</Text>
                {exercises.map((ex) => (
                  <View key={ex.type} style={styles.logRow}>
                    <View style={styles.logLeft}>
                      <Text style={styles.logEmoji}>{ex.emoji}</Text>
                      <Text style={styles.logLabel}>{ex.label}</Text>
                    </View>
                    <View style={styles.logInputWrap}>
                      <Pressable
                        onPress={() => {
                          const cur = parseInt(values[ex.type] || "0", 10);
                          if (cur > 0) setValues((v) => ({ ...v, [ex.type]: String(cur - 1) }));
                        }}
                        style={styles.logStepper}
                      >
                        <Feather name="minus" size={16} color={C.muted} />
                      </Pressable>
                      <TextInput
                        style={[styles.logInput, { borderColor: ex.color + "60" }]}
                        keyboardType="number-pad"
                        value={values[ex.type]}
                        onChangeText={(t) => setValues((v) => ({ ...v, [ex.type]: t.replace(/[^0-9]/g, "") }))}
                        placeholder="0"
                        placeholderTextColor={C.dim}
                        maxLength={4}
                      />
                      <Pressable
                        onPress={() => {
                          const cur = parseInt(values[ex.type] || "0", 10);
                          setValues((v) => ({ ...v, [ex.type]: String(isNaN(cur) ? 1 : cur + 1) }));
                        }}
                        style={styles.logStepper}
                      >
                        <Feather name="plus" size={16} color={C.muted} />
                      </Pressable>
                      <Text style={[styles.logUnit, { color: ex.color }]}>{ex.unitLabel}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.cta}>
              {phase === "idle" && (
                <Pressable
                  style={({ pressed }) => [styles.startBtn, { opacity: pressed ? 0.85 : 1 }]}
                  onPress={handleStart}
                >
                  <Feather name="play" size={18} color="#fff" />
                  <Text style={styles.startBtnText}>Start Session</Text>
                </Pressable>
              )}
              {phase === "active" && (
                <Pressable
                  style={({ pressed }) => [styles.endBtn, { opacity: pressed ? 0.85 : 1 }]}
                  onPress={handleEnd}
                >
                  <Feather name="square" size={18} color="#fff" />
                  <Text style={styles.endBtnText}>End Session</Text>
                </Pressable>
              )}
              {phase === "logging" && (
                <Pressable
                  style={({ pressed }) => [
                    styles.saveBtn,
                    !allFilled && styles.saveBtnDisabled,
                    { opacity: pressed ? 0.85 : 1 },
                  ]}
                  onPress={handleSave}
                  disabled={!allFilled}
                >
                  <Feather name="check" size={18} color="#fff" />
                  <Text style={styles.startBtnText}>Save Session</Text>
                </Pressable>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.elevated,
  },
  title: { color: C.text, fontSize: 22, fontWeight: "800", letterSpacing: -0.5 },
  shuffleBtn: { padding: 6 },
  timerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: C.accentDim,
    borderWidth: 1,
    borderColor: C.accentBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  timerText: { color: C.accent, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  scroll: { paddingTop: 20, paddingHorizontal: 16 },
  exerciseList: { gap: 10 },
  exCard: {
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  exCardActive: {
    borderColor: "rgba(16,185,129,0.3)",
    backgroundColor: "#0f172a",
  },
  exLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  exIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  exEmoji: { fontSize: 22 },
  groupTag: { fontSize: 10, fontWeight: "700", letterSpacing: 1, marginBottom: 1 },
  exName: { color: C.text, fontSize: 15, fontWeight: "700" },
  exUnit: { color: C.dim, fontSize: 12, marginTop: 1 },
  activeDot: { width: 8, height: 8, borderRadius: 4 },
  logSection: {
    marginTop: 20,
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
  },
  logTitle: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    padding: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  logRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.elevated,
  },
  logLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  logEmoji: { fontSize: 20 },
  logLabel: { color: C.text, fontSize: 15, fontWeight: "600" },
  logInputWrap: { flexDirection: "row", alignItems: "center", gap: 6 },
  logStepper: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.elevated,
    alignItems: "center",
    justifyContent: "center",
  },
  logInput: {
    width: 52,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: C.elevated,
    color: C.text,
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  logUnit: { fontSize: 12, fontWeight: "600", minWidth: 28 },
  cta: { marginTop: 24 },
  startBtn: {
    backgroundColor: C.accent,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  startBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  endBtn: {
    backgroundColor: C.danger,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  endBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  saveBtn: {
    backgroundColor: C.accent,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  saveBtnDisabled: { opacity: 0.4 },
  savedBanner: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    paddingVertical: 80,
  },
  savedText: { color: C.text, fontSize: 20, fontWeight: "700" },
});
