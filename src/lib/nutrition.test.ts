import { describe, expect, it } from "vitest";
import {
  clampGrams,
  computeDailyTotals,
  computeMacroCalorieSplit,
  computeMealTotals,
  computeNaKRatio,
  formatGram,
  formatWhole,
  getSodiumStatus,
  scaleIngredient,
} from "./nutrition";
import type { IngredientItem, LoggedMeal, MacroTotals } from "../types/nutrition";

const baseChicken: IngredientItem = {
  id: "ing-1",
  name: "Grilled Chicken Breast",
  grams: 100,
  calories: 165,
  protein: 31,
  carbs: 0,
  fat: 3.6,
  fiber: 0,
  sodium: 74,
  potassium: 256,
  baseGrams: 100,
  baseCalories: 165,
  baseProtein: 31,
  baseCarbs: 0,
  baseFat: 3.6,
  baseFiber: 0,
  baseSodium: 74,
  basePotassium: 256,
};

const rawFallbackTotals: MacroTotals = {
  calories: 500,
  protein: 35,
  carbs: 40,
  fat: 20,
  fiber: 6,
  sodium: 900,
  potassium: 650,
};

describe("nutrition math engine", () => {
  it("clamps gram weights between 1 and 2500", () => {
    expect(clampGrams(0)).toBe(1);
    expect(clampGrams(-20)).toBe(1);
    expect(clampGrams(250)).toBe(250);
    expect(clampGrams(9999)).toBe(2500);
    expect(clampGrams(Number.NaN)).toBe(1);
  });

  it("scales from immutable base values with zero drift across repeated edits", () => {
    const step1 = scaleIngredient(baseChicken, 150);
    const step2 = scaleIngredient(step1, 75);
    const step3 = scaleIngredient(step2, 100);

    expect(step1.calories).toBeCloseTo(247.5, 5);
    expect(step1.protein).toBeCloseTo(46.5, 5);
    expect(step2.calories).toBeCloseTo(123.75, 5);
    expect(step3.grams).toBe(100);
    expect(step3.calories).toBe(baseChicken.baseCalories);
    expect(step3.protein).toBe(baseChicken.baseProtein);
    expect(step3.fat).toBe(baseChicken.baseFat);
    expect(step3.sodium).toBe(baseChicken.baseSodium);
    expect(step3.potassium).toBe(baseChicken.basePotassium);
  });

  it("keeps original base macros when baseGrams is 0 instead of producing NaN or Infinity", () => {
    const zeroBase: IngredientItem = {
      ...baseChicken,
      grams: 0,
      baseGrams: 0,
    };
    const edited = scaleIngredient(zeroBase, 120);
    expect(edited.grams).toBe(120);
    expect(edited.calories).toBe(165);
    expect(Number.isFinite(edited.protein)).toBe(true);
    expect(edited.sodium).toBe(74);
  });

  it("clamps out-of-range gram edits in scaleIngredient", () => {
    expect(scaleIngredient(baseChicken, -10).grams).toBe(1);
    expect(scaleIngredient(baseChicken, 5000).grams).toBe(2500);
  });

  it("sums remaining items times portion multiplier and returns zeros when user deletes all items", () => {
    const rice: IngredientItem = {
      id: "ing-2",
      name: "Steamed Rice",
      grams: 150,
      calories: 195,
      protein: 4,
      carbs: 42,
      fat: 0.4,
      fiber: 0.6,
      sodium: 2,
      potassium: 53,
      baseGrams: 150,
      baseCalories: 195,
      baseProtein: 4,
      baseCarbs: 42,
      baseFat: 0.4,
      baseFiber: 0.6,
      baseSodium: 2,
      basePotassium: 53,
    };

    const totals = computeMealTotals([baseChicken, rice], rawFallbackTotals, 1.5, false);
    expect(totals.calories).toBeCloseTo(540, 5);
    expect(totals.protein).toBeCloseTo(52.5, 5);
    expect(totals.sodium).toBeCloseTo(114, 5);

    const emptied = computeMealTotals([], rawFallbackTotals, 1.5, false);
    expect(emptied).toEqual({
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
      sodium: 0,
      potassium: 0,
    });
  });

  it("uses rawTotals times portionMultiplier only when items empty and fallbackToRaw is true", () => {
    const totals = computeMealTotals([], rawFallbackTotals, 0.5, true);
    expect(totals.calories).toBe(250);
    expect(totals.sodium).toBe(450);
    expect(totals.potassium).toBe(325);
  });

  it("sums unrounded daily totals across logged meals", () => {
    const meals: LoggedMeal[] = [
      {
        id: "m1",
        mealName: "A",
        loggedAt: "2026-12-28T08:00:00.000Z",
        portion: 1,
        adjusted: false,
        totals: { calories: 300.4, protein: 20.4, carbs: 30, fat: 10, fiber: 4, sodium: 400.4, potassium: 800 },
        bloatRisk: { level: "Low", reason: "" },
        bellyFatScore: { score: 8, reason: "" },
        contextTags: [],
        note: "",
        thumbnailDataUrl: "",
      },
      {
        id: "m2",
        mealName: "B",
        loggedAt: "2026-12-28T12:00:00.000Z",
        portion: 1,
        adjusted: false,
        totals: { calories: 400.4, protein: 30.4, carbs: 40, fat: 12, fiber: 5, sodium: 500.4, potassium: 900 },
        bloatRisk: { level: "Moderate", reason: "" },
        bellyFatScore: { score: 7, reason: "" },
        contextTags: [],
        note: "",
        thumbnailDataUrl: "",
      },
    ];
    const sum = computeDailyTotals(meals);
    expect(sum.calories).toBeCloseTo(700.8, 5);
    expect(sum.protein).toBeCloseTo(50.8, 5);
    expect(sum.sodium).toBeCloseTo(900.8, 5);
  });

  it("classifies sodium cap thresholds at 80% and >100%", () => {
    expect(getSodiumStatus(1439, 1800)).toBe("ok");
    expect(getSodiumStatus(1440, 1800)).toBe("warning");
    expect(getSodiumStatus(1800, 1800)).toBe("warning");
    expect(getSodiumStatus(1801, 1800)).toBe("exceeded");
    expect(getSodiumStatus(100, 0)).toBe("ok");
  });

  it("computes Na:K ratio tones and handles zero potassium", () => {
    expect(computeNaKRatio(500, 0)).toEqual({ ratio: null, tone: "neutral", label: "—" });
    expect(computeNaKRatio(500, 1000).tone).toBe("good");
    expect(computeNaKRatio(600, 1000).tone).toBe("warning");
    expect(computeNaKRatio(1000, 1000).tone).toBe("warning");
    expect(computeNaKRatio(1010, 1000).tone).toBe("danger");
  });

  it("computes macro calorie split using 4/4/9 factors", () => {
    expect(computeMacroCalorieSplit({ calories: 0, protein: 30, carbs: 40, fat: 10, fiber: 0, sodium: 0, potassium: 0 })).toEqual({
      proteinKcal: 120,
      carbsKcal: 160,
      fatKcal: 90,
      totalKcal: 370,
    });
  });

  it("formats whole and gram values cleanly", () => {
    expect(formatWhole(165.6)).toBe("166");
    expect(formatGram(12.0)).toBe("12");
    expect(formatGram(12.34)).toBe("12.3");
  });
});
