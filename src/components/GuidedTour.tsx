import { Joyride, STATUS, type EventData, type Step } from "react-joyride";

const TOUR_STEPS: Step[] = [
  {
    target: '[data-tour="orb-scan"]',
    title: "Scan any meal",
    content:
      "Snap a photo or pick from your gallery. SculptScan estimates ingredients, calories, protein, sodium, potassium, and your fit score.",
    placement: "bottom",
    skipBeacon: true,
  },
  {
    target: '[data-tour="dynamic-island"]',
    title: "Live status pill",
    content:
      "Tracks your remaining daily budget, sodium alerts, AI analysis progress, and logged confirmations.",
    placement: "bottom",
    skipBeacon: true,
  },
  {
    target: '[data-tour="nav-tabs"]',
    title: "Scan, Today & History",
    content:
      "Switch between Scan, Today's macro donut, and the 7-day History chart reviewer — all in one zero-scroll view.",
    placement: "top",
    skipBeacon: true,
  },
  {
    target: '[data-tour="settings-btn"]',
    title: "API key, sounds & targets",
    content:
      "Update your private on-device Gemini key, model ID, UI sound effects, daily targets, or replay this tour anytime.",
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
        backgroundColor: "#1C1C1E",
        textColor: "#FFFFFF",
        primaryColor: "#0A84FF",
        arrowColor: "#1C1C1E",
        overlayColor: "rgba(0, 0, 0, 0.78)",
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
          backgroundColor: "#1C1C1E",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          borderRadius: 20,
          boxShadow: "0 24px 64px rgba(0, 0, 0, 0.75)",
          color: "#FFFFFF",
          maxWidth: "min(340px, calc(100vw - 32px))",
          padding: 16,
        },
        tooltipTitle: {
          color: "#FFFFFF",
          fontSize: 15,
          fontWeight: 600,
          marginBottom: 6,
        },
        tooltipContent: {
          color: "#AEAEB2",
          fontSize: 13,
          lineHeight: 1.48,
          padding: "4px 0 8px",
        },
        buttonPrimary: {
          backgroundColor: "#0A84FF",
          color: "#FFFFFF",
          borderRadius: 999,
          fontSize: 13,
          fontWeight: 600,
          padding: "8px 16px",
        },
        buttonBack: {
          color: "#8E8E93",
          fontSize: 13,
          marginRight: 8,
        },
        buttonSkip: {
          color: "#8E8E93",
          fontSize: 13,
        },
      }}
    />
  );
}
