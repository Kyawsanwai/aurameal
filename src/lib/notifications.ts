import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import type { StreakStats, WaterReminderSettings } from "../types/nutrition";
import { clampWaterReminders } from "./nutrition";

export const HYDRATION_CHANNEL_ID = "sculptscan-hydration";
export const STREAK_REMINDER_ID = 1099;
const REMINDER_ID_BASE = 1000;
const REMINDER_SLOT_COUNT = 24;

export function computeReminderHours(config: WaterReminderSettings): number[] {
  const c = clampWaterReminders(config);
  const hours: number[] = [];
  for (let h = c.startHour; h <= c.endHour; h += c.intervalHours) {
    hours.push(h);
  }
  return hours;
}

export async function ensureHydrationChannel(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.createChannel({
      id: HYDRATION_CHANNEL_ID,
      name: "Hydration & De-Bloat Alerts",
      description: "Scheduled water reminders and high-sodium de-bloat alerts",
      importance: 4,
      vibration: true,
    });
  } catch {
    // Non-fatal on older Android APIs or web mocks.
  }
}

export async function requestAlertPermission(): Promise<"granted" | "denied" | "unsupported"> {
  if (Capacitor.isNativePlatform()) {
    try {
      const current = await LocalNotifications.checkPermissions();
      if (current.display === "granted") return "granted";
      const next = await LocalNotifications.requestPermissions();
      return next.display === "granted" ? "granted" : "denied";
    } catch {
      return "denied";
    }
  }

  if (typeof Notification === "undefined") return "unsupported";
  if (Notification.permission === "granted") return "granted";
  if (Notification.permission === "denied") return "denied";
  try {
    const result = await Notification.requestPermission();
    return result === "granted" ? "granted" : "denied";
  } catch {
    return "denied";
  }
}

export async function syncWaterReminders(
  config: WaterReminderSettings,
  waterTargetMl: number,
): Promise<{ status: "scheduled" | "disabled" | "denied" | "web_fallback"; count: number }> {
  const clean = clampWaterReminders(config);
  const hours = computeReminderHours(clean);

  if (!Capacitor.isNativePlatform()) {
    if (!clean.enabled) return { status: "disabled", count: 0 };
    return { status: "web_fallback", count: hours.length };
  }

  try {
    await LocalNotifications.cancel({
      notifications: Array.from({ length: REMINDER_SLOT_COUNT }, (_, i) => ({
        id: REMINDER_ID_BASE + i,
      })),
    });
  } catch {
    // Ignore cancellation failures when slots are empty.
  }

  if (!clean.enabled) {
    return { status: "disabled", count: 0 };
  }

  const permission = await requestAlertPermission();
  if (permission !== "granted") {
    return { status: "denied", count: 0 };
  }

  await ensureHydrationChannel();
  const sipMl = 250;
  const targetL = (Math.max(1000, waterTargetMl) / 1000).toFixed(1);

  await LocalNotifications.schedule({
    notifications: hours.map((hour, idx) => ({
      id: REMINDER_ID_BASE + idx,
      title: "Time to hydrate",
      body: `Drink ${sipMl} ml of water toward your ${targetL} L de-bloat goal.`,
      channelId: HYDRATION_CHANNEL_ID,
      schedule: {
        on: { hour, minute: 0 },
        repeats: true,
      },
    })),
  });

  return { status: "scheduled", count: hours.length };
}

export async function syncStreakReminder(
  config: WaterReminderSettings,
  streak: StreakStats,
): Promise<{ status: "scheduled" | "disabled" | "denied" | "web_fallback" }> {
  const clean = clampWaterReminders(config);

  if (!Capacitor.isNativePlatform()) {
    return { status: clean.streakReminderEnabled ? "web_fallback" : "disabled" };
  }

  try {
    await LocalNotifications.cancel({
      notifications: [{ id: STREAK_REMINDER_ID }],
    });
  } catch {
    // Ignore cancellation failures when slot is empty.
  }

  if (!clean.streakReminderEnabled) {
    return { status: "disabled" };
  }

  const permission = await requestAlertPermission();
  if (permission !== "granted") {
    return { status: "denied" };
  }

  await ensureHydrationChannel();
  const title =
    streak.currentStreak > 0
      ? streak.loggedToday
        ? `Keep your ${streak.currentStreak}-day streak alive`
        : `Save your ${streak.currentStreak}-day streak!`
      : "Start a fresh SculptScan streak";
  const body =
    streak.currentStreak > 0
      ? streak.loggedToday
        ? `Scan a meal or drink 250 ml of water to hit day ${streak.currentStreak + 1}.`
        : "Log a meal or 250 ml of water before midnight to protect your streak."
      : "Scan one meal or log 250 ml of water to ignite day 1.";

  if (streak.loggedToday) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(clean.streakReminderHour, 0, 0, 0);
    await LocalNotifications.schedule({
      notifications: [
        {
          id: STREAK_REMINDER_ID,
          title,
          body,
          channelId: HYDRATION_CHANNEL_ID,
          schedule: { at: tomorrow },
        },
      ],
    });
  } else {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: STREAK_REMINDER_ID,
          title,
          body,
          channelId: HYDRATION_CHANNEL_ID,
          schedule: {
            on: { hour: clean.streakReminderHour, minute: 0 },
            repeats: true,
          },
        },
      ],
    });
  }

  return { status: "scheduled" };
}

export async function sendInstantAlert(
  title: string,
  body: string,
): Promise<"sent_native" | "sent_web" | "in_app_only"> {
  if (Capacitor.isNativePlatform()) {
    const permission = await requestAlertPermission();
    if (permission !== "granted") return "in_app_only";
    await ensureHydrationChannel();
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 2000 + (Date.now() % 900),
            title,
            body,
            channelId: HYDRATION_CHANNEL_ID,
            schedule: { at: new Date(Date.now() + 1000) },
          },
        ],
      });
      return "sent_native";
    } catch {
      return "in_app_only";
    }
  }

  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    try {
      new Notification(title, { body });
      return "sent_web";
    } catch {
      return "in_app_only";
    }
  }

  return "in_app_only";
}
