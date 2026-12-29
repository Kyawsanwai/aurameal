import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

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
  { label: "Protein", color: "#2D3640", x: 24, y: 26 },
  { label: "Carbs", color: "#3F7D58", x: 66, y: 34 },
  { label: "Fats", color: "#B5721E", x: 30, y: 58 },
  { label: "Sodium", color: "#C43E3E", x: 70, y: 66 },
] as const;

/** Clean AI-vision colour-reveal scan wipe, fine dot shimmer, popping nutrient tags, and status pill. */
export function ScanningOverlay({ photoSrc, retryStatus }: ScanningOverlayProps) {
  const reduce = useReducedMotion() ?? false;
  const [phaseIdx, setPhaseIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPhaseIdx((idx) => (idx + 1) % SCAN_PHASES.length);
    }, 1350);
    return () => window.clearInterval(id);
  }, []);

  const statusText = retryStatus
    ? retryStatus.startsWith("Switching")
      ? retryStatus
      : `Retrying (${retryStatus})…`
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
        className="absolute inset-0 h-full w-full object-cover saturate-[1.08]"
        initial={reduce ? { opacity: 0 } : { clipPath: "inset(0 0 100% 0)" }}
        animate={reduce ? { opacity: 1 } : { clipPath: "inset(0 0 0% 0)" }}
        transition={{ duration: reduce ? 0.35 : 2.4, ease: "easeInOut" }}
      />

      {/* Warm Scan Band + Fine Dotted Shimmer Grid */}
      {!reduce && (
        <motion.div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[24%]"
          style={{
            background:
              "linear-gradient(180deg, rgba(217,93,57,0) 0%, rgba(217,93,57,0.16) 92%, rgba(255,232,222,0.42) 100%)",
          }}
          initial={{ y: "-100%" }}
          animate={{ y: ["-100%", "415%"] }}
          transition={{
            duration: 2.4,
            repeat: Infinity,
            repeatDelay: 0.25,
            ease: "easeInOut",
          }}
        >
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                "radial-gradient(rgba(255,255,255,0.55) 1px, transparent 1.3px)",
              backgroundSize: "14px 14px",
              maskImage:
                "linear-gradient(180deg, transparent 0%, black 55%, black 100%)",
              WebkitMaskImage:
                "linear-gradient(180deg, transparent 0%, black 55%, black 100%)",
            }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-[2px] bg-[#FFE6DC]"
            style={{
              boxShadow: "0 0 14px 3px rgba(217,93,57,0.5)",
            }}
          />
        </motion.div>
      )}

      {/* 4 Popping Nutrient Tags */}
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
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.65 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            transition={
              reduce
                ? { duration: 0.25, delay }
                : { type: "spring", duration: 0.42, bounce: 0.25, delay }
            }
          >
            <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
              {!reduce && (
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full"
                  style={{ border: `1.5px solid ${tag.color}` }}
                  animate={{ scale: [1, 2.1], opacity: [0.65, 0] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: "easeOut" }}
                />
              )}
              <span
                className="relative h-2.5 w-2.5 rounded-full ring-2 ring-white/90"
                style={{ backgroundColor: tag.color }}
              />
            </span>

            <span
              aria-hidden="true"
              className="h-[1.5px] w-[14px] shrink-0 bg-white/85"
            />

            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#181512]/10 bg-white/94 px-2.5 py-1 text-[11.5px] font-medium text-[#181512] shadow-sm">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: tag.color }}
              />
              {tag.label}
            </span>
          </motion.div>
        );
      })}

      {/* Top-Left Ink Status Pill + Progress Bar */}
      <div className="absolute left-3 top-3 z-20 max-w-[calc(100%-64px)] overflow-hidden rounded-xl border border-white/12 bg-[#181512]/82 px-3 py-2 text-[#FAF8F5] shadow-md backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#D95D39]" />
          <motion.p
            key={retryStatus ? `retry-${retryStatus}` : `phase-${phaseIdx}`}
            data-testid="scan-status-pill"
            initial={{ opacity: 0, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduce ? 0 : 0.16 }}
            className="truncate text-[12.5px] font-medium"
          >
            {statusText}
          </motion.p>
        </div>
        <div className="mt-1.5 h-[2.5px] w-full overflow-hidden rounded-full bg-white/18">
          <motion.div
            className="h-full w-full rounded-full bg-[#D95D39]"
            style={{ transformOrigin: "left center" }}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 0.92 }}
            transition={{ duration: reduce ? 0.2 : 9, ease: "easeOut" }}
          />
        </div>
      </div>
    </div>
  );
}
