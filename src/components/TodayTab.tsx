import { ChevronRight, Droplets, UtensilsCrossed } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useMemo } from "react";
import {
  DonutChart,
  DonutChartCenter,
  DonutChartPlot,
  type DonutSegment,
} from "@/components/charts/donut-chart";
import { feedbackTap } from "@/lib/feedback";
import {
  computeDailyTotals,
  computeMacroCalorieSplit,
  computeNaKRatio,
  formatGram,
  formatWhole,
  getSodiumStatus,
} from "@/lib/nutrition";
import type { DailyTargets, LoggedMeal, StreakStats } from "@/types/nutrition";
import { AnimatedFlame } from "./AnimatedFlame";
import { EmptyBowlArt } from "./EmptyBowlArt";

export interface TodayTabProps {
  meals: LoggedMeal[];
  waterMl: number;
  targets: DailyTargets;
  streak?: StreakStats;
  onAddWater: (amountMl: number) => void;
  onOpenWaterSheet: () => void;
  onOpenMealsSheet: () => void;
  onGoToScan: () => void;
}

function LedgerCell({
  label,
  value,
  target,
  unit,
  barColor,
  trackColor,
  valueClass,
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
  barColor: string;
  trackColor: string;
  valueClass?: string;
}) {
  const ratio = target > 0 ? Math.min(1, Math.max(0, value / target)) : 0;
  return (
    <div className="flex flex-col justify-between p-3.5">
      <div className="flex items-baseline justify-between gap-1">
        <span className="text-[12px] font-medium text-[#5C554F]">{label}</span>
        <span className="text-[11px] font-normal text-[#787068] tabular-nums">
          /{formatWhole(target)}
        </span>
      </div>
      <p
        className={`mt-1 text-[20px] font-semibold leading-tight tracking-[-0.03em] tabular-nums ${valueClass ?? "text-[#181512]"}`}
      >
        {formatWhole(value)}
        <span className="ml-1 text-[11.5px] font-normal tracking-normal text-[#787068]">
          {unit}
        </span>
      </p>
      <div
        className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: trackColor }}
      >
        <div
          style={{
            width: `${Math.round(ratio * 100)}%`,
            backgroundColor: barColor,
          }}
          className="h-full rounded-full transition-[width] duration-300 ease-out"
        />
      </div>
    </div>
  );
}

export function TodayTab({
  meals,
  waterMl,
  targets,
  streak,
  onAddWater,
  onOpenWaterSheet,
  onOpenMealsSheet,
  onGoToScan,
}: TodayTabProps) {
  const reduce = useReducedMotion() ?? false;
  const totals = useMemo(() => computeDailyTotals(meals), [meals]);
  const split = useMemo(() => computeMacroCalorieSplit(totals), [totals]);
  const sodiumStatus = getSodiumStatus(totals.sodium, targets.sodium);
  const naK = computeNaKRatio(totals.sodium, totals.potassium);
  const waterRatio = targets.waterMl > 0 ? Math.min(1, waterMl / targets.waterMl) : 0;

  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date());

  const segments: DonutSegment[] =
    split.totalKcal > 0
      ? [
          { id: "protein", name: "Protein", color: "#2D3640", value: split.proteinKcal },
          { id: "carbs", name: "Carbs", color: "#3F7D58", value: split.carbsKcal },
          { id: "fat", name: "Fat", color: "#B5721E", value: split.fatKcal },
        ]
      : [{ id: "empty", name: "No logs", color: "rgba(24,21,18,0.09)", value: 1 }];

  const latestMeal = meals[0] ?? null;

  const naKToneColor =
    naK.tone === "good"
      ? "text-[#2E6B47]"
      : naK.tone === "warning"
        ? "text-[#9A5E14]"
        : naK.tone === "danger"
          ? "text-[#C43E3E]"
          : "text-[#5C554F]";

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-md flex-1 flex-col justify-between gap-2.5 overflow-hidden px-4 pb-5 pt-1">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.025em] text-[#181512]">
            Today
          </h1>
          <p className="text-[12.5px] font-normal text-[#5C554F] tabular-nums">
            {dateLabel} · <span className={`font-medium ${naKToneColor}`}>Na:K {naK.label}</span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {streak && streak.currentStreak > 0 && (
            <span
              data-testid="today-streak-badge"
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[12px] font-semibold tabular-nums ${
                streak.streakAtRisk
                  ? "border-[#C43E3E]/30 bg-[#F9E4E4] text-[#9E2B2B]"
                  : "border-[#D95D39]/25 bg-[#FBF0EC] text-[#B04425]"
              }`}
            >
              <AnimatedFlame size={14} active atRisk={streak.streakAtRisk} />
              {streak.currentStreak}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              feedbackTap();
              onOpenMealsSheet();
            }}
            className="ios-press ios-glass inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[12.5px] font-medium text-[#181512] tabular-nums"
          >
            Meals ({meals.length})
            <ChevronRight className="h-3.5 w-3.5 text-[#5C554F]" />
          </button>
        </div>
      </div>

      {/* Macro Split Card */}
      <div className="ios-card flex shrink-0 items-center rounded-[22px] px-4 py-4">
        <DonutChart
          segments={segments}
          thickness={14}
          gap={4}
          label="Macro calorie split"
          formatValue={(val) => `${Math.round(split.totalKcal > 0 ? val : 0)}`}
        >
          <div className="flex w-full items-center gap-4">
            <DonutChartPlot className="w-[122px] shrink-0">
              <DonutChartCenter>
                {(segment) => (
                  <div className="text-center tabular-nums">
                    <p className="text-[24px] font-semibold leading-none tracking-[-0.04em] text-[#181512]">
                      {formatWhole(
                        segment && segment.id !== "empty" ? segment.value : totals.calories,
                      )}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-[#5C554F]">
                      {segment && segment.id !== "empty" ? segment.name : "kcal today"}
                    </p>
                  </div>
                )}
              </DonutChartCenter>
            </DonutChartPlot>

            <div className="min-w-0 flex-1 divide-y divide-[#181512]/7 tabular-nums">
              <div className="flex items-center justify-between gap-2 py-1.5 first:pt-0">
                <span className="inline-flex items-center gap-2 text-[13px] text-[#5C554F]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#2D3640]" />
                  Protein
                </span>
                <span className="text-[13px] font-semibold text-[#181512]">
                  {formatGram(totals.protein)}g
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1.5">
                <span className="inline-flex items-center gap-2 text-[13px] text-[#5C554F]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#3F7D58]" />
                  Carbs
                </span>
                <span className="text-[13px] font-semibold text-[#181512]">
                  {formatGram(totals.carbs)}g
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1.5 last:pb-0">
                <span className="inline-flex items-center gap-2 text-[13px] text-[#5C554F]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#B5721E]" />
                  Fat
                </span>
                <span className="text-[13px] font-semibold text-[#181512]">
                  {formatGram(totals.fat)}g
                </span>
              </div>
            </div>
          </div>
        </DonutChart>
      </div>

      {/* Hydration Row */}
      <div className="ios-card flex shrink-0 items-center gap-3 rounded-[18px] px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => {
            feedbackTap();
            onOpenWaterSheet();
          }}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E1EEF6] text-[#2577A8]">
            <Droplets className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-1 tabular-nums">
              <span className="text-[13px] font-semibold text-[#181512]">Water</span>
              <span className="text-[12px] font-normal text-[#5C554F]">
                {waterMl.toLocaleString("en-US")} / {targets.waterMl.toLocaleString("en-US")} ml
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E1EEF6]">
              <motion.div
                initial={false}
                animate={{ scaleX: waterRatio }}
                transition={
                  reduce
                    ? { duration: 0 }
                    : { type: "spring", duration: 0.4, bounce: 0 }
                }
                style={{ transformOrigin: "left center" }}
                className="h-full w-full rounded-full bg-[#2577A8]"
              />
            </div>
          </div>
        </button>

        <button
          type="button"
          aria-label="Add 250 ml water"
          onClick={() => onAddWater(250)}
          className="ios-press shrink-0 rounded-full border border-[#181512]/12 bg-[#F6F3EE] px-3 py-1.5 text-[12px] font-medium text-[#181512] tabular-nums"
        >
          +250 ml
        </button>
      </div>

      {/* Unified 2x2 Divided Metric Ledger */}
      <div className="ios-card grid shrink-0 grid-cols-2 divide-x divide-y divide-[#181512]/8 overflow-hidden rounded-[20px]">
        <LedgerCell
          label="Calories"
          value={totals.calories}
          target={targets.calories}
          unit="kcal"
          barColor="#D95D39"
          trackColor="#F4E5DF"
        />
        <LedgerCell
          label="Protein"
          value={totals.protein}
          target={targets.protein}
          unit="g"
          barColor="#2D3640"
          trackColor="#E6E9EC"
        />
        <LedgerCell
          label="Sodium cap"
          value={totals.sodium}
          target={targets.sodium}
          unit="mg"
          barColor={
            sodiumStatus === "exceeded"
              ? "#C43E3E"
              : sodiumStatus === "warning"
                ? "#B5721E"
                : "#3F7D58"
          }
          trackColor={
            sodiumStatus === "exceeded"
              ? "#F9E4E4"
              : sodiumStatus === "warning"
                ? "#F6EBD8"
                : "#E3F0E8"
          }
          valueClass={
            sodiumStatus === "exceeded"
              ? "text-[#C43E3E]"
              : sodiumStatus === "warning"
                ? "text-[#9A5E14]"
                : undefined
          }
        />
        <LedgerCell
          label="Potassium"
          value={totals.potassium}
          target={targets.potassium}
          unit="mg"
          barColor="#3F7D58"
          trackColor="#E3F0E8"
        />
      </div>

      {/* Bottom Quick-Access Meal Row */}
      {latestMeal ? (
        <button
          type="button"
          onClick={() => {
            feedbackTap();
            onOpenMealsSheet();
          }}
          className="ios-press ios-card flex shrink-0 items-center gap-3 rounded-[18px] p-2.5 text-left"
        >
          {latestMeal.thumbnailDataUrl ? (
            <img
              src={latestMeal.thumbnailDataUrl}
              alt={latestMeal.mealName}
              className="h-11 w-11 shrink-0 rounded-xl border border-[#181512]/10 object-cover"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EFEAE2] text-[#181512]">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-semibold text-[#181512]">
              {latestMeal.mealName}
            </p>
            <p className="text-[12px] text-[#5C554F] tabular-nums">
              {formatWhole(latestMeal.totals.calories)} kcal · Na{" "}
              {formatWhole(latestMeal.totals.sodium)} mg
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-0.5 pr-1 text-[12.5px] font-medium text-[#D95D39]">
            View all
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            feedbackTap();
            onGoToScan();
          }}
          className="ios-press ios-card flex shrink-0 items-center gap-3 rounded-[18px] p-2.5 text-left"
        >
          <EmptyBowlArt size={42} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-semibold text-[#181512]">
              Scan your first meal
            </p>
            <p className="text-[12px] text-[#5C554F]">
              Log a photo to see macros and sodium
            </p>
          </div>
          <span className="inline-flex h-8 shrink-0 items-center rounded-full bg-[#181512] px-3.5 text-[12px] font-medium text-[#FAF8F5]">
            Scan
          </span>
        </button>
      )}
    </div>
  );
}
