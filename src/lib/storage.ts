import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import {
  DEFAULT_MODEL,
  DEFAULT_SETTINGS,
  DEFAULT_TARGETS,
  TARGET_BOUNDS,
  type AppSettings,
  type DailyTargets,
  type LoggedMeal,
  type MacroTotals,
  type StreakStats,
  type UserProfile,
  type WaterEntry,
  type WaterReminderSettings,
} from "../types/nutrition";
import {
  clampUserProfile,
  clampWaterReminders,
  computeDailyTotals,
  computeStreakFromActivity,
  computeWaterTotal,
} from "./nutrition";

export interface DayHistoryEntry {
  dateKey: string;
  shortDay: string;
  dayNum: string;
  fullDate: string;
  meals: LoggedMeal[];
  totals: MacroTotals;
  waterMl: number;
}

export const SETTINGS_KEY = "sculptscan_settings";
export const TARGETS_KEY = "sculptscan_targets";

export interface StorageAdapter {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

const capacitorAdapter: StorageAdapter = {
  async get(key) {
    const { value } = await Preferences.get({ key });
    return value ?? null;
  },
  async set(key, value) {
    await Preferences.set({ key, value });
  },
  async remove(key) {
    await Preferences.remove({ key });
  },
};

const webAdapter: StorageAdapter = {
  async get(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  async set(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore quota or private-browsing storage errors on web preview.
    }
  },
  async remove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage access errors on web preview.
    }
  },
};

function getDefaultAdapter(): StorageAdapter {
  return Capacitor.isNativePlatform() ? capacitorAdapter : webAdapter;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getRecentDateKeys(days = 7, referenceDate: Date = new Date()): string[] {
  const count = Math.max(1, Math.round(days));
  const keys: string[] = [];
  for (let offset = count - 1; offset >= 0; offset--) {
    const d = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() - offset,
    );
    keys.push(getLocalDateKey(d));
  }
  return keys;
}

export function getLogsKey(dateKey: string): string {
  return `sculptscan_logs_${dateKey}`;
}

export function getWaterKey(dateKey: string): string {
  return `sculptscan_water_${dateKey}`;
}

function clampField(value: unknown, fallback: number, min: number, max: number): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export function clampTargets(input: Partial<DailyTargets>): DailyTargets {
  return {
    calories: clampField(input.calories, DEFAULT_TARGETS.calories, TARGET_BOUNDS.calories.min, TARGET_BOUNDS.calories.max),
    protein: clampField(input.protein, DEFAULT_TARGETS.protein, TARGET_BOUNDS.protein.min, TARGET_BOUNDS.protein.max),
    sodium: clampField(input.sodium, DEFAULT_TARGETS.sodium, TARGET_BOUNDS.sodium.min, TARGET_BOUNDS.sodium.max),
    potassium: clampField(
      input.potassium,
      DEFAULT_TARGETS.potassium,
      TARGET_BOUNDS.potassium.min,
      TARGET_BOUNDS.potassium.max,
    ),
    waterMl: clampField(
      input.waterMl,
      DEFAULT_TARGETS.waterMl,
      TARGET_BOUNDS.waterMl.min,
      TARGET_BOUNDS.waterMl.max,
    ),
  };
}

function parseJsonObject(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function getBundledApiKey(): string {
  if (import.meta.env?.MODE === "test") return "";
  const raw = import.meta.env?.VITE_DEFAULT_GEMINI_API_KEY;
  return typeof raw === "string" ? raw.trim() : "";
}

export function getBundledGroqApiKey(): string {
  if (import.meta.env?.MODE === "test") return "";
  const raw = import.meta.env?.VITE_DEFAULT_GROQ_API_KEY;
  return typeof raw === "string" ? raw.trim() : "";
}

export function getBundledOpenRouterApiKey(): string {
  if (import.meta.env?.MODE === "test") return "";
  const raw = import.meta.env?.VITE_DEFAULT_OPENROUTER_API_KEY;
  return typeof raw === "string" ? raw.trim() : "";
}

function clampBestStreak(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num);
}

export function parseBackupKeys(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[\r\n,;]+/)) {
    const trimmed = part.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
      if (out.length >= 10) break;
    }
  }
  return out;
}

function normalizeKeyList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
      if (out.length >= 10) break;
    }
  }
  return out;
}

export function hasAnyVisionKey(settings: AppSettings): boolean {
  return Boolean(
    settings.apiKey.trim() ||
      (settings.backupGeminiKeys ?? []).some((k) => k.trim().length > 0) ||
      settings.groqApiKey?.trim() ||
      settings.openRouterApiKey?.trim(),
  );
}

export async function loadSettings(adapter: StorageAdapter = getDefaultAdapter()): Promise<AppSettings> {
  const obj = parseJsonObject(await adapter.get(SETTINGS_KEY));
  if (!obj) {
    return {
      ...DEFAULT_SETTINGS,
      apiKey: getBundledApiKey(),
      backupGeminiKeys: [],
      groqApiKey: getBundledGroqApiKey(),
      openRouterApiKey: getBundledOpenRouterApiKey(),
      userProfile: { ...DEFAULT_SETTINGS.userProfile },
      waterReminders: { ...DEFAULT_SETTINGS.waterReminders },
      bestStreak: 0,
      apiKeyCleared: false,
      groqKeyCleared: false,
      openRouterKeyCleared: false,
    };
  }
  const apiKeyCleared = Boolean(obj.apiKeyCleared);
  const groqKeyCleared = Boolean(obj.groqKeyCleared);
  const openRouterKeyCleared = Boolean(obj.openRouterKeyCleared);
  const savedKey = typeof obj.apiKey === "string" ? obj.apiKey.trim() : "";
  const savedGroq = typeof obj.groqApiKey === "string" ? obj.groqApiKey.trim() : "";
  const savedOpenRouter =
    typeof obj.openRouterApiKey === "string" ? obj.openRouterApiKey.trim() : "";
  return {
    apiKey: savedKey || (apiKeyCleared ? "" : getBundledApiKey()),
    model:
      typeof obj.model === "string" && obj.model.trim().length > 0
        ? obj.model.trim()
        : DEFAULT_MODEL,
    backupGeminiKeys: normalizeKeyList(obj.backupGeminiKeys),
    groqApiKey: savedGroq || (groqKeyCleared ? "" : getBundledGroqApiKey()),
    openRouterApiKey:
      savedOpenRouter || (openRouterKeyCleared ? "" : getBundledOpenRouterApiKey()),
    onboardingCompleted: Boolean(obj.onboardingCompleted),
    tourCompleted: Boolean(obj.tourCompleted),
    soundEnabled: typeof obj.soundEnabled === "boolean" ? obj.soundEnabled : true,
    userProfile: clampUserProfile(obj.userProfile as Partial<UserProfile> | undefined),
    waterReminders: clampWaterReminders(
      obj.waterReminders as Partial<WaterReminderSettings> | undefined,
    ),
    bestStreak: clampBestStreak(obj.bestStreak),
    apiKeyCleared,
    groqKeyCleared,
    openRouterKeyCleared,
  };
}

export async function saveSettings(
  settings: AppSettings,
  adapter: StorageAdapter = getDefaultAdapter(),
): Promise<void> {
  const normalized: AppSettings = {
    apiKey: settings.apiKey.trim(),
    model: settings.model.trim() || DEFAULT_MODEL,
    backupGeminiKeys: normalizeKeyList(settings.backupGeminiKeys),
    groqApiKey: (settings.groqApiKey ?? "").trim(),
    openRouterApiKey: (settings.openRouterApiKey ?? "").trim(),
    onboardingCompleted: Boolean(settings.onboardingCompleted),
    tourCompleted: Boolean(settings.tourCompleted),
    soundEnabled: settings.soundEnabled !== false,
    userProfile: clampUserProfile(settings.userProfile),
    waterReminders: clampWaterReminders(settings.waterReminders),
    bestStreak: clampBestStreak(settings.bestStreak),
    apiKeyCleared: Boolean(settings.apiKeyCleared),
    groqKeyCleared: Boolean(settings.groqKeyCleared),
    openRouterKeyCleared: Boolean(settings.openRouterKeyCleared),
  };
  await adapter.set(SETTINGS_KEY, JSON.stringify(normalized));
}

export async function loadTargets(adapter: StorageAdapter = getDefaultAdapter()): Promise<DailyTargets> {
  const obj = parseJsonObject(await adapter.get(TARGETS_KEY));
  if (!obj) return { ...DEFAULT_TARGETS };
  return clampTargets(obj as Partial<DailyTargets>);
}

export async function saveTargets(
  targets: DailyTargets,
  adapter: StorageAdapter = getDefaultAdapter(),
): Promise<void> {
  await adapter.set(TARGETS_KEY, JSON.stringify(clampTargets(targets)));
}

const REQUIRED_TOTAL_KEYS = [
  "calories",
  "protein",
  "carbs",
  "fat",
  "fiber",
  "sodium",
  "potassium",
] as const;

function isValidLoggedMeal(entry: unknown): entry is LoggedMeal {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
  const meal = entry as Record<string, unknown>;
  if (
    typeof meal.id !== "string" ||
    typeof meal.mealName !== "string" ||
    typeof meal.loggedAt !== "string" ||
    Number.isNaN(Date.parse(meal.loggedAt)) ||
    typeof meal.portion !== "number" ||
    !Number.isFinite(meal.portion) ||
    meal.portion <= 0
  ) {
    return false;
  }
  if (!meal.totals || typeof meal.totals !== "object" || Array.isArray(meal.totals)) {
    return false;
  }
  const totals = meal.totals as Record<string, unknown>;
  for (const key of REQUIRED_TOTAL_KEYS) {
    const val = totals[key];
    if (typeof val !== "number" || !Number.isFinite(val) || val < 0) return false;
  }
  if (!meal.bloatRisk || typeof meal.bloatRisk !== "object" || Array.isArray(meal.bloatRisk)) {
    return false;
  }
  const level = (meal.bloatRisk as Record<string, unknown>).level;
  if (level !== "Low" && level !== "Moderate" && level !== "High") return false;
  return true;
}

export async function loadLogs(
  dateKey: string,
  adapter: StorageAdapter = getDefaultAdapter(),
): Promise<LoggedMeal[]> {
  const raw = await adapter.get(getLogsKey(dateKey));
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidLoggedMeal);
  } catch {
    return [];
  }
}

export async function addMealLog(
  dateKey: string,
  meal: LoggedMeal,
  adapter: StorageAdapter = getDefaultAdapter(),
): Promise<LoggedMeal[]> {
  const current = await loadLogs(dateKey, adapter);
  const next = [meal, ...current];
  await adapter.set(getLogsKey(dateKey), JSON.stringify(next));
  return next;
}

export async function deleteMealLog(
  dateKey: string,
  mealId: string,
  adapter: StorageAdapter = getDefaultAdapter(),
): Promise<LoggedMeal[]> {
  const current = await loadLogs(dateKey, adapter);
  const next = current.filter((m) => m.id !== mealId);
  await adapter.set(getLogsKey(dateKey), JSON.stringify(next));
  return next;
}

export async function restoreMealLog(
  dateKey: string,
  meal: LoggedMeal,
  index: number,
  adapter: StorageAdapter = getDefaultAdapter(),
): Promise<LoggedMeal[]> {
  const current = await loadLogs(dateKey, adapter);
  if (current.some((m) => m.id === meal.id)) return current;
  const safeIndex = Math.min(current.length, Math.max(0, index));
  const next = [...current.slice(0, safeIndex), meal, ...current.slice(safeIndex)];
  await adapter.set(getLogsKey(dateKey), JSON.stringify(next));
  return next;
}

function isValidWaterEntry(entry: unknown): entry is WaterEntry {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
  const item = entry as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.loggedAt === "string" &&
    !Number.isNaN(Date.parse(item.loggedAt)) &&
    typeof item.amountMl === "number" &&
    Number.isFinite(item.amountMl) &&
    item.amountMl > 0 &&
    item.amountMl <= 5000
  );
}

export async function loadWaterEntries(
  dateKey: string,
  adapter: StorageAdapter = getDefaultAdapter(),
): Promise<WaterEntry[]> {
  const raw = await adapter.get(getWaterKey(dateKey));
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidWaterEntry);
  } catch {
    return [];
  }
}

export async function addWaterEntry(
  dateKey: string,
  amountMl: number,
  adapter: StorageAdapter = getDefaultAdapter(),
): Promise<WaterEntry[]> {
  const safeAmount = Math.min(2000, Math.max(50, Math.round(Number.isFinite(amountMl) ? amountMl : 250)));
  const current = await loadWaterEntries(dateKey, adapter);
  const entry: WaterEntry = {
    id: `water-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    amountMl: safeAmount,
    loggedAt: new Date().toISOString(),
  };
  const next = [entry, ...current];
  await adapter.set(getWaterKey(dateKey), JSON.stringify(next));
  return next;
}

export async function undoLastWaterEntry(
  dateKey: string,
  adapter: StorageAdapter = getDefaultAdapter(),
): Promise<{ removed: WaterEntry | null; entries: WaterEntry[] }> {
  const current = await loadWaterEntries(dateKey, adapter);
  if (current.length === 0) return { removed: null, entries: [] };
  const [removed, ...entries] = current;
  await adapter.set(getWaterKey(dateKey), JSON.stringify(entries));
  return { removed, entries };
}

export async function loadStreakStats(
  previousBest = 0,
  referenceDate: Date = new Date(),
  adapter: StorageAdapter = getDefaultAdapter(),
): Promise<StreakStats> {
  const activeNewestFirst: boolean[] = [];
  for (let offset = 0; offset < 60; offset++) {
    const d = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() - offset,
    );
    const key = getLocalDateKey(d);
    const [meals, water] = await Promise.all([
      loadLogs(key, adapter),
      loadWaterEntries(key, adapter),
    ]);
    const active = meals.length > 0 || computeWaterTotal(water) >= 250;
    activeNewestFirst.push(active);
    // Stop early once we know the current streak has ended
    if (offset >= 1 && !active) break;
  }
  return computeStreakFromActivity(activeNewestFirst, previousBest);
}

export async function loadRecentDays(
  days = 7,
  referenceDate: Date = new Date(),
  adapter: StorageAdapter = getDefaultAdapter(),
): Promise<DayHistoryEntry[]> {
  const keys = getRecentDateKeys(days, referenceDate);
  const shortFmt = new Intl.DateTimeFormat(undefined, { weekday: "short" });
  const fullFmt = new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return Promise.all(
    keys.map(async (dateKey) => {
      const [y, m, d] = dateKey.split("-").map(Number);
      const localDate = new Date(y, (m || 1) - 1, d || 1);
      const [meals, waterEntries] = await Promise.all([
        loadLogs(dateKey, adapter),
        loadWaterEntries(dateKey, adapter),
      ]);
      return {
        dateKey,
        shortDay: shortFmt.format(localDate).slice(0, 3),
        dayNum: String(d || 1),
        fullDate: fullFmt.format(localDate),
        meals,
        totals: computeDailyTotals(meals),
        waterMl: computeWaterTotal(waterEntries),
      };
    }),
  );
}
