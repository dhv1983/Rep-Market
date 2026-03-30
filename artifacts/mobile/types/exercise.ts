export type ExerciseType =
  | "pushups"
  | "pullups"
  | "pikepushups"
  | "squats"
  | "glutebridges"
  | "lunges"
  | "planks"
  | "legraises"
  | "deadbug";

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
  emoji: string;
  color: string;
  inputType: "reps" | "stopwatch";
}

export interface ExerciseGroup {
  key: string;
  label: string;
  color: string;
  exercises: ExerciseMeta[];
}

export const EXERCISE_GROUPS: ExerciseGroup[] = [
  {
    key: "upper",
    label: "UPPER",
    color: "#10b981",
    exercises: [
      {
        type: "pushups",
        label: "Push-ups",
        unit: "reps",
        unitLabel: "reps",
        icon: "activity",
        emoji: "💪",
        color: "#10b981",
        inputType: "reps",
      },
      {
        type: "pullups",
        label: "Pull-ups",
        unit: "reps",
        unitLabel: "reps",
        icon: "trending-up",
        emoji: "🏋️",
        color: "#06b6d4",
        inputType: "reps",
      },
      {
        type: "pikepushups",
        label: "Pike Push-ups",
        unit: "reps",
        unitLabel: "reps",
        icon: "arrow-up",
        emoji: "🤸",
        color: "#8b5cf6",
        inputType: "reps",
      },
    ],
  },
  {
    key: "lower",
    label: "LOWER",
    color: "#f59e0b",
    exercises: [
      {
        type: "squats",
        label: "Squats",
        unit: "reps",
        unitLabel: "reps",
        icon: "zap",
        emoji: "🦵",
        color: "#f59e0b",
        inputType: "reps",
      },
      {
        type: "glutebridges",
        label: "Glute Bridges",
        unit: "reps",
        unitLabel: "reps",
        icon: "layers",
        emoji: "🍑",
        color: "#f97316",
        inputType: "reps",
      },
      {
        type: "lunges",
        label: "Lunges",
        unit: "reps",
        unitLabel: "reps",
        icon: "chevrons-right",
        emoji: "🚶",
        color: "#eab308",
        inputType: "reps",
      },
    ],
  },
  {
    key: "core",
    label: "CORE",
    color: "#3b82f6",
    exercises: [
      {
        type: "planks",
        label: "Plank",
        unit: "seconds",
        unitLabel: "sec",
        icon: "clock",
        emoji: "⏱️",
        color: "#3b82f6",
        inputType: "stopwatch",
      },
      {
        type: "legraises",
        label: "Leg Raises",
        unit: "reps",
        unitLabel: "reps",
        icon: "arrow-up-circle",
        emoji: "🦿",
        color: "#6366f1",
        inputType: "reps",
      },
      {
        type: "deadbug",
        label: "Dead Bug",
        unit: "reps",
        unitLabel: "reps",
        icon: "crosshair",
        emoji: "🐛",
        color: "#ec4899",
        inputType: "reps",
      },
    ],
  },
];

export const EXERCISES: ExerciseMeta[] = EXERCISE_GROUPS.flatMap(
  (g) => g.exercises
);
