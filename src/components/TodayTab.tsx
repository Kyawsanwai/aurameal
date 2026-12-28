import { EmptyBowlArt } from "./EmptyBowlArt";
import { ChevronRight, Sparkles, UtensilsCrossed } from "lucide-react";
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
import type { DailyTargets, LoggedMeal } from "@/types/nutrition";

export interface TodayTabProps {
  meals: LoggedMeal[];
  targets: DailyTargets;
  onOpenMealsSheet: () => void;
  onGoToScan: () => void;
}

function BentoMetric({
  label,
  value,
  target,
  unit,
  barColor,
  valueClass,
  delay = 0,
  reduce,
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
  barColor: string;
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
        <span className="text-[11px] font-medium text-[#8E8E93]">{label}</span>
        <span className={`text-[10px] font-medium tabular-nums ${valueClass ?? "text-[#8E8E93]"}`}>
          /{formatWhole(target)}
        </span>
      </div>
      <p className={`mt-1 text-[20px] font-semibold tracking-[-0.03em] tabular-nums ${valueClass ?? "text-white"}`}>
        {formatWhole(value)}
        <span className="ml-1 text-[11px] font-normal tracking-normal text-[#8E8E93]">
          {unit}
        </span>
      </p>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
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
  targets,
  onOpenMealsSheet,
  onGoToScan,
}: TodayTabProps) {
  const reduce = useReducedMotion() ?? false;
  const totals = useMemo(() => computeDailyTotals(meals), [meals]);
  const split = useMemo(() => computeMacroCalorieSplit(totals), [totals]);
  const sodiumStatus = getSodiumStatus(totals.sodium, targets.sodium);
  const naK = computeNaKRatio(totals.sodium, totals.potassium);

  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date());

  const segments: DonutSegment[] =
    split.totalKcal > 0
      ? [
          { id: "protein", name: "Protein", color: "#34D399", value: split.proteinKcal },
          { id: "carbs", name: "Carbs", color: "#64D2FF", value: split.carbsKcal },
          { id: "fat", name: "Fat", color: "#FF9F0A", value: split.fatKcal },
        ]
      : [{ id: "empty", name: "No logs", color: "rgba(255,255,255,0.14)", value: 1 }];

  const latestMeal = meals[0] ?? null;

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-md flex-1 flex-col justify-between gap-3 overflow-hidden px-4 pb-2 pt-1">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.03em] text-white">
            Today
          </h1>
          <p className="text-xs text-[#8E8E93]">{dateLabel}</p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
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
            className="ios-press ios-glass inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-white tabular-nums"
          >
            Meals ({meals.length})
            <ChevronRight className="h-3.5 w-3.5 text-[#8E8E93]" />
          </button>
        </div>
      </div>

      {/* Animated Donut Centerpiece */}
      <div className="ios-card flex min-h-0 flex-1 flex-col items-center justify-center rounded-[26px] px-4 py-3">
        <DonutChart
          segments={segments}
          thickness={20}
          gap={4}
          label="Macro calorie split"
          formatValue={(val) => `${Math.round(split.totalKcal > 0 ? val : 0)}`}
        >
          <div className="flex flex-col items-center">
            <DonutChartPlot className="w-[168px]">
              <DonutChartCenter>
                {(segment) => (
                  <div className="text-center tabular-nums">
                    <p className="text-[32px] font-semibold leading-none tracking-[-0.04em] text-white">
                      {formatWhole(
                        segment && segment.id !== "empty" ? segment.value : totals.calories,
                      )}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-[#8E8E93]">
                      {segment && segment.id !== "empty" ? segment.name : "kcal today"}
                    </p>
                  </div>
                )}
              </DonutChartCenter>
            </DonutChartPlot>

            <div className="mt-3 grid w-full grid-cols-3 gap-2 text-center tabular-nums">
              <div>
                <div className="inline-flex items-center gap-1 text-[10px] font-medium text-[#8E8E93]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                  Protein
                </div>
                <p className="text-xs font-semibold text-white">
                  {formatGram(totals.protein)}g
                </p>
              </div>
              <div>
                <div className="inline-flex items-center gap-1 text-[10px] font-medium text-[#8E8E93]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#64D2FF]" />
                  Carbs
                </div>
                <p className="text-xs font-semibold text-white">
                  {formatGram(totals.carbs)}g
                </p>
              </div>
              <div>
                <div className="inline-flex items-center gap-1 text-[10px] font-medium text-[#8E8E93]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF9F0A]" />
                  Fat
                </div>
                <p className="text-xs font-semibold text-white">
                  {formatGram(totals.fat)}g
                </p>
              </div>
            </div>
          </div>
        </DonutChart>
      </div>

      {/* 2x2 Spring Bento Grid */}
      <div className="grid shrink-0 grid-cols-2 gap-2.5">
        <BentoMetric
          label="Calories"
          value={totals.calories}
          target={targets.calories}
          unit="kcal"
          barColor="#FFFFFF"
          delay={0}
          reduce={reduce}
        />
        <BentoMetric
          label="Protein"
          value={totals.protein}
          target={targets.protein}
          unit="g"
          barColor="#34D399"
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
              ? "#FF453A"
              : sodiumStatus === "warning"
                ? "#FF9F0A"
                : "#30D158"
          }
          valueClass={
            sodiumStatus === "exceeded"
              ? "text-[#FF453A]"
              : sodiumStatus === "warning"
                ? "text-[#FF9F0A]"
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
          barColor="#30D158"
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
              className="h-11 w-11 shrink-0 rounded-xl border border-white/10 object-cover"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/8 text-[#8E8E93]">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-white">
              {latestMeal.mealName}
            </p>
            <p className="text-[11px] text-[#8E8E93] tabular-nums">
              {formatWhole(latestMeal.totals.calories)} kcal · Na{" "}
              {formatWhole(latestMeal.totals.sodium)}mg
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-0.5 pr-1 text-xs font-medium text-[#34D399]">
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
            <p className="truncate text-[13px] font-semibold text-white">
              Scan your first meal
            </p>
            <p className="text-[11px] text-[#8E8E93]">
              Snap a photo to track macros & bloat
            </p>
          </div>
          <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-white px-3 text-xs font-semibold text-black">
            <Sparkles className="h-3.5 w-3.5" />
            Scan
          </span>
        </button>
      )}
    </div>
  );
}
