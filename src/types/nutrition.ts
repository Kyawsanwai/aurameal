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
}

export interface AppSettings {
  apiKey: string;
  model: string;
  onboardingCompleted: boolean;
  tourCompleted: boolean;
  soundEnabled: boolean;
}

export const DEFAULT_TARGETS: DailyTargets = {
  calories: 1600,
  protein: 110,
  sodium: 1800,
  potassium: 3500,
};

export const TARGET_BOUNDS: Record<keyof DailyTargets, { min: number; max: number }> = {
  calories: { min: 500, max: 8000 },
  protein: { min: 20, max: 400 },
  sodium: { min: 500, max: 6000 },
  potassium: { min: 500, max: 10000 },
};

export const DEFAULT_MODEL = "gemini-3-flash-preview";
export const PRESET_MODELS = ["gemini-3-flash-preview", "gemini-2.5-flash"] as const;

export const DEFAULT_SETTINGS: AppSettings = {
  apiKey: "",
  model: DEFAULT_MODEL,
  onboardingCompleted: false,
  tourCompleted: false,
  soundEnabled: true,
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
