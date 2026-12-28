import { X } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  animate,
} from "motion/react";
import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { feedbackClose, feedbackOpen } from "@/lib/feedback";

// Apple Designing Fluid Interfaces: rubber-band resistance & exponential momentum projection.
function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

function project(initialVelocity: number, decelerationRate = 0.998): number {
  return ((initialVelocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

export interface IosSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  headerAction?: ReactNode;
  children: ReactNode;
}

export function IosSheet({
  open,
  onOpenChange,
  title,
  subtitle,
  headerAction,
  children,
}: IosSheetProps) {
  const reduce = useReducedMotion();
  const y = useMotionValue(0);
  const wasOpen = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    samples: Array<{ y: number; t: number }>;
  } | null>(null);

  useEffect(() => {
    if (open && !wasOpen.current) {
      y.set(0);
      feedbackOpen();
    } else if (!open && wasOpen.current) {
      feedbackClose();
    }
    wasOpen.current = open;
  }, [open, y]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (reduce || dragRef.current) return;
    if ((e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      samples: [{ y: e.clientY, t: performance.now() }],
    };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const rawDelta = e.clientY - drag.startY;
    const offset = rawDelta < 0 ? -rubberband(-rawDelta, 220, 0.55) : rawDelta;
    y.set(offset);
    drag.samples.push({ y: e.clientY, t: performance.now() });
    if (drag.samples.length > 5) drag.samples.shift();
  };

  const handlePointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    const currentY = y.get();
    const first = drag.samples[0];
    const last = drag.samples[drag.samples.length - 1];
    const dt = Math.max(1, last.t - first.t);
    const velocityY = ((last.y - first.y) / dt) * 1000;
    const projected = currentY + project(velocityY, 0.998);

    if (currentY > 110 || (velocityY > 450 && projected > 160)) {
      onOpenChange(false);
    } else {
      animate(y, 0, {
        type: "spring",
        duration: 0.36,
        bounce: 0.14,
        velocity: velocityY,
      });
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-0 z-50 flex items-end justify-center"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0.14 : 0.22 }}
            onClick={() => onOpenChange(false)}
            className="absolute inset-0 bg-[#2B2320]/30 backdrop-blur-[3px]"
          />

          <motion.div
            initial={reduce ? { opacity: 0 } : { y: "100%" }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: "100%" }}
            transition={
              reduce
                ? { duration: 0.14 }
                : { type: "spring", duration: 0.38, bounce: 0.08 }
            }
            style={reduce ? undefined : { y }}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-t-[30px] border-t border-[#2B2320]/8 bg-[#FFFDFB]/96 shadow-[0_-16px_50px_rgba(72,54,42,0.18)] backdrop-blur-2xl"
          >
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              className="touch-none select-none px-5 pb-3 pt-2.5"
            >
              <div
                aria-hidden="true"
                className="mx-auto mb-3 h-1 w-9 rounded-full bg-[#2B2320]/18"
              />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-[17px] font-semibold tracking-[-0.02em] text-[#2B2320]">
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="mt-0.5 truncate text-xs text-[#7D716B]">{subtitle}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {headerAction}
                  <button
                    type="button"
                    aria-label={`Close ${title}`}
                    onClick={() => onOpenChange(false)}
                    className="ios-press flex h-8 w-8 items-center justify-center rounded-full bg-[#2B2320]/6 text-[#2B2320]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <div
              className="max-h-[68dvh] overflow-y-auto overscroll-contain px-5 pb-6"
              style={{ paddingBottom: "max(1.5rem, var(--sab))" }}
            >
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
