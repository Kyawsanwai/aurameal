import { Capacitor } from "@capacitor/core";
import { BorderBeam } from "border-beam";
import {
  AlertTriangle,
  Camera,
  ChevronRight,
  Droplets,
  ImagePlus,
  List,
  Maximize2,
  Pencil,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useMemo, useRef, type ChangeEvent } from "react";
import {
  MorphingLightbox,
  type LightboxImage,
} from "@/components/motion/morphing-lightbox";
import {
  SwipeableList,
  type SwipeableListItem,
} from "@/components/motion/swipeable-list";
import { Button } from "@/components/ui/button";
import { NumberTicker } from "@/components/ui/number-ticker";
import { TextField } from "@/components/ui/text-field";
import { TipsPanel, type Tip } from "@/components/ui/tips-panel";
import { ToggleGroup } from "@/components/ui/toggle-group";
import { feedbackSelect, feedbackTap } from "@/lib/feedback";
import {
  captureMealPhoto,
  PhotoCaptureError,
  processImageFile,
  type ProcessedPhoto,
} from "@/lib/image";
import {
  computeMealTotals,
  formatGram,
  formatWhole,
  getSodiumStatus,
} from "@/lib/nutrition";
import {
  CONTEXT_TAGS,
  type ContextTag,
  type DailyTargets,
  type IngredientItem,
  type MealAnalysis,
  type StreakStats,
} from "@/types/nutrition";
import { IngredientEditDialog } from "./IngredientEditDialog";
import { IosSheet } from "./IosSheet";
import { ScanningOverlay } from "./ScanningOverlay";
import { SculptHero, type HeroDayDot } from "./SculptHero";

export type ScanStage = "ready" | "staged" | "analyzing" | "results";
export type ScanSheetType = "ingredients" | "tweaks" | null;

export interface ScanTabProps {
  stage: ScanStage;
  photo: ProcessedPhoto | null;
  contextTags: ContextTag[];
  note: string;
  analysis: MealAnalysis | null;
  items: IngredientItem[];
  usedRawFallback: boolean;
  portion: number;
  adjusted: boolean;
  retryStatus: string | null;
  showBorderBeam: boolean;
  captureError: string | null;
  todayCalories: number;
  todayProtein: number;
  todaySodium: number;
  todayWaterMl: number;
  targets: DailyTargets;
  streak?: StreakStats;
  recentDays?: HeroDayDot[];
  streakPulseKey?: number;
  lightboxOpen: boolean;
  onLightboxChange: (open: boolean) => void;
  activeSheet: ScanSheetType;
  onActiveSheetChange: (sheet: ScanSheetType) => void;
  onAddWater: (amountMl: number) => void;
  onOpenWaterSheet: () => void;
  onPhotoSelected: (photo: ProcessedPhoto) => void;
  onCaptureError: (message: string | null) => void;
  onDiscardPhoto: () => void;
  onContextTagsChange: (tags: ContextTag[]) => void;
  onNoteChange: (note: string) => void;
  onAnalyze: () => void;
  onCancelAnalyze: () => void;
  onPortionChange: (next: number) => void;
  editingItem: IngredientItem | null;
  onEditingItemChange: (item: IngredientItem | null) => void;
  onEditIngredient: (itemId: string, nextGrams: number) => void;
  onRemoveIngredient: (itemId: string) => void;
  onUndoRemoveIngredient: () => void;
  removedIngredientName: string | null;
  onRescan: () => void;
  onLogMeal: () => void;
}

const PORTION_TICKS = [0.5, 1, 1.5, 2];

export function ScanTab({
  stage,
  photo,
  contextTags,
  note,
  analysis,
  items,
  usedRawFallback,
  portion,
  adjusted,
  retryStatus,
  showBorderBeam,
  captureError,
  todayCalories,
  todayProtein,
  todaySodium,
  todayWaterMl,
  targets,
  streak,
  recentDays,
  streakPulseKey = 0,
  lightboxOpen,
  onLightboxChange,
  activeSheet,
  onActiveSheetChange,
  onAddWater,
  onOpenWaterSheet,
  onPhotoSelected,
  onCaptureError,
  onDiscardPhoto,
  onContextTagsChange,
  onNoteChange,
  onAnalyze,
  onCancelAnalyze,
  onPortionChange,
  editingItem,
  onEditingItemChange,
  onEditIngredient,
  onRemoveIngredient,
  onUndoRemoveIngredient,
  removedIngredientName,
  onRescan,
  onLogMeal,
}: ScanTabProps) {
  const reduce = useReducedMotion();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const mealTotals = useMemo(() => {
    if (!analysis) return null;
    return computeMealTotals(items, analysis.rawTotals, portion, usedRawFallback);
  }, [analysis, items, portion, usedRawFallback]);

  const projectedSodiumStatus = mealTotals
    ? getSodiumStatus(todaySodium + mealTotals.sodium, targets.sodium)
    : "ok";
  const currentSodiumStatus = getSodiumStatus(todaySodium, targets.sodium);

  const canLogMeal =
    analysis !== null && (items.length > 0 || usedRawFallback) && mealTotals !== null;

  const lightboxImages: LightboxImage[] = photo
    ? [
        {
          id: "staged-photo",
          src: photo.analysisDataUrl,
          alt: analysis?.mealName ?? "Captured meal",
          width: photo.width || 1024,
          height: photo.height || 768,
          caption: analysis?.mealName ?? "Meal photo",
        },
      ]
    : [];

  const handleCapture = async (source: "camera" | "gallery") => {
    feedbackTap();
    onCaptureError(null);
    if (!Capacitor.isNativePlatform()) {
      if (source === "camera") cameraInputRef.current?.click();
      else fileInputRef.current?.click();
      return;
    }
    try {
      const processed = await captureMealPhoto(source);
      if (processed) onPhotoSelected(processed);
    } catch (err) {
      if (err instanceof PhotoCaptureError) {
        onCaptureError(err.message);
      } else {
        onCaptureError("Could not open camera. Pick a photo from gallery instead.");
      }
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    onCaptureError(null);
    try {
      const processed = await processImageFile(file);
      onPhotoSelected(processed);
    } catch {
      onCaptureError("Could not read that image. Choose a JPEG, PNG, or WebP photo.");
    }
  };

  const ingredientRows: SwipeableListItem[] = items.map((item) => ({
    id: item.id,
    rightActions: [
      {
        id: "delete",
        label: `Delete ${item.name}`,
        icon: <Trash2 className="h-4 w-4" />,
        tone: "danger",
        onClick: () => {
          feedbackTap();
          onRemoveIngredient(item.id);
        },
      },
    ],
    content: (
      <div className="flex w-full items-center justify-between gap-2">
        <button
          type="button"
          aria-label={`Edit ${item.name}`}
          onClick={() => {
            feedbackTap();
            onEditingItemChange(item);
          }}
          className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
        >
          <div className="min-w-0">
            <p className="truncate text-[14px] font-medium text-[#181512]">{item.name}</p>
            <p className="mt-0.5 text-[12px] text-[#5C554F] tabular-nums">
              {formatWhole(item.grams)}g · P {formatGram(item.protein)}g · Na{" "}
              {formatWhole(item.sodium)} mg
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 text-right tabular-nums">
            <span className="text-[14px] font-semibold text-[#181512]">
              {formatWhole(item.calories)}
            </span>
            <span className="text-[11.5px] text-[#787068]">kcal</span>
            <Pencil className="h-3.5 w-3.5 text-[#787068]" />
          </div>
        </button>
        <button
          type="button"
          aria-label={`Remove ${item.name}`}
          onClick={() => {
            feedbackTap();
            onRemoveIngredient(item.id);
          }}
          className="ios-press rounded-lg p-1.5 text-[#787068] hover:bg-[#F9E4E4] hover:text-[#C43E3E]"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    ),
  }));

  const smartTips: Tip[] = (analysis?.smartTweaks ?? []).map((tweak, i) => ({
    id: `tweak-${i}`,
    title: `Tweak ${i + 1}`,
    description: tweak,
    action: "Got it",
    doneLabel: "Applied",
    primary: i === 0,
  }));

  const transition = {
    duration: reduce ? 0.1 : 0.2,
    ease: [0.23, 1, 0.32, 1] as const,
  };

  const stageMotionProps = {
    initial: {
      opacity: 0,
      transform: reduce ? "scale(1)" : "scale(0.98) translateY(5px)",
    },
    animate: {
      opacity: 1,
      transform: "scale(1) translateY(0px)",
    },
    exit: {
      opacity: 0,
      transform: reduce ? "scale(1)" : "scale(0.99) translateY(-4px)",
    },
    transition,
  };

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-md flex-1 flex-col pt-1">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Upload meal photo"
        className="sr-only"
        onChange={handleFileChange}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label="Capture meal photo"
        className="sr-only"
        onChange={handleFileChange}
      />

      {captureError && (
        <div
          role="alert"
          className="mx-4 mb-2 flex shrink-0 items-center gap-2 rounded-xl border border-[#C43E3E]/25 bg-[#F9E4E4] px-3 py-2 text-[12px] text-[#8F2424]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <p className="min-w-0 flex-1 truncate">{captureError}</p>
          <button
            type="button"
            onClick={() => void handleCapture("gallery")}
            className="shrink-0 font-semibold text-[#181512] underline"
          >
            Gallery
          </button>
        </div>
      )}

      <div className="relative min-h-0 flex-1">
        <AnimatePresence initial={false}>
          {stage === "ready" && (
            <motion.div
              key="stage-ready"
              {...stageMotionProps}
              className="absolute inset-0 flex flex-col justify-between gap-3 px-4 pb-5 pt-1"
            >
              <div data-tour="orb-scan" className="my-auto w-full">
                <SculptHero
                  variant="scan"
                  calories={todayCalories}
                  calorieGoal={targets.calories}
                  protein={todayProtein}
                  proteinGoal={targets.protein}
                  sodium={todaySodium}
                  sodiumGoal={targets.sodium}
                  waterMl={todayWaterMl}
                  waterGoalMl={targets.waterMl}
                  sodiumStatus={currentSodiumStatus}
                  streak={streak}
                  recentDays={recentDays}
                  streakPulseKey={streakPulseKey}
                  onOpenWaterSheet={onOpenWaterSheet}
                />
              </div>

              <div className="w-full space-y-2.5">
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => onAddWater(250)}
                    className="ios-press inline-flex items-center gap-1.5 rounded-full border border-[#181512]/10 bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-[#181512] tabular-nums shadow-xs"
                  >
                    <Droplets className="h-3.5 w-3.5 text-[#2577A8]" />
                    +250 ml water
                  </button>
                </div>
                <div className="grid w-full grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleCapture("camera")}
                    className="ios-press flex h-12 items-center justify-center gap-2 rounded-full bg-[#181512] text-[15px] font-medium text-[#FAF8F5]"
                  >
                    <Camera className="h-4 w-4 text-[#FAF8F5]/85" />
                    Take photo
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCapture("gallery")}
                    className="ios-press ios-glass flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-medium text-[#181512]"
                  >
                    <ImagePlus className="h-4 w-4 text-[#5C554F]" />
                    Pick photo
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {(stage === "staged" || stage === "analyzing") && photo && (
            <motion.div
              key="stage-photo"
              {...stageMotionProps}
              className="absolute inset-0 flex flex-col gap-3 px-4 pb-5 pt-1"
            >
              <BorderBeam
                active={stage === "analyzing" && showBorderBeam}
                colorVariant="sunset"
                theme="light"
                borderRadius={22}
                className="min-h-0 flex-1 rounded-[22px]"
              >
                <div className="relative h-full min-h-[180px] w-full overflow-hidden rounded-[22px] border border-[#181512]/10 bg-white shadow-sm">
                  <img
                    src={photo.analysisDataUrl}
                    alt="Staged meal preview"
                    className={`h-full w-full object-cover transition-[filter] duration-300 ${
                      stage === "analyzing" ? "grayscale-[0.75] brightness-90" : ""
                    }`}
                  />
                  {stage === "analyzing" && (
                    <ScanningOverlay
                      photoSrc={photo.analysisDataUrl}
                      retryStatus={retryStatus}
                    />
                  )}
                  <div className="absolute right-3 top-3 z-30 flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Preview meal photo"
                      onClick={() => {
                        feedbackTap();
                        onLightboxChange(true);
                      }}
                      className="ios-press ios-glass flex h-9 w-9 items-center justify-center rounded-full text-[#181512]"
                    >
                      <Maximize2 className="h-4 w-4" />
                    </button>
                    {stage === "staged" && (
                      <button
                        type="button"
                        aria-label="Discard photo"
                        onClick={() => {
                          feedbackTap();
                          onDiscardPhoto();
                        }}
                        className="ios-press ios-glass flex h-9 w-9 items-center justify-center rounded-full text-[#181512]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </BorderBeam>

              {stage === "staged" ? (
                <div className="shrink-0 space-y-2.5">
                  <div className="scrollbar-hide flex overflow-x-auto pb-0.5">
                    <ToggleGroup
                      type="multiple"
                      variant="buttons"
                      size="sm"
                      aria-label="Meal context modifiers"
                      items={CONTEXT_TAGS.map((tag) => ({ value: tag, label: tag }))}
                      value={contextTags}
                      onChange={(next) => {
                        feedbackSelect();
                        onContextTagsChange(next as ContextTag[]);
                      }}
                      className="flex-nowrap"
                    />
                  </div>
                  <TextField
                    placeholder="Add a note (e.g. half rice, extra sauce)"
                    value={note}
                    onChange={(e) => onNoteChange(e.target.value)}
                    aria-label="Optional meal note"
                    size="md"
                    clearable
                  />
                  <button
                    type="button"
                    onClick={() => {
                      feedbackTap();
                      onAnalyze();
                    }}
                    className="ios-press flex h-12 w-full items-center justify-center rounded-full bg-[#181512] text-[15px] font-medium text-[#FAF8F5]"
                  >
                    Analyze meal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    feedbackTap();
                    onCancelAnalyze();
                  }}
                  className="ios-press ios-glass h-12 w-full shrink-0 rounded-full text-[15px] font-medium text-[#181512]"
                >
                  Cancel
                </button>
              )}
            </motion.div>
          )}

          {stage === "results" && analysis && mealTotals && (
            <motion.div
              key="stage-results"
              {...stageMotionProps}
              className="absolute inset-0 flex flex-col justify-between gap-2.5 px-4 pb-5 pt-1"
            >
              {/* Compact Meal Header Strip */}
              <div className="ios-card flex items-center gap-3 rounded-[18px] p-2.5">
                {photo && (
                  <button
                    type="button"
                    aria-label="Inspect meal photo"
                    onClick={() => onLightboxChange(true)}
                    className="ios-press h-13 w-13 shrink-0 overflow-hidden rounded-xl border border-[#181512]/10"
                  >
                    <img
                      src={photo.analysisDataUrl}
                      alt={analysis.mealName}
                      className="h-full w-full object-cover"
                    />
                  </button>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h1 className="truncate text-[16px] font-semibold tracking-[-0.02em] text-[#181512]">
                      {analysis.mealName}
                    </h1>
                    <span className="shrink-0 text-[11.5px] font-medium text-[#787068]">
                      {analysis.confidence}
                    </span>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-[#5C554F] tabular-nums">
                    <span
                      className={
                        analysis.bloatRisk.level === "Low"
                          ? "font-medium text-[#2E6B47]"
                          : analysis.bloatRisk.level === "Moderate"
                            ? "font-medium text-[#9A5E14]"
                            : "font-medium text-[#C43E3E]"
                      }
                    >
                      Bloat: {analysis.bloatRisk.level}
                    </span>
                    <span className="text-[#181512]/25">·</span>
                    <span className="font-medium text-[#181512]">
                      Fit {analysis.bellyFatScore.score}/10
                    </span>
                    {adjusted && (
                      <>
                        <span className="text-[#181512]/25">·</span>
                        <span className="font-medium text-[#D95D39]">Adjusted</span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Center Hero Readout + 5-Column Hairline Ledger */}
              <div className="ios-card flex flex-1 flex-col justify-center rounded-[22px] px-4 py-3">
                <div className="text-center">
                  <p className="text-[12px] font-medium text-[#5C554F]">Calories</p>
                  <p className="mt-1 text-[44px] font-semibold leading-none tracking-[-0.04em] text-[#181512] tabular-nums">
                    <NumberTicker value={Math.round(mealTotals.calories)} duration={360} />
                    <span className="ml-1.5 text-[14px] font-normal tracking-normal text-[#787068]">
                      kcal
                    </span>
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-5 divide-x divide-[#181512]/8 border-t border-[#181512]/8 pt-3 text-center tabular-nums">
                  <div className="px-0.5">
                    <p className="text-[11px] text-[#787068]">Protein</p>
                    <p className="mt-0.5 text-[13px] font-semibold text-[#2D3640]">
                      {formatGram(mealTotals.protein)}g
                    </p>
                  </div>
                  <div className="px-0.5">
                    <p className="text-[11px] text-[#787068]">Carbs</p>
                    <p className="mt-0.5 text-[13px] font-semibold text-[#3F7D58]">
                      {formatGram(mealTotals.carbs)}g
                    </p>
                  </div>
                  <div className="px-0.5">
                    <p className="text-[11px] text-[#787068]">Fat</p>
                    <p className="mt-0.5 text-[13px] font-semibold text-[#B5721E]">
                      {formatGram(mealTotals.fat)}g
                    </p>
                  </div>
                  <div className="px-0.5">
                    <p className="text-[11px] text-[#787068]">Sodium</p>
                    <p
                      className={`mt-0.5 text-[13px] font-semibold ${
                        projectedSodiumStatus === "exceeded"
                          ? "text-[#C43E3E]"
                          : projectedSodiumStatus === "warning"
                            ? "text-[#9A5E14]"
                            : "text-[#181512]"
                      }`}
                    >
                      {formatWhole(mealTotals.sodium)}
                    </p>
                  </div>
                  <div className="px-0.5">
                    <p className="text-[11px] text-[#787068]">Potass.</p>
                    <p className="mt-0.5 text-[13px] font-semibold text-[#3F7D58]">
                      {formatWhole(mealTotals.potassium)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Portion Scrubber */}
              <div className="ios-card rounded-[18px] px-4 py-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[12px] font-medium text-[#5C554F]">Portion</span>
                  <span className="text-[13.5px] font-semibold text-[#181512] tabular-nums">
                    {portion.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Portion multiplier"
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={portion}
                  onChange={(e) => {
                    onPortionChange(Number(e.target.value));
                    feedbackSelect();
                  }}
                  className="portion-slider"
                />
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {PORTION_TICKS.map((tick) => {
                    const active = Math.abs(portion - tick) < 0.01;
                    return (
                      <button
                        key={tick}
                        type="button"
                        onClick={() => {
                          onPortionChange(tick);
                          feedbackSelect();
                        }}
                        className={`ios-press rounded-full py-1 text-[11.5px] font-medium tabular-nums transition-colors ${
                          active
                            ? "bg-[#181512] text-[#FAF8F5]"
                            : "bg-[#EFEAE2] text-[#5C554F]"
                        }`}
                      >
                        {tick}x
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sheet Drill-down Row */}
              <div className="ios-card grid grid-cols-2 divide-x divide-[#181512]/8 overflow-hidden rounded-[18px]">
                <button
                  type="button"
                  onClick={() => onActiveSheetChange("ingredients")}
                  className="ios-press flex items-center justify-between px-3.5 py-3 text-left"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <List className="h-4 w-4 shrink-0 text-[#5C554F]" />
                    <span className="truncate text-[13px] font-medium text-[#181512]">
                      Ingredients ({items.length})
                    </span>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#787068]" />
                </button>

                <button
                  type="button"
                  onClick={() => onActiveSheetChange("tweaks")}
                  className="ios-press flex items-center justify-between px-3.5 py-3 text-left"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#5C554F]" />
                    <span className="truncate text-[13px] font-medium text-[#181512]">
                      Tweaks ({smartTips.length})
                    </span>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#787068]" />
                </button>
              </div>

              {/* Bottom Dual Actions */}
              <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                <Button
                  variant="secondary"
                  size="lg"
                  icon={<RotateCcw className="h-4 w-4" />}
                  onClick={() => {
                    feedbackTap();
                    onRescan();
                  }}
                  className="ios-press w-full rounded-full"
                >
                  Rescan
                </Button>
                <Button
                  variant="primary"
                  size="lg"
                  disabled={!canLogMeal}
                  onClick={onLogMeal}
                  className="ios-press w-full rounded-full"
                >
                  Log meal
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Ingredients Sheet */}
      <IosSheet
        open={stage === "results" && activeSheet === "ingredients"}
        onOpenChange={(open) => onActiveSheetChange(open ? "ingredients" : null)}
        title="Ingredients"
        subtitle="Tap to edit weight · swipe or tap trash to remove"
      >
        <div className="space-y-2.5">
          {adjusted && (
            <p className="text-[12px] font-medium text-[#D95D39]">
              Adjusted from original scan
            </p>
          )}
          {removedIngredientName && (
            <div className="flex items-center justify-between rounded-xl border border-[#181512]/10 bg-white px-3 py-2 text-[12.5px] text-[#181512]">
              <span>{removedIngredientName} removed</span>
              <button
                type="button"
                onClick={() => {
                  feedbackTap();
                  onUndoRemoveIngredient();
                }}
                className="inline-flex items-center gap-1 font-semibold text-[#D95D39]"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>
            </div>
          )}
          {items.length > 0 ? (
            <SwipeableList
              items={ingredientRows}
              className="space-y-2"
              classNames={{
                surface: "rounded-2xl border border-[#181512]/8 bg-white px-3.5 py-3",
              }}
            />
          ) : (
            <div className="rounded-2xl border border-dashed border-[#181512]/16 bg-white p-5 text-center text-[12.5px] text-[#5C554F]">
              {usedRawFallback
                ? "No itemized ingredients returned — using meal totals estimate."
                : "All ingredients removed. Undo above or rescan to log this meal."}
            </div>
          )}
        </div>
      </IosSheet>

      {/* Smart Tweaks Sheet */}
      <IosSheet
        open={stage === "results" && activeSheet === "tweaks"}
        onOpenChange={(open) => onActiveSheetChange(open ? "tweaks" : null)}
        title="Smart tweaks"
        subtitle={
          analysis
            ? `${analysis.bloatRisk.reason} · ${analysis.bellyFatScore.reason}`
            : undefined
        }
      >
        {smartTips.length > 0 ? (
          <TipsPanel title="Actionable tweaks" tips={smartTips} className="w-full" />
        ) : (
          <p className="text-sm text-[#5C554F]">No tweaks returned for this meal.</p>
        )}
      </IosSheet>

      {stage === "results" && (
        <IngredientEditDialog
          item={editingItem}
          onOpenChange={(open) => {
            if (!open) onEditingItemChange(null);
          }}
          onSave={onEditIngredient}
        />
      )}

      {photo && (
        <MorphingLightbox
          images={lightboxImages}
          value={lightboxOpen ? "staged-photo" : null}
          onValueChange={(id) => onLightboxChange(id !== null)}
          className="hidden"
        />
      )}
    </div>
  );
}
