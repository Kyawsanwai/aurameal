import { AlertTriangle, Droplets, ShieldCheck, Zap } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { NumberTicker } from "@/components/ui/number-ticker";
import { feedbackSelect, feedbackTap } from "@/lib/feedback";
import type { StreakStats } from "@/types/nutrition";
import { AnimatedFlame } from "./AnimatedFlame";

export interface HeroDayDot {
  dateKey: string;
  shortDay: string;
  active: boolean;
  isToday: boolean;
}

export interface SculptHeroProps {
  variant: "scan" | "onboarding";
  calories?: number;
  calorieGoal?: number;
  protein?: number;
  proteinGoal?: number;
  sodium?: number;
  sodiumGoal?: number;
  waterMl?: number;
  waterGoalMl?: number;
  sodiumStatus?: "ok" | "warning" | "exceeded";
  streak?: StreakStats;
  recentDays?: HeroDayDot[];
  streakPulseKey?: number;
  onOpenWaterSheet?: () => void;
  className?: string;
}

const MAIN_RADIUS = 41;
const MAIN_CIRC = 2 * Math.PI * MAIN_RADIUS;
const MINI_RADIUS = 19;
const MINI_CIRC = 2 * Math.PI * MINI_RADIUS;

const SAMPLE_WEEK: HeroDayDot[] = [
  { dateKey: "1", shortDay: "M", active: true, isToday: false },
  { dateKey: "2", shortDay: "T", active: true, isToday: false },
  { dateKey: "3", shortDay: "W", active: true, isToday: false },
  { dateKey: "4", shortDay: "T", active: false, isToday: false },
  { dateKey: "5", shortDay: "F", active: true, isToday: false },
  { dateKey: "6", shortDay: "S", active: true, isToday: false },
  { dateKey: "7", shortDay: "S", active: true, isToday: true },
];

function fmt(n: number): string {
  return Math.round(Number.isFinite(n) ? n : 0).toLocaleString("en-US");
}

function formatWaterAmount(ml: number): { value: string; unit: "L" | "ml" } {
  const safe = Math.max(0, Math.round(Number.isFinite(ml) ? ml : 0));
  if (safe >= 1000) {
    return { value: (safe / 1000).toFixed(1), unit: "L" };
  }
  return { value: safe.toLocaleString("en-US"), unit: "ml" };
}

function MiniRing({
  ratio,
  color,
  trackColor,
  icon,
  delay = 0,
  reduce,
}: {
  ratio: number;
  color: string;
  trackColor: string;
  icon: React.ReactNode;
  delay?: number;
  reduce: boolean;
}) {
  const clamped = Math.min(1, Math.max(0, ratio));
  return (
    <div className="relative mx-auto flex h-[46px] w-[46px] items-center justify-center">
      <svg
        width="46"
        height="46"
        viewBox="0 0 46 46"
        className="absolute inset-0 -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="23"
          cy="23"
          r={MINI_RADIUS}
          fill="none"
          stroke={trackColor}
          strokeWidth="3.8"
        />
        {clamped > 0 && (
          <motion.circle
            cx="23"
            cy="23"
            r={MINI_RADIUS}
            fill="none"
            stroke={color}
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeDasharray={MINI_CIRC}
            initial={reduce ? false : { strokeDashoffset: MINI_CIRC }}
            animate={{ strokeDashoffset: MINI_CIRC * (1 - clamped) }}
            transition={
              reduce
                ? { duration: 0 }
                : { type: "spring", duration: 0.72, bounce: 0.06, delay }
            }
          />
        )}
      </svg>
      <span className="relative z-10 flex items-center justify-center">{icon}</span>
    </div>
  );
}

/** Editorial data-first hero: 7-day streak rail, focal calorie balance ring, and unified 3-column hairline metric strip. */
export function SculptHero({
  variant,
  calories = 0,
  calorieGoal = 1600,
  protein = 0,
  proteinGoal = 110,
  sodium = 0,
  sodiumGoal = 1800,
  waterMl = 0,
  waterGoalMl = 2500,
  sodiumStatus = "ok",
  streak,
  recentDays,
  streakPulseKey = 0,
  onOpenWaterSheet,
  className,
}: SculptHeroProps) {
  const reduce = useReducedMotion() ?? false;
  const isOnboarding = variant === "onboarding";
  const [showEaten, setShowEaten] = useState(false);

  const effCalories = isOnboarding ? 1120 : calories;
  const effCalorieGoal = isOnboarding ? 2150 : calorieGoal;
  const effProtein = isOnboarding ? 96 : protein;
  const effProteinGoal = isOnboarding ? 150 : proteinGoal;
  const effSodium = isOnboarding ? 940 : sodium;
  const effSodiumGoal = isOnboarding ? 1600 : sodiumGoal;
  const effWaterMl = isOnboarding ? 1900 : waterMl;
  const effWaterGoalMl = isOnboarding ? 3100 : waterGoalMl;
  const effSodiumStatus = isOnboarding ? "ok" : sodiumStatus;

  const calRatio = effCalorieGoal > 0 ? Math.min(1, Math.max(0, effCalories / effCalorieGoal)) : 0;
  const calRemaining = Math.max(0, Math.round(effCalorieGoal - effCalories));
  const calOver = Math.max(0, Math.round(effCalories - effCalorieGoal));
  const isOverCal = calOver > 0;

  const proteinRatio =
    effProteinGoal > 0 ? Math.min(1, Math.max(0, effProtein / effProteinGoal)) : 0;
  const proteinLeft = Math.max(0, Math.round(effProteinGoal - effProtein));
  const proteinOver = Math.max(0, Math.round(effProtein - effProteinGoal));

  const sodiumRatio =
    effSodiumGoal > 0 ? Math.min(1, Math.max(0, effSodium / effSodiumGoal)) : 0;
  const sodiumLeft = Math.max(0, Math.round(effSodiumGoal - effSodium));
  const sodiumOver = Math.max(0, Math.round(effSodium - effSodiumGoal));

  const waterRatio =
    effWaterGoalMl > 0 ? Math.min(1, Math.max(0, effWaterMl / effWaterGoalMl)) : 0;
  const waterDisplay = formatWaterAmount(effWaterMl);
  const waterGoalL = (Math.max(1000, effWaterGoalMl) / 1000).toFixed(1);

  const currentStreak = isOnboarding ? 3 : (streak?.currentStreak ?? 0);
  const streakAtRisk = Boolean(!isOnboarding && streak?.streakAtRisk && currentStreak > 0);
  const hasStreak = currentStreak > 0;

  const weekDots: HeroDayDot[] = isOnboarding
    ? SAMPLE_WEEK
    : recentDays && recentDays.length > 0
      ? recentDays
      : Array.from({ length: 7 }, (_, i) => ({
          dateKey: `d-${i}`,
          shortDay: ["M", "T", "W", "T", "F", "S", "S"][i],
          active: false,
          isToday: i === 6,
        }));

  const primaryCalNumber = showEaten
    ? Math.round(effCalories)
    : isOverCal
      ? calOver
      : calRemaining;

  const primaryCalLabel = showEaten
    ? "Calories eaten"
    : isOverCal
      ? "Calories over"
      : "Calories left";

  const proteinDisplayNum = showEaten
    ? fmt(effProtein)
    : proteinOver > 0
      ? `+${fmt(proteinOver)}`
      : fmt(proteinLeft);
  const proteinDisplayLabel = showEaten
    ? "Protein eaten"
    : proteinOver > 0
      ? "Protein over"
      : "Protein left";

  const sodiumDisplayNum = showEaten
    ? fmt(effSodium)
    : sodiumOver > 0
      ? `+${fmt(sodiumOver)}`
      : fmt(sodiumLeft);
  const sodiumDisplayLabel = showEaten
    ? "Sodium eaten"
    : sodiumOver > 0
      ? "Sodium over"
      : "Sodium left";

  const mainStrokeColor = isOverCal ? "#C43E3E" : "#181512";
  const sodiumStrokeColor =
    effSodiumStatus === "exceeded"
      ? "#C43E3E"
      : effSodiumStatus === "warning"
        ? "#B5721E"
        : "#3F7D58";
  const sodiumTrackColor =
    effSodiumStatus === "exceeded"
      ? "#F9E4E4"
      : effSodiumStatus === "warning"
        ? "#F6EBD8"
        : "#E3F0E8";

  return (
    <div
      className={["w-full space-y-2.5 text-left", className].filter(Boolean).join(" ")}
    >
      {/* 7-Day Streak Rail */}
      {!isOnboarding && (
        <motion.div
          data-testid="streak-strip"
          initial={reduce ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            reduce ? { duration: 0 } : { duration: 0.24, ease: [0.23, 1, 0.32, 1] }
          }
          className="ios-card flex items-center justify-between gap-2 rounded-[18px] px-3 py-2"
        >
          <div className="flex flex-1 items-center justify-between gap-1 pr-1">
            {weekDots.map((day, idx) => (
              <div
                key={day.dateKey}
                className="flex flex-col items-center gap-1"
              >
                <span
                  className={`text-[11px] font-medium ${
                    day.isToday ? "text-[#181512]" : "text-[#787068]"
                  }`}
                >
                  {day.shortDay.slice(0, 1)}
                </span>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${
                    day.active
                      ? "border-[#D95D39] bg-[#D95D39] text-[#FAF8F5]"
                      : day.isToday
                        ? "border-dashed border-[#D95D39] bg-[#FBF0EC] text-transparent"
                        : "border-[#181512]/12 bg-[#F6F3EE] text-transparent"
                  }`}
                >
                  {day.active && (
                    <svg
                      width="11"
                      height="11"
                      viewBox="0 0 12 12"
                      fill="none"
                      aria-hidden="true"
                    >
                      <motion.path
                        d="M2.6 6.2L5 8.6L9.5 3.6"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={reduce ? false : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={
                          reduce
                            ? { duration: 0 }
                            : { duration: 0.3, delay: 0.06 + idx * 0.025, ease: "easeOut" }
                        }
                      />
                    </svg>
                  )}
                </span>
              </div>
            ))}
          </div>

          <motion.span
            key={`streak-${streakPulseKey}`}
            data-testid="streak-pill"
            initial={streakPulseKey > 0 && !reduce ? { scale: 1.24 } : false}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 360, damping: 20 }}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[12px] font-semibold tabular-nums ${
              streakAtRisk
                ? "border-[#C43E3E]/30 bg-[#F9E4E4] text-[#9E2B2B]"
                : hasStreak
                  ? "border-[#D95D39]/25 bg-[#FBF0EC] text-[#B04425]"
                  : "border-[#181512]/10 bg-[#F6F3EE] text-[#5C554F]"
            }`}
          >
            <AnimatedFlame size={16} active={hasStreak} atRisk={streakAtRisk} />
            {streakAtRisk ? `Save ${currentStreak}d` : `${currentStreak}d`}
          </motion.span>
        </motion.div>
      )}

      {/* Main Focal Calorie Ring Card */}
      <motion.button
        type="button"
        data-testid="sculpt-hero"
        aria-label={`${fmt(primaryCalNumber)} kcal ${primaryCalLabel}. Tap to toggle remaining or eaten`}
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          reduce ? { duration: 0 } : { duration: 0.26, delay: 0.03, ease: [0.23, 1, 0.32, 1] }
        }
        onClick={() => {
          if (isOnboarding) return;
          feedbackSelect();
          setShowEaten((prev) => !prev);
        }}
        className={`ios-card flex w-full items-center justify-between gap-3 rounded-[22px] text-left outline-none focus-visible:ring-2 focus-visible:ring-[#D95D39]/60 ${
          isOnboarding ? "px-4 py-3.5" : "ios-press cursor-pointer px-5 py-4"
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1.5">
            <span
              className={`font-semibold leading-none tracking-[-0.03em] ${
                isOnboarding ? "text-[34px]" : "text-[42px]"
              } ${isOverCal && !showEaten ? "text-[#C43E3E]" : "text-[#181512]"}`}
            >
              <NumberTicker value={primaryCalNumber} locale="en-US" duration={280} />
            </span>
            <span className="text-[14px] font-medium text-[#787068]">kcal</span>
          </div>
          <motion.p
            key={primaryCalLabel}
            initial={reduce ? false : { opacity: 0, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduce ? 0 : 0.16 }}
            className="mt-1.5 text-[14px] font-medium text-[#181512]"
          >
            {primaryCalLabel}
          </motion.p>
          <p className="mt-0.5 text-[12px] font-normal text-[#5C554F] tabular-nums">
            {fmt(effCalories)} / {fmt(effCalorieGoal)} kcal eaten
          </p>
        </div>

        {/* Crisp Geometric Calorie Ring with Live Flame */}
        <div
          className={`relative flex shrink-0 items-center justify-center ${
            isOnboarding ? "h-[84px] w-[84px]" : "h-[94px] w-[94px]"
          }`}
        >
          <svg
            viewBox="0 0 98 98"
            className="h-full w-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="49"
              cy="49"
              r={MAIN_RADIUS}
              fill="none"
              stroke="rgba(24,21,18,0.08)"
              strokeWidth="8.5"
            />
            {calRatio > 0 && (
              <motion.circle
                cx="49"
                cy="49"
                r={MAIN_RADIUS}
                fill="none"
                stroke={mainStrokeColor}
                strokeWidth="8.5"
                strokeLinecap="round"
                strokeDasharray={MAIN_CIRC}
                initial={reduce ? false : { strokeDashoffset: MAIN_CIRC }}
                animate={{
                  strokeDashoffset: MAIN_CIRC * (1 - calRatio),
                }}
                transition={
                  reduce ? { duration: 0 } : { type: "spring", duration: 0.8, bounce: 0.06 }
                }
              />
            )}
          </svg>
          <span className="absolute flex h-10 w-10 items-center justify-center rounded-full bg-[#F6F3EE]">
            <AnimatedFlame size={23} active atRisk={isOverCal} />
          </span>
        </div>
      </motion.button>

      {/* Unified 3-Column Hairline Ledger (Protein | Sodium | Water) */}
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          reduce ? { duration: 0 } : { duration: 0.26, delay: 0.06, ease: [0.23, 1, 0.32, 1] }
        }
        className="ios-card grid grid-cols-3 divide-x divide-[#181512]/8 overflow-hidden rounded-[20px]"
      >
        {/* Protein */}
        <div
          className={`flex flex-col justify-between ${
            isOnboarding ? "px-2.5 py-2.5" : "px-3 py-3"
          }`}
        >
          <div className="tabular-nums">
            <p className="text-[15px] font-semibold leading-tight tracking-[-0.02em] text-[#181512] whitespace-nowrap">
              {proteinDisplayNum}
              <span className="ml-0.5 text-[11px] font-medium text-[#787068]">g</span>
            </p>
            <p className="mt-0.5 truncate text-[11.5px] font-medium text-[#5C554F]">
              {proteinDisplayLabel}
            </p>
          </div>
          <div className="mt-2">
            <MiniRing
              ratio={proteinRatio}
              color="#2D3640"
              trackColor="#E6E9EC"
              delay={0.08}
              reduce={reduce}
              icon={<Zap className="h-3.5 w-3.5 text-[#2D3640]" />}
            />
          </div>
        </div>

        {/* Sodium */}
        <div
          className={`flex flex-col justify-between ${
            isOnboarding ? "px-2.5 py-2.5" : "px-3 py-3"
          }`}
        >
          <div className="tabular-nums">
            <p
              className={`text-[15px] font-semibold leading-tight tracking-[-0.02em] whitespace-nowrap ${
                effSodiumStatus === "exceeded"
                  ? "text-[#C43E3E]"
                  : effSodiumStatus === "warning"
                    ? "text-[#9A5E14]"
                    : "text-[#181512]"
              }`}
            >
              {sodiumDisplayNum}
              <span className="ml-0.5 text-[11px] font-medium text-[#787068]">mg</span>
            </p>
            <p className="mt-0.5 truncate text-[11.5px] font-medium text-[#5C554F]">
              {sodiumDisplayLabel}
            </p>
          </div>
          <div className="mt-2">
            <MiniRing
              ratio={sodiumRatio}
              color={sodiumStrokeColor}
              trackColor={sodiumTrackColor}
              delay={0.12}
              reduce={reduce}
              icon={
                effSodiumStatus === "exceeded" ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-[#C43E3E]" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" style={{ color: sodiumStrokeColor }} />
                )
              }
            />
          </div>
        </div>

        {/* Water (tappable to open WaterSheet) */}
        <button
          type="button"
          disabled={isOnboarding || !onOpenWaterSheet}
          onClick={() => {
            if (!onOpenWaterSheet) return;
            feedbackTap();
            onOpenWaterSheet();
          }}
          className={`flex flex-col justify-between text-left outline-none focus-visible:bg-[#F6F3EE] ${
            isOnboarding
              ? "px-2.5 py-2.5"
              : "ios-press cursor-pointer px-3 py-3 active:bg-[#F6F3EE]"
          }`}
        >
          <div className="tabular-nums">
            <p className="text-[15px] font-semibold leading-tight tracking-[-0.02em] text-[#181512] whitespace-nowrap">
              {waterDisplay.value}
              <span className="ml-0.5 text-[11px] font-medium text-[#787068]">
                {waterDisplay.unit}
              </span>
            </p>
            <p className="mt-0.5 truncate text-[11.5px] font-medium text-[#5C554F]">
              of {waterGoalL} L
            </p>
          </div>
          <div className="mt-2">
            <MiniRing
              ratio={waterRatio}
              color="#2577A8"
              trackColor="#E1EEF6"
              delay={0.16}
              reduce={reduce}
              icon={<Droplets className="h-3.5 w-3.5 text-[#2577A8]" />}
            />
          </div>
        </button>
      </motion.div>
    </div>
  );
}
