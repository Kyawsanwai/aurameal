import { ChevronRight, Droplets, Sparkles, UtensilsCrossed } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useMemo } from "react";
import {
  DonutChart,
  DonutChartCenter,
  DonutChartPlot,
  type DonutSegment,
} from "@/components/charts/donut-chart";
import { Badge } from "@/components/ui/badge";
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

function BentoMetric({
  label,
  value,
  target,
  unit,
  barColor,
  trackColor,
  valueClass,
  delay = 0,
  reduce,
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
  barColor: string;
  trackColor: string;
  valueClass?: string;
  delay?: number;
  reduce: boolean;
}) {
  const ratio = target > 0 ? Math.min(1, Math.max(0, value / target)) : 0;
  return (
    <motion.div
      initial={
        reduce
          ? { opacity: 1 }
          : { opacity: 0, transform: "translateY(6px)" }
      }
      animate={{ opacity: 1, transform: "translateY(0px)" }}
      transition={{
        duration: reduce ? 0 : 0.2,
        delay: reduce ? 0 : delay,
        ease: [0.23, 1, 0.32, 1],
      }}
      className="ios-card flex flex-col justify-between rounded-[20px] p-3"
    >
      <div className="flex items-baseline justify-between gap-1">
        <span className="text-[11px] font-medium text-[#7D716B]">{label}</span>
        <span className={`text-[10px] font-medium tabular-nums ${valueClass ?? "text-[#7D716B]"}`}>
          /{formatWhole(target)}
        </span>
      </div>
      <p className={`mt-1 text-[19px] font-semibold leading-tight tracking-[-0.03em] tabular-nums ${valueClass ?? "text-[#2B2320]"}`}>
        {formatWhole(value)}
        <span className="ml-1 text-[11px] font-normal tracking-normal text-[#7D716B]">
          {unit}
        </span>
      </p>
      <div
        className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: trackColor }}
      >
        <motion.div
          initial={false}
          animate={{ scaleX: ratio }}
          transition={
            reduce
              ? { duration: 0 }
              : { type: "spring", duration: 0.45, bounce: 0 }
          }
          style={{ transformOrigin: "left center", backgroundColor: barColor }}
          className="h-full w-full rounded-full"
        />
      </div>
    </motion.div>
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
          { id: "protein", name: "Protein", color: "#8E6CE8", value: split.proteinKcal },
          { id: "carbs", name: "Carbs", color: "#3CA36D", value: split.carbsKcal },
          { id: "fat", name: "Fat", color: "#D98824", value: split.fatKcal },
        ]
      : [{ id: "empty", name: "No logs", color: "rgba(43,35,32,0.09)", value: 1 }];

  const latestMeal = meals[0] ?? null;

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-md flex-1 flex-col justify-between gap-2.5 overflow-hidden px-4 pb-5 pt-1">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.03em] text-[#2B2320]">
            Today
          </h1>
          <p className="text-xs font-medium text-[#7D716B]">{dateLabel}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {streak && streak.currentStreak > 0 && (
            <motion.span
              data-testid="today-streak-badge"
              initial={false}
              animate={
                streak.streakAtRisk && !reduce
                  ? { scale: [1, 1.06, 1] }
                  : { scale: 1 }
              }
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
              className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border px-2 py-1 text-[11px] font-bold tabular-nums ${
                streak.streakAtRisk
                  ? "border-[#F59EA3] bg-[#FFE8EA] text-[#B42F36]"
                  : "border-[#F5C58A] bg-[#FFF2DF] text-[#B85E0A]"
              }`}
            >
              <AnimatedFlame size={14} active atRisk={streak.streakAtRisk} />
              {streak.currentStreak}
            </motion.span>
          )}
          <Badge
            tone={
              naK.tone === "good"
                ? "success"
                : naK.tone === "warning"
                  ? "warning"
                  : naK.tone === "danger"
                    ? "danger"
                    : "neutral"
            }
            size="sm"
            dot
          >
            Na:K {naK.label}
          </Badge>
          <button
            type="button"
            onClick={() => {
              feedbackTap();
              onOpenMealsSheet();
            }}
            className="ios-press ios-glass inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-semibold text-[#2B2320] tabular-nums"
          >
            Meals ({meals.length})
            <ChevronRight className="h-3.5 w-3.5 text-[#7D716B]" />
          </button>
        </div>
      </div>

      {/* Horizontal Donut Card */}
      <div className="ios-card flex min-h-0 flex-1 items-center rounded-[24px] px-4 py-3">
        <DonutChart
          segments={segments}
          thickness={16}
          gap={4}
          label="Macro calorie split"
          formatValue={(val) => `${Math.round(split.totalKcal > 0 ? val : 0)}`}
        >
          <div className="flex w-full items-center gap-4">
            <DonutChartPlot className="w-[128px] shrink-0">
              <DonutChartCenter>
                {(segment) => (
                  <div className="text-center tabular-nums">
                    <p className="text-[24px] font-semibold leading-none tracking-[-0.04em] text-[#2B2320]">
                      {formatWhole(
                        segment && segment.id !== "empty" ? segment.value : totals.calories,
                      )}
                    </p>
                    <p className="mt-1 text-[10px] font-medium text-[#7D716B]">
                      {segment && segment.id !== "empty" ? segment.name : "kcal today"}
                    </p>
                  </div>
                )}
              </DonutChartCenter>
            </DonutChartPlot>

            <div className="min-w-0 flex-1 space-y-2.5 tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#7D716B]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#8E6CE8]" />
                  Protein
                </span>
                <span className="text-xs font-semibold text-[#2B2320]">
                  {formatGram(totals.protein)}g
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#7D716B]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#3CA36D]" />
                  Carbs
                </span>
                <span className="text-xs font-semibold text-[#2B2320]">
                  {formatGram(totals.carbs)}g
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#7D716B]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#D98824]" />
                  Fat
                </span>
                <span className="text-xs font-semibold text-[#2B2320]">
                  {formatGram(totals.fat)}g
                </span>
              </div>
            </div>
          </div>
        </DonutChart>
      </div>

      {/* Interactive Sky Aqua Water Counter Strip */}
      <div className="ios-card flex shrink-0 items-center gap-2.5 rounded-[20px] px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => {
            feedbackTap();
            onOpenWaterSheet();
          }}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#B7E2FC] bg-[#E2F4FF] text-[#3BA3E8]">
            <Droplets className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-1 tabular-nums">
              <span className="text-xs font-semibold text-[#2B2320]">Water</span>
              <span className="text-[11px] font-medium text-[#7D716B]">
                {waterMl.toLocaleString("en-US")} / {targets.waterMl.toLocaleString("en-US")} ml
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E2F4FF]">
              <motion.div
                initial={false}
                animate={{ scaleX: waterRatio }}
                transition={
                  reduce
                    ? { duration: 0 }
                    : { type: "spring", duration: 0.45, bounce: 0 }
                }
                style={{ transformOrigin: "left center" }}
                className="h-full w-full rounded-full bg-[#3BA3E8]"
              />
            </div>
          </div>
        </button>

        <button
          type="button"
          aria-label="Add 250 ml water"
          onClick={() => onAddWater(250)}
          className="ios-press shrink-0 rounded-full border border-[#B7E2FC] bg-[#E2F4FF] px-3 py-1.5 text-[11px] font-semibold text-[#1D6FA8] tabular-nums"
        >
          +250 ml
        </button>
      </div>

      {/* 2x2 Spring Bento Grid */}
      <div className="grid shrink-0 grid-cols-2 gap-2">
        <BentoMetric
          label="Calories"
          value={totals.calories}
          target={targets.calories}
          unit="kcal"
          barColor="#EE7A5A"
          trackColor="#FFEAE2"
          delay={0}
          reduce={reduce}
        />
        <BentoMetric
          label="Protein"
          value={totals.protein}
          target={targets.protein}
          unit="g"
          barColor="#8E6CE8"
          trackColor="#EFE9FF"
          delay={0.03}
          reduce={reduce}
        />
        <BentoMetric
          label="Sodium Cap"
          value={totals.sodium}
          target={targets.sodium}
          unit="mg"
          barColor={
            sodiumStatus === "exceeded"
              ? "#DC545B"
              : sodiumStatus === "warning"
                ? "#D98824"
                : "#3CA36D"
          }
          trackColor={
            sodiumStatus === "exceeded"
              ? "#FFE8EA"
              : sodiumStatus === "warning"
                ? "#FFF2DC"
                : "#E3F6EC"
          }
          valueClass={
            sodiumStatus === "exceeded"
              ? "text-[#DC545B]"
              : sodiumStatus === "warning"
                ? "text-[#B26A10]"
                : undefined
          }
          delay={0.06}
          reduce={reduce}
        />
        <BentoMetric
          label="Potassium"
          value={totals.potassium}
          target={targets.potassium}
          unit="mg"
          barColor="#3CA36D"
          trackColor="#E3F6EC"
          delay={0.09}
          reduce={reduce}
        />
      </div>

      {/* Bottom Quick-Access Meal Pill */}
      {latestMeal ? (
        <button
          type="button"
          onClick={() => {
            feedbackTap();
            onOpenMealsSheet();
          }}
          className="ios-press ios-card flex shrink-0 items-center gap-3 rounded-[20px] p-2.5 text-left"
        >
          {latestMeal.thumbnailDataUrl ? (
            <img
              src={latestMeal.thumbnailDataUrl}
              alt={latestMeal.mealName}
              className="h-11 w-11 shrink-0 rounded-xl border border-[#2B2320]/10 object-cover"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFEAE2] text-[#EE7A5A]">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-[#2B2320]">
              {latestMeal.mealName}
            </p>
            <p className="text-[11px] text-[#7D716B] tabular-nums">
              {formatWhole(latestMeal.totals.calories)} kcal · Na{" "}
              {formatWhole(latestMeal.totals.sodium)}mg
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-0.5 pr-1 text-xs font-semibold text-[#EE7A5A]">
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
          className="ios-press ios-card flex shrink-0 items-center gap-3 rounded-[20px] p-2.5 text-left"
        >
          <EmptyBowlArt size={44} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-[#2B2320]">
              Scan your first meal
            </p>
            <p className="text-[11px] text-[#7D716B]">
              Snap a photo to track macros & bloat
            </p>
          </div>
          <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-[#2B2320] px-3 text-xs font-semibold text-[#FFFDFB]">
            <Sparkles className="h-3.5 w-3.5 text-[#FFB093]" />
            Scan
          </span>
        </button>
      )}
    </div>
  );
}
