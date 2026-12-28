import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";

export interface AnimatedFlameProps {
  size?: number;
  active?: boolean;
  atRisk?: boolean;
  className?: string;
}

/** Layered animated SVG flame with dancing outer tongue, inner core flicker, and rising ember spark. */
export function AnimatedFlame({
  size = 18,
  active = true,
  atRisk = false,
  className,
}: AnimatedFlameProps) {
  const uid = useId();
  const reduce = useReducedMotion() ?? false;
  const outerGradId = `flame-outer-${uid}`;
  const innerGradId = `flame-inner-${uid}`;
  const animateLive = active && !reduce;

  const outerTop = atRisk ? "#FF757B" : active ? "#FFB35C" : "#C5BAB4";
  const outerMid = atRisk ? "#E24952" : active ? "#F27B3B" : "#AEA29B";
  const outerBot = atRisk ? "#B82932" : active ? "#D9522B" : "#968A83";
  const innerTop = atRisk ? "#FFE5A3" : active ? "#FFF4B8" : "#DFD6D0";
  const innerBot = atRisk ? "#FFB35C" : active ? "#FFC642" : "#C9BEB8";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={["shrink-0 overflow-visible", className].filter(Boolean).join(" ")}
    >
      <defs>
        <linearGradient id={outerGradId} x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={outerTop} />
          <stop offset="55%" stopColor={outerMid} />
          <stop offset="100%" stopColor={outerBot} />
        </linearGradient>
        <linearGradient id={innerGradId} x1="12" y1="9" x2="12" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={innerTop} />
          <stop offset="100%" stopColor={innerBot} />
        </linearGradient>
      </defs>

      {/* Rising ember spark when active */}
      {animateLive && (
        <motion.circle
          cx="12.5"
          cy="4"
          r="1.35"
          fill={atRisk ? "#FF8A8E" : "#FFD166"}
          animate={{ y: [0, -5, -7], x: [0, 1.8, -1], opacity: [0, 0.95, 0], scale: [0.6, 1.1, 0.4] }}
          transition={{ duration: 1.45, repeat: Infinity, ease: "easeOut" }}
        />
      )}

      {/* Outer dancing flame */}
      <motion.path
        d="M12.6 2.2 C12.6 2.2 18.8 7.2 18.8 13.6 C18.8 18.1 15.8 21.5 12 21.5 C8.2 21.5 5.2 18.1 5.2 13.6 C5.2 10.6 6.8 8.2 8.4 6.7 C8.4 6.7 8.1 9.4 9.9 10.2 C9.6 6.9 11.2 4.1 12.6 2.2 Z"
        fill={`url(#${outerGradId})`}
        style={{ transformBox: "fill-box", originX: 0.5, originY: 0.92 }}
        animate={
          animateLive
            ? {
                scaleY: [1, 1.12, 0.95, 1.08, 1],
                scaleX: [1, 0.94, 1.05, 0.97, 1],
                rotate: [0, -3.5, 3, -2, 0],
              }
            : undefined
        }
        transition={{
          duration: atRisk ? 0.95 : 1.35,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Inner bright core tongue */}
      <motion.path
        d="M12.2 10.2 C12.2 10.2 15.6 13 15.6 16.2 C15.6 18.6 14 20.4 12 20.4 C10 20.4 8.4 18.6 8.4 16.2 C8.4 14.1 10.2 12.2 12.2 10.2 Z"
        fill={`url(#${innerGradId})`}
        style={{ transformBox: "fill-box", originX: 0.5, originY: 0.95 }}
        animate={
          animateLive
            ? {
                scaleY: [1, 0.9, 1.14, 0.96, 1],
                scaleX: [1, 1.06, 0.93, 1.03, 1],
                rotate: [0, 3, -3.5, 1.5, 0],
              }
            : undefined
        }
        transition={{
          duration: atRisk ? 0.85 : 1.15,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 0.12,
        }}
      />
    </svg>
  );
}
