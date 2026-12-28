import { Joyride, STATUS, type EventData, type Step } from "react-joyride";

const TOUR_STEPS: Step[] = [
  {
    target: '[data-tour="orb-scan"]',
    title: "Scan any meal",
    content:
      "Snap a photo or pick from your gallery. SculptScan estimates ingredients, calories, protein, fiber, sodium, and potassium.",
    placement: "bottom",
    skipBeacon: true,
  },
  {
    target: '[data-tour="dynamic-island"]',
    title: "Live status pill",
    content:
      "Tracks your remaining daily calorie budget, sodium alerts, AI analysis progress, and logged confirmations.",
    placement: "bottom",
    skipBeacon: true,
  },
  {
    target: '[data-tour="nav-tabs"]',
    title: "Switch between Scan & Today",
    content:
      "Jump to Today anytime for your macro donut chart, Na:K de-bloat ratio, and swipe-to-delete meal log.",
    placement: "top",
    skipBeacon: true,
  },
  {
    target: '[data-tour="settings-btn"]',
    title: "API key & daily targets",
    content:
      "Update your private on-device Gemini API key, model ID, daily targets, or replay onboarding and this tour anytime.",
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
        backgroundColor: "#12141D",
        textColor: "#F4F5F7",
        primaryColor: "#38BDF8",
        arrowColor: "#12141D",
        overlayColor: "rgba(9, 10, 15, 0.78)",
        buttons: ["back", "skip", "primary"],
        showProgress: true,
        skipBeacon: true,
        spotlightRadius: 16,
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
          backgroundColor: "#12141D",
          border: "1px solid rgba(255, 255, 255, 0.12)",
          borderRadius: 16,
          boxShadow: "0 24px 64px rgba(0, 0, 0, 0.65)",
          color: "#F4F5F7",
          maxWidth: "min(340px, calc(100vw - 32px))",
          padding: 16,
        },
        tooltipTitle: {
          color: "#F4F5F7",
          fontSize: 15,
          fontWeight: 600,
          marginBottom: 6,
        },
        tooltipContent: {
          color: "#B4BAC8",
          fontSize: 13,
          lineHeight: 1.5,
          padding: "4px 0 8px",
        },
        buttonPrimary: {
          backgroundColor: "#38BDF8",
          color: "#090A0F",
          borderRadius: 10,
          fontSize: 13,
          fontWeight: 600,
          padding: "8px 14px",
        },
        buttonBack: {
          color: "#8F96A8",
          fontSize: 13,
          marginRight: 8,
        },
        buttonSkip: {
          color: "#8F96A8",
          fontSize: 13,
        },
      }}
    />
  );
}
