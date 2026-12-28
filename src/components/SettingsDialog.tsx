import { RotateCcw, Trash2, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextField } from "@/components/ui/text-field";
import { feedbackSelect, feedbackTap } from "@/lib/feedback";
import { clampTargets } from "@/lib/storage";
import {
  DEFAULT_MODEL,
  DEFAULT_TARGETS,
  PRESET_MODELS,
  TARGET_BOUNDS,
  type AppSettings,
  type DailyTargets,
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
  const [soundEnabled, setSoundEnabled] = useState(settings.soundEnabled !== false);
  const [draftTargets, setDraftTargets] = useState<DailyTargets>({ ...targets });
  const apiKeyRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setApiKey(settings.apiKey);
      setModel(settings.model || DEFAULT_MODEL);
      setSoundEnabled(settings.soundEnabled !== false);
      setDraftTargets({ ...targets });
    }
  }, [open, settings, targets]);

  const handleSave = () => {
    feedbackTap();
    onSaveSettings({
      ...settings,
      apiKey: apiKey.trim(),
      model: model.trim() || DEFAULT_MODEL,
      soundEnabled,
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
      description="Private on-device Gemini key, model ID, sounds, and targets."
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
          <div className="rounded-xl border border-[#FF9F0A]/35 bg-[#FF9F0A]/12 px-3 py-2 text-xs text-[#FFD60A]">
            {apiKeyHint}
          </div>
        )}

        <section className="space-y-3">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#8E8E93]">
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
            <span className="block text-xs font-medium text-[#8E8E93]">Model preset</span>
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
            label="Custom model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder={DEFAULT_MODEL}
            size="sm"
          />
        </section>

        <section className="flex items-center justify-between border-t border-white/10 pt-4">
          <div className="flex items-center gap-2.5">
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#0A84FF]" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#8E8E93]" />
            )}
            <div>
              <p className="text-sm font-medium text-white">UI Sound Effects</p>
              <p className="text-[11px] text-[#8E8E93]">Subtle tactile audio clicks</p>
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

        <section className="space-y-3 border-t border-white/10 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#8E8E93]">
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
          </div>
        </section>

        <section className="grid grid-cols-1 gap-2 border-t border-white/10 pt-4 sm:grid-cols-2">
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
