import React, { useCallback, useEffect, useState } from "react";
import {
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
import { EXERCISE_GROUPS } from "@/types/exercise";
import {
  Preferences,
  loadPreferences,
  setFavorite,
  toggleDisabled,
} from "@/storage/preferences";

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
  gold: "#f59e0b",
  goldDim: "rgba(245,158,11,0.12)",
  goldBorder: "rgba(245,158,11,0.3)",
};

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : 0;

  const [prefs, setPrefs] = useState<Preferences>({ favorites: {}, disabled: {} });

  useEffect(() => {
    loadPreferences().then(setPrefs);
  }, []);

  const handleSetFavorite = useCallback(async (groupLabel: string, exerciseType: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const current = prefs.favorites[groupLabel];
    if (current === exerciseType) {
      const updated = { ...prefs, favorites: { ...prefs.favorites } };
      delete updated.favorites[groupLabel];
      const { savePreferences } = await import("@/storage/preferences");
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
    if (!enabled) {
      const favType = updated.favorites[groupLabel];
      if (favType === exerciseType) {
        const { savePreferences } = await import("@/storage/preferences");
        delete updated.favorites[groupLabel];
        await savePreferences(updated);
      }
    }
    setPrefs({ ...updated });
  }, []);

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      <View style={styles.header}>
        <Text style={styles.title}>Preferences</Text>
        <Text style={styles.subtitle}>Customize your exercise library</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: botPad + 80 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hint}>
          <Feather name="info" size={13} color={C.dim} />
          <Text style={styles.hintText}>
            Star an exercise to prioritize it in sessions. Toggle to show or hide it from suggestions.
          </Text>
        </View>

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
                        <Text style={[styles.exEmoji, isDisabled && { opacity: 0.35 }]}>
                          {ex.emoji}
                        </Text>
                      </View>

                      <View style={styles.exInfo}>
                        <Text style={[styles.exName, isDisabled && { color: C.dim }]}>
                          {ex.label}
                        </Text>
                        <Text style={styles.exUnit}>{ex.unitLabel}</Text>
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
                          <Feather
                            name="star"
                            size={16}
                            color={isFav ? C.gold : C.dim}
                            fill={isFav ? C.gold : "none"}
                          />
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
      </ScrollView>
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
  scroll: { paddingTop: 16, paddingHorizontal: 16, gap: 20 },
  hint: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    paddingHorizontal: 2,
    marginBottom: 4,
  },
  hintText: { color: C.dim, fontSize: 12, flex: 1, lineHeight: 17 },
  groupBlock: { gap: 8 },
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
  exRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: C.elevated,
  },
  exRowFav: {
    backgroundColor: C.goldDim,
  },
  exRowDisabled: {
    opacity: 0.55,
  },
  exIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  exEmoji: { fontSize: 20 },
  exInfo: { flex: 1 },
  exName: { color: C.text, fontSize: 15, fontWeight: "700" },
  exUnit: { color: C.dim, fontSize: 12, marginTop: 1 },
  exActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  starBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.elevated,
    alignItems: "center",
    justifyContent: "center",
  },
  starBtnActive: {
    backgroundColor: C.goldDim,
    borderWidth: 1,
    borderColor: C.goldBorder,
  },
  toggle: { transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }] },
});
