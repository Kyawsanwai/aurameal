import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { KeyRound, Sparkles } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextField } from "@/components/ui/text-field";
import { feedbackSelect, feedbackSuccess, feedbackTap } from "@/lib/feedback";
import { clampTargets } from "@/lib/storage";
import {
  DEFAULT_MODEL,
  PRESET_MODELS,
  TARGET_BOUNDS,
  type AppSettings,
  type DailyTargets,
} from "@/types/nutrition";
import { OrbHero } from "./OrbHero";

export interface OnboardingFlowProps {
  step: 0 | 1 | 2;
  onStepChange: (step: 0 | 1 | 2) => void;
  initialSettings: AppSettings;
  initialTargets: DailyTargets;
  onComplete: (nextSettings: AppSettings, nextTargets: DailyTargets) => void;
}

export function OnboardingFlow({
  step,
  onStepChange,
  initialSettings,
  initialTargets,
  onComplete,
}: OnboardingFlowProps) {
  const reduce = useReducedMotion();
  const [targets, setTargets] = useState<DailyTargets>({ ...initialTargets });
  const [apiKey, setApiKey] = useState(initialSettings.apiKey);
  const [model, setModel] = useState(initialSettings.model || DEFAULT_MODEL);

  const handleFinish = (keyValue: string) => {
    feedbackSuccess();
    const cleanTargets = clampTargets(targets);
    onComplete(
      {
        apiKey: keyValue.trim(),
        model: model.trim() || DEFAULT_MODEL,
        onboardingCompleted: true,
        tourCompleted: initialSettings.tourCompleted,
        soundEnabled: initialSettings.soundEnabled !== false,
      },
      cleanTargets,
    );
  };

  const presetValue = PRESET_MODELS.includes(model.trim() as (typeof PRESET_MODELS)[number])
    ? model.trim()
    : PRESET_MODELS[0];

  const slideVariants = {
    enter: {
      opacity: 0,
      transform: reduce ? "translateX(0px)" : "translateX(16px)",
      filter: reduce ? "none" : "blur(2px)",
    },
    center: {
      opacity: 1,
      transform: "translateX(0px)",
      filter: "blur(0px)",
    },
    exit: {
      opacity: 0,
      transform: reduce ? "translateX(0px)" : "translateX(-16px)",
      filter: reduce ? "none" : "blur(2px)",
    },
  };

  return (
    <div
      className="flex h-[100dvh] max-h-[100dvh] flex-col justify-between overflow-hidden bg-black px-5 text-white"
      style={{
        paddingTop: "max(1.25rem, var(--sat))",
        paddingBottom: "max(1.5rem, var(--sab))",
      }}
    >
      <div className="mx-auto w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#0A84FF]" />
            <span className="text-[15px] font-semibold tracking-[-0.02em]">SculptScan</span>
          </div>
          <span className="text-xs font-medium text-[#8E8E93] tabular-nums">
            Step {step + 1} of 3
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="h-1 overflow-hidden rounded-full bg-white/12">
              <motion.div
                initial={false}
                animate={{ scaleX: idx <= step ? 1 : 0 }}
                transition={
                  reduce
                    ? { duration: 0 }
                    : { type: "spring", duration: 0.4, bounce: 0 }
                }
                style={{ transformOrigin: "left center" }}
                className="h-full w-full rounded-full bg-white"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center overflow-hidden py-2">
        {/* Mounted outside AnimatePresence so WebGL2 releases synchronously off Step 1 */}
        {step === 0 && (
          <div className="flex justify-center pb-5">
            <OrbHero state="idle" size={196} />
          </div>
        )}

        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div
              key="step-welcome"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: reduce ? 0.12 : 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="flex flex-col items-center text-center"
            >
              <h1 className="text-[32px] font-semibold leading-[1.06] tracking-[-0.03em] text-white">
                SculptScan
              </h1>
              <p className="mt-2.5 max-w-[260px] text-[15px] leading-[1.4] text-[#8E8E93]">
                De-bloat & lean out, one snap at a time.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                {["Na:K Balance", "Belly-Fat Score", "On-Device"].map((pill) => (
                  <span
                    key={pill}
                    className="rounded-full border border-white/12 bg-[#111113] px-3 py-1.5 text-xs font-medium text-[#E5E5EA]"
                  >
                    {pill}
                  </span>
                ))}
              </div>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="step-targets"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: reduce ? 0.12 : 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="space-y-4"
            >
              <div>
                <h1 className="text-[26px] font-semibold leading-[1.1] tracking-[-0.03em] text-white">
                  Daily targets
                </h1>
                <p className="mt-1.5 text-[13px] text-[#8E8E93]">
                  Pre-tuned for de-bloat & lean cut. Change anytime.
                </p>
              </div>

              <div className="ios-card grid grid-cols-2 gap-3 rounded-[22px] p-4">
                <NumberInput
                  label="Daily calories"
                  value={targets.calories}
                  onValueChange={(val) =>
                    setTargets((prev) => ({
                      ...prev,
                      calories: val ?? prev.calories,
                    }))
                  }
                  min={TARGET_BOUNDS.calories.min}
                  max={TARGET_BOUNDS.calories.max}
                  step={50}
                  unit="kcal"
                  size="md"
                />
                <NumberInput
                  label="Protein goal"
                  value={targets.protein}
                  onValueChange={(val) =>
                    setTargets((prev) => ({
                      ...prev,
                      protein: val ?? prev.protein,
                    }))
                  }
                  min={TARGET_BOUNDS.protein.min}
                  max={TARGET_BOUNDS.protein.max}
                  step={5}
                  unit="g"
                  size="md"
                />
                <NumberInput
                  label="Sodium cap"
                  value={targets.sodium}
                  onValueChange={(val) =>
                    setTargets((prev) => ({
                      ...prev,
                      sodium: val ?? prev.sodium,
                    }))
                  }
                  min={TARGET_BOUNDS.sodium.min}
                  max={TARGET_BOUNDS.sodium.max}
                  step={50}
                  unit="mg"
                  size="md"
                />
                <NumberInput
                  label="Potassium"
                  value={targets.potassium}
                  onValueChange={(val) =>
                    setTargets((prev) => ({
                      ...prev,
                      potassium: val ?? prev.potassium,
                    }))
                  }
                  min={TARGET_BOUNDS.potassium.min}
                  max={TARGET_BOUNDS.potassium.max}
                  step={100}
                  unit="mg"
                  size="md"
                />
              </div>
              <p className="px-1 text-center text-[11px] text-[#8E8E93]">
                Sodium warns orange at 80% and red above 100%.
              </p>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-gemini"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: reduce ? 0.12 : 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="space-y-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-[#FF9F0A]" />
                  <h1 className="text-[26px] font-semibold leading-[1.1] tracking-[-0.03em] text-white">
                    Gemini key
                  </h1>
                </div>
                <p className="mt-1.5 text-[13px] text-[#8E8E93]">
                  Private on-device only. Android cloud backups disabled.
                </p>
              </div>

              <div className="ios-card space-y-4 rounded-[22px] p-4">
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
                  <span className="block text-xs font-medium text-[#8E8E93]">Model</span>
                  <SegmentedControl
                    aria-label="Gemini model preset"
                    fullWidth
                    size="sm"
                    value={presetValue}
                    options={PRESET_MODELS.map((preset) => ({
                      value: preset,
                      label: preset,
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
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="mx-auto w-full max-w-md space-y-2.5">
        {step < 2 ? (
          <div className="flex items-center gap-3">
            {step > 0 && (
              <Button
                variant="secondary"
                size="lg"
                onClick={() => {
                  feedbackTap();
                  onStepChange((step - 1) as 0 | 1 | 2);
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
                onStepChange((step + 1) as 0 | 1 | 2);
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
                  onStepChange(1);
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
    </div>
  );
}
