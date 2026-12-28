import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MealAnalysis } from "./types/nutrition";
import { SETTINGS_KEY, getLocalDateKey, getLogsKey } from "./lib/storage";

const mockAnalyzeMeal = vi.fn();
const mockCapturePhoto = vi.fn();
let latestBackHandler: (() => boolean) | null = null;
let latestResumeHandler: (() => void) | null = null;

vi.mock("./components/drops/plasma-orb/plasma-orb", () => ({
  PlasmaOrb: ({ state }: { state?: string }) => (
    <div data-testid="plasma-orb" data-state={state ?? "idle"} />
  ),
}));

vi.mock("thinking-orbs", () => ({
  ThinkingOrb: ({ state }: { state?: string }) => (
    <div data-testid="thinking-orb" data-state={state ?? "working"} />
  ),
}));

vi.mock("border-beam", () => ({
  BorderBeam: ({
    active,
    children,
  }: {
    active?: boolean;
    children: React.ReactNode;
  }) => (
    <div data-testid="border-beam" data-active={String(Boolean(active))}>
      {children}
    </div>
  ),
}));

vi.mock("react-joyride", () => ({
  STATUS: {
    IDLE: "idle",
    READY: "ready",
    WAITING: "waiting",
    RUNNING: "running",
    PAUSED: "paused",
    SKIPPED: "skipped",
    FINISHED: "finished",
  },
  Joyride: ({
    run,
    steps,
    onEvent,
  }: {
    run?: boolean;
    steps: Array<{ target: string; title?: string }>;
    onEvent?: (data: { status: string; type: string }) => void;
  }) =>
    run ? (
      <div data-testid="guided-tour" data-steps={steps.length}>
        <span>Guided Tour ({steps.length})</span>
        <button
          type="button"
          onClick={() => onEvent?.({ status: "finished", type: "tour:end" })}
        >
          Finish Tour
        </button>
        <button
          type="button"
          onClick={() => onEvent?.({ status: "skipped", type: "tour:end" })}
        >
          Skip Tour
        </button>
      </div>
    ) : null,
}));

vi.mock("./lib/gemini", async () => {
  const actual = await vi.importActual<typeof import("./lib/gemini")>("./lib/gemini");
  return {
    ...actual,
    analyzeMealWithGemini: (...args: unknown[]) => mockAnalyzeMeal(...args),
  };
});

vi.mock("./lib/image", async () => {
  const actual = await vi.importActual<typeof import("./lib/image")>("./lib/image");
  return {
    ...actual,
    captureMealPhoto: (...args: unknown[]) => mockCapturePhoto(...args),
    processImageFile: (...args: unknown[]) => mockCapturePhoto(...args),
  };
});

vi.mock("./lib/native", async () => {
  const actual = await vi.importActual<typeof import("./lib/native")>("./lib/native");
  return {
    ...actual,
    registerBackButtonHandler: async (handler: () => boolean) => {
      latestBackHandler = handler;
      return () => {
        if (latestBackHandler === handler) latestBackHandler = null;
      };
    },
    registerAppResumeHandler: async (handler: () => void) => {
      latestResumeHandler = handler;
      return () => {
        if (latestResumeHandler === handler) latestResumeHandler = null;
      };
    },
  };
});

import App from "./App";

const fakePhoto = {
  analysisDataUrl: "data:image/jpeg;base64,analysis",
  analysisBase64: "analysis",
  thumbnailDataUrl: "data:image/jpeg;base64,thumb",
  width: 1024,
  height: 768,
};

const sampleAnalysis: MealAnalysis = {
  mealName: "Chicken Rice Bowl",
  confidence: "High",
  items: [
    {
      id: "ing-1",
      name: "Grilled Chicken",
      grams: 100,
      calories: 165,
      protein: 31,
      carbs: 0,
      fat: 3.6,
      fiber: 0,
      sodium: 900,
      potassium: 300,
      baseGrams: 100,
      baseCalories: 165,
      baseProtein: 31,
      baseCarbs: 0,
      baseFat: 3.6,
      baseFiber: 0,
      baseSodium: 900,
      basePotassium: 300,
    },
    {
      id: "ing-2",
      name: "Jasmine Rice",
      grams: 150,
      calories: 195,
      protein: 4,
      carbs: 42,
      fat: 0.4,
      fiber: 0.6,
      sodium: 600,
      potassium: 200,
      baseGrams: 150,
      baseCalories: 195,
      baseProtein: 4,
      baseCarbs: 42,
      baseFat: 0.4,
      baseFiber: 0.6,
      baseSodium: 600,
      basePotassium: 200,
    },
  ],
  rawTotals: {
    calories: 360,
    protein: 35,
    carbs: 42,
    fat: 4,
    fiber: 0.6,
    sodium: 1500,
    potassium: 500,
  },
  bloatRisk: { level: "High", reason: "High sodium sauce" },
  bellyFatScore: { score: 8, reason: "Strong protein ratio" },
  smartTweaks: ["Use half the sauce", "Add cucumber for potassium"],
};

const originalGetContext = HTMLCanvasElement.prototype.getContext;

beforeEach(() => {
  window.localStorage.clear();
  mockAnalyzeMeal.mockReset();
  mockCapturePhoto.mockReset();
  mockCapturePhoto.mockResolvedValue(fakePhoto);
  latestBackHandler = null;
  latestResumeHandler = null;
  HTMLCanvasElement.prototype.getContext = vi
    .fn()
    .mockReturnValue({}) as typeof originalGetContext;
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute("open", "");
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute("open");
    };
  }
});

afterEach(() => {
  vi.useRealTimers();
  HTMLCanvasElement.prototype.getContext = originalGetContext;
});

function seedApp(overrides: { apiKey?: string; onboardingCompleted?: boolean; tourCompleted?: boolean } = {}) {
  window.localStorage.setItem(
    SETTINGS_KEY,
    JSON.stringify({
      apiKey: overrides.apiKey ?? "",
      model: "gemini-3-flash-preview",
      onboardingCompleted: overrides.onboardingCompleted ?? true,
      tourCompleted: overrides.tourCompleted ?? true,
    }),
  );
}

describe("SculptScan App shell", () => {
  it("transitions from 3-step onboarding into react-joyride guided tour and persists completion", async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText(/Scan meals/i);
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(await screen.findByRole("button", { name: /continue/i }));
    await user.click(await screen.findByRole("button", { name: /skip key for now/i }));

    const tour = await screen.findByTestId("guided-tour");
    expect(tour).toHaveAttribute("data-steps", "4");

    await user.click(screen.getByRole("button", { name: /finish tour/i }));
    expect(screen.queryByTestId("guided-tour")).not.toBeInTheDocument();
    const saved = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) || "{}");
    expect(saved.tourCompleted).toBe(true);
    expect(saved.onboardingCompleted).toBe(true);

    // Replay guided tour from Settings
    await user.click(screen.getByRole("button", { name: /open settings/i }));
    await user.click(await screen.findByRole("button", { name: /replay guided tour/i }));
    expect(await screen.findByTestId("guided-tour")).toBeInTheDocument();
  });

  it("unmounts PlasmaOrb when switching to Today tab and navigates back via EmptyState CTA", async () => {
    const user = userEvent.setup();
    seedApp();
    render(<App />);

    expect(await screen.findByTestId("plasma-orb")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /today/i }));

    expect(screen.queryByTestId("plasma-orb")).not.toBeInTheDocument();
    expect(await screen.findByText(/No meals logged yet/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /scan your first meal/i }));
    expect(await screen.findByTestId("plasma-orb")).toBeInTheDocument();
  });

  it("opens Settings with API key hint when analyzing without a saved key", async () => {
    const user = userEvent.setup();
    seedApp({ apiKey: "" });
    render(<App />);

    const fileInput = (await screen.findByLabelText(/upload meal photo/i)) as HTMLInputElement;
    const file = new File(["img"], "meal.jpg", { type: "image/jpeg" });
    await user.upload(fileInput, file);

    await user.click(await screen.findByRole("button", { name: /analyze meal/i }));
    expect(await screen.findByText(/personal Gemini API key is required/i)).toBeInTheDocument();
  });

  it("mounts ThinkingOrb only after 2s and activates BorderBeam only after 3s during analysis", async () => {
    vi.useFakeTimers();
    seedApp({ apiKey: "AIza-test" });

    let resolveGemini!: (value: MealAnalysis) => void;
    mockAnalyzeMeal.mockImplementation(
      () =>
        new Promise<MealAnalysis>((resolve) => {
          resolveGemini = resolve;
        }),
    );

    render(<App />);
    await act(async () => {
      await Promise.resolve();
    });

    const fileInput = screen.getByLabelText(/upload meal photo/i) as HTMLInputElement;
    const file = new File(["img"], "meal.jpg", { type: "image/jpeg" });
    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [file] } });
      await Promise.resolve();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /analyze meal/i }));
      await Promise.resolve();
    });

    // At 1500ms: neither ThinkingOrb nor active BorderBeam
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(screen.queryByTestId("thinking-orb")).not.toBeInTheDocument();
    expect(screen.getByTestId("border-beam")).toHaveAttribute("data-active", "false");

    // At 2100ms: ThinkingOrb mounted, BorderBeam still inactive
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(screen.getByTestId("thinking-orb")).toBeInTheDocument();
    expect(screen.getByTestId("border-beam")).toHaveAttribute("data-active", "false");

    // At 2500ms: BorderBeam still inactive
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(screen.getByTestId("border-beam")).toHaveAttribute("data-active", "false");

    // At 3100ms: BorderBeam active
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(screen.getByTestId("border-beam")).toHaveAttribute("data-active", "true");

    // Resolve and verify results show up
    await act(async () => {
      resolveGemini(sampleAnalysis);
      await Promise.resolve();
    });
    expect(screen.getByText("Chicken Rice Bowl")).toBeInTheDocument();
  });

  it("edits ingredients with Adjusted badge, supports delete/undo, disables Log Meal when empty, and logs to Today with sodium status & Undo", async () => {
    const user = userEvent.setup();
    seedApp({ apiKey: "AIza-test" });
    mockAnalyzeMeal.mockResolvedValue(sampleAnalysis);

    render(<App />);
    const fileInput = (await screen.findByLabelText(/upload meal photo/i)) as HTMLInputElement;
    await user.upload(fileInput, new File(["img"], "meal.jpg", { type: "image/jpeg" }));
    await user.click(await screen.findByRole("button", { name: /analyze meal/i }));

    expect(await screen.findByText("Chicken Rice Bowl")).toBeInTheDocument();

    // Tap ingredient to edit grams -> Adjusted badge appears
    await user.click(screen.getByRole("button", { name: /edit grilled chicken/i }));
    const gramInput = await screen.findByLabelText(/weight in grams/i);
    await user.clear(gramInput);
    await user.type(gramInput, "200");
    await user.tab();
    await user.click(screen.getByRole("button", { name: /save weight/i }));

    expect(await screen.findByText(/Adjusted from original scan/i)).toBeInTheDocument();

    // Delete both ingredients -> Log Meal disabled -> Undo restores
    await user.click(screen.getByRole("button", { name: /remove grilled chicken/i }));
    expect(await screen.findByText(/removed/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /remove jasmine rice/i }));
    expect(screen.getByRole("button", { name: /log meal/i })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /undo/i }));
    expect(screen.getByRole("button", { name: /log meal/i })).toBeEnabled();

    // Also restore first item via logging second item or check Today tab sodium warning
    await user.click(screen.getByRole("button", { name: /log meal/i }));
    await user.click(screen.getByRole("tab", { name: /today/i }));

    expect(await screen.findByText("Chicken Rice Bowl")).toBeInTheDocument();
    expect(screen.getByText(/Na:K/i)).toBeInTheDocument();
    expect(window.localStorage.getItem(getLogsKey(getLocalDateKey()))).toContain("Chicken Rice Bowl");

    // Delete logged meal -> Undo toast restores it
    await user.click(screen.getByRole("button", { name: /delete chicken rice bowl/i }));
    expect(screen.queryByText("Chicken Rice Bowl")).not.toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: /undo/i }));
    expect(await screen.findByText("Chicken Rice Bowl")).toBeInTheDocument();
  });

  it("closes IngredientEditDialog on hardware Back before stepping Results back to Staged", async () => {
    const user = userEvent.setup();
    seedApp({ apiKey: "AIza-test" });
    mockAnalyzeMeal.mockResolvedValue(sampleAnalysis);

    render(<App />);
    const fileInput = (await screen.findByLabelText(/upload meal photo/i)) as HTMLInputElement;
    await user.upload(fileInput, new File(["img"], "meal.jpg", { type: "image/jpeg" }));
    await user.click(await screen.findByRole("button", { name: /analyze meal/i }));
    expect(await screen.findByText("Chicken Rice Bowl")).toBeInTheDocument();

    // Open IngredientEditDialog
    await user.click(screen.getByRole("button", { name: /edit grilled chicken/i }));
    expect(await screen.findByLabelText(/weight in grams/i)).toBeInTheDocument();

    // Hardware Back should close dialog and stay on Results
    expect(latestBackHandler).not.toBeNull();
    let handled = false;
    act(() => {
      handled = latestBackHandler!();
    });
    expect(handled).toBe(true);
    expect(screen.queryByLabelText(/weight in grams/i)).not.toBeInTheDocument();
    expect(screen.getByText("Chicken Rice Bowl")).toBeInTheDocument();
  });

  it("commits typed gram weight immediately when tapping Save without blurring first", async () => {
    const user = userEvent.setup();
    seedApp({ apiKey: "AIza-test" });
    mockAnalyzeMeal.mockResolvedValue(sampleAnalysis);

    render(<App />);
    const fileInput = (await screen.findByLabelText(/upload meal photo/i)) as HTMLInputElement;
    await user.upload(fileInput, new File(["img"], "meal.jpg", { type: "image/jpeg" }));
    await user.click(await screen.findByRole("button", { name: /analyze meal/i }));
    expect(await screen.findByText("Chicken Rice Bowl")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /edit grilled chicken/i }));
    const gramInput = await screen.findByLabelText(/weight in grams/i);
    await user.clear(gramInput);
    await user.type(gramInput, "200");
    // Click Save weight directly without blurring via tab()
    await user.click(screen.getByRole("button", { name: /save weight/i }));

    expect(await screen.findByText(/200g/i)).toBeInTheDocument();
  });

  it("refreshes dateKey and reloads logs after midnight rollover on resume", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 11, 28, 23, 55, 0));
    seedApp({ apiKey: "AIza-test" });
    window.localStorage.setItem(
      getLogsKey("2026-12-28"),
      JSON.stringify([
        {
          id: "old-meal",
          mealName: "Late Dinner",
          loggedAt: new Date(2026, 11, 28, 22, 0, 0).toISOString(),
          portion: 1,
          adjusted: false,
          totals: sampleAnalysis.rawTotals,
          bloatRisk: { level: "Low", reason: "Fine" },
          bellyFatScore: { score: 8, reason: "Good" },
          contextTags: [],
          note: "",
          thumbnailDataUrl: "",
        },
      ]),
    );

    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<App />);
    await user.click(await screen.findByRole("tab", { name: /today/i }));
    expect(await screen.findByText("Late Dinner")).toBeInTheDocument();

    // Advance past midnight and trigger app resume
    vi.setSystemTime(new Date(2026, 11, 29, 0, 5, 0));
    await act(async () => {
      latestResumeHandler?.();
      await Promise.resolve();
    });

    expect(await screen.findByText(/No meals logged yet/i)).toBeInTheDocument();
    expect(screen.queryByText("Late Dinner")).not.toBeInTheDocument();
  });

  it("clears the bottom nav bar with the sticky Results footer and stacks donut layout for 360px phones", async () => {
    const user = userEvent.setup();
    seedApp({ apiKey: "AIza-test" });
    mockAnalyzeMeal.mockResolvedValue(sampleAnalysis);

    render(<App />);
    const fileInput = (await screen.findByLabelText(/upload meal photo/i)) as HTMLInputElement;
    await user.upload(fileInput, new File(["img"], "meal.jpg", { type: "image/jpeg" }));
    await user.click(await screen.findByRole("button", { name: /analyze meal/i }));
    const rescanBtn = await screen.findByRole("button", { name: /rescan/i });
    expect(rescanBtn.parentElement?.className).toContain("bottom-[calc(84px+var(--sab))]");

    await user.click(screen.getByRole("tab", { name: /today/i }));
    const slate = await screen.findByText(/Balanced slate/i);
    expect(slate.closest(".grid")?.className).toContain("grid-cols-1");
  });
});
