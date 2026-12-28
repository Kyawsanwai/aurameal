import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { StatusBar, Style } from "@capacitor/status-bar";

export async function hapticSelection(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Haptics.selectionChanged();
  } catch {
    // Non-fatal on devices without haptics motor.
  }
}

export async function hapticSuccess(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Haptics.notification({ type: NotificationType.Success });
  } catch {
    // Ignore haptic errors.
  }
}

export async function hapticImpactLight(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // Ignore haptic errors.
  }
}

export async function configureStatusBar(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: "#090A0F" });
  } catch {
    // Ignore status bar styling errors on unsupported platforms.
  }
}

export async function registerBackButtonHandler(handler: () => boolean): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) return () => {};
  const listener = await App.addListener("backButton", () => {
    const handled = handler();
    if (!handled) {
      void App.exitApp();
    }
  });
  return () => {
    void listener.remove();
  };
}
