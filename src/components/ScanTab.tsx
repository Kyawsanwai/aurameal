import { Capacitor } from "@capacitor/core";
import { BorderBeam } from "border-beam";
import {
  AlertTriangle,
  Camera,
  ChevronRight,
  ImagePlus,
  List,
  Maximize2,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { useMemo, useRef, type ChangeEvent } from "react";
import {
  MorphingLightbox,
  type LightboxImage,
} from "@/components/motion/morphing-lightbox";
import {
  SwipeableList,
  type SwipeableListItem,
} from "@/components/motion/swipeable-list";
import { Badge } from "@/components/ui/badge";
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
} from "@/types/nutrition";
import { IngredientEditDialog } from "./IngredientEditDialog";
import { IosSheet } from "./IosSheet";
import { OrbHero } from "./OrbHero";

export type ScanStage = "ready" | "staged" | "analyzing" | "results";
export type ScanSheetType = "ingredients" | "tweaks" | null;

export interface ScanTabProps {
  stage: ScanStage;
  orbActive?: boolean;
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
  todaySodium: number;
  targets: DailyTargets;
  lightboxOpen: boolean;
  onLightboxChange: (open: boolean) => void;
  activeSheet: ScanSheetType;
  onActiveSheetChange: (sheet: ScanSheetType) => void;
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
  orbActive = true,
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
  todaySodium,
  targets,
  lightboxOpen,
  onLightboxChange,
  activeSheet,
  onActiveSheetChange,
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
  const kcalRemaining = Math.max(0, Math.round(targets.calories - todayCalories));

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
        onCaptureError("Unable to open photo source. Try picking from gallery.");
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
      onCaptureError("Could not read that image file. Try a JPEG, PNG, or WebP photo.");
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
            <p className="truncate text-sm font-medium text-white">{item.name}</p>
            <p className="mt-0.5 text-[11px] text-[#8E8E93] tabular-nums">
              {formatWhole(item.grams)}g · P {formatGram(item.protein)}g · Na{" "}
              {formatWhole(item.sodium)}mg
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 text-right tabular-nums">
            <span className="text-sm font-semibold text-white">
              {formatWhole(item.calories)}
            </span>
            <span className="text-[11px] text-[#8E8E93]">kcal</span>
            <Pencil className="h-3.5 w-3.5 text-[#8E8E93]" />
          </div>
        </button>
        <button
          type="button"
          aria-label={`Remove ${item.name}`}
          onClick={() => {
            feedbackTap();
            onRemoveIngredient(item.id);
          }}
          className="ios-press rounded-lg p-1.5 text-[#8E8E93] hover:bg-[#FF453A]/15 hover:text-[#FF453A]"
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
      transform: reduce ? "scale(1)" : "scale(0.97) translateY(6px)",
    },
    animate: {
      opacity: 1,
      transform: "scale(1) translateY(0px)",
    },
    exit: {
      opacity: 0,
      transform: reduce ? "scale(1)" : "scale(0.98) translateY(-4px)",
    },
    transition,
  };

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-md flex-1 flex-col overflow-hidden px-4 pb-2 pt-1">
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
          className="mb-2 flex shrink-0 items-center gap-2 rounded-2xl border border-[#FF453A]/35 bg-[#FF453A]/12 px-3 py-2 text-xs text-[#FF8A80]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <p className="min-w-0 flex-1 truncate">{captureError}</p>
          <button
            type="button"
            onClick={() => void handleCapture("gallery")}
            className="shrink-0 font-semibold text-white underline"
          >
            Gallery
          </button>
        </div>
      )}

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <AnimatePresence initial={false}>
          {stage === "ready" && (
            <motion.div
              key="stage-ready"
              {...stageMotionProps}
              className="absolute inset-0 flex flex-col items-center justify-between py-2"
            >
              <div />
              <div data-tour="orb-scan" className="flex flex-col items-center text-center">
                <OrbHero state="idle" size={200} active={orbActive && stage === "ready"} />
                <h1 className="mt-6 text-[30px] font-semibold leading-[1.08] tracking-[-0.03em] text-white">
                  Scan Meal
                </h1>
                <p className="mt-1.5 text-[13px] text-[#8E8E93] tabular-nums">
                  {formatWhole(kcalRemaining)} kcal left ·{" "}
                  <span
                    className={
                      currentSodiumStatus === "exceeded"
                        ? "text-[#FF453A]"
                        : currentSodiumStatus === "warning"
                          ? "text-[#FF9F0A]"
                          : "text-[#34D399]"
                    }
                  >
                    {currentSodiumStatus === "exceeded"
                      ? "Na over cap"
                      : currentSodiumStatus === "warning"
                        ? "Na near cap"
                        : "Low Na"}
                  </span>
                </p>
              </div>

              <div className="grid w-full grid-cols-2 gap-3 pb-1">
                <button
                  type="button"
                  onClick={() => void handleCapture("camera")}
                  className="ios-press flex h-12 items-center justify-center gap-2 rounded-full bg-white text-[15px] font-semibold text-black shadow-[0_8px_24px_rgba(255,255,255,0.14)]"
                >
                  <Camera className="h-4 w-4" />
                  Take Photo
                </button>
                <button
                  type="button"
                  onClick={() => void handleCapture("gallery")}
                  className="ios-press ios-glass flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-medium text-white"
                >
                  <ImagePlus className="h-4 w-4" />
                  Pick Photo
                </button>
              </div>
            </motion.div>
          )}

          {(stage === "staged" || stage === "analyzing") && photo && (
            <motion.div
              key="stage-photo"
              {...stageMotionProps}
              className="absolute inset-0 flex flex-col gap-3"
            >
            <BorderBeam
              active={stage === "analyzing" && showBorderBeam}
              colorVariant="ocean"
              theme="dark"
              borderRadius={26}
              className="min-h-0 flex-1 rounded-[26px]"
            >
              <div className="relative h-full min-h-[180px] w-full overflow-hidden rounded-[26px] border border-white/12 bg-[#111113]">
                <img
                  src={photo.analysisDataUrl}
                  alt="Staged meal preview"
                  className="h-full w-full object-cover"
                />
                <div className="absolute right-3 top-3 flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Preview meal photo"
                    onClick={() => {
                      feedbackTap();
                      onLightboxChange(true);
                    }}
                    className="ios-press ios-glass flex h-9 w-9 items-center justify-center rounded-full text-white"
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
                      className="ios-press ios-glass flex h-9 w-9 items-center justify-center rounded-full text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {stage === "analyzing" && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-4 pb-4 pt-12">
                    <p className="text-[15px] font-semibold tracking-[-0.01em] text-white">
                      {retryStatus
                        ? `Retrying (${retryStatus})…`
                        : "Analyzing macros & sodium…"}
                    </p>
                    <p className="mt-0.5 text-xs text-white/70">
                      Checking sauces, oils, and electrolytes
                    </p>
                  </div>
                )}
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
                  placeholder="Optional note (e.g. half rice, extra sauce)"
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
                  className="ios-press flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-[15px] font-semibold text-black shadow-[0_8px_24px_rgba(255,255,255,0.16)]"
                >
                  <Sparkles className="h-4 w-4" />
                  Analyze Meal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  feedbackTap();
                  onCancelAnalyze();
                }}
                className="ios-press ios-glass h-12 w-full shrink-0 rounded-full text-[15px] font-medium text-white"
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
              className="absolute inset-0 flex flex-col justify-between gap-2.5"
            >
            {/* Compact Header Strip */}
            <div className="ios-card flex items-center gap-3 rounded-[20px] p-2.5">
              {photo && (
                <button
                  type="button"
                  aria-label="Inspect meal photo"
                  onClick={() => onLightboxChange(true)}
                  className="ios-press h-13 w-13 shrink-0 overflow-hidden rounded-2xl border border-white/12"
                >
                  <img
                    src={photo.analysisDataUrl}
                    alt={analysis.mealName}
                    className="h-full w-full object-cover"
                  />
                </button>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-[16px] font-semibold tracking-[-0.02em] text-white">
                    {analysis.mealName}
                  </h1>
                  <Badge
                    tone={
                      analysis.confidence === "High"
                        ? "success"
                        : analysis.confidence === "Medium"
                          ? "warning"
                          : "neutral"
                    }
                    size="sm"
                  >
                    {analysis.confidence}
                  </Badge>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <Badge
                    tone={
                      analysis.bloatRisk.level === "Low"
                        ? "success"
                        : analysis.bloatRisk.level === "Moderate"
                          ? "warning"
                          : "danger"
                    }
                    size="sm"
                    dot
                  >
                    Bloat: {analysis.bloatRisk.level}
                  </Badge>
                  <span
                    className={`rounded-full border border-white/10 bg-[#1C1C1E] px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                      analysis.bellyFatScore.score >= 7
                        ? "text-[#30D158]"
                        : analysis.bellyFatScore.score >= 4
                          ? "text-[#FF9F0A]"
                          : "text-[#FF453A]"
                    }`}
                  >
                    Fit {analysis.bellyFatScore.score}/10
                  </span>
                  {adjusted && (
                    <Badge tone="info" size="sm">
                      Adjusted
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {/* Center Hero Telemetry Readout */}
            <div className="ios-card flex flex-1 flex-col justify-center rounded-[24px] px-4 py-3">
              <div className="text-center">
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#8E8E93]">
                  Calories
                </p>
                <p className="mt-0.5 text-[42px] font-semibold leading-none tracking-[-0.04em] text-white tabular-nums">
                  <NumberTicker value={Math.round(mealTotals.calories)} duration={420} />
                  <span className="ml-1.5 text-sm font-normal tracking-normal text-[#8E8E93]">
                    kcal
                  </span>
                </p>
              </div>

              <div className="mt-4 grid grid-cols-5 gap-1 border-t border-white/8 pt-3 text-center tabular-nums">
                <div>
                  <p className="text-[10px] text-[#8E8E93]">Protein</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-[#34D399]">
                    {formatGram(mealTotals.protein)}g
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[#8E8E93]">Carbs</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-[#64D2FF]">
                    {formatGram(mealTotals.carbs)}g
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[#8E8E93]">Fat</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-[#FF9F0A]">
                    {formatGram(mealTotals.fat)}g
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[#8E8E93]">Sodium</p>
                  <p
                    className={`mt-0.5 text-[13px] font-semibold ${
                      projectedSodiumStatus === "exceeded"
                        ? "text-[#FF453A]"
                        : projectedSodiumStatus === "warning"
                          ? "text-[#FF9F0A]"
                          : "text-white"
                    }`}
                  >
                    {formatWhole(mealTotals.sodium)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[#8E8E93]">Potass.</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-[#30D158]">
                    {formatWhole(mealTotals.potassium)}
                  </p>
                </div>
              </div>
            </div>

            {/* Portion Scrubber */}
            <div className="ios-card rounded-[20px] px-4 py-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#8E8E93]">
                  Portion
                </span>
                <span className="text-sm font-semibold text-[#34D399] tabular-nums">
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
                      className={`ios-press rounded-full py-1 text-[11px] font-semibold tabular-nums transition-colors ${
                        active
                          ? "bg-white text-black"
                          : "bg-white/8 text-[#8E8E93]"
                      }`}
                    >
                      {tick}x
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sheet Drill-down Pills */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onActiveSheetChange("ingredients")}
                className="ios-press ios-card flex items-center justify-between rounded-[18px] px-3.5 py-3 text-left"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <List className="h-4 w-4 shrink-0 text-[#34D399]" />
                  <span className="truncate text-[13px] font-medium text-white">
                    Ingredients ({items.length})
                  </span>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#8E8E93]" />
              </button>

              <button
                type="button"
                onClick={() => onActiveSheetChange("tweaks")}
                className="ios-press ios-card flex items-center justify-between rounded-[18px] px-3.5 py-3 text-left"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Sparkles className="h-4 w-4 shrink-0 text-[#30D158]" />
                  <span className="truncate text-[13px] font-medium text-white">
                    Tweaks ({smartTips.length})
                  </span>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#8E8E93]" />
              </button>
            </div>

            {/* Bottom Dual Actions */}
            <div className="grid grid-cols-2 gap-3 pt-0.5">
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
                Log Meal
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
        subtitle="Tap to edit grams · swipe or tap trash to remove"
      >
        <div className="space-y-2.5">
          {adjusted && (
            <Badge tone="info" size="sm" dot>
              Adjusted from original scan
            </Badge>
          )}
          {removedIngredientName && (
            <div className="flex items-center justify-between rounded-xl border border-white/12 bg-[#111113] px-3 py-2 text-xs text-white">
              <span>{removedIngredientName} removed</span>
              <button
                type="button"
                onClick={() => {
                  feedbackTap();
                  onUndoRemoveIngredient();
                }}
                className="inline-flex items-center gap-1 font-semibold text-[#34D399]"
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
                surface: "rounded-2xl border border-white/10 bg-[#111113] px-3.5 py-3",
              }}
            />
          ) : (
            <div className="rounded-2xl border border-dashed border-white/15 bg-[#111113] p-5 text-center text-xs text-[#8E8E93]">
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
        title="Smart Tweaks"
        subtitle={
          analysis
            ? `${analysis.bloatRisk.reason} · ${analysis.bellyFatScore.reason}`
            : undefined
        }
      >
        {smartTips.length > 0 ? (
          <TipsPanel title="Actionable tweaks" tips={smartTips} className="w-full" />
        ) : (
          <p className="text-sm text-[#8E8E93]">No tweaks returned for this meal.</p>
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
