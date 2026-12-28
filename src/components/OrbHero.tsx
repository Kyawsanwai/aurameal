import { Component, createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { PlasmaOrb, type PlasmaOrbState } from "./drops/plasma-orb/plasma-orb";

/** Propagates live visibility through exiting AnimatePresence subtrees so WebGL2 unmounts synchronously. */
export const OrbActiveContext = createContext(true);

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
  active?: boolean;
  className?: string;
}

export function OrbHero({
  state = "idle",
  size = 160,
  active = true,
  className,
}: OrbHeroProps) {
  const contextActive = useContext(OrbActiveContext);
  const isActive = active && contextActive;
  const reducedMotion = usePrefersReducedMotion();
  const [webgl2Ready] = useState(() => detectWebGL2());

  const glowColor =
    state === "error"
      ? "rgba(255, 69, 58, 0.52)"
      : state === "thinking"
        ? "rgba(14, 165, 233, 0.58)"
        : "rgba(52, 211, 153, 0.52)";

  const fallback = (
    <div
      data-testid="orb-fallback"
      aria-hidden="true"
      className="orb-fallback-pulse relative flex h-full w-full items-center justify-center rounded-full"
      style={{
        background: `radial-gradient(circle at 38% 34%, ${glowColor} 0%, rgba(14, 165, 233, 0.2) 48%, rgba(0, 0, 0, 0) 76%)`,
        boxShadow: `inset 0 0 28px ${glowColor}, 0 0 36px rgba(52, 211, 153, 0.16)`,
      }}
    >
      <div className="h-14 w-14 rounded-full bg-[#A7F3D0]/12 blur-md" />
    </div>
  );

  return (
    <div
      className={["relative mx-auto overflow-hidden rounded-full", className]
        .filter(Boolean)
        .join(" ")}
      style={{ width: size, height: size }}
    >
      {!isActive || reducedMotion || !webgl2Ready ? (
        fallback
      ) : (
        <OrbErrorBoundary fallback={fallback}>
          <PlasmaOrb
            state={state}
            size={0.74}
            detail="balanced"
            background="#000000"
            rim="#34D399"
            plasma="#0EA5E9"
            accent="#A7F3D0"
            interactive
          />
        </OrbErrorBoundary>
      )}
    </div>
  );
}
