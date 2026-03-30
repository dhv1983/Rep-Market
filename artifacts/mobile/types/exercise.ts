export type ExerciseType = "pushups" | "planks" | "squats";

export interface ExerciseRecord {
  id: string;
  exercise_type: ExerciseType;
  value: number;
  date: string;
  timestamp: number;
}

export interface ExerciseMeta {
  type: ExerciseType;
  label: string;
  unit: string;
  unitLabel: string;
  icon: string;
  color: string;
}

export const EXERCISES: ExerciseMeta[] = [
  {
    type: "pushups",
    label: "Push Ups",
    unit: "reps",
    unitLabel: "reps",
    icon: "activity",
    color: "#10b981",
  },
  {
    type: "planks",
    label: "Planks",
    unit: "seconds",
    unitLabel: "sec",
    icon: "clock",
    color: "#3b82f6",
  },
  {
    type: "squats",
    label: "Squats",
    unit: "reps",
    unitLabel: "reps",
    icon: "zap",
    color: "#f59e0b",
  },
];
