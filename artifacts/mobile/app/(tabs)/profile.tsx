import React, { useCallback, useEffect, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Equipment, EXERCISE_GROUPS } from "@/types/exercise";
import {
  Preferences,
  SessionSettings,
  loadPreferences,
  savePreferences,
  setFavorite,
  toggleDisabled,
  updateSessionSettings,
} from "@/storage/preferences";
import { requestNotificationPermission, scheduleDailyNotifications } from "@/utils/notifications";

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
  gold: "#f59e0b",
  goldDim: "rgba(245,158,11,0.12)",
  goldBorder: "rgba(245,158,11,0.3)",
  overlay: "rgba(0,0,0,0.7)",
};

const EQUIPMENT_SHORT: Record<Equipment, string> = {
  bodyweight:        "BW",
  hanging_bar:       "Bar",
  dip_bar:           "Dip",
  single_dumbbell:   "1xDB",
  double_dumbbell:   "2xDB",
  single_kettlebell: "1xKB",
  double_kettlebell: "2xKB",
};

function condenseEquipment(items: Equipment[]): string[] {
  const set = new Set(items);
  const result: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (item === "single_dumbbell" || item === "double_dumbbell") {
      if (set.has("single_dumbbell") && set.has("double_dumbbell")) {
        if (!seen.has("1|2xDB")) { seen.add("1|2xDB"); result.push("1|2xDB"); }
      } else {
        result.push(item === "single_dumbbell" ? "1xDB" : "2xDB");
      }
    } else if (item === "single_kettlebell" || item === "double_kettlebell") {
      if (set.has("single_kettlebell") && set.has("double_kettlebell")) {
        if (!seen.has("1|2xKB")) { seen.add("1|2xKB"); result.push("1|2xKB"); }
      } else {
        result.push(item === "single_kettlebell" ? "1xKB" : "2xKB");
      }
    } else {
      result.push(EQUIPMENT_SHORT[item]);
    }
  }
  return result;
}

const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const REMINDER_OPTIONS = [15, 30, 45, 60, 90, 120];

function pad(n: number) { return n.toString().padStart(2, "0"); }
function parseTime(t: string): [number, number] {
  const [h, m] = t.split(":").map(Number);
  return [h ?? 8, m ?? 0];
}

function TimePickerModal({
  visible, value, title, onClose, onConfirm,
}: {
  visible: boolean; value: string; title: string;
  onClose: () => void; onConfirm: (v: string) => void;
}) {
  const [h, m] = parseTime(value);
  const [hour, setHour] = useState(h);
  const [min, setMin] = useState(m);

  useEffect(() => {
    if (visible) { const [hh, mm] = parseTime(value); setHour(hh); setMin(mm); }
  }, [visible, value]);

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.pickerCard} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.pickerTitle}>{title}</Text>
          <View style={styles.pickerRow}>
            <View style={styles.pickerCol}>
              <Pressable onPress={() => setHour((v) => (v + 1) % 24)} style={styles.pickerArrow}>
                <Feather name="chevron-up" size={22} color={C.muted} />
              </Pressable>
              <Text style={styles.pickerValue}>{pad(hour)}</Text>
              <Pressable onPress={() => setHour((v) => (v - 1 + 24) % 24)} style={styles.pickerArrow}>
                <Feather name="chevron-down" size={22} color={C.muted} />
              </Pressable>
            </View>
            <Text style={styles.pickerColon}>:</Text>
            <View style={styles.pickerCol}>
              <Pressable onPress={() => setMin((v) => (v + 5) % 60)} style={styles.pickerArrow}>
                <Feather name="chevron-up" size={22} color={C.muted} />
              </Pressable>
              <Text style={styles.pickerValue}>{pad(min)}</Text>
              <Pressable onPress={() => setMin((v) => (v - 5 + 60) % 60)} style={styles.pickerArrow}>
                <Feather name="chevron-down" size={22} color={C.muted} />
              </Pressable>
            </View>
          </View>
          <View style={styles.pickerActions}>
            <Pressable onPress={onClose} style={styles.pickerCancel}>
              <Text style={styles.pickerCancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => { onConfirm(`${pad(hour)}:${pad(min)}`); onClose(); }}
              style={styles.pickerConfirm}
            >
              <Text style={styles.pickerConfirmText}>Confirm</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : 0;

  const [prefs, setPrefs] = useState<Preferences>({
    favorites: {},
    disabled: {},
    session: { startTime: "08:00", endTime: "22:00", reminderMinutes: 60, activeDays: [true, true, true, true, true, false, false] },
  });
  const [timePicker, setTimePicker] = useState<null | "start" | "end">(null);
  const [notifGranted, setNotifGranted] = useState<boolean | null>(null);

  useEffect(() => {
    loadPreferences().then(setPrefs);
    if (Platform.OS !== "web") {
      import("expo-notifications").then((n) =>
        n.getPermissionsAsync().then(({ status }) => setNotifGranted(status === "granted"))
      );
    }
  }, []);

  const saveSession = useCallback(async (patch: Partial<SessionSettings>) => {
    const updated = await updateSessionSettings(patch);
    setPrefs(updated);
    scheduleDailyNotifications(updated.session);
  }, []);

  const handleRequestPermission = useCallback(async () => {
    const granted = await requestNotificationPermission();
    setNotifGranted(granted);
    Haptics.notificationAsync(
      granted
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Error
    );
  }, []);

  const handleSetFavorite = useCallback(async (groupLabel: string, exerciseType: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const current = prefs.favorites[groupLabel];
    if (current === exerciseType) {
      const updated = { ...prefs, favorites: { ...prefs.favorites } };
      delete updated.favorites[groupLabel];
      await savePreferences(updated);
      setPrefs(updated);
    } else {
      const updated = await setFavorite(groupLabel, exerciseType);
      setPrefs(updated);
    }
  }, [prefs]);

  const handleToggle = useCallback(async (exerciseType: string, groupLabel: string, enabled: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const updated = await toggleDisabled(exerciseType, !enabled);
    if (!enabled && updated.favorites[groupLabel] === exerciseType) {
      delete updated.favorites[groupLabel];
      await savePreferences(updated);
    }
    setPrefs({ ...updated });
  }, []);

  const toggleDay = useCallback(async (idx: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newDays = [...prefs.session.activeDays];
    newDays[idx] = !newDays[idx];
    await saveSession({ activeDays: newDays });
  }, [prefs.session.activeDays, saveSession]);

  const stepReminder = useCallback(async (dir: 1 | -1) => {
    const cur = REMINDER_OPTIONS.indexOf(prefs.session.reminderMinutes);
    const next = cur + dir;
    if (next < 0 || next >= REMINDER_OPTIONS.length) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await saveSession({ reminderMinutes: REMINDER_OPTIONS[next] });
  }, [prefs.session.reminderMinutes, saveSession]);

  const { session } = prefs;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      <View style={styles.header}>
        <Text style={styles.title}>Preferences</Text>
        <Text style={styles.subtitle}>Customize sessions and exercise library</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: botPad + 80 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <Feather name="bell" size={13} color={C.accent} />
            <Text style={styles.sectionTitle}>SESSION SETTINGS</Text>
          </View>

          <View style={styles.settingsCard}>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Start time</Text>
              <Pressable
                onPress={() => setTimePicker("start")}
                style={({ pressed }) => [styles.timeBtn, { opacity: pressed ? 0.7 : 1 }]}
              >
                <Feather name="clock" size={13} color={C.accent} />
                <Text style={styles.timeBtnText}>{session.startTime}</Text>
              </Pressable>
            </View>

            <View style={[styles.settingRow, styles.settingRowBorder]}>
              <Text style={styles.settingLabel}>End time</Text>
              <Pressable
                onPress={() => setTimePicker("end")}
                style={({ pressed }) => [styles.timeBtn, { opacity: pressed ? 0.7 : 1 }]}
              >
                <Feather name="clock" size={13} color={C.accent} />
                <Text style={styles.timeBtnText}>{session.endTime}</Text>
              </Pressable>
            </View>

            <View style={[styles.settingRow, styles.settingRowBorder]}>
              <View>
                <Text style={styles.settingLabel}>Remind me after</Text>
                <Text style={styles.settingHint}>Minutes after finishing a session</Text>
              </View>
              <View style={styles.stepperRow}>
                <Pressable
                  onPress={() => stepReminder(-1)}
                  style={[styles.stepperBtn, REMINDER_OPTIONS.indexOf(session.reminderMinutes) === 0 && styles.stepperDisabled]}
                  disabled={REMINDER_OPTIONS.indexOf(session.reminderMinutes) === 0}
                >
                  <Feather name="minus" size={14} color={C.muted} />
                </Pressable>
                <Text style={styles.stepperValue}>{session.reminderMinutes}<Text style={styles.stepperUnit}> min</Text></Text>
                <Pressable
                  onPress={() => stepReminder(1)}
                  style={[styles.stepperBtn, REMINDER_OPTIONS.indexOf(session.reminderMinutes) === REMINDER_OPTIONS.length - 1 && styles.stepperDisabled]}
                  disabled={REMINDER_OPTIONS.indexOf(session.reminderMinutes) === REMINDER_OPTIONS.length - 1}
                >
                  <Feather name="plus" size={14} color={C.muted} />
                </Pressable>
              </View>
            </View>

            <View style={[styles.settingRow, styles.settingRowBorder, { flexDirection: "column", alignItems: "flex-start", gap: 12 }]}>
              <Text style={styles.settingLabel}>Active days</Text>
              <View style={styles.daysRow}>
                {DAYS.map((d, idx) => (
                  <Pressable
                    key={idx}
                    onPress={() => toggleDay(idx)}
                    style={[
                      styles.dayPill,
                      session.activeDays[idx] && styles.dayPillActive,
                    ]}
                  >
                    <Text style={[styles.dayText, session.activeDays[idx] && styles.dayTextActive]}>
                      {d}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {Platform.OS !== "web" && (
              <View style={[styles.settingRow, styles.settingRowBorder]}>
                <View>
                  <Text style={styles.settingLabel}>Notifications</Text>
                  <Text style={styles.settingHint}>
                    {notifGranted === true ? "Enabled" : notifGranted === false ? "Tap to enable" : "Checking…"}
                  </Text>
                </View>
                {notifGranted === false && (
                  <Pressable
                    onPress={handleRequestPermission}
                    style={({ pressed }) => [styles.timeBtn, { opacity: pressed ? 0.7 : 1 }]}
                  >
                    <Feather name="bell" size={13} color={C.accent} />
                    <Text style={styles.timeBtnText}>Enable</Text>
                  </Pressable>
                )}
                {notifGranted === true && (
                  <Feather name="check-circle" size={18} color={C.accent} />
                )}
              </View>
            )}
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <Feather name="layers" size={13} color={C.accent} />
            <Text style={styles.sectionTitle}>EXERCISE LIBRARY</Text>
          </View>
          <Text style={styles.libraryHint}>
            Star to prioritize in sessions. Toggle to include or exclude.
          </Text>

          {EXERCISE_GROUPS.map((group) => {
            const favType = prefs.favorites[group.label];
            return (
              <View key={group.label} style={styles.groupBlock}>
                <View style={styles.groupHeader}>
                  <View style={[styles.groupDot, { backgroundColor: group.color }]} />
                  <Text style={[styles.groupLabel, { color: group.color }]}>{group.label}</Text>
                </View>

                <View style={styles.groupCard}>
                  {group.exercises.map((ex, idx) => {
                    const isFav = favType === ex.type;
                    const isDisabled = !!prefs.disabled[ex.type];
                    const isLast = idx === group.exercises.length - 1;

                    return (
                      <View
                        key={ex.type}
                        style={[
                          styles.exRow,
                          !isLast && styles.exRowBorder,
                          isFav && styles.exRowFav,
                          isDisabled && styles.exRowDisabled,
                        ]}
                      >
                        <View style={[styles.exIconCircle, { backgroundColor: `${ex.color}${isDisabled ? "10" : "20"}` }]}>
                          <Text style={[styles.exEmoji, isDisabled && { opacity: 0.35 }]}>{ex.emoji}</Text>
                        </View>

                        <View style={styles.exInfo}>
                          <View style={styles.nameLine}>
                            <Text style={[styles.exName, isDisabled && { color: C.dim }]}>{ex.label}</Text>
                            <Text style={styles.exUnit}>{ex.unitLabel}</Text>
                          </View>
                          <View style={styles.equipRow}>
                            {condenseEquipment(ex.equipmentNeeded).map((label) => (
                              <View key={label} style={[styles.equipPill, { backgroundColor: `${ex.color}18`, borderColor: `${ex.color}35` }]}>
                                <Text style={[styles.equipText, { color: ex.color }]}>{label}</Text>
                              </View>
                            ))}
                            {condenseEquipment(ex.equipmentOptional).map((label) => (
                              <View key={label} style={styles.equipPillOpt}>
                                <Text style={styles.equipTextOpt}>+{label}</Text>
                              </View>
                            ))}
                          </View>
                        </View>

                        <View style={styles.exActions}>
                          <Pressable
                            onPress={() => !isDisabled && handleSetFavorite(group.label, ex.type)}
                            hitSlop={10}
                            style={({ pressed }) => [
                              styles.starBtn,
                              isFav && styles.starBtnActive,
                              { opacity: pressed ? 0.6 : isDisabled ? 0.25 : 1 },
                            ]}
                            disabled={isDisabled}
                          >
                            <Feather name="star" size={16} color={isFav ? C.gold : C.dim} />
                          </Pressable>

                          <Switch
                            value={!isDisabled}
                            onValueChange={(enabled) => handleToggle(ex.type, group.label, enabled)}
                            trackColor={{ false: C.elevated, true: C.accentDim }}
                            thumbColor={!isDisabled ? C.accent : C.dim}
                            ios_backgroundColor={C.elevated}
                            style={styles.toggle}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <TimePickerModal
        visible={timePicker === "start"}
        value={session.startTime}
        title="Start time"
        onClose={() => setTimePicker(null)}
        onConfirm={(v) => saveSession({ startTime: v })}
      />
      <TimePickerModal
        visible={timePicker === "end"}
        value={session.endTime}
        title="End time"
        onClose={() => setTimePicker(null)}
        onConfirm={(v) => saveSession({ endTime: v })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.elevated,
  },
  title: { color: C.text, fontSize: 22, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { color: C.dim, fontSize: 12, marginTop: 2 },
  scroll: { paddingTop: 20, paddingHorizontal: 16, gap: 24 },

  sectionBlock: { gap: 10 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 2 },
  sectionTitle: { color: C.accent, fontSize: 11, fontWeight: "800", letterSpacing: 1.2 },

  settingsCard: {
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  settingRowBorder: { borderTopWidth: 1, borderTopColor: C.elevated },
  settingLabel: { color: C.text, fontSize: 14, fontWeight: "600" },
  settingHint: { color: C.dim, fontSize: 11, marginTop: 2 },

  timeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.accentDim,
    borderWidth: 1,
    borderColor: C.accentBorder,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  timeBtnText: { color: C.accent, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },

  stepperRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepperBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.elevated,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperDisabled: { opacity: 0.3 },
  stepperValue: { color: C.text, fontSize: 16, fontWeight: "700", minWidth: 56, textAlign: "center" },
  stepperUnit: { color: C.dim, fontSize: 11, fontWeight: "400" },

  daysRow: { flexDirection: "row", gap: 8 },
  dayPill: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.elevated,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: C.border,
  },
  dayPillActive: { backgroundColor: C.accentDim, borderColor: C.accentBorder },
  dayText: { color: C.dim, fontSize: 12, fontWeight: "700" },
  dayTextActive: { color: C.accent },

  libraryHint: { color: C.dim, fontSize: 12, paddingHorizontal: 2 },
  groupBlock: { gap: 6 },
  groupHeader: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 2 },
  groupDot: { width: 6, height: 6, borderRadius: 3 },
  groupLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1.2 },
  groupCard: {
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
  },
  exRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  exRowBorder: { borderBottomWidth: 1, borderBottomColor: C.elevated },
  exRowFav: { backgroundColor: C.goldDim },
  exRowDisabled: { opacity: 0.55 },
  exIconCircle: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  exEmoji: { fontSize: 20 },
  exInfo: { flex: 1 },
  nameLine: { flexDirection: "row", alignItems: "baseline", gap: 5 },
  exName: { color: C.text, fontSize: 15, fontWeight: "700" },
  exUnit: { color: C.dim, fontSize: 11 },
  equipRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 4, marginTop: 3 },
  equipDot: { color: C.dim, fontSize: 10 },
  equipPill: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
  },
  equipText: { fontSize: 9, fontWeight: "700", letterSpacing: 0.3 },
  equipPillOpt: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: "transparent",
  },
  equipTextOpt: { color: C.dim, fontSize: 9, fontWeight: "500" },
  exActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  starBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.elevated,
    alignItems: "center",
    justifyContent: "center",
  },
  starBtnActive: { backgroundColor: C.goldDim, borderWidth: 1, borderColor: C.goldBorder },
  toggle: { transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }] },

  overlay: { flex: 1, backgroundColor: C.overlay, alignItems: "center", justifyContent: "center" },
  pickerCard: {
    backgroundColor: C.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    width: 260,
    padding: 24,
    alignItems: "center",
    gap: 20,
  },
  pickerTitle: { color: C.text, fontSize: 16, fontWeight: "700" },
  pickerRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  pickerCol: { alignItems: "center", gap: 4 },
  pickerArrow: { padding: 6 },
  pickerValue: { color: C.text, fontSize: 40, fontWeight: "800", fontVariant: ["tabular-nums"], minWidth: 60, textAlign: "center" },
  pickerColon: { color: C.accent, fontSize: 36, fontWeight: "800", marginBottom: 4 },
  pickerActions: { flexDirection: "row", gap: 10, width: "100%" },
  pickerCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: C.elevated,
    alignItems: "center",
  },
  pickerCancelText: { color: C.muted, fontWeight: "600" },
  pickerConfirm: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: C.accent,
    alignItems: "center",
  },
  pickerConfirmText: { color: "#fff", fontWeight: "700" },
});
