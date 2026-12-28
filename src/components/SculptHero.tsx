import { motion, useReducedMotion } from "motion/react";
import { Camera } from "lucide-react";

export interface SculptHeroProps {
  variant: "scan" | "onboarding";
  calories?: number;
  calorieGoal?: number;
  waterMl?: number;
  waterGoalMl?: number;
  sodiumStatus?: "ok" | "warning" | "exceeded";
  onCapture?: () => void;
  className?: string;
}

const OUTER_RADIUS = 88;
const OUTER_CIRC = 2 * Math.PI * OUTER_RADIUS;
const INNER_RADIUS = 75;
const INNER_CIRC = 2 * Math.PI * INNER_RADIUS;

/** Live animated cute illustration hero featuring Mochi (ceramic bowl buddy) & Dew (water droplet buddy). */
export function SculptHero({
  variant,
  calories = 0,
  calorieGoal = 1600,
  waterMl = 0,
  waterGoalMl = 2500,
  sodiumStatus = "ok",
  onCapture,
  className,
}: SculptHeroProps) {
  const reduce = useReducedMotion() ?? false;
  const isOnboarding = variant === "onboarding";

  const calRatio = isOnboarding
    ? 0.68
    : calorieGoal > 0
      ? Math.min(1, Math.max(0.04, calories / calorieGoal))
      : 0.04;
  const waterRatio = isOnboarding
    ? 0.62
    : waterGoalMl > 0
      ? Math.min(1, Math.max(0.04, waterMl / waterGoalMl))
      : 0.04;

  const hydratedGoalHit = !isOnboarding && waterGoalMl > 0 && waterMl >= waterGoalMl;
  const saltyAlert = !isOnboarding && sodiumStatus === "exceeded";

  const innerScene = (
    <div
      data-testid="sculpt-hero"
      className={[
        "relative mx-auto flex h-[212px] w-[212px] items-center justify-center overflow-hidden rounded-[42px] border border-[#2B2320]/8",
        "shadow-[0_18px_40px_-14px_rgba(238,122,90,0.22),0_8px_20px_-8px_rgba(59,163,232,0.16),inset_0_2px_0_rgba(255,255,255,0.92)]",
        onCapture ? "ios-press cursor-pointer" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        background:
          "linear-gradient(160deg, #FFF4EC 0%, #FFEAF0 38%, #EBF7FF 72%, #EEF9F0 100%)",
      }}
    >
      {/* Dual pastel progress rings framing Mochi & Dew */}
      <svg
        width="196"
        height="196"
        viewBox="0 0 196 196"
        className="pointer-events-none absolute inset-0 m-auto -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="98"
          cy="98"
          r={OUTER_RADIUS}
          fill="none"
          stroke="rgba(238,122,90,0.16)"
          strokeWidth="6.5"
        />
        <motion.circle
          cx="98"
          cy="98"
          r={OUTER_RADIUS}
          fill="none"
          stroke="#EE7A5A"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeDasharray={OUTER_CIRC}
          initial={false}
          animate={{ strokeDashoffset: OUTER_CIRC * (1 - calRatio) }}
          transition={
            reduce
              ? { duration: 0 }
              : { type: "spring", duration: 0.7, bounce: 0.08 }
          }
        />

        <circle
          cx="98"
          cy="98"
          r={INNER_RADIUS}
          fill="none"
          stroke="rgba(59,163,232,0.16)"
          strokeWidth="4.5"
        />
        <motion.circle
          cx="98"
          cy="98"
          r={INNER_RADIUS}
          fill="none"
          stroke="#3BA3E8"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={INNER_CIRC}
          initial={false}
          animate={{ strokeDashoffset: INNER_CIRC * (1 - waterRatio) }}
          transition={
            reduce
              ? { duration: 0 }
              : { type: "spring", duration: 0.7, bounce: 0.08, delay: 0.06 }
          }
        />
      </svg>

      {/* Live Cute Mochi & Dew SVG Scene */}
      <svg
        width="176"
        height="176"
        viewBox="0 0 180 180"
        fill="none"
        className="relative z-10 -mt-1"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="mochi-bowl" x1="48" y1="86" x2="128" y2="140" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFDFB" />
            <stop offset="52%" stopColor="#FFE8DC" />
            <stop offset="100%" stopColor="#F9CBB9" />
          </linearGradient>
          <linearGradient id="dew-body" x1="126" y1="42" x2="152" y2="86" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#B8E7FF" />
            <stop offset="55%" stopColor="#72C6FA" />
            <stop offset="100%" stopColor="#3BA3E8" />
          </linearGradient>
          <linearGradient id="avocado-grad" x1="60" y1="54" x2="88" y2="86" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C8F0D2" />
            <stop offset="100%" stopColor="#6EC289" />
          </linearGradient>
        </defs>

        {/* Soft floating clouds */}
        <motion.g
          animate={reduce ? undefined : { transform: ["translateX(0px)", "translateX(5px)", "translateX(0px)"] }}
          transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut" }}
        >
          <ellipse cx="48" cy="54" rx="16" ry="7" fill="rgba(255,255,255,0.72)" />
          <circle cx="42" cy="50" r="6" fill="rgba(255,255,255,0.78)" />
          <circle cx="52" cy="49" r="7" fill="rgba(255,255,255,0.78)" />
        </motion.g>

        <motion.g
          animate={reduce ? undefined : { transform: ["translateX(0px)", "translateX(-4px)", "translateX(0px)"] }}
          transition={{ duration: 7.4, repeat: Infinity, ease: "easeInOut" }}
        >
          <ellipse cx="132" cy="126" rx="14" ry="5.5" fill="rgba(255,255,255,0.68)" />
          <circle cx="127" cy="123" r="4.5" fill="rgba(255,255,255,0.72)" />
          <circle cx="135" cy="122" r="5" fill="rgba(255,255,255,0.72)" />
        </motion.g>

        {/* Ground shadow under Mochi */}
        <motion.ellipse
          cx="86"
          cy="142"
          rx="36"
          ry="7"
          fill="rgba(43,35,32,0.09)"
          animate={reduce ? undefined : { scaleX: [1, 0.9, 1], opacity: [0.9, 0.68, 0.9] }}
          style={{ transformOrigin: "86px 142px" }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* Twinkling pastel sparkles */}
        <motion.path
          d="M36 86 L38 80 L40 86 L46 88 L40 90 L38 96 L36 90 L30 88 Z"
          fill="#FFB799"
          style={{ transformOrigin: "38px 88px" }}
          animate={reduce ? undefined : { opacity: [0.45, 1, 0.45], scale: [0.85, 1.12, 0.85] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.circle
          cx="112"
          cy="44"
          r="3.2"
          fill="#FFD166"
          animate={reduce ? undefined : { opacity: [0.5, 1, 0.5], scale: [0.85, 1.18, 0.85] }}
          style={{ transformOrigin: "112px 44px" }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
        />
        <motion.circle
          cx="148"
          cy="102"
          r="2.6"
          fill="#8ED6A6"
          animate={reduce ? undefined : { opacity: [0.4, 0.95, 0.4] }}
          transition={{ duration: 3.1, repeat: Infinity, ease: "easeInOut", delay: 0.9 }}
        />

        {/* Mochi — Cute breathing/floating ceramic bowl buddy */}
        <motion.g
          animate={reduce ? undefined : { transform: ["translateY(0px)", "translateY(-5px)", "translateY(0px)"] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        >
          {/* Cute pastel healthy toppings peeking above rim */}
          {/* Matcha avocado wedge */}
          <path
            d="M57 88 C57 66 74 58 84 68 C89 73 91 81 91 88 Z"
            fill="url(#avocado-grad)"
            stroke="#2B2320"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="72" cy="77" r="5" fill="#C98A63" stroke="#2B2320" strokeWidth="1.5" />

          {/* Coral cherry tomato */}
          <circle cx="103" cy="81" r="10.5" fill="#F27D65" stroke="#2B2320" strokeWidth="2" />
          <ellipse cx="100" cy="77" rx="3" ry="1.8" fill="rgba(255,255,255,0.65)" transform="rotate(-24 100 77)" />

          {/* Gentle swaying sprout leaf on top */}
          <motion.g
            style={{ transformOrigin: "90px 72px" }}
            animate={reduce ? undefined : { rotate: [-4, 6, -4] }}
            transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
          >
            <path d="M90 73 C90 61 90 56 89 52" stroke="#3CA36D" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M89 57 C82 52 77 56 80 62 C83 64 87 61 89 57 Z" fill="#7AD49B" stroke="#2B2320" strokeWidth="1.6" />
            <path d="M89 54 C96 48 102 52 99 58 C96 61 91 58 89 54 Z" fill="#62C287" stroke="#2B2320" strokeWidth="1.6" />
          </motion.g>

          {/* Fluffy rice puff */}
          <path
            d="M49 88 C50 78 60 76 66 84 C73 74 87 74 94 84 C101 76 114 78 121 88 Z"
            fill="#FFFDFB"
            stroke="#2B2320"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Tiny waving side hands */}
          <path
            d="M45 104 C39 102 36 106 39 111 C42 114 47 111 49 109"
            fill="#FFF6EF"
            stroke="#2B2320"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <motion.path
            d="M126 104 C132 98 136 100 135 106 C134 111 128 112 124 110"
            fill="#FFF6EF"
            stroke="#2B2320"
            strokeWidth="2"
            strokeLinecap="round"
            style={{ transformOrigin: "125px 107px" }}
            animate={reduce ? undefined : { rotate: [0, 12, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          />

          {/* Bowl body */}
          <path
            d="M44 88 H128 C128 119 110 136 86 136 C62 136 44 119 44 88 Z"
            fill="url(#mochi-bowl)"
            stroke="#2B2320"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Decorative pastel peach band */}
          <path
            d="M46 94 H126"
            stroke="rgba(238,122,90,0.42)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* Base rim */}
          <path
            d="M68 135.5 H104 C103 139.5 96 141 86 141 C76 141 69 139.5 68 135.5 Z"
            fill="#F4C0AD"
            stroke="#2B2320"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Rosy cheeks */}
          <ellipse cx="64" cy="116" rx="7" ry="4" fill="#FFA6B2" opacity="0.68" />
          <ellipse cx="108" cy="116" rx="7" ry="4" fill="#FFA6B2" opacity="0.68" />

          {/* Reactive Cute Face */}
          {hydratedGoalHit ? (
            <g stroke="#2B2320" strokeWidth="2.5" strokeLinecap="round" fill="none">
              {/* Happy arched ^ ^ eyes when water goal hit */}
              <path d="M65 109 Q70 102 75 109" />
              <path d="M97 109 Q102 102 107 109" />
              <path d="M78 116 Q86 125 94 116" />
            </g>
          ) : saltyAlert ? (
            <g>
              {/* Concerned "drink water!" face when sodium exceeded */}
              <circle cx="70" cy="108" r="3.4" fill="#2B2320" />
              <circle cx="102" cy="108" r="3.4" fill="#2B2320" />
              <circle cx="71.2" cy="106.8" r="1.1" fill="#FFF" />
              <circle cx="103.2" cy="106.8" r="1.1" fill="#FFF" />
              <ellipse cx="86" cy="118" rx="4" ry="3" fill="#E8704A" opacity="0.55" stroke="#2B2320" strokeWidth="1.8" />
              {/* Sweat drop */}
              <path
                d="M117 98 C117 98 113 103 113 105.8 C113 108 114.8 109.5 117 109.5 C119.2 109.5 121 108 121 105.8 C121 103 117 98 117 98 Z"
                fill="#7AC8FA"
                stroke="#2B2320"
                strokeWidth="1.4"
              />
            </g>
          ) : (
            <g>
              {/* Blinking sweet eyes */}
              <motion.g
                style={{ transformOrigin: "86px 108px" }}
                animate={
                  reduce
                    ? undefined
                    : { scaleY: [1, 1, 1, 0.1, 1, 1] }
                }
                transition={{
                  duration: 3.8,
                  times: [0, 0.44, 0.47, 0.5, 0.53, 1],
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                <circle cx="70" cy="108" r="3.6" fill="#2B2320" />
                <circle cx="102" cy="108" r="3.6" fill="#2B2320" />
                <circle cx="71.3" cy="106.6" r="1.25" fill="#FFFDFB" />
                <circle cx="103.3" cy="106.6" r="1.25" fill="#FFFDFB" />
              </motion.g>
              {/* Warm tiny smile */}
              <path
                d="M80 116 Q86 122 92 116"
                stroke="#2B2320"
                strokeWidth="2.3"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          )}
        </motion.g>

        {/* Dew — Cute bouncing pastel water droplet buddy */}
        <motion.g
          animate={reduce ? undefined : { transform: ["translateY(0px)", "translateY(-7px)", "translateY(0px)"] }}
          transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 0.3 }}
        >
          <path
            d="M138 38 C138 38 122 57.5 122 68.5 C122 77.6 129.2 84.5 138 84.5 C146.8 84.5 154 77.6 154 68.5 C154 57.5 138 38 138 38 Z"
            fill="url(#dew-body)"
            stroke="#2B2320"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Glossy shine */}
          <ellipse cx="131.5" cy="60" rx="2.6" ry="5" fill="rgba(255,255,255,0.72)" transform="rotate(20 131.5 60)" />
          {/* Tiny smiling face on Dew */}
          <circle cx="133" cy="69.5" r="2" fill="#2B2320" />
          <circle cx="143" cy="69.5" r="2" fill="#2B2320" />
          <ellipse cx="129.5" cy="73.5" rx="2.5" ry="1.4" fill="#FFB3BA" opacity="0.72" />
          <ellipse cx="146.5" cy="73.5" rx="2.5" ry="1.4" fill="#FFB3BA" opacity="0.72" />
          <path d="M135.2 74 Q138 76.8 140.8 74" stroke="#2B2320" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </motion.g>
      </svg>

      {/* Bottom pastel pill hint on Scan ready screen */}
      {!isOnboarding && (
        <span className="ios-glass absolute bottom-3 z-20 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10.5px] font-semibold text-[#2B2320]">
          <Camera className="h-3 w-3 text-[#EE7A5A]" />
          Tap to snap
        </span>
      )}
    </div>
  );

  if (onCapture && !isOnboarding) {
    return (
      <button
        type="button"
        aria-label="Tap hero illustration to take meal photo"
        onClick={onCapture}
        className="mx-auto block rounded-[42px] outline-none focus-visible:ring-2 focus-visible:ring-[#EE7A5A]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#FAF4EE]"
      >
        {innerScene}
      </button>
    );
  }

  return innerScene;
}
