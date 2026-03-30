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
        color: "#10b981",
        inputType: "reps",
      },
      {
        type: "pullups",
        label: "Pull-ups",
        unit: "reps",
        unitLabel: "reps",
        icon: "trending-up",
        color: "#06b6d4",
        inputType: "reps",
      },
      {
        type: "pikepushups",
        label: "Pike Push-ups",
        unit: "reps",
        unitLabel: "reps",
        icon: "arrow-up",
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
        color: "#f59e0b",
        inputType: "reps",
      },
      {
        type: "glutebridges",
        label: "Glute Bridges",
        unit: "reps",
        unitLabel: "reps",
        icon: "layers",
        color: "#f97316",
        inputType: "reps",
      },
      {
        type: "lunges",
        label: "Lunges",
        unit: "reps",
        unitLabel: "reps",
        icon: "chevrons-right",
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
        color: "#3b82f6",
        inputType: "stopwatch",
      },
      {
        type: "legraises",
        label: "Leg Raises",
        unit: "reps",
        unitLabel: "reps",
        icon: "arrow-up-circle",
        color: "#6366f1",
        inputType: "reps",
      },
      {
        type: "deadbug",
        label: "Dead Bug",
        unit: "reps",
        unitLabel: "reps",
        icon: "crosshair",
        color: "#ec4899",
        inputType: "reps",
      },
    ],
  },
];

export const EXERCISES: ExerciseMeta[] = EXERCISE_GROUPS.flatMap(
  (g) => g.exercises
);
