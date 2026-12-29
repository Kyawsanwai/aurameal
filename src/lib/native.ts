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
    await StatusBar.setStyle({ style: Style.Light });
    await StatusBar.setBackgroundColor({ color: "#F6F3EE" });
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

export async function registerAppResumeHandler(handler: () => void): Promise<() => void> {
  const onVisibility = () => {
    if (document.visibilityState === "visible") {
      handler();
    }
  };
  document.addEventListener("visibilitychange", onVisibility);

  let removeCap: (() => void) | null = null;
  if (Capacitor.isNativePlatform()) {
    const listener = await App.addListener("appStateChange", ({ isActive }) => {
      if (isActive) handler();
    });
    removeCap = () => {
      void listener.remove();
    };
  }

  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    removeCap?.();
  };
}
