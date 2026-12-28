import { CalendarDays, Camera, Check, Settings, Undo2, AlertCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ThinkingOrb } from "thinking-orbs";
import {
  DynamicIsland,
  DynamicIslandView,
} from "@/components/motion/dynamic-island";
import {
  ExpandableTabs,
  type ExpandableTabsItem,
} from "@/components/motion/expandable-tabs";
import { GuidedTour } from "@/components/GuidedTour";
import { OnboardingFlow } from "@/components/OnboardingFlow";
import { ScanTab, type ScanStage } from "@/components/ScanTab";
import { SettingsDialog } from "@/components/SettingsDialog";
import { TodayTab } from "@/components/TodayTab";
import { analyzeMealWithGemini, GeminiError } from "@/lib/gemini";
import type { ProcessedPhoto } from "@/lib/image";
import {
  configureStatusBar,
  hapticSuccess,
  registerAppResumeHandler,
  registerBackButtonHandler,
} from "@/lib/native";
import {
  computeDailyTotals,
  computeMealTotals,
  formatWhole,
  getSodiumStatus,
  scaleIngredient,
} from "@/lib/nutrition";
import {
  addMealLog,
  deleteMealLog,
  getLocalDateKey,
  loadLogs,
  loadSettings,
  loadTargets,
  restoreMealLog,
  saveSettings,
  saveTargets,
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

type ActiveTab = "scan" | "today";

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [targets, setTargets] = useState<DailyTargets>(DEFAULT_TARGETS);
  const [dateKey, setDateKey] = useState(() => getLocalDateKey());
  const [meals, setMeals] = useState<LoggedMeal[]>([]);
  const [editingIngredient, setEditingIngredient] = useState<IngredientItem | null>(null);

  const [onboardingStep, setOnboardingStep] = useState<0 | 1 | 2>(0);
  const [replayingOnboarding, setReplayingOnboarding] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("scan");

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusApiKey, setFocusApiKey] = useState(false);
  const [apiKeyHint, setApiKeyHint] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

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
    meal: LoggedMeal;
    index: number;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const ingredientUndoTimer = useRef<number | null>(null);
  const mealUndoTimer = useRef<number | null>(null);
  const islandBannerTimer = useRef<number | null>(null);

  const showOnboarding = !settings.onboardingCompleted || replayingOnboarding;

  // Hydrate persisted state on launch
  useEffect(() => {
    void configureStatusBar();
    let mounted = true;
    void (async () => {
      const [loadedSettings, loadedTargets, loadedLogs] = await Promise.all([
        loadSettings(),
        loadTargets(),
        loadLogs(dateKey),
      ]);
      if (!mounted) return;
      setSettings(loadedSettings);
      setTargets(loadedTargets);
      setMeals(loadedLogs);
      if (loadedSettings.onboardingCompleted && !loadedSettings.tourCompleted) {
        setTourOpen(true);
      }
      setHydrated(true);
    })();
    return () => {
      mounted = false;
    };
  }, [dateKey]);

  const dateKeyRef = useRef(dateKey);
  dateKeyRef.current = dateKey;

  // Refresh dateKey and reload logs when app resumes past local midnight
  useEffect(() => {
    let cleanup: (() => void) | null = null;
    void registerAppResumeHandler(() => {
      const nextKey = getLocalDateKey();
      if (nextKey !== dateKeyRef.current) {
        dateKeyRef.current = nextKey;
        setDateKey(nextKey);
        void loadLogs(nextKey).then((loaded) => setMeals(loaded));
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
    } catch (err) {
      if (err instanceof GeminiError && err.code === "aborted") {
        return;
      }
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
  }, [contextTags, flashIsland, note, photo, settings.apiKey, settings.model]);

  const handleEditIngredient = useCallback((itemId: string, nextGrams: number) => {
    setItems((prev) => prev.map((it) => (it.id === itemId ? scaleIngredient(it, nextGrams) : it)));
    setAdjusted(true);
  }, []);

  const handleRemoveIngredient = useCallback(
    (itemId: string) => {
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
    },
    [],
  );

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
    setLightboxOpen(false);
    setRemovedIngredient(null);
    setCaptureError(null);
  }, []);

  const handleLogMeal = useCallback(async () => {
    if (!analysis || !photo) return;
    const totals = computeMealTotals(items, analysis.rawTotals, portion, usedRawFallback);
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
    const next = await addMealLog(dateKey, meal);
    setMeals(next);
    void hapticSuccess();
    flashIsland("logged", `Logged ${meal.mealName}`);
    handleRescan();
  }, [
    adjusted,
    analysis,
    contextTags,
    dateKey,
    flashIsland,
    handleRescan,
    items,
    note,
    photo,
    portion,
    usedRawFallback,
  ]);

  const handleDeleteMeal = useCallback(
    async (mealId: string) => {
      const index = meals.findIndex((m) => m.id === mealId);
      if (index === -1) return;
      const removed = meals[index];
      const next = await deleteMealLog(dateKey, mealId);
      setMeals(next);
      if (mealUndoTimer.current) window.clearTimeout(mealUndoTimer.current);
      setDeletedMealUndo({ meal: removed, index });
      mealUndoTimer.current = window.setTimeout(() => setDeletedMealUndo(null), 5000);
    },
    [dateKey, meals],
  );

  const handleUndoDeleteMeal = useCallback(async () => {
    if (!deletedMealUndo) return;
    if (mealUndoTimer.current) window.clearTimeout(mealUndoTimer.current);
    const next = await restoreMealLog(dateKey, deletedMealUndo.meal, deletedMealUndo.index);
    setMeals(next);
    setDeletedMealUndo(null);
  }, [dateKey, deletedMealUndo]);

  // Android hardware Back button priority stack
  useEffect(() => {
    let cleanup: (() => void) | null = null;
    void registerBackButtonHandler(() => {
      if (showOnboarding) {
        if (onboardingStep > 0) {
          setOnboardingStep((s) => (s - 1) as 0 | 1 | 2);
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
      if (lightboxOpen) {
        setLightboxOpen(false);
        return true;
      }
      if (activeTab === "today") {
        setActiveTab("scan");
        return true;
      }
      if (stage === "analyzing") {
        handleCancelAnalyze();
        return true;
      }
      if (stage === "results") {
        setEditingIngredient(null);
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
    lightboxOpen,
    onboardingStep,
    photo,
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

  const navItems: ExpandableTabsItem[] = [
    {
      id: "scan",
      label: "Scan",
      icon: <Camera className="h-4 w-4" />,
      content: <span className="sr-only">Scan tab</span>,
    },
    {
      id: "today",
      label: "Today",
      icon: <CalendarDays className="h-4 w-4" />,
      content: <span className="sr-only">Today tab</span>,
    },
  ];

  if (!hydrated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090A0F] text-[#8F96A8]">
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
    <div
      className="relative flex min-h-screen flex-col bg-[#090A0F] text-[#F4F5F7]"
      style={{
        paddingTop: "var(--sat)",
        paddingBottom: "var(--sab)",
      }}
    >
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-[#090A0F]/85 px-4 py-3 backdrop-blur">
        <div className="w-10 shrink-0" aria-hidden="true" />
        <div data-tour="dynamic-island" className="flex justify-center">
          <DynamicIsland
            view={islandView}
            compact={
              <div className="flex items-center gap-2 whitespace-nowrap tabular-nums">
                <span
                  className={`h-2 w-2 rounded-full ${
                    sodiumStatus === "exceeded"
                      ? "bg-[#F43F5E]"
                      : sodiumStatus === "warning"
                        ? "bg-[#F59E0B]"
                        : "bg-[#34D399]"
                  }`}
                />
                <span>{formatWhole(kcalRemaining)} left</span>
                <span className="opacity-50">·</span>
                <span>{formatWhole(dailyTotals.sodium)}mg Na</span>
              </div>
            }
            className="border border-white/15 bg-[#12141D] text-[#F4F5F7] shadow-black/50"
          >
            <DynamicIslandView id="analyzing" className="px-4 py-2">
              <div className="flex items-center gap-2.5 text-xs font-medium text-[#F4F5F7]">
                {showThinkingOrb ? (
                  <ThinkingOrb state="working" size={20} theme="dark" color="#38BDF8" />
                ) : (
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#38BDF8]" />
                )}
                <span>
                  {retryStatus ? `Retrying ${retryStatus}…` : "Scanning meal…"}
                </span>
              </div>
            </DynamicIslandView>
            <DynamicIslandView id="logged" className="px-4 py-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#34D399]">
                <Check className="h-3.5 w-3.5" />
                <span className="max-w-[200px] truncate">{islandBanner?.text}</span>
              </div>
            </DynamicIslandView>
            <DynamicIslandView id="error" className="px-4 py-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#FB7185]">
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
            setFocusApiKey(false);
            setApiKeyHint(null);
            setSettingsOpen(true);
          }}
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#12141D] text-[#F4F5F7] transition hover:bg-[#181B27]"
        >
          <Settings className="h-4 w-4" />
          {!settings.apiKey.trim() && (
            <span
              aria-label="API key not configured"
              className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#F59E0B] ring-2 ring-[#12141D]"
            />
          )}
        </button>
      </header>

      <main className="flex-1 overflow-y-auto">
        {activeTab === "scan" ? (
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
            todaySodium={dailyTotals.sodium}
            targets={targets}
            lightboxOpen={lightboxOpen}
            onLightboxChange={setLightboxOpen}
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
        ) : (
          <TodayTab
            meals={meals}
            targets={targets}
            onDeleteMeal={(id) => void handleDeleteMeal(id)}
            onGoToScan={() => setActiveTab("scan")}
          />
        )}
      </main>

      {deletedMealUndo && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-20 z-40 mx-auto flex max-w-md items-center justify-between rounded-xl border border-white/15 bg-[#181B27] px-4 py-2.5 text-xs text-[#F4F5F7] shadow-xl"
        >
          <span className="truncate pr-2">Deleted {deletedMealUndo.meal.mealName}</span>
          <button
            type="button"
            onClick={() => void handleUndoDeleteMeal()}
            className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#38BDF8]"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo
          </button>
        </div>
      )}

      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4 pointer-events-none"
        style={{ paddingBottom: "var(--sab)" }}
      >
        <div data-tour="nav-tabs" className="pointer-events-auto">
          <ExpandableTabs
            items={navItems}
            value={activeTab}
            onValueChange={(id) => {
              if (id === "scan" || id === "today") {
                setActiveTab(id);
              }
            }}
            classNames={{
              root: "h-[54px] max-h-[54px] min-w-[196px] border-white/15 bg-[#12141D]/95 shadow-2xl shadow-black/60 backdrop-blur",
              panel: "pointer-events-none h-0 overflow-hidden p-0",
              bar: "justify-center gap-2",
              pill: "bg-sky-500/20",
              activeTab: "text-[#38BDF8]",
            }}
          />
        </div>
      </nav>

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
