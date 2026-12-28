import { motion, useReducedMotion } from "motion/react";
import { feedbackSelect } from "@/lib/feedback";

export type DockTab = "scan" | "today" | "history";

function ScanNavSvg({ active, reduce }: { active: boolean; reduce: boolean }) {
  const stroke = active ? "#EE7A5A" : "#7D716B";
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="relative z-10 shrink-0">
      <path d="M3.5 7V5.5A2 2 0 0 1 5.5 3.5H7" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" />
      <path d="M13 3.5H14.5A2 2 0 0 1 16.5 5.5V7" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" />
      <path d="M16.5 13V14.5A2 2 0 0 1 14.5 16.5H13" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" />
      <path d="M7 16.5H5.5A2 2 0 0 1 3.5 14.5V13" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" />
      <motion.line
        x1="5.5"
        x2="14.5"
        y1="10"
        y2="10"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
        initial={false}
        animate={
          active && !reduce
            ? { y: [-3.2, 3.2, 0] }
            : { y: 0 }
        }
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      />
    </svg>
  );
}

function TodayNavSvg({ active, reduce }: { active: boolean; reduce: boolean }) {
  const stroke = active ? "#EE7A5A" : "#7D716B";
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="relative z-10 shrink-0">
      <rect x="3.5" y="4.5" width="13" height="12" rx="2.5" stroke={stroke} strokeWidth="1.8" />
      <line x1="7" y1="3" x2="7" y2="5.5" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
      <line x1="13" y1="3" x2="13" y2="5.5" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
      <motion.path
        d="M7.2 11.2L9.2 13.1L13.1 9"
        stroke={stroke}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={false}
        animate={active && !reduce ? { pathLength: [0, 1] } : { pathLength: 1 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      />
    </svg>
  );
}

function HistoryNavSvg({ active, reduce }: { active: boolean; reduce: boolean }) {
  const fill = active ? "#EE7A5A" : "#7D716B";
  const bars = [
    { x: 4, y: 10.5, h: 6, delay: 0 },
    { x: 8.8, y: 6.5, h: 10, delay: 0.05 },
    { x: 13.6, y: 4, h: 12.5, delay: 0.1 },
  ];
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="relative z-10 shrink-0">
      {bars.map((bar, i) => (
        <motion.rect
          key={i}
          x={bar.x}
          y={bar.y}
          width="2.6"
          height={bar.h}
          rx="1.3"
          fill={fill}
          style={{ transformOrigin: `${bar.x + 1.3}px 16.5px` }}
          initial={false}
          animate={active && !reduce ? { scaleY: [0.45, 1.08, 1] } : { scaleY: 1 }}
          transition={{ duration: 0.4, delay: bar.delay, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
    </svg>
  );
}

const TABS: Array<{ id: DockTab; label: string }> = [
  { id: "scan", label: "Scan" },
  { id: "today", label: "Today" },
  { id: "history", label: "History" },
];

export interface FloatingDockProps {
  value: DockTab;
  onChange: (next: DockTab) => void;
}

export function FloatingDock({ value, onChange }: FloatingDockProps) {
  const reduce = useReducedMotion() ?? false;

  return (
    <div
      role="tablist"
      aria-label="Primary navigation"
      className="ios-glass grid min-w-[276px] grid-cols-3 items-center gap-1 rounded-full p-1.5"
    >
      {TABS.map(({ id, label }) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              if (id !== value) feedbackSelect();
              onChange(id);
            }}
            className={`ios-press relative flex h-11 items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#EE7A5A]/60 ${
              active ? "text-[#2B2320]" : "text-[#7D716B]"
            }`}
          >
            {active && (
              <motion.span
                layoutId="sculptscan-dock-pill"
                transition={
                  reduce
                    ? { duration: 0 }
                    : { type: "spring", duration: 0.34, bounce: 0.08 }
                }
                className="pointer-events-none absolute inset-0 rounded-full border border-[#F9CBB9] bg-[#FFEAE2]"
              />
            )}
            {id === "scan" && <ScanNavSvg active={active} reduce={reduce} />}
            {id === "today" && <TodayNavSvg active={active} reduce={reduce} />}
            {id === "history" && <HistoryNavSvg active={active} reduce={reduce} />}
            <span className="relative z-10 whitespace-nowrap font-semibold">
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
