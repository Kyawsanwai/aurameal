import { Capacitor } from "@capacitor/core";
import { BorderBeam } from "border-beam";
import {
  AlertTriangle,
  Camera,
  ImagePlus,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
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
import { Card, CardContent } from "@/components/ui/card";
import { NumberTicker } from "@/components/ui/number-ticker";
import { TextField } from "@/components/ui/text-field";
import { TipsPanel, type Tip } from "@/components/ui/tips-panel";
import { ToggleGroup } from "@/components/ui/toggle-group";
import {
  captureMealPhoto,
  PhotoCaptureError,
  processImageFile,
  type ProcessedPhoto,
} from "@/lib/image";
import { hapticImpactLight, hapticSelection } from "@/lib/native";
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
import { OrbHero } from "./OrbHero";

export type ScanStage = "ready" | "staged" | "analyzing" | "results";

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
  todaySodium: number;
  targets: DailyTargets;
  lightboxOpen: boolean;
  onLightboxChange: (open: boolean) => void;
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
  todaySodium,
  targets,
  lightboxOpen,
  onLightboxChange,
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const mealTotals = useMemo(() => {
    if (!analysis) return null;
    return computeMealTotals(items, analysis.rawTotals, portion, usedRawFallback);
  }, [analysis, items, portion, usedRawFallback]);

  const projectedSodiumStatus = mealTotals
    ? getSodiumStatus(todaySodium + mealTotals.sodium, targets.sodium)
    : "ok";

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
          void hapticImpactLight();
          onRemoveIngredient(item.id);
        },
      },
    ],
    content: (
      <div className="flex w-full items-center justify-between gap-2">
        <button
          type="button"
          aria-label={`Edit ${item.name}`}
          onClick={() => onEditingItemChange(item)}
          className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-[#F4F5F7]">{item.name}</p>
            <p className="mt-0.5 text-xs text-[#8F96A8] tabular-nums">
              {formatWhole(item.grams)}g · P {formatGram(item.protein)}g · Na{" "}
              {formatWhole(item.sodium)}mg · K {formatWhole(item.potassium)}mg
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 text-right tabular-nums">
            <span className="text-sm font-semibold text-[#F4F5F7]">
              {formatWhole(item.calories)}
            </span>
            <span className="text-[11px] text-[#8F96A8]">kcal</span>
            <Pencil className="h-3.5 w-3.5 text-[#8F96A8]" />
          </div>
        </button>
        <button
          type="button"
          aria-label={`Remove ${item.name}`}
          onClick={() => {
            void hapticImpactLight();
            onRemoveIngredient(item.id);
          }}
          className="rounded-lg p-1.5 text-[#8F96A8] transition hover:bg-rose-500/15 hover:text-rose-300"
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

  return (
    <div className="mx-auto w-full max-w-md space-y-4 px-4 pb-32 pt-2">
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
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1 space-y-2">
            <p>{captureError}</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleCapture("gallery")}
            >
              Pick from gallery instead
            </Button>
          </div>
        </div>
      )}

      {stage === "ready" && (
        <div className="flex flex-col items-center pt-6">
          <div data-tour="orb-scan" className="flex flex-col items-center">
            <OrbHero state="idle" size={160} />
            <h1 className="mt-5 text-center text-2xl font-semibold tracking-tight text-[#F4F5F7]">
              Scan your meal
            </h1>
            <p className="mt-2 max-w-xs text-center text-sm text-[#8F96A8]">
              AI vision estimates ingredients, hidden sodium, potassium, and your belly-fat
              score in seconds.
            </p>
          </div>

          <div className="mt-8 grid w-full grid-cols-2 gap-3">
            <Button
              variant="primary"
              size="lg"
              icon={<Camera className="h-4 w-4" />}
              onClick={() => void handleCapture("camera")}
              className="w-full"
            >
              Take Photo
            </Button>
            <Button
              variant="secondary"
              size="lg"
              icon={<ImagePlus className="h-4 w-4" />}
              onClick={() => void handleCapture("gallery")}
              className="w-full"
            >
              Pick Photo
            </Button>
          </div>
        </div>
      )}

      {(stage === "staged" || stage === "analyzing") && photo && (
        <div className="space-y-4">
          <BorderBeam
            active={stage === "analyzing" && showBorderBeam}
            colorVariant="ocean"
            theme="dark"
            borderRadius={20}
            className="rounded-[20px]"
          >
            <div className="relative overflow-hidden rounded-[20px] border border-white/10 bg-[#12141D]">
              <button
                type="button"
                aria-label="Preview meal photo"
                onClick={() => onLightboxChange(true)}
                className="block w-full"
              >
                <img
                  src={photo.analysisDataUrl}
                  alt="Staged meal preview"
                  className="aspect-[4/3] w-full object-cover"
                />
              </button>
              {stage === "staged" && (
                <button
                  type="button"
                  aria-label="Discard photo"
                  onClick={onDiscardPhoto}
                  className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur hover:bg-black/90"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              {stage === "analyzing" && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 py-3 text-left">
                  <p className="text-sm font-medium text-white">
                    {retryStatus ? `Retrying (${retryStatus})…` : "Analyzing macros & sodium…"}
                  </p>
                  <p className="text-xs text-white/70">Checking sauces, oils, and electrolytes</p>
                </div>
              )}
            </div>
          </BorderBeam>

          {stage === "staged" && (
            <>
              <Card>
                <CardContent className="space-y-3 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#8F96A8]">
                    Meal context
                  </p>
                  <ToggleGroup
                    type="multiple"
                    variant="buttons"
                    size="sm"
                    aria-label="Meal context modifiers"
                    items={CONTEXT_TAGS.map((tag) => ({ value: tag, label: tag }))}
                    value={contextTags}
                    onChange={(next) => onContextTagsChange(next as ContextTag[])}
                  />
                  <TextField
                    label="Optional note"
                    placeholder="e.g. only ate half the rice, extra soy sauce"
                    value={note}
                    onChange={(e) => onNoteChange(e.target.value)}
                    optional
                    clearable
                  />
                </CardContent>
              </Card>

              <Button
                variant="primary"
                size="lg"
                icon={<Sparkles className="h-4 w-4" />}
                onClick={onAnalyze}
                className="w-full"
              >
                Analyze Meal
              </Button>
            </>
          )}

          {stage === "analyzing" && (
            <Button variant="secondary" size="lg" onClick={onCancelAnalyze} className="w-full">
              Cancel
            </Button>
          )}
        </div>
      )}

      {stage === "results" && analysis && mealTotals && (
        <div className="space-y-4">
          {photo && (
            <button
              type="button"
              aria-label="Inspect meal photo"
              onClick={() => onLightboxChange(true)}
              className="relative block w-full overflow-hidden rounded-2xl border border-white/10"
            >
              <img
                src={photo.analysisDataUrl}
                alt={analysis.mealName}
                className="h-40 w-full object-cover"
              />
            </button>
          )}

          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-[#F4F5F7]">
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

            {adjusted && (
              <Badge tone="info" size="sm" dot>
                Adjusted from original scan
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Card>
              <CardContent className="space-y-1.5 p-3.5">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#8F96A8]">
                  Bloat Risk
                </span>
                <div>
                  <Badge
                    tone={
                      analysis.bloatRisk.level === "Low"
                        ? "success"
                        : analysis.bloatRisk.level === "Moderate"
                          ? "warning"
                          : "danger"
                    }
                    dot
                  >
                    {analysis.bloatRisk.level}
                  </Badge>
                </div>
                <p className="text-xs leading-snug text-[#B4BAC8]">
                  {analysis.bloatRisk.reason}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-1.5 p-3.5">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#8F96A8]">
                  Belly-Fat Score
                </span>
                <div className="flex items-baseline gap-1 tabular-nums">
                  <span
                    className={`text-2xl font-semibold ${
                      analysis.bellyFatScore.score >= 7
                        ? "text-[#34D399]"
                        : analysis.bellyFatScore.score >= 4
                          ? "text-[#F59E0B]"
                          : "text-[#F43F5E]"
                    }`}
                  >
                    {analysis.bellyFatScore.score}
                  </span>
                  <span className="text-xs text-[#8F96A8]">/ 10</span>
                </div>
                <p className="text-xs leading-snug text-[#B4BAC8]">
                  {analysis.bellyFatScore.reason}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardContent className="space-y-3 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#8F96A8]">
                  Portion multiplier
                </span>
                <span className="text-sm font-semibold text-[#38BDF8] tabular-nums">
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
                  const val = Number(e.target.value);
                  onPortionChange(val);
                  void hapticSelection();
                }}
                className="portion-slider"
              />
              <div className="flex justify-between text-[11px] text-[#8F96A8] tabular-nums">
                {PORTION_TICKS.map((tick) => (
                  <button
                    key={tick}
                    type="button"
                    onClick={() => {
                      onPortionChange(tick);
                      void hapticSelection();
                    }}
                    className={
                      Math.abs(portion - tick) < 0.01 ? "font-semibold text-[#F4F5F7]" : ""
                    }
                  >
                    {tick}x
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 p-4">
              <div className="flex items-baseline justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#8F96A8]">
                    Calories
                  </p>
                  <p className="text-3xl font-semibold text-[#F4F5F7] tabular-nums">
                    <NumberTicker value={Math.round(mealTotals.calories)} duration={450} />
                    <span className="ml-1 text-sm font-normal text-[#8F96A8]">kcal</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] uppercase tracking-wider text-[#8F96A8]">Sodium</p>
                  <p
                    className={`text-xl font-semibold tabular-nums ${
                      projectedSodiumStatus === "exceeded"
                        ? "text-[#F43F5E]"
                        : projectedSodiumStatus === "warning"
                          ? "text-[#F59E0B]"
                          : "text-[#F4F5F7]"
                    }`}
                  >
                    <NumberTicker value={Math.round(mealTotals.sodium)} duration={450} />
                    <span className="ml-1 text-xs font-normal text-[#8F96A8]">mg</span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2 border-t border-white/10 pt-3 text-center tabular-nums">
                <div>
                  <p className="text-[10px] text-[#8F96A8]">Protein</p>
                  <p className="text-sm font-semibold text-[#38BDF8]">
                    <NumberTicker
                      value={mealTotals.protein}
                      format={{ maximumFractionDigits: 1 }}
                      duration={400}
                    />
                    g
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[#8F96A8]">Carbs</p>
                  <p className="text-sm font-semibold text-[#818CF8]">
                    <NumberTicker
                      value={mealTotals.carbs}
                      format={{ maximumFractionDigits: 1 }}
                      duration={400}
                    />
                    g
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[#8F96A8]">Fat</p>
                  <p className="text-sm font-semibold text-[#F59E0B]">
                    <NumberTicker
                      value={mealTotals.fat}
                      format={{ maximumFractionDigits: 1 }}
                      duration={400}
                    />
                    g
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[#8F96A8]">Fiber</p>
                  <p className="text-sm font-semibold text-[#F4F5F7]">
                    <NumberTicker
                      value={mealTotals.fiber}
                      format={{ maximumFractionDigits: 1 }}
                      duration={400}
                    />
                    g
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[#8F96A8]">Potass.</p>
                  <p className="text-sm font-semibold text-[#34D399]">
                    <NumberTicker value={Math.round(mealTotals.potassium)} duration={400} />
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8F96A8]">
                Ingredients ({items.length})
              </h2>
              <span className="text-[11px] text-[#8F96A8]">Tap to edit · swipe to remove</span>
            </div>

            {removedIngredientName && (
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#181B27] px-3 py-2 text-xs text-[#F4F5F7]">
                <span>{removedIngredientName} removed</span>
                <button
                  type="button"
                  onClick={onUndoRemoveIngredient}
                  className="inline-flex items-center gap-1 font-semibold text-[#38BDF8]"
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
                  surface: "rounded-xl border border-white/10 bg-[#12141D] px-3.5 py-3",
                }}
              />
            ) : (
              <div className="rounded-xl border border-dashed border-white/15 bg-[#12141D] p-4 text-center text-xs text-[#8F96A8]">
                {usedRawFallback
                  ? "No itemized ingredients returned — using meal totals estimate."
                  : "All ingredients removed. Undo above or rescan to log this meal."}
              </div>
            )}
          </section>

          {smartTips.length > 0 && (
            <TipsPanel title="Smart tweaks" tips={smartTips} className="w-full" />
          )}

          <div className="sticky bottom-[calc(84px+var(--sab))] z-20 flex items-center gap-3 rounded-2xl border border-white/10 bg-[#090A0F]/90 p-3 backdrop-blur">
            <Button
              variant="secondary"
              size="lg"
              icon={<RotateCcw className="h-4 w-4" />}
              onClick={onRescan}
              className="flex-1"
            >
              Rescan
            </Button>
            <Button
              variant="primary"
              size="lg"
              disabled={!canLogMeal}
              onClick={onLogMeal}
              className="flex-1"
            >
              Log Meal
            </Button>
          </div>
        </div>
      )}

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
