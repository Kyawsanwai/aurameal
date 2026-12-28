import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { feedbackSelect } from "@/lib/feedback";
import type { StreakStats } from "@/types/nutrition";

export interface SculptHeroProps {
  variant: "scan" | "onboarding";
  calories?: number;
  calorieGoal?: number;
  waterMl?: number;
  waterGoalMl?: number;
  sodiumStatus?: "ok" | "warning" | "exceeded";
  streak?: StreakStats;
  celebrateKey?: number;
  className?: string;
}

const OUTER_RADIUS = 90;
const OUTER_CIRC = 2 * Math.PI * OUTER_RADIUS;
const INNER_RADIUS = 78;
const INNER_CIRC = 2 * Math.PI * INNER_RADIUS;

const CONFETTI_DOTS = [
  { angle: -155, color: "#EE7A5A", r: 4.5 },
  { angle: -120, color: "#F59E3D", r: 4 },
  { angle: -85, color: "#3BA3E8", r: 4.5 },
  { angle: -48, color: "#8E6CE8", r: 3.8 },
  { angle: -18, color: "#3CA36D", r: 4.2 },
  { angle: 22, color: "#FF9FA8", r: 3.8 },
  { angle: 150, color: "#F5C451", r: 4 },
  { angle: 190, color: "#3BA3E8", r: 3.6 },
];

/** Interactive Duolingo-style pastel sage-mint owl mascot ("Pipo") with eye tracking, pokes, and streak flame. */
export function SculptHero({
  variant,
  calories = 0,
  calorieGoal = 1600,
  waterMl = 0,
  waterGoalMl = 2500,
  sodiumStatus = "ok",
  streak,
  celebrateKey = 0,
  className,
}: SculptHeroProps) {
  const reduce = useReducedMotion() ?? false;
  const isOnboarding = variant === "onboarding";

  const [pressed, setPressed] = useState(false);
  const [pokeCount, setPokeCount] = useState(0);
  const [jumpSeq, setJumpSeq] = useState(0);
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [showBurst, setShowBurst] = useState(false);
  const bubbleTimerRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const lastCelebrateRef = useRef(celebrateKey);
  const cardRef = useRef<HTMLButtonElement | null>(null);

  // Live pointer/touch eye tracking (±3px)
  const rawEyeX = useMotionValue(0);
  const rawEyeY = useMotionValue(0);
  const eyeX = useSpring(rawEyeX, { stiffness: 320, damping: 24 });
  const eyeY = useSpring(rawEyeY, { stiffness: 320, damping: 24 });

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
  const currentStreak = streak?.currentStreak ?? 0;
  const streakAtRisk = Boolean(!isOnboarding && streak?.streakAtRisk && currentStreak > 0);
  const hasStreak = !isOnboarding && currentStreak > 0;

  const lines = useMemo(() => {
    if (streakAtRisk) {
      return [
        `Save our ${currentStreak}d streak! One sip counts.`,
        "Log a meal or 250 ml before midnight!",
      ];
    }
    if (saltyAlert) {
      return [
        "Whoa, salty! Drink 500 ml now!",
        "Time to flush sodium & de-bloat!",
      ];
    }
    if (hydratedGoalHit) {
      return [
        "Hydration hero! Glow unlocked!",
        "Water goal crushed today!",
      ];
    }
    if (hasStreak) {
      return [
        `${currentStreak}d streak! Keep glowing!`,
        "Hoo-ray! Ready for the next scan?",
      ];
    }
    if (isOnboarding) {
      return [
        "Hi! I'm Pipo, your de-bloat buddy!",
        "Let's tune your daily plan!",
      ];
    }
    return [
      "Snap a meal and I'll check sodium!",
      "Tap +250 ml to ignite day 1!",
      "Hoo-ray! Let's stay light today!",
    ];
  }, [currentStreak, hasStreak, hydratedGoalHit, isOnboarding, saltyAlert, streakAtRisk]);

  const showBubble = (message: string, durationMs = 2600) => {
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    setBubbleText(message);
    bubbleTimerRef.current = window.setTimeout(() => {
      setBubbleText(null);
    }, durationMs);
  };

  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    };
  }, []);

  // Trigger celebratory cheer jump + confetti burst when streak ignites
  useEffect(() => {
    if (celebrateKey > 0 && celebrateKey !== lastCelebrateRef.current) {
      lastCelebrateRef.current = celebrateKey;
      setJumpSeq((n) => n + 1);
      setShowBurst(true);
      const label =
        currentStreak > 1
          ? `Day ${currentStreak}! Streak alive!`
          : "Day 1 ignited! You got this!";
      showBubble(label, 2900);
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
      burstTimerRef.current = window.setTimeout(() => setShowBurst(false), 1500);
    }
  }, [celebrateKey, currentStreak]);

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (reduce || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    rawEyeX.set(clamp(dx) * 3);
    rawEyeY.set(clamp(dy) * 3);
  };

  const resetEyes = () => {
    rawEyeX.set(0);
    rawEyeY.set(0);
    setPressed(false);
  };

  const handlePoke = () => {
    feedbackSelect();
    const nextLine = lines[pokeCount % lines.length];
    setPokeCount((n) => n + 1);
    setJumpSeq((n) => n + 1);
    showBubble(nextLine, 2600);
  };

  const activeAura = hasStreak && !streakAtRisk;

  return (
    <div className={["relative mx-auto flex w-[216px] flex-col items-center", className].filter(Boolean).join(" ")}>
      {/* Floating Pastel Speech Bubble (unclipped above Pipo) */}
      <AnimatePresence>
        {bubbleText && (
          <motion.div
            key={bubbleText}
            role="status"
            data-testid="pipo-bubble"
            initial={{ opacity: 0, y: 6, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            transition={reduce ? { duration: 0.1 } : { type: "spring", duration: 0.28, bounce: 0.2 }}
            className="pointer-events-none absolute -top-9 z-30 max-w-[240px] whitespace-nowrap rounded-2xl border border-[#2B2320]/10 bg-[#FFFDFB] px-3 py-1.5 text-[11.5px] font-semibold text-[#2B2320] shadow-[0_10px_24px_-8px_rgba(43,35,32,0.22)]"
          >
            {bubbleText}
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-[#2B2320]/10 bg-[#FFFDFB]"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Pipo Medallion Button */}
      <button
        ref={cardRef}
        type="button"
        data-testid="sculpt-hero"
        aria-label="Tap Pipo the owl to say hi"
        onPointerMove={handlePointerMove}
        onPointerDown={() => setPressed(true)}
        onPointerUp={() => setPressed(false)}
        onPointerLeave={resetEyes}
        onPointerCancel={resetEyes}
        onClick={handlePoke}
        className="relative flex h-[216px] w-[216px] cursor-pointer items-center justify-center rounded-[44px] outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3CA36D]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#FAF4EE]"
      >
        {/* Clipped Pastel Medallion Surface */}
        <div
          className="absolute inset-0 overflow-hidden rounded-[44px] border border-[#2B2320]/8 shadow-[0_18px_40px_-14px_rgba(238,122,90,0.2),0_8px_20px_-8px_rgba(60,163,109,0.18),inset_0_2px_0_rgba(255,255,255,0.92)]"
          style={{
            background: activeAura
              ? "linear-gradient(160deg, #FFF4E2 0%, #FFE8DF 38%, #EBF7FF 72%, #EAF9EE 100%)"
              : "linear-gradient(160deg, #FFF7EE 0%, #FFEBF0 38%, #EBF7FF 72%, #ECFAF1 100%)",
          }}
        >
          {/* Warm Streak Halo */}
          {activeAura && (
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-full"
              style={{
                background:
                  "radial-gradient(circle, rgba(245,158,61,0.24) 0%, rgba(238,122,90,0.08) 55%, transparent 75%)",
              }}
              animate={reduce ? undefined : { opacity: [0.65, 1, 0.65], scale: [0.96, 1.04, 0.96] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
            />
          )}

          {/* Dual Pastel Progress Rings */}
          <svg
            width="202"
            height="202"
            viewBox="0 0 202 202"
            className="pointer-events-none absolute inset-0 m-auto -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="101"
              cy="101"
              r={OUTER_RADIUS}
              fill="none"
              stroke="rgba(238,122,90,0.16)"
              strokeWidth="6.5"
            />
            <motion.circle
              cx="101"
              cy="101"
              r={OUTER_RADIUS}
              fill="none"
              stroke="#EE7A5A"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeDasharray={OUTER_CIRC}
              initial={false}
              animate={{ strokeDashoffset: OUTER_CIRC * (1 - calRatio) }}
              transition={
                reduce ? { duration: 0 } : { type: "spring", duration: 0.7, bounce: 0.08 }
              }
            />
            <circle
              cx="101"
              cy="101"
              r={INNER_RADIUS}
              fill="none"
              stroke="rgba(59,163,232,0.16)"
              strokeWidth="4.5"
            />
            <motion.circle
              cx="101"
              cy="101"
              r={INNER_RADIUS}
              fill="none"
              stroke="#3BA3E8"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={INNER_CIRC}
              initial={false}
              animate={{ strokeDashoffset: INNER_CIRC * (1 - waterRatio) }}
              transition={
                reduce ? { duration: 0 } : { type: "spring", duration: 0.7, bounce: 0.08, delay: 0.06 }
              }
            />
          </svg>

          {/* Soft ambient cloud tufts */}
          <svg
            width="216"
            height="216"
            viewBox="0 0 216 216"
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
          >
            <motion.g
              animate={reduce ? undefined : { x: [0, 5, 0] }}
              transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut" }}
            >
              <ellipse cx="48" cy="54" rx="16" ry="6.5" fill="rgba(255,255,255,0.72)" />
              <circle cx="42" cy="50" r="5.5" fill="rgba(255,255,255,0.78)" />
              <circle cx="52" cy="49" r="6.5" fill="rgba(255,255,255,0.78)" />
            </motion.g>
            <motion.g
              animate={reduce ? undefined : { x: [0, -4, 0] }}
              transition={{ duration: 7.2, repeat: Infinity, ease: "easeInOut" }}
            >
              <ellipse cx="168" cy="146" rx="14" ry="5.5" fill="rgba(255,255,255,0.68)" />
              <circle cx="163" cy="142" r="4.5" fill="rgba(255,255,255,0.72)" />
              <circle cx="171" cy="141" r="5" fill="rgba(255,255,255,0.72)" />
            </motion.g>
          </svg>
        </div>

        {/* Streak-Ignite Radiating Confetti Dots */}
        <AnimatePresence>
          {showBurst && !reduce && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              {CONFETTI_DOTS.map((dot, idx) => {
                const rad = (dot.angle * Math.PI) / 180;
                const tx = Math.cos(rad) * 86;
                const ty = Math.sin(rad) * 82;
                return (
                  <motion.span
                    key={idx}
                    initial={{ x: 0, y: 0, opacity: 1, scale: 0.6 }}
                    animate={{ x: tx, y: ty, opacity: 0, scale: 1.25 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1], delay: idx * 0.02 }}
                    style={{
                      width: dot.r * 2,
                      height: dot.r * 2,
                      backgroundColor: dot.color,
                    }}
                    className="absolute rounded-full"
                  />
                );
              })}
            </div>
          )}
        </AnimatePresence>

        {/* Pipo the Interactive Pastel Sage-Mint Owl */}
        <motion.div
          key={jumpSeq}
          className="relative z-10 -mt-1 flex items-center justify-center"
          initial={jumpSeq > 0 && !reduce ? { y: 0, scaleX: 1.08, scaleY: 0.9 } : false}
          animate={
            pressed && !reduce
              ? { scaleX: 1.12, scaleY: 0.86, y: 6 }
              : jumpSeq > 0 && !reduce
                ? {
                    y: [0, -14, 0, -5, 0],
                    scaleX: [1.06, 0.94, 1.05, 0.98, 1],
                    scaleY: [0.92, 1.08, 0.94, 1.02, 1],
                  }
                : { scaleX: 1, scaleY: 1, y: 0 }
          }
          transition={
            pressed
              ? { type: "spring", stiffness: 500, damping: 28 }
              : jumpSeq > 0
                ? { duration: 0.62, ease: [0.22, 1, 0.36, 1] }
                : { type: "spring", stiffness: 360, damping: 24 }
          }
        >
          <motion.svg
            width="162"
            height="162"
            viewBox="0 0 180 180"
            fill="none"
            aria-hidden="true"
            animate={
              reduce
                ? undefined
                : { y: [0, -4, 0] }
            }
            transition={{ duration: 3.1, repeat: Infinity, ease: "easeInOut" }}
          >
            <defs>
              <linearGradient id="pipo-body" x1="56" y1="34" x2="124" y2="148" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#8BE0AA" />
                <stop offset="56%" stopColor="#63C68A" />
                <stop offset="100%" stopColor="#4BB074" />
              </linearGradient>
              <linearGradient id="pipo-belly" x1="90" y1="86" x2="90" y2="142" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFDFB" />
                <stop offset="100%" stopColor="#FFF1E2" />
              </linearGradient>
              <linearGradient id="pipo-beak" x1="90" y1="83" x2="90" y2="100" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFC168" />
                <stop offset="100%" stopColor="#F59E3D" />
              </linearGradient>
            </defs>

            {/* Ground shadow */}
            <motion.ellipse
              cx="90"
              cy="148"
              rx="34"
              ry="6.5"
              fill="rgba(43,35,32,0.1)"
              animate={reduce ? undefined : { scaleX: [1, 0.9, 1], opacity: [0.9, 0.65, 0.9] }}
              style={{ transformOrigin: "90px 148px" }}
              transition={{ duration: 3.1, repeat: Infinity, ease: "easeInOut" }}
            />

            {/* Golden-tangerine feet */}
            <g fill="#F59E3D" stroke="#2B2320" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <ellipse cx="74" cy="143" rx="10" ry="5.5" />
              <ellipse cx="106" cy="143" rx="10" ry="5.5" />
            </g>

            {/* Left wing (double-flaps on poke/celebration) */}
            <motion.path
              d="M46 88 C30 92 26 112 36 125 C43 134 52 126 54 114"
              fill="#5EC085"
              stroke="#2B2320"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ transformOrigin: "50px 96px" }}
              animate={
                reduce
                  ? undefined
                  : jumpSeq > 0
                    ? { rotate: [0, 26, -6, 22, 0] }
                    : { rotate: [0, 6, 0] }
              }
              transition={
                jumpSeq > 0
                  ? { duration: 0.62, ease: "easeInOut" }
                  : { duration: 2.8, repeat: Infinity, ease: "easeInOut" }
              }
            />

            {/* Right wing (double-flaps on poke/celebration) */}
            <motion.path
              d="M134 88 C150 92 154 112 144 125 C137 134 128 126 126 114"
              fill="#5EC085"
              stroke="#2B2320"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ transformOrigin: "130px 96px" }}
              animate={
                reduce
                  ? undefined
                  : jumpSeq > 0
                    ? { rotate: [0, -26, 6, -22, 0] }
                    : { rotate: [0, -6, 0] }
              }
              transition={
                jumpSeq > 0
                  ? { duration: 0.62, ease: "easeInOut" }
                  : { duration: 2.8, repeat: Infinity, ease: "easeInOut", delay: 0.1 }
              }
            />

            {/* Wiggling ear tufts */}
            <motion.path
              d="M52 58 L46 34 C54 38 66 43 72 47 Z"
              fill="#72CE95"
              stroke="#2B2320"
              strokeWidth="2.3"
              strokeLinejoin="round"
              style={{ transformOrigin: "62px 52px" }}
              animate={reduce ? undefined : { rotate: [-2, 4, -2] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.path
              d="M128 58 L134 34 C126 38 114 43 108 47 Z"
              fill="#72CE95"
              stroke="#2B2320"
              strokeWidth="2.3"
              strokeLinejoin="round"
              style={{ transformOrigin: "118px 52px" }}
              animate={reduce ? undefined : { rotate: [2, -4, 2] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut", delay: 0.15 }}
            />

            {/* Plump Sage-Mint Owl Body */}
            <path
              d="M90 39 C58 39 42 64 42 97 C42 128 60 144 90 144 C120 144 138 128 138 97 C138 64 122 39 90 39 Z"
              fill="url(#pipo-body)"
              stroke="#2B2320"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />

            {/* Soft top head crest feather */}
            <path
              d="M84 40 C86 33 94 33 96 40"
              fill="#8BE0AA"
              stroke="#2B2320"
              strokeWidth="2.2"
              strokeLinecap="round"
            />

            {/* Cream Belly Patch */}
            <ellipse cx="90" cy="116" rx="31" ry="24" fill="url(#pipo-belly)" />
            {/* Tiny mint belly feather scallops */}
            <path
              d="M72 114 Q77 119 82 114 M85 121 Q90 126 95 121 M98 114 Q103 119 108 114"
              stroke="#B2E6C5"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />

            {/* Soft pastel face mask frames */}
            <circle cx="71" cy="76" r="20" fill="#B6ECCC" opacity="0.58" />
            <circle cx="109" cy="76" r="20" fill="#B6ECCC" opacity="0.58" />

            {/* Rosy Cheeks */}
            <ellipse
              cx="56"
              cy="91"
              rx={saltyAlert ? 8.5 : 6.8}
              ry={saltyAlert ? 5.2 : 4}
              fill="#FF9FA8"
              opacity={saltyAlert ? 0.85 : 0.65}
            />
            <ellipse
              cx="124"
              cy="91"
              rx={saltyAlert ? 8.5 : 6.8}
              ry={saltyAlert ? 5.2 : 4}
              fill="#FF9FA8"
              opacity={saltyAlert ? 0.85 : 0.65}
            />

            {/* Expressive Duolingo-Style Eyes */}
            {hydratedGoalHit ? (
              <g stroke="#2B2320" strokeWidth="3" strokeLinecap="round" fill="none">
                <path d="M59 78 Q71 63 83 78" />
                <path d="M97 78 Q109 63 121 78" />
              </g>
            ) : (
              <motion.g
                style={{ transformOrigin: "90px 76px" }}
                animate={
                  reduce
                    ? undefined
                    : { scaleY: [1, 1, 1, 0.08, 1, 1] }
                }
                transition={{
                  duration: 3.9,
                  times: [0, 0.45, 0.48, 0.51, 0.54, 1],
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                <circle cx="71" cy="76" r="14.5" fill="#FFFDFB" stroke="#2B2320" strokeWidth="2.1" />
                <circle cx="109" cy="76" r="14.5" fill="#FFFDFB" stroke="#2B2320" strokeWidth="2.1" />

                {/* Pointer-tracking pupils */}
                <motion.g style={{ x: eyeX, y: eyeY }}>
                  <circle cx="72" cy="77" r="6.8" fill="#2B2320" />
                  <circle cx="108" cy="77" r="6.8" fill="#2B2320" />
                  <circle cx="69.5" cy="74.2" r="2.5" fill="#FFFDFB" />
                  <circle cx="105.5" cy="74.2" r="2.5" fill="#FFFDFB" />
                  <circle cx="74.6" cy="79.5" r="1.1" fill="#FFFDFB" opacity="0.85" />
                  <circle cx="110.6" cy="79.5" r="1.1" fill="#FFFDFB" opacity="0.85" />
                </motion.g>

                {/* Pleading worried brows when streak is at risk */}
                {streakAtRisk && (
                  <g stroke="#4BB074" strokeWidth="3.6" strokeLinecap="round">
                    <line x1="58" y1="63" x2="73" y2="66" />
                    <line x1="122" y1="63" x2="107" y2="66" />
                  </g>
                )}
              </motion.g>
            )}

            {/* Sweat drop when sodium exceeded */}
            {saltyAlert && (
              <path
                d="M132 54 C132 54 127 61 127 64.5 C127 67.3 129.2 69.5 132 69.5 C134.8 69.5 137 67.3 137 64.5 C137 61 132 54 132 54 Z"
                fill="#7AC8FA"
                stroke="#2B2320"
                strokeWidth="1.6"
              />
            )}

            {/* Golden-Tangerine Beak */}
            {saltyAlert ? (
              <ellipse
                cx="90"
                cy="91"
                rx="6"
                ry="5"
                fill="url(#pipo-beak)"
                stroke="#2B2320"
                strokeWidth="2.1"
              />
            ) : (
              <path
                d="M82 86 C86 82.5 94 82.5 98 86 L92.6 97 C91.4 99.2 88.6 99.2 87.4 97 Z"
                fill="url(#pipo-beak)"
                stroke="#2B2320"
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
            )}

            {/* Small floating hearts/sparkles when poked */}
            {pokeCount > 0 && !reduce && (
              <motion.path
                key={`spark-${pokeCount}`}
                d="M142 38 L144.5 31 L147 38 L154 40.5 L147 43 L144.5 50 L142 43 L135 40.5 Z"
                fill="#FFD166"
                stroke="#2B2320"
                strokeWidth="1.2"
                initial={{ opacity: 1, scale: 0.5, y: 8 }}
                animate={{ opacity: 0, scale: 1.15, y: -10 }}
                transition={{ duration: 0.72, ease: "easeOut" }}
                style={{ transformOrigin: "144.5px 40.5px" }}
              />
            )}
          </motion.svg>
        </motion.div>

        {/* Top-Right Streak Flame Pill */}
        {hasStreak && (
          <motion.span
            data-testid="streak-pill"
            animate={
              streakAtRisk && !reduce
                ? { scale: [1, 1.06, 1] }
                : undefined
            }
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
            className={`absolute right-2.5 top-2.5 z-20 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold tabular-nums shadow-xs ${
              streakAtRisk
                ? "border-[#F59EA3] bg-[#FFE8EA] text-[#B42F36]"
                : "border-[#F5C58A] bg-[#FFF2DF] text-[#B85E0A]"
            }`}
          >
            <motion.svg
              width="12"
              height="13"
              viewBox="0 0 16 18"
              fill="none"
              aria-hidden="true"
              style={{ transformOrigin: "8px 16px" }}
              animate={reduce ? undefined : { scaleY: [1, 1.14, 0.96, 1.08, 1] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
            >
              <path
                d="M8.6 1 C8.6 1 13.8 5.4 13.8 10.6 C13.8 14.1 11.2 16.8 8 16.8 C4.8 16.8 2.2 14.1 2.2 10.6 C2.2 8.2 3.5 6.4 4.8 5.2 C4.8 5.2 4.6 7.4 6 8 C5.8 5.4 7.3 2.7 8.6 1 Z"
                fill={streakAtRisk ? "#DC545B" : "#F58634"}
              />
              <path
                d="M8.3 8.2 C8.3 8.2 10.7 10.3 10.7 12.6 C10.7 14.1 9.5 15.2 8 15.2 C6.5 15.2 5.3 14.1 5.3 12.6 C5.3 11 6.7 9.8 8.3 8.2 Z"
                fill="#FFD166"
              />
            </motion.svg>
            {streakAtRisk ? `Save ${currentStreak}d` : `${currentStreak}d`}
          </motion.span>
        )}

        {/* Quiet frosted pill hint on Scan ready */}
        {!isOnboarding && !bubbleText && (
          <span className="ios-glass absolute bottom-3 z-20 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10.5px] font-semibold text-[#2B2320]">
            Tap Pipo
          </span>
        )}
      </button>
    </div>
  );
}
