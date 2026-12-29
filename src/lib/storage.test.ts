import { describe, expect, it } from "vitest";
import {
  addMealLog,
  addWaterEntry,
  clampTargets,
  deleteMealLog,
  getBundledApiKey,
  getBundledGroqApiKey,
  getBundledOpenRouterApiKey,
  getLocalDateKey,
  getLogsKey,
  getRecentDateKeys,
  getWaterKey,
  hasAnyVisionKey,
  loadLogs,
  loadRecentDays,
  loadSettings,
  loadStreakStats,
  loadTargets,
  loadWaterEntries,
  parseBackupKeys,
  restoreMealLog,
  saveSettings,
  saveTargets,
  SETTINGS_KEY,
  TARGETS_KEY,
  undoLastWaterEntry,
  type StorageAdapter,
} from "./storage";
import {
  DEFAULT_SETTINGS,
  DEFAULT_TARGETS,
  DEFAULT_USER_PROFILE,
  DEFAULT_WATER_REMINDERS,
  type LoggedMeal,
} from "../types/nutrition";

function createMemoryAdapter(initial: Record<string, string> = {}): StorageAdapter {
  const store = new Map(Object.entries(initial));
  return {
    async get(key) {
      return store.has(key) ? store.get(key)! : null;
    },
    async set(key, value) {
      store.set(key, value);
    },
    async remove(key) {
      store.delete(key);
    },
  };
}

function makeMeal(id: string, name: string): LoggedMeal {
  return {
    id,
    mealName: name,
    loggedAt: "2026-12-28T12:00:00.000Z",
    portion: 1,
    adjusted: false,
    totals: {
      calories: 400,
      protein: 35,
      carbs: 30,
      fat: 14,
      fiber: 6,
      sodium: 500,
      potassium: 700,
    },
    bloatRisk: { level: "Low", reason: "Balanced" },
    bellyFatScore: { score: 8, reason: "High protein" },
    contextTags: ["Homemade"],
    note: "",
    thumbnailDataUrl: "data:image/jpeg;base64,thumb",
  };
}

describe("storage persistence layer", () => {
  it("formats local date key using local calendar values, not UTC", () => {
    expect(getLocalDateKey(new Date(2026, 11, 28, 23, 55, 0))).toBe("2026-12-28");
    expect(getLocalDateKey(new Date(2026, 0, 1, 0, 10, 0))).toBe("2026-01-01");
    expect(getLogsKey("2026-12-28")).toBe("sculptscan_logs_2026-12-28");
  });

  it("loads default settings and recovers cleanly from corrupt JSON", async () => {
    expect(await loadSettings(createMemoryAdapter())).toEqual(DEFAULT_SETTINGS);
    expect(await loadSettings(createMemoryAdapter({ [SETTINGS_KEY]: "{broken" }))).toEqual(
      DEFAULT_SETTINGS,
    );
    expect(await loadSettings(createMemoryAdapter({ [SETTINGS_KEY]: "[]" }))).toEqual(
      DEFAULT_SETTINGS,
    );
  });

  it("persists settings including onboardingCompleted, tourCompleted, soundEnabled, userProfile, and waterReminders", async () => {
    const adapter = createMemoryAdapter();
    const customProfile = {
      sex: "female" as const,
      age: 29,
      heightCm: 165,
      weightKg: 60.5,
      unitSystem: "imperial" as const,
      activity: "light" as const,
      goal: "lean_cut" as const,
    };
    const customReminders = {
      enabled: true,
      intervalHours: 3 as const,
      startHour: 8,
      endHour: 20,
      sodiumAlertEnabled: false,
      streakReminderEnabled: false,
      streakReminderHour: 19,
    };
    await saveSettings(
      {
        apiKey: "test-key",
        model: "gemini-3.1-flash-lite-preview",
        backupGeminiKeys: ["bk-1", "bk-2"],
        groqApiKey: "gsk-test",
        openRouterApiKey: "sk-or-test",
        onboardingCompleted: true,
        tourCompleted: true,
        soundEnabled: false,
        userProfile: customProfile,
        waterReminders: customReminders,
        bestStreak: 4,
        apiKeyCleared: false,
      },
      adapter,
    );
    expect(await loadSettings(adapter)).toEqual({
      apiKey: "test-key",
      model: "gemini-3.1-flash-lite-preview",
      backupGeminiKeys: ["bk-1", "bk-2"],
      groqApiKey: "gsk-test",
      openRouterApiKey: "sk-or-test",
      onboardingCompleted: true,
      tourCompleted: true,
      soundEnabled: false,
      userProfile: customProfile,
      waterReminders: customReminders,
      bestStreak: 4,
      apiKeyCleared: false,
      groqKeyCleared: false,
      openRouterKeyCleared: false,
    });
    expect(parseBackupKeys(" k1 , k2 \n k1 ; k3 ")).toEqual(["k1", "k2", "k3"]);
    expect(hasAnyVisionKey({ ...DEFAULT_SETTINGS, groqApiKey: "gsk_1" })).toBe(true);
    expect(hasAnyVisionKey(DEFAULT_SETTINGS)).toBe(false);
    expect(getBundledGroqApiKey()).toBe("");
    expect(getBundledOpenRouterApiKey()).toBe("");

    // Legacy settings without soundEnabled, userProfile, or waterReminders default cleanly
    const legacy = createMemoryAdapter({
      [SETTINGS_KEY]: JSON.stringify({
        apiKey: "k",
        model: "gemini-3-flash-preview",
        onboardingCompleted: true,
        tourCompleted: true,
      }),
    });
    const loadedLegacy = await loadSettings(legacy);
    expect(loadedLegacy.soundEnabled).toBe(true);
    expect(loadedLegacy.userProfile).toEqual(DEFAULT_USER_PROFILE);
    expect(loadedLegacy.waterReminders).toEqual(DEFAULT_WATER_REMINDERS);
    expect(loadedLegacy.bestStreak).toBe(0);
    expect(loadedLegacy.apiKeyCleared).toBe(false);
    expect(getBundledApiKey()).toBe("");
  });

  it("loads streak stats across consecutive days using meals or >=250ml water", async () => {
    const adapter = createMemoryAdapter();
    const ref = new Date(2026, 11, 28, 12, 0, 0);
    await addMealLog("2026-12-26", makeMeal("m-26", "Oats"), adapter);
    await addWaterEntry("2026-12-27", 250, adapter);

    const atRisk = await loadStreakStats(1, ref, adapter);
    expect(atRisk).toEqual({
      currentStreak: 2,
      bestStreak: 2,
      loggedToday: false,
      streakAtRisk: true,
    });

    // Small water sip (<250 ml) does not ignite today's streak
    await addWaterEntry("2026-12-28", 150, adapter);
    const stillAtRisk = await loadStreakStats(2, ref, adapter);
    expect(stillAtRisk.loggedToday).toBe(false);
    expect(stillAtRisk.currentStreak).toBe(2);

    // Reaching 250 ml total today extends streak to 3
    await addWaterEntry("2026-12-28", 100, adapter);
    const ignited = await loadStreakStats(2, ref, adapter);
    expect(ignited).toEqual({
      currentStreak: 3,
      bestStreak: 3,
      loggedToday: true,
      streakAtRisk: false,
    });
  });

  it("returns 7 recent local date keys oldest-to-newest and aggregates DayHistoryEntry totals", async () => {
    const ref = new Date(2026, 11, 28, 23, 55, 0);
    const keys = getRecentDateKeys(7, ref);
    expect(keys).toEqual([
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
      "2026-12-27",
      "2026-12-28",
    ]);

    const adapter = createMemoryAdapter();
    await addMealLog("2026-12-26", makeMeal("m-old", "Pasta"), adapter);
    await addMealLog("2026-12-28", makeMeal("m-1", "Eggs"), adapter);
    await addMealLog("2026-12-28", makeMeal("m-2", "Salad"), adapter);
    await addWaterEntry("2026-12-28", 500, adapter);
    await addWaterEntry("2026-12-28", 250, adapter);

    const history = await loadRecentDays(7, ref, adapter);
    expect(history).toHaveLength(7);
    expect(history[0].dateKey).toBe("2026-12-22");
    expect(history[0].totals.calories).toBe(0);
    expect(history[0].waterMl).toBe(0);
    expect(history[4].dateKey).toBe("2026-12-26");
    expect(history[4].meals).toHaveLength(1);
    expect(history[4].totals.calories).toBe(400);
    expect(history[6].dateKey).toBe("2026-12-28");
    expect(history[6].meals).toHaveLength(2);
    expect(history[6].totals.calories).toBe(800);
    expect(history[6].totals.sodium).toBe(1000);
    expect(history[6].waterMl).toBe(750);
  });

  it("clamps targets including waterMl and migrates legacy targets without waterMl", async () => {
    expect(
      clampTargets({ calories: 10, protein: 999, sodium: 99999, potassium: 0, waterMl: 50 }),
    ).toEqual({
      calories: 500,
      protein: 400,
      sodium: 6000,
      potassium: 500,
      waterMl: 1000,
    });
    expect(await loadTargets(createMemoryAdapter({ [TARGETS_KEY]: "{bad json" }))).toEqual(
      DEFAULT_TARGETS,
    );

    const adapter = createMemoryAdapter({
      [TARGETS_KEY]: JSON.stringify({ calories: 10, protein: 120, sodium: 99999, potassium: 3800 }),
    });
    expect(await loadTargets(adapter)).toEqual({
      calories: 500,
      protein: 120,
      sodium: 6000,
      potassium: 3800,
      waterMl: DEFAULT_TARGETS.waterMl,
    });

    await saveTargets(
      { calories: 1850, protein: 130, sodium: 1600, potassium: 4000, waterMl: 3000 },
      adapter,
    );
    expect(await loadTargets(adapter)).toEqual({
      calories: 1850,
      protein: 130,
      sodium: 1600,
      potassium: 4000,
      waterMl: 3000,
    });
  });

  it("persists, undoes, and validates water entries safely", async () => {
    const adapter = createMemoryAdapter();
    const dateKey = "2026-12-28";
    expect(getWaterKey(dateKey)).toBe("sculptscan_water_2026-12-28");

    await addWaterEntry(dateKey, 250, adapter);
    await addWaterEntry(dateKey, 5000, adapter); // clamped to 2000
    const entries = await loadWaterEntries(dateKey, adapter);
    expect(entries).toHaveLength(2);
    expect(entries[0].amountMl).toBe(2000);
    expect(entries[1].amountMl).toBe(250);

    const undone = await undoLastWaterEntry(dateKey, adapter);
    expect(undone.removed?.amountMl).toBe(2000);
    expect(undone.entries).toHaveLength(1);
    expect(undone.entries[0].amountMl).toBe(250);

    const corrupt = createMemoryAdapter({
      [getWaterKey(dateKey)]: JSON.stringify([
        { id: "ok", amountMl: 300, loggedAt: "2026-12-28T10:00:00Z" },
        { id: "bad-amt", amountMl: -50, loggedAt: "2026-12-28T10:00:00Z" },
        { id: "bad-date", amountMl: 300, loggedAt: "not-a-date" },
      ]),
    });
    expect(await loadWaterEntries(dateKey, corrupt)).toHaveLength(1);
  });

  it("recovers empty logs from corrupt or non-array payloads", async () => {
    const dateKey = "2026-12-28";
    expect(await loadLogs(dateKey, createMemoryAdapter({ [getLogsKey(dateKey)]: "not-json" }))).toEqual([]);
    expect(await loadLogs(dateKey, createMemoryAdapter({ [getLogsKey(dateKey)]: "{}" }))).toEqual([]);
  });

  it("filters out partially corrupted meal entries that would poison totals or crash Today", async () => {
    const dateKey = "2026-12-28";
    const good = makeMeal("good-1", "Safe Meal");
    const adapter = createMemoryAdapter({
      [getLogsKey(dateKey)]: JSON.stringify([
        good,
        { id: "bad-empty-totals", mealName: "Empty Totals", loggedAt: "2026-12-28T12:00:00.000Z", portion: 1, totals: {} },
        {
          id: "bad-array-totals",
          mealName: "Array Totals",
          loggedAt: "2026-12-28T12:00:00.000Z",
          portion: 1,
          totals: [],
          bloatRisk: { level: "Low", reason: "" },
        },
        {
          id: "bad-nan-kcal",
          mealName: "NaN Kcal",
          loggedAt: "2026-12-28T12:00:00.000Z",
          portion: 1,
          totals: { calories: "oops", protein: 10, carbs: 10, fat: 5, fiber: 2, sodium: 100, potassium: 200 },
          bloatRisk: { level: "Low", reason: "" },
        },
        {
          id: "bad-date",
          mealName: "Bad Date",
          loggedAt: "not-a-real-date",
          portion: 1,
          totals: good.totals,
          bloatRisk: { level: "Low", reason: "" },
        },
        {
          id: "bad-bloat",
          mealName: "Missing Bloat",
          loggedAt: "2026-12-28T12:00:00.000Z",
          portion: 1,
          totals: good.totals,
        },
        {
          id: "bad-portion",
          mealName: "Null Portion",
          loggedAt: "2026-12-28T12:00:00.000Z",
          portion: null,
          totals: good.totals,
          bloatRisk: { level: "Low", reason: "" },
        },
      ]),
    });

    const loaded = await loadLogs(dateKey, adapter);
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe("good-1");
  });

  it("prepends new meals, deletes by id, and restores deleted meal at original index", async () => {
    const adapter = createMemoryAdapter();
    const dateKey = "2026-12-28";
    const first = makeMeal("m1", "Breakfast");
    const second = makeMeal("m2", "Lunch");
    const third = makeMeal("m3", "Dinner");

    await addMealLog(dateKey, first, adapter);
    await addMealLog(dateKey, second, adapter);
    const afterAdd = await addMealLog(dateKey, third, adapter);
    expect(afterAdd.map((m) => m.id)).toEqual(["m3", "m2", "m1"]);

    const afterDelete = await deleteMealLog(dateKey, "m2", adapter);
    expect(afterDelete.map((m) => m.id)).toEqual(["m3", "m1"]);

    const afterRestore = await restoreMealLog(dateKey, second, 1, adapter);
    expect(afterRestore.map((m) => m.id)).toEqual(["m3", "m2", "m1"]);
  });
});
