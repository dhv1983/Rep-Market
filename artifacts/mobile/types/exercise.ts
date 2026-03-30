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
  description: string;
  muscles: string[];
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
        description: "Start in plank position, lower your chest to the floor, then push back up. Trains chest, shoulders and triceps.",
        muscles: ["Chest", "Shoulders", "Triceps"],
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
        description: "Hang from a bar with palms forward, pull your chin above bar level, then lower with control. Trains back and biceps.",
        muscles: ["Lats", "Biceps", "Core"],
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
        description: "Form an inverted-V with hips high, bend elbows to lower your head toward the floor, then push up. Targets shoulders.",
        muscles: ["Shoulders", "Triceps", "Upper Back"],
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
        description: "Stand with feet shoulder-width apart, bend knees and lower hips as if sitting back, then stand up. Builds quads, glutes and core.",
        muscles: ["Quads", "Glutes", "Hamstrings"],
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
        description: "Lie on your back with knees bent, drive hips upward squeezing your glutes at the top, then lower. Activates glutes and lower back.",
        muscles: ["Glutes", "Hamstrings", "Lower Back"],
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
        description: "Step forward and lower your back knee toward the ground keeping your torso upright, then return. Works quads, glutes and balance.",
        muscles: ["Quads", "Glutes", "Calves"],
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
        description: "Support your body on forearms and toes, keeping a straight line from head to heels. Builds deep core stability and endurance.",
        muscles: ["Core", "Shoulders", "Glutes"],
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
        description: "Lie flat on your back, raise straight legs to 90°, then lower them slowly without touching the floor. Targets lower abs.",
        muscles: ["Lower Abs", "Hip Flexors", "Core"],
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
        description: "Lie on your back with arms and legs raised. Extend the opposite arm and leg toward the floor while keeping your lower back pressed down. Core anti-rotation.",
        muscles: ["Core", "Lower Back", "Hip Flexors"],
      },
    ],
  },
];

export const EXERCISES: ExerciseMeta[] = EXERCISE_GROUPS.flatMap(
  (g) => g.exercises
);
