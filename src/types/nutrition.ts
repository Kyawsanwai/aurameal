export const CONTEXT_TAGS = [
  "Homemade",
  "Restaurant",
  "With Broth/Sauce",
  "Fried",
  "Low Salt",
] as const;

export type ContextTag = (typeof CONTEXT_TAGS)[number];

export type ConfidenceLevel = "High" | "Medium" | "Low";
export type BloatRiskLevel = "Low" | "Moderate" | "High";

export interface MacroTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodium: number;
  potassium: number;
}

export interface IngredientItem extends MacroTotals {
  id: string;
  name: string;
  grams: number;
  baseGrams: number;
  baseCalories: number;
  baseProtein: number;
  baseCarbs: number;
  baseFat: number;
  baseFiber: number;
  baseSodium: number;
  basePotassium: number;
}

export interface MealAnalysis {
  mealName: string;
  confidence: ConfidenceLevel;
  items: IngredientItem[];
  rawTotals: MacroTotals;
  bloatRisk: {
    level: BloatRiskLevel;
    reason: string;
  };
  bellyFatScore: {
    score: number;
    reason: string;
  };
  smartTweaks: string[];
}

export interface LoggedMeal {
  id: string;
  mealName: string;
  loggedAt: string;
  portion: number;
  adjusted: boolean;
  totals: MacroTotals;
  bloatRisk: {
    level: BloatRiskLevel;
    reason: string;
  };
  bellyFatScore: {
    score: number;
    reason: string;
  };
  contextTags: ContextTag[];
  note: string;
  thumbnailDataUrl: string;
}

export interface DailyTargets {
  calories: number;
  protein: number;
  sodium: number;
  potassium: number;
  waterMl: number;
}

export interface WaterEntry {
  id: string;
  amountMl: number;
  loggedAt: string;
}

export type WaterReminderInterval = 1 | 2 | 3;

export interface StreakStats {
  currentStreak: number;
  bestStreak: number;
  loggedToday: boolean;
  streakAtRisk: boolean;
}

export interface WaterReminderSettings {
  enabled: boolean;
  intervalHours: WaterReminderInterval;
  startHour: number;
  endHour: number;
  sodiumAlertEnabled: boolean;
  streakReminderEnabled: boolean;
  streakReminderHour: number;
}

export const DEFAULT_WATER_REMINDERS: WaterReminderSettings = {
  enabled: false,
  intervalHours: 2,
  startHour: 9,
  endHour: 21,
  sodiumAlertEnabled: true,
  streakReminderEnabled: true,
  streakReminderHour: 20,
};

export type BiologicalSex = "male" | "female";
export type UnitSystem = "metric" | "imperial";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active";
export type DietGoal = "debloat_cut" | "lean_cut" | "maintain";

export interface UserProfile {
  sex: BiologicalSex;
  age: number;
  heightCm: number;
  weightKg: number;
  unitSystem: UnitSystem;
  activity: ActivityLevel;
  goal: DietGoal;
}

export const PROFILE_BOUNDS = {
  age: { min: 14, max: 95 },
  heightCm: { min: 120, max: 230 },
  weightKg: { min: 35, max: 250 },
} as const;

export const DEFAULT_USER_PROFILE: UserProfile = {
  sex: "male",
  age: 26,
  heightCm: 175,
  weightKg: 75,
  unitSystem: "metric",
  activity: "moderate",
  goal: "debloat_cut",
};

export interface AppSettings {
  apiKey: string;
  model: string;
  backupGeminiKeys?: string[];
  groqApiKey?: string;
  openRouterApiKey?: string;
  onboardingCompleted: boolean;
  tourCompleted: boolean;
  soundEnabled: boolean;
  userProfile: UserProfile;
  waterReminders: WaterReminderSettings;
  bestStreak?: number;
  apiKeyCleared?: boolean;
  groqKeyCleared?: boolean;
  openRouterKeyCleared?: boolean;
}

export const DEFAULT_TARGETS: DailyTargets = {
  calories: 1600,
  protein: 110,
  sodium: 1800,
  potassium: 3500,
  waterMl: 2500,
};

export const TARGET_BOUNDS: Record<keyof DailyTargets, { min: number; max: number }> = {
  calories: { min: 500, max: 8000 },
  protein: { min: 20, max: 400 },
  sodium: { min: 500, max: 6000 },
  potassium: { min: 500, max: 10000 },
  waterMl: { min: 1000, max: 6000 },
};

export const DEFAULT_MODEL = "gemini-3-flash-preview";
export const PRESET_MODELS = ["gemini-3-flash-preview", "gemini-3.1-flash-lite-preview"] as const;
export const DEFAULT_GROQ_MODEL = "qwen/qwen3.8-27b";
export const DEFAULT_OPENROUTER_MODEL = "openrouter/free";

export const DEFAULT_SETTINGS: AppSettings = {
  apiKey: "",
  model: DEFAULT_MODEL,
  backupGeminiKeys: [],
  groqApiKey: "",
  openRouterApiKey: "",
  onboardingCompleted: false,
  tourCompleted: false,
  soundEnabled: true,
  userProfile: { ...DEFAULT_USER_PROFILE },
  waterReminders: { ...DEFAULT_WATER_REMINDERS },
  bestStreak: 0,
  apiKeyCleared: false,
  groqKeyCleared: false,
  openRouterKeyCleared: false,
};

export const ZERO_TOTALS: MacroTotals = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
  sodium: 0,
  potassium: 0,
};
