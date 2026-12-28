import { hapticImpactLight, hapticSelection, hapticSuccess } from "./native";
import { closeSound } from "./sounds/close";
import { openSound } from "./sounds/open";
import { selectSound } from "./sounds/select";
import { successSound } from "./sounds/success";
import { tapSound } from "./sounds/tap";

let soundEnabled = true;

export function setFeedbackSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

function safePlay(playFn: () => void): void {
  if (!soundEnabled) return;
  try {
    playFn();
  } catch {
    // Web Audio may be unavailable in jsdom or restricted webviews.
  }
}

export function feedbackTap(): void {
  safePlay(() => tapSound.play({ volume: 0.4 }));
  void hapticImpactLight();
}

export function feedbackSelect(): void {
  safePlay(() => selectSound.play({ volume: 0.42 }));
  void hapticSelection();
}

export function feedbackSuccess(): void {
  safePlay(() => successSound.play({ volume: 0.5 }));
  void hapticSuccess();
}

export function feedbackOpen(): void {
  safePlay(() => openSound.play({ volume: 0.36 }));
}

export function feedbackClose(): void {
  safePlay(() => closeSound.play({ volume: 0.34 }));
}
