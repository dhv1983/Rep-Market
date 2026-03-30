import React, { useCallback, useState } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";

const C = Colors.dark;
const MAX_VALUE = 100;

interface Props {
  onSave: (value: number) => void;
  unitLabel: string;
  color: string;
}

export function SliderInput({ onSave, unitLabel, color }: Props) {
  const [sliderValue, setSliderValue] = useState(0);
  const [manualInput, setManualInput] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = useCallback(
    async (value: number) => {
      if (value <= 0) return;
      setIsSaving(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await onSave(value);
      setTimeout(() => {
        setSliderValue(0);
        setManualInput("");
        setIsSaving(false);
      }, 300);
    },
    [onSave]
  );

  const quickAdd = useCallback(
    async (amount: number) => {
      const current = sliderValue + amount;
      const clamped = Math.min(current, MAX_VALUE);
      setSliderValue(clamped);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    },
    [sliderValue]
  );

  const handleManualSave = useCallback(async () => {
    const num = parseInt(manualInput, 10);
    if (!isNaN(num) && num > 0) {
      await handleSave(num);
    }
  }, [manualInput, handleSave]);

  const pct = sliderValue / MAX_VALUE;

  return (
    <View style={styles.container}>
      <View style={styles.valueRow}>
        <Text style={[styles.bigValue, { color }]}>{sliderValue}</Text>
        <Text style={styles.unitText}>{unitLabel}</Text>
      </View>

      <SliderTrack
        value={pct}
        color={color}
        onValueChange={(v) => {
          const rounded = Math.round(v * MAX_VALUE);
          setSliderValue(rounded);
        }}
      />

      <View style={styles.quickButtons}>
        {[1, 5, 10].map((amount) => (
          <Pressable
            key={amount}
            style={({ pressed }) => [
              styles.quickBtn,
              { borderColor: color, opacity: pressed ? 0.7 : 1 },
            ]}
            onPress={() => quickAdd(amount)}
          >
            <Text style={[styles.quickBtnText, { color }]}>+{amount}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.manualRow}>
        <TextInput
          style={styles.manualInput}
          value={manualInput}
          onChangeText={setManualInput}
          placeholder="Número manual"
          placeholderTextColor={C.textDim}
          keyboardType="number-pad"
          returnKeyType="done"
          onSubmitEditing={handleManualSave}
        />
        <Pressable
          style={({ pressed }) => [
            styles.manualSaveBtn,
            { backgroundColor: color, opacity: pressed ? 0.7 : 1 },
          ]}
          onPress={handleManualSave}
        >
          <Text style={styles.manualSaveBtnText}>OK</Text>
        </Pressable>
      </View>

      <Pressable
        style={({ pressed }) => [
          styles.saveBtn,
          { backgroundColor: color, opacity: pressed ? 0.7 : 1 },
        ]}
        onPress={() => handleSave(sliderValue)}
        disabled={sliderValue === 0 || isSaving}
      >
        <Text style={styles.saveBtnText}>
          {isSaving ? "Guardado!" : `Guardar ${sliderValue}`}
        </Text>
      </Pressable>
    </View>
  );
}

interface SliderTrackProps {
  value: number;
  color: string;
  onValueChange: (value: number) => void;
}

function SliderTrack({ value, color, onValueChange }: SliderTrackProps) {
  const [trackWidth, setTrackWidth] = useState(300);

  const handlePress = useCallback(
    (event: { nativeEvent: { locationX: number } }) => {
      const x = event.nativeEvent.locationX;
      const ratio = Math.max(0, Math.min(1, x / trackWidth));
      onValueChange(ratio);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    },
    [trackWidth, onValueChange]
  );

  return (
    <Pressable
      style={styles.sliderContainer}
      onPress={handlePress}
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
    >
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.max(value * 100, 0)}%`,
              backgroundColor: color,
            },
          ]}
        />
      </View>
      <View
        style={[
          styles.thumb,
          {
            left: `${Math.max(value * 100, 0)}%`,
            backgroundColor: color,
            transform: [{ translateX: -12 }],
          },
        ]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 8,
    gap: 14,
  },
  valueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    justifyContent: "center",
  },
  bigValue: {
    fontSize: 48,
    fontWeight: "800",
    lineHeight: 54,
  },
  unitText: {
    color: C.textMuted,
    fontSize: 18,
    fontWeight: "500",
  },
  sliderContainer: {
    height: 36,
    justifyContent: "center",
    marginHorizontal: 4,
  },
  track: {
    height: 6,
    backgroundColor: C.border,
    borderRadius: 3,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 3,
  },
  thumb: {
    position: "absolute",
    width: 24,
    height: 24,
    borderRadius: 12,
    top: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  quickButtons: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
  },
  quickBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  quickBtnText: {
    fontSize: 14,
    fontWeight: "600",
  },
  manualRow: {
    flexDirection: "row",
    gap: 8,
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
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    justifyContent: "center",
  },
  manualSaveBtnText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 14,
  },
  saveBtn: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  saveBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
});
