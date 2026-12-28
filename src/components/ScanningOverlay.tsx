import { Sparkles } from "lucide-react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Mochi } from "./mascot/Mochi";

export interface ScanningOverlayProps {
  photoSrc: string;
  retryStatus: string | null;
}

const SCAN_PHASES = [
  "Detecting ingredients…",
  "Estimating calories…",
  "Checking sodium & bloat…",
  "Balancing potassium…",
] as const;

const INGREDIENT_TAGS = [
  { label: "Protein", color: "#8E6CE8", x: 24, y: 26 },
  { label: "Carbs", color: "#3CA36D", x: 66, y: 34 },
  { label: "Fats", color: "#D98824", x: 30, y: 58 },
  { label: "Sodium", color: "#DC545B", x: 70, y: 66 },
] as const;

/** AI-vision colour-reveal scan wipe, shimmering dot grid, nutrient tags, and walking mini Mochi. */
export function ScanningOverlay({ photoSrc, retryStatus }: ScanningOverlayProps) {
  const reduce = useReducedMotion() ?? false;
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [blink, setBlink] = useState(false);
  const [trackWidth, setTrackWidth] = useState(280);
  const trackRef = useRef<HTMLDivElement | null>(null);

  // Walking mini Mochi physics
  const walkX = useMotionValue(0);
  const walkVx = useVelocity(walkX);
  const rawLookX = useTransform<number, number>(walkVx, (v) =>
    v > 6 ? 4 : v < -6 ? -4 : 0,
  );
  const lookX = useSpring(rawLookX, { stiffness: 260, damping: 24 });
  const lookY = useMotionValue(-2.5);

  // Cycle scan status phases every 1350ms
  useEffect(() => {
    const id = window.setInterval(() => {
      setPhaseIdx((idx) => (idx + 1) % SCAN_PHASES.length);
    }, 1350);
    return () => window.clearInterval(id);
  }, []);

  // Measure Mochi walk track width once (with ResizeObserver fallback)
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 84) setTrackWidth(w);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Drive continuous horizontal walk across the track
  useEffect(() => {
    if (reduce) {
      walkX.set(Math.max(0, (trackWidth - 84) / 2));
      return;
    }
    const maxX = Math.max(24, trackWidth - 84);
    const ctrl = animate(walkX, [0, maxX, 0], {
      duration: 4.8,
      ease: "easeInOut",
      repeat: Infinity,
    });
    return () => ctrl.stop();
  }, [reduce, trackWidth, walkX]);

  // Random blink for mini Mochi
  useEffect(() => {
    if (reduce) return;
    let mounted = true;
    let timerId: number | null = null;
    let closeId: number | null = null;
    const schedule = () => {
      timerId = window.setTimeout(() => {
        if (!mounted) return;
        setBlink(true);
        closeId = window.setTimeout(() => {
          if (mounted) setBlink(false);
        }, 90);
        schedule();
      }, 2200 + Math.random() * 2400);
    };
    schedule();
    return () => {
      mounted = false;
      if (timerId) window.clearTimeout(timerId);
      if (closeId) window.clearTimeout(closeId);
    };
  }, [reduce]);

  const statusText = retryStatus
    ? `Retrying (${retryStatus})…`
    : SCAN_PHASES[phaseIdx];

  return (
    <div
      data-testid="scan-overlay"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Colour-Reveal Full-Colour Photo Copy */}
      <motion.img
        src={photoSrc}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover saturate-[1.15]"
        initial={reduce ? { opacity: 0 } : { clipPath: "inset(0 0 100% 0)" }}
        animate={reduce ? { opacity: 1 } : { clipPath: "inset(0 0 0% 0)" }}
        transition={{ duration: reduce ? 0.35 : 2.4, ease: "easeInOut" }}
      />

      {/* Subtle bottom scrim so mini Mochi reads cleanly */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#262120]/55 via-[#262120]/18 to-transparent"
      />

      {/* Glowing Scan Band + Dotted Shimmer Grid */}
      {!reduce && (
        <motion.div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[26%]"
          style={{
            background:
              "linear-gradient(180deg, rgba(238,122,90,0) 0%, rgba(238,122,90,0.18) 92%, rgba(255,225,209,0.45) 100%)",
          }}
          initial={{ y: "-100%" }}
          animate={{ y: ["-100%", "385%"] }}
          transition={{
            duration: 2.4,
            repeat: Infinity,
            repeatDelay: 0.25,
            ease: "easeInOut",
          }}
        >
          {/* Dotted Shimmer Grid masked with vertical fade */}
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                "radial-gradient(rgba(255,255,255,0.6) 1px, transparent 1.3px)",
              backgroundSize: "14px 14px",
              maskImage:
                "linear-gradient(180deg, transparent 0%, black 55%, black 100%)",
              WebkitMaskImage:
                "linear-gradient(180deg, transparent 0%, black 55%, black 100%)",
            }}
          />
          {/* Bright Bottom Edge Line */}
          <div
            className="absolute inset-x-0 bottom-0 h-[2px] bg-[#FFE1D1]"
            style={{
              boxShadow: "0 0 16px 4px rgba(238,122,90,0.55)",
            }}
          />
        </motion.div>
      )}

      {/* 4 Popping Nutrient / Ingredient Tags */}
      {INGREDIENT_TAGS.map((tag) => {
        const alignRight = tag.x < 50;
        const delay = reduce ? 0.1 : 0.25 + (tag.y / 100) * 2.4;
        return (
          <motion.div
            key={tag.label}
            data-testid="scan-tag"
            style={{
              left: `${tag.x}%`,
              top: `${tag.y}%`,
            }}
            className={`absolute z-10 flex items-center ${
              alignRight
                ? "-translate-y-1/2 flex-row"
                : "-translate-x-full -translate-y-1/2 flex-row-reverse"
            }`}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            transition={
              reduce
                ? { duration: 0.25, delay }
                : { type: "spring", duration: 0.45, bounce: 0.35, delay }
            }
          >
            {/* Reticle dot + pulsing ring */}
            <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
              {!reduce && (
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full"
                  style={{ border: `1.5px solid ${tag.color}` }}
                  animate={{ scale: [1, 2.2], opacity: [0.7, 0] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: "easeOut" }}
                />
              )}
              <span
                className="relative h-2.5 w-2.5 rounded-full ring-2 ring-white/90"
                style={{ backgroundColor: tag.color }}
              />
            </span>

            {/* 14px Leader Line */}
            <span
              aria-hidden="true"
              className="h-[1.5px] w-[14px] shrink-0 bg-white/85 shadow-xs"
            />

            {/* Frosted White Pill */}
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#2B2320]/10 bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-[#2B2320] shadow-sm backdrop-blur-md">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: tag.color }}
              />
              {tag.label}
            </span>
          </motion.div>
        );
      })}

      {/* Top-Left Frosted Dark Status Pill + 9s Progress Bar */}
      <div className="absolute left-3 top-3 z-20 max-w-[calc(100%-64px)] overflow-hidden rounded-2xl border border-white/15 bg-[#262120]/70 px-3 py-2 text-[#FFFDFB] shadow-md backdrop-blur-md">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#FFB093]" />
          <motion.p
            key={retryStatus ? `retry-${retryStatus}` : `phase-${phaseIdx}`}
            data-testid="scan-status-pill"
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduce ? 0 : 0.18 }}
            className="truncate text-[12.5px] font-semibold tracking-[-0.01em]"
          >
            {statusText}
          </motion.p>
        </div>
        <div className="mt-1.5 h-[3px] w-full overflow-hidden rounded-full bg-white/20">
          <motion.div
            className="h-full w-full rounded-full bg-gradient-to-r from-[#EE7A5A] to-[#FFD166]"
            style={{ transformOrigin: "left center" }}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 0.92 }}
            transition={{ duration: reduce ? 0.2 : 9, ease: "easeOut" }}
          />
        </div>
      </div>

      {/* Walking Mini Mochi with Magnifier */}
      <div
        ref={trackRef}
        className="absolute inset-x-2 bottom-1 z-20 h-[90px] overflow-visible"
      >
        <motion.div
          data-testid="scan-mochi"
          style={{ x: walkX }}
          className="relative flex h-[90px] w-[84px] flex-col items-center justify-end"
        >
          <span
            aria-hidden="true"
            className="absolute bottom-1 h-2.5 w-12 rounded-full bg-[#262120]/35"
          />
          <motion.div
            animate={
              reduce
                ? undefined
                : { y: [0, -6, 0], rotate: [-4, 4, -4] }
            }
            transition={{
              y: { duration: 0.36, repeat: Infinity, ease: "easeInOut" },
              rotate: { duration: 0.72, repeat: Infinity, ease: "easeInOut" },
            }}
          >
            <Mochi
              size={84}
              expression="normal"
              mouth={phaseIdx % 2 === 0 ? "o" : "smile"}
              arms="magnifier"
              blink={blink}
              pupilX={lookX}
              pupilY={lookY}
            />
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}
