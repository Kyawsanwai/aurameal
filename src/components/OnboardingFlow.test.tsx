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
import { OrbHero } from "./OrbHero";
import { OnboardingFlow, type OnboardingStep } from "./OnboardingFlow";

vi.mock("./drops/plasma-orb/plasma-orb", () => ({
  PlasmaOrb: ({ state }: { state?: string }) => (
    <div data-testid="plasma-orb" data-state={state ?? "idle"} />
  ),
}));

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

describe("OrbHero and 4-step personalized OnboardingFlow", () => {
  it("renders CSS fallback instead of PlasmaOrb when prefers-reduced-motion is reduce", () => {
    const original = window.matchMedia;
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue(null) as typeof originalGetContext;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    render(<OrbHero state="idle" />);
    expect(screen.getByTestId("orb-fallback")).toBeInTheDocument();
    expect(screen.queryByTestId("plasma-orb")).not.toBeInTheDocument();

    window.matchMedia = original;
    HTMLCanvasElement.prototype.getContext = originalGetContext;
  });

  it("unmounts PlasmaOrb when active is false without removing wrapper", () => {
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({}) as typeof originalGetContext;

    const { rerender } = render(<OrbHero state="idle" active />);
    expect(screen.getByTestId("plasma-orb")).toBeInTheDocument();

    rerender(<OrbHero state="idle" active={false} />);
    expect(screen.queryByTestId("plasma-orb")).not.toBeInTheDocument();
    expect(screen.getByTestId("orb-fallback")).toBeInTheDocument();

    HTMLCanvasElement.prototype.getContext = originalGetContext;
  });

  it("collects body metrics, toggles imperial units, computes live plan, fine-tunes targets, and saves profile + targets", async () => {
    const user = userEvent.setup();
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({}) as typeof originalGetContext;
    const onComplete = vi.fn();

    const { container } = render(<OnboardingHarness onComplete={onComplete} />);
    expect(container.firstElementChild?.className).toContain("overflow-hidden");

    // Step 1: Welcome + OrbHero
    expect(screen.getByText(/Step 1 of 4/i)).toBeInTheDocument();
    expect(screen.getByTestId("plasma-orb")).toBeInTheDocument();
    expect(screen.getByText(/Body-Tuned Plan/i)).toBeInTheDocument();

    // Advance to Step 2 -> PlasmaOrb MUST unmount synchronously
    await user.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.queryByTestId("plasma-orb")).not.toBeInTheDocument();

    // Select Female, enter Age 28, Weight 60 kg, Height 165 cm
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

    // Toggle imperial units and confirm ft/in inputs render, then switch back
    await user.click(screen.getByRole("radio", { name: "ft · lb" }));
    expect(await screen.findByLabelText(/height \(ft\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/height \(in\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "cm · kg" }));
    expect(await screen.findByLabelText(/^height$/i)).toBeInTheDocument();

    // Advance to Step 3: Activity + Goal + Fine-tune sheet
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(await screen.findByRole("radio", { name: "Light" }));
    await user.click(screen.getByRole("radio", { name: /lean cut/i }));
    expect(screen.getByText(/Your custom plan/i)).toBeInTheDocument();

    // Open Fine-tune sheet, override calories to 1600, confirm
    await user.click(screen.getByRole("button", { name: /fine-tune/i }));
    const sheet = await screen.findByRole("dialog", { name: /fine-tune targets/i });
    const calInput = within(sheet).getByLabelText(/daily calories/i);
    await user.clear(calInput);
    await user.type(calInput, "1600");
    await user.click(within(sheet).getByRole("button", { name: /done/i }));

    // Advance to Step 4: Gemini key
    await user.click(screen.getByRole("button", { name: /continue/i }));
    const keyInput = await screen.findByLabelText(/gemini api key/i);
    expect(keyInput).toHaveAttribute("type", "password");
    await waitFor(() => {
      expect(screen.getByRole("radio", { name: "gemini-3-flash-preview" })).toBeInTheDocument();
      expect(screen.getByRole("radio", { name: "gemini-2.5-flash" })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /skip key for now/i }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith(
      {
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
      },
      {
        calories: 1600,
        protein: 120,
        sodium: 1800,
        potassium: 3400,
      },
    );

    HTMLCanvasElement.prototype.getContext = originalGetContext;
  });
});
