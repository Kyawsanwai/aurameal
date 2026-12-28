import { Trash2, UtensilsCrossed } from "lucide-react";
import { useMemo } from "react";
import {
  DonutChart,
  DonutChartCenter,
  DonutChartLegend,
  DonutChartPlot,
  type DonutSegment,
} from "@/components/charts/donut-chart";
import {
  SwipeableList,
  type SwipeableListItem,
} from "@/components/motion/swipeable-list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { hapticImpactLight } from "@/lib/native";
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
  onDeleteMeal: (mealId: string) => void;
  onGoToScan: () => void;
}

function ProgressRow({
  label,
  value,
  target,
  unit,
  barClass,
  valueClass,
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
  barClass: string;
  valueClass?: string;
}) {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs tabular-nums">
        <span className="font-medium text-[#B4BAC8]">{label}</span>
        <span className={valueClass ?? "text-[#F4F5F7]"}>
          {formatWhole(value)} / {formatWhole(target)} {unit}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function TodayTab({ meals, targets, onDeleteMeal, onGoToScan }: TodayTabProps) {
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
          { id: "protein", name: "Protein", color: "#38BDF8", value: split.proteinKcal },
          { id: "carbs", name: "Carbs", color: "#818CF8", value: split.carbsKcal },
          { id: "fat", name: "Fat", color: "#F59E0B", value: split.fatKcal },
        ]
      : [{ id: "empty", name: "No logs", color: "rgba(255,255,255,0.14)", value: 1 }];

  const mealRows: SwipeableListItem[] = meals.map((meal) => {
    const timeStr = new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(meal.loggedAt));

    const bloatDot =
      meal.bloatRisk.level === "Low"
        ? "bg-[#34D399]"
        : meal.bloatRisk.level === "Moderate"
          ? "bg-[#F59E0B]"
          : "bg-[#F43F5E]";

    return {
      id: meal.id,
      rightActions: [
        {
          id: "delete",
          label: `Delete ${meal.mealName}`,
          icon: <Trash2 className="h-4 w-4" />,
          tone: "danger",
          onClick: () => {
            void hapticImpactLight();
            onDeleteMeal(meal.id);
          },
        },
      ],
      content: (
        <div className="flex w-full items-center gap-3">
          {meal.thumbnailDataUrl ? (
            <img
              src={meal.thumbnailDataUrl}
              alt={meal.mealName}
              className="h-14 w-14 shrink-0 rounded-xl border border-white/10 object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#181B27] text-[#8F96A8]">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className={`h-2 w-2 shrink-0 rounded-full ${bloatDot}`} />
              <p className="truncate text-sm font-medium text-[#F4F5F7]">{meal.mealName}</p>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#8F96A8] tabular-nums">
              <span>{timeStr}</span>
              {Math.abs(meal.portion - 1) > 0.01 && (
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-[#F4F5F7]">
                  {meal.portion.toFixed(1)}x
                </span>
              )}
              {meal.adjusted && (
                <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-300">
                  Adjusted
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#B4BAC8] tabular-nums">
              {formatWhole(meal.totals.calories)} kcal · P {formatGram(meal.totals.protein)}g · Na{" "}
              {formatWhole(meal.totals.sodium)} · K {formatWhole(meal.totals.potassium)}
            </p>
          </div>

          <button
            type="button"
            aria-label={`Delete ${meal.mealName}`}
            onClick={() => {
              void hapticImpactLight();
              onDeleteMeal(meal.id);
            }}
            className="shrink-0 rounded-lg p-1.5 text-[#8F96A8] transition hover:bg-rose-500/15 hover:text-rose-300"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    };
  });

  return (
    <div className="mx-auto w-full max-w-md space-y-4 px-4 pb-32 pt-2">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F4F5F7]">Today</h1>
          <p className="text-xs text-[#8F96A8]">{dateLabel}</p>
        </div>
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
          dot
        >
          Na:K {naK.label}
        </Badge>
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          <DonutChart
            segments={segments}
            label="Macro calorie split"
            formatValue={(val) => `${Math.round(split.totalKcal > 0 ? val : 0)}`}
          >
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[150px_1fr]">
              <DonutChartPlot className="mx-auto w-[150px]">
                <DonutChartCenter
                  totalLabel="kcal"
                >
                  {(segment) => (
                    <div className="text-center tabular-nums">
                      <p className="text-2xl font-semibold text-[#F4F5F7]">
                        {formatWhole(segment && segment.id !== "empty" ? segment.value : totals.calories)}
                      </p>
                      <p className="text-[11px] text-[#8F96A8]">
                        {segment && segment.id !== "empty" ? segment.name : "kcal today"}
                      </p>
                    </div>
                  )}
                </DonutChartCenter>
              </DonutChartPlot>
              {split.totalKcal > 0 ? (
                <DonutChartLegend className="gap-2 text-xs" />
              ) : (
                <div className="space-y-1 text-xs text-[#8F96A8]">
                  <p className="font-medium text-[#F4F5F7]">Balanced slate</p>
                  <p>Log a meal to see your Protein, Carbs, and Fat split.</p>
                </div>
              )}
            </div>
          </DonutChart>

          <div className="space-y-3 border-t border-white/10 pt-3">
            <ProgressRow
              label="Calories"
              value={totals.calories}
              target={targets.calories}
              unit="kcal"
              barClass="bg-[#F4F5F7]"
            />
            <ProgressRow
              label="Protein"
              value={totals.protein}
              target={targets.protein}
              unit="g"
              barClass="bg-[#38BDF8]"
            />
            <ProgressRow
              label="Sodium Cap"
              value={totals.sodium}
              target={targets.sodium}
              unit="mg"
              barClass={
                sodiumStatus === "exceeded"
                  ? "bg-[#F43F5E]"
                  : sodiumStatus === "warning"
                    ? "bg-[#F59E0B]"
                    : "bg-[#34D399]"
              }
              valueClass={
                sodiumStatus === "exceeded"
                  ? "font-semibold text-[#F43F5E]"
                  : sodiumStatus === "warning"
                    ? "font-semibold text-[#F59E0B]"
                    : "text-[#F4F5F7]"
              }
            />
            <ProgressRow
              label="Potassium Goal"
              value={totals.potassium}
              target={targets.potassium}
              unit="mg"
              barClass="bg-[#34D399]"
            />
          </div>
        </CardContent>
      </Card>

      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8F96A8]">
            Logged Meals ({meals.length})
          </h2>
          {meals.length > 0 && (
            <span className="text-[11px] text-[#8F96A8]">Swipe left to delete</span>
          )}
        </div>

        {meals.length === 0 ? (
          <EmptyState
            title="No meals logged yet"
            text="Scan your first meal to track daily sodium, potassium, and calories."
            action={
              <Button variant="primary" size="md" onClick={onGoToScan}>
                Scan your first meal
              </Button>
            }
          />
        ) : (
          <SwipeableList
            items={mealRows}
            className="space-y-2.5"
            classNames={{
              surface: "rounded-2xl border border-white/10 bg-[#12141D] p-3",
            }}
          />
        )}
      </section>
    </div>
  );
}
