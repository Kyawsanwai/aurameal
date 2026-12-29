import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MealAnalysis } from "./types/nutrition";
import { SETTINGS_KEY, getLocalDateKey, getLogsKey, getWaterKey } from "./lib/storage";

const mockAnalyzeMeal = vi.fn();
const mockCapturePhoto = vi.fn();
const mockSendInstantAlert = vi.fn(
  async (_title: string, _body: string): Promise<"sent_native" | "sent_web" | "in_app_only"> =>
    "in_app_only",
);
const mockSyncWaterReminders = vi.fn(
  async (
    _config: import("./types/nutrition").WaterReminderSettings,
    _targetMl: number,
  ): Promise<{ status: "scheduled" | "disabled" | "denied" | "web_fallback"; count: number }> => ({
    status: "web_fallback",
    count: 7,
  }),
);
const mockSyncStreakReminder = vi.fn(
  async (
    _config: import("./types/nutrition").WaterReminderSettings,
    _streak: import("./types/nutrition").StreakStats,
  ): Promise<{ status: "scheduled" | "disabled" | "denied" | "web_fallback" }> => ({
    status: "web_fallback",
  }),
);
const mockGetAlertDiagnostics = vi.fn(
  async (): Promise<import("./lib/notifications").AlertDiagnostics> => ({
    notifications: "granted",
    exactAlarm: "granted",
  }),
);
const mockOpenExactAlarmSettings = vi.fn(
  async (): Promise<"granted" | "denied" | "unsupported"> => "granted",
);
let latestBackHandler: (() => boolean) | null = null;
let latestResumeHandler: (() => void) | null = null;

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
    analyzeMealWithFallback: async (...args: unknown[]) => ({
      analysis: await mockAnalyzeMeal(...args),
      providerLabel: "Gemini 3 Flash",
      usedFallback: false,
    }),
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

vi.mock("./lib/notifications", async () => {
  const actual = await vi.importActual<typeof import("./lib/notifications")>("./lib/notifications");
  return {
    ...actual,
    getAlertDiagnostics: () => mockGetAlertDiagnostics(),
    openExactAlarmSettings: () => mockOpenExactAlarmSettings(),
    sendInstantAlert: (...args: Parameters<typeof actual.sendInstantAlert>) =>
      mockSendInstantAlert(...args),
    syncWaterReminders: (...args: Parameters<typeof actual.syncWaterReminders>) =>
      mockSyncWaterReminders(...args),
    syncStreakReminder: (...args: Parameters<typeof actual.syncStreakReminder>) =>
      mockSyncStreakReminder(...args),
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

beforeEach(() => {
  window.localStorage.clear();
  mockAnalyzeMeal.mockReset();
  mockCapturePhoto.mockReset();
  mockCapturePhoto.mockResolvedValue(fakePhoto);
  mockSendInstantAlert.mockReset().mockResolvedValue("in_app_only");
  mockSyncWaterReminders.mockReset().mockResolvedValue({ status: "web_fallback", count: 7 });
  mockSyncStreakReminder.mockReset().mockResolvedValue({ status: "web_fallback" });
  mockGetAlertDiagnostics.mockReset().mockResolvedValue({
    notifications: "granted",
    exactAlarm: "granted",
  });
  mockOpenExactAlarmSettings.mockReset().mockResolvedValue("granted");
  latestBackHandler = null;
  latestResumeHandler = null;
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
});

function seedApp(
  overrides: { apiKey?: string; onboardingCompleted?: boolean; tourCompleted?: boolean } = {},
) {
  window.localStorage.setItem(
    SETTINGS_KEY,
    JSON.stringify({
      apiKey: overrides.apiKey ?? "",
      model: "gemini-3-flash-preview",
      onboardingCompleted: overrides.onboardingCompleted ?? true,
      tourCompleted: overrides.tourCompleted ?? true,
      soundEnabled: true,
    }),
  );
}

describe("AuraMeal pastel App shell with Water Counter & Alerts", () => {
  it("transitions from 4-step pastel onboarding into guided tour and persists completion", async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText(/Track calories, sodium, and water from one meal photo/i);
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(await screen.findByRole("button", { name: /skip key for now/i }));

    const tour = await screen.findByTestId("guided-tour");
    expect(tour).toHaveAttribute("data-steps", "4");

    await user.click(screen.getByRole("button", { name: /finish tour/i }));
    expect(screen.queryByTestId("guided-tour")).not.toBeInTheDocument();
    const saved = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) || "{}");
    expect(saved.tourCompleted).toBe(true);
    expect(saved.onboardingCompleted).toBe(true);
    expect(saved.userProfile).toMatchObject({ sex: "male", heightCm: 175, weightKg: 75 });

    // Replay guided tour from Settings
    await user.click(screen.getByRole("button", { name: /open settings/i }));
    await user.click(await screen.findByRole("button", { name: /replay guided tour/i }));
    expect(await screen.findByTestId("guided-tour")).toBeInTheDocument();
  });

  it("toggles Cal AI hero card, ignites streak on water log, and toggles reminders without test buttons", async () => {
    const user = userEvent.setup();
    seedApp();
    render(<App />);

    const heroCard = await screen.findByTestId("sculpt-hero");
    expect(heroCard).toHaveTextContent(/Calories left/i);
    await user.click(heroCard);
    expect(heroCard).toHaveTextContent(/Calories eaten/i);

    // Quick-add +250 ml from Scan ready screen -> ignites day 1 streak!
    await user.click(screen.getByRole("button", { name: /\+250 ml Water/i }));
    await waitFor(() => {
      expect(window.localStorage.getItem(getWaterKey(getLocalDateKey()))).toContain("250");
    });
    expect(await screen.findByTestId("streak-pill")).toHaveTextContent("1d");
    expect(mockSyncStreakReminder).toHaveBeenCalled();

    // Open WaterSheet from header Water Ring button
    await user.click(screen.getByRole("button", { name: /open water counter and alerts/i }));
    const waterDialog = await screen.findByRole("dialog", { name: /Hydration & Alerts/i });

    // Add +500 ml -> undo last removes +500 ml
    await user.click(within(waterDialog).getByRole("button", { name: /\+500 ml/i }));
    await waitFor(() => {
      expect(window.localStorage.getItem(getWaterKey(getLocalDateKey()))).toContain("500");
    });
    await user.click(within(waterDialog).getByRole("button", { name: /undo last/i }));

    // Toggle reminders & streak reminder (test alert buttons removed)
    await user.click(within(waterDialog).getByRole("button", { name: /toggle hydration reminders/i }));
    expect(mockSyncWaterReminders).toHaveBeenCalled();
    await user.click(within(waterDialog).getByRole("button", { name: /toggle streak reminder/i }));
    expect(within(waterDialog).queryByRole("button", { name: /test water alert/i })).not.toBeInTheDocument();
    expect(within(waterDialog).queryByRole("button", { name: /test streak alert/i })).not.toBeInTheDocument();

    // Hardware back closes WaterSheet cleanly
    act(() => {
      expect(latestBackHandler!()).toBe(true);
    });
  });

  it("navigates across Scan, Today (with Water strip), and History (4 metrics)", async () => {
    const user = userEvent.setup();
    seedApp();
    render(<App />);

    expect(await screen.findByTestId("sculpt-hero")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /today/i }));
    expect(await screen.findByRole("button", { name: /add 250 ml water/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /add 250 ml water/i }));
    expect(await screen.findByTestId("today-streak-badge")).toHaveTextContent("1");

    // Open History tab -> switch to Water metric
    await user.click(screen.getByRole("tab", { name: /history/i }));
    expect(await screen.findByText(/Last 7 Days/i)).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /Water/i }));
    expect(screen.getByRole("region", { name: /Water trend/i })).toBeInTheDocument();

    // Jump back to Today -> Scan CTA returns to Scan
    await user.click(screen.getByRole("tab", { name: /today/i }));
    await user.click(await screen.findByRole("button", { name: /Scan your first meal/i }));
    expect(await screen.findByTestId("sculpt-hero")).toBeInTheDocument();
  });

  it("opens Settings with API key hint when analyzing without a saved key", async () => {
    const user = userEvent.setup();
    seedApp({ apiKey: "" });
    render(<App />);

    const fileInput = (await screen.findByLabelText(/upload meal photo/i)) as HTMLInputElement;
    await user.upload(fileInput, new File(["img"], "meal.jpg", { type: "image/jpeg" }));

    await user.click(await screen.findByRole("button", { name: /analyze meal/i }));
    expect(await screen.findByText(/Add a Gemini, Groq, or OpenRouter API key/i)).toBeInTheDocument();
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

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });
    expect(screen.getByTestId("scan-overlay")).toBeInTheDocument();
    expect(screen.getAllByTestId("scan-tag")).toHaveLength(4);
    expect(screen.queryByTestId("scan-mochi")).not.toBeInTheDocument();
    expect(screen.getByTestId("scan-status-pill")).toHaveTextContent(/Estimating calories/i);
    expect(screen.queryByTestId("thinking-orb")).not.toBeInTheDocument();
    expect(screen.getByTestId("border-beam")).toHaveAttribute("data-active", "false");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(screen.getByTestId("thinking-orb")).toBeInTheDocument();
    expect(screen.getByTestId("border-beam")).toHaveAttribute("data-active", "false");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.getByTestId("border-beam")).toHaveAttribute("data-active", "true");

    await act(async () => {
      resolveGemini(sampleAnalysis);
      await Promise.resolve();
    });
    expect(screen.getByText("Chicken Rice Bowl")).toBeInTheDocument();
  });

  it("edits ingredients, triggers high-sodium de-bloat alert on log, and shows logged meal in Today", async () => {
    const user = userEvent.setup();
    seedApp({ apiKey: "AIza-test" });
    mockAnalyzeMeal.mockResolvedValue(sampleAnalysis);

    render(<App />);
    const fileInput = (await screen.findByLabelText(/upload meal photo/i)) as HTMLInputElement;
    await user.upload(fileInput, new File(["img"], "meal.jpg", { type: "image/jpeg" }));
    await user.click(await screen.findByRole("button", { name: /analyze meal/i }));
    expect(await screen.findByText("Chicken Rice Bowl")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Ingredients \(2\)/i }));
    await user.click(await screen.findByRole("button", { name: /edit grilled chicken/i }));

    const gramInput = await screen.findByLabelText(/weight in grams/i);
    await user.clear(gramInput);
    await user.type(gramInput, "200");
    await user.click(screen.getByRole("button", { name: /save weight/i }));
    expect(await screen.findByText(/200g/i)).toBeInTheDocument();

    act(() => {
      expect(latestBackHandler!()).toBe(true);
    });
    expect(await screen.findByText("Adjusted")).toBeInTheDocument();

    // Log high-sodium meal (2400mg > 1800mg cap) -> automatic de-bloat water alert!
    await user.click(screen.getByRole("button", { name: /log meal/i }));
    await waitFor(() => {
      expect(mockSendInstantAlert).toHaveBeenCalledWith(
        "De-Bloat Hydration Alert",
        expect.stringContaining("500 ml"),
      );
    });

    await user.click(screen.getByRole("tab", { name: /today/i }));
    expect(window.localStorage.getItem(getLogsKey(getLocalDateKey()))).toContain("Chicken Rice Bowl");
    await user.click(screen.getByRole("button", { name: /Meals \(1\)/i }));
    const mealsDialog = await screen.findByRole("dialog", { name: /Today's Meals/i });
    expect(within(mealsDialog).getByText("Chicken Rice Bowl")).toBeInTheDocument();
  });

  it("refreshes dateKey and reloads Today/History logs after midnight rollover on resume", async () => {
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

    vi.setSystemTime(new Date(2026, 11, 29, 0, 5, 0));
    await act(async () => {
      latestResumeHandler?.();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(screen.queryByText("Late Dinner")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Meals \(0\)/i })).toBeInTheDocument();
    });
  });
});
