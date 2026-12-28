import {
  AlertCircle,
  Check,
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
import { EmptyBowlArt } from "@/components/EmptyBowlArt";
import { FloatingDock, type DockTab } from "@/components/FloatingDock";
import { GuidedTour } from "@/components/GuidedTour";
import { HistoryTab } from "@/components/HistoryTab";
import { IosSheet } from "@/components/IosSheet";
import { OnboardingFlow, type OnboardingStep } from "@/components/OnboardingFlow";
import { OrbActiveContext } from "@/components/OrbHero";
import { ScanTab, type ScanSheetType, type ScanStage } from "@/components/ScanTab";
import { SettingsDialog } from "@/components/SettingsDialog";
import { TodayTab } from "@/components/TodayTab";
import {
  feedbackSuccess,
  feedbackTap,
  setFeedbackSoundEnabled,
} from "@/lib/feedback";
import { analyzeMealWithGemini, GeminiError } from "@/lib/gemini";
import type { ProcessedPhoto } from "@/lib/image";
import {
  configureStatusBar,
  registerAppResumeHandler,
  registerBackButtonHandler,
} from "@/lib/native";
import {
  computeDailyTotals,
  computeMealTotals,
  formatGram,
  formatWhole,
  getSodiumStatus,
  scaleIngredient,
} from "@/lib/nutrition";
import {
  addMealLog,
  deleteMealLog,
  getLocalDateKey,
  loadLogs,
  loadRecentDays,
  loadSettings,
  loadTargets,
  restoreMealLog,
  saveSettings,
  saveTargets,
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
} from "@/types/nutrition";

type ActiveTab = DockTab;

const TAB_ORDER: Record<ActiveTab, number> = {
  scan: 0,
  today: 1,
  history: 2,
};

export default function App() {
  const reduce = useReducedMotion() ?? false;
  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [targets, setTargets] = useState<DailyTargets>(DEFAULT_TARGETS);
  const [dateKey, setDateKey] = useState(() => getLocalDateKey());
  const [meals, setMeals] = useState<LoggedMeal[]>([]);
  const [historyDays, setHistoryDays] = useState<DayHistoryEntry[]>([]);
  const [selectedHistoryDate, setSelectedHistoryDate] = useState(() => getLocalDateKey());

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
    view: "logged" | "error";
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
  const ingredientUndoTimer = useRef<number | null>(null);
  const mealUndoTimer = useRef<number | null>(null);
  const islandBannerTimer = useRef<number | null>(null);

  const showOnboarding = !settings.onboardingCompleted || replayingOnboarding;
  const anySheetOpen = scanSheet !== null || mealsSheetDateKey !== null;

  const refreshHistory = useCallback(async () => {
    const recent = await loadRecentDays(7);
    setHistoryDays(recent);
  }, []);

  // Sync audio-haptic preference
  useEffect(() => {
    setFeedbackSoundEnabled(settings.soundEnabled !== false);
  }, [settings.soundEnabled]);

  // Hydrate persisted state on launch
  useEffect(() => {
    void configureStatusBar();
    let mounted = true;
    void (async () => {
      const [loadedSettings, loadedTargets, loadedLogs, loadedHistory] = await Promise.all([
        loadSettings(),
        loadTargets(),
        loadLogs(dateKey),
        loadRecentDays(7),
      ]);
      if (!mounted) return;
      setSettings(loadedSettings);
      setTargets(loadedTargets);
      setMeals(loadedLogs);
      setHistoryDays(loadedHistory);
      if (loadedSettings.onboardingCompleted && !loadedSettings.tourCompleted) {
        setTourOpen(true);
      }
      setHydrated(true);
    })();
    return () => {
      mounted = false;
    };
  }, [dateKey]);

  // Refresh dateKey & reload logs when app resumes past local midnight
  useEffect(() => {
    let cleanup: (() => void) | null = null;
    void registerAppResumeHandler(() => {
      const nextKey = getLocalDateKey();
      if (nextKey !== dateKeyRef.current) {
        dateKeyRef.current = nextKey;
        setDateKey(nextKey);
        setSelectedHistoryDate(nextKey);
        void Promise.all([loadLogs(nextKey), loadRecentDays(7)]).then(
          ([loadedMeals, loadedHistory]) => {
            setMeals(loadedMeals);
            setHistoryDays(loadedHistory);
          },
        );
      }
    }).then((fn) => {
      cleanup = fn;
    });
    return () => {
      cleanup?.();
    };
  }, []);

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

  const flashIsland = useCallback((view: "logged" | "error", text: string) => {
    if (islandBannerTimer.current) window.clearTimeout(islandBannerTimer.current);
    setIslandBanner({ view, text });
    islandBannerTimer.current = window.setTimeout(() => {
      setIslandBanner(null);
    }, 3200);
  }, []);

  const handleSaveSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    void saveSettings(next);
  }, []);

  const handleSaveTargets = useCallback((next: DailyTargets) => {
    setTargets(next);
    void saveTargets(next);
  }, []);

  const handleOnboardingComplete = useCallback(
    (nextSettings: AppSettings, nextTargets: DailyTargets) => {
      setSettings(nextSettings);
      setTargets(nextTargets);
      setReplayingOnboarding(false);
      setOnboardingStep(0);
      setActiveTab("scan");
      void saveSettings(nextSettings);
      void saveTargets(nextTargets);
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
    if (!settings.apiKey.trim()) {
      setFocusApiKey(true);
      setApiKeyHint("A personal Gemini API key is required to analyze meals.");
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
      const result = await analyzeMealWithGemini({
        apiKey: settings.apiKey,
        model: settings.model,
        imageBase64: photo.analysisBase64,
        contextTags,
        note,
        userProfile: settings.userProfile,
        targets,
        signal: controller.signal,
        onRetry: (attempt, max) => setRetryStatus(`${attempt}/${max}`),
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
  }, [contextTags, flashIsland, note, photo, settings.apiKey, settings.model, settings.userProfile, targets]);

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
    flashIsland("logged", `Logged ${meal.mealName}`);
    handleRescan();
  }, [
    adjusted,
    analysis,
    contextTags,
    flashIsland,
    handleRescan,
    items,
    note,
    photo,
    portion,
    refreshHistory,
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
      if (mealUndoTimer.current) window.clearTimeout(mealUndoTimer.current);
      setDeletedMealUndo({ dateKey: targetDateKey, meal: removed, index });
      mealUndoTimer.current = window.setTimeout(() => setDeletedMealUndo(null), 5000);
    },
    [historyDays, meals, refreshHistory],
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
    setDeletedMealUndo(null);
  }, [deletedMealUndo, refreshHistory]);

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
  ]);

  const dailyTotals = useMemo(() => computeDailyTotals(meals), [meals]);
  const kcalRemaining = Math.max(0, Math.round(targets.calories - dailyTotals.calories));
  const sodiumStatus = getSodiumStatus(dailyTotals.sodium, targets.sodium);

  const islandView: string | null =
    stage === "analyzing"
      ? "analyzing"
      : islandBanner?.view === "logged"
        ? "logged"
        : islandBanner?.view === "error"
          ? "error"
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
        ? "bg-[#30D158]"
        : meal.bloatRisk.level === "Moderate"
          ? "bg-[#FF9F0A]"
          : "bg-[#FF453A]";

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
              className="h-14 w-14 shrink-0 rounded-xl border border-white/10 object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white/8 text-[#8E8E93]">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className={`h-2 w-2 shrink-0 rounded-full ${bloatDot}`} />
              <p className="truncate text-sm font-medium text-white">{meal.mealName}</p>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#8E8E93] tabular-nums">
              <span>{timeStr}</span>
              {Math.abs(meal.portion - 1) > 0.01 && (
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white">
                  {meal.portion.toFixed(1)}x
                </span>
              )}
              {meal.adjusted && (
                <span className="rounded bg-[#0A84FF]/20 px-1.5 py-0.5 text-[10px] text-[#64D2FF]">
                  Adjusted
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#AEAEB2] tabular-nums">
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
            className="ios-press shrink-0 rounded-lg p-1.5 text-[#8E8E93] hover:bg-[#FF453A]/15 hover:text-[#FF453A]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    };
  });

  if (!hydrated) {
    return (
      <main className="flex h-[100dvh] items-center justify-center bg-black text-[#8E8E93]">
        <span className="text-sm">Loading SculptScan…</span>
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
    <div className="relative h-[100dvh] max-h-[100dvh] w-full overflow-hidden bg-black text-white">
      {/* Apple-style depth pushback when any IosSheet opens */}
      <motion.div
        initial={false}
        animate={
          anySheetOpen && !reduce
            ? { scale: 0.96, borderRadius: 28, opacity: 0.78 }
            : { scale: 1, borderRadius: 0, opacity: 1 }
        }
        transition={
          reduce ? { duration: 0.1 } : { type: "spring", duration: 0.34, bounce: 0 }
        }
        style={{
          borderRadius: 0,
          paddingTop: "var(--sat)",
          paddingBottom: "calc(76px + var(--sab))",
          transformOrigin: "top center",
        }}
        className="flex h-full w-full flex-col overflow-hidden bg-black"
      >
        <header className="flex shrink-0 items-center justify-between gap-2 px-4 py-2.5">
          <div className="w-10 shrink-0" aria-hidden="true" />
          <div data-tour="dynamic-island" className="flex justify-center">
            <DynamicIsland
              view={islandView}
              compact={
                <div className="flex items-center gap-2 whitespace-nowrap tabular-nums">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      sodiumStatus === "exceeded"
                        ? "bg-[#FF453A]"
                        : sodiumStatus === "warning"
                          ? "bg-[#FF9F0A]"
                          : "bg-[#30D158]"
                    }`}
                  />
                  <span>{formatWhole(kcalRemaining)} left</span>
                  <span className="opacity-45">·</span>
                  <span>{formatWhole(dailyTotals.sodium)}mg Na</span>
                </div>
              }
              className="ios-glass border border-white/14 !bg-[#18181B]/90 !text-white shadow-black/60"
            >
              <DynamicIslandView id="analyzing" className="px-4 py-2">
                <div className="flex items-center gap-2.5 text-xs font-medium text-white">
                  {showThinkingOrb ? (
                    <ThinkingOrb state="working" size={20} theme="dark" color="#64D2FF" />
                  ) : (
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#64D2FF]" />
                  )}
                  <span>
                    {retryStatus ? `Retrying ${retryStatus}…` : "Scanning meal…"}
                  </span>
                </div>
              </DynamicIslandView>
              <DynamicIslandView id="logged" className="px-4 py-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[#30D158]">
                  <Check className="h-3.5 w-3.5" />
                  <span className="max-w-[200px] truncate">{islandBanner?.text}</span>
                </div>
              </DynamicIslandView>
              <DynamicIslandView id="error" className="px-4 py-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[#FF6961]">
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
            className="ios-press ios-glass relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white"
          >
            <Settings className="h-4 w-4" />
            {!settings.apiKey.trim() && (
              <span
                aria-label="API key not configured"
                className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#FF9F0A] ring-2 ring-[#1C1C1E]"
              />
            )}
          </button>
        </header>

        <main className="relative min-h-0 flex-1 overflow-hidden">
          <OrbActiveContext.Provider value={activeTab === "scan" && stage === "ready"}>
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
                  orbActive={activeTab === "scan" && stage === "ready"}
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
                  todaySodium={dailyTotals.sodium}
                  targets={targets}
                  lightboxOpen={lightboxOpen}
                  onLightboxChange={setLightboxOpen}
                  activeSheet={scanSheet}
                  onActiveSheetChange={setScanSheet}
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
                  targets={targets}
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
          </OrbActiveContext.Provider>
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
              className="flex items-center justify-between rounded-xl border border-white/12 bg-[#111113] px-3.5 py-2.5 text-xs text-white"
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
                className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#64D2FF]"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>
            </div>
          )}

          {activeMealsSheetList.length === 0 ? (
            <div className="flex flex-col items-center py-5 text-center">
              <EmptyBowlArt size={108} className="mb-3" />
              <h3 className="text-[16px] font-semibold tracking-[-0.02em] text-white">
                No meals logged
              </h3>
              <p className="mt-1 max-w-[230px] text-[13px] leading-[1.4] text-[#8E8E93]">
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
                surface: "rounded-2xl border border-white/10 bg-[#111113] p-3",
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
