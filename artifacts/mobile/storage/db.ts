import AsyncStorage from "@react-native-async-storage/async-storage";
import { Equipment, ExerciseRecord, ExerciseType } from "@/types/exercise";

const RECORDS_KEY = "repmarket_records";

function generateId(): string {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

async function getAllRecords(): Promise<ExerciseRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(RECORDS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as ExerciseRecord[];
  } catch {
    return [];
  }
}

async function saveAllRecords(records: ExerciseRecord[]): Promise<void> {
  await AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(records));
}

export async function addRecord(
  exercise_type: ExerciseType,
  value: number,
  date: string,
  extras?: { equipment?: Equipment[]; weight?: number | null; weightUnit?: "lb" | "kg" }
): Promise<ExerciseRecord> {
  const records = await getAllRecords();
  const newRecord: ExerciseRecord = {
    id: generateId(),
    exercise_type,
    value,
    date,
    timestamp: Date.now(),
    ...(extras?.equipment ? { equipment: extras.equipment } : {}),
    ...(extras?.weight != null ? { weight: extras.weight, weightUnit: extras.weightUnit } : {}),
  };
  records.push(newRecord);
  await saveAllRecords(records);
  return newRecord;
}

export async function getRecordsByDate(date: string): Promise<ExerciseRecord[]> {
  const records = await getAllRecords();
  return records
    .filter((r) => r.date === date)
    .sort((a, b) => a.timestamp - b.timestamp);
}

export async function getRecordsByExerciseAndDate(
  exercise_type: ExerciseType,
  date: string
): Promise<ExerciseRecord[]> {
  const records = await getAllRecords();
  return records
    .filter((r) => r.exercise_type === exercise_type && r.date === date)
    .sort((a, b) => a.timestamp - b.timestamp);
}

export async function getDailyTotals(
  exercise_type: ExerciseType,
  dates: string[]
): Promise<Record<string, number>> {
  const records = await getAllRecords();
  const result: Record<string, number> = {};
  for (const date of dates) {
    result[date] = records
      .filter((r) => r.exercise_type === exercise_type && r.date === date)
      .reduce((sum, r) => sum + r.value, 0);
  }
  return result;
}

export async function getDailyTotal(
  exercise_type: ExerciseType,
  date: string
): Promise<number> {
  const records = await getAllRecords();
  return records
    .filter((r) => r.exercise_type === exercise_type && r.date === date)
    .reduce((sum, r) => sum + r.value, 0);
}

export async function getTodayTotalsForTypes(
  types: ExerciseType[],
  date: string
): Promise<Record<string, number>> {
  const records = await getAllRecords();
  const result: Record<string, number> = {};
  for (const type of types) {
    result[type] = records
      .filter((r) => r.exercise_type === type && r.date === date)
      .reduce((sum, r) => sum + r.value, 0);
  }
  return result;
}

export async function getActivityForDates(
  dates: string[]
): Promise<Record<string, number>> {
  const records = await getAllRecords();
  const result: Record<string, number> = {};
  for (const date of dates) {
    result[date] = records
      .filter((r) => r.date === date)
      .reduce((sum, r) => sum + r.value, 0);
  }
  return result;
}

export async function deleteRecord(id: string): Promise<void> {
  const records = await getAllRecords();
  const filtered = records.filter((r) => r.id !== id);
  await saveAllRecords(filtered);
}

export async function updateRecord(id: string, newValue: number): Promise<void> {
  const records = await getAllRecords();
  const updated = records.map((r) =>
    r.id === id ? { ...r, value: newValue } : r
  );
  await saveAllRecords(updated);
}
