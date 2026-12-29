"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type NumberTickerProps = {
  /** The number to show */
  value: number;
  /** Intl.NumberFormat options, e.g. { style: "currency", currency: "USD" } */
  format?: Intl.NumberFormatOptions;
  /** Locale for formatting, e.g. "en-US" – defaults to "en-US" */
  locale?: string;
  /** Length of a numeric transition in ms */
  duration?: number;
  /** Optional delay before animating changes, in ms */
  delay?: number;
  className?: string;
};

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Smoothly interpolates numeric value changes in a single natively-kerned text node
 * (zero per-digit column boxes, zero comma/kerning gaps, zero top/bottom mask clipping).
 */
export function NumberTicker({
  value,
  format,
  locale = "en-US",
  duration = 320,
  delay = 0,
  className,
}: NumberTickerProps) {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [display, setDisplay] = useState(safeTarget);
  const currentRef = useRef(safeTarget);
  const mountedRef = useRef(false);

  const fmtKey = JSON.stringify(format ?? {});
  const formatter = useMemo(
    () => new Intl.NumberFormat(locale, format),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale, fmtKey],
  );

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      currentRef.current = safeTarget;
      setDisplay(safeTarget);
      return;
    }

    const from = currentRef.current;
    const to = safeTarget;
    if (from === to) return;

    const reduce =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduce || duration <= 0) {
      currentRef.current = to;
      setDisplay(to);
      return;
    }

    let raf = 0;
    let timer = 0;

    const startAnim = () => {
      const t0 = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - t0) / duration);
        const next = Math.round(from + (to - from) * easeOutCubic(t));
        currentRef.current = next;
        setDisplay(next);
        if (t < 1) {
          raf = requestAnimationFrame(tick);
        } else {
          currentRef.current = to;
          setDisplay(to);
        }
      };
      raf = requestAnimationFrame(tick);
    };

    if (delay > 0) {
      timer = window.setTimeout(startAnim, delay);
    } else {
      startAnim();
    }

    return () => {
      if (timer) window.clearTimeout(timer);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [safeTarget, duration, delay]);

  const formatted = Number.isFinite(value) ? formatter.format(display) : "–";

  return (
    <span className={className} aria-live="polite">
      {formatted}
    </span>
  );
}
