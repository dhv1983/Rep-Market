import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { SessionSettings } from "@/storage/preferences";

const REMINDER_ID_KEY = "repmarket_reminder_id";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === "granted") return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted";
}

export async function cancelPendingReminder(): Promise<void> {
  try {
    const id = await AsyncStorage.getItem(REMINDER_ID_KEY);
    if (id) {
      await Notifications.cancelScheduledNotificationAsync(id);
      await AsyncStorage.removeItem(REMINDER_ID_KEY);
    }
  } catch {}
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function nowMinutes(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

function todayDayIndex(): number {
  const d = new Date().getDay();
  return d === 0 ? 6 : d - 1;
}

export async function scheduleSessionReminder(
  settings: SessionSettings,
  exercisesSummary: string
): Promise<void> {
  if (Platform.OS === "web") return;

  const granted = await requestNotificationPermission();
  if (!granted) return;

  await cancelPendingReminder();

  const dayIdx = todayDayIndex();
  if (!settings.activeDays[dayIdx]) return;

  const now = nowMinutes();
  const end = timeToMinutes(settings.endTime);
  const triggerAt = now + settings.reminderMinutes;

  if (triggerAt >= end) return;

  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: "Rep Market 💪",
        body: `Session done (${exercisesSummary}). Ready for the next one?`,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: settings.reminderMinutes * 60,
        repeats: false,
      },
    });
    await AsyncStorage.setItem(REMINDER_ID_KEY, id);
  } catch {}
}
