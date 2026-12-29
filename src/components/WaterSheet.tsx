import { AlertCircle, Bell, BellOff, Clock, Droplets, RotateCcw } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { NumberTicker } from "@/components/ui/number-ticker";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { feedbackSelect, feedbackTap } from "@/lib/feedback";
import { computeReminderHours, type AlertDiagnostics } from "@/lib/notifications";
import { clampWaterReminders, computeWaterTotal } from "@/lib/nutrition";
import type {
  StreakStats,
  WaterEntry,
  WaterReminderInterval,
  WaterReminderSettings,
} from "@/types/nutrition";
import { AnimatedFlame } from "./AnimatedFlame";
import { IosSheet } from "./IosSheet";

export interface WaterSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entries: WaterEntry[];
  waterTargetMl: number;
  reminders: WaterReminderSettings;
  streak?: StreakStats;
  onAddWater: (amountMl: number) => void;
  onUndoWater: () => void;
  onUpdateReminders: (next: WaterReminderSettings) => void;
  alertStatusNote: string | null;
  alertDiagnostics?: AlertDiagnostics | null;
  onOpenExactAlarmSettings?: () => void;
}

const QUICK_AMOUNTS = [250, 500, 750] as const;

function formatHour(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

export function WaterSheet({
  open,
  onOpenChange,
  entries,
  waterTargetMl,
  reminders,
  streak,
  onAddWater,
  onUndoWater,
  onUpdateReminders,
  alertStatusNote,
  alertDiagnostics,
  onOpenExactAlarmSettings,
}: WaterSheetProps) {
  const reduce = useReducedMotion() ?? false;
  const totalMl = computeWaterTotal(entries);
  const ratio = waterTargetMl > 0 ? Math.min(1, totalMl / waterTargetMl) : 0;
  const pct = waterTargetMl > 0 ? Math.round((totalMl / waterTargetMl) * 100) : 0;
  const remainingMl = Math.max(0, waterTargetMl - totalMl);
  const reminderHours = computeReminderHours(reminders);

  const patchReminders = (patch: Partial<WaterReminderSettings>) => {
    onUpdateReminders(clampWaterReminders({ ...reminders, ...patch }));
  };

  const anyScheduleOn = reminders.enabled || reminders.streakReminderEnabled;
  const showExactAlarmBanner =
    anyScheduleOn &&
    alertDiagnostics?.notifications === "granted" &&
    alertDiagnostics?.exactAlarm === "denied" &&
    Boolean(onOpenExactAlarmSettings);
  const showBlockedBanner =
    (anyScheduleOn || reminders.sodiumAlertEnabled) &&
    alertDiagnostics?.notifications === "denied";

  return (
    <IosSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Hydration & Alerts"
      subtitle="Water log & reminders"
      headerAction={
        entries.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              feedbackTap();
              onUndoWater();
            }}
            className="ios-press inline-flex items-center gap-1 rounded-full border border-[#181512]/10 bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#181512]"
          >
            <RotateCcw className="h-3 w-3 text-[#5C554F]" />
            Undo last
          </button>
        ) : undefined
      }
    >
      <div className="space-y-3.5 pb-1">
        {/* Progress & Quick-Add Card */}
        <div className="ios-card space-y-3.5 rounded-[20px] p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[12px] font-medium text-[#5C554F]">Water today</p>
              <p className="mt-1 text-[30px] font-semibold leading-none tracking-[-0.04em] text-[#181512] tabular-nums">
                <NumberTicker value={totalMl} duration={260} />
                <span className="ml-1.5 text-[13.5px] font-normal tracking-normal text-[#5C554F]">
                  / {waterTargetMl.toLocaleString("en-US")} ml
                </span>
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E1EEF6] px-2.5 py-1 text-[12px] font-semibold text-[#1D5E87] tabular-nums">
              <Droplets className="h-3.5 w-3.5 text-[#2577A8]" />
              {pct}%
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-[#E1EEF6]">
            <motion.div
              initial={false}
              animate={{ scaleX: ratio }}
              transition={
                reduce
                  ? { duration: 0 }
                  : { type: "spring", duration: 0.42, bounce: 0.04 }
              }
              style={{ transformOrigin: "left center" }}
              className="h-full w-full rounded-full bg-[#2577A8]"
            />
          </div>

          <p
            className={`text-[12.5px] font-medium tabular-nums ${
              remainingMl === 0 ? "text-[#2E6B47]" : "text-[#5C554F]"
            }`}
          >
            {remainingMl === 0
              ? "Daily water goal reached."
              : `${remainingMl.toLocaleString("en-US")} ml left to reach your goal`}
          </p>

          <div className="grid grid-cols-3 gap-2">
            {QUICK_AMOUNTS.map((ml) => (
              <button
                key={ml}
                type="button"
                onClick={() => onAddWater(ml)}
                className="ios-press flex h-11 items-center justify-center rounded-xl border border-[#181512]/10 bg-[#F6F3EE] text-[13px] font-semibold text-[#181512] tabular-nums"
              >
                +{ml} ml
              </button>
            ))}
          </div>
        </div>

        {/* Android Permission / Exact Alarm Readiness Banner */}
        {showBlockedBanner && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[18px] border border-[#C43E3E]/25 bg-[#F9E4E4] px-3.5 py-3 text-[12px] text-[#8F2424]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-[1.4]">
              Notifications are blocked for AuraMeal. Enable notifications and heads-up banners in Android App Settings.
            </p>
          </div>
        )}

        {showExactAlarmBanner && (
          <div className="flex items-center justify-between gap-3 rounded-[18px] border border-[#B5721E]/25 bg-[#F6EBD8] px-3.5 py-2.5 text-[12px] text-[#7D4B0E]">
            <div className="flex min-w-0 items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="leading-[1.35]">
                Android exact timing is off. Allow it so reminders fire on the hour while locked.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                feedbackTap();
                onOpenExactAlarmSettings?.();
              }}
              className="ios-press shrink-0 rounded-full bg-[#181512] px-3 py-1.5 text-[11.5px] font-medium text-[#FAF8F5]"
            >
              Allow
            </button>
          </div>
        )}

        {/* Hydration & Streak Alerts Card */}
        <div className="ios-card space-y-3 rounded-[20px] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {reminders.enabled ? (
                <Bell className="h-4 w-4 text-[#2577A8]" />
              ) : (
                <BellOff className="h-4 w-4 text-[#787068]" />
              )}
              <div>
                <p className="text-[13.5px] font-semibold text-[#181512]">
                  Water reminders
                </p>
                <p className="text-[12px] text-[#5C554F] tabular-nums">
                  {reminders.enabled
                    ? `${reminderHours.length} daily alerts · ${formatHour(reminders.startHour)}–${formatHour(reminders.endHour)}`
                    : "Wake-up Android local alerts"}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-pressed={reminders.enabled}
              aria-label="Toggle hydration reminders"
              onClick={() => {
                feedbackSelect();
                patchReminders({ enabled: !reminders.enabled });
              }}
              className={`ios-press rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                reminders.enabled
                  ? "bg-[#181512] text-[#FAF8F5]"
                  : "border border-[#181512]/12 bg-[#F6F3EE] text-[#5C554F]"
              }`}
            >
              {reminders.enabled ? "On" : "Off"}
            </button>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[12px] font-medium text-[#5C554F]">
              Reminder interval
            </span>
            <SegmentedControl<string>
              aria-label="Reminder interval"
              fullWidth
              size="sm"
              value={String(reminders.intervalHours)}
              options={[
                { value: "1", label: "Every 1h" },
                { value: "2", label: "Every 2h" },
                { value: "3", label: "Every 3h" },
              ]}
              onChange={(val) => {
                feedbackSelect();
                patchReminders({ intervalHours: Number(val) as WaterReminderInterval });
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 text-[12px]">
            <div className="flex items-center justify-between gap-1 rounded-xl border border-[#181512]/8 bg-[#F6F3EE] px-2.5 py-2">
              <span className="text-[#5C554F]">Start</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Earlier start hour"
                  onClick={() =>
                    patchReminders({ startHour: Math.max(0, reminders.startHour - 1) })
                  }
                  className="ios-press h-6 w-6 rounded-md bg-white text-[#181512] shadow-xs"
                >
                  −
                </button>
                <span className="w-10 text-center font-semibold text-[#181512] tabular-nums">
                  {formatHour(reminders.startHour)}
                </span>
                <button
                  type="button"
                  aria-label="Later start hour"
                  onClick={() =>
                    patchReminders({
                      startHour: Math.min(reminders.endHour - 1, reminders.startHour + 1),
                    })
                  }
                  className="ios-press h-6 w-6 rounded-md bg-white text-[#181512] shadow-xs"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-1 rounded-xl border border-[#181512]/8 bg-[#F6F3EE] px-2.5 py-2">
              <span className="text-[#5C554F]">End</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Earlier end hour"
                  onClick={() =>
                    patchReminders({
                      endHour: Math.max(reminders.startHour + 1, reminders.endHour - 1),
                    })
                  }
                  className="ios-press h-6 w-6 rounded-md bg-white text-[#181512] shadow-xs"
                >
                  −
                </button>
                <span className="w-10 text-center font-semibold text-[#181512] tabular-nums">
                  {formatHour(reminders.endHour)}
                </span>
                <button
                  type="button"
                  aria-label="Later end hour"
                  onClick={() =>
                    patchReminders({ endHour: Math.min(23, reminders.endHour + 1) })
                  }
                  className="ios-press h-6 w-6 rounded-md bg-white text-[#181512] shadow-xs"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#181512]/8 pt-3">
            <div>
              <p className="text-[13px] font-medium text-[#181512]">High-sodium alert</p>
              <p className="text-[12px] text-[#5C554F]">
                Notifies you to drink 500 ml at 80% sodium cap
              </p>
            </div>
            <button
              type="button"
              aria-pressed={reminders.sodiumAlertEnabled}
              aria-label="Toggle high-sodium water alert"
              onClick={() => {
                feedbackSelect();
                patchReminders({ sodiumAlertEnabled: !reminders.sodiumAlertEnabled });
              }}
              className={`ios-press shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                reminders.sodiumAlertEnabled
                  ? "bg-[#181512] text-[#FAF8F5]"
                  : "border border-[#181512]/12 bg-[#F6F3EE] text-[#5C554F]"
              }`}
            >
              {reminders.sodiumAlertEnabled ? "On" : "Off"}
            </button>
          </div>

          {/* Streak Reminder Controls */}
          <div className="space-y-2.5 border-t border-[#181512]/8 pt-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <AnimatedFlame
                  size={16}
                  active={reminders.streakReminderEnabled}
                  atRisk={Boolean(streak?.streakAtRisk)}
                />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#181512]">Streak reminder</p>
                  <p className="truncate text-[12px] text-[#5C554F] tabular-nums">
                    {streak && streak.currentStreak > 0
                      ? streak.streakAtRisk
                        ? `Save ${streak.currentStreak}d · Best ${streak.bestStreak}d`
                        : `${streak.currentStreak}d active · Best ${streak.bestStreak}d`
                      : `Daily reminder at ${formatHour(reminders.streakReminderHour)}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-pressed={reminders.streakReminderEnabled}
                aria-label="Toggle streak reminder"
                onClick={() => {
                  feedbackSelect();
                  patchReminders({
                    streakReminderEnabled: !reminders.streakReminderEnabled,
                  });
                }}
                className={`ios-press shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                  reminders.streakReminderEnabled
                    ? "bg-[#D95D39] text-[#FAF8F5]"
                    : "border border-[#181512]/12 bg-[#F6F3EE] text-[#5C554F]"
                }`}
              >
                {reminders.streakReminderEnabled ? "On" : "Off"}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#181512]/8 bg-[#F6F3EE] px-2.5 py-2 text-[12px]">
              <span className="text-[#5C554F]">Reminder time</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Earlier streak hour"
                  onClick={() =>
                    patchReminders({
                      streakReminderHour: Math.max(12, reminders.streakReminderHour - 1),
                    })
                  }
                  className="ios-press h-6 w-6 rounded-md bg-white text-[#181512] shadow-xs"
                >
                  −
                </button>
                <span className="w-11 text-center font-semibold text-[#181512] tabular-nums">
                  {formatHour(reminders.streakReminderHour)}
                </span>
                <button
                  type="button"
                  aria-label="Later streak hour"
                  onClick={() =>
                    patchReminders({
                      streakReminderHour: Math.min(23, reminders.streakReminderHour + 1),
                    })
                  }
                  className="ios-press h-6 w-6 rounded-md bg-white text-[#181512] shadow-xs"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {alertStatusNote && (
            <p role="status" className="text-center text-[12px] text-[#5C554F]">
              {alertStatusNote}
            </p>
          )}
        </div>

        {/* Recent Sips */}
        {entries.length > 0 && (
          <div className="ios-card rounded-[20px] p-3.5">
            <p className="mb-2 text-[12px] font-medium text-[#5C554F]">Recent sips</p>
            <div className="divide-y divide-[#181512]/8">
              {entries.slice(0, 4).map((entry) => {
                const timeStr = new Intl.DateTimeFormat(undefined, {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                }).format(new Date(entry.loggedAt));
                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between py-2 text-[13px] first:pt-0 last:pb-0 tabular-nums"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#181512]">
                      <Droplets className="h-3.5 w-3.5 text-[#2577A8]" />+{entry.amountMl} ml
                    </span>
                    <span className="text-[12px] text-[#787068]">{timeStr}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </IosSheet>
  );
}
