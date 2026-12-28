import type {
  ActivityLevel,
  BiologicalSex,
  DailyTargets,
  DietGoal,
  IngredientItem,
  LoggedMeal,
  MacroTotals,
  StreakStats,
  UnitSystem,
  UserProfile,
  WaterEntry,
  WaterReminderInterval,
  WaterReminderSettings,
} from "../types/nutrition";
import {
  DEFAULT_USER_PROFILE,
  DEFAULT_WATER_REMINDERS,
  PROFILE_BOUNDS,
  TARGET_BOUNDS,
  ZERO_TOTALS,
} from "../types/nutrition";

export function clampGrams(grams: number): number {
  if (!Number.isFinite(grams)) return 1;
  return Math.min(2500, Math.max(1, grams));
}

export function scaleIngredient(item: IngredientItem, nextGrams: number): IngredientItem {
  const grams = clampGrams(nextGrams);
  if (item.baseGrams <= 0 || !Number.isFinite(item.baseGrams)) {
    return {
      ...item,
      grams,
      calories: item.baseCalories,
      protein: item.baseProtein,
      carbs: item.baseCarbs,
      fat: item.baseFat,
      fiber: item.baseFiber,
      sodium: item.baseSodium,
      potassium: item.basePotassium,
    };
  }
  const factor = grams / item.baseGrams;
  return {
    ...item,
    grams,
    calories: item.baseCalories * factor,
    protein: item.baseProtein * factor,
    carbs: item.baseCarbs * factor,
    fat: item.baseFat * factor,
    fiber: item.baseFiber * factor,
    sodium: item.baseSodium * factor,
    potassium: item.basePotassium * factor,
  };
}

function multiplyTotals(totals: MacroTotals, multiplier: number): MacroTotals {
  const m = Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 0;
  return {
    calories: totals.calories * m,
    protein: totals.protein * m,
    carbs: totals.carbs * m,
    fat: totals.fat * m,
    fiber: totals.fiber * m,
    sodium: totals.sodium * m,
    potassium: totals.potassium * m,
  };
}

export function computeMealTotals(
  items: IngredientItem[],
  rawTotals: MacroTotals,
  portionMultiplier: number,
  fallbackToRaw = false,
): MacroTotals {
  if (items.length === 0) {
    return fallbackToRaw ? multiplyTotals(rawTotals, portionMultiplier) : { ...ZERO_TOTALS };
  }
  const sum = items.reduce<MacroTotals>(
    (acc, item) => ({
      calories: acc.calories + item.calories,
      protein: acc.protein + item.protein,
      carbs: acc.carbs + item.carbs,
      fat: acc.fat + item.fat,
      fiber: acc.fiber + item.fiber,
      sodium: acc.sodium + item.sodium,
      potassium: acc.potassium + item.potassium,
    }),
    { ...ZERO_TOTALS },
  );
  return multiplyTotals(sum, portionMultiplier);
}

export function computeDailyTotals(meals: LoggedMeal[]): MacroTotals {
  return meals.reduce<MacroTotals>(
    (acc, meal) => ({
      calories: acc.calories + meal.totals.calories,
      protein: acc.protein + meal.totals.protein,
      carbs: acc.carbs + meal.totals.carbs,
      fat: acc.fat + meal.totals.fat,
      fiber: acc.fiber + meal.totals.fiber,
      sodium: acc.sodium + meal.totals.sodium,
      potassium: acc.potassium + meal.totals.potassium,
    }),
    { ...ZERO_TOTALS },
  );
}

export function getSodiumStatus(sodiumMg: number, capMg: number): "ok" | "warning" | "exceeded" {
  if (capMg <= 0 || !Number.isFinite(capMg)) return "ok";
  if (sodiumMg > capMg) return "exceeded";
  if (sodiumMg >= capMg * 0.8) return "warning";
  return "ok";
}

export function computeNaKRatio(
  sodiumMg: number,
  potassiumMg: number,
): { ratio: number | null; tone: "neutral" | "good" | "warning" | "danger"; label: string } {
  if (potassiumMg <= 0 || !Number.isFinite(potassiumMg)) {
    return { ratio: null, tone: "neutral", label: "—" };
  }
  const ratio = sodiumMg / potassiumMg;
  const tone = ratio < 0.6 ? "good" : ratio <= 1.0 ? "warning" : "danger";
  return { ratio, tone, label: ratio.toFixed(2) };
}

export function computeMacroCalorieSplit(totals: MacroTotals): {
  proteinKcal: number;
  carbsKcal: number;
  fatKcal: number;
  totalKcal: number;
} {
  const proteinKcal = Math.max(0, totals.protein * 4);
  const carbsKcal = Math.max(0, totals.carbs * 4);
  const fatKcal = Math.max(0, totals.fat * 9);
  return {
    proteinKcal,
    carbsKcal,
    fatKcal,
    totalKcal: proteinKcal + carbsKcal + fatKcal,
  };
}

export function formatWhole(value: number): string {
  return String(Math.round(Number.isFinite(value) ? value : 0));
}

export function formatGram(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = Math.round(safe * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function cmToFtIn(cm: number): { feet: number; inches: number } {
  const safe = Number.isFinite(cm) ? cm : DEFAULT_USER_PROFILE.heightCm;
  const totalIn = Math.max(0, Math.round(safe / 2.54));
  return { feet: Math.floor(totalIn / 12), inches: totalIn % 12 };
}

export function ftInToCm(feet: number, inches: number): number {
  const f = Number.isFinite(feet) ? feet : 0;
  const i = Number.isFinite(inches) ? inches : 0;
  return Math.round((f * 12 + i) * 2.54);
}

export function kgToLb(kg: number): number {
  const safe = Number.isFinite(kg) ? kg : DEFAULT_USER_PROFILE.weightKg;
  return Math.round(safe * 2.20462);
}

export function lbToKg(lb: number): number {
  const safe = Number.isFinite(lb) ? lb : kgToLb(DEFAULT_USER_PROFILE.weightKg);
  return Math.round((safe / 2.20462) * 10) / 10;
}

const VALID_SEX: readonly BiologicalSex[] = ["male", "female"];
const VALID_UNITS: readonly UnitSystem[] = ["metric", "imperial"];
const VALID_ACTIVITY: readonly ActivityLevel[] = ["sedentary", "light", "moderate", "active"];
const VALID_GOALS: readonly DietGoal[] = ["debloat_cut", "lean_cut", "maintain"];

function clampProfileNum(value: unknown, fallback: number, min: number, max: number, precision = 0): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.min(max, Math.max(min, num));
  if (precision <= 0) return Math.round(clamped);
  const factor = 10 ** precision;
  return Math.round(clamped * factor) / factor;
}

export function clampUserProfile(input: Partial<UserProfile> | null | undefined): UserProfile {
  if (!input || typeof input !== "object") return { ...DEFAULT_USER_PROFILE };
  const sex = VALID_SEX.includes(input.sex as BiologicalSex)
    ? (input.sex as BiologicalSex)
    : DEFAULT_USER_PROFILE.sex;
  const unitSystem = VALID_UNITS.includes(input.unitSystem as UnitSystem)
    ? (input.unitSystem as UnitSystem)
    : DEFAULT_USER_PROFILE.unitSystem;
  const activity = VALID_ACTIVITY.includes(input.activity as ActivityLevel)
    ? (input.activity as ActivityLevel)
    : DEFAULT_USER_PROFILE.activity;
  const goal = VALID_GOALS.includes(input.goal as DietGoal)
    ? (input.goal as DietGoal)
    : DEFAULT_USER_PROFILE.goal;

  return {
    sex,
    unitSystem,
    activity,
    goal,
    age: clampProfileNum(input.age, DEFAULT_USER_PROFILE.age, PROFILE_BOUNDS.age.min, PROFILE_BOUNDS.age.max),
    heightCm: clampProfileNum(
      input.heightCm,
      DEFAULT_USER_PROFILE.heightCm,
      PROFILE_BOUNDS.heightCm.min,
      PROFILE_BOUNDS.heightCm.max,
    ),
    weightKg: clampProfileNum(
      input.weightKg,
      DEFAULT_USER_PROFILE.weightKg,
      PROFILE_BOUNDS.weightKg.min,
      PROFILE_BOUNDS.weightKg.max,
      1,
    ),
  };
}

export interface DietRecommendation {
  bmr: number;
  tdee: number;
  bmi: number;
  deficitKcal: number;
  targets: DailyTargets;
  goalLabel: string;
  rationale: string;
}

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

const GOAL_ADJUSTMENTS: Record<DietGoal, number> = {
  debloat_cut: -500,
  lean_cut: -300,
  maintain: 0,
};

const GOAL_LABELS: Record<DietGoal, string> = {
  debloat_cut: "De-Bloat Cut",
  lean_cut: "Lean Cut",
  maintain: "Maintain",
};

export function calculateRecommendedTargets(profile: UserProfile): DietRecommendation {
  const p = clampUserProfile(profile);
  const bmr = Math.round(
    10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === "male" ? 5 : -161),
  );
  const tdee = Math.round(bmr * ACTIVITY_MULTIPLIERS[p.activity]);
  const floor = p.sex === "male" ? 1500 : 1200;
  const rawCalories = Math.max(floor, tdee + GOAL_ADJUSTMENTS[p.goal]);
  const calories = Math.min(
    TARGET_BOUNDS.calories.max,
    Math.max(TARGET_BOUNDS.calories.min, Math.round(rawCalories / 50) * 50),
  );
  const deficitKcal = p.goal === "maintain" ? 0 : Math.max(0, tdee - calories);

  const heightM = p.heightCm / 100;
  const bmi = Math.round((p.weightKg / (heightM * heightM)) * 10) / 10;
  const refKg = 25 * heightM * heightM;
  const effectiveKg = p.weightKg > refKg ? refKg + (p.weightKg - refKg) * 0.35 : p.weightKg;
  const proteinFactor = p.goal === "maintain" ? 1.7 : 2.0;
  const protein = Math.min(
    TARGET_BOUNDS.protein.max,
    Math.max(TARGET_BOUNDS.protein.min, Math.min(240, Math.max(60, Math.round((effectiveKg * proteinFactor) / 5) * 5))),
  );

  const sodium =
    p.goal === "debloat_cut"
      ? p.activity === "active"
        ? 1800
        : 1600
      : p.goal === "lean_cut"
        ? p.activity === "active"
          ? 2000
          : 1800
        : p.activity === "active"
          ? 2200
          : 2000;

  const rawPotassium =
    (p.sex === "male" ? 3800 : 3400) +
    (p.activity === "active" ? 400 : p.activity === "moderate" ? 200 : 0);
  const potassium = Math.min(
    TARGET_BOUNDS.potassium.max,
    Math.max(TARGET_BOUNDS.potassium.min, Math.round(rawPotassium / 100) * 100),
  );

  const baseMl = Math.round((p.weightKg * 35) / 100) * 100;
  const activityBonus =
    p.activity === "active" ? 600 : p.activity === "moderate" ? 300 : p.activity === "light" ? 150 : 0;
  const debloatBonus = p.goal === "debloat_cut" ? 200 : 0;
  const waterMl = Math.min(
    5000,
    Math.max(1500, Math.round((baseMl + activityBonus + debloatBonus) / 100) * 100),
  );

  const goalLabel = GOAL_LABELS[p.goal];
  const rationale =
    deficitKcal > 0
      ? `TDEE ${tdee.toLocaleString("en-US")} · −${deficitKcal} kcal/day`
      : `Maintenance · TDEE ${tdee.toLocaleString("en-US")} kcal`;

  return {
    bmr,
    tdee,
    bmi,
    deficitKcal,
    targets: { calories, protein, sodium, potassium, waterMl },
    goalLabel,
    rationale,
  };
}

export function computeWaterTotal(entries: WaterEntry[]): number {
  return entries.reduce(
    (sum, entry) =>
      sum + (Number.isFinite(entry.amountMl) && entry.amountMl > 0 ? entry.amountMl : 0),
    0,
  );
}

const VALID_INTERVALS: readonly WaterReminderInterval[] = [1, 2, 3];

export function clampWaterReminders(
  input: Partial<WaterReminderSettings> | null | undefined,
): WaterReminderSettings {
  if (!input || typeof input !== "object") return { ...DEFAULT_WATER_REMINDERS };
  const intervalHours = VALID_INTERVALS.includes(input.intervalHours as WaterReminderInterval)
    ? (input.intervalHours as WaterReminderInterval)
    : DEFAULT_WATER_REMINDERS.intervalHours;
  const startRaw = Number(input.startHour);
  const startHour = Number.isFinite(startRaw)
    ? Math.min(22, Math.max(0, Math.round(startRaw)))
    : DEFAULT_WATER_REMINDERS.startHour;
  const endRaw = Number(input.endHour);
  const endHour = Number.isFinite(endRaw)
    ? Math.max(startHour + 1, Math.min(23, Math.round(endRaw)))
    : Math.max(startHour + 1, DEFAULT_WATER_REMINDERS.endHour);

  const streakHourRaw = Number(input.streakReminderHour);
  const streakReminderHour = Number.isFinite(streakHourRaw)
    ? Math.min(23, Math.max(12, Math.round(streakHourRaw)))
    : DEFAULT_WATER_REMINDERS.streakReminderHour;

  return {
    enabled: Boolean(input.enabled),
    intervalHours,
    startHour,
    endHour,
    sodiumAlertEnabled:
      typeof input.sodiumAlertEnabled === "boolean"
        ? input.sodiumAlertEnabled
        : DEFAULT_WATER_REMINDERS.sodiumAlertEnabled,
    streakReminderEnabled:
      typeof input.streakReminderEnabled === "boolean"
        ? input.streakReminderEnabled
        : DEFAULT_WATER_REMINDERS.streakReminderEnabled,
    streakReminderHour,
  };
}

export function computeStreakFromActivity(
  activeNewestFirst: boolean[],
  previousBest = 0,
): StreakStats {
  const safePrevBest = Number.isFinite(previousBest) && previousBest > 0 ? Math.round(previousBest) : 0;
  const loggedToday = Boolean(activeNewestFirst[0]);
  let currentStreak = 0;
  const startIdx = loggedToday ? 0 : 1;
  for (let i = startIdx; i < activeNewestFirst.length; i++) {
    if (!activeNewestFirst[i]) break;
    currentStreak++;
  }
  return {
    currentStreak,
    bestStreak: Math.max(safePrevBest, currentStreak),
    loggedToday,
    streakAtRisk: !loggedToday && currentStreak > 0,
  };
}
