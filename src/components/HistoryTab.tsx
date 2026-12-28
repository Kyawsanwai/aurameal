import { ChevronRight } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import {
  LineChart,
  LineChartPlot,
  type LineChartSeries,
  LineChartTooltip,
} from "@/components/charts/line-chart";
import { Badge } from "@/components/ui/badge";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { feedbackSelect, feedbackTap } from "@/lib/feedback";
import {
  computeNaKRatio,
  formatGram,
  formatWhole,
  getSodiumStatus,
} from "@/lib/nutrition";
import type { DayHistoryEntry } from "@/lib/storage";
import type { DailyTargets } from "@/types/nutrition";

type HistoryMetric = "calories" | "sodium" | "nak" | "water";

export interface HistoryTabProps {
  days: DayHistoryEntry[];
  targets: DailyTargets;
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
  onOpenDayMeals: (dateKey: string) => void;
}

function formatWaterShort(ml: number): string {
  if (ml >= 1000) return `${(ml / 1000).toFixed(1)}L`;
  return `${Math.round(ml)}ml`;
}

export function HistoryTab({
  days,
  targets,
  selectedDateKey,
  onSelectDate,
  onOpenDayMeals,
}: HistoryTabProps) {
  const reduce = useReducedMotion() ?? false;
  const [metric, setMetric] = useState<HistoryMetric>("calories");

  const activeDay =
    days.find((d) => d.dateKey === selectedDateKey) ?? days[days.length - 1] ?? null;

  const loggedDays = useMemo(() => days.filter((d) => d.meals.length > 0), [days]);
  const avgKcal = useMemo(() => {
    if (loggedDays.length === 0) return 0;
    const sum = loggedDays.reduce((acc, d) => acc + d.totals.calories, 0);
    return Math.round(sum / loggedDays.length);
  }, [loggedDays]);

  const categories = useMemo(
    () => days.map((d) => `${d.shortDay} ${d.dayNum}`),
    [days],
  );

  const chartConfig = useMemo((): {
    label: string;
    subtitle: string;
    series: LineChartSeries[];
    domain?: [number, number];
    formatValue: (v: number) => string;
    formatTick: (v: number) => string;
  } => {
    if (metric === "sodium") {
      const values = days.map((d) => d.totals.sodium);
      const hasData = values.some((v) => v > 0);
      return {
        label: "Sodium trend",
        subtitle: `Cap ${targets.sodium.toLocaleString("en-US")} mg`,
        series: [{ id: "metric", name: "Sodium", color: "#D98824", values }],
        domain: hasData ? undefined : [0, targets.sodium],
        formatValue: (v) => `${Math.round(v)} mg`,
        formatTick: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`),
      };
    }
    if (metric === "nak") {
      const values = days.map((d) =>
        d.totals.potassium > 0
          ? Number((d.totals.sodium / d.totals.potassium).toFixed(2))
          : 0,
      );
      const hasData = values.some((v) => v > 0);
      return {
        label: "Na:K ratio trend",
        subtitle: "Ideal < 0.6",
        series: [{ id: "metric", name: "Na:K", color: "#3CA36D", values }],
        domain: hasData ? undefined : [0, 1],
        formatValue: (v) => v.toFixed(2),
        formatTick: (v) => v.toFixed(1),
      };
    }
    if (metric === "water") {
      const values = days.map((d) => d.waterMl);
      const hasData = values.some((v) => v > 0);
      return {
        label: "Water trend",
        subtitle: `Goal ${(targets.waterMl / 1000).toFixed(1)}L`,
        series: [{ id: "metric", name: "Water", color: "#3BA3E8", values }],
        domain: hasData ? undefined : [0, targets.waterMl],
        formatValue: (v) => `${Math.round(v)} ml`,
        formatTick: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}L` : `${Math.round(v)}`),
      };
    }
    const values = days.map((d) => d.totals.calories);
    const hasData = values.some((v) => v > 0);
    return {
      label: "Calories trend",
      subtitle: `Goal ${targets.calories.toLocaleString("en-US")} kcal`,
      series: [{ id: "metric", name: "Calories", color: "#EE7A5A", values }],
      domain: hasData ? undefined : [0, targets.calories],
      formatValue: (v) => `${Math.round(v)} kcal`,
      formatTick: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`),
    };
  }, [days, metric, targets.calories, targets.sodium, targets.waterMl]);

  const activeNaK = activeDay
    ? computeNaKRatio(activeDay.totals.sodium, activeDay.totals.potassium)
    : { ratio: null, tone: "neutral" as const, label: "—" };

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-md flex-1 flex-col justify-between gap-2.5 overflow-hidden px-4 pb-2 pt-1">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div>
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.03em] text-[#2B2320]">
            History
          </h1>
          <p className="text-xs font-medium text-[#7D716B]">Last 7 Days</p>
        </div>

        <span className="ios-glass rounded-full px-3 py-1.5 text-xs font-semibold text-[#2B2320] tabular-nums">
          Avg {avgKcal.toLocaleString("en-US")} kcal · {loggedDays.length}/{days.length}d
        </span>
      </div>

      {/* 4-Metric Switcher */}
      <div className="shrink-0">
        <SegmentedControl<HistoryMetric>
          aria-label="History chart metric"
          fullWidth
          size="sm"
          className="seg-compact"
          value={metric}
          options={[
            { value: "calories", label: "Calories" },
            { value: "sodium", label: "Sodium" },
            { value: "nak", label: "Na:K" },
            { value: "water", label: "Water" },
          ]}
          onChange={(next) => {
            feedbackSelect();
            setMetric(next);
          }}
        />
      </div>

      {/* Animated Area Chart Card */}
      <div className="ios-card flex min-h-0 flex-1 flex-col justify-between rounded-[24px] p-4">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs font-semibold tracking-[-0.01em] text-[#2B2320]">
            {chartConfig.label}
          </span>
          <span className="text-[11px] font-medium text-[#7D716B] tabular-nums">
            {chartConfig.subtitle}
          </span>
        </div>

        <div className="flex min-h-0 flex-1 items-center">
          <LineChart
            series={chartConfig.series}
            categories={categories}
            variant="area"
            curve="monotone"
            domain={chartConfig.domain}
            label={chartConfig.label}
            formatValue={chartConfig.formatValue}
            formatTick={chartConfig.formatTick}
            className="space-y-1"
          >
            <LineChartPlot height={148} />
            <LineChartTooltip />
          </LineChart>
        </div>
      </div>

      {/* 7-Day Selector Strip */}
      <div className="grid shrink-0 grid-cols-7 gap-1.5">
        {days.map((day) => {
          const selected = activeDay?.dateKey === day.dateKey;
          const sodiumStatus = getSodiumStatus(day.totals.sodium, targets.sodium);
          const dotColor =
            day.meals.length === 0
              ? selected
                ? "bg-[#FFFDFB]/35"
                : "bg-[#2B2320]/16"
              : sodiumStatus === "exceeded"
                ? "bg-[#DC545B]"
                : sodiumStatus === "warning"
                  ? "bg-[#D98824]"
                  : "bg-[#3CA36D]";

          return (
            <button
              key={day.dateKey}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                feedbackSelect();
                onSelectDate(day.dateKey);
              }}
              className={`ios-press relative flex flex-col items-center rounded-2xl py-2 text-center ${
                selected ? "text-[#FFFDFB]" : "text-[#7D716B]"
              }`}
            >
              {selected && (
                <motion.span
                  layoutId="history-active-day"
                  transition={
                    reduce
                      ? { duration: 0 }
                      : { type: "spring", duration: 0.36, bounce: 0.14 }
                  }
                  className="absolute inset-0 rounded-2xl bg-[#2B2320]"
                />
              )}
              <span className="relative z-10 text-[10px] font-medium">
                {day.shortDay.slice(0, 2)}
              </span>
              <span className="relative z-10 mt-0.5 text-[13px] font-semibold tabular-nums">
                {day.dayNum}
              </span>
              <span className={`relative z-10 mt-1 h-1.5 w-1.5 rounded-full ${dotColor}`} />
            </button>
          );
        })}
      </div>

      {/* Selected Day Reviewer Card */}
      {activeDay && (
        <div className="ios-card shrink-0 space-y-2.5 rounded-[22px] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[14px] font-semibold text-[#2B2320]">{activeDay.fullDate}</p>
              <p className="text-[11px] text-[#7D716B] tabular-nums">
                {activeDay.meals.length} meal{activeDay.meals.length === 1 ? "" : "s"} logged
              </p>
            </div>
            <Badge
              tone={
                activeNaK.tone === "good"
                  ? "success"
                  : activeNaK.tone === "warning"
                    ? "warning"
                    : activeNaK.tone === "danger"
                      ? "danger"
                      : "neutral"
              }
              size="sm"
              dot
            >
              Na:K {activeNaK.label}
            </Badge>
          </div>

          <div className="relative min-h-[54px] overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeDay.dateKey}
                initial={{
                  opacity: 0,
                  transform: reduce ? "translateY(0px)" : "translateY(4px)",
                }}
                animate={{ opacity: 1, transform: "translateY(0px)" }}
                exit={{
                  opacity: 0,
                  transform: reduce ? "translateY(0px)" : "translateY(-4px)",
                }}
                transition={{ duration: reduce ? 0.08 : 0.16, ease: [0.23, 1, 0.32, 1] }}
                className="grid grid-cols-4 gap-2 text-center tabular-nums"
              >
                <div className="rounded-xl bg-[#FFEAE2]/65 py-2">
                  <p className="text-[10px] text-[#7D716B]">Kcal</p>
                  <p className="text-xs font-semibold text-[#C85636]">
                    {formatWhole(activeDay.totals.calories)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#EFE9FF]/75 py-2">
                  <p className="text-[10px] text-[#7D716B]">Protein</p>
                  <p className="text-xs font-semibold text-[#6E49D1]">
                    {formatGram(activeDay.totals.protein)}g
                  </p>
                </div>
                <div className="rounded-xl bg-[#FFF2DC]/80 py-2">
                  <p className="text-[10px] text-[#7D716B]">Sodium</p>
                  <p className="text-xs font-semibold text-[#B26A10]">
                    {formatWhole(activeDay.totals.sodium)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#E2F4FF]/80 py-2">
                  <p className="text-[10px] text-[#7D716B]">Water</p>
                  <p className="text-xs font-semibold text-[#1D6FA8]">
                    {formatWaterShort(activeDay.waterMl)}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={() => {
              feedbackTap();
              onOpenDayMeals(activeDay.dateKey);
            }}
            className="ios-press flex h-10 w-full items-center justify-center gap-1 rounded-full bg-[#F2EAE4] text-xs font-semibold text-[#2B2320]"
          >
            Review Meals ({activeDay.meals.length})
            <ChevronRight className="h-3.5 w-3.5 text-[#7D716B]" />
          </button>
        </div>
      )}
    </div>
  );
}
