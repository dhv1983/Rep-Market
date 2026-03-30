import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { ExerciseType } from "@/types/exercise";
import {
  addRecord,
  deleteRecord,
  updateRecord,
  getDailyTotal,
  getDailyTotals,
  getRecordsByExerciseAndDate,
} from "@/storage/db";

function getTodayDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getLast7Days(fromDate: string): string[] {
  const result: string[] = [];
  const base = new Date(fromDate + "T00:00:00");
  for (let i = 6; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, "0");
    const da = String(d.getDate()).padStart(2, "0");
    result.push(`${y}-${mo}-${da}`);
  }
  return result;
}

function getPreviousDate(date: string): string {
  const d = new Date(date + "T00:00:00");
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${da}`;
}

interface Totals {
  pushups: number;
  planks: number;
  squats: number;
}

interface AppContextValue {
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  totals: Totals;
  yesterdayTotals: Totals;
  refreshTotals: () => Promise<void>;
  logExercise: (type: ExerciseType, value: number) => Promise<void>;
  get7DayTotals: (type: ExerciseType) => Promise<Record<string, number>>;
  getEntriesForDate: (type: ExerciseType, date: string) => Promise<Array<{ id: string; value: number; timestamp: number }>>;
  removeEntry: (id: string) => Promise<void>;
  editEntry: (id: string, newValue: number) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDate());
  const [totals, setTotals] = useState<Totals>({ pushups: 0, planks: 0, squats: 0 });
  const [yesterdayTotals, setYesterdayTotals] = useState<Totals>({ pushups: 0, planks: 0, squats: 0 });

  const refreshTotals = useCallback(async () => {
    const yesterday = getPreviousDate(selectedDate);
    const [pu, pl, sq, ypu, ypl, ysq] = await Promise.all([
      getDailyTotal("pushups", selectedDate),
      getDailyTotal("planks", selectedDate),
      getDailyTotal("squats", selectedDate),
      getDailyTotal("pushups", yesterday),
      getDailyTotal("planks", yesterday),
      getDailyTotal("squats", yesterday),
    ]);
    setTotals({ pushups: pu, planks: pl, squats: sq });
    setYesterdayTotals({ pushups: ypu, planks: ypl, squats: ysq });
  }, [selectedDate]);

  useEffect(() => {
    refreshTotals();
  }, [refreshTotals]);

  const logExercise = useCallback(
    async (type: ExerciseType, value: number) => {
      if (value <= 0) return;
      await addRecord(type, value, selectedDate);
      await refreshTotals();
    },
    [selectedDate, refreshTotals]
  );

  const get7DayTotals = useCallback(
    async (type: ExerciseType) => {
      const days = getLast7Days(selectedDate);
      return getDailyTotals(type, days);
    },
    [selectedDate]
  );

  const getEntriesForDate = useCallback(
    async (type: ExerciseType, date: string) => {
      const records = await getRecordsByExerciseAndDate(type, date);
      return records.map((r) => ({
        id: r.id,
        value: r.value,
        timestamp: r.timestamp,
      }));
    },
    []
  );

  const removeEntry = useCallback(
    async (id: string) => {
      await deleteRecord(id);
      await refreshTotals();
    },
    [refreshTotals]
  );

  const editEntry = useCallback(
    async (id: string, newValue: number) => {
      await updateRecord(id, newValue);
      await refreshTotals();
    },
    [refreshTotals]
  );

  return (
    <AppContext.Provider
      value={{
        selectedDate,
        setSelectedDate,
        totals,
        yesterdayTotals,
        refreshTotals,
        logExercise,
        get7DayTotals,
        getEntriesForDate,
        removeEntry,
        editEntry,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

export { getTodayDate, getLast7Days, getPreviousDate };
