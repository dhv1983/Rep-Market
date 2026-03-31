import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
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
import { EXERCISE_GROUPS, EXERCISES, ExerciseMeta } from "@/types/exercise";
import { getTodayTotalsForTypes } from "@/storage/db";
import { Preferences, loadPreferences } from "@/storage/preferences";
import { scheduleSessionReminder } from "@/utils/notifications";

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
  warn: "#f59e0b",
  snooze: "#6366f1",
  snoozeDim: "rgba(99,102,241,0.12)",
  snoozeBorder: "rgba(99,102,241,0.3)",
};

const SNOOZE_KEY = "repmarket_snooze";
const SNOOZE_DURATION = 60 * 60 * 1000;

type Phase = "idle" | "active" | "logging";
type SnoozeMap = Record<string, number>;

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function formatRemaining(expiryTs: number): string {
  const ms = expiryTs - Date.now();
  if (ms <= 0) return "";
  const totalMin = Math.ceil(ms / 60000);
  if (totalMin >= 60) return "~1h left";
  return `${totalMin}m left`;
}

function todayString(): string {
  return new Date().toISOString().split("T")[0];
}

async function loadSnoozes(): Promise<SnoozeMap> {
  try {
    const raw = await AsyncStorage.getItem(SNOOZE_KEY);
    if (!raw) return {};
    const parsed: SnoozeMap = JSON.parse(raw);
    const now = Date.now();
    const active: SnoozeMap = {};
    for (const [type, expiry] of Object.entries(parsed)) {
      if (expiry > now) active[type] = expiry;
    }
    return active;
  } catch {
    return {};
  }
}

async function saveSnooze(type: string, expiry: number): Promise<void> {
  const existing = await loadSnoozes();
  existing[type] = expiry;
  await AsyncStorage.setItem(SNOOZE_KEY, JSON.stringify(existing));
}

async function removeSnooze(type: string): Promise<void> {
  const existing = await loadSnoozes();
  delete existing[type];
  await AsyncStorage.setItem(SNOOZE_KEY, JSON.stringify(existing));
}

function buildSmartSession(
  totals: Record<string, number>,
  snoozes: SnoozeMap,
  prefs: Preferences
): ExerciseMeta[] {
  return EXERCISE_GROUPS.map((group) => {
    const favType = prefs.favorites[group.label];
    const notDisabled = group.exercises.filter((e) => !prefs.disabled[e.type]);
    const base = notDisabled.length > 0 ? notDisabled : group.exercises;
    const notSnoozed = base.filter((e) => !snoozes[e.type]);
    const pool = notSnoozed.length > 0 ? notSnoozed : base;

    if (favType) {
      const fav = pool.find((e) => e.type === favType);
      if (fav) return fav;
    }

    return pool.reduce((lowest, ex) => {
      return (totals[ex.type] ?? 0) < (totals[lowest.type] ?? 0) ? ex : lowest;
    });
  });
}

export default function SessionScreen() {
  const insets = useSafeAreaInsets();
  const { logExercise } = useApp();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : 0;

  const [phase, setPhase] = useState<Phase>("idle");
  const [exercises, setExercises] = useState<ExerciseMeta[]>([]);
  const [todayTotals, setTodayTotals] = useState<Record<string, number>>({});
  const [snoozes, setSnoozes] = useState<SnoozeMap>({});
  const [prefs, setPrefs] = useState<Preferences>({ favorites: {}, disabled: {} });
  const [loading, setLoading] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadAndSelect = useCallback(async () => {
    setLoading(true);
    const [allTotals, activeSnoozes, activePrefs] = await Promise.all([
      getTodayTotalsForTypes(EXERCISES.map((e) => e.type), todayString()),
      loadSnoozes(),
      loadPreferences(),
    ]);
    setTodayTotals(allTotals);
    setSnoozes(activeSnoozes);
    setPrefs(activePrefs);
    setExercises(buildSmartSession(allTotals, activeSnoozes, activePrefs));
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAndSelect();
  }, [loadAndSelect]);

  useEffect(() => {
    if (phase === "active") {
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed((e) => e + 1), 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [phase]);

  const handleShuffleExercise = useCallback((groupIndex: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const group = EXERCISE_GROUPS[groupIndex];
    const current = exercises[groupIndex];
    const available = group.exercises.filter(
      (e) => e.type !== current.type && !prefs.disabled[e.type]
    );
    const notSnoozed = available.filter((e) => !snoozes[e.type]);
    const pool = notSnoozed.length > 0
      ? notSnoozed
      : available.length > 0
      ? available
      : group.exercises.filter((e) => e.type !== current.type);
    if (pool.length === 0) return;
    const next = pool[Math.floor(Math.random() * pool.length)];
    setExercises((prev) => prev.map((e, idx) => (idx === groupIndex ? next : e)));
  }, [exercises, snoozes, prefs]);

  const handleSnooze = useCallback(async (ex: ExerciseMeta) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const expiry = Date.now() + SNOOZE_DURATION;
    await saveSnooze(ex.type, expiry);
    await loadAndSelect();
  }, [loadAndSelect]);

  const handleUnsnooze = useCallback(async (ex: ExerciseMeta) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await removeSnooze(ex.type);
    await loadAndSelect();
  }, [loadAndSelect]);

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

    const summary = exercises
      .map((e) => {
        const v = parseInt(values[e.type] || "0", 10);
        return v > 0 ? `${v} ${e.unitLabel} ${e.label}` : null;
      })
      .filter(Boolean)
      .join(" · ");
    scheduleSessionReminder(prefs.session, summary);

    setSaved(true);
    setTimeout(async () => {
      setSaved(false);
      setPhase("idle");
      await loadAndSelect();
    }, 1800);
  }, [exercises, values, logExercise, loadAndSelect, prefs.session]);

  const allFilled = exercises.every((e) => {
    const v = parseInt(values[e.type] || "0", 10);
    return !isNaN(v) && v > 0;
  });

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Session</Text>
          {phase === "idle" && !loading && (
            <Text style={styles.subtitle}>Suggested based on today</Text>
          )}
        </View>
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
          <View style={styles.banner}>
            <Feather name="check-circle" size={32} color={C.accent} />
            <Text style={styles.savedText}>Session saved!</Text>
            <Text style={styles.bannerSub}>Recalculating next session…</Text>
          </View>
        ) : loading ? (
          <View style={styles.banner}>
            <ActivityIndicator color={C.accent} />
            <Text style={styles.bannerSub}>Analyzing today's activity…</Text>
          </View>
        ) : (
          <>
            <View style={styles.exerciseList}>
              {exercises.map((ex, i) => {
                const group = EXERCISE_GROUPS[i];
                const todayTotal = todayTotals[ex.type] ?? 0;
                const groupMax = Math.max(
                  ...group.exercises.map((e) => todayTotals[e.type] ?? 0)
                );
                const isBehind = todayTotal < groupMax;
                const isSnoozed = !!snoozes[ex.type];
                const groupHasAlternatives = group.exercises.length > 1;
                const canSnooze = groupHasAlternatives && !isSnoozed && phase === "idle";
                const canShuffle = groupHasAlternatives && !isSnoozed && phase === "idle";

                return (
                  <View
                    key={ex.type}
                    style={[
                      styles.exCard,
                      isSnoozed && styles.exCardSnoozed,
                      phase === "active" && styles.exCardActive,
                    ]}
                  >
                    <View style={styles.exLeft}>
                      <View style={[styles.exIconCircle, { backgroundColor: `${ex.color}20` }]}>
                        <Text style={[styles.exEmoji, isSnoozed && { opacity: 0.45 }]}>
                          {ex.emoji}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={styles.exTopRow}>
                          <Text style={[styles.groupTag, { color: isSnoozed ? C.dim : group.color }]}>
                            {group.label}
                          </Text>
                          {isSnoozed ? (
                            <View style={styles.snoozeBadge}>
                              <Feather name="moon" size={9} color={C.snooze} />
                              <Text style={styles.snoozeText}>
                                SNOOZED · {formatRemaining(snoozes[ex.type])}
                              </Text>
                            </View>
                          ) : isBehind ? (
                            <View style={styles.behindBadge}>
                              <Feather name="trending-up" size={9} color={C.warn} />
                              <Text style={styles.behindText}>NEEDS WORK</Text>
                            </View>
                          ) : todayTotal === 0 ? (
                            <View style={styles.zeroBadge}>
                              <Text style={styles.zeroText}>NOT DONE TODAY</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={[styles.exName, isSnoozed && { color: C.dim }]}>
                          {ex.label}
                        </Text>
                        <Text style={styles.exUnit}>
                          {todayTotal > 0
                            ? `${todayTotal} ${ex.unitLabel} today`
                            : `0 ${ex.unitLabel} today`}
                        </Text>
                      </View>
                    </View>

                    {phase === "idle" && (
                      isSnoozed ? (
                        <Pressable
                          onPress={() => handleUnsnooze(ex)}
                          hitSlop={10}
                          style={({ pressed }) => [styles.iconBtn, styles.snoozeBtnActive, { opacity: pressed ? 0.6 : 1 }]}
                        >
                          <Feather name="x" size={13} color={C.snooze} />
                        </Pressable>
                      ) : (
                        <View style={styles.cardActions}>
                          {canShuffle && (
                            <Pressable
                              onPress={() => handleShuffleExercise(i)}
                              hitSlop={10}
                              style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.6 : 1 }]}
                            >
                              <Feather name="refresh-cw" size={14} color={C.dim} />
                            </Pressable>
                          )}
                          {canSnooze && (
                            <Pressable
                              onPress={() => handleSnooze(ex)}
                              hitSlop={10}
                              style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.6 : 1 }]}
                            >
                              <Feather name="moon" size={14} color={C.dim} />
                            </Pressable>
                          )}
                        </View>
                      )
                    )}

                    {phase === "active" && (
                      <View style={[styles.activeDot, { backgroundColor: ex.color }]} />
                    )}
                  </View>
                );
              })}
            </View>

            {phase === "idle" && (
              <View style={styles.balanceNote}>
                <Feather name="bar-chart-2" size={13} color={C.dim} />
                <Text style={styles.balanceText}>
                  The least-done exercise from each group is auto-selected. Tap{" "}
                  <Feather name="moon" size={11} color={C.dim} /> to snooze one for 1 hour.
                </Text>
              </View>
            )}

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
                        onChangeText={(t) =>
                          setValues((v) => ({ ...v, [ex.type]: t.replace(/[^0-9]/g, "") }))
                        }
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
                      <Text style={[styles.logUnit, { color: ex.color }]}>
                        {ex.unitLabel}
                      </Text>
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
                  <Text style={styles.btnText}>Start Session</Text>
                </Pressable>
              )}
              {phase === "active" && (
                <Pressable
                  style={({ pressed }) => [styles.endBtn, { opacity: pressed ? 0.85 : 1 }]}
                  onPress={handleEnd}
                >
                  <Feather name="square" size={18} color="#fff" />
                  <Text style={styles.btnText}>End Session</Text>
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
                  <Text style={styles.btnText}>Save Session</Text>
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
  subtitle: { color: C.dim, fontSize: 12, marginTop: 2 },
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
  exCardActive: { borderColor: "rgba(16,185,129,0.3)" },
  exCardSnoozed: {
    borderColor: C.snoozeBorder,
    backgroundColor: C.snoozeDim,
    opacity: 0.75,
  },
  exLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  exIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  exEmoji: { fontSize: 22 },
  exTopRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 1 },
  groupTag: { fontSize: 10, fontWeight: "700", letterSpacing: 1 },
  snoozeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: C.snoozeDim,
    borderWidth: 1,
    borderColor: C.snoozeBorder,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  snoozeText: { color: C.snooze, fontSize: 8, fontWeight: "700", letterSpacing: 0.5 },
  behindBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "rgba(245,158,11,0.12)",
    borderWidth: 1,
    borderColor: "rgba(245,158,11,0.3)",
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  behindText: { color: C.warn, fontSize: 8, fontWeight: "700", letterSpacing: 0.5 },
  zeroBadge: {
    backgroundColor: "rgba(100,116,139,0.12)",
    borderWidth: 1,
    borderColor: "rgba(100,116,139,0.25)",
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  zeroText: { color: C.dim, fontSize: 8, fontWeight: "700", letterSpacing: 0.5 },
  exName: { color: C.text, fontSize: 15, fontWeight: "700" },
  exUnit: { color: C.dim, fontSize: 12, marginTop: 2 },
  activeDot: { width: 8, height: 8, borderRadius: 4 },
  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginLeft: 8,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.elevated,
    alignItems: "center",
    justifyContent: "center",
  },
  snoozeBtnActive: {
    backgroundColor: C.snoozeDim,
    borderWidth: 1,
    borderColor: C.snoozeBorder,
  },
  balanceNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    marginTop: 14,
    paddingHorizontal: 4,
  },
  balanceText: { color: C.dim, fontSize: 12, flex: 1, lineHeight: 17 },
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
  endBtn: {
    backgroundColor: C.danger,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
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
  btnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  banner: {
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingVertical: 80,
  },
  savedText: { color: C.text, fontSize: 20, fontWeight: "700" },
  bannerSub: { color: C.dim, fontSize: 13 },
});
