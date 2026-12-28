export interface EmptyBowlArtProps {
  size?: number;
  className?: string;
}

/** Minimalist matte-obsidian ceramic bowl & mineral-mint leaf for empty meal states. */
export function EmptyBowlArt({ size = 88, className }: EmptyBowlArtProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id="bowl-halo" cx="50%" cy="54%" r="48%">
          <stop offset="0%" stopColor="#34D399" stopOpacity="0.18" />
          <stop offset="62%" stopColor="#0EA5E9" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="bowl-body" x1="28" y1="52" x2="92" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#323236" />
          <stop offset="48%" stopColor="#1A1A1E" />
          <stop offset="100%" stopColor="#0B0B0D" />
        </linearGradient>
        <linearGradient id="bowl-inner" x1="28" y1="48" x2="92" y2="68" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0E0E11" />
          <stop offset="100%" stopColor="#26262B" />
        </linearGradient>
        <linearGradient id="mint-leaf" x1="66" y1="26" x2="92" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A7F3D0" />
          <stop offset="55%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>

      <circle cx="60" cy="64" r="52" fill="url(#bowl-halo)" />
      <ellipse cx="60" cy="96" rx="30" ry="6" fill="#000000" opacity="0.72" />

      {/* Matte obsidian ceramic bowl */}
      <path
        d="M22 57C22 77.5 39 92 60 92C81 92 98 77.5 98 57H22Z"
        fill="url(#bowl-body)"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1"
      />
      <ellipse
        cx="60"
        cy="57"
        rx="38"
        ry="11"
        fill="url(#bowl-inner)"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="1"
      />
      <path
        d="M44 90.5H76C75.5 93.2 71.5 95 60 95C48.5 95 44.5 93.2 44 90.5Z"
        fill="#141417"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="0.75"
      />
      {/* Top-left studio rim highlight */}
      <path
        d="M29 53.5C36 49.5 47 47.5 60 47.5C68 47.5 75.5 48.2 81.5 49.7"
        stroke="rgba(255,255,255,0.3)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Mineral-mint botanical leaf resting on the rim */}
      <g>
        <path
          d="M71 54C70 41 79 30 92 27C94 40 86 52 71 54Z"
          fill="url(#mint-leaf)"
        />
        <path
          d="M72.5 52.5C78 44.5 84 36.5 90.5 29"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
