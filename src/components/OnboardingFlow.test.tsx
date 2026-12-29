import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SETTINGS,
  DEFAULT_TARGETS,
  type AppSettings,
  type DailyTargets,
} from "../types/nutrition";
import { OnboardingFlow, type OnboardingStep } from "./OnboardingFlow";
import { SculptHero } from "./SculptHero";

function OnboardingHarness({
  onComplete,
}: {
  onComplete: (settings: AppSettings, targets: DailyTargets) => void;
}) {
  const [step, setStep] = useState<OnboardingStep>(0);
  return (
    <OnboardingFlow
      step={step}
      onStepChange={setStep}
      initialSettings={DEFAULT_SETTINGS}
      initialTargets={DEFAULT_TARGETS}
      onComplete={onComplete}
    />
  );
}

describe("SculptHero and 4-step pastel OnboardingFlow", () => {
  it("renders Cal AI hero ring card, mini rings, and streak strip for onboarding and scan variants", () => {
    const { rerender } = render(<SculptHero variant="onboarding" />);
    expect(screen.getByTestId("sculpt-hero")).toHaveTextContent(/Calories left/i);

    rerender(
      <SculptHero
        variant="scan"
        calories={400}
        calorieGoal={1800}
        protein={45}
        proteinGoal={120}
        sodium={600}
        sodiumGoal={1800}
        waterMl={1000}
        waterGoalMl={2500}
        sodiumStatus="ok"
        streak={{ currentStreak: 3, bestStreak: 5, loggedToday: true, streakAtRisk: false }}
      />,
    );
    expect(screen.getByTestId("sculpt-hero")).toHaveTextContent(/Calories left/i);
    expect(screen.getByTestId("streak-strip")).toBeInTheDocument();
    expect(screen.getByTestId("streak-pill")).toHaveTextContent("3d");
  });

  it("collects body metrics, computes water goal, fine-tunes targets, toggles hydration reminders, and saves", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();

    const { container } = render(<OnboardingHarness onComplete={onComplete} />);
    expect(container.firstElementChild?.className).toContain("overflow-hidden");

    // Step 1: Welcome + SculptHero
    expect(screen.getByText(/Step 1 of 4/i)).toBeInTheDocument();
    expect(screen.getByTestId("sculpt-hero")).toBeInTheDocument();
    expect(screen.getByText(/Track calories, sodium, and water/i)).toBeInTheDocument();

    // Advance to Step 2: Your body
    await user.click(screen.getByRole("button", { name: /continue/i }));

    await user.click(await screen.findByRole("radio", { name: "Female" }));
    const ageInput = screen.getByLabelText(/^age$/i);
    await user.clear(ageInput);
    await user.type(ageInput, "28");
    const weightInput = screen.getByLabelText(/^weight$/i);
    await user.clear(weightInput);
    await user.type(weightInput, "60");
    const heightInput = screen.getByLabelText(/^height$/i);
    await user.clear(heightInput);
    await user.type(heightInput, "165");

    // Toggle imperial units and back
    await user.click(screen.getByRole("radio", { name: "ft · lb" }));
    expect(await screen.findByLabelText(/height \(ft\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/height \(in\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "cm · kg" }));
    expect(await screen.findByLabelText(/^height$/i)).toBeInTheDocument();

    // Advance to Step 3: Activity + Goal + Water goal + Fine-tune sheet
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(await screen.findByRole("radio", { name: "Light" }));
    await user.click(screen.getByRole("radio", { name: /lean cut/i }));
    expect(screen.getByText(/Your daily plan/i)).toBeInTheDocument();
    expect(screen.getByText(/Water goal/i)).toBeInTheDocument();

    // Open Fine-tune sheet, override calories to 1600 and water goal to 2700
    await user.click(screen.getByRole("button", { name: /fine-tune/i }));
    const sheet = await screen.findByRole("dialog", { name: /fine-tune targets/i });
    const calInput = within(sheet).getByLabelText(/daily calories/i);
    await user.clear(calInput);
    await user.type(calInput, "1600");
    const waterInput = within(sheet).getByLabelText(/water goal/i);
    await user.clear(waterInput);
    await user.type(waterInput, "2700");
    await user.click(within(sheet).getByRole("button", { name: /done/i }));

    // Advance to Step 4: Gemini key + Hydration reminders toggle
    await user.click(screen.getByRole("button", { name: /continue/i }));
    const keyInput = await screen.findByLabelText(/gemini api key/i);
    expect(keyInput).toHaveAttribute("type", "password");
    await waitFor(() => {
      expect(screen.getByRole("radio", { name: "3 Flash" })).toBeInTheDocument();
      expect(screen.getByRole("radio", { name: "3.1 Flash Lite" })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /enable hydration reminders/i }));
    await user.click(screen.getByRole("button", { name: /skip key for now/i }));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKey: "",
        model: "gemini-3-flash-preview",
        onboardingCompleted: true,
        tourCompleted: false,
        soundEnabled: true,
        userProfile: {
          sex: "female",
          age: 28,
          heightCm: 165,
          weightKg: 60,
          unitSystem: "metric",
          activity: "light",
          goal: "lean_cut",
        },
        waterReminders: {
          enabled: true,
          intervalHours: 2,
          startHour: 9,
          endHour: 21,
          sodiumAlertEnabled: true,
          streakReminderEnabled: true,
          streakReminderHour: 20,
        },
      }),
      {
        calories: 1600,
        protein: 120,
        sodium: 1800,
        potassium: 3400,
        waterMl: 2700,
      },
    );
  });
});
