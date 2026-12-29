import { Joyride, STATUS, type EventData, type Step } from "react-joyride";

const TOUR_STEPS: Step[] = [
  {
    target: '[data-tour="orb-scan"]',
    title: "Daily rings & streak",
    content:
      "Track calories left, protein, sodium cap, water, and your 7-day streak at a glance. Tap the main card to switch between remaining and eaten.",
    placement: "bottom",
    skipBeacon: true,
  },
  {
    target: '[data-tour="water-btn"]',
    title: "Water counter & alerts",
    content:
      "Log sips anytime, track your daily hydration ring, and schedule repeating water or high-sodium de-bloat alerts.",
    placement: "bottom",
    skipBeacon: true,
  },
  {
    target: '[data-tour="nav-tabs"]',
    title: "Scan, Today & History",
    content:
      "Switch between Scan, Today's macro & water overview, and the 7-day History chart reviewer — all in one zero-scroll view.",
    placement: "top",
    skipBeacon: true,
  },
  {
    target: '[data-tour="settings-btn"]',
    title: "Profile, key & alerts",
    content:
      "Update your body profile, private on-device Gemini key, notification preferences, or replay this tour anytime.",
    placement: "bottom",
    skipBeacon: true,
  },
];

export interface GuidedTourProps {
  run: boolean;
  onFinish: () => void;
}

export function GuidedTour({ run, onFinish }: GuidedTourProps) {
  const handleEvent = (data: EventData) => {
    if (data.status === STATUS.FINISHED || data.status === STATUS.SKIPPED) {
      onFinish();
    }
  };

  return (
    <Joyride
      run={run}
      continuous
      steps={TOUR_STEPS}
      onEvent={handleEvent}
      options={{
        backgroundColor: "#FFFFFF",
        textColor: "#181512",
        primaryColor: "#181512",
        arrowColor: "#FFFFFF",
        overlayColor: "rgba(24, 21, 18, 0.42)",
        buttons: ["back", "skip", "primary"],
        showProgress: true,
        skipBeacon: true,
        spotlightRadius: 20,
        spotlightPadding: 8,
        zIndex: 1000,
        closeButtonAction: "skip",
        overlayClickAction: false,
      }}
      locale={{
        back: "Back",
        close: "Close",
        last: "Done",
        next: "Next",
        skip: "Skip",
      }}
      styles={{
        tooltip: {
          backgroundColor: "#FFFFFF",
          border: "1px solid rgba(24, 21, 18, 0.1)",
          borderRadius: 20,
          boxShadow: "0 18px 44px rgba(24, 21, 18, 0.18)",
          color: "#181512",
          maxWidth: "min(340px, calc(100vw - 32px))",
          padding: 16,
        },
        tooltipTitle: {
          color: "#181512",
          fontSize: 15,
          fontWeight: 600,
          marginBottom: 6,
        },
        tooltipContent: {
          color: "#5C554F",
          fontSize: 13,
          lineHeight: 1.48,
          padding: "4px 0 8px",
        },
        buttonPrimary: {
          backgroundColor: "#181512",
          color: "#FAF8F5",
          borderRadius: 999,
          fontSize: 13,
          fontWeight: 500,
          padding: "8px 16px",
        },
        buttonBack: {
          color: "#5C554F",
          fontSize: 13,
          marginRight: 8,
        },
        buttonSkip: {
          color: "#5C554F",
          fontSize: 13,
        },
      }}
    />
  );
}
