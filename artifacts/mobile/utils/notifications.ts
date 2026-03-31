import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { SessionSettings } from "@/storage/preferences";

const REMINDER_ID_KEY = "repmarket_reminder_id";
const DAILY_IDS_KEY = "repmarket_daily_ids";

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

const DAY_WEEKDAY_MAP = [2, 3, 4, 5, 6, 7, 1];

export async function cancelDailyNotifications(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const raw = await AsyncStorage.getItem(DAILY_IDS_KEY);
    if (raw) {
      const ids: string[] = JSON.parse(raw);
      await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
      await AsyncStorage.removeItem(DAILY_IDS_KEY);
    }
  } catch {}
}

export async function scheduleDailyNotifications(
  settings: SessionSettings
): Promise<void> {
  if (Platform.OS === "web") return;
  const granted = await requestNotificationPermission();
  if (!granted) return;

  await cancelDailyNotifications();

  const [startH, startM] = settings.startTime.split(":").map(Number);
  const [endH, endM] = settings.endTime.split(":").map(Number);
  const ids: string[] = [];

  for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
    if (!settings.activeDays[dayIdx]) continue;
    const weekday = DAY_WEEKDAY_MAP[dayIdx];

    try {
      const startId = await Notifications.scheduleNotificationAsync({
        content: {
          title: "Rep Market 💪",
          body: "Ready to start working out?",
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday,
          hour: startH,
          minute: startM,
          repeats: true,
        } as any,
      });
      ids.push(startId);
    } catch {}

    try {
      const endId = await Notifications.scheduleNotificationAsync({
        content: {
          title: "Rep Market 🌙",
          body: "That's a wrap, see you tomorrow!",
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday,
          hour: endH,
          minute: endM,
          repeats: true,
        } as any,
      });
      ids.push(endId);
    } catch {}
  }

  if (ids.length > 0) {
    await AsyncStorage.setItem(DAILY_IDS_KEY, JSON.stringify(ids));
  }
}
