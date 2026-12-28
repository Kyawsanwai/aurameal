import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, DEFAULT_TARGETS, type AppSettings, type DailyTargets } from "../types/nutrition";
import { OrbHero } from "./OrbHero";
import { OnboardingFlow } from "./OnboardingFlow";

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
  const [step, setStep] = useState<0 | 1 | 2>(0);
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

describe("OrbHero and non-scroll iOS OnboardingFlow", () => {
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

  it("walks through 3 non-scroll iOS steps, unmounts PlasmaOrb off step 1, and saves targets + soundEnabled on skip", async () => {
    const user = userEvent.setup();
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({}) as typeof originalGetContext;
    const onComplete = vi.fn();

    const { container } = render(<OnboardingHarness onComplete={onComplete} />);
    expect(container.firstElementChild?.className).toContain("overflow-hidden");

    // Step 1: 3-bar progress + OrbHero + minimal inline chips
    expect(screen.getByText(/Step 1 of 3/i)).toBeInTheDocument();
    expect(screen.getByTestId("plasma-orb")).toBeInTheDocument();
    expect(screen.getByText(/Na:K Balance/i)).toBeInTheDocument();

    // Advance to Step 2 -> PlasmaOrb MUST unmount synchronously
    await user.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.queryByTestId("plasma-orb")).not.toBeInTheDocument();

    const caloriesInput = await screen.findByLabelText(/daily calories/i);
    expect(caloriesInput).toHaveValue("1,600");
    await user.clear(caloriesInput);
    await user.type(caloriesInput, "1800");

    // Advance to Step 3: API key + SegmentedControl model presets + Skip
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
      },
      {
        calories: 1800,
        protein: 110,
        sodium: 1800,
        potassium: 3500,
      },
    );

    HTMLCanvasElement.prototype.getContext = originalGetContext;
  });
});
