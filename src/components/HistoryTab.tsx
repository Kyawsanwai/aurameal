import { ChevronRight } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import {
  LineChart,
  LineChartPlot,
  type LineChartSeries,
  LineChartTooltip,
} from "@/components/charts/line-chart";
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
  if (ml >= 1000) return `${(ml / 1000).toFixed(1)} L`;
  return `${Math.round(ml)} ml`;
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
        series: [{ id: "metric", name: "Sodium", color: "#B5721E", values }],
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
        subtitle: "Target under 0.6",
        series: [{ id: "metric", name: "Na:K", color: "#3F7D58", values }],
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
        subtitle: `Goal ${(targets.waterMl / 1000).toFixed(1)} L`,
        series: [{ id: "metric", name: "Water", color: "#2577A8", values }],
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
      series: [{ id: "metric", name: "Calories", color: "#D95D39", values }],
      domain: hasData ? undefined : [0, targets.calories],
      formatValue: (v) => `${Math.round(v)} kcal`,
      formatTick: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`),
    };
  }, [days, metric, targets.calories, targets.sodium, targets.waterMl]);

  const activeNaK = activeDay
    ? computeNaKRatio(activeDay.totals.sodium, activeDay.totals.potassium)
    : { ratio: null, tone: "neutral" as const, label: "—" };

  const activeNaKColor =
    activeNaK.tone === "good"
      ? "text-[#2E6B47]"
      : activeNaK.tone === "warning"
        ? "text-[#9A5E14]"
        : activeNaK.tone === "danger"
          ? "text-[#C43E3E]"
          : "text-[#5C554F]";

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-md flex-1 flex-col justify-between gap-2.5 overflow-hidden px-4 pb-5 pt-1">
      {/* Header */}
      <div className="flex shrink-0 items-baseline justify-between gap-2">
        <div>
          <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.025em] text-[#181512]">
            History
          </h1>
          <p className="text-[12.5px] font-normal text-[#5C554F]">Last 7 days</p>
        </div>

        <p className="text-[12.5px] font-medium text-[#5C554F] tabular-nums">
          Avg <span className="font-semibold text-[#181512]">{avgKcal.toLocaleString("en-US")} kcal</span> · {loggedDays.length}/{days.length}d
        </p>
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

      {/* Area Chart Card */}
      <div className="ios-card flex min-h-0 flex-1 flex-col justify-between rounded-[22px] p-4">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[13px] font-semibold text-[#181512]">
            {chartConfig.label}
          </span>
          <span className="text-[12px] font-normal text-[#5C554F] tabular-nums">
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
      <div className="grid shrink-0 grid-cols-7 gap-1">
        {days.map((day) => {
          const selected = activeDay?.dateKey === day.dateKey;
          const sodiumStatus = getSodiumStatus(day.totals.sodium, targets.sodium);
          const dotColor =
            day.meals.length === 0
              ? selected
                ? "bg-[#FAF8F5]/35"
                : "bg-[#181512]/16"
              : sodiumStatus === "exceeded"
                ? "bg-[#C43E3E]"
                : sodiumStatus === "warning"
                  ? "bg-[#B5721E]"
                  : "bg-[#3F7D58]";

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
                selected ? "text-[#FAF8F5]" : "text-[#5C554F]"
              }`}
            >
              {selected && (
                <motion.span
                  layoutId="history-active-day"
                  transition={
                    reduce
                      ? { duration: 0 }
                      : { type: "spring", duration: 0.34, bounce: 0.1 }
                  }
                  className="absolute inset-0 rounded-2xl bg-[#181512]"
                />
              )}
              <span className="relative z-10 text-[11px] font-medium">
                {day.shortDay.slice(0, 2)}
              </span>
              <span className="relative z-10 mt-0.5 text-[13.5px] font-semibold tabular-nums">
                {day.dayNum}
              </span>
              <span className={`relative z-10 mt-1 h-1.5 w-1.5 rounded-full ${dotColor}`} />
            </button>
          );
        })}
      </div>

      {/* Selected Day Summary Card (Unified Hairline Ledger) */}
      {activeDay && (
        <div className="ios-card shrink-0 space-y-3 rounded-[20px] p-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-[14px] font-semibold text-[#181512]">{activeDay.fullDate}</p>
              <p className="text-[12px] text-[#5C554F] tabular-nums">
                {activeDay.meals.length} meal{activeDay.meals.length === 1 ? "" : "s"} logged
              </p>
            </div>
            <span className={`text-[12px] font-semibold tabular-nums ${activeNaKColor}`}>
              Na:K {activeNaK.label}
            </span>
          </div>

          <div className="relative min-h-[48px] overflow-hidden border-y border-[#181512]/8 py-2.5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeDay.dateKey}
                initial={{
                  opacity: 0,
                  transform: reduce ? "translateY(0px)" : "translateY(3px)",
                }}
                animate={{ opacity: 1, transform: "translateY(0px)" }}
                exit={{
                  opacity: 0,
                  transform: reduce ? "translateY(0px)" : "translateY(-3px)",
                }}
                transition={{ duration: reduce ? 0.08 : 0.15, ease: [0.23, 1, 0.32, 1] }}
                className="grid grid-cols-4 divide-x divide-[#181512]/8 text-center tabular-nums"
              >
                <div className="px-1">
                  <p className="text-[11px] text-[#787068]">Kcal</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-[#181512]">
                    {formatWhole(activeDay.totals.calories)}
                  </p>
                </div>
                <div className="px-1">
                  <p className="text-[11px] text-[#787068]">Protein</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-[#2D3640]">
                    {formatGram(activeDay.totals.protein)}g
                  </p>
                </div>
                <div className="px-1">
                  <p className="text-[11px] text-[#787068]">Sodium</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-[#9A5E14]">
                    {formatWhole(activeDay.totals.sodium)}
                  </p>
                </div>
                <div className="px-1">
                  <p className="text-[11px] text-[#787068]">Water</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-[#2577A8]">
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
            className="ios-press flex h-10 w-full items-center justify-center gap-1 rounded-full bg-[#EFEAE2] text-[13px] font-medium text-[#181512]"
          >
            Review meals ({activeDay.meals.length})
            <ChevronRight className="h-3.5 w-3.5 text-[#5C554F]" />
          </button>
        </div>
      )}
    </div>
  );
}
