import { AnimatePresence, motion } from "motion/react";
import { Flame, KeyRound, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { NumberInput } from "@/components/ui/number-input";
import { ProgressTracker, type ProgressStep } from "@/components/ui/progress-tracker";
import { TextField } from "@/components/ui/text-field";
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
  const [targets, setTargets] = useState<DailyTargets>({ ...initialTargets });
  const [apiKey, setApiKey] = useState(initialSettings.apiKey);
  const [model, setModel] = useState(initialSettings.model || DEFAULT_MODEL);

  const steps: ProgressStep[] = [
    { id: "welcome", label: "Face de-bloat & macro goals", done: step > 0 },
    { id: "targets", label: "Daily calorie & sodium targets", done: step > 1 },
    { id: "gemini", label: "Connect private Gemini API key", done: false },
  ];

  const handleFinish = (keyValue: string) => {
    const cleanTargets = clampTargets(targets);
    onComplete(
      {
        apiKey: keyValue.trim(),
        model: model.trim() || DEFAULT_MODEL,
        onboardingCompleted: true,
        tourCompleted: initialSettings.tourCompleted,
      },
      cleanTargets,
    );
  };

  return (
    <div
      className="flex min-h-full flex-col justify-between bg-[#090A0F] px-5 pb-8 pt-6 text-[#F4F5F7]"
      style={{
        paddingTop: "max(1.5rem, var(--sat))",
        paddingBottom: "max(2rem, var(--sab))",
      }}
    >
      <div className="mx-auto w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#38BDF8]" />
            <span className="text-sm font-semibold tracking-tight">SculptScan</span>
          </div>
          <Badge tone="info" size="sm">
            Step {step + 1} of 3
          </Badge>
        </div>

        <ProgressTracker
          key={`onb-progress-${step}`}
          title="Setup progress"
          steps={steps}
          autoPlay={false}
          className="w-full"
        />

        {step === 0 && (
          <div className="flex flex-col items-center py-2">
            <OrbHero state="idle" size={160} />
          </div>
        )}

        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div
              key="step-welcome"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="flex flex-col items-center">
                <h1 className="text-center text-2xl font-semibold tracking-tight text-[#F4F5F7]">
                  Scan meals. De-bloat smarter.
                </h1>
                <p className="mt-2 max-w-xs text-center text-sm leading-relaxed text-[#8F96A8]">
                  Instant AI vision breakdown for face puffiness and belly-fat goals, kept 100%
                  private on your phone.
                </p>
              </div>

              <div className="grid gap-3">
                <Card>
                  <CardContent className="flex items-start gap-3 p-3.5">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#34D399]" />
                    <div>
                      <p className="text-sm font-medium text-[#F4F5F7]">
                        Face De-Bloat Balance (Na:K Ratio)
                      </p>
                      <p className="mt-0.5 text-xs text-[#8F96A8]">
                        Flags hidden broth, sauce, and restaurant sodium against your potassium
                        goal.
                      </p>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="flex items-start gap-3 p-3.5">
                    <Flame className="mt-0.5 h-5 w-5 shrink-0 text-[#38BDF8]" />
                    <div>
                      <p className="text-sm font-medium text-[#F4F5F7]">
                        Belly-Fat Deficit & Protein Score
                      </p>
                      <p className="mt-0.5 text-xs text-[#8F96A8]">
                        Rates every meal 1–10 (10 = lean, high-protein, high-fiber) with editable
                        grams.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="step-targets"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-[#F4F5F7]">
                  Set your daily targets
                </h1>
                <p className="mt-1 text-sm text-[#8F96A8]">
                  Pre-filled for lean de-bloat tracking. Adjust anytime in Settings.
                </p>
              </div>

              <div className="space-y-3 rounded-2xl border border-white/10 bg-[#12141D] p-4">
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
                  size="lg"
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
                  size="lg"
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
                  hint="Amber warning at 80%, rose alert above 100%"
                  size="lg"
                />
                <NumberInput
                  label="Potassium goal"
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
                  size="lg"
                />
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-gemini"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-[#F59E0B]" />
                  <h1 className="text-xl font-semibold tracking-tight text-[#F4F5F7]">
                    Connect Gemini API
                  </h1>
                </div>
                <p className="mt-1 text-sm text-[#8F96A8]">
                  Stored privately on this device only (backups disabled). Never sent anywhere
                  except Google Gemini.
                </p>
              </div>

              <div className="space-y-4 rounded-2xl border border-white/10 bg-[#12141D] p-4">
                <TextField
                  label="Gemini API key"
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="AIza..."
                  hint="Create a free key at Google AI Studio (aistudio.google.com)."
                  size="lg"
                  clearable
                />

                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[#8F96A8]">Model preset</span>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_MODELS.map((preset) => {
                      const active = model.trim() === preset;
                      return (
                        <Button
                          key={preset}
                          variant={active ? "primary" : "secondary"}
                          size="sm"
                          onClick={() => setModel(preset)}
                        >
                          {preset}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <TextField
                  label="Custom model ID"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder={DEFAULT_MODEL}
                  size="md"
                  optional
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="mx-auto mt-6 w-full max-w-md space-y-2.5">
        {step < 2 ? (
          <div className="flex items-center gap-3">
            {step > 0 && (
              <Button
                variant="secondary"
                size="lg"
                onClick={() => onStepChange((step - 1) as 0 | 1 | 2)}
                className="flex-1"
              >
                Back
              </Button>
            )}
            <Button
              variant="primary"
              size="lg"
              onClick={() => onStepChange((step + 1) as 0 | 1 | 2)}
              className="flex-1"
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
              className="w-full"
            >
              Start Scanning
            </Button>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="md"
                onClick={() => onStepChange(1)}
                className="flex-1"
              >
                Back
              </Button>
              <Button
                variant="ghost"
                size="md"
                onClick={() => handleFinish("")}
                className="flex-1"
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
