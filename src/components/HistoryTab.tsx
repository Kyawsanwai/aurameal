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

type HistoryMetric = "calories" | "sodium" | "nak";

export interface HistoryTabProps {
  days: DayHistoryEntry[];
  targets: DailyTargets;
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
  onOpenDayMeals: (dateKey: string) => void;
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
        series: [{ id: "metric", name: "Sodium", color: "#FF9F0A", values }],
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
        series: [{ id: "metric", name: "Na:K", color: "#64D2FF", values }],
        domain: hasData ? undefined : [0, 1],
        formatValue: (v) => v.toFixed(2),
        formatTick: (v) => v.toFixed(1),
      };
    }
    const values = days.map((d) => d.totals.calories);
    const hasData = values.some((v) => v > 0);
    return {
      label: "Calories trend",
      subtitle: `Goal ${targets.calories.toLocaleString("en-US")} kcal`,
      series: [{ id: "metric", name: "Calories", color: "#34D399", values }],
      domain: hasData ? undefined : [0, targets.calories],
      formatValue: (v) => `${Math.round(v)} kcal`,
      formatTick: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`),
    };
  }, [days, metric, targets.calories, targets.sodium]);

  const activeNaK = activeDay
    ? computeNaKRatio(activeDay.totals.sodium, activeDay.totals.potassium)
    : { ratio: null, tone: "neutral" as const, label: "—" };

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-md flex-1 flex-col justify-between gap-3 overflow-hidden px-4 pb-2 pt-1">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div>
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.03em] text-white">
            History
          </h1>
          <p className="text-xs text-[#8E8E93]">Last 7 Days</p>
        </div>

        <span className="ios-glass rounded-full px-3 py-1.5 text-xs font-medium text-white tabular-nums">
          Avg {avgKcal.toLocaleString("en-US")} kcal · {loggedDays.length}/{days.length}d
        </span>
      </div>

      {/* Metric Switcher */}
      <div className="shrink-0">
        <SegmentedControl<HistoryMetric>
          aria-label="History chart metric"
          fullWidth
          size="sm"
          value={metric}
          options={[
            { value: "calories", label: "Calories" },
            { value: "sodium", label: "Sodium" },
            { value: "nak", label: "Na:K" },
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
          <span className="text-xs font-semibold tracking-[-0.01em] text-white">
            {chartConfig.label}
          </span>
          <span className="text-[11px] font-medium text-[#8E8E93] tabular-nums">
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
              ? "bg-white/20"
              : sodiumStatus === "exceeded"
                ? "bg-[#FF453A]"
                : sodiumStatus === "warning"
                  ? "bg-[#FF9F0A]"
                  : "bg-[#30D158]";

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
                selected ? "text-black" : "text-[#8E8E93]"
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
                  className="absolute inset-0 rounded-2xl bg-white"
                />
              )}
              <span className="relative z-10 text-[10px] font-medium">
                {day.shortDay.slice(0, 2)}
              </span>
              <span className="relative z-10 mt-0.5 text-[13px] font-semibold tabular-nums">
                {day.dayNum}
              </span>
              <span
                className={`relative z-10 mt-1 h-1.5 w-1.5 rounded-full ${
                  selected && day.meals.length === 0 ? "bg-black/25" : dotColor
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Selected Day Reviewer Card */}
      {activeDay && (
        <div className="ios-card shrink-0 space-y-3 rounded-[22px] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[14px] font-semibold text-white">{activeDay.fullDate}</p>
              <p className="text-[11px] text-[#8E8E93] tabular-nums">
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

          <div className="relative min-h-[56px] overflow-hidden">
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
                <div className="rounded-xl bg-white/[0.04] py-2">
                  <p className="text-[10px] text-[#8E8E93]">Kcal</p>
                  <p className="text-xs font-semibold text-white">
                    {formatWhole(activeDay.totals.calories)}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] py-2">
                  <p className="text-[10px] text-[#8E8E93]">Protein</p>
                  <p className="text-xs font-semibold text-[#34D399]">
                    {formatGram(activeDay.totals.protein)}g
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] py-2">
                  <p className="text-[10px] text-[#8E8E93]">Sodium</p>
                  <p className="text-xs font-semibold text-[#FF9F0A]">
                    {formatWhole(activeDay.totals.sodium)}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] py-2">
                  <p className="text-[10px] text-[#8E8E93]">Potass.</p>
                  <p className="text-xs font-semibold text-[#30D158]">
                    {formatWhole(activeDay.totals.potassium)}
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
            className="ios-press flex h-10 w-full items-center justify-center gap-1 rounded-full bg-white/10 text-xs font-semibold text-white"
          >
            Review Meals ({activeDay.meals.length})
            <ChevronRight className="h-3.5 w-3.5 text-[#8E8E93]" />
          </button>
        </div>
      )}
    </div>
  );
}
