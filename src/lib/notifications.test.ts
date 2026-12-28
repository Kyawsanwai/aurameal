import { beforeEach, describe, expect, it, vi } from "vitest";

const mockIsNative = vi.fn(() => true);
const mockCreateChannel = vi.fn(async (..._args: unknown[]) => undefined);
const mockCheckPermissions = vi.fn(async (..._args: unknown[]) => ({ display: "granted" }));
const mockRequestPermissions = vi.fn(async (..._args: unknown[]) => ({ display: "granted" }));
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
    schedule: (...args: unknown[]) => mockSchedule(...args),
    cancel: (...args: unknown[]) => mockCancel(...args),
  },
}));

import {
  computeReminderHours,
  HYDRATION_CHANNEL_ID,
  sendInstantAlert,
  syncWaterReminders,
} from "./notifications";

beforeEach(() => {
  mockIsNative.mockReset().mockReturnValue(true);
  mockCreateChannel.mockReset().mockResolvedValue(undefined);
  mockCheckPermissions.mockReset().mockResolvedValue({ display: "granted" });
  mockRequestPermissions.mockReset().mockResolvedValue({ display: "granted" });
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
      }),
    ).toEqual([9, 11, 13, 15, 17, 19, 21]);

    expect(
      computeReminderHours({
        enabled: true,
        intervalHours: 3,
        startHour: 8,
        endHour: 20,
        sodiumAlertEnabled: false,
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
      },
      2800,
    );
    expect(res).toEqual({ status: "disabled", count: 0 });
    expect(mockCancel).toHaveBeenCalledTimes(1);
    expect(mockSchedule).not.toHaveBeenCalled();
  });

  it("schedules repeating daily channel alerts on native Android without exact alarms", async () => {
    const res = await syncWaterReminders(
      {
        enabled: true,
        intervalHours: 2,
        startHour: 9,
        endHour: 15,
        sodiumAlertEnabled: true,
      },
      3000,
    );
    expect(res).toEqual({ status: "scheduled", count: 4 });
    expect(mockCreateChannel).toHaveBeenCalledWith(
      expect.objectContaining({ id: HYDRATION_CHANNEL_ID, importance: 4 }),
    );
    expect(mockCancel).toHaveBeenCalledTimes(1);
    expect(mockSchedule).toHaveBeenCalledTimes(1);
    const payload = (mockSchedule.mock.calls[0] as unknown as [
      { notifications: Array<{ id: number; channelId: string; schedule: { repeats: boolean; on: { hour: number; minute: number }; allowWhileIdle?: boolean } }> },
    ])[0];
    expect(payload.notifications).toHaveLength(4);
    expect(payload.notifications.map((n) => n.id)).toEqual([1000, 1001, 1002, 1003]);
    expect(payload.notifications.map((n) => n.schedule.on.hour)).toEqual([9, 11, 13, 15]);
    expect(payload.notifications[0].schedule.repeats).toBe(true);
    expect(payload.notifications[0].channelId).toBe(HYDRATION_CHANNEL_ID);
    expect(payload.notifications[0].schedule.allowWhileIdle).toBeUndefined();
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
      },
      2500,
    );
    expect(webSync).toEqual({ status: "web_fallback", count: 3 });

    const webAlert = await sendInstantAlert("Hydration Check", "Drink 250 ml");
    expect(["sent_web", "in_app_only"]).toContain(webAlert);
  });

  it("sends instant native notification on Android when permission is granted", async () => {
    const res = await sendInstantAlert("De-Bloat Alert", "Drink 500 ml now");
    expect(res).toBe("sent_native");
    expect(mockCreateChannel).toHaveBeenCalledTimes(1);
    expect(mockSchedule).toHaveBeenCalledTimes(1);
  });
});
