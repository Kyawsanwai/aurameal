export interface BalanceCrestProps {
  size?: number;
  className?: string;
}

/** Cute miniature pastel droplet & sprout emblem for Onboarding Step 3. */
export function BalanceCrest({ size = 44, className }: BalanceCrestProps) {
  return (
    <div
      style={{ width: size, height: size }}
      className={[
        "flex shrink-0 items-center justify-center rounded-2xl border border-[#F9CBB9] bg-[#FFEAE2]",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_6px_14px_-6px_rgba(238,122,90,0.35)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      aria-hidden="true"
    >
      <svg width={Math.round(size * 0.66)} height={Math.round(size * 0.66)} viewBox="0 0 32 32" fill="none">
        <path
          d="M15 6 C15 6 7 15.5 7 21 C7 25.4 10.6 28.5 15 28.5 C19.4 28.5 23 25.4 23 21 C23 15.5 15 6 15 6 Z"
          fill="#8CD4FF"
          stroke="#2B2320"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <circle cx="12.6" cy="21" r="1.2" fill="#2B2320" />
        <circle cx="17.4" cy="21" r="1.2" fill="#2B2320" />
        <path d="M13.5 23.8 Q15 25.2 16.5 23.8" stroke="#2B2320" strokeWidth="1.3" strokeLinecap="round" fill="none" />
        <path
          d="M21 12 C24 8.5 28 9.5 26.5 13.5 C25 15 22.5 14 21 12 Z"
          fill="#7AD49B"
          stroke="#2B2320"
          strokeWidth="1.3"
        />
      </svg>
    </div>
  );
}
