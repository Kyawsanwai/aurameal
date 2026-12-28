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
  Sparkles,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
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
  type StreakStats,
} from "@/types/nutrition";
import { IngredientEditDialog } from "./IngredientEditDialog";
import { IosSheet } from "./IosSheet";
import { SculptHero } from "./SculptHero";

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
  todaySodium: number;
  todayWaterMl: number;
  targets: DailyTargets;
  streak?: StreakStats;
  streakCelebrateKey?: number;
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
const SCAN_PHASES = [
  "Detecting ingredients…",
  "Estimating calories…",
  "Checking sodium & bloat…",
  "Balancing potassium…",
] as const;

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
  todaySodium,
  todayWaterMl,
  targets,
  streak,
  streakCelebrateKey = 0,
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
  const [scanPhaseIdx, setScanPhaseIdx] = useState(0);

  useEffect(() => {
    if (stage !== "analyzing") {
      setScanPhaseIdx(0);
      return;
    }
    const id = window.setInterval(() => {
      setScanPhaseIdx((idx) => (idx + 1) % SCAN_PHASES.length);
    }, 1350);
    return () => window.clearInterval(id);
  }, [stage]);

  const mealTotals = useMemo(() => {
    if (!analysis) return null;
    return computeMealTotals(items, analysis.rawTotals, portion, usedRawFallback);
  }, [analysis, items, portion, usedRawFallback]);

  const projectedSodiumStatus = mealTotals
    ? getSodiumStatus(todaySodium + mealTotals.sodium, targets.sodium)
    : "ok";
  const currentSodiumStatus = getSodiumStatus(todaySodium, targets.sodium);
  const kcalRemaining = Math.max(0, Math.round(targets.calories - todayCalories));
  const waterPct =
    targets.waterMl > 0 ? Math.min(100, Math.round((todayWaterMl / targets.waterMl) * 100)) : 0;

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
            <p className="truncate text-sm font-medium text-[#2B2320]">{item.name}</p>
            <p className="mt-0.5 text-[11px] text-[#7D716B] tabular-nums">
              {formatWhole(item.grams)}g · P {formatGram(item.protein)}g · Na{" "}
              {formatWhole(item.sodium)}mg
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 text-right tabular-nums">
            <span className="text-sm font-semibold text-[#2B2320]">
              {formatWhole(item.calories)}
            </span>
            <span className="text-[11px] text-[#7D716B]">kcal</span>
            <Pencil className="h-3.5 w-3.5 text-[#7D716B]" />
          </div>
        </button>
        <button
          type="button"
          aria-label={`Remove ${item.name}`}
          onClick={() => {
            feedbackTap();
            onRemoveIngredient(item.id);
          }}
          className="ios-press rounded-lg p-1.5 text-[#7D716B] hover:bg-[#FFE8EA] hover:text-[#DC545B]"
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
          className="mb-2 flex shrink-0 items-center gap-2 rounded-2xl border border-[#F9C1C5] bg-[#FFE8EA] px-3 py-2 text-xs text-[#A83037]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <p className="min-w-0 flex-1 truncate">{captureError}</p>
          <button
            type="button"
            onClick={() => void handleCapture("gallery")}
            className="shrink-0 font-semibold text-[#2B2320] underline"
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
                <SculptHero
                  variant="scan"
                  calories={todayCalories}
                  calorieGoal={targets.calories}
                  waterMl={todayWaterMl}
                  waterGoalMl={targets.waterMl}
                  sodiumStatus={currentSodiumStatus}
                  streak={streak}
                  celebrateKey={streakCelebrateKey}
                />
                <h1 className="mt-5 text-[28px] font-semibold leading-[1.08] tracking-[-0.03em] text-[#2B2320]">
                  Scan Meal
                </h1>
                <p className="mt-1 text-[13px] font-medium text-[#7D716B] tabular-nums">
                  {formatWhole(kcalRemaining)} kcal left ·{" "}
                  <button
                    type="button"
                    onClick={() => {
                      feedbackTap();
                      onOpenWaterSheet();
                    }}
                    className="font-semibold text-[#1D6FA8] underline decoration-[#3BA3E8]/40 underline-offset-2"
                  >
                    {waterPct}% water
                  </button>
                </p>
              </div>

              <div className="w-full space-y-2.5 pb-1">
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => onAddWater(250)}
                    className="ios-press inline-flex items-center gap-1.5 rounded-full border border-[#B7E2FC] bg-[#E2F4FF] px-3.5 py-1.5 text-xs font-semibold text-[#1D6FA8] tabular-nums shadow-xs"
                  >
                    <Droplets className="h-3.5 w-3.5 text-[#3BA3E8]" />
                    +250 ml Water
                  </button>
                </div>
                <div className="grid w-full grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => void handleCapture("camera")}
                    className="ios-press flex h-12 items-center justify-center gap-2 rounded-full bg-[#2B2320] text-[15px] font-semibold text-[#FFFDFB] shadow-[0_10px_24px_-8px_rgba(43,35,32,0.45)]"
                  >
                    <Camera className="h-4 w-4 text-[#FFB093]" />
                    Take Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCapture("gallery")}
                    className="ios-press ios-glass flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-[#2B2320]"
                  >
                    <ImagePlus className="h-4 w-4 text-[#EE7A5A]" />
                    Pick Photo
                  </button>
                </div>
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
                colorVariant="sunset"
                theme="light"
                borderRadius={26}
                className="min-h-0 flex-1 rounded-[26px]"
              >
                <div className="relative h-full min-h-[180px] w-full overflow-hidden rounded-[26px] border border-[#2B2320]/10 bg-white shadow-sm">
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
                      className="ios-press ios-glass flex h-9 w-9 items-center justify-center rounded-full text-[#2B2320]"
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
                        className="ios-press ios-glass flex h-9 w-9 items-center justify-center rounded-full text-[#2B2320]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {stage === "analyzing" && (
                    <>
                      {/* Optical Laser Sweep & Corner Reticles */}
                      <div
                        data-testid="scan-laser"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 overflow-hidden"
                      >
                        <div className="absolute inset-0 bg-[#262120]/16" />

                        {/* 4 Breathing Corner Reticle Brackets */}
                        <motion.div
                          className="absolute inset-5"
                          animate={reduce ? undefined : { scale: [1, 0.97, 1], opacity: [0.85, 1, 0.85] }}
                          transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                        >
                          <span className="absolute left-0 top-0 h-7 w-7 rounded-tl-xl border-l-[3px] border-t-[3px] border-[#FFB093] drop-shadow-[0_1px_4px_rgba(0,0,0,0.4)]" />
                          <span className="absolute right-0 top-0 h-7 w-7 rounded-tr-xl border-r-[3px] border-t-[3px] border-[#FFB093] drop-shadow-[0_1px_4px_rgba(0,0,0,0.4)]" />
                          <span className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-xl border-b-[3px] border-l-[3px] border-[#FFB093] drop-shadow-[0_1px_4px_rgba(0,0,0,0.4)]" />
                          <span className="absolute bottom-0 right-0 h-7 w-7 rounded-br-xl border-b-[3px] border-r-[3px] border-[#FFB093] drop-shadow-[0_1px_4px_rgba(0,0,0,0.4)]" />
                        </motion.div>

                        {/* Sweeping Peach-Coral Laser Beam */}
                        {!reduce && (
                          <motion.div
                            className="absolute inset-x-4 top-5 h-1 rounded-full"
                            style={{
                              background:
                                "linear-gradient(90deg, transparent 0%, #EE7A5A 18%, #FFE1D1 50%, #EE7A5A 82%, transparent 100%)",
                              boxShadow:
                                "0 0 18px 4px rgba(238,122,90,0.62), 0 0 4px 1px rgba(255,244,236,0.9)",
                            }}
                            animate={{ y: ["0px", "220px", "0px"] }}
                            transition={{ duration: 2.0, repeat: Infinity, ease: "easeInOut" }}
                          />
                        )}
                      </div>

                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#262120]/88 via-[#262120]/45 to-transparent px-4 pb-4 pt-12">
                        <motion.p
                          key={retryStatus ? `retry-${retryStatus}` : `phase-${scanPhaseIdx}`}
                          data-testid="scan-status-pill"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: reduce ? 0 : 0.2 }}
                          className="text-[15px] font-semibold tracking-[-0.01em] text-[#FFFDFB]"
                        >
                          {retryStatus
                            ? `Retrying (${retryStatus})…`
                            : SCAN_PHASES[scanPhaseIdx]}
                        </motion.p>
                        <p className="mt-0.5 text-xs text-[#FFFDFB]/80">
                          Checking sauces, oils, and electrolytes
                        </p>
                      </div>
                    </>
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
                    className="ios-press flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#2B2320] text-[15px] font-semibold text-[#FFFDFB] shadow-[0_10px_24px_-8px_rgba(43,35,32,0.45)]"
                  >
                    <Sparkles className="h-4 w-4 text-[#FFB093]" />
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
                  className="ios-press ios-glass h-12 w-full shrink-0 rounded-full text-[15px] font-semibold text-[#2B2320]"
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
                    className="ios-press h-13 w-13 shrink-0 overflow-hidden rounded-2xl border border-[#2B2320]/10"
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
                    <h1 className="truncate text-[16px] font-semibold tracking-[-0.02em] text-[#2B2320]">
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
                      className={`rounded-full border border-[#2B2320]/8 bg-[#FAF4EE] px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                        analysis.bellyFatScore.score >= 7
                          ? "text-[#3CA36D]"
                          : analysis.bellyFatScore.score >= 4
                            ? "text-[#D98824]"
                            : "text-[#DC545B]"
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
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#7D716B]">
                    Calories
                  </p>
                  <p className="mt-0.5 text-[42px] font-semibold leading-none tracking-[-0.04em] text-[#2B2320] tabular-nums">
                    <NumberTicker value={Math.round(mealTotals.calories)} duration={420} />
                    <span className="ml-1.5 text-sm font-normal tracking-normal text-[#7D716B]">
                      kcal
                    </span>
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-5 gap-1 border-t border-[#2B2320]/8 pt-3 text-center tabular-nums">
                  <div>
                    <p className="text-[10px] text-[#7D716B]">Protein</p>
                    <p className="mt-0.5 text-[13px] font-semibold text-[#8E6CE8]">
                      {formatGram(mealTotals.protein)}g
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#7D716B]">Carbs</p>
                    <p className="mt-0.5 text-[13px] font-semibold text-[#3CA36D]">
                      {formatGram(mealTotals.carbs)}g
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#7D716B]">Fat</p>
                    <p className="mt-0.5 text-[13px] font-semibold text-[#D98824]">
                      {formatGram(mealTotals.fat)}g
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#7D716B]">Sodium</p>
                    <p
                      className={`mt-0.5 text-[13px] font-semibold ${
                        projectedSodiumStatus === "exceeded"
                          ? "text-[#DC545B]"
                          : projectedSodiumStatus === "warning"
                            ? "text-[#D98824]"
                            : "text-[#2B2320]"
                      }`}
                    >
                      {formatWhole(mealTotals.sodium)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#7D716B]">Potass.</p>
                    <p className="mt-0.5 text-[13px] font-semibold text-[#3CA36D]">
                      {formatWhole(mealTotals.potassium)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Portion Scrubber */}
              <div className="ios-card rounded-[20px] px-4 py-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#7D716B]">
                    Portion
                  </span>
                  <span className="text-sm font-semibold text-[#EE7A5A] tabular-nums">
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
                            ? "bg-[#2B2320] text-[#FFFDFB]"
                            : "bg-[#F2EAE4] text-[#7D716B]"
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
                    <List className="h-4 w-4 shrink-0 text-[#EE7A5A]" />
                    <span className="truncate text-[13px] font-semibold text-[#2B2320]">
                      Ingredients ({items.length})
                    </span>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#7D716B]" />
                </button>

                <button
                  type="button"
                  onClick={() => onActiveSheetChange("tweaks")}
                  className="ios-press ios-card flex items-center justify-between rounded-[18px] px-3.5 py-3 text-left"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Sparkles className="h-4 w-4 shrink-0 text-[#3CA36D]" />
                    <span className="truncate text-[13px] font-semibold text-[#2B2320]">
                      Tweaks ({smartTips.length})
                    </span>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#7D716B]" />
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
            <div className="flex items-center justify-between rounded-xl border border-[#F9CBB9] bg-[#FFEAE2] px-3 py-2 text-xs text-[#2B2320]">
              <span>{removedIngredientName} removed</span>
              <button
                type="button"
                onClick={() => {
                  feedbackTap();
                  onUndoRemoveIngredient();
                }}
                className="inline-flex items-center gap-1 font-semibold text-[#C85636]"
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
                surface: "rounded-2xl border border-[#2B2320]/8 bg-[#FAF4EE] px-3.5 py-3",
              }}
            />
          ) : (
            <div className="rounded-2xl border border-dashed border-[#2B2320]/16 bg-[#FAF4EE] p-5 text-center text-xs text-[#7D716B]">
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
          <p className="text-sm text-[#7D716B]">No tweaks returned for this meal.</p>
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
