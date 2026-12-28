import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Bell, Droplets, KeyRound, SlidersHorizontal, Sparkles } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { NumberInput } from "@/components/ui/number-input";
import { NumberTicker } from "@/components/ui/number-ticker";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextField } from "@/components/ui/text-field";
import { feedbackSelect, feedbackSuccess, feedbackTap } from "@/lib/feedback";
import {
  calculateRecommendedTargets,
  clampUserProfile,
  clampWaterReminders,
  cmToFtIn,
  ftInToCm,
  kgToLb,
  lbToKg,
} from "@/lib/nutrition";
import { clampTargets } from "@/lib/storage";
import {
  DEFAULT_MODEL,
  PRESET_MODELS,
  PROFILE_BOUNDS,
  TARGET_BOUNDS,
  type ActivityLevel,
  type AppSettings,
  type BiologicalSex,
  type DailyTargets,
  type DietGoal,
  type UnitSystem,
  type UserProfile,
} from "@/types/nutrition";
import { BalanceCrest } from "./BalanceCrest";
import { IosSheet } from "./IosSheet";
import { SculptHero } from "./SculptHero";

export type OnboardingStep = 0 | 1 | 2 | 3;

export interface OnboardingFlowProps {
  step: OnboardingStep;
  onStepChange: (step: OnboardingStep) => void;
  initialSettings: AppSettings;
  initialTargets: DailyTargets;
  onComplete: (nextSettings: AppSettings, nextTargets: DailyTargets) => void;
}

const GOAL_CARDS: Array<{ id: DietGoal; title: string; subtitle: string }> = [
  { id: "debloat_cut", title: "De-Bloat Cut", subtitle: "−500 · Low Na" },
  { id: "lean_cut", title: "Lean Cut", subtitle: "−300 · High P" },
  { id: "maintain", title: "Maintain", subtitle: "TDEE · Balanced" },
];

export function OnboardingFlow({
  step,
  onStepChange,
  initialSettings,
  initialTargets,
  onComplete,
}: OnboardingFlowProps) {
  const reduce = useReducedMotion() ?? false;
  const prevStepRef = useRef<OnboardingStep>(step);
  const direction = step >= prevStepRef.current ? 1 : -1;
  prevStepRef.current = step;

  const [profile, setProfile] = useState<UserProfile>(() =>
    clampUserProfile(initialSettings.userProfile),
  );
  const [targets, setTargets] = useState<DailyTargets>(() =>
    initialSettings.onboardingCompleted
      ? clampTargets(initialTargets)
      : calculateRecommendedTargets(initialSettings.userProfile).targets,
  );
  const [manualTargets, setManualTargets] = useState(false);
  const [fineTuneOpen, setFineTuneOpen] = useState(false);
  const [apiKey, setApiKey] = useState(initialSettings.apiKey);
  const [model, setModel] = useState(initialSettings.model || DEFAULT_MODEL);
  const [waterRemindersEnabled, setWaterRemindersEnabled] = useState(
    initialSettings.waterReminders.enabled,
  );

  const recommendation = useMemo(
    () => calculateRecommendedTargets(profile),
    [profile],
  );

  const updateProfile = (patch: Partial<UserProfile>) => {
    setProfile((prev) => {
      const next = clampUserProfile({ ...prev, ...patch });
      if (!manualTargets) {
        setTargets(calculateRecommendedTargets(next).targets);
      }
      return next;
    });
  };

  const handleUseRecommended = () => {
    feedbackSelect();
    setManualTargets(false);
    setTargets(calculateRecommendedTargets(profile).targets);
  };

  const handleFinish = (keyValue: string) => {
    feedbackSuccess();
    const cleanProfile = clampUserProfile(profile);
    const cleanTargets = clampTargets(targets);
    const cleanReminders = clampWaterReminders({
      ...initialSettings.waterReminders,
      enabled: waterRemindersEnabled,
    });
    onComplete(
      {
        apiKey: keyValue.trim(),
        model: model.trim() || DEFAULT_MODEL,
        onboardingCompleted: true,
        tourCompleted: initialSettings.tourCompleted,
        soundEnabled: initialSettings.soundEnabled !== false,
        userProfile: cleanProfile,
        waterReminders: cleanReminders,
      },
      cleanTargets,
    );
  };

  const presetValue = PRESET_MODELS.includes(
    model.trim() as (typeof PRESET_MODELS)[number],
  )
    ? model.trim()
    : PRESET_MODELS[0];

  const { feet, inches } = cmToFtIn(profile.heightCm);
  const weightLb = kgToLb(profile.weightKg);

  const slideVariants = {
    enter: (dir: number) => ({
      opacity: 0,
      transform: reduce ? "translateX(0px)" : `translateX(${dir * 32}px)`,
    }),
    center: {
      opacity: 1,
      transform: "translateX(0px)",
    },
    exit: (dir: number) => ({
      opacity: 0,
      transform: reduce ? "translateX(0px)" : `translateX(${-dir * 32}px)`,
    }),
  };

  return (
    <div
      className="flex h-[100dvh] max-h-[100dvh] flex-col justify-between overflow-hidden text-[#2B2320]"
      style={{
        paddingTop: "max(1.25rem, var(--sat))",
        paddingBottom: "max(1.5rem, var(--sab))",
      }}
    >
      {/* Header + 4-step Peach Coral progress bar */}
      <div className="mx-auto w-full max-w-md shrink-0 space-y-3 px-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#EE7A5A]" />
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#2B2320]">
              SculptScan
            </span>
          </div>
          <span className="text-xs font-medium text-[#7D716B] tabular-nums">
            Step {step + 1} of 4
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-1.5 overflow-hidden rounded-full bg-[#2B2320]/10"
            >
              <motion.div
                initial={false}
                animate={{ scaleX: idx <= step ? 1 : 0 }}
                transition={
                  reduce
                    ? { duration: 0 }
                    : { type: "spring", duration: 0.36, bounce: 0 }
                }
                style={{ transformOrigin: "left center" }}
                className="h-full w-full rounded-full bg-[#EE7A5A]"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Unified GPU-accelerated directional slide stage */}
      <div className="relative mx-auto flex min-h-0 w-full max-w-md flex-1 overflow-hidden">
        <AnimatePresence initial={false} custom={direction}>
          {step === 0 && (
            <motion.div
              key="step-welcome"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{
                duration: reduce ? 0.12 : 0.24,
                ease: [0.32, 0.72, 0, 1],
              }}
              className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center"
            >
              <div className="w-full pb-4">
                <SculptHero variant="onboarding" />
              </div>
              <h1 className="text-[32px] font-semibold leading-[1.06] tracking-[-0.03em] text-[#2B2320]">
                SculptScan
              </h1>
              <p className="mt-2.5 max-w-[270px] text-[15px] font-medium leading-[1.4] text-[#7D716B]">
                De-bloat & hydrate — tuned to your body.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                <span className="rounded-full border border-[#F9CBB9] bg-[#FFEAE2] px-3 py-1.5 text-xs font-semibold text-[#C85636]">
                  Body-Tuned Plan
                </span>
                <span className="rounded-full border border-[#B7E2FC] bg-[#E2F4FF] px-3 py-1.5 text-xs font-semibold text-[#1D6FA8]">
                  Hydration Alerts
                </span>
                <span className="rounded-full border border-[#BCE8D0] bg-[#E3F6EC] px-3 py-1.5 text-xs font-semibold text-[#2B7C52]">
                  On-Device
                </span>
              </div>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="step-body"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{
                duration: reduce ? 0.12 : 0.24,
                ease: [0.32, 0.72, 0, 1],
              }}
              className="absolute inset-0 flex flex-col justify-center gap-3.5 px-5"
            >
              <div>
                <h1 className="text-[26px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#2B2320]">
                  Your body
                </h1>
                <p className="mt-1 text-[13px] text-[#7D716B]">
                  Used on-device to calculate your custom daily plan.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <SegmentedControl<BiologicalSex>
                  aria-label="Biological sex"
                  fullWidth
                  size="sm"
                  value={profile.sex}
                  options={[
                    { value: "male", label: "Male" },
                    { value: "female", label: "Female" },
                  ]}
                  onChange={(next) => {
                    feedbackSelect();
                    updateProfile({ sex: next });
                  }}
                />
                <SegmentedControl<UnitSystem>
                  aria-label="Measurement units"
                  fullWidth
                  size="sm"
                  value={profile.unitSystem}
                  options={[
                    { value: "metric", label: "cm · kg" },
                    { value: "imperial", label: "ft · lb" },
                  ]}
                  onChange={(next) => {
                    feedbackSelect();
                    setProfile((prev) => clampUserProfile({ ...prev, unitSystem: next }));
                  }}
                />
              </div>

              <div className="ios-card space-y-3 rounded-[22px] p-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <NumberInput
                    label="Age"
                    value={profile.age}
                    onValueChange={(val) =>
                      val !== null && updateProfile({ age: val })
                    }
                    min={PROFILE_BOUNDS.age.min}
                    max={PROFILE_BOUNDS.age.max}
                    step={1}
                    unit="yrs"
                    size="sm"
                  />
                  {profile.unitSystem === "metric" ? (
                    <NumberInput
                      label="Weight"
                      value={Math.round(profile.weightKg)}
                      onValueChange={(val) =>
                        val !== null && updateProfile({ weightKg: val })
                      }
                      min={PROFILE_BOUNDS.weightKg.min}
                      max={PROFILE_BOUNDS.weightKg.max}
                      step={1}
                      unit="kg"
                      size="sm"
                    />
                  ) : (
                    <NumberInput
                      label="Weight"
                      value={weightLb}
                      onValueChange={(val) =>
                        val !== null && updateProfile({ weightKg: lbToKg(val) })
                      }
                      min={77}
                      max={550}
                      step={1}
                      unit="lb"
                      size="sm"
                    />
                  )}
                </div>

                {profile.unitSystem === "metric" ? (
                  <NumberInput
                    label="Height"
                    value={profile.heightCm}
                    onValueChange={(val) =>
                      val !== null && updateProfile({ heightCm: val })
                    }
                    min={PROFILE_BOUNDS.heightCm.min}
                    max={PROFILE_BOUNDS.heightCm.max}
                    step={1}
                    unit="cm"
                    size="sm"
                  />
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <NumberInput
                      label="Height (ft)"
                      value={feet}
                      onValueChange={(val) =>
                        val !== null &&
                        updateProfile({ heightCm: ftInToCm(val, inches) })
                      }
                      min={4}
                      max={7}
                      step={1}
                      unit="ft"
                      size="sm"
                    />
                    <NumberInput
                      label="Height (in)"
                      value={inches}
                      onValueChange={(val) =>
                        val !== null &&
                        updateProfile({ heightCm: ftInToCm(feet, val) })
                      }
                      min={0}
                      max={11}
                      step={1}
                      unit="in"
                      size="sm"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-[#2B2320]/8 pt-2.5 text-[12px] font-medium text-[#7D716B] tabular-nums">
                  <span>BMR {recommendation.bmr.toLocaleString("en-US")} kcal</span>
                  <span>BMI {recommendation.bmi.toFixed(1)}</span>
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-plan"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{
                duration: reduce ? 0.12 : 0.24,
                ease: [0.32, 0.72, 0, 1],
              }}
              className="absolute inset-0 flex flex-col justify-center gap-2.5 px-5"
            >
              <div className="flex items-center gap-3">
                <BalanceCrest size={44} />
                <div className="min-w-0">
                  <h1 className="text-[24px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#2B2320]">
                    Your custom plan
                  </h1>
                  <p className="mt-0.5 truncate text-[12px] font-medium text-[#7D716B] tabular-nums">
                    {recommendation.rationale}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.05em] text-[#7D716B]">
                  Activity level
                </span>
                <SegmentedControl<ActivityLevel>
                  aria-label="Activity level"
                  fullWidth
                  size="sm"
                  className="seg-compact"
                  value={profile.activity}
                  options={[
                    { value: "sedentary", label: "Sedentary" },
                    { value: "light", label: "Light" },
                    { value: "moderate", label: "Moderate" },
                    { value: "active", label: "Active" },
                  ]}
                  onChange={(next) => {
                    feedbackSelect();
                    updateProfile({ activity: next });
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.05em] text-[#7D716B]">
                  Diet goal
                </span>
                <div
                  role="radiogroup"
                  aria-label="Diet goal"
                  className="grid grid-cols-3 gap-2"
                >
                  {GOAL_CARDS.map((card) => {
                    const active = profile.goal === card.id;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          feedbackSelect();
                          updateProfile({ goal: card.id });
                        }}
                        className={`ios-press rounded-2xl border px-2.5 py-2 text-left transition-colors ${
                          active
                            ? "border-[#EE7A5A] bg-[#FFEAE2] text-[#2B2320]"
                            : "border-[#2B2320]/8 bg-white/80 text-[#7D716B]"
                        }`}
                      >
                        <p className="text-[12px] font-semibold leading-tight text-[#2B2320]">
                          {card.title}
                        </p>
                        <p className="mt-1 text-[10px] leading-tight text-[#7D716B] tabular-nums">
                          {card.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="ios-card space-y-2.5 rounded-[22px] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-semibold text-[#2B2320]">
                      Daily plan
                    </span>
                    {manualTargets && (
                      <span className="rounded-full bg-[#FFEAE2] px-2 py-0.5 text-[10px] font-semibold text-[#C85636]">
                        Custom
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      feedbackTap();
                      setFineTuneOpen(true);
                    }}
                    className="ios-press inline-flex items-center gap-1 rounded-full border border-[#2B2320]/10 bg-[#FAF4EE] px-2.5 py-1 text-[11px] font-semibold text-[#2B2320]"
                  >
                    <SlidersHorizontal className="h-3 w-3 text-[#EE7A5A]" />
                    Fine-tune
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 tabular-nums">
                  <div className="rounded-2xl bg-[#FFEAE2]/65 px-3 py-2">
                    <p className="text-[10px] font-medium uppercase tracking-[0.04em] text-[#7D716B]">
                      Calories
                    </p>
                    <p className="mt-0.5 text-[21px] font-semibold leading-none tracking-[-0.03em] text-[#2B2320]">
                      <NumberTicker value={targets.calories} duration={320} />
                      <span className="ml-1 text-[11px] font-normal text-[#7D716B]">
                        kcal
                      </span>
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#EFE9FF]/75 px-3 py-2">
                    <p className="text-[10px] font-medium uppercase tracking-[0.04em] text-[#7D716B]">
                      Protein
                    </p>
                    <p className="mt-0.5 text-[21px] font-semibold leading-none tracking-[-0.03em] text-[#6E49D1]">
                      <NumberTicker value={targets.protein} duration={320} />
                      <span className="ml-1 text-[11px] font-normal text-[#7D716B]">
                        g
                      </span>
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#FFF2DC]/80 px-3 py-2">
                    <p className="text-[10px] font-medium uppercase tracking-[0.04em] text-[#7D716B]">
                      Sodium cap
                    </p>
                    <p className="mt-0.5 text-[21px] font-semibold leading-none tracking-[-0.03em] text-[#B26A10]">
                      <NumberTicker value={targets.sodium} duration={320} />
                      <span className="ml-1 text-[11px] font-normal text-[#7D716B]">
                        mg
                      </span>
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#E3F6EC]/80 px-3 py-2">
                    <p className="text-[10px] font-medium uppercase tracking-[0.04em] text-[#7D716B]">
                      Potassium
                    </p>
                    <p className="mt-0.5 text-[21px] font-semibold leading-none tracking-[-0.03em] text-[#2B7C52]">
                      <NumberTicker value={targets.potassium} duration={320} />
                      <span className="ml-1 text-[11px] font-normal text-[#7D716B]">
                        mg
                      </span>
                    </p>
                  </div>
                </div>

                {/* Water Goal Strip */}
                <div className="flex items-center justify-between rounded-2xl border border-[#B7E2FC] bg-[#E2F4FF]/70 px-3 py-2 tabular-nums">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D6FA8]">
                    <Droplets className="h-3.5 w-3.5 text-[#3BA3E8]" />
                    Water goal
                  </span>
                  <span className="text-xs font-semibold text-[#2B2320]">
                    <NumberTicker value={targets.waterMl} duration={320} /> ml / day
                  </span>
                </div>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step-gemini"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{
                duration: reduce ? 0.12 : 0.24,
                ease: [0.32, 0.72, 0, 1],
              }}
              className="absolute inset-0 flex flex-col justify-center gap-3.5 px-5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-[#EE7A5A]" />
                  <h1 className="text-[26px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#2B2320]">
                    Gemini key
                  </h1>
                </div>
                <p className="mt-1.5 text-[13px] text-[#7D716B]">
                  Private on-device only. Android cloud backups disabled.
                </p>
              </div>

              <div className="ios-card space-y-3.5 rounded-[22px] p-4">
                <TextField
                  label="Gemini API key"
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="AIza..."
                  hint="Free key at aistudio.google.com"
                  size="lg"
                  clearable
                />

                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[#7D716B]">
                    Model
                  </span>
                  <SegmentedControl
                    aria-label="Gemini model preset"
                    fullWidth
                    size="sm"
                    value={presetValue}
                    options={PRESET_MODELS.map((preset) => ({
                      value: preset,
                      label:
                        preset === "gemini-3-flash-preview"
                          ? "3 Flash"
                          : "3.1 Flash Lite",
                    }))}
                    onChange={(next) => {
                      feedbackSelect();
                      setModel(next);
                    }}
                  />
                </div>

                <TextField
                  label="Custom model ID"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder={DEFAULT_MODEL}
                  size="sm"
                  optional
                />

                <div className="flex items-center justify-between gap-3 border-t border-[#2B2320]/8 pt-3">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-[#3BA3E8]" />
                    <div>
                      <p className="text-xs font-semibold text-[#2B2320]">
                        Hydration reminders
                      </p>
                      <p className="text-[11px] text-[#7D716B]">
                        Every 2h (09:00–21:00)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-pressed={waterRemindersEnabled}
                    aria-label="Enable hydration reminders"
                    onClick={() => {
                      feedbackSelect();
                      setWaterRemindersEnabled((prev) => !prev);
                    }}
                    className={`ios-press rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      waterRemindersEnabled
                        ? "bg-[#3BA3E8] text-white"
                        : "border border-[#2B2320]/10 bg-[#F2EAE4] text-[#7D716B]"
                    }`}
                  >
                    {waterRemindersEnabled ? "On" : "Off"}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer navigation buttons */}
      <div className="mx-auto w-full max-w-md shrink-0 space-y-2.5 px-5 pt-2">
        {step < 3 ? (
          <div className="flex items-center gap-3">
            {step > 0 && (
              <Button
                variant="secondary"
                size="lg"
                onClick={() => {
                  feedbackTap();
                  onStepChange((step - 1) as OnboardingStep);
                }}
                className="ios-press flex-1 rounded-full"
              >
                Back
              </Button>
            )}
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                feedbackTap();
                onStepChange((step + 1) as OnboardingStep);
              }}
              className="ios-press flex-1 rounded-full"
            >
              Continue
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Button
              variant="primary"
              size="lg"
              onClick={() => handleFinish(apiKey)}
              className="ios-press w-full rounded-full"
            >
              Start Scanning
            </Button>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  feedbackTap();
                  onStepChange(2);
                }}
                className="ios-press flex-1 rounded-full"
              >
                Back
              </Button>
              <Button
                variant="ghost"
                size="md"
                onClick={() => handleFinish("")}
                className="ios-press flex-1 rounded-full"
              >
                Skip key for now
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Fine-tune targets sheet */}
      <IosSheet
        open={fineTuneOpen}
        onOpenChange={setFineTuneOpen}
        title="Fine-tune targets"
        subtitle="Override any daily target"
        headerAction={
          <button
            type="button"
            onClick={handleUseRecommended}
            className="ios-press rounded-full border border-[#F9CBB9] bg-[#FFEAE2] px-2.5 py-1 text-[11px] font-semibold text-[#C85636]"
          >
            Use recommended
          </button>
        }
      >
        <div className="grid grid-cols-2 gap-3 pb-2">
          <NumberInput
            label="Daily calories"
            value={targets.calories}
            onValueChange={(val) => {
              if (val === null) return;
              setManualTargets(true);
              setTargets((prev) => ({ ...prev, calories: val }));
            }}
            min={TARGET_BOUNDS.calories.min}
            max={TARGET_BOUNDS.calories.max}
            step={50}
            unit="kcal"
            size="sm"
          />
          <NumberInput
            label="Protein goal"
            value={targets.protein}
            onValueChange={(val) => {
              if (val === null) return;
              setManualTargets(true);
              setTargets((prev) => ({ ...prev, protein: val }));
            }}
            min={TARGET_BOUNDS.protein.min}
            max={TARGET_BOUNDS.protein.max}
            step={5}
            unit="g"
            size="sm"
          />
          <NumberInput
            label="Sodium cap"
            value={targets.sodium}
            onValueChange={(val) => {
              if (val === null) return;
              setManualTargets(true);
              setTargets((prev) => ({ ...prev, sodium: val }));
            }}
            min={TARGET_BOUNDS.sodium.min}
            max={TARGET_BOUNDS.sodium.max}
            step={50}
            unit="mg"
            size="sm"
          />
          <NumberInput
            label="Potassium"
            value={targets.potassium}
            onValueChange={(val) => {
              if (val === null) return;
              setManualTargets(true);
              setTargets((prev) => ({ ...prev, potassium: val }));
            }}
            min={TARGET_BOUNDS.potassium.min}
            max={TARGET_BOUNDS.potassium.max}
            step={100}
            unit="mg"
            size="sm"
          />
          <div className="col-span-2">
            <NumberInput
              label="Water goal"
              value={targets.waterMl}
              onValueChange={(val) => {
                if (val === null) return;
                setManualTargets(true);
                setTargets((prev) => ({ ...prev, waterMl: val }));
              }}
              min={TARGET_BOUNDS.waterMl.min}
              max={TARGET_BOUNDS.waterMl.max}
              step={100}
              unit="ml"
              size="sm"
            />
          </div>
        </div>
        <Button
          variant="primary"
          size="md"
          onClick={() => {
            feedbackTap();
            setFineTuneOpen(false);
          }}
          className="ios-press mt-2 w-full rounded-full"
        >
          Done
        </Button>
      </IosSheet>
    </div>
  );
}
