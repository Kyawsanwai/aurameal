import {
  Bell,
  Calculator,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextField } from "@/components/ui/text-field";
import { feedbackSelect, feedbackTap } from "@/lib/feedback";
import {
  calculateRecommendedTargets,
  clampUserProfile,
  clampWaterReminders,
  cmToFtIn,
  ftInToCm,
  kgToLb,
  lbToKg,
} from "@/lib/nutrition";
import { clampTargets, parseBackupKeys } from "@/lib/storage";
import { buildVisionFallbackChain } from "@/lib/gemini";
import {
  DEFAULT_MODEL,
  DEFAULT_TARGETS,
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
  type WaterReminderInterval,
  type WaterReminderSettings,
} from "@/types/nutrition";

export interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: AppSettings;
  targets: DailyTargets;
  focusApiKey?: boolean;
  apiKeyHint?: string | null;
  onSaveSettings: (next: AppSettings) => void;
  onSaveTargets: (next: DailyTargets) => void;
  onReplayOnboarding: () => void;
  onReplayTour: () => void;
}

export function SettingsDialog({
  open,
  onOpenChange,
  settings,
  targets,
  focusApiKey = false,
  apiKeyHint = null,
  onSaveSettings,
  onSaveTargets,
  onReplayOnboarding,
  onReplayTour,
}: SettingsDialogProps) {
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [model, setModel] = useState(settings.model || DEFAULT_MODEL);
  const [backupKeysText, setBackupKeysText] = useState(
    (settings.backupGeminiKeys ?? []).join("\n"),
  );
  const [groqApiKey, setGroqApiKey] = useState(settings.groqApiKey ?? "");
  const [openRouterApiKey, setOpenRouterApiKey] = useState(settings.openRouterApiKey ?? "");
  const [soundEnabled, setSoundEnabled] = useState(settings.soundEnabled !== false);
  const [draftProfile, setDraftProfile] = useState<UserProfile>(() =>
    clampUserProfile(settings.userProfile),
  );
  const [draftReminders, setDraftReminders] = useState<WaterReminderSettings>(() =>
    clampWaterReminders(settings.waterReminders),
  );
  const [draftTargets, setDraftTargets] = useState<DailyTargets>({ ...targets });
  const apiKeyRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setApiKey(settings.apiKey);
      setModel(settings.model || DEFAULT_MODEL);
      setBackupKeysText((settings.backupGeminiKeys ?? []).join("\n"));
      setGroqApiKey(settings.groqApiKey ?? "");
      setOpenRouterApiKey(settings.openRouterApiKey ?? "");
      setSoundEnabled(settings.soundEnabled !== false);
      setDraftProfile(clampUserProfile(settings.userProfile));
      setDraftReminders(clampWaterReminders(settings.waterReminders));
      setDraftTargets({ ...targets });
    }
  }, [open, settings, targets]);

  const activeChain = useMemo(
    () =>
      buildVisionFallbackChain({
        apiKey,
        model,
        backupGeminiKeys: parseBackupKeys(backupKeysText),
        groqApiKey,
        openRouterApiKey,
      }),
    [apiKey, backupKeysText, groqApiKey, model, openRouterApiKey],
  );

  const recommendation = useMemo(
    () => calculateRecommendedTargets(draftProfile),
    [draftProfile],
  );
  const { feet, inches } = cmToFtIn(draftProfile.heightCm);
  const weightLb = kgToLb(draftProfile.weightKg);

  const handleSave = () => {
    feedbackTap();
    const trimmedKey = apiKey.trim();
    const trimmedGroq = groqApiKey.trim();
    const trimmedOpenRouter = openRouterApiKey.trim();
    onSaveSettings({
      ...settings,
      apiKey: trimmedKey,
      apiKeyCleared: trimmedKey.length === 0,
      model: model.trim() || DEFAULT_MODEL,
      backupGeminiKeys: parseBackupKeys(backupKeysText),
      groqApiKey: trimmedGroq,
      groqKeyCleared: trimmedGroq.length === 0,
      openRouterApiKey: trimmedOpenRouter,
      openRouterKeyCleared: trimmedOpenRouter.length === 0,
      soundEnabled,
      userProfile: clampUserProfile(draftProfile),
      waterReminders: clampWaterReminders(draftReminders),
    });
    onSaveTargets(clampTargets(draftTargets));
    onOpenChange(false);
  };

  const handleClearKey = () => {
    feedbackTap();
    setApiKey("");
    onSaveSettings({
      ...settings,
      apiKey: "",
      apiKeyCleared: true,
    });
  };

  const presetValue = PRESET_MODELS.includes(model.trim() as (typeof PRESET_MODELS)[number])
    ? model.trim()
    : PRESET_MODELS[0];

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Settings"
      description="Private on-device Gemini key, body profile, sounds, and hydration alerts."
      initialFocus={focusApiKey ? apiKeyRef : undefined}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" size="md" onClick={handleSave}>
            Save Settings
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {apiKeyHint && (
          <div className="rounded-xl border border-[#FAD9A5] bg-[#FFF2DC] px-3 py-2 text-xs font-medium text-[#A8620C]">
            {apiKeyHint}
          </div>
        )}

        <section className="space-y-3">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#7D716B]">
            Gemini API
          </h3>
          <TextField
            ref={apiKeyRef}
            label="Gemini API key"
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="AIza..."
            hint="Stored only in Android SharedPreferences (backups disabled)."
            size="md"
            clearable
          />
          {settings.apiKey && (
            <Button
              variant="destructive"
              size="sm"
              icon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={handleClearKey}
            >
              Clear saved key
            </Button>
          )}

          <div className="space-y-2 pt-1">
            <span className="block text-xs font-medium text-[#7D716B]">Model preset</span>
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
            label="Custom model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder={DEFAULT_MODEL}
            size="sm"
          />

          <div className="space-y-2.5 rounded-2xl border border-[#2B2320]/8 bg-[#FAF4EE] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7D716B]">
                Auto-Fallback Chain
              </span>
              <span
                data-testid="fallback-chain-badge"
                className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#2B2320] tabular-nums shadow-xs"
              >
                {activeChain.length} {activeChain.length === 1 ? "route" : "routes"}
              </span>
            </div>
            <p className="text-[11px] leading-[1.35] text-[#7D716B]">
              {activeChain.length > 0
                ? activeChain.map((c) => c.label).join(" → ")
                : "Add a Gemini, Groq, or OpenRouter key to enable scanning."}
            </p>

            <div className="space-y-1">
              <label
                htmlFor="backup-gemini-keys"
                className="block text-xs font-medium text-[#2B2320]"
              >
                Backup Gemini keys
              </label>
              <textarea
                id="backup-gemini-keys"
                rows={2}
                value={backupKeysText}
                onChange={(e) => setBackupKeysText(e.target.value)}
                placeholder="Paste extra free Gemini keys (one per line or comma-separated)"
                className="w-full rounded-xl border border-[#2B2320]/10 bg-white px-3 py-2 text-xs text-[#2B2320] placeholder:text-[#A89C95] focus:border-[#EE7A5A] focus:outline-none"
              />
            </div>

            <TextField
              label="Groq API key (free fallback)"
              type="password"
              value={groqApiKey}
              onChange={(e) => setGroqApiKey(e.target.value)}
              placeholder="gsk_..."
              hint="Free Qwen 3.8 vision at console.groq.com"
              size="sm"
              clearable
            />

            <TextField
              label="OpenRouter API key (free fallback)"
              type="password"
              value={openRouterApiKey}
              onChange={(e) => setOpenRouterApiKey(e.target.value)}
              placeholder="sk-or-..."
              hint="Auto-routes to available free vision models at openrouter.ai"
              size="sm"
              clearable
            />
          </div>
        </section>

        <section className="space-y-3 border-t border-[#2B2320]/8 pt-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#3BA3E8]" />
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#7D716B]">
                  Hydration Alerts
                </h3>
                <p className="text-[11px] text-[#7D716B]">
                  Water reminders & high-sodium prompts
                </p>
              </div>
            </div>
            <Button
              variant={draftReminders.enabled ? "primary" : "secondary"}
              size="sm"
              onClick={() => {
                feedbackSelect();
                setDraftReminders((p) => ({ ...p, enabled: !p.enabled }));
              }}
            >
              {draftReminders.enabled ? "On" : "Off"}
            </Button>
          </div>

          <SegmentedControl<string>
            aria-label="Settings reminder interval"
            fullWidth
            size="sm"
            value={String(draftReminders.intervalHours)}
            options={[
              { value: "1", label: "Every 1h" },
              { value: "2", label: "Every 2h" },
              { value: "3", label: "Every 3h" },
            ]}
            onChange={(next) => {
              feedbackSelect();
              setDraftReminders((p) => ({
                ...p,
                intervalHours: Number(next) as WaterReminderInterval,
              }));
            }}
          />

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#2B2320]">High-sodium water alert</span>
            <button
              type="button"
              aria-pressed={draftReminders.sodiumAlertEnabled}
              onClick={() => {
                feedbackSelect();
                setDraftReminders((p) => ({
                  ...p,
                  sodiumAlertEnabled: !p.sodiumAlertEnabled,
                }));
              }}
              className={`ios-press rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                draftReminders.sodiumAlertEnabled
                  ? "border border-[#FAD9A5] bg-[#FFF2DC] text-[#A8620C]"
                  : "border border-[#2B2320]/10 bg-[#F2EAE4] text-[#7D716B]"
              }`}
            >
              {draftReminders.sodiumAlertEnabled ? "On" : "Off"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#2B2320]">Streak reminder</span>
            <button
              type="button"
              aria-pressed={draftReminders.streakReminderEnabled}
              aria-label="Toggle streak reminder"
              onClick={() => {
                feedbackSelect();
                setDraftReminders((p) => ({
                  ...p,
                  streakReminderEnabled: !p.streakReminderEnabled,
                }));
              }}
              className={`ios-press rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                draftReminders.streakReminderEnabled
                  ? "bg-[#EE7A5A] text-white"
                  : "border border-[#2B2320]/10 bg-[#F2EAE4] text-[#7D716B]"
              }`}
            >
              {draftReminders.streakReminderEnabled ? "On" : "Off"}
            </button>
          </div>
        </section>

        <section className="flex items-center justify-between border-t border-[#2B2320]/8 pt-4">
          <div className="flex items-center gap-2.5">
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#EE7A5A]" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#7D716B]" />
            )}
            <div>
              <p className="text-sm font-medium text-[#2B2320]">UI Sound Effects</p>
              <p className="text-[11px] text-[#7D716B]">Subtle tactile audio clicks</p>
            </div>
          </div>
          <Button
            variant={soundEnabled ? "primary" : "secondary"}
            size="sm"
            onClick={() => {
              feedbackSelect();
              setSoundEnabled((prev) => !prev);
            }}
          >
            {soundEnabled ? "On" : "Off"}
          </Button>
        </section>

        <section className="space-y-3 border-t border-[#2B2320]/8 pt-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#7D716B]">
                Body Profile
              </h3>
              <p className="text-[11px] text-[#7D716B] tabular-nums">
                BMR {recommendation.bmr.toLocaleString("en-US")} · TDEE{" "}
                {recommendation.tdee.toLocaleString("en-US")} kcal
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={<Calculator className="h-3.5 w-3.5" />}
              onClick={() => {
                feedbackSelect();
                setDraftTargets(calculateRecommendedTargets(draftProfile).targets);
              }}
            >
              Recalculate
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <SegmentedControl<BiologicalSex>
              aria-label="Profile biological sex"
              fullWidth
              size="sm"
              value={draftProfile.sex}
              options={[
                { value: "male", label: "Male" },
                { value: "female", label: "Female" },
              ]}
              onChange={(next) => {
                feedbackSelect();
                setDraftProfile((p) => clampUserProfile({ ...p, sex: next }));
              }}
            />
            <SegmentedControl<UnitSystem>
              aria-label="Profile measurement units"
              fullWidth
              size="sm"
              value={draftProfile.unitSystem}
              options={[
                { value: "metric", label: "cm · kg" },
                { value: "imperial", label: "ft · lb" },
              ]}
              onChange={(next) => {
                feedbackSelect();
                setDraftProfile((p) => clampUserProfile({ ...p, unitSystem: next }));
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumberInput
              label="Age"
              value={draftProfile.age}
              onValueChange={(v) =>
                v !== null && setDraftProfile((p) => clampUserProfile({ ...p, age: v }))
              }
              min={PROFILE_BOUNDS.age.min}
              max={PROFILE_BOUNDS.age.max}
              step={1}
              unit="yrs"
              size="sm"
            />
            {draftProfile.unitSystem === "metric" ? (
              <NumberInput
                label="Weight"
                value={Math.round(draftProfile.weightKg)}
                onValueChange={(v) =>
                  v !== null && setDraftProfile((p) => clampUserProfile({ ...p, weightKg: v }))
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
                onValueChange={(v) =>
                  v !== null &&
                  setDraftProfile((p) => clampUserProfile({ ...p, weightKg: lbToKg(v) }))
                }
                min={77}
                max={550}
                step={1}
                unit="lb"
                size="sm"
              />
            )}
          </div>

          {draftProfile.unitSystem === "metric" ? (
            <NumberInput
              label="Height"
              value={draftProfile.heightCm}
              onValueChange={(v) =>
                v !== null && setDraftProfile((p) => clampUserProfile({ ...p, heightCm: v }))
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
                onValueChange={(v) =>
                  v !== null &&
                  setDraftProfile((p) =>
                    clampUserProfile({ ...p, heightCm: ftInToCm(v, inches) }),
                  )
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
                onValueChange={(v) =>
                  v !== null &&
                  setDraftProfile((p) =>
                    clampUserProfile({ ...p, heightCm: ftInToCm(feet, v) }),
                  )
                }
                min={0}
                max={11}
                step={1}
                unit="in"
                size="sm"
              />
            </div>
          )}

          <SegmentedControl<ActivityLevel>
            aria-label="Profile activity level"
            fullWidth
            size="sm"
            className="seg-compact"
            value={draftProfile.activity}
            options={[
              { value: "sedentary", label: "Sedentary" },
              { value: "light", label: "Light" },
              { value: "moderate", label: "Moderate" },
              { value: "active", label: "Active" },
            ]}
            onChange={(next) => {
              feedbackSelect();
              setDraftProfile((p) => clampUserProfile({ ...p, activity: next }));
            }}
          />

          <SegmentedControl<DietGoal>
            aria-label="Profile diet goal"
            fullWidth
            size="sm"
            value={draftProfile.goal}
            options={[
              { value: "debloat_cut", label: "De-Bloat" },
              { value: "lean_cut", label: "Lean Cut" },
              { value: "maintain", label: "Maintain" },
            ]}
            onChange={(next) => {
              feedbackSelect();
              setDraftProfile((p) => clampUserProfile({ ...p, goal: next }));
            }}
          />
        </section>

        <section className="space-y-3 border-t border-[#2B2320]/8 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#7D716B]">
              Daily Targets
            </h3>
            <Button
              variant="ghost"
              size="sm"
              icon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => setDraftTargets({ ...DEFAULT_TARGETS })}
            >
              Reset Defaults
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumberInput
              label="Calories"
              value={draftTargets.calories}
              onValueChange={(v) => setDraftTargets((p) => ({ ...p, calories: v ?? p.calories }))}
              min={TARGET_BOUNDS.calories.min}
              max={TARGET_BOUNDS.calories.max}
              step={50}
              unit="kcal"
            />
            <NumberInput
              label="Protein"
              value={draftTargets.protein}
              onValueChange={(v) => setDraftTargets((p) => ({ ...p, protein: v ?? p.protein }))}
              min={TARGET_BOUNDS.protein.min}
              max={TARGET_BOUNDS.protein.max}
              step={5}
              unit="g"
            />
            <NumberInput
              label="Sodium cap"
              value={draftTargets.sodium}
              onValueChange={(v) => setDraftTargets((p) => ({ ...p, sodium: v ?? p.sodium }))}
              min={TARGET_BOUNDS.sodium.min}
              max={TARGET_BOUNDS.sodium.max}
              step={50}
              unit="mg"
            />
            <NumberInput
              label="Potassium goal"
              value={draftTargets.potassium}
              onValueChange={(v) => setDraftTargets((p) => ({ ...p, potassium: v ?? p.potassium }))}
              min={TARGET_BOUNDS.potassium.min}
              max={TARGET_BOUNDS.potassium.max}
              step={100}
              unit="mg"
            />
            <NumberInput
              label="Water goal"
              value={draftTargets.waterMl}
              onValueChange={(v) => setDraftTargets((p) => ({ ...p, waterMl: v ?? p.waterMl }))}
              min={TARGET_BOUNDS.waterMl.min}
              max={TARGET_BOUNDS.waterMl.max}
              step={100}
              unit="ml"
            />
          </div>
        </section>

        <section className="grid grid-cols-1 gap-2 border-t border-[#2B2320]/8 pt-4 sm:grid-cols-2">
          <Button
            variant="secondary"
            size="md"
            onClick={() => {
              onOpenChange(false);
              onReplayTour();
            }}
            className="w-full"
          >
            Replay Guided Tour
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={() => {
              onOpenChange(false);
              onReplayOnboarding();
            }}
            className="w-full"
          >
            Replay Onboarding
          </Button>
        </section>
      </div>
    </Dialog>
  );
}
