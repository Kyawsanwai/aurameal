import { Component, useEffect, useState, type ReactNode } from "react";
import { PlasmaOrb, type PlasmaOrbState } from "./drops/plasma-orb/plasma-orb";

class OrbErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function detectWebGL2(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2"));
  } catch {
    return false;
  }
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  return reduced;
}

export interface OrbHeroProps {
  state?: PlasmaOrbState;
  size?: number;
  className?: string;
}

export function OrbHero({ state = "idle", size = 160, className }: OrbHeroProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [webgl2Ready] = useState(() => detectWebGL2());

  const glowColor =
    state === "error"
      ? "rgba(244, 63, 94, 0.55)"
      : state === "thinking"
        ? "rgba(129, 140, 248, 0.65)"
        : "rgba(56, 189, 248, 0.55)";

  const fallback = (
    <div
      data-testid="orb-fallback"
      aria-hidden="true"
      className="orb-fallback-pulse relative flex h-full w-full items-center justify-center rounded-full"
      style={{
        background: `radial-gradient(circle at 38% 34%, ${glowColor} 0%, rgba(129, 140, 248, 0.22) 48%, rgba(9, 10, 15, 0) 76%)`,
        boxShadow: `inset 0 0 28px ${glowColor}, 0 0 36px rgba(56, 189, 248, 0.18)`,
      }}
    >
      <div className="h-14 w-14 rounded-full bg-white/10 blur-md" />
    </div>
  );

  return (
    <div
      className={["relative mx-auto overflow-hidden rounded-full", className]
        .filter(Boolean)
        .join(" ")}
      style={{ width: size, height: size }}
    >
      {reducedMotion || !webgl2Ready ? (
        fallback
      ) : (
        <OrbErrorBoundary fallback={fallback}>
          <PlasmaOrb
            state={state}
            size={0.74}
            detail="balanced"
            background="#090A0F"
            rim="#38BDF8"
            plasma="#818CF8"
            accent="#34D399"
            interactive
          />
        </OrbErrorBoundary>
      )}
    </div>
  );
}
