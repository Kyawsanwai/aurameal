import type { IngredientItem, LoggedMeal, MacroTotals } from "../types/nutrition";
import { ZERO_TOTALS } from "../types/nutrition";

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
