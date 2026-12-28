export interface EmptyBowlArtProps {
  size?: number;
  className?: string;
}

/** Cute sleepy pastel bowl waiting for the next meal (matches Mochi in SculptHero). */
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
        <radialGradient id="empty-pastel-halo" cx="50%" cy="54%" r="48%">
          <stop offset="0%" stopColor="#FFEAE2" stopOpacity="0.95" />
          <stop offset="65%" stopColor="#E2F4FF" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FAF4EE" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="empty-bowl-grad" x1="28" y1="52" x2="92" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDFB" />
          <stop offset="55%" stopColor="#FFE8DC" />
          <stop offset="100%" stopColor="#F9CBB9" />
        </linearGradient>
      </defs>

      <circle cx="60" cy="62" r="52" fill="url(#empty-pastel-halo)" />
      <ellipse cx="60" cy="94" rx="28" ry="5.5" fill="rgba(43,35,32,0.09)" />

      {/* Sprout resting gently on rim */}
      <path d="M60 51 C60 41 60 36 59 33" stroke="#3CA36D" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M59 38 C52 33 48 37 51 42 C54 44 57 41 59 38 Z" fill="#7AD49B" stroke="#2B2320" strokeWidth="1.6" />
      <path d="M59 35 C66 29 72 33 69 39 C66 42 61 39 59 35 Z" fill="#62C287" stroke="#2B2320" strokeWidth="1.6" />

      {/* Bowl body */}
      <path
        d="M23 55 H97 C97 78.5 81 91 60 91 C39 91 23 78.5 23 55 Z"
        fill="url(#empty-bowl-grad)"
        stroke="#2B2320"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <ellipse
        cx="60"
        cy="55"
        rx="37"
        ry="9"
        fill="#FFF6EF"
        stroke="#2B2320"
        strokeWidth="2"
      />
      <path
        d="M45 90.5 H75 C74 94 68.5 95.5 60 95.5 C51.5 95.5 46 94 45 90.5 Z"
        fill="#F4C0AD"
        stroke="#2B2320"
        strokeWidth="1.8"
      />

      {/* Rosy cheeks & peaceful closed eyes */}
      <ellipse cx="42" cy="76" rx="5.5" ry="3.2" fill="#FFA6B2" opacity="0.65" />
      <ellipse cx="78" cy="76" rx="5.5" ry="3.2" fill="#FFA6B2" opacity="0.65" />
      <path d="M44 71 Q48 75 52 71" stroke="#2B2320" strokeWidth="2.1" strokeLinecap="round" fill="none" />
      <path d="M68 71 Q72 75 76 71" stroke="#2B2320" strokeWidth="2.1" strokeLinecap="round" fill="none" />
      <path d="M56 77 Q60 80.5 64 77" stroke="#2B2320" strokeWidth="1.9" strokeLinecap="round" fill="none" />

      {/* Cute tiny Zzz dot bubble */}
      <circle cx="88" cy="40" r="2.2" fill="#B7E2FC" />
      <circle cx="94" cy="34" r="3" fill="#72C6FA" opacity="0.7" />
    </svg>
  );
}
