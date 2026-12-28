import { motion, useMotionValue, useReducedMotion, type MotionValue } from "motion/react";
import { useId } from "react";

export type MochiExpression =
  | "normal"
  | "happy"
  | "squeeze"
  | "sleepy"
  | "star"
  | "swirl"
  | "worried"
  | "surprised";

export type MochiMouth = "smile" | "grin" | "o" | "flat" | "wavy" | "chomp";
export type MochiArms = "rest" | "wave" | "cheer" | "magnifier" | "pat";

export interface MochiProps {
  size?: number;
  expression?: MochiExpression;
  mouth?: MochiMouth;
  arms?: MochiArms;
  blink?: boolean;
  blush?: boolean;
  sweat?: boolean;
  brows?: boolean;
  pupilX?: MotionValue<number>;
  pupilY?: MotionValue<number>;
  className?: string;
}

const STAR_PATH =
  "M0 -11 L3.1 -3.6 L11 -3.3 L4.8 1.6 L6.9 9.5 L0 5.1 L-6.9 9.5 L-4.8 1.6 L-11 -3.3 L-3.1 -3.6 Z";

const SWIRL_PATH =
  "M0 0 C2 -3 5 -2 5 1 C5 5 0 7 -4 5 C-8 3 -9 -3 -5 -7 C-1 -11 6 -10 10 -5";

/** Pure presentational SVG rig for Mochi, the squishy peach jelly-blob mascot. */
export function Mochi({
  size = 170,
  expression = "normal",
  mouth = "smile",
  arms = "rest",
  blink = false,
  blush = false,
  sweat = false,
  brows = false,
  pupilX,
  pupilY,
  className,
}: MochiProps) {
  const uid = useId();
  const reduce = useReducedMotion() ?? false;
  const fallbackX = useMotionValue(0);
  const fallbackY = useMotionValue(0);
  const px = pupilX ?? fallbackX;
  const py = pupilY ?? fallbackY;

  const bodyGradId = `mochi-body-${uid}`;
  const lensGradId = `mochi-lens-${uid}`;

  const leftArmAnimate =
    arms === "cheer"
      ? { rotate: reduce ? 155 : [148, 162, 148] }
      : { rotate: 0 };

  const rightArmAnimate =
    arms === "wave"
      ? { rotate: reduce ? -135 : [-150, -110, -150] }
      : arms === "cheer"
        ? { rotate: reduce ? -155 : [-148, -162, -148] }
        : arms === "pat"
          ? { rotate: reduce ? -40 : [-46, -32, -46] }
          : arms === "magnifier"
            ? { rotate: reduce ? -55 : [-65, -40, -65] }
            : { rotate: 0 };

  const rightArmTransition =
    arms === "wave"
      ? { duration: 0.45, repeat: Infinity, ease: "easeInOut" as const }
      : arms === "cheer"
        ? { duration: 0.35, repeat: Infinity, ease: "easeInOut" as const }
        : arms === "pat"
          ? { duration: 0.38, repeat: Infinity, ease: "easeInOut" as const }
          : arms === "magnifier"
            ? { duration: 1.2, repeat: Infinity, ease: "easeInOut" as const }
            : { type: "spring" as const, stiffness: 320, damping: 20 };

  const sproutAnimate = reduce
    ? undefined
    : expression === "happy" || arms === "cheer"
      ? { rotate: [-14, 16, -10, 12, -6] }
      : { rotate: [-6, 8, -6] };

  const sproutTransition =
    expression === "happy" || arms === "cheer"
      ? { duration: 0.8, repeat: Infinity, ease: "easeInOut" as const }
      : { duration: 3.2, repeat: Infinity, ease: "easeInOut" as const };

  const renderNormalEyes = (scleraScale = 1, pupilRadius = 7.5, extraSparkle = false) => (
    <motion.g
      initial={false}
      animate={{ scaleY: blink ? 0.08 : 1 }}
      transition={{ duration: 0.09, ease: "easeInOut" }}
      style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
    >
      <g
        transform={`translate(70 106) scale(${scleraScale}) translate(-70 -106)`}
      >
        <ellipse
          cx="70"
          cy="106"
          rx="13"
          ry="15"
          fill="#FFFFFF"
          stroke="#2B2320"
          strokeWidth="2.2"
        />
      </g>
      <g
        transform={`translate(110 106) scale(${scleraScale}) translate(-110 -106)`}
      >
        <ellipse
          cx="110"
          cy="106"
          rx="13"
          ry="15"
          fill="#FFFFFF"
          stroke="#2B2320"
          strokeWidth="2.2"
        />
      </g>
      <motion.g style={{ x: px, y: py }}>
        <circle cx="70" cy="107" r={pupilRadius} fill="#2B2320" />
        <circle cx="67.5" cy="104" r="2.6" fill="#FFFFFF" />
        <circle cx="72.5" cy="109.5" r="1.1" fill="#FFFFFF" />
        {extraSparkle && <circle cx="66" cy="109.5" r="1.3" fill="#FFFFFF" />}

        <circle cx="110" cy="107" r={pupilRadius} fill="#2B2320" />
        <circle cx="107.5" cy="104" r="2.6" fill="#FFFFFF" />
        <circle cx="112.5" cy="109.5" r="1.1" fill="#FFFFFF" />
        {extraSparkle && <circle cx="106" cy="109.5" r="1.3" fill="#FFFFFF" />}
      </motion.g>
    </motion.g>
  );

  const renderEyes = () => {
    switch (expression) {
      case "happy":
        return (
          <g stroke="#2B2320" strokeWidth="3.2" strokeLinecap="round" fill="none">
            <path d="M58 109 Q70 94 82 109" />
            <path d="M98 109 Q110 94 122 109" />
          </g>
        );
      case "squeeze":
        return (
          <g
            stroke="#2B2320"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          >
            <path d="M61 98 L77 106 L61 114" />
            <path d="M119 98 L103 106 L119 114" />
          </g>
        );
      case "sleepy":
        return (
          <g stroke="#2B2320" strokeWidth="2.8" strokeLinecap="round" fill="none">
            <path d="M58 106 Q70 116 82 106" />
            <path d="M98 106 Q110 116 122 106" />
          </g>
        );
      case "star":
        return (
          <g>
            <g transform="translate(70 106)">
              <motion.path
                d={STAR_PATH}
                fill="#FFC94D"
                stroke="#2B2320"
                strokeWidth="2.1"
                strokeLinejoin="round"
                animate={reduce ? undefined : { rotate: 360 }}
                transition={{ duration: 3.4, repeat: Infinity, ease: "linear" }}
                style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
              />
            </g>
            <g transform="translate(110 106)">
              <motion.path
                d={STAR_PATH}
                fill="#FFC94D"
                stroke="#2B2320"
                strokeWidth="2.1"
                strokeLinejoin="round"
                animate={reduce ? undefined : { rotate: -360 }}
                transition={{ duration: 3.4, repeat: Infinity, ease: "linear" }}
                style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
              />
            </g>
          </g>
        );
      case "swirl":
        return (
          <g stroke="#2B2320" strokeWidth="2.4" strokeLinecap="round" fill="none">
            <g transform="translate(70 106)">
              <motion.path
                d={SWIRL_PATH}
                animate={reduce ? undefined : { rotate: 360 }}
                transition={{ duration: 0.6, repeat: Infinity, ease: "linear" }}
                style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
              />
            </g>
            <g transform="translate(110 106)">
              <motion.path
                d={SWIRL_PATH}
                animate={reduce ? undefined : { rotate: -360 }}
                transition={{ duration: 0.6, repeat: Infinity, ease: "linear" }}
                style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
              />
            </g>
          </g>
        );
      case "worried":
        return renderNormalEyes(1, 8.5, true);
      case "surprised":
        return renderNormalEyes(1.12, 5, false);
      case "normal":
      default:
        return renderNormalEyes(1, 7.5, false);
    }
  };

  const renderMouth = () => {
    switch (mouth) {
      case "grin":
        return (
          <g>
            <path
              d="M78 124 H102 C102 135 96.5 140 90 140 C83.5 140 78 135 78 124 Z"
              fill="#7A2E2E"
              stroke="#2B2320"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M83 135 C85 131.5 95 131.5 97 135 C95 138.5 85 138.5 83 135 Z"
              fill="#FF8FA3"
            />
          </g>
        );
      case "o":
        return (
          <ellipse
            cx="90"
            cy="129"
            rx="5"
            ry="6"
            fill="#7A2E2E"
            stroke="#2B2320"
            strokeWidth="2.2"
          />
        );
      case "flat":
        return (
          <line
            x1="82"
            y1="129"
            x2="98"
            y2="129"
            stroke="#2B2320"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        );
      case "wavy":
        return (
          <path
            d="M80 129 Q85 125 90 129 Q95 133 100 129"
            stroke="#2B2320"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
        );
      case "chomp":
        return (
          <g>
            <motion.g
              animate={reduce ? undefined : { scaleY: [1, 0.15, 1] }}
              transition={{ duration: 0.18, repeat: 2, ease: "easeInOut" }}
              style={{ transformBox: "fill-box", originX: 0.5, originY: 0.2 }}
            >
              <path
                d="M78 124 H102 C102 135 96.5 140 90 140 C83.5 140 78 135 78 124 Z"
                fill="#7A2E2E"
                stroke="#2B2320"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M83 135 C85 131.5 95 131.5 97 135 C95 138.5 85 138.5 83 135 Z"
                fill="#FF8FA3"
              />
            </motion.g>
          </g>
        );
      case "smile":
      default:
        return (
          <path
            d="M82 126 Q90 134 98 126"
            stroke="#2B2320"
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 180 180"
      fill="none"
      aria-hidden="true"
      className={["overflow-visible", className].filter(Boolean).join(" ")}
    >
      <defs>
        <linearGradient id={bodyGradId} x1="90" y1="54" x2="90" y2="160" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE9DC" />
          <stop offset="52%" stopColor="#FFC6B0" />
          <stop offset="100%" stopColor="#FFAE96" />
        </linearGradient>
        <linearGradient id={lensGradId} x1="152" y1="74" x2="178" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgba(255,255,255,0.6)" />
          <stop offset="100%" stopColor="rgba(186,230,255,0.28)" />
        </linearGradient>
      </defs>

      {/* Left Arm */}
      <motion.g
        initial={false}
        animate={leftArmAnimate}
        transition={
          arms === "cheer"
            ? { duration: 0.35, repeat: Infinity, ease: "easeInOut" }
            : { type: "spring", stiffness: 320, damping: 20 }
        }
        style={{ transformBox: "fill-box", originX: 0.85, originY: 0.15 }}
      >
        <ellipse
          cx="34"
          cy="120"
          rx="9"
          ry="12"
          fill="#FFBDA5"
          stroke="#2B2320"
          strokeWidth="2.4"
        />
      </motion.g>

      {/* Right Arm (behind body for standard poses; rendered in front when holding magnifier) */}
      {arms !== "magnifier" && (
        <motion.g
          initial={false}
          animate={rightArmAnimate}
          transition={rightArmTransition}
          style={{
            transformBox: "fill-box",
            originX: 0.15,
            originY: 0.15,
          }}
        >
          <ellipse
            cx="146"
            cy="120"
            rx="9"
            ry="12"
            fill="#FFBDA5"
            stroke="#2B2320"
            strokeWidth="2.4"
          />
        </motion.g>
      )}

      {/* Matcha Sprout on Head */}
      <motion.g
        animate={sproutAnimate}
        transition={sproutTransition}
        style={{ transformBox: "fill-box", originX: 0.5, originY: 1 }}
      >
        <path
          d="M90 58 C90 45 90 40 89 34"
          stroke="#3CA36D"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M89 41 C77 33 68 39 73 48 C77 53 84 48 89 41 Z"
          fill="#7AD49B"
          stroke="#2B2320"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M89 37 C101 28 111 34 106 43 C101 49 94 44 89 37 Z"
          fill="#62C287"
          stroke="#2B2320"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </motion.g>

      {/* Squishy Peach Jelly Body */}
      <path
        d="M90 56 C126 56 150 84 152 118 C154 146 128 158 90 158 C52 158 26 146 28 118 C30 84 54 56 90 56 Z"
        fill={`url(#${bodyGradId})`}
        stroke="#2B2320"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />

      {/* Glossy Jelly Highlight */}
      <ellipse
        cx="66"
        cy="80"
        rx="14"
        ry="8"
        fill="#FFFFFF"
        opacity="0.55"
        transform="rotate(-25 66 80)"
      />
      <circle cx="51" cy="91" r="3" fill="#FFFFFF" opacity="0.45" />

      {/* Cheeks */}
      <motion.ellipse
        cx="54"
        cy="124"
        rx="8"
        ry="5"
        fill="#FF8FA3"
        initial={false}
        animate={{ opacity: blush ? 0.9 : 0.55, scale: blush ? 1.2 : 1 }}
        transition={{ duration: 0.2 }}
        style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
      />
      <motion.ellipse
        cx="126"
        cy="124"
        rx="8"
        ry="5"
        fill="#FF8FA3"
        initial={false}
        animate={{ opacity: blush ? 0.9 : 0.55, scale: blush ? 1.2 : 1 }}
        transition={{ duration: 0.2 }}
        style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
      />

      {/* Eyes */}
      {renderEyes()}

      {/* Worried Brows */}
      {(brows || expression === "worried") && (
        <g stroke="#2B2320" strokeWidth="2.6" strokeLinecap="round">
          <line x1="56" y1="88" x2="73" y2="83" />
          <line x1="124" y1="88" x2="107" y2="83" />
        </g>
      )}

      {/* Mouth */}
      {renderMouth()}

      {/* Sliding Sweat Drop */}
      {sweat && (
        <motion.path
          d="M142 82 C142 82 136.5 90 136.5 94 C136.5 97.1 139 99.5 142 99.5 C145 99.5 147.5 97.1 147.5 94 C147.5 90 142 82 142 82 Z"
          fill="#7AC8FA"
          stroke="#2B2320"
          strokeWidth="1.9"
          animate={reduce ? undefined : { y: [0, 4, 0], opacity: [0.95, 1, 0.8] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
        />
      )}

      {/* Right Arm + High-Contrast Magnifier in Front of Body */}
      {arms === "magnifier" && (
        <motion.g
          initial={false}
          animate={rightArmAnimate}
          transition={rightArmTransition}
          style={{
            transformBox: "fill-box",
            originX: 0.14,
            originY: 0.68,
          }}
        >
          <ellipse
            cx="144"
            cy="122"
            rx="9"
            ry="11.5"
            fill="#FFBDA5"
            stroke="#2B2320"
            strokeWidth="2.4"
          />
          {/* Magnifier handle */}
          <rect
            x="151"
            y="99"
            width="6.5"
            height="20"
            rx="3.2"
            fill="#A66E46"
            stroke="#2B2320"
            strokeWidth="2.1"
            transform="rotate(34 154 109)"
          />
          {/* High-contrast white outer halo + coral-gold rim + bright glass lens */}
          <circle
            cx="170"
            cy="84"
            r="17.5"
            fill="none"
            stroke="#FFFDFB"
            strokeWidth="3.2"
            opacity="0.92"
          />
          <circle
            cx="170"
            cy="84"
            r="15.5"
            fill={`url(#${lensGradId})`}
            stroke="#EE7A5A"
            strokeWidth="4"
          />
          <circle
            cx="170"
            cy="84"
            r="15.5"
            fill="none"
            stroke="#2B2320"
            strokeWidth="2"
          />
          <path
            d="M161.5 77.5 A10.5 10.5 0 0 1 175.5 75"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            opacity="0.95"
          />
        </motion.g>
      )}
    </svg>
  );
}
