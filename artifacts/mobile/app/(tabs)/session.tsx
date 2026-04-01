import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useApp } from "@/context/AppContext";
import { Equipment, EXERCISE_GROUPS, EXERCISES, ExerciseMeta } from "@/types/exercise";
import { getTodayTotalsForTypes } from "@/storage/db";
import { Preferences, loadPreferences } from "@/storage/preferences";
import { scheduleSessionReminder } from "@/utils/notifications";
import { SliderInput } from "@/components/SliderInput";
import { StopwatchInput } from "@/components/StopwatchInput";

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
const SESSIONS_LOG_KEY = "repmarket_sessions_log";
const NEXT_SESSION_KEY = "repmarket_next_session_ts";

const EXERCISE_META = Object.fromEntries(EXERCISES.map((e) => [e.type, e]));

const WEIGHTS_LB = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50];
const WEIGHTS_KG = [2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32];

const EQUIPMENT_OPTIONS: { id: Equipment; label: string; emoji: string; locked?: boolean }[] = [
  { id: "bodyweight",        label: "Bodyweight",    emoji: "🤸", locked: true },
  { id: "hanging_bar",       label: "Hanging Bar",   emoji: "🏗️" },
  { id: "dip_bar",           label: "Dip Bar",       emoji: "⬛" },
  { id: "single_dumbbell",   label: "1 Dumbbell",    emoji: "🏋️" },
  { id: "double_dumbbell",   label: "2 Dumbbells",   emoji: "🏋️" },
  { id: "single_kettlebell", label: "1 Kettlebell",  emoji: "⚫" },
  { id: "double_kettlebell", label: "2 Kettlebells", emoji: "⚫" },
];

interface SavedSession {
  id: string;
  date: string;
  timestamp: number;
  durationSeconds: number;
  entries: { type: string; value: number }[];
  equipment?: Equipment[];
  dumbbellWeight?: number | null;
  kettlebellWeight?: number | null;
  weightUnit?: "lb" | "kg";
}

async function saveSessionLog(
  entries: { type: string; value: number }[],
  date: string,
  durationSeconds: number,
  extras?: { equipment?: Equipment[]; dumbbellWeight?: number | null; kettlebellWeight?: number | null; weightUnit?: "lb" | "kg" }
): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(SESSIONS_LOG_KEY);
    const all: SavedSession[] = raw ? JSON.parse(raw) : [];
    all.push({
      id: Date.now().toString(),
      date,
      timestamp: Date.now(),
      durationSeconds,
      entries,
      ...(extras ?? {}),
    });
    await AsyncStorage.setItem(SESSIONS_LOG_KEY, JSON.stringify(all));
  } catch {}
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m}min ${s}s` : `${m}min`;
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return "00:00";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  if (h > 0) return `${String(h).padStart(2, "0")}:${mm}:${ss}`;
  return `${mm}:${ss}`;
}

async function getTodaySessions(date: string): Promise<SavedSession[]> {
  try {
    const raw = await AsyncStorage.getItem(SESSIONS_LOG_KEY);
    if (!raw) return [];
    const all: SavedSession[] = JSON.parse(raw);
    return all.filter((s) => s.date === date).reverse();
  } catch {
    return [];
  }
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

type Phase = "equipment" | "idle" | "active" | "logging";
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
  prefs: Preferences,
  availableEquipment: Equipment[]
): ExerciseMeta[] {
  const eqSet = new Set(availableEquipment);
  return EXERCISE_GROUPS.map((group) => {
    const favType = prefs.favorites[group.label];
    const notDisabled = group.exercises.filter((e) => !prefs.disabled[e.type]);
    const base = notDisabled.length > 0 ? notDisabled : group.exercises;

    // Filter by what equipment is available
    const equipOk = base.filter((e) => e.equipmentNeeded.every((eq) => eqSet.has(eq)));
    const pool1 = equipOk.length > 0 ? equipOk : base; // fallback if nothing matches

    const notSnoozed = pool1.filter((e) => !snoozes[e.type]);
    const pool = notSnoozed.length > 0 ? notSnoozed : pool1;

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

  const [phase, setPhase] = useState<Phase>("equipment");
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment[]>(["bodyweight"]);
  const [exercises, setExercises] = useState<ExerciseMeta[]>([]);
  const [todayTotals, setTodayTotals] = useState<Record<string, number>>({});
  const [snoozes, setSnoozes] = useState<SnoozeMap>({});
  const [prefs, setPrefs] = useState<Preferences>({ favorites: {}, disabled: {} });
  const [loading, setLoading] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const [savedValues, setSavedValues] = useState<Record<string, number>>({});
  const [saved, setSaved] = useState(false);
  const [sessionGroups, setSessionGroups] = useState<SavedSession[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [nextSessionTs, setNextSessionTs] = useState<number | null>(null);
  const [countdownMs, setCountdownMs] = useState<number>(0);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [showAbandonModal, setShowAbandonModal] = useState(false);
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [weightUnit, setWeightUnit] = useState<"lb" | "kg">("lb");
  const [dumbbellWeight, setDumbbellWeight] = useState<number | null>(null);
  const [kettlebellWeight, setKettlebellWeight] = useState<number | null>(null);

  // Load all data (without building session)
  const loadData = useCallback(async () => {
    setLoading(true);
    const today = todayString();
    const [allTotals, activeSnoozes, activePrefs, todaySessions] = await Promise.all([
      getTodayTotalsForTypes(EXERCISES.map((e) => e.type), today),
      loadSnoozes(),
      loadPreferences(),
      getTodaySessions(today),
    ]);
    setTodayTotals(allTotals);
    setSnoozes(activeSnoozes);
    setPrefs(activePrefs);
    setSessionGroups(todaySessions);
    try {
      const raw = await AsyncStorage.getItem(NEXT_SESSION_KEY);
      if (raw) {
        const ts = parseInt(raw, 10);
        if (ts > Date.now()) setNextSessionTs(ts);
        else { await AsyncStorage.removeItem(NEXT_SESSION_KEY); setNextSessionTs(null); }
      }
    } catch {}
    setLoading(false);
    return { allTotals, activeSnoozes, activePrefs };
  }, []);

  // Load data and rebuild session (for snooze/unsnooze while in idle)
  const loadAndRebuild = useCallback(async (equipment: Equipment[]) => {
    const { allTotals, activeSnoozes, activePrefs } = await loadData();
    setExercises(buildSmartSession(allTotals, activeSnoozes, activePrefs, equipment));
  }, [loadData]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (phase === "active") {
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed((e) => e + 1), 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [phase]);

  useEffect(() => {
    if (countdownRef.current) clearInterval(countdownRef.current);
    if (!nextSessionTs) { setCountdownMs(0); return; }
    const tick = () => {
      const remaining = nextSessionTs - Date.now();
      if (remaining <= 0) {
        setCountdownMs(0);
        setNextSessionTs(null);
        AsyncStorage.removeItem(NEXT_SESSION_KEY);
        if (countdownRef.current) clearInterval(countdownRef.current);
      } else {
        setCountdownMs(remaining);
      }
    };
    tick();
    countdownRef.current = setInterval(tick, 1000);
    return () => { if (countdownRef.current) clearInterval(countdownRef.current); };
  }, [nextSessionTs]);

  const toggleEquipment = useCallback((id: Equipment) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedEquipment((prev) => {
      if (prev.includes(id)) return prev.filter((e) => e !== id);
      return [...prev, id];
    });
  }, []);

  const needsDumbbellWeight = selectedEquipment.some(
    (e) => e === "single_dumbbell" || e === "double_dumbbell"
  );
  const needsKettlebellWeight = selectedEquipment.some(
    (e) => e === "single_kettlebell" || e === "double_kettlebell"
  );

  const handleConfirmEquipment = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSavedValues({});
    setActiveStep(0);
    if (needsDumbbellWeight || needsKettlebellWeight) {
      setShowWeightModal(true);
      return;
    }
    setExercises(buildSmartSession(todayTotals, snoozes, prefs, selectedEquipment));
    setPhase("idle");
  }, [todayTotals, snoozes, prefs, selectedEquipment, needsDumbbellWeight, needsKettlebellWeight]);

  const handleConfirmWeight = useCallback(() => {
    setShowWeightModal(false);
    setExercises(buildSmartSession(todayTotals, snoozes, prefs, selectedEquipment));
    setPhase("idle");
  }, [todayTotals, snoozes, prefs, selectedEquipment]);

  const handleShuffleExercise = useCallback((groupIndex: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const group = EXERCISE_GROUPS[groupIndex];
    const current = exercises[groupIndex];
    const eqSet = new Set(selectedEquipment);
    const available = group.exercises.filter(
      (e) => e.type !== current.type && !prefs.disabled[e.type] && e.equipmentNeeded.every((eq) => eqSet.has(eq))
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
  }, [exercises, snoozes, prefs, selectedEquipment]);

  const handleSnooze = useCallback(async (ex: ExerciseMeta) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const expiry = Date.now() + SNOOZE_DURATION;
    await saveSnooze(ex.type, expiry);
    await loadAndRebuild(selectedEquipment);
  }, [loadAndRebuild, selectedEquipment]);

  const handleUnsnooze = useCallback(async (ex: ExerciseMeta) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await removeSnooze(ex.type);
    await loadAndRebuild(selectedEquipment);
  }, [loadAndRebuild, selectedEquipment]);

  const handleStart = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setNextSessionTs(null);
    AsyncStorage.removeItem(NEXT_SESSION_KEY);
    setActiveStep(0);
    setSavedValues({});
    setPhase("active");
  }, []);

  const handleNextStep = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveStep((prev) => prev + 1);
  }, []);

  const handleEnd = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSavedValues({});
    setPhase("logging");
  }, []);

  const handleExerciseSave = useCallback(async (type: string, value: number) => {
    const ex = exercises.find((e) => e.type === type);
    const usesDB = ex && (selectedEquipment.includes("single_dumbbell") || selectedEquipment.includes("double_dumbbell"));
    const usesKB = ex && (selectedEquipment.includes("single_kettlebell") || selectedEquipment.includes("double_kettlebell"));
    const weight = usesDB ? dumbbellWeight : usesKB ? kettlebellWeight : null;
    await logExercise(type as any, value, {
      equipment: selectedEquipment,
      weight,
      weightUnit: weightUnit,
    });
    const next = { ...savedValues, [type]: value };
    setSavedValues(next);
  }, [savedValues, logExercise, exercises, selectedEquipment, dumbbellWeight, kettlebellWeight, weightUnit]);

  const handleFinalSave = useCallback(async () => {
    const today = todayString();
    const entries = exercises
      .filter((e) => (savedValues[e.type] ?? 0) > 0)
      .map((e) => ({ type: e.type, value: savedValues[e.type] }));
    await saveSessionLog(entries, today, elapsed, {
      equipment: selectedEquipment,
      dumbbellWeight,
      kettlebellWeight,
      weightUnit,
    });
    const summary = exercises
      .map((e) => `${savedValues[e.type]} ${e.unitLabel} ${e.label}`)
      .join(" · ");
    scheduleSessionReminder(prefs.session, summary);
    const nextTs = Date.now() + prefs.session.reminderMinutes * 60 * 1000;
    await AsyncStorage.setItem(NEXT_SESSION_KEY, nextTs.toString());
    setNextSessionTs(nextTs);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSaved(true);
    setTimeout(async () => {
      setSaved(false);
      await loadData();
      setPhase("equipment");
    }, 1800);
  }, [savedValues, exercises, elapsed, loadData, prefs.session, selectedEquipment, dumbbellWeight, kettlebellWeight, weightUnit]);

  const headerSubtitle =
    phase === "equipment" ? "Choose available equipment" :
    phase === "idle" ? "Suggested based on today" :
    phase === "active" ? "Session in progress" :
    "Log your reps";

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Session</Text>
          <Text style={styles.subtitle}>{headerSubtitle}</Text>
        </View>
        {phase === "active" && (
          <View style={styles.timerBadge}>
            <Feather name="clock" size={13} color={C.accent} />
            <Text style={styles.timerText}>{formatElapsed(elapsed)}</Text>
          </View>
        )}
        {phase === "idle" && (
          <Pressable
            onPress={() => setPhase("equipment")}
            style={({ pressed }) => [styles.changeEqBtn, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Feather name="sliders" size={13} color={C.dim} />
            <Text style={styles.changeEqText}>Equipment</Text>
          </Pressable>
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
        ) : phase === "equipment" ? (
          /* ─── EQUIPMENT PICKER ─── */
          <View style={styles.eqSection}>
            <View style={styles.eqIntro}>
              <Feather name="package" size={20} color={C.accent} />
              <Text style={styles.eqIntroTitle}>What do you have today?</Text>
              <Text style={styles.eqIntroSub}>
                We'll recommend exercises that match your available equipment.
              </Text>
            </View>

            {/* Bodyweight — always on, full width */}
            <View style={styles.eqBodyweightBanner}>
              <Text style={styles.eqChipEmoji}>🤸</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.eqBodyweightLabel}>Bodyweight</Text>
                <Text style={styles.eqBodyweightSub}>Always available</Text>
              </View>
              <View style={styles.eqCheckLocked}>
                <Feather name="check" size={10} color={C.dim} />
              </View>
            </View>

            {/* Optional equipment — 3-column grid */}
            <View style={styles.eqGrid}>
              {EQUIPMENT_OPTIONS.filter((o) => !o.locked).map((opt) => {
                const selected = selectedEquipment.includes(opt.id);
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => toggleEquipment(opt.id)}
                    style={({ pressed }) => [
                      styles.eqChip,
                      selected && styles.eqChipSelected,
                      { opacity: pressed ? 0.75 : 1 },
                    ]}
                  >
                    <Text style={styles.eqChipEmoji}>{opt.emoji}</Text>
                    <Text style={[styles.eqChipLabel, selected && styles.eqChipLabelSelected]}>
                      {opt.label}
                    </Text>
                    {selected && (
                      <View style={styles.eqCheck}>
                        <Feather name="check" size={10} color="#020617" />
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.eqCta}>
              {loading ? (
                <View style={styles.eqLoadingRow}>
                  <ActivityIndicator size="small" color={C.accent} />
                  <Text style={styles.eqLoadingText}>Analyzing today's activity…</Text>
                </View>
              ) : (
                <Pressable
                  style={({ pressed }) => [styles.buildBtn, { opacity: pressed ? 0.85 : 1 }]}
                  onPress={handleConfirmEquipment}
                >
                  <Feather name="zap" size={18} color="#fff" />
                  <Text style={styles.btnText}>Build Session</Text>
                </Pressable>
              )}
            </View>

            {nextSessionTs !== null && countdownMs > 0 && (
              <View style={styles.countdownCard}>
                <View style={styles.countdownLeft}>
                  <Feather name="bell" size={14} color={C.accent} />
                  <Text style={styles.countdownLabel}>Next Session Reminder in:</Text>
                </View>
                <Text style={styles.countdownValue}>{formatCountdown(countdownMs)}</Text>
              </View>
            )}

            {sessionGroups.length > 0 && (() => {
              const totalSecs = sessionGroups.reduce((sum, s) => sum + (s.durationSeconds ?? 0), 0);
              return (
                <>
                  <View style={styles.eqDivider} />
                  <View style={styles.summaryRow}>
                    <View style={styles.summaryChip}>
                      <Feather name="layers" size={13} color={C.accent} />
                      <Text style={styles.summaryChipText}>
                        {sessionGroups.length} {sessionGroups.length === 1 ? "session" : "sessions"}
                      </Text>
                    </View>
                    {totalSecs > 0 && (
                      <View style={styles.summaryChip}>
                        <Feather name="clock" size={13} color={C.accent} />
                        <Text style={styles.summaryChipText}>{formatDuration(totalSecs)} total</Text>
                      </View>
                    )}
                  </View>
                <View style={styles.logSection}>
                  <View style={styles.logSectionHeader}>
                    <Feather name="list" size={13} color={C.dim} />
                    <Text style={styles.logSectionTitle}>TODAY'S SESSIONS</Text>
                  </View>
                  {sessionGroups.map((session, gi) => (
                    <View key={session.id} style={[styles.logGroup, gi < sessionGroups.length - 1 && styles.logGroupBorder]}>
                      <View style={styles.logGroupHeader}>
                        <Feather name="clock" size={11} color={C.accent} />
                        <Text style={styles.logGroupTime}>{formatTime(session.timestamp)}</Text>
                        {(session.durationSeconds ?? 0) > 0 && (
                          <Text style={styles.logGroupDuration}>· {formatDuration(session.durationSeconds)}</Text>
                        )}
                      </View>
                      <View style={styles.logGroupRows}>
                        {session.entries.map(({ type, value }) => {
                          const meta = EXERCISE_META[type];
                          if (!meta) return null;
                          return (
                            <View key={type} style={styles.logRow}>
                              <Text style={styles.logRowEmoji}>{meta.emoji}</Text>
                              <Text style={styles.logRowName}>{meta.label}</Text>
                              <Text style={[styles.logRowValue, { color: meta.color }]}>
                                {value} {meta.unitLabel}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  ))}
                </View>
                </>
              );
            })()}
          </View>
        ) : (
          /* ─── IDLE / ACTIVE / LOGGING ─── */
          <>
            {/* Step progress bar (active phase only) */}
            {phase === "active" && (
              <View style={styles.stepHeader}>
                <View style={styles.stepDots}>
                  {exercises.map((_, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.stepDot,
                        idx < activeStep && styles.stepDotDone,
                        idx === activeStep && styles.stepDotActive,
                      ]}
                    />
                  ))}
                </View>
                <Text style={styles.stepLabel}>
                  Step {activeStep + 1} of {exercises.length}
                </Text>
              </View>
            )}

            <View style={styles.exerciseList}>
              {(phase === "active" ? [activeStep] : exercises.map((_, i) => i)).map((i) => {
                const ex = exercises[i];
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
                const isExSaved = (savedValues[ex.type] ?? 0) > 0;

                return (
                  <View
                    key={ex.type}
                    style={[
                      styles.exCard,
                      isSnoozed && styles.exCardSnoozed,
                      phase === "active" && styles.exCardActive,
                      isExSaved && styles.exCardSaved,
                    ]}
                  >
                    <View style={styles.exCardRow}>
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

                      {phase === "active" && !isExSaved && (
                        <View style={[styles.activeDot, { backgroundColor: ex.color }]} />
                      )}

                      {(phase === "logging" || phase === "active") && isExSaved && (
                        <View style={styles.exSavedBadge}>
                          <Feather name="check" size={13} color={C.accent} />
                          <Text style={styles.exSavedText}>
                            {savedValues[ex.type]} {ex.unitLabel}
                          </Text>
                          <Pressable
                            hitSlop={10}
                            onPress={() => setSavedValues((prev) => {
                              const next = { ...prev };
                              delete next[ex.type];
                              return next;
                            })}
                          >
                            <Feather name="edit-2" size={11} color={C.dim} />
                          </Pressable>
                        </View>
                      )}
                    </View>

                    {(phase === "logging" || phase === "active") && !isExSaved && (
                      <View style={styles.exInputSection}>
                        <View style={styles.exDivider} />
                        {ex.inputType === "stopwatch" ? (
                          <StopwatchInput
                            onSave={(v) => handleExerciseSave(ex.type, v)}
                            color={ex.color}
                          />
                        ) : (
                          <SliderInput
                            onSave={(v) => handleExerciseSave(ex.type, v)}
                            unitLabel={ex.unitLabel}
                            color={ex.color}
                          />
                        )}
                      </View>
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

            <View style={styles.cta}>
              {phase === "idle" && (
                <View style={styles.stepNavRow}>
                  <Pressable
                    style={({ pressed }) => [styles.backStepBtn, { opacity: pressed ? 0.7 : 1 }]}
                    onPress={() => setPhase("equipment")}
                  >
                    <Feather name="arrow-left" size={18} color={C.dim} />
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [styles.startBtn, { opacity: pressed ? 0.85 : 1 }]}
                    onPress={handleStart}
                  >
                    <Feather name="play" size={18} color="#fff" />
                    <Text style={styles.btnText}>Start Session</Text>
                  </Pressable>
                </View>
              )}
              {phase === "active" && (
                activeStep < exercises.length - 1 ? (
                  <View style={styles.stepNavRow}>
                    {activeStep > 0 ? (
                      <Pressable
                        style={({ pressed }) => [styles.backStepBtn, { opacity: pressed ? 0.7 : 1 }]}
                        onPress={() => setActiveStep((p) => p - 1)}
                      >
                        <Feather name="arrow-left" size={18} color={C.dim} />
                      </Pressable>
                    ) : null}
                    <Pressable
                      style={({ pressed }) => [styles.nextStepBtn, { opacity: pressed ? 0.85 : 1 }]}
                      onPress={handleNextStep}
                    >
                      <Text style={styles.btnText}>Next Step</Text>
                      <Feather name="arrow-right" size={18} color="#fff" />
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.stepNavRow}>
                    {activeStep > 0 && (
                      <Pressable
                        style={({ pressed }) => [styles.backStepBtn, { opacity: pressed ? 0.7 : 1 }]}
                        onPress={() => setActiveStep((p) => p - 1)}
                      >
                        <Feather name="arrow-left" size={18} color={C.dim} />
                      </Pressable>
                    )}
                    <Pressable
                      style={({ pressed }) => [styles.saveSessionBtn, { opacity: pressed ? 0.85 : 1 }]}
                      onPress={handleFinalSave}
                    >
                      <Feather name="check-circle" size={18} color="#fff" />
                      <Text style={styles.btnText}>Save Session</Text>
                    </Pressable>
                  </View>
                )
              )}
              {phase === "logging" && (() => {
                const doneCount = exercises.filter((e) => (savedValues[e.type] ?? 0) > 0).length;
                const allDone = doneCount === exercises.length;
                return allDone ? (
                  <Pressable
                    style={({ pressed }) => [styles.saveSessionBtn, { opacity: pressed ? 0.85 : 1 }]}
                    onPress={handleFinalSave}
                  >
                    <Feather name="check-circle" size={18} color="#fff" />
                    <Text style={styles.btnText}>Save Session</Text>
                  </Pressable>
                ) : (
                  <View style={styles.logProgress}>
                    <Text style={styles.logProgressText}>
                      {doneCount} / {exercises.length} logged — save each exercise above
                    </Text>
                  </View>
                );
              })()}
            </View>

            {phase === "active" && (
              <Pressable
                style={({ pressed }) => [styles.abandonBtn, { opacity: pressed ? 0.6 : 1 }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowAbandonModal(true);
                }}
              >
                <Feather name="x" size={13} color={C.dim} />
                <Text style={styles.abandonText}>End Session</Text>
              </Pressable>
            )}


          </>
        )}
      </ScrollView>

      {/* ─── Weight picker modal ─── */}
      <Modal
        visible={showWeightModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowWeightModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { gap: 0 }]}>
            <Text style={[styles.modalTitle, { marginBottom: 4 }]}>Confirm Your Weights</Text>
            <Text style={[styles.modalMsg, { marginBottom: 16 }]}>
              Select the weight you'll use for each piece of equipment.
            </Text>

            {/* Unit toggle */}
            <View style={styles.unitToggleRow}>
              {(["lb", "kg"] as const).map((u) => (
                <Pressable
                  key={u}
                  onPress={() => setWeightUnit(u)}
                  style={[styles.unitBtn, weightUnit === u && styles.unitBtnActive]}
                >
                  <Text style={[styles.unitBtnText, weightUnit === u && styles.unitBtnTextActive]}>
                    {u}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Dumbbell weight */}
            {needsDumbbellWeight && (
              <View style={styles.weightSection}>
                <Text style={styles.weightSectionLabel}>🏋️  Dumbbells</Text>
                <View style={styles.weightGrid}>
                  {(weightUnit === "lb" ? WEIGHTS_LB : WEIGHTS_KG).map((w) => (
                    <Pressable
                      key={w}
                      onPress={() => setDumbbellWeight(w)}
                      style={[
                        styles.weightChip,
                        dumbbellWeight === w && styles.weightChipActive,
                      ]}
                    >
                      <Text style={[
                        styles.weightChipText,
                        dumbbellWeight === w && styles.weightChipTextActive,
                      ]}>
                        {w}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            {/* Kettlebell weight */}
            {needsKettlebellWeight && (
              <View style={styles.weightSection}>
                <Text style={styles.weightSectionLabel}>⚫  Kettlebell</Text>
                <View style={styles.weightGrid}>
                  {(weightUnit === "lb" ? WEIGHTS_LB : WEIGHTS_KG).map((w) => (
                    <Pressable
                      key={w}
                      onPress={() => setKettlebellWeight(w)}
                      style={[
                        styles.weightChip,
                        kettlebellWeight === w && styles.weightChipActive,
                      ]}
                    >
                      <Text style={[
                        styles.weightChipText,
                        kettlebellWeight === w && styles.weightChipTextActive,
                      ]}>
                        {w}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            <View style={[styles.modalBtns, { marginTop: 20 }]}>
              <Pressable
                style={({ pressed }) => [styles.modalKeep, { opacity: pressed ? 0.8 : 1 }]}
                onPress={() => setShowWeightModal(false)}
              >
                <Text style={styles.modalKeepText}>Back</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.buildBtn,
                  { flex: 1, opacity: pressed ? 0.85 : 1 },
                ]}
                onPress={handleConfirmWeight}
              >
                <Text style={styles.btnText}>Let's Go</Text>
                <Feather name="arrow-right" size={16} color="#fff" />
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showAbandonModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAbandonModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalIconRow}>
              <Feather name="alert-triangle" size={22} color={C.danger} />
            </View>
            <Text style={styles.modalTitle}>End Session?</Text>
            <Text style={styles.modalMsg}>
              All progress from this session will be lost.
            </Text>
            <View style={styles.modalBtns}>
              <Pressable
                style={({ pressed }) => [styles.modalKeep, { opacity: pressed ? 0.8 : 1 }]}
                onPress={() => setShowAbandonModal(false)}
              >
                <Text style={styles.modalKeepText}>Keep Going</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.modalEnd, { opacity: pressed ? 0.8 : 1 }]}
                onPress={() => {
                  setShowAbandonModal(false);
                  setSavedValues({});
                  setActiveStep(0);
                  setPhase("equipment");
                }}
              >
                <Text style={styles.modalEndText}>End Session</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
  timerText: { color: C.accent, fontSize: 14, fontWeight: "700" },
  changeEqBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: C.elevated,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
  },
  changeEqText: { color: C.dim, fontSize: 12, fontWeight: "600" },

  scroll: { paddingTop: 20, paddingHorizontal: 16 },

  // ─── Equipment picker ───
  eqSection: { gap: 16 },
  eqIntro: { alignItems: "center", gap: 6, paddingVertical: 4 },
  eqIntroTitle: { color: C.text, fontSize: 18, fontWeight: "800", textAlign: "center" },
  eqIntroSub: { color: C.dim, fontSize: 13, textAlign: "center", lineHeight: 19, paddingHorizontal: 16 },
  eqBodyweightBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.elevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  eqBodyweightLabel: { color: C.muted, fontSize: 14, fontWeight: "700" },
  eqBodyweightSub: { color: C.dim, fontSize: 11, marginTop: 1 },
  eqGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  eqChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: C.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexBasis: "47%",
    flexGrow: 1,
    position: "relative",
  },
  eqChipSelected: {
    borderColor: C.accentBorder,
    backgroundColor: C.accentDim,
  },
  eqChipLocked: {
    borderColor: C.border,
    backgroundColor: C.elevated,
    opacity: 0.75,
  },
  eqChipEmoji: { fontSize: 18 },
  eqChipLabel: { color: C.muted, fontSize: 13, fontWeight: "600", flex: 1 },
  eqChipLabelSelected: { color: C.accent },
  eqCheck: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: C.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  eqCheckLocked: { backgroundColor: C.elevated },
  eqCta: {},
  eqDivider: { height: 1, backgroundColor: C.elevated, marginVertical: 4 },
  eqLoadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
  },
  eqLoadingText: { color: C.dim, fontSize: 13 },
  buildBtn: {
    backgroundColor: C.accent,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  eqSessionNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    justifyContent: "center",
  },
  eqSessionNoteText: { color: C.dim, fontSize: 12 },

  // ─── Step progress ───
  stepHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  stepDots: { flexDirection: "row", gap: 6 },
  stepDot: {
    width: 28,
    height: 5,
    borderRadius: 3,
    backgroundColor: C.elevated,
  },
  stepDotDone: { backgroundColor: "rgba(16,185,129,0.4)" },
  stepDotActive: { backgroundColor: C.accent },
  stepLabel: { color: C.dim, fontSize: 12, fontWeight: "700", letterSpacing: 0.5 },
  abandonBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 14,
  },
  abandonText: { color: C.dim, fontSize: 13, fontWeight: "600" },

  // ─── Session flow ───
  stepNavRow: {
    flexDirection: "row",
    gap: 10,
  },
  backStepBtn: {
    backgroundColor: C.elevated,
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: C.border,
  },
  nextStepBtn: {
    flex: 1,
    backgroundColor: C.accent,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  exerciseList: { gap: 10 },
  exCard: {
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
  },
  exCardRow: {
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  exCardActive: { borderColor: C.accentBorder, borderWidth: 2 },
  exCardSaved: { borderColor: "rgba(16,185,129,0.4)" },
  exCardSnoozed: {
    borderColor: C.snoozeBorder,
    backgroundColor: C.snoozeDim,
    opacity: 0.75,
  },
  exInputSection: { paddingHorizontal: 14, paddingBottom: 14 },
  exDivider: { height: 1, backgroundColor: C.elevated, marginBottom: 12 },
  exSavedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(16,185,129,0.1)",
    borderWidth: 1,
    borderColor: "rgba(16,185,129,0.3)",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  exSavedText: { color: C.accent, fontSize: 13, fontWeight: "700" },
  exLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  exIconCircle: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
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
  cardActions: { flexDirection: "row", alignItems: "center", gap: 6, marginLeft: 8 },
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
  balanceNote: { flexDirection: "row", alignItems: "flex-start", gap: 7, marginTop: 14, paddingHorizontal: 4 },
  balanceText: { color: C.dim, fontSize: 12, flex: 1, lineHeight: 17 },
  cta: { marginTop: 24 },
  logProgress: { alignItems: "center", paddingVertical: 12 },
  logProgressText: { color: C.dim, fontSize: 13, fontWeight: "600", letterSpacing: 0.5 },
  startBtn: {
    flex: 1,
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
  saveSessionBtn: {
    flex: 1,
    backgroundColor: C.accent,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  btnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  banner: { alignItems: "center", justifyContent: "center", gap: 12, paddingVertical: 80 },
  savedText: { color: C.text, fontSize: 20, fontWeight: "700" },
  bannerSub: { color: C.dim, fontSize: 13 },
  countdownCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: C.accentDim,
    borderWidth: 1,
    borderColor: C.accentBorder,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  countdownLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  countdownLabel: { color: C.accent, fontSize: 13, fontWeight: "600" },
  countdownValue: { color: C.accent, fontSize: 24, fontWeight: "800", letterSpacing: 1 },
  summaryRow: { flexDirection: "row", gap: 10 },
  summaryChip: {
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
  summaryChipText: { color: C.accent, fontSize: 13, fontWeight: "700" },
  logGroupDuration: { color: C.dim, fontSize: 11, fontWeight: "500" },
  logSection: {
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
  },
  logSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.elevated,
  },
  logSectionTitle: { color: C.dim, fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  logEmpty: { paddingVertical: 20, alignItems: "center" },
  logEmptyText: { color: C.dim, fontSize: 13 },
  logGroup: { paddingHorizontal: 14, paddingVertical: 12 },
  logGroupBorder: { borderBottomWidth: 1, borderBottomColor: C.elevated },
  logGroupHeader: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 10 },
  logGroupTime: { color: C.accent, fontSize: 12, fontWeight: "700", letterSpacing: 0.5 },
  logGroupRows: { gap: 8 },
  logRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  logRowEmoji: { fontSize: 15, width: 22 },
  logRowName: { color: C.muted, fontSize: 13, flex: 1 },
  logRowValue: { fontSize: 13, fontWeight: "700" },

  // ─── Weight picker ───
  unitToggleRow: {
    flexDirection: "row",
    backgroundColor: C.elevated,
    borderRadius: 10,
    padding: 3,
    alignSelf: "center",
    marginBottom: 20,
  },
  unitBtn: {
    paddingHorizontal: 28,
    paddingVertical: 8,
    borderRadius: 8,
  },
  unitBtnActive: { backgroundColor: C.accent },
  unitBtnText: { color: C.dim, fontSize: 14, fontWeight: "700" },
  unitBtnTextActive: { color: "#fff" },
  weightSection: { width: "100%", marginBottom: 16 },
  weightSectionLabel: {
    color: C.muted,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 10,
  },
  weightGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  weightChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: C.elevated,
    borderWidth: 1,
    borderColor: C.border,
  },
  weightChipActive: {
    backgroundColor: C.accentDim,
    borderColor: C.accentBorder,
  },
  weightChipText: { color: C.muted, fontSize: 14, fontWeight: "600" },
  weightChipTextActive: { color: C.accent },

  // ─── Abandon modal ───
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  modalBox: {
    backgroundColor: C.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    padding: 24,
    width: "100%",
    alignItems: "center",
    gap: 12,
  },
  modalIconRow: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(239,68,68,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  modalTitle: { color: C.text, fontSize: 18, fontWeight: "800" },
  modalMsg: { color: C.muted, fontSize: 14, textAlign: "center", lineHeight: 20 },
  modalBtns: { flexDirection: "row", gap: 10, marginTop: 8, width: "100%" },
  modalKeep: {
    flex: 1,
    backgroundColor: C.elevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    paddingVertical: 14,
    alignItems: "center",
  },
  modalKeepText: { color: C.text, fontSize: 15, fontWeight: "700" },
  modalEnd: {
    flex: 1,
    backgroundColor: "rgba(239,68,68,0.15)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.35)",
    paddingVertical: 14,
    alignItems: "center",
  },
  modalEndText: { color: C.danger, fontSize: 15, fontWeight: "700" },
});
