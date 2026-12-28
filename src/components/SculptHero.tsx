import { AlertTriangle, Droplets, ShieldCheck, Zap } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { NumberTicker } from "@/components/ui/number-ticker";
import { feedbackSelect, feedbackTap } from "@/lib/feedback";
import { formatWhole } from "@/lib/nutrition";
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
const MINI_RADIUS = 20;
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
  const clamped = Math.min(1, Math.max(0.03, ratio));
  return (
    <div className="relative mx-auto flex h-[50px] w-[50px] items-center justify-center">
      <svg
        width="50"
        height="50"
        viewBox="0 0 50 50"
        className="absolute inset-0 -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="25"
          cy="25"
          r={MINI_RADIUS}
          fill="none"
          stroke={trackColor}
          strokeWidth="4.5"
        />
        <motion.circle
          cx="25"
          cy="25"
          r={MINI_RADIUS}
          fill="none"
          stroke={color}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={MINI_CIRC}
          initial={reduce ? false : { strokeDashoffset: MINI_CIRC }}
          animate={{ strokeDashoffset: MINI_CIRC * (1 - clamped) }}
          transition={
            reduce
              ? { duration: 0 }
              : { type: "spring", duration: 0.78, bounce: 0.1, delay }
          }
        />
      </svg>
      <span className="relative z-10 flex items-center justify-center">{icon}</span>
    </div>
  );
}

/** Cal AI-inspired data-first hero with live animated rings, 7-day streak strip, and animated micro-icons. */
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

  // Realistic preview values for Onboarding Welcome step
  const effCalories = isOnboarding ? 1120 : calories;
  const effCalorieGoal = isOnboarding ? 2150 : calorieGoal;
  const effProtein = isOnboarding ? 96 : protein;
  const effProteinGoal = isOnboarding ? 150 : proteinGoal;
  const effSodium = isOnboarding ? 940 : sodium;
  const effSodiumGoal = isOnboarding ? 1600 : sodiumGoal;
  const effWaterMl = isOnboarding ? 1900 : waterMl;
  const effWaterGoalMl = isOnboarding ? 3100 : waterGoalMl;
  const effSodiumStatus = isOnboarding ? "ok" : sodiumStatus;

  const calRatio = effCalorieGoal > 0 ? Math.min(1, effCalories / effCalorieGoal) : 0;
  const calRemaining = Math.max(0, Math.round(effCalorieGoal - effCalories));
  const calOver = Math.max(0, Math.round(effCalories - effCalorieGoal));
  const isOverCal = calOver > 0;

  const proteinRatio = effProteinGoal > 0 ? Math.min(1, effProtein / effProteinGoal) : 0;
  const proteinLeft = Math.max(0, Math.round(effProteinGoal - effProtein));

  const sodiumRatio = effSodiumGoal > 0 ? Math.min(1, effSodium / effSodiumGoal) : 0;
  const sodiumLeft = Math.max(0, Math.round(effSodiumGoal - effSodium));
  const sodiumOver = Math.max(0, Math.round(effSodium - effSodiumGoal));

  const waterRatio = effWaterGoalMl > 0 ? Math.min(1, effWaterMl / effWaterGoalMl) : 0;
  const waterPct =
    effWaterGoalMl > 0 ? Math.min(999, Math.round((effWaterMl / effWaterGoalMl) * 100)) : 0;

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

  const mainStrokeColor = isOverCal ? "#DC545B" : "#2B2320";
  const sodiumStrokeColor =
    effSodiumStatus === "exceeded"
      ? "#DC545B"
      : effSodiumStatus === "warning"
        ? "#D98824"
        : "#3CA36D";
  const sodiumTrackColor =
    effSodiumStatus === "exceeded"
      ? "#FFE4E6"
      : effSodiumStatus === "warning"
        ? "#FFF0D6"
        : "#E0F5EA";

  return (
    <div
      className={["w-full space-y-2.5 text-left", className].filter(Boolean).join(" ")}
    >
      {/* 7-Day Streak Strip */}
      {!isOnboarding && (
        <motion.div
          data-testid="streak-strip"
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            reduce ? { duration: 0 } : { duration: 0.28, ease: [0.23, 1, 0.32, 1] }
          }
          className="ios-card flex items-center justify-between gap-2 rounded-[20px] px-3 py-2"
        >
          <div className="flex flex-1 items-center justify-between gap-1 pr-1">
            {weekDots.map((day, idx) => (
              <div
                key={day.dateKey}
                className="flex flex-col items-center gap-1"
              >
                <span
                  className={`text-[10px] font-semibold uppercase ${
                    day.isToday ? "text-[#2B2320]" : "text-[#7D716B]"
                  }`}
                >
                  {day.shortDay.slice(0, 1)}
                </span>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${
                    day.active
                      ? "border-[#EE7A5A] bg-[#EE7A5A] text-white"
                      : day.isToday
                        ? "anim-icon-breathe border-dashed border-[#EE7A5A] bg-[#FFEAE2]/60 text-transparent"
                        : "border-[#2B2320]/12 bg-[#FAF4EE] text-transparent"
                  }`}
                >
                  {day.active && (
                    <svg
                      width="12"
                      height="12"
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
                            : { duration: 0.32, delay: 0.08 + idx * 0.03, ease: "easeOut" }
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
            initial={streakPulseKey > 0 && !reduce ? { scale: 1.32 } : false}
            animate={
              streakAtRisk && !reduce ? { scale: [1, 1.06, 1] } : { scale: 1 }
            }
            transition={
              streakAtRisk
                ? { duration: 1.4, repeat: Infinity, ease: "easeInOut" }
                : { type: "spring", stiffness: 360, damping: 18 }
            }
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] font-bold tabular-nums ${
              streakAtRisk
                ? "border-[#F59EA3] bg-[#FFE8EA] text-[#B42F36]"
                : hasStreak
                  ? "border-[#F5C58A] bg-[#FFF2DF] text-[#B85E0A]"
                  : "border-[#2B2320]/10 bg-[#FAF4EE] text-[#7D716B]"
            }`}
          >
            <AnimatedFlame size={16} active={hasStreak} atRisk={streakAtRisk} />
            {streakAtRisk ? `Save ${currentStreak}d` : `${currentStreak}d`}
          </motion.span>
        </motion.div>
      )}

      {/* Main Cal AI Hero Calorie Ring Card */}
      <motion.button
        type="button"
        data-testid="sculpt-hero"
        aria-label={`${primaryCalNumber} ${primaryCalLabel}. Tap to toggle remaining or eaten calories`}
        initial={reduce ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          reduce ? { duration: 0 } : { duration: 0.3, delay: 0.04, ease: [0.23, 1, 0.32, 1] }
        }
        onClick={() => {
          if (isOnboarding) return;
          feedbackSelect();
          setShowEaten((prev) => !prev);
        }}
        className={`ios-card flex w-full items-center justify-between gap-3 rounded-[26px] text-left outline-none focus-visible:ring-2 focus-visible:ring-[#EE7A5A]/70 ${
          isOnboarding ? "px-4 py-3.5" : "ios-press cursor-pointer px-5 py-4"
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1.5 tabular-nums">
            <span
              className={`font-bold leading-none tracking-[-0.04em] ${
                isOnboarding ? "text-[34px]" : "text-[42px]"
              } ${isOverCal && !showEaten ? "text-[#DC545B]" : "text-[#2B2320]"}`}
            >
              <NumberTicker value={primaryCalNumber} duration={360} />
            </span>
          </div>
          <motion.p
            key={primaryCalLabel}
            initial={reduce ? false : { opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduce ? 0 : 0.18 }}
            className="mt-1.5 text-[13.5px] font-semibold text-[#5E524C]"
          >
            {primaryCalLabel}
          </motion.p>
          <p className="mt-0.5 text-[11.5px] font-medium text-[#8A7D76] tabular-nums">
            {formatWhole(effCalories)} eaten · {formatWhole(effCalorieGoal)} goal
          </p>
        </div>

        {/* Minimalist Thick Calorie Ring */}
        <div
          className={`relative flex shrink-0 items-center justify-center ${
            isOnboarding ? "h-[86px] w-[86px]" : "h-[98px] w-[98px]"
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
              stroke="rgba(43,35,32,0.08)"
              strokeWidth="9.5"
            />
            <motion.circle
              cx="49"
              cy="49"
              r={MAIN_RADIUS}
              fill="none"
              stroke={mainStrokeColor}
              strokeWidth="9.5"
              strokeLinecap="round"
              strokeDasharray={MAIN_CIRC}
              initial={reduce ? false : { strokeDashoffset: MAIN_CIRC }}
              animate={{
                strokeDashoffset: MAIN_CIRC * (1 - Math.max(0.03, calRatio)),
              }}
              transition={
                reduce ? { duration: 0 } : { type: "spring", duration: 0.85, bounce: 0.1 }
              }
            />
          </svg>
          <span
            className={`absolute flex h-10 w-10 items-center justify-center rounded-full bg-[#FAF4EE] ${
              reduce ? "" : "anim-icon-breathe"
            }`}
          >
            <AnimatedFlame size={24} active atRisk={isOverCal} />
          </span>
        </div>
      </motion.button>

      {/* 3-Column Cal AI Mini-Ring Row (Protein, Sodium, Water) */}
      <div className="grid grid-cols-3 gap-2">
        {/* Protein Card */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            reduce ? { duration: 0 } : { duration: 0.28, delay: 0.08, ease: [0.23, 1, 0.32, 1] }
          }
          className={`ios-card flex flex-col justify-between rounded-[20px] ${
            isOnboarding ? "px-2.5 py-2.5" : "px-3 py-3"
          }`}
        >
          <div className="tabular-nums">
            <p className="text-[16px] font-bold leading-tight tracking-[-0.03em] text-[#2B2320]">
              {proteinLeft}g
            </p>
            <p className="mt-0.5 truncate text-[10.5px] font-medium text-[#7D716B]">
              Protein left
            </p>
          </div>
          <div className="mt-2">
            <MiniRing
              ratio={proteinRatio}
              color="#8E6CE8"
              trackColor="#EFE9FF"
              delay={0.1}
              reduce={reduce}
              icon={
                <span className={`flex ${reduce ? "" : "anim-icon-zap"}`}>
                  <Zap className="h-4 w-4 text-[#8E6CE8]" />
                </span>
              }
            />
          </div>
        </motion.div>

        {/* Sodium Cap Card */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            reduce ? { duration: 0 } : { duration: 0.28, delay: 0.13, ease: [0.23, 1, 0.32, 1] }
          }
          className={`ios-card flex flex-col justify-between rounded-[20px] ${
            isOnboarding ? "px-2.5 py-2.5" : "px-3 py-3"
          }`}
        >
          <div className="tabular-nums">
            <p
              className={`text-[16px] font-bold leading-tight tracking-[-0.03em] ${
                effSodiumStatus === "exceeded"
                  ? "text-[#DC545B]"
                  : effSodiumStatus === "warning"
                    ? "text-[#B26A10]"
                    : "text-[#2B2320]"
              }`}
            >
              {sodiumOver > 0 ? `+${sodiumOver}` : sodiumLeft}
              <span className="ml-0.5 text-[10.5px] font-medium text-[#7D716B]">mg</span>
            </p>
            <p className="mt-0.5 truncate text-[10.5px] font-medium text-[#7D716B]">
              {sodiumOver > 0 ? "Sodium over" : "Sodium left"}
            </p>
          </div>
          <div className="mt-2">
            <MiniRing
              ratio={sodiumRatio}
              color={sodiumStrokeColor}
              trackColor={sodiumTrackColor}
              delay={0.16}
              reduce={reduce}
              icon={
                effSodiumStatus === "exceeded" ? (
                  <span className={`flex ${reduce ? "" : "anim-icon-alert"}`}>
                    <AlertTriangle className="h-4 w-4 text-[#DC545B]" />
                  </span>
                ) : (
                  <span className={`flex ${reduce ? "" : "anim-icon-shield"}`}>
                    <ShieldCheck className="h-4 w-4" style={{ color: sodiumStrokeColor }} />
                  </span>
                )
              }
            />
          </div>
        </motion.div>

        {/* Water Hydration Card (interactive tap opens WaterSheet) */}
        <motion.button
          type="button"
          disabled={isOnboarding || !onOpenWaterSheet}
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            reduce ? { duration: 0 } : { duration: 0.28, delay: 0.18, ease: [0.23, 1, 0.32, 1] }
          }
          onClick={() => {
            if (!onOpenWaterSheet) return;
            feedbackTap();
            onOpenWaterSheet();
          }}
          className={`ios-card flex flex-col justify-between rounded-[20px] text-left outline-none focus-visible:ring-2 focus-visible:ring-[#3BA3E8]/70 ${
            isOnboarding
              ? "px-2.5 py-2.5"
              : "ios-press cursor-pointer px-3 py-3"
          }`}
        >
          <div className="tabular-nums">
            <p className="text-[16px] font-bold leading-tight tracking-[-0.03em] text-[#2B2320]">
              {waterPct}%
            </p>
            <p className="mt-0.5 truncate text-[10.5px] font-medium text-[#7D716B]">
              Water
            </p>
          </div>
          <div className="mt-2">
            <MiniRing
              ratio={waterRatio}
              color="#3BA3E8"
              trackColor="#E2F4FF"
              delay={0.22}
              reduce={reduce}
              icon={
                <span className={`flex ${reduce ? "" : "anim-icon-drop"}`}>
                  <Droplets className="h-4 w-4 text-[#3BA3E8]" />
                </span>
              }
            />
          </div>
        </motion.button>
      </div>
    </div>
  );
}
