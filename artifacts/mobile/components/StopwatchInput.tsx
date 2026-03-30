import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";

const C = Colors.dark;

interface Props {
  onSave: (seconds: number) => void;
  color: string;
}

export function StopwatchInput({ onSave, color }: Props) {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [saved, setSaved] = useState<boolean>(false);
  const [manualInput, setManualInput] = useState("");
  const [manualSaved, setManualSaved] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const accumulatedRef = useRef<number>(0);

  const start = useCallback(() => {
    startTimeRef.current = Date.now();
    intervalRef.current = setInterval(() => {
      setElapsed(accumulatedRef.current + Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 100);
    setRunning(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  const pause = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    accumulatedRef.current += Math.floor((Date.now() - startTimeRef.current) / 1000);
    setRunning(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const handleSave = useCallback(async () => {
    if (running) pause();
    if (elapsed <= 0) return;
    setSaved(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await onSave(elapsed);
    setTimeout(() => {
      setElapsed(0);
      accumulatedRef.current = 0;
      setRunning(false);
      setSaved(false);
    }, 400);
  }, [running, elapsed, pause, onSave]);

  const handleManualSave = useCallback(async () => {
    const num = parseInt(manualInput, 10);
    if (isNaN(num) || num <= 0) return;
    setManualSaved(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await onSave(num);
    setTimeout(() => {
      setManualInput("");
      setManualSaved(false);
    }, 400);
  }, [manualInput, onSave]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  const timeStr = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  return (
    <View style={styles.container}>
      <Text style={[styles.timer, { color }]}>{timeStr}</Text>
      <Text style={styles.subtitle}>minutes : seconds</Text>

      <View style={styles.controls}>
        <Pressable
          style={({ pressed }) => [
            styles.toggleBtn,
            { borderColor: color, opacity: pressed ? 0.7 : 1 },
          ]}
          onPress={running ? pause : start}
        >
          <Feather
            name={running ? "pause" : "play"}
            size={22}
            color={color}
          />
          <Text style={[styles.toggleBtnText, { color }]}>
            {running ? "Pause" : "Start"}
          </Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.saveBtn,
            {
              backgroundColor: elapsed > 0 ? color : C.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={handleSave}
          disabled={elapsed === 0}
        >
          <Feather name="check" size={22} color="#fff" />
          <Text style={styles.saveBtnText}>
            {saved ? "Saved!" : "Save"}
          </Text>
        </Pressable>
      </View>

      {elapsed > 0 && !running && (
        <Pressable
          onPress={() => {
            setElapsed(0);
            accumulatedRef.current = 0;
          }}
          style={styles.resetBtn}
        >
          <Text style={styles.resetText}>Reset</Text>
        </Pressable>
      )}

      <View style={styles.divider}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or enter manually</Text>
        <View style={styles.dividerLine} />
      </View>

      <View style={styles.manualRow}>
        <TextInput
          style={styles.manualInput}
          value={manualInput}
          onChangeText={setManualInput}
          placeholder="Seconds"
          placeholderTextColor={C.textDim}
          keyboardType="number-pad"
          returnKeyType="done"
          onSubmitEditing={handleManualSave}
        />
        <Pressable
          style={({ pressed }) => [
            styles.manualSaveBtn,
            {
              backgroundColor: manualInput.length > 0 ? color : C.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={handleManualSave}
          disabled={manualInput.length === 0}
        >
          <Text style={styles.manualSaveBtnText}>
            {manualSaved ? "Saved!" : "Save"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 8,
    alignItems: "center",
    gap: 10,
  },
  timer: {
    fontSize: 56,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    letterSpacing: 2,
  },
  subtitle: {
    color: C.textDim,
    fontSize: 11,
    letterSpacing: 1,
  },
  controls: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4,
  },
  toggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  toggleBtnText: {
    fontSize: 15,
    fontWeight: "600",
  },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  saveBtnText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },
  resetBtn: {
    paddingVertical: 6,
  },
  resetText: {
    color: C.textDim,
    fontSize: 13,
    textDecorationLine: "underline",
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 8,
    marginTop: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: C.border,
  },
  dividerText: {
    color: C.textDim,
    fontSize: 11,
    letterSpacing: 0.5,
  },
  manualRow: {
    flexDirection: "row",
    gap: 8,
    alignSelf: "stretch",
  },
  manualInput: {
    flex: 1,
    backgroundColor: C.surface,
    color: C.text,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    borderWidth: 1,
    borderColor: C.border,
  },
  manualSaveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    justifyContent: "center",
  },
  manualSaveBtnText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 14,
  },
});
