import { BarChart3, CalendarDays, Camera } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { feedbackSelect } from "@/lib/feedback";

export type DockTab = "scan" | "today" | "history";

const TABS: Array<{ id: DockTab; label: string; icon: typeof Camera }> = [
  { id: "scan", label: "Scan", icon: Camera },
  { id: "today", label: "Today", icon: CalendarDays },
  { id: "history", label: "History", icon: BarChart3 },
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
      {TABS.map(({ id, label, icon: Icon }) => {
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
            <Icon
              className={`relative z-10 h-4 w-4 shrink-0 ${
                active ? "text-[#EE7A5A]" : "text-[#7D716B]"
              }`}
            />
            <span className="relative z-10 whitespace-nowrap font-semibold">
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
