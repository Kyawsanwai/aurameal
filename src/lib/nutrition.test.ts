import { describe, expect, it } from "vitest";
import {
  clampGrams,
  clampUserProfile,
  clampWaterReminders,
  cmToFtIn,
  computeDailyTotals,
  computeMacroCalorieSplit,
  computeMealTotals,
  computeNaKRatio,
  computeStreakFromActivity,
  computeWaterTotal,
  calculateRecommendedTargets,
  formatGram,
  formatWhole,
  ftInToCm,
  getSodiumStatus,
  kgToLb,
  lbToKg,
  scaleIngredient,
} from "./nutrition";
import {
  DEFAULT_USER_PROFILE,
  DEFAULT_WATER_REMINDERS,
  type IngredientItem,
  type LoggedMeal,
  type MacroTotals,
} from "../types/nutrition";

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

  it("converts metric and imperial height and weight values accurately", () => {
    expect(cmToFtIn(175)).toEqual({ feet: 5, inches: 9 });
    expect(cmToFtIn(183)).toEqual({ feet: 6, inches: 0 });
    expect(ftInToCm(5, 9)).toBe(175);
    expect(ftInToCm(6, 0)).toBe(183);
    expect(kgToLb(75)).toBe(165);
    expect(lbToKg(165)).toBeCloseTo(74.8, 1);
  });

  it("clamps user profile enums and numeric bounds with safe defaults", () => {
    expect(clampUserProfile(null)).toEqual(DEFAULT_USER_PROFILE);
    expect(
      clampUserProfile({
        sex: "invalid" as "male",
        unitSystem: "invalid" as "metric",
        activity: "extreme" as "active",
        goal: "bulk" as "maintain",
        age: 5,
        heightCm: 300,
        weightKg: 10.44,
      }),
    ).toEqual({
      sex: DEFAULT_USER_PROFILE.sex,
      unitSystem: DEFAULT_USER_PROFILE.unitSystem,
      activity: DEFAULT_USER_PROFILE.activity,
      goal: DEFAULT_USER_PROFILE.goal,
      age: 14,
      heightCm: 230,
      weightKg: 35,
    });
    expect(clampUserProfile({ weightKg: 72.36 }).weightKg).toBe(72.4);
  });

  it("calculates Mifflin-St Jeor targets across sex, activity, safe floors, BMI protein cap, and goals", () => {
    const maleModerate = calculateRecommendedTargets({
      sex: "male",
      age: 26,
      heightCm: 175,
      weightKg: 75,
      unitSystem: "metric",
      activity: "moderate",
      goal: "debloat_cut",
    });
    // BMR = 750 + 1093.75 - 130 + 5 = 1719; TDEE = round(1719 * 1.55) = 2664; cut -500 = 2164 -> 2150
    expect(maleModerate.bmr).toBe(1719);
    expect(maleModerate.tdee).toBe(2664);
    expect(maleModerate.bmi).toBeCloseTo(24.5, 1);
    expect(maleModerate.targets.calories).toBe(2150);
    expect(maleModerate.deficitKcal).toBe(514);
    expect(maleModerate.targets.protein).toBe(150);
    expect(maleModerate.targets.sodium).toBe(1600);
    expect(maleModerate.targets.potassium).toBe(4000);
    expect(maleModerate.targets.waterMl).toBe(3100);
    expect(maleModerate.goalLabel).toBe("De-Bloat Cut");

    const femaleSmallFloor = calculateRecommendedTargets({
      sex: "female",
      age: 35,
      heightCm: 155,
      weightKg: 48,
      unitSystem: "metric",
      activity: "sedentary",
      goal: "debloat_cut",
    });
    expect(femaleSmallFloor.targets.calories).toBe(1200);
    expect(femaleSmallFloor.targets.sodium).toBe(1600);
    expect(femaleSmallFloor.targets.potassium).toBe(3400);
    expect(femaleSmallFloor.targets.waterMl).toBe(1900);

    const maleSmallFloor = calculateRecommendedTargets({
      sex: "male",
      age: 50,
      heightCm: 160,
      weightKg: 52,
      unitSystem: "metric",
      activity: "sedentary",
      goal: "debloat_cut",
    });
    expect(maleSmallFloor.targets.calories).toBe(1500);

    const activeMaintain = calculateRecommendedTargets({
      sex: "male",
      age: 26,
      heightCm: 180,
      weightKg: 75,
      unitSystem: "metric",
      activity: "active",
      goal: "maintain",
    });
    expect(activeMaintain.deficitKcal).toBe(0);
    expect(activeMaintain.targets.sodium).toBe(2200);
    expect(activeMaintain.targets.potassium).toBe(4200);
    expect(activeMaintain.rationale).toContain("Maintenance");

    // High BMI uses adjusted body weight for protein so recommendations stay realistic
    const highBmi = calculateRecommendedTargets({
      sex: "male",
      age: 30,
      heightCm: 170,
      weightKg: 130,
      unitSystem: "metric",
      activity: "light",
      goal: "lean_cut",
    });
    // refKg = 25 * 2.89 = 72.25; eff = 72.25 + (130 - 72.25)*0.35 = 92.46; *2.0 = 184.9 -> 185g (not 240g)
    expect(highBmi.targets.protein).toBe(185);
    expect(highBmi.targets.sodium).toBe(1800);
  });

  it("computes water totals safely and clamps water reminder settings", () => {
    expect(
      computeWaterTotal([
        { id: "w1", amountMl: 250, loggedAt: "2026-12-28T09:00:00Z" },
        { id: "w2", amountMl: 500, loggedAt: "2026-12-28T11:00:00Z" },
        { id: "w3", amountMl: -100, loggedAt: "2026-12-28T12:00:00Z" },
        { id: "w4", amountMl: Number.NaN, loggedAt: "2026-12-28T13:00:00Z" },
      ]),
    ).toBe(750);

    expect(clampWaterReminders(null)).toEqual(DEFAULT_WATER_REMINDERS);
    expect(
      clampWaterReminders({
        enabled: true,
        intervalHours: 5 as 2,
        startHour: 20,
        endHour: 10,
        sodiumAlertEnabled: false,
        streakReminderEnabled: false,
        streakReminderHour: 28,
      }),
    ).toEqual({
      enabled: true,
      intervalHours: 2,
      startHour: 20,
      endHour: 21,
      sodiumAlertEnabled: false,
      streakReminderEnabled: false,
      streakReminderHour: 23,
    });

    expect(
      clampWaterReminders({
        enabled: false,
        intervalHours: 2,
        startHour: 9,
        endHour: 21,
        sodiumAlertEnabled: true,
        streakReminderHour: 5,
      }),
    ).toEqual({
      enabled: false,
      intervalHours: 2,
      startHour: 9,
      endHour: 21,
      sodiumAlertEnabled: true,
      streakReminderEnabled: true,
      streakReminderHour: 12,
    });
  });

  it("computes current streak, best streak, loggedToday, and streakAtRisk", () => {
    expect(computeStreakFromActivity([], 3)).toEqual({
      currentStreak: 0,
      bestStreak: 3,
      loggedToday: false,
      streakAtRisk: false,
    });
    expect(computeStreakFromActivity([true, true, true, false], 2)).toEqual({
      currentStreak: 3,
      bestStreak: 3,
      loggedToday: true,
      streakAtRisk: false,
    });
    expect(computeStreakFromActivity([false, true, true, false], 1)).toEqual({
      currentStreak: 2,
      bestStreak: 2,
      loggedToday: false,
      streakAtRisk: true,
    });
    expect(computeStreakFromActivity([false, false, true], 5)).toEqual({
      currentStreak: 0,
      bestStreak: 5,
      loggedToday: false,
      streakAtRisk: false,
    });
    expect(computeStreakFromActivity([true, false, true], 0)).toEqual({
      currentStreak: 1,
      bestStreak: 1,
      loggedToday: true,
      streakAtRisk: false,
    });
  });
});
