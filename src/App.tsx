import {
  AlertCircle,
  Check,
  Droplets,
  Settings,
  Trash2,
  Undo2,
  UtensilsCrossed,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ThinkingOrb } from "thinking-orbs";
import {
  DynamicIsland,
  DynamicIslandView,
} from "@/components/motion/dynamic-island";
import {
  SwipeableList,
  type SwipeableListItem,
} from "@/components/motion/swipeable-list";
import { Button } from "@/components/ui/button";
import { AnimatedFlame } from "@/components/AnimatedFlame";
import { EmptyBowlArt } from "@/components/EmptyBowlArt";
import { FloatingDock, type DockTab } from "@/components/FloatingDock";
import { GuidedTour } from "@/components/GuidedTour";
import { HistoryTab } from "@/components/HistoryTab";
import { IosSheet } from "@/components/IosSheet";
import { OnboardingFlow, type OnboardingStep } from "@/components/OnboardingFlow";
import { ScanTab, type ScanSheetType, type ScanStage } from "@/components/ScanTab";
import type { HeroDayDot } from "@/components/SculptHero";
import { SettingsDialog } from "@/components/SettingsDialog";
import { TodayTab } from "@/components/TodayTab";
import { WaterSheet } from "@/components/WaterSheet";
import {
  feedbackSuccess,
  feedbackTap,
  setFeedbackSoundEnabled,
} from "@/lib/feedback";
import { analyzeMealWithFallback, GeminiError } from "@/lib/gemini";
import type { ProcessedPhoto } from "@/lib/image";
import {
  configureStatusBar,
  registerAppResumeHandler,
  registerBackButtonHandler,
} from "@/lib/native";
import {
  getAlertDiagnostics,
  openExactAlarmSettings,
  sendInstantAlert,
  syncStreakReminder,
  syncWaterReminders,
  type AlertDiagnostics,
} from "@/lib/notifications";
import {
  computeDailyTotals,
  computeMealTotals,
  computeWaterTotal,
  formatGram,
  formatWhole,
  getSodiumStatus,
  scaleIngredient,
} from "@/lib/nutrition";
import {
  addMealLog,
  addWaterEntry,
  deleteMealLog,
  getLocalDateKey,
  hasAnyVisionKey,
  loadLogs,
  loadRecentDays,
  loadSettings,
  loadStreakStats,
  loadTargets,
  loadWaterEntries,
  restoreMealLog,
  saveSettings,
  saveTargets,
  undoLastWaterEntry,
  type DayHistoryEntry,
} from "@/lib/storage";
import {
  DEFAULT_SETTINGS,
  DEFAULT_TARGETS,
  type AppSettings,
  type ContextTag,
  type DailyTargets,
  type IngredientItem,
  type LoggedMeal,
  type MealAnalysis,
  type StreakStats,
  type WaterEntry,
  type WaterReminderSettings,
} from "@/types/nutrition";

type ActiveTab = DockTab;

const TAB_ORDER: Record<ActiveTab, number> = {
  scan: 0,
  today: 1,
  history: 2,
};

const WATER_RING_RADIUS = 17;
const WATER_RING_CIRC = 2 * Math.PI * WATER_RING_RADIUS;

export default function App() {
  const reduce = useReducedMotion() ?? false;
  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [targets, setTargets] = useState<DailyTargets>(DEFAULT_TARGETS);
  const [dateKey, setDateKey] = useState(() => getLocalDateKey());
  const [meals, setMeals] = useState<LoggedMeal[]>([]);
  const [waterEntries, setWaterEntries] = useState<WaterEntry[]>([]);
  const [historyDays, setHistoryDays] = useState<DayHistoryEntry[]>([]);
  const [selectedHistoryDate, setSelectedHistoryDate] = useState(() => getLocalDateKey());
  const [streak, setStreak] = useState<StreakStats>({
    currentStreak: 0,
    bestStreak: 0,
    loggedToday: false,
    streakAtRisk: false,
  });
  const [streakPulseKey, setStreakPulseKey] = useState(0);

  const [onboardingStep, setOnboardingStep] = useState<OnboardingStep>(0);
  const [replayingOnboarding, setReplayingOnboarding] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("scan");
  const [tabDirection, setTabDirection] = useState<1 | -1>(1);

  const handleTabChange = useCallback(
    (next: ActiveTab) => {
      if (next === activeTab) return;
      setTabDirection(TAB_ORDER[next] >= TAB_ORDER[activeTab] ? 1 : -1);
      setActiveTab(next);
    },
    [activeTab],
  );

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusApiKey, setFocusApiKey] = useState(false);
  const [apiKeyHint, setApiKeyHint] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [scanSheet, setScanSheet] = useState<ScanSheetType>(null);
  const [mealsSheetDateKey, setMealsSheetDateKey] = useState<string | null>(null);
  const [waterSheetOpen, setWaterSheetOpen] = useState(false);
  const [alertStatusNote, setAlertStatusNote] = useState<string | null>(null);
  const [alertDiagnostics, setAlertDiagnostics] = useState<AlertDiagnostics | null>(null);

  // Scan state
  const [stage, setStage] = useState<ScanStage>("ready");
  const [photo, setPhoto] = useState<ProcessedPhoto | null>(null);
  const [contextTags, setContextTags] = useState<ContextTag[]>([]);
  const [note, setNote] = useState("");
  const [analysis, setAnalysis] = useState<MealAnalysis | null>(null);
  const [items, setItems] = useState<IngredientItem[]>([]);
  const [usedRawFallback, setUsedRawFallback] = useState(false);
  const [portion, setPortion] = useState(1.0);
  const [adjusted, setAdjusted] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<IngredientItem | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [retryStatus, setRetryStatus] = useState<string | null>(null);
  const [showThinkingOrb, setShowThinkingOrb] = useState(false);
  const [showBorderBeam, setShowBorderBeam] = useState(false);
  const [islandBanner, setIslandBanner] = useState<{
    view: "logged" | "error" | "water" | "streak";
    text: string;
  } | null>(null);

  const [removedIngredient, setRemovedIngredient] = useState<{
    item: IngredientItem;
    index: number;
  } | null>(null);
  const [deletedMealUndo, setDeletedMealUndo] = useState<{
    dateKey: string;
    meal: LoggedMeal;
    index: number;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const dateKeyRef = useRef(dateKey);
  dateKeyRef.current = dateKey;
  const streakRef = useRef(streak);
  streakRef.current = streak;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const ingredientUndoTimer = useRef<number | null>(null);
  const mealUndoTimer = useRef<number | null>(null);
  const islandBannerTimer = useRef<number | null>(null);

  const showOnboarding = !settings.onboardingCompleted || replayingOnboarding;
  const anySheetOpen = scanSheet !== null || mealsSheetDateKey !== null || waterSheetOpen;

  const flashIsland = useCallback(
    (view: "logged" | "error" | "water" | "streak", text: string) => {
      if (islandBannerTimer.current) window.clearTimeout(islandBannerTimer.current);
      setIslandBanner({ view, text });
      islandBannerTimer.current = window.setTimeout(() => {
        setIslandBanner(null);
      }, 3200);
    },
    [],
  );

  const refreshHistory = useCallback(async () => {
    const recent = await loadRecentDays(7);
    setHistoryDays(recent);
  }, []);

  const refreshStreak = useCallback(
    async (opts: { overrideSettings?: AppSettings; celebrate?: boolean; suppressIsland?: boolean } = {}) => {
      const activeSettings = opts.overrideSettings ?? settingsRef.current;
      const prevStreak = streakRef.current;
      const nextStreak = await loadStreakStats(
        Math.max(activeSettings.bestStreak ?? 0, prevStreak.bestStreak),
      );
      streakRef.current = nextStreak;
      setStreak(nextStreak);

      if (nextStreak.bestStreak > (activeSettings.bestStreak ?? 0)) {
        const updatedSettings: AppSettings = {
          ...activeSettings,
          bestStreak: nextStreak.bestStreak,
        };
        settingsRef.current = updatedSettings;
        setSettings(updatedSettings);
        void saveSettings(updatedSettings);
      }

      if (opts.celebrate && !prevStreak.loggedToday && nextStreak.loggedToday) {
        setStreakPulseKey((k) => k + 1);
        feedbackSuccess();
        if (!opts.suppressIsland) {
          flashIsland(
            "streak",
            nextStreak.currentStreak > 1
              ? `${nextStreak.currentStreak}-day streak alive!`
              : "Day 1 streak ignited!",
          );
        }
      }

      void syncStreakReminder(activeSettings.waterReminders, nextStreak);
      return nextStreak;
    },
    [flashIsland],
  );

  // Sync audio-haptic preference
  useEffect(() => {
    setFeedbackSoundEnabled(settings.soundEnabled !== false);
  }, [settings.soundEnabled]);

  // Hydrate persisted state on launch
  useEffect(() => {
    void configureStatusBar();
    let mounted = true;
    void (async () => {
      const [loadedSettings, loadedTargets, loadedLogs, loadedWater, loadedHistory] =
        await Promise.all([
          loadSettings(),
          loadTargets(),
          loadLogs(dateKey),
          loadWaterEntries(dateKey),
          loadRecentDays(7),
        ]);
      if (!mounted) return;
      const loadedStreak = await loadStreakStats(loadedSettings.bestStreak ?? 0);
      if (!mounted) return;
      settingsRef.current = loadedSettings;
      streakRef.current = loadedStreak;
      setSettings(loadedSettings);
      setTargets(loadedTargets);
      setMeals(loadedLogs);
      setWaterEntries(loadedWater);
      setHistoryDays(loadedHistory);
      setStreak(loadedStreak);
      if (loadedSettings.onboardingCompleted) {
        void (async () => {
          await syncWaterReminders(loadedSettings.waterReminders, loadedTargets.waterMl);
          await syncStreakReminder(loadedSettings.waterReminders, loadedStreak);
          const diag = await getAlertDiagnostics();
          if (mounted) setAlertDiagnostics(diag);
        })();
      }
      if (loadedSettings.onboardingCompleted && !loadedSettings.tourCompleted) {
        setTourOpen(true);
      }
      setHydrated(true);
    })();
    return () => {
      mounted = false;
    };
  }, [dateKey]);

  // Refresh diagnostics whenever WaterSheet opens
  useEffect(() => {
    if (!waterSheetOpen) return;
    let active = true;
    void getAlertDiagnostics().then((diag) => {
      if (active) setAlertDiagnostics(diag);
    });
    return () => {
      active = false;
    };
  }, [waterSheetOpen]);

  // Refresh dateKey & reload logs/water when app resumes past local midnight
  useEffect(() => {
    let cleanup: (() => void) | null = null;
    void registerAppResumeHandler(() => {
      void getAlertDiagnostics().then((diag) => setAlertDiagnostics(diag));
      const nextKey = getLocalDateKey();
      if (nextKey !== dateKeyRef.current) {
        dateKeyRef.current = nextKey;
        setDateKey(nextKey);
        setSelectedHistoryDate(nextKey);
        void Promise.all([
          loadLogs(nextKey),
          loadWaterEntries(nextKey),
          loadRecentDays(7),
          loadStreakStats(settingsRef.current.bestStreak ?? 0),
        ]).then(async ([loadedMeals, loadedWater, loadedHistory, loadedStreak]) => {
          setMeals(loadedMeals);
          setWaterEntries(loadedWater);
          setHistoryDays(loadedHistory);
          streakRef.current = loadedStreak;
          setStreak(loadedStreak);
          if (settingsRef.current.onboardingCompleted) {
            await syncWaterReminders(settingsRef.current.waterReminders, targets.waterMl);
            await syncStreakReminder(settingsRef.current.waterReminders, loadedStreak);
          }
        });
      }
    }).then((fn) => {
      cleanup = fn;
    });
    return () => {
      cleanup?.();
    };
  }, [targets.waterMl]);

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (ingredientUndoTimer.current) window.clearTimeout(ingredientUndoTimer.current);
      if (mealUndoTimer.current) window.clearTimeout(mealUndoTimer.current);
      if (islandBannerTimer.current) window.clearTimeout(islandBannerTimer.current);
    };
  }, []);

  // Libraries.dev placement rules: ThinkingOrb > 2s, BorderBeam > 3s
  useEffect(() => {
    if (stage !== "analyzing") {
      setShowThinkingOrb(false);
      setShowBorderBeam(false);
      return;
    }
    const orbTimer = window.setTimeout(() => setShowThinkingOrb(true), 2000);
    const beamTimer = window.setTimeout(() => setShowBorderBeam(true), 3000);
    return () => {
      window.clearTimeout(orbTimer);
      window.clearTimeout(beamTimer);
    };
  }, [stage]);

  const handleSaveSettings = useCallback(
    (next: AppSettings) => {
      settingsRef.current = next;
      setSettings(next);
      void (async () => {
        await saveSettings(next);
        const waterRes = await syncWaterReminders(next.waterReminders, targets.waterMl);
        const streakRes = await syncStreakReminder(next.waterReminders, streakRef.current);
        const diag = await getAlertDiagnostics();
        setAlertDiagnostics(diag);
        if (waterRes.status === "denied" || streakRes.status === "denied") {
          setAlertStatusNote("Enable notifications in Android settings");
          flashIsland("error", "Notifications blocked on Android");
        }
      })();
    },
    [flashIsland, targets.waterMl],
  );

  const handleSaveTargets = useCallback((next: DailyTargets) => {
    setTargets(next);
    void saveTargets(next);
  }, []);

  const handleAddWater = useCallback(
    async (amountMl: number) => {
      const activeKey = dateKeyRef.current;
      const prevTotal = computeWaterTotal(waterEntries);
      const nextEntries = await addWaterEntry(activeKey, amountMl);
      setWaterEntries(nextEntries);
      void refreshHistory();
      const nextTotal = computeWaterTotal(nextEntries);
      if (prevTotal < targets.waterMl && nextTotal >= targets.waterMl) {
        feedbackSuccess();
        flashIsland("water", `Hydration goal reached · ${nextTotal} ml`);
      } else {
        feedbackTap();
        flashIsland(
          "water",
          `+${amountMl} ml · ${nextTotal.toLocaleString("en-US")} / ${targets.waterMl.toLocaleString("en-US")} ml`,
        );
      }
      void refreshStreak({ celebrate: true });
    },
    [flashIsland, refreshHistory, refreshStreak, targets.waterMl, waterEntries],
  );

  const handleUndoWater = useCallback(async () => {
    const activeKey = dateKeyRef.current;
    const { removed, entries } = await undoLastWaterEntry(activeKey);
    setWaterEntries(entries);
    void refreshHistory();
    void refreshStreak();
    if (removed) {
      flashIsland("water", `Undid +${removed.amountMl} ml`);
    }
  }, [flashIsland, refreshHistory, refreshStreak]);

  const handleUpdateWaterReminders = useCallback(
    async (nextReminders: WaterReminderSettings) => {
      const updatedSettings: AppSettings = { ...settings, waterReminders: nextReminders };
      settingsRef.current = updatedSettings;
      setSettings(updatedSettings);
      await saveSettings(updatedSettings);
      // Run sequentially so Android permission prompts never collide.
      const result = await syncWaterReminders(nextReminders, targets.waterMl);
      const streakResult = await syncStreakReminder(nextReminders, streakRef.current);
      const diag = await getAlertDiagnostics();
      setAlertDiagnostics(diag);
      if (result.status === "scheduled" || streakResult.status === "scheduled") {
        const msg =
          result.status === "scheduled"
            ? `${result.count} daily water alerts scheduled`
            : "Daily streak reminder scheduled";
        setAlertStatusNote(msg);
        flashIsland(result.status === "scheduled" ? "water" : "streak", msg);
      } else if (result.status === "denied" || streakResult.status === "denied") {
        const msg = "Enable notifications in Android settings";
        setAlertStatusNote(msg);
        flashIsland("error", msg);
      } else if (result.status === "web_fallback" || streakResult.status === "web_fallback") {
        const msg = nextReminders.enabled
          ? `Alerts saved (${result.count}/day + streak on APK)`
          : "Streak reminder saved for Android APK";
        setAlertStatusNote(msg);
        flashIsland("water", "Reminders saved for Android");
      } else {
        setAlertStatusNote("All reminders turned off");
        flashIsland("water", "Reminders off");
      }
    },
    [flashIsland, settings, targets.waterMl],
  );

  const handleOpenExactAlarmSettings = useCallback(async () => {
    const status = await openExactAlarmSettings();
    const diag = await getAlertDiagnostics();
    setAlertDiagnostics(diag);
    if (status === "granted") {
      await syncWaterReminders(settingsRef.current.waterReminders, targets.waterMl);
      await syncStreakReminder(settingsRef.current.waterReminders, streakRef.current);
      setAlertStatusNote("Exact alarm timing enabled");
      flashIsland("water", "Exact reminders enabled");
    }
  }, [flashIsland, targets.waterMl]);

  const handleOnboardingComplete = useCallback(
    (nextSettings: AppSettings, nextTargets: DailyTargets) => {
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      setTargets(nextTargets);
      setReplayingOnboarding(false);
      setOnboardingStep(0);
      setActiveTab("scan");
      void (async () => {
        await saveSettings(nextSettings);
        await saveTargets(nextTargets);
        await syncWaterReminders(nextSettings.waterReminders, nextTargets.waterMl);
        await syncStreakReminder(nextSettings.waterReminders, streakRef.current);
        const diag = await getAlertDiagnostics();
        setAlertDiagnostics(diag);
      })();
      if (!nextSettings.tourCompleted) {
        setTourOpen(true);
      }
    },
    [],
  );

  const handleFinishTour = useCallback(() => {
    setTourOpen(false);
    setSettings((prev) => {
      const next = { ...prev, tourCompleted: true };
      void saveSettings(next);
      return next;
    });
  }, []);

  const handleCancelAnalyze = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setRetryStatus(null);
    setStage(photo ? "staged" : "ready");
  }, [photo]);

  const handleAnalyze = useCallback(async () => {
    if (!photo) return;
    if (!hasAnyVisionKey(settings)) {
      setFocusApiKey(true);
      setApiKeyHint("Add a Gemini, Groq, or OpenRouter API key to analyze meals.");
      setSettingsOpen(true);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setRetryStatus(null);
    setCaptureError(null);
    setIslandBanner(null);
    setStage("analyzing");

    try {
      const { analysis: result, providerLabel, usedFallback } = await analyzeMealWithFallback({
        settings,
        imageBase64: photo.analysisBase64,
        contextTags,
        note,
        targets,
        signal: controller.signal,
        onStatus: (status) => setRetryStatus(status),
      });
      if (controller.signal.aborted) return;
      setAnalysis(result);
      setItems(result.items);
      setUsedRawFallback(result.items.length === 0);
      setPortion(1.0);
      setAdjusted(false);
      setRemovedIngredient(null);
      setRetryStatus(null);
      setStage("results");
      feedbackSuccess();
      if (usedFallback) {
        flashIsland("logged", `Scanned via ${providerLabel}`);
      }
    } catch (err) {
      if (err instanceof GeminiError && err.code === "aborted") return;
      setRetryStatus(null);
      setStage("staged");
      const message =
        err instanceof Error ? err.message : "Could not analyze this meal. Please retry.";
      flashIsland("error", message);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  }, [contextTags, flashIsland, note, photo, settings, targets]);

  const handleEditIngredient = useCallback((itemId: string, nextGrams: number) => {
    setItems((prev) => prev.map((it) => (it.id === itemId ? scaleIngredient(it, nextGrams) : it)));
    setAdjusted(true);
  }, []);

  const handleRemoveIngredient = useCallback((itemId: string) => {
    setItems((prev) => {
      const index = prev.findIndex((it) => it.id === itemId);
      if (index === -1) return prev;
      const item = prev[index];
      if (ingredientUndoTimer.current) window.clearTimeout(ingredientUndoTimer.current);
      setRemovedIngredient({ item, index });
      ingredientUndoTimer.current = window.setTimeout(() => setRemovedIngredient(null), 5000);
      return prev.filter((it) => it.id !== itemId);
    });
    setAdjusted(true);
  }, []);

  const handleUndoRemoveIngredient = useCallback(() => {
    if (!removedIngredient) return;
    if (ingredientUndoTimer.current) window.clearTimeout(ingredientUndoTimer.current);
    setItems((prev) => {
      const idx = Math.min(prev.length, Math.max(0, removedIngredient.index));
      return [...prev.slice(0, idx), removedIngredient.item, ...prev.slice(idx)];
    });
    setRemovedIngredient(null);
  }, [removedIngredient]);

  const handleRescan = useCallback(() => {
    setStage("ready");
    setPhoto(null);
    setContextTags([]);
    setNote("");
    setAnalysis(null);
    setItems([]);
    setUsedRawFallback(false);
    setPortion(1.0);
    setAdjusted(false);
    setEditingIngredient(null);
    setScanSheet(null);
    setLightboxOpen(false);
    setRemovedIngredient(null);
    setCaptureError(null);
  }, []);

  const handleLogMeal = useCallback(async () => {
    if (!analysis || !photo) return;
    const totals = computeMealTotals(items, analysis.rawTotals, portion, usedRawFallback);
    const activeKey = dateKeyRef.current;
    const prevSodium = computeDailyTotals(meals).sodium;
    const prevSodiumStatus = getSodiumStatus(prevSodium, targets.sodium);

    const meal: LoggedMeal = {
      id: `meal-${Date.now()}`,
      mealName: analysis.mealName,
      loggedAt: new Date().toISOString(),
      portion,
      adjusted,
      totals,
      bloatRisk: analysis.bloatRisk,
      bellyFatScore: analysis.bellyFatScore,
      contextTags: [...contextTags],
      note: note.trim(),
      thumbnailDataUrl: photo.thumbnailDataUrl,
    };
    const next = await addMealLog(activeKey, meal);
    setMeals(next);
    void refreshHistory();
    feedbackSuccess();

    const nextSodium = computeDailyTotals(next).sodium;
    const nextSodiumStatus = getSodiumStatus(nextSodium, targets.sodium);
    const highSodiumTriggered =
      settings.waterReminders.sodiumAlertEnabled &&
      ((nextSodiumStatus !== "ok" && prevSodiumStatus !== nextSodiumStatus) ||
        (nextSodiumStatus === "exceeded" && meal.totals.sodium >= 400));

    if (highSodiumTriggered) {
      void sendInstantAlert(
        "De-Bloat Hydration Alert",
        `Sodium reached ${Math.round(nextSodium)} mg today — drink 500 ml of water.`,
      );
      flashIsland("water", `High sodium (${Math.round(nextSodium)}mg) — drink 500 ml`);
    } else {
      flashIsland("logged", `Logged ${meal.mealName}`);
    }

    void refreshStreak({ celebrate: true, suppressIsland: highSodiumTriggered });
    handleRescan();
  }, [
    adjusted,
    analysis,
    contextTags,
    flashIsland,
    handleRescan,
    items,
    meals,
    note,
    photo,
    portion,
    refreshHistory,
    refreshStreak,
    settings.waterReminders.sodiumAlertEnabled,
    targets.sodium,
    usedRawFallback,
  ]);

  const handleDeleteMealFromDay = useCallback(
    async (targetDateKey: string, mealId: string) => {
      const sourceList =
        targetDateKey === dateKeyRef.current
          ? meals
          : historyDays.find((d) => d.dateKey === targetDateKey)?.meals ?? [];
      const index = sourceList.findIndex((m) => m.id === mealId);
      if (index === -1) return;
      const removed = sourceList[index];
      const next = await deleteMealLog(targetDateKey, mealId);
      if (targetDateKey === dateKeyRef.current) setMeals(next);
      await refreshHistory();
      void refreshStreak();
      if (mealUndoTimer.current) window.clearTimeout(mealUndoTimer.current);
      setDeletedMealUndo({ dateKey: targetDateKey, meal: removed, index });
      mealUndoTimer.current = window.setTimeout(() => setDeletedMealUndo(null), 5000);
    },
    [historyDays, meals, refreshHistory, refreshStreak],
  );

  const handleUndoDeleteMeal = useCallback(async () => {
    if (!deletedMealUndo) return;
    if (mealUndoTimer.current) window.clearTimeout(mealUndoTimer.current);
    const next = await restoreMealLog(
      deletedMealUndo.dateKey,
      deletedMealUndo.meal,
      deletedMealUndo.index,
    );
    if (deletedMealUndo.dateKey === dateKeyRef.current) setMeals(next);
    await refreshHistory();
    void refreshStreak();
    setDeletedMealUndo(null);
  }, [deletedMealUndo, refreshHistory, refreshStreak]);

  // Android hardware Back button priority stack
  useEffect(() => {
    let cleanup: (() => void) | null = null;
    void registerBackButtonHandler(() => {
      if (showOnboarding) {
        if (onboardingStep > 0) {
          setOnboardingStep((s) => (s - 1) as OnboardingStep);
          return true;
        }
        return false;
      }
      if (tourOpen) {
        handleFinishTour();
        return true;
      }
      if (settingsOpen) {
        setSettingsOpen(false);
        return true;
      }
      if (editingIngredient) {
        setEditingIngredient(null);
        return true;
      }
      if (waterSheetOpen) {
        setWaterSheetOpen(false);
        return true;
      }
      if (mealsSheetDateKey !== null) {
        setMealsSheetDateKey(null);
        return true;
      }
      if (scanSheet !== null) {
        setScanSheet(null);
        return true;
      }
      if (lightboxOpen) {
        setLightboxOpen(false);
        return true;
      }
      if (activeTab !== "scan") {
        handleTabChange("scan");
        return true;
      }
      if (stage === "analyzing") {
        handleCancelAnalyze();
        return true;
      }
      if (stage === "results") {
        setEditingIngredient(null);
        setScanSheet(null);
        setStage(photo ? "staged" : "ready");
        return true;
      }
      if (stage === "staged") {
        handleRescan();
        return true;
      }
      return false;
    }).then((fn) => {
      cleanup = fn;
    });
    return () => {
      cleanup?.();
    };
  }, [
    activeTab,
    editingIngredient,
    handleCancelAnalyze,
    handleFinishTour,
    handleRescan,
    handleTabChange,
    lightboxOpen,
    mealsSheetDateKey,
    onboardingStep,
    photo,
    scanSheet,
    settingsOpen,
    showOnboarding,
    stage,
    tourOpen,
    waterSheetOpen,
  ]);

  const dailyTotals = useMemo(() => computeDailyTotals(meals), [meals]);
  const todayWaterMl = useMemo(() => computeWaterTotal(waterEntries), [waterEntries]);
  const recentHeroDays = useMemo<HeroDayDot[]>(
    () =>
      historyDays.map((day) => {
        const isToday = day.dateKey === dateKey;
        const dayMeals = isToday ? meals : day.meals;
        const dayWater = isToday ? todayWaterMl : day.waterMl;
        return {
          dateKey: day.dateKey,
          shortDay: day.shortDay,
          active: dayMeals.length > 0 || dayWater >= 250,
          isToday,
        };
      }),
    [dateKey, historyDays, meals, todayWaterMl],
  );
  const waterRatio = targets.waterMl > 0 ? Math.min(1, todayWaterMl / targets.waterMl) : 0;
  const kcalRemaining = Math.max(0, Math.round(targets.calories - dailyTotals.calories));
  const sodiumStatus = getSodiumStatus(dailyTotals.sodium, targets.sodium);

  const islandView: string | null =
    stage === "analyzing"
      ? "analyzing"
      : islandBanner?.view === "logged"
        ? "logged"
        : islandBanner?.view === "error"
          ? "error"
          : islandBanner?.view === "water"
            ? "water"
            : islandBanner?.view === "streak"
              ? "streak"
              : null;

  const activeMealsSheetDay = mealsSheetDateKey
    ? historyDays.find((d) => d.dateKey === mealsSheetDateKey)
    : null;
  const activeMealsSheetList =
    mealsSheetDateKey === dateKey
      ? meals
      : activeMealsSheetDay?.meals ?? [];

  const activeMealRows: SwipeableListItem[] = activeMealsSheetList.map((meal) => {
    const timeStr = new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(meal.loggedAt));
    const bloatDot =
      meal.bloatRisk.level === "Low"
        ? "bg-[#3F7D58]"
        : meal.bloatRisk.level === "Moderate"
          ? "bg-[#B5721E]"
          : "bg-[#C43E3E]";

    return {
      id: meal.id,
      rightActions: [
        {
          id: "delete",
          label: `Delete ${meal.mealName}`,
          icon: <Trash2 className="h-4 w-4" />,
          tone: "danger",
          onClick: () => {
            feedbackTap();
            if (mealsSheetDateKey) void handleDeleteMealFromDay(mealsSheetDateKey, meal.id);
          },
        },
      ],
      content: (
        <div className="flex w-full items-center gap-3">
          {meal.thumbnailDataUrl ? (
            <img
              src={meal.thumbnailDataUrl}
              alt={meal.mealName}
              className="h-14 w-14 shrink-0 rounded-xl border border-[#181512]/10 object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#EFEAE2] text-[#181512]">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className={`h-2 w-2 shrink-0 rounded-full ${bloatDot}`} />
              <p className="truncate text-[14px] font-semibold text-[#181512]">{meal.mealName}</p>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#5C554F] tabular-nums">
              <span>{timeStr}</span>
              {Math.abs(meal.portion - 1) > 0.01 && (
                <span className="rounded bg-[#EFEAE2] px-1.5 py-0.5 text-[10.5px] font-medium text-[#181512]">
                  {meal.portion.toFixed(1)}x
                </span>
              )}
              {meal.adjusted && (
                <span className="text-[11px] font-medium text-[#D95D39]">
                  Adjusted
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[12px] text-[#5C554F] tabular-nums">
              {formatWhole(meal.totals.calories)} kcal · P {formatGram(meal.totals.protein)}g · Na{" "}
              {formatWhole(meal.totals.sodium)} · K {formatWhole(meal.totals.potassium)}
            </p>
          </div>
          <button
            type="button"
            aria-label={`Delete ${meal.mealName}`}
            onClick={() => {
              feedbackTap();
              if (mealsSheetDateKey) void handleDeleteMealFromDay(mealsSheetDateKey, meal.id);
            }}
            className="ios-press shrink-0 rounded-lg p-1.5 text-[#787068] hover:bg-[#F9E4E4] hover:text-[#C43E3E]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    };
  });

  if (!hydrated) {
    return (
      <main className="flex h-[100dvh] items-center justify-center bg-[#F6F3EE] text-[#5C554F]">
        <span className="text-sm font-medium">Loading AuraMeal…</span>
      </main>
    );
  }

  if (showOnboarding) {
    return (
      <OnboardingFlow
        step={onboardingStep}
        onStepChange={setOnboardingStep}
        initialSettings={settings}
        initialTargets={targets}
        onComplete={handleOnboardingComplete}
      />
    );
  }

  return (
    <div className="relative h-[100dvh] max-h-[100dvh] w-full overflow-hidden bg-[#F6F3EE] text-[#181512]">
      {/* Depth pushback when any IosSheet opens */}
      <motion.div
        initial={false}
        animate={
          anySheetOpen && !reduce
            ? { scale: 0.96, borderRadius: 24, opacity: 0.88 }
            : { scale: 1, borderRadius: 0, opacity: 1 }
        }
        transition={
          reduce ? { duration: 0.1 } : { type: "spring", duration: 0.34, bounce: 0 }
        }
        style={{
          borderRadius: 0,
          paddingTop: "var(--sat)",
          paddingBottom: "calc(64px + var(--sab))",
          transformOrigin: "top center",
        }}
        className="flex h-full w-full flex-col overflow-hidden"
      >
        <header className="flex shrink-0 items-center justify-between gap-2 px-4 py-2.5">
          {/* Top-left Water Ring Button */}
          <button
            type="button"
            data-tour="water-btn"
            aria-label="Open water counter and alerts"
            onClick={() => {
              feedbackTap();
              setWaterSheetOpen(true);
            }}
            className="ios-press ios-glass relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#2577A8]"
          >
            <svg
              width="40"
              height="40"
              viewBox="0 0 40 40"
              className="pointer-events-none absolute inset-0 -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="20"
                cy="20"
                r={WATER_RING_RADIUS}
                fill="none"
                stroke="rgba(37,119,168,0.16)"
                strokeWidth="2.5"
              />
              <motion.circle
                cx="20"
                cy="20"
                r={WATER_RING_RADIUS}
                fill="none"
                stroke="#2577A8"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={WATER_RING_CIRC}
                initial={{ strokeDashoffset: WATER_RING_CIRC }}
                animate={{ strokeDashoffset: WATER_RING_CIRC * (1 - waterRatio) }}
                transition={
                  reduce ? { duration: 0 } : { type: "spring", duration: 0.6, bounce: 0.06 }
                }
              />
            </svg>
            <Droplets className="relative z-10 h-4 w-4" />
            {settings.waterReminders.enabled && (
              <span
                aria-label="Water reminders enabled"
                className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-[#2577A8] ring-2 ring-[#F6F3EE]"
              />
            )}
          </button>

          <div data-tour="dynamic-island" className="flex justify-center">
            <DynamicIsland
              view={islandView}
              compact={
                <div className="flex items-center gap-2 whitespace-nowrap tabular-nums">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      sodiumStatus === "exceeded"
                        ? "bg-[#E26A6A]"
                        : sodiumStatus === "warning"
                          ? "bg-[#E4A84B]"
                          : "bg-[#72B88C]"
                    }`}
                  />
                  <span>{formatWhole(kcalRemaining)} left</span>
                  <span className="opacity-45">·</span>
                  <span>{formatWhole(dailyTotals.sodium)}mg Na</span>
                </div>
              }
            >
              <DynamicIslandView id="analyzing" className="px-4 py-2">
                <div className="flex items-center gap-2.5 whitespace-nowrap text-xs font-medium text-[#FAF8F5]">
                  {showThinkingOrb ? (
                    <ThinkingOrb state="working" size={20} theme="dark" color="#E58B6F" />
                  ) : (
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#E58B6F]" />
                  )}
                  <span>
                    {retryStatus
                      ? retryStatus.startsWith("Switching")
                        ? retryStatus
                        : `Retrying ${retryStatus}…`
                      : "Scanning meal…"}
                  </span>
                </div>
              </DynamicIslandView>
              <DynamicIslandView id="logged" className="px-4 py-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[#72B88C]">
                  <Check className="h-3.5 w-3.5" />
                  <span className="max-w-[200px] truncate">{islandBanner?.text}</span>
                </div>
              </DynamicIslandView>
              <DynamicIslandView id="water" className="px-4 py-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[#7BC2EB]">
                  <Droplets className="h-3.5 w-3.5 shrink-0" />
                  <span className="max-w-[220px] truncate">{islandBanner?.text}</span>
                </div>
              </DynamicIslandView>
              <DynamicIslandView id="streak" className="px-4 py-2">
                <div className="flex items-center gap-2 whitespace-nowrap text-xs font-medium text-[#F5B971]">
                  <AnimatedFlame size={15} active />
                  <span className="max-w-[220px] truncate">{islandBanner?.text}</span>
                </div>
              </DynamicIslandView>
              <DynamicIslandView id="error" className="px-4 py-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[#E98A8A]">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span className="max-w-[220px] truncate">{islandBanner?.text}</span>
                </div>
              </DynamicIslandView>
            </DynamicIsland>
          </div>

          <button
            type="button"
            data-tour="settings-btn"
            aria-label="Open settings"
            onClick={() => {
              feedbackTap();
              setFocusApiKey(false);
              setApiKeyHint(null);
              setSettingsOpen(true);
            }}
            className="ios-press ios-glass relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#181512]"
          >
            <Settings className="h-4 w-4" />
            {!hasAnyVisionKey(settings) && (
              <span
                aria-label="API key not configured"
                className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#D95D39] ring-2 ring-white"
              />
            )}
          </button>
        </header>

        <main className="relative min-h-0 flex-1 overflow-hidden">
          <AnimatePresence initial={false} custom={tabDirection}>
            {activeTab === "scan" && (
              <motion.div
                key="tab-scan"
                custom={tabDirection}
                initial={{
                  opacity: 0,
                  transform: reduce ? "translateX(0px)" : `translateX(${tabDirection * 24}px)`,
                }}
                animate={{ opacity: 1, transform: "translateX(0px)" }}
                exit={{
                  opacity: 0,
                  transform: reduce ? "translateX(0px)" : `translateX(${-tabDirection * 24}px)`,
                }}
                transition={{ duration: reduce ? 0.12 : 0.22, ease: [0.32, 0.72, 0, 1] }}
                className="absolute inset-0 flex flex-col overflow-hidden"
              >
                <ScanTab
                  stage={stage}
                  photo={photo}
                  contextTags={contextTags}
                  note={note}
                  analysis={analysis}
                  items={items}
                  usedRawFallback={usedRawFallback}
                  portion={portion}
                  adjusted={adjusted}
                  retryStatus={retryStatus}
                  showBorderBeam={showBorderBeam}
                  captureError={captureError}
                  todayCalories={dailyTotals.calories}
                  todayProtein={dailyTotals.protein}
                  todaySodium={dailyTotals.sodium}
                  todayWaterMl={todayWaterMl}
                  targets={targets}
                  streak={streak}
                  recentDays={recentHeroDays}
                  streakPulseKey={streakPulseKey}
                  lightboxOpen={lightboxOpen}
                  onLightboxChange={setLightboxOpen}
                  activeSheet={scanSheet}
                  onActiveSheetChange={setScanSheet}
                  onAddWater={(ml) => void handleAddWater(ml)}
                  onOpenWaterSheet={() => setWaterSheetOpen(true)}
                  onPhotoSelected={(processed) => {
                    setPhoto(processed);
                    setStage("staged");
                  }}
                  onCaptureError={setCaptureError}
                  onDiscardPhoto={handleRescan}
                  onContextTagsChange={setContextTags}
                  onNoteChange={setNote}
                  onAnalyze={() => void handleAnalyze()}
                  onCancelAnalyze={handleCancelAnalyze}
                  onPortionChange={(val) => {
                    setPortion(val);
                    setAdjusted(true);
                  }}
                  editingItem={editingIngredient}
                  onEditingItemChange={setEditingIngredient}
                  onEditIngredient={handleEditIngredient}
                  onRemoveIngredient={handleRemoveIngredient}
                  onUndoRemoveIngredient={handleUndoRemoveIngredient}
                  removedIngredientName={removedIngredient?.item.name ?? null}
                  onRescan={handleRescan}
                  onLogMeal={() => void handleLogMeal()}
                />
              </motion.div>
            )}
            {activeTab === "today" && (
              <motion.div
                key="tab-today"
                custom={tabDirection}
                initial={{
                  opacity: 0,
                  transform: reduce ? "translateX(0px)" : `translateX(${tabDirection * 24}px)`,
                }}
                animate={{ opacity: 1, transform: "translateX(0px)" }}
                exit={{
                  opacity: 0,
                  transform: reduce ? "translateX(0px)" : `translateX(${-tabDirection * 24}px)`,
                }}
                transition={{ duration: reduce ? 0.12 : 0.22, ease: [0.32, 0.72, 0, 1] }}
                className="absolute inset-0 flex flex-col overflow-hidden"
              >
                <TodayTab
                  meals={meals}
                  waterMl={todayWaterMl}
                  targets={targets}
                  streak={streak}
                  onAddWater={(ml) => void handleAddWater(ml)}
                  onOpenWaterSheet={() => setWaterSheetOpen(true)}
                  onOpenMealsSheet={() => setMealsSheetDateKey(dateKey)}
                  onGoToScan={() => handleTabChange("scan")}
                />
              </motion.div>
            )}
            {activeTab === "history" && (
              <motion.div
                key="tab-history"
                custom={tabDirection}
                initial={{
                  opacity: 0,
                  transform: reduce ? "translateX(0px)" : `translateX(${tabDirection * 24}px)`,
                }}
                animate={{ opacity: 1, transform: "translateX(0px)" }}
                exit={{
                  opacity: 0,
                  transform: reduce ? "translateX(0px)" : `translateX(${-tabDirection * 24}px)`,
                }}
                transition={{ duration: reduce ? 0.12 : 0.22, ease: [0.32, 0.72, 0, 1] }}
                className="absolute inset-0 flex flex-col overflow-hidden"
              >
                <HistoryTab
                  days={historyDays}
                  targets={targets}
                  selectedDateKey={selectedHistoryDate}
                  onSelectDate={setSelectedHistoryDate}
                  onOpenDayMeals={(key) => setMealsSheetDateKey(key)}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </motion.div>

      {/* Floating Frosted 3-Tab Dock */}
      <nav
        aria-label="Primary navigation"
        className="pointer-events-none fixed inset-x-0 bottom-3.5 z-30 flex justify-center px-4"
        style={{ paddingBottom: "var(--sab)" }}
      >
        <div data-tour="nav-tabs" className="pointer-events-auto">
          <FloatingDock value={activeTab} onChange={handleTabChange} />
        </div>
      </nav>

      {/* Water Counter & Alerts Sheet */}
      <WaterSheet
        open={waterSheetOpen}
        onOpenChange={setWaterSheetOpen}
        entries={waterEntries}
        waterTargetMl={targets.waterMl}
        reminders={settings.waterReminders}
        streak={streak}
        onAddWater={(ml) => void handleAddWater(ml)}
        onUndoWater={() => void handleUndoWater()}
        onUpdateReminders={(next) => void handleUpdateWaterReminders(next)}
        alertStatusNote={alertStatusNote}
        alertDiagnostics={alertDiagnostics}
        onOpenExactAlarmSettings={() => void handleOpenExactAlarmSettings()}
      />

      {/* Reusable Meals Log Sheet for Today & 7-Day History */}
      <IosSheet
        open={mealsSheetDateKey !== null}
        onOpenChange={(open) => {
          if (!open) setMealsSheetDateKey(null);
        }}
        title={mealsSheetDateKey === dateKey ? "Today's Meals" : activeMealsSheetDay?.fullDate ?? "Meals"}
        subtitle={`${activeMealsSheetList.length} logged · swipe left or tap trash to delete`}
      >
        <div className="space-y-3">
          {deletedMealUndo && (
            <div
              role="status"
              className="flex items-center justify-between rounded-xl border border-[#181512]/10 bg-white px-3.5 py-2.5 text-[12.5px] text-[#181512]"
            >
              <span className="truncate pr-2">
                Deleted {deletedMealUndo.meal.mealName}
              </span>
              <button
                type="button"
                onClick={() => {
                  feedbackTap();
                  void handleUndoDeleteMeal();
                }}
                className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#D95D39]"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>
            </div>
          )}

          {activeMealsSheetList.length === 0 ? (
            <div className="flex flex-col items-center py-5 text-center">
              <EmptyBowlArt size={108} className="mb-3" />
              <h3 className="text-[16px] font-semibold tracking-[-0.02em] text-[#181512]">
                No meals logged
              </h3>
              <p className="mt-1 max-w-[230px] text-[13px] leading-[1.4] text-[#5C554F]">
                {mealsSheetDateKey === dateKey
                  ? "Scan your first meal to start tracking today."
                  : "Nothing recorded for this day."}
              </p>
              {mealsSheetDateKey === dateKey && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => {
                    setMealsSheetDateKey(null);
                    handleTabChange("scan");
                  }}
                  className="ios-press mt-4 rounded-full"
                >
                  Scan your first meal
                </Button>
              )}
            </div>
          ) : (
            <SwipeableList
              items={activeMealRows}
              className="space-y-2.5"
              classNames={{
                surface: "rounded-2xl border border-[#181512]/8 bg-white p-3",
              }}
            />
          )}
        </div>
      </IosSheet>

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={(open) => {
          setSettingsOpen(open);
          if (!open) {
            setFocusApiKey(false);
            setApiKeyHint(null);
          }
        }}
        settings={settings}
        targets={targets}
        focusApiKey={focusApiKey}
        apiKeyHint={apiKeyHint}
        onSaveSettings={handleSaveSettings}
        onSaveTargets={handleSaveTargets}
        onReplayOnboarding={() => {
          setOnboardingStep(0);
          setReplayingOnboarding(true);
        }}
        onReplayTour={() => {
          setActiveTab("scan");
          setStage("ready");
          setTourOpen(true);
        }}
      />

      <GuidedTour run={tourOpen} onFinish={handleFinishTour} />
    </div>
  );
}
