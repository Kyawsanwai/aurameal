import { beforeEach, describe, expect, it, vi } from "vitest";

const mockIsNative = vi.fn(() => true);
const mockCreateChannel = vi.fn(async (..._args: unknown[]) => undefined);
const mockCheckPermissions = vi.fn(async (..._args: unknown[]) => ({ display: "granted" }));
const mockRequestPermissions = vi.fn(async (..._args: unknown[]) => ({ display: "granted" }));
const mockCheckExact = vi.fn(async (..._args: unknown[]) => ({ exact_alarm: "granted" }));
const mockChangeExact = vi.fn(async (..._args: unknown[]) => ({ exact_alarm: "granted" }));
const mockSchedule = vi.fn(async (..._args: unknown[]) => ({ notifications: [] }));
const mockCancel = vi.fn(async (..._args: unknown[]) => undefined);

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => mockIsNative(),
  },
}));

vi.mock("@capacitor/local-notifications", () => ({
  LocalNotifications: {
    createChannel: (...args: unknown[]) => mockCreateChannel(...args),
    checkPermissions: (...args: unknown[]) => mockCheckPermissions(...args),
    requestPermissions: (...args: unknown[]) => mockRequestPermissions(...args),
    checkExactNotificationSetting: (...args: unknown[]) => mockCheckExact(...args),
    changeExactNotificationSetting: (...args: unknown[]) => mockChangeExact(...args),
    schedule: (...args: unknown[]) => mockSchedule(...args),
    cancel: (...args: unknown[]) => mockCancel(...args),
  },
}));

import {
  computeReminderHours,
  getAlertDiagnostics,
  HYDRATION_CHANNEL_ID,
  requestAlertPermission,
  sendInstantAlert,
  STREAK_REMINDER_ID,
  syncAllReminders,
  syncStreakReminder,
  syncWaterReminders,
} from "./notifications";

beforeEach(() => {
  mockIsNative.mockReset().mockReturnValue(true);
  mockCreateChannel.mockReset().mockResolvedValue(undefined);
  mockCheckPermissions.mockReset().mockResolvedValue({ display: "granted" });
  mockRequestPermissions.mockReset().mockResolvedValue({ display: "granted" });
  mockCheckExact.mockReset().mockResolvedValue({ exact_alarm: "granted" });
  mockChangeExact.mockReset().mockResolvedValue({ exact_alarm: "granted" });
  mockSchedule.mockReset().mockResolvedValue({ notifications: [] });
  mockCancel.mockReset().mockResolvedValue(undefined);
});

describe("hydration notifications engine", () => {
  it("computes deterministic daily reminder hours across start, end, and interval", () => {
    expect(
      computeReminderHours({
        enabled: true,
        intervalHours: 2,
        startHour: 9,
        endHour: 21,
        sodiumAlertEnabled: true,
        streakReminderEnabled: true,
        streakReminderHour: 20,
      }),
    ).toEqual([9, 11, 13, 15, 17, 19, 21]);

    expect(
      computeReminderHours({
        enabled: true,
        intervalHours: 3,
        startHour: 8,
        endHour: 20,
        sodiumAlertEnabled: false,
        streakReminderEnabled: true,
        streakReminderHour: 20,
      }),
    ).toEqual([8, 11, 14, 17, 20]);
  });

  it("cancels existing reminder slots and does not schedule when disabled", async () => {
    const res = await syncWaterReminders(
      {
        enabled: false,
        intervalHours: 2,
        startHour: 9,
        endHour: 21,
        sodiumAlertEnabled: true,
        streakReminderEnabled: true,
        streakReminderHour: 20,
      },
      2800,
    );
    expect(res).toEqual({ status: "disabled", count: 0 });
    expect(mockCancel).toHaveBeenCalledTimes(1);
    expect(mockSchedule).not.toHaveBeenCalled();
  });

  it("schedules repeating daily wakeup alarms (allowWhileIdle) on a high-importance channel", async () => {
    const res = await syncWaterReminders(
      {
        enabled: true,
        intervalHours: 2,
        startHour: 9,
        endHour: 15,
        sodiumAlertEnabled: true,
        streakReminderEnabled: true,
        streakReminderHour: 20,
      },
      3000,
    );
    expect(res).toEqual({ status: "scheduled", count: 4 });
    expect(mockCreateChannel).toHaveBeenCalledWith(
      expect.objectContaining({
        id: HYDRATION_CHANNEL_ID,
        importance: 5,
        visibility: 1,
        vibration: true,
      }),
    );
    expect(mockCancel).toHaveBeenCalledTimes(1);
    expect(mockSchedule).toHaveBeenCalledTimes(1);
    const payload = (mockSchedule.mock.calls[0] as unknown as [
      {
        notifications: Array<{
          id: number;
          channelId: string;
          smallIcon?: string;
          schedule: { repeats: boolean; on: { hour: number; minute: number }; allowWhileIdle?: boolean };
        }>;
      },
    ])[0];
    expect(payload.notifications).toHaveLength(4);
    expect(payload.notifications.map((n) => n.id)).toEqual([1000, 1001, 1002, 1003]);
    expect(payload.notifications.map((n) => n.schedule.on.hour)).toEqual([9, 11, 13, 15]);
    expect(payload.notifications[0].schedule.repeats).toBe(true);
    expect(payload.notifications[0].schedule.allowWhileIdle).toBe(true);
    expect(payload.notifications[0].smallIcon).toBe("ic_stat_aurameal");
    expect(payload.notifications[0].channelId).toBe(HYDRATION_CHANNEL_ID);
  });

  it("serializes concurrent permission requests so Android never drops parallel calls", async () => {
    mockCheckPermissions.mockResolvedValue({ display: "prompt" });
    let resolvePrompt!: (val: { display: string }) => void;
    mockRequestPermissions.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePrompt = resolve;
        }),
    );

    const p1 = requestAlertPermission();
    const p2 = requestAlertPermission();
    await Promise.resolve();
    resolvePrompt({ display: "granted" });

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toBe("granted");
    expect(r2).toBe("granted");
    expect(mockRequestPermissions).toHaveBeenCalledTimes(1);
  });

  it("returns denied when Android notification permission is rejected", async () => {
    mockCheckPermissions.mockResolvedValue({ display: "prompt" });
    mockRequestPermissions.mockResolvedValue({ display: "denied" });

    const res = await syncWaterReminders(
      {
        enabled: true,
        intervalHours: 2,
        startHour: 9,
        endHour: 21,
        sodiumAlertEnabled: true,
        streakReminderEnabled: true,
        streakReminderHour: 20,
      },
      2500,
    );
    expect(res).toEqual({ status: "denied", count: 0 });
    expect(mockSchedule).not.toHaveBeenCalled();
  });

  it("handles web fallback for syncWaterReminders and sendInstantAlert", async () => {
    mockIsNative.mockReturnValue(false);
    const webSync = await syncWaterReminders(
      {
        enabled: true,
        intervalHours: 2,
        startHour: 9,
        endHour: 13,
        sodiumAlertEnabled: true,
        streakReminderEnabled: true,
        streakReminderHour: 20,
      },
      2500,
    );
    expect(webSync).toEqual({ status: "web_fallback", count: 3 });

    const webAlert = await sendInstantAlert("Hydration Check", "Drink 250 ml");
    expect(["sent_web", "in_app_only"]).toContain(webAlert);
  });

  it("sends instant native notification immediately without AlarmManager schedule delay", async () => {
    const res = await sendInstantAlert("De-Bloat Hydration Alert", "Drink 500 ml now");
    expect(res).toBe("sent_native");
    expect(mockCreateChannel).toHaveBeenCalledTimes(1);
    expect(mockSchedule).toHaveBeenCalledTimes(1);
    const payload = (mockSchedule.mock.calls[0] as unknown as [
      { notifications: Array<{ title: string; channelId: string; schedule?: unknown }> },
    ])[0];
    expect(payload.notifications[0].channelId).toBe(HYDRATION_CHANNEL_ID);
    expect(payload.notifications[0].schedule).toBeUndefined();
  });

  it("schedules streak reminder with allowWhileIdle tomorrow when loggedToday and repeating daily otherwise", async () => {
    const disabled = await syncStreakReminder(
      {
        enabled: false,
        intervalHours: 2,
        startHour: 9,
        endHour: 21,
        sodiumAlertEnabled: true,
        streakReminderEnabled: false,
        streakReminderHour: 20,
      },
      { currentStreak: 3, bestStreak: 3, loggedToday: false, streakAtRisk: true },
    );
    expect(disabled).toEqual({ status: "disabled" });
    expect(mockCancel).toHaveBeenCalledWith({ notifications: [{ id: STREAK_REMINDER_ID }] });

    mockSchedule.mockClear();
    const tomorrowRes = await syncStreakReminder(
      {
        enabled: false,
        intervalHours: 2,
        startHour: 9,
        endHour: 21,
        sodiumAlertEnabled: true,
        streakReminderEnabled: true,
        streakReminderHour: 21,
      },
      { currentStreak: 4, bestStreak: 4, loggedToday: true, streakAtRisk: false },
    );
    expect(tomorrowRes).toEqual({ status: "scheduled" });
    const tomorrowPayload = (mockSchedule.mock.calls[0] as unknown as [
      {
        notifications: Array<{
          id: number;
          channelId: string;
          schedule: { at?: Date; repeats?: boolean; allowWhileIdle?: boolean };
        }>;
      },
    ])[0];
    expect(tomorrowPayload.notifications[0].id).toBe(STREAK_REMINDER_ID);
    expect(tomorrowPayload.notifications[0].channelId).toBe(HYDRATION_CHANNEL_ID);
    expect(tomorrowPayload.notifications[0].schedule.at).toBeInstanceOf(Date);
    expect(tomorrowPayload.notifications[0].schedule.at?.getHours()).toBe(21);
    expect(tomorrowPayload.notifications[0].schedule.allowWhileIdle).toBe(true);

    mockSchedule.mockClear();
    const dailyRes = await syncStreakReminder(
      {
        enabled: false,
        intervalHours: 2,
        startHour: 9,
        endHour: 21,
        sodiumAlertEnabled: true,
        streakReminderEnabled: true,
        streakReminderHour: 19,
      },
      { currentStreak: 2, bestStreak: 2, loggedToday: false, streakAtRisk: true },
    );
    expect(dailyRes).toEqual({ status: "scheduled" });
    const dailyPayload = (mockSchedule.mock.calls[0] as unknown as [
      {
        notifications: Array<{
          id: number;
          channelId: string;
          schedule: { repeats?: boolean; allowWhileIdle?: boolean; on?: { hour: number; minute: number } };
        }>;
      },
    ])[0];
    expect(dailyPayload.notifications[0].schedule.on).toEqual({ hour: 19, minute: 0 });
    expect(dailyPayload.notifications[0].schedule.repeats).toBe(true);
    expect(dailyPayload.notifications[0].schedule.allowWhileIdle).toBe(true);
  });

  it("syncs water and streak sequentially and reads Android alarm diagnostics", async () => {
    mockCheckExact.mockResolvedValue({ exact_alarm: "denied" });
    const diag = await getAlertDiagnostics();
    expect(diag).toEqual({ notifications: "granted", exactAlarm: "denied" });

    const res = await syncAllReminders(
      {
        enabled: true,
        intervalHours: 3,
        startHour: 9,
        endHour: 15,
        sodiumAlertEnabled: true,
        streakReminderEnabled: true,
        streakReminderHour: 20,
      },
      2600,
      { currentStreak: 1, bestStreak: 1, loggedToday: false, streakAtRisk: true },
    );
    expect(res.water).toEqual({ status: "scheduled", count: 3 });
    expect(res.streak).toEqual({ status: "scheduled" });
  });
});
