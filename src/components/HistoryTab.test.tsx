import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { DayHistoryEntry } from "@/lib/storage";
import { DEFAULT_TARGETS } from "@/types/nutrition";
import { HistoryTab } from "./HistoryTab";

const sampleDays: DayHistoryEntry[] = [
  {
    dateKey: "2026-12-26",
    shortDay: "Sat",
    dayNum: "26",
    fullDate: "Sat, Dec 26",
    meals: [
      {
        id: "m-sat",
        mealName: "Ramen Bowl",
        loggedAt: "2026-12-26T12:00:00.000Z",
        portion: 1,
        adjusted: false,
        totals: { calories: 680, protein: 28, carbs: 80, fat: 26, fiber: 4, sodium: 2100, potassium: 450 },
        bloatRisk: { level: "High", reason: "Salty broth" },
        bellyFatScore: { score: 4, reason: "Heavy sodium and refined carbs" },
        contextTags: ["Restaurant"],
        note: "",
        thumbnailDataUrl: "",
      },
    ],
    totals: { calories: 680, protein: 28, carbs: 80, fat: 26, fiber: 4, sodium: 2100, potassium: 450 },
    waterMl: 1500,
  },
  {
    dateKey: "2026-12-27",
    shortDay: "Sun",
    dayNum: "27",
    fullDate: "Sun, Dec 27",
    meals: [],
    totals: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sodium: 0, potassium: 0 },
    waterMl: 0,
  },
  {
    dateKey: "2026-12-28",
    shortDay: "Mon",
    dayNum: "28",
    fullDate: "Mon, Dec 28",
    meals: [
      {
        id: "m-mon",
        mealName: "Salmon Salad",
        loggedAt: "2026-12-28T12:00:00.000Z",
        portion: 1,
        adjusted: false,
        totals: { calories: 520, protein: 42, carbs: 18, fat: 28, fiber: 7, sodium: 420, potassium: 980 },
        bloatRisk: { level: "Low", reason: "Clean" },
        bellyFatScore: { score: 9, reason: "Lean protein" },
        contextTags: ["Homemade"],
        note: "",
        thumbnailDataUrl: "",
      },
    ],
    totals: { calories: 520, protein: 42, carbs: 18, fat: 28, fiber: 7, sodium: 420, potassium: 980 },
    waterMl: 2000,
  },
];

describe("HistoryTab 7-day reviewer with animated LineChart", () => {
  it("switches chart metric via SegmentedControl and selects a past day to review meals in sheet", async () => {
    const user = userEvent.setup();
    const onOpenDayMeals = vi.fn();

    render(
      <HistoryTab
        days={sampleDays}
        targets={DEFAULT_TARGETS}
        selectedDateKey="2026-12-28"
        onSelectDate={() => {}}
        onOpenDayMeals={onOpenDayMeals}
      />,
    );

    expect(screen.getByText(/Last 7 Days/i)).toBeInTheDocument();
    expect(screen.getByText(/Goal 1,600 kcal/i)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: /Calories trend/i })).toBeInTheDocument();

    // Switch metric to Sodium
    await user.click(screen.getByRole("radio", { name: /Sodium/i }));
    expect(screen.getByText(/Cap 1,800 mg/i)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: /Sodium trend/i })).toBeInTheDocument();

    // Switch metric to Na:K
    await user.click(screen.getByRole("radio", { name: /Na:K/i }));
    expect(screen.getByText(/Target under 0.6/i)).toBeInTheDocument();

    // Switch metric to Water
    await user.click(screen.getByRole("radio", { name: /Water/i }));
    expect(screen.getByText(/Goal 2.5 L/i)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: /Water trend/i })).toBeInTheDocument();

    // Trigger Review Meals sheet
    await user.click(screen.getByRole("button", { name: /Review Meals/i }));
    expect(onOpenDayMeals).toHaveBeenCalledWith("2026-12-28");
  });
});
