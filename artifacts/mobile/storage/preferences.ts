import AsyncStorage from "@react-native-async-storage/async-storage";

const PREFS_KEY = "repmarket_preferences";

export interface Preferences {
  favorites: Record<string, string>;
  disabled: Record<string, boolean>;
}

const DEFAULT_PREFS: Preferences = {
  favorites: {},
  disabled: {},
};

export async function loadPreferences(): Promise<Preferences> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    return {
      favorites: parsed.favorites ?? {},
      disabled: parsed.disabled ?? {},
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export async function savePreferences(prefs: Preferences): Promise<void> {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

export async function setFavorite(groupLabel: string, exerciseType: string): Promise<Preferences> {
  const prefs = await loadPreferences();
  prefs.favorites[groupLabel] = exerciseType;
  await savePreferences(prefs);
  return prefs;
}

export async function toggleDisabled(exerciseType: string, disabled: boolean): Promise<Preferences> {
  const prefs = await loadPreferences();
  if (disabled) {
    prefs.disabled[exerciseType] = true;
  } else {
    delete prefs.disabled[exerciseType];
  }
  await savePreferences(prefs);
  return prefs;
}
