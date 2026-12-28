import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
  type AnimationPlaybackControls,
} from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { feedbackSelect, feedbackSuccess } from "@/lib/feedback";
import type { StreakStats } from "@/types/nutrition";
import {
  Mochi,
  type MochiArms,
  type MochiExpression,
  type MochiMouth,
} from "./mascot/Mochi";

export type MascotReactionType = "drink" | "eat" | "celebrate";

export interface MascotReaction {
  id: number;
  type: MascotReactionType;
  at: number;
}

export interface SculptHeroProps {
  variant: "scan" | "onboarding";
  calories?: number;
  calorieGoal?: number;
  waterMl?: number;
  waterGoalMl?: number;
  sodiumStatus?: "ok" | "warning" | "exceeded";
  streak?: StreakStats;
  reactions?: MascotReaction[];
  className?: string;
}

type ActionKind =
  | "none"
  | "poke"
  | "drink"
  | "eat"
  | "celebrate"
  | "dizzy"
  | "wake"
  | "wave"
  | "lookAround"
  | "hop"
  | "wiggle";

const OUTER_RADIUS = 96;
const OUTER_CIRC = 2 * Math.PI * OUTER_RADIUS;
const INNER_RADIUS = 84;
const INNER_CIRC = 2 * Math.PI * INNER_RADIUS;

const CONFETTI_PIECES = [
  { angle: -165, dist: 92, color: "#EE7A5A", shape: "circle", rot: 260 },
  { angle: -142, dist: 102, color: "#F59E3D", shape: "rect", rot: -340 },
  { angle: -120, dist: 96, color: "#3BA3E8", shape: "star", rot: 310 },
  { angle: -100, dist: 108, color: "#8E6CE8", shape: "circle", rot: -280 },
  { angle: -82, dist: 106, color: "#3CA36D", shape: "rect", rot: 360 },
  { angle: -62, dist: 100, color: "#FF9FA8", shape: "star", rot: -320 },
  { angle: -42, dist: 96, color: "#F5C451", shape: "circle", rot: 290 },
  { angle: -22, dist: 90, color: "#EE7A5A", shape: "rect", rot: -350 },
  { angle: -4, dist: 86, color: "#3BA3E8", shape: "circle", rot: 240 },
  { angle: 16, dist: 84, color: "#3CA36D", shape: "star", rot: -300 },
  { angle: 146, dist: 82, color: "#8E6CE8", shape: "rect", rot: 280 },
  { angle: 166, dist: 88, color: "#F59E3D", shape: "star", rot: -310 },
  { angle: 186, dist: 86, color: "#FF9FA8", shape: "circle", rot: 330 },
  { angle: 204, dist: 92, color: "#F5C451", shape: "rect", rot: -290 },
] as const;

const CRUMB_OFFSETS = [
  { x: -34, peakY: -22, endY: 28, color: "#F5B87A", r: 4 },
  { x: -16, peakY: -34, endY: 22, color: "#E9967A", r: 3.5 },
  { x: 18, peakY: -30, endY: 24, color: "#F5C451", r: 3.8 },
  { x: 36, peakY: -20, endY: 30, color: "#7AD49B", r: 3.2 },
] as const;

const greetedVariants = new Set<string>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/** Interactive Duolingo-level Mochi jelly-blob hero with physics, global eye tracking, idles, and reactions. */
export function SculptHero({
  variant,
  calories = 0,
  calorieGoal = 1600,
  waterMl = 0,
  waterGoalMl = 2500,
  sodiumStatus = "ok",
  streak,
  reactions,
  className,
}: SculptHeroProps) {
  const reduce = useReducedMotion() ?? false;
  const isOnboarding = variant === "onboarding";

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mascotBtnRef = useRef<HTMLButtonElement | null>(null);
  const mountedRef = useRef(true);

  // Motion values (zero-re-render physics & global eye tracking)
  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);
  const vx = useVelocity(dragX);
  const vy = useVelocity(dragY);
  const stretch = useTransform([vx, vy], (vals: number[]) =>
    Math.min(0.2, Math.hypot(vals[0] ?? 0, vals[1] ?? 0) / 3000),
  );
  const squash = useMotionValue(0);
  const scaleX = useTransform([squash, stretch], (vals: number[]) => 1 + (vals[0] ?? 0) - (vals[1] ?? 0) * 0.6);
  const scaleY = useTransform([squash, stretch], (vals: number[]) => 1 - (vals[0] ?? 0) + (vals[1] ?? 0));

  const hopY = useMotionValue(0);
  const spin = useMotionValue(0);
  const tilt = useMotionValue(0);
  const shiverX = useMotionValue(0);

  const shadowScale = useTransform(hopY, [-70, 0], [0.5, 1], { clamp: true });
  const shadowOpacity = useTransform(hopY, [-70, 0], [0.35, 0.95], { clamp: true });

  const rawPupilX = useMotionValue(0);
  const rawPupilY = useMotionValue(0);
  const pupilX = useSpring(rawPupilX, { stiffness: 300, damping: 22 });
  const pupilY = useSpring(rawPupilY, { stiffness: 300, damping: 22 });

  // Behaviour state
  const [action, setAction] = useState<ActionKind>("none");
  const [actionExpr, setActionExpr] = useState<MochiExpression | null>(null);
  const [actionMouth, setActionMouth] = useState<MochiMouth | null>(null);
  const [actionArms, setActionArms] = useState<MochiArms | null>(null);
  const [actionBlush, setActionBlush] = useState(false);

  const [pressing, setPressing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dragHappy, setDragHappy] = useState(false);
  const [sleeping, setSleeping] = useState(false);
  const [blink, setBlink] = useState(false);
  const [talking, setTalking] = useState(false);
  const [talkOpen, setTalkOpen] = useState(false);
  const [bubbleText, setBubbleText] = useState<string | null>(null);

  // Fx overlays
  const [showDrop, setShowDrop] = useState(false);
  const [showDrinkSparkles, setShowDrinkSparkles] = useState(false);
  const [showCrumbs, setShowCrumbs] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [showWakeBang, setShowWakeBang] = useState(false);
  const [streakPopSeq, setStreakPopSeq] = useState(0);

  // Imperative refs
  const activeControlsRef = useRef<AnimationPlaybackControls[]>([]);
  const actionTokenRef = useRef(0);
  const actionRef = useRef<ActionKind>("none");
  actionRef.current = action;
  const sleepingRef = useRef(sleeping);
  sleepingRef.current = sleeping;
  const draggingRef = useRef(false);
  const draggedRef = useRef(false);
  const pokeTimesRef = useRef<number[]>([]);
  const pokeLineIdxRef = useRef(0);
  const lastPointerAtRef = useRef(Date.now());
  const reactionQueueRef = useRef<MascotReaction[]>([]);
  const processingQueueRef = useRef(false);
  const lastPlayedIdRef = useRef(0);
  const didInitReactionsRef = useRef(false);

  const timersRef = useRef<Set<number>>(new Set());
  const bubbleTimerRef = useRef<number | null>(null);
  const talkIntervalRef = useRef<number | null>(null);
  const talkStopTimerRef = useRef<number | null>(null);
  const sleepTimerRef = useRef<number | null>(null);
  const dragClearTimerRef = useRef<number | null>(null);

  const scheduleTimeout = useCallback((fn: () => void, ms: number): number => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      if (mountedRef.current) fn();
    }, ms);
    timersRef.current.add(id);
    return id;
  }, []);

  const stopActiveAnimations = useCallback(() => {
    for (const ctrl of activeControlsRef.current) {
      try {
        ctrl.stop();
      } catch {
        // Ignore already-stopped controls.
      }
    }
    activeControlsRef.current = [];
  }, []);

  const trackCtrl = useCallback((ctrl: AnimationPlaybackControls) => {
    activeControlsRef.current.push(ctrl);
    return ctrl;
  }, []);

  const jiggle = useCallback(
    (v = 3) => {
      if (reduce) {
        squash.set(0);
        return;
      }
      trackCtrl(
        animate(squash, 0, {
          type: "spring",
          stiffness: 320,
          damping: 7,
          velocity: v,
        }),
      );
    },
    [reduce, squash, trackCtrl],
  );

  // Derived nutrition metrics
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
  const activeAura = hasStreak && !streakAtRisk;

  const currentStreakRef = useRef(currentStreak);
  currentStreakRef.current = currentStreak;

  const contextualLines = useMemo(() => {
    if (streakAtRisk) {
      return [
        `Save our ${currentStreak}d streak! One sip counts!`,
        "Log a meal or 250 ml before midnight!",
      ];
    }
    if (saltyAlert) {
      return [
        "Whoa, salty! Drink 500 ml now!",
        "Water flush time — let's de-bloat!",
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
        "Hehe, that tickles! Ready to scan?",
      ];
    }
    if (isOnboarding) {
      return [
        "Hi! I'm Mochi, your de-bloat buddy!",
        "Squishy, bouncy & tuned to you!",
      ];
    }
    return [
      "Snap a meal, I'll sniff the sodium!",
      "Hehe, that tickles!",
      "Tap +250 ml to light day 1!",
    ];
  }, [currentStreak, hasStreak, hydratedGoalHit, isOnboarding, saltyAlert, streakAtRisk]);

  const showBubble = useCallback(
    (message: string, durationMs = 2600, withTalking = true) => {
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (talkIntervalRef.current) window.clearInterval(talkIntervalRef.current);
      if (talkStopTimerRef.current) window.clearTimeout(talkStopTimerRef.current);

      setBubbleText(message);
      bubbleTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setBubbleText(null);
      }, durationMs);

      if (withTalking && !reduce) {
        setTalking(true);
        setTalkOpen(true);
        talkIntervalRef.current = window.setInterval(() => {
          if (mountedRef.current) setTalkOpen((prev) => !prev);
        }, 130);
        talkStopTimerRef.current = window.setTimeout(() => {
          if (talkIntervalRef.current) window.clearInterval(talkIntervalRef.current);
          talkIntervalRef.current = null;
          if (mountedRef.current) {
            setTalking(false);
            setTalkOpen(false);
          }
        }, 1100);
      }
    },
    [reduce],
  );

  const resetSleepTimer = useCallback(() => {
    lastPointerAtRef.current = Date.now();
    if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
    if (reduce) return;
    sleepTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current && actionRef.current === "none" && !draggingRef.current) {
        setSleeping(true);
      }
    }, 15_000);
  }, [reduce]);

  const finishAction = useCallback((token: number) => {
    if (!mountedRef.current || actionTokenRef.current !== token) return;
    setAction("none");
    setActionExpr(null);
    setActionMouth(null);
    setActionArms(null);
    setActionBlush(false);
    setShowDrop(false);
    setShowDrinkSparkles(false);
    setShowCrumbs(false);
    setShowConfetti(false);
    setShowWakeBang(false);
    resetSleepTimer();
  }, [resetSleepTimer]);

  // --- Imperative Actions ---

  const runWake = useCallback(async () => {
    const token = ++actionTokenRef.current;
    stopActiveAnimations();
    setSleeping(false);
    setAction("wake");
    setActionExpr("surprised");
    setActionMouth("o");
    setActionArms(null);
    setShowWakeBang(true);
    feedbackSelect();

    if (reduce) {
      showBubble("I'm up! Ready to scan!", 2000, false);
      await sleep(500);
      finishAction(token);
      return;
    }

    await trackCtrl(
      animate(hopY, [0, -30, 0], { duration: 0.45, ease: [0.33, 1, 0.68, 1] }),
    );
    if (!mountedRef.current || actionTokenRef.current !== token) return;
    jiggle(3.5);
    showBubble("I'm up! Ready to scan!", 2200, true);
    await sleep(320);
    finishAction(token);
  }, [finishAction, hopY, jiggle, reduce, showBubble, stopActiveAnimations, trackCtrl]);

  const runDizzy = useCallback(async () => {
    const token = ++actionTokenRef.current;
    stopActiveAnimations();
    setSleeping(false);
    setAction("dizzy");
    setActionExpr("swirl");
    setActionMouth("wavy");
    setActionArms("rest");
    setActionBlush(true);
    showBubble("Woah… dizzy!", 2400, false);

    if (reduce) {
      await sleep(900);
      finishAction(token);
      return;
    }

    await trackCtrl(
      animate(tilt, [0, -12, 10, -8, 6, 0], { duration: 1.4, ease: "easeInOut" }),
    );
    finishAction(token);
  }, [finishAction, reduce, showBubble, stopActiveAnimations, tilt, trackCtrl]);

  const runPoke = useCallback(async () => {
    if (sleepingRef.current) {
      void runWake();
      return;
    }

    const now = Date.now();
    pokeTimesRef.current = [...pokeTimesRef.current.filter((t) => now - t <= 2500), now];
    if (pokeTimesRef.current.length >= 5) {
      pokeTimesRef.current = [];
      void runDizzy();
      return;
    }

    const token = ++actionTokenRef.current;
    stopActiveAnimations();
    setAction("poke");
    setActionExpr("squeeze");
    setActionMouth("smile");
    setActionArms(null);
    setActionBlush(false);
    feedbackSelect();

    const line = contextualLines[pokeLineIdxRef.current % contextualLines.length];
    pokeLineIdxRef.current += 1;

    if (reduce) {
      setActionExpr("happy");
      showBubble(line, 2600, false);
      await sleep(600);
      finishAction(token);
      return;
    }

    squash.set(0.14);
    const hopCtrl = trackCtrl(
      animate(hopY, [0, -46, 0], { duration: 0.55, ease: [0.33, 1, 0.68, 1] }),
    );
    const sqCtrl = trackCtrl(
      animate(squash, [0.14, -0.14, 0.18], {
        duration: 0.55,
        times: [0, 0.45, 1],
        ease: "easeInOut",
      }),
    );

    scheduleTimeout(() => {
      if (actionTokenRef.current === token) {
        setActionExpr("happy");
        setActionMouth("grin");
      }
    }, 110);

    await Promise.all([hopCtrl, sqCtrl]);
    if (!mountedRef.current || actionTokenRef.current !== token) return;
    jiggle(4);
    showBubble(line, 2600, true);
    await sleep(220);
    finishAction(token);
  }, [
    contextualLines,
    finishAction,
    hopY,
    jiggle,
    reduce,
    runDizzy,
    runWake,
    scheduleTimeout,
    showBubble,
    squash,
    stopActiveAnimations,
    trackCtrl,
  ]);

  const runDrink = useCallback(async () => {
    const token = ++actionTokenRef.current;
    stopActiveAnimations();
    setSleeping(false);
    setAction("drink");
    setActionExpr("normal");
    setActionMouth("o");
    setActionArms("rest");
    setActionBlush(false);
    setShowDrop(true);
    setShowDrinkSparkles(false);

    if (reduce) {
      setShowDrop(false);
      setActionExpr("happy");
      setActionBlush(true);
      showBubble("Ahh, refreshing!", 2400, false);
      await sleep(900);
      finishAction(token);
      return;
    }

    await sleep(450);
    if (!mountedRef.current || actionTokenRef.current !== token) return;
    setShowDrop(false);
    await trackCtrl(animate(squash, 0.12, { duration: 0.12, ease: "easeOut" }));
    if (!mountedRef.current || actionTokenRef.current !== token) return;
    jiggle(3.8);
    setActionExpr("happy");
    setActionMouth("grin");
    setActionBlush(true);
    setShowDrinkSparkles(true);
    showBubble("Ahh, refreshing!", 2400, true);
    await sleep(900);
    finishAction(token);
  }, [finishAction, jiggle, reduce, showBubble, squash, stopActiveAnimations, trackCtrl]);

  const runEat = useCallback(async () => {
    const token = ++actionTokenRef.current;
    stopActiveAnimations();
    setSleeping(false);
    setAction("eat");
    setActionExpr("happy");
    setActionMouth("chomp");
    setActionArms("rest");
    setActionBlush(false);
    setShowCrumbs(true);

    if (reduce) {
      setShowCrumbs(false);
      setActionMouth("grin");
      setActionArms("pat");
      showBubble("Yum! Meal logged.", 2400, false);
      await sleep(900);
      finishAction(token);
      return;
    }

    for (let i = 0; i < 3; i++) {
      await trackCtrl(animate(hopY, [0, -8, 0], { duration: 0.18, ease: "easeInOut" }));
      if (!mountedRef.current || actionTokenRef.current !== token) return;
    }
    jiggle(3);
    setShowCrumbs(false);
    setActionMouth("grin");
    setActionArms("pat");
    setActionBlush(true);
    showBubble("Yum! Meal logged.", 2400, true);
    await sleep(950);
    finishAction(token);
  }, [finishAction, hopY, jiggle, reduce, showBubble, stopActiveAnimations, trackCtrl]);

  const runCelebrate = useCallback(async () => {
    const token = ++actionTokenRef.current;
    stopActiveAnimations();
    setSleeping(false);
    setAction("celebrate");
    setActionExpr("squeeze");
    setActionMouth("smile");
    setActionArms("rest");
    setActionBlush(true);
    feedbackSuccess();

    const dayNum = Math.max(1, currentStreakRef.current);
    const cheerLine = `Day ${dayNum}! Streak on fire!`;

    if (reduce) {
      setActionExpr("star");
      setActionMouth("grin");
      setActionArms("cheer");
      setStreakPopSeq((n) => n + 1);
      showBubble(cheerLine, 2800, false);
      await sleep(1100);
      finishAction(token);
      return;
    }

    // Anticipation squat
    await trackCtrl(animate(squash, 0.2, { duration: 0.15, ease: "easeOut" }));
    if (!mountedRef.current || actionTokenRef.current !== token) return;

    // Huge spin jump + confetti + streak pop
    setActionExpr("star");
    setActionMouth("grin");
    setActionArms("cheer");
    setShowConfetti(true);
    setStreakPopSeq((n) => n + 1);
    showBubble(cheerLine, 2900, true);

    spin.set(0);
    const jumpCtrl = trackCtrl(
      animate(hopY, [0, -70, 0], { duration: 0.8, ease: [0.33, 1, 0.68, 1] }),
    );
    const spinCtrl = trackCtrl(
      animate(spin, 360, { duration: 0.72, ease: [0.22, 1, 0.36, 1] }),
    );
    const sqCtrl = trackCtrl(
      animate(squash, [-0.15, 0.22], { duration: 0.8, ease: "easeIn" }),
    );
    await Promise.all([jumpCtrl, spinCtrl, sqCtrl]);
    if (!mountedRef.current || actionTokenRef.current !== token) return;

    spin.set(0);
    jiggle(5);
    await sleep(950);
    finishAction(token);
  }, [finishAction, hopY, jiggle, reduce, showBubble, spin, squash, stopActiveAnimations, trackCtrl]);

  const runWaveGreeting = useCallback(async () => {
    const token = ++actionTokenRef.current;
    stopActiveAnimations();
    setAction("wave");
    setActionExpr("happy");
    setActionMouth("grin");
    setActionArms("wave");
    const msg = isOnboarding
      ? "Hi! I'm Mochi, your de-bloat buddy!"
      : "Hi! I'm Mochi. Poke or fling me!";
    showBubble(msg, 2800, true);

    if (!reduce) {
      await trackCtrl(animate(hopY, [0, -14, 0], { duration: 0.42, ease: "easeOut" }));
      if (!mountedRef.current || actionTokenRef.current !== token) return;
      jiggle(3);
    }
    await sleep(1100);
    finishAction(token);
  }, [finishAction, hopY, isOnboarding, jiggle, reduce, showBubble, stopActiveAnimations, trackCtrl]);

  // Process queued reactions sequentially
  const drainReactionQueue = useCallback(async () => {
    if (processingQueueRef.current) return;
    processingQueueRef.current = true;
    try {
      while (mountedRef.current && reactionQueueRef.current.length > 0) {
        const next = reactionQueueRef.current.shift()!;
        if (next.type === "drink") await runDrink();
        else if (next.type === "eat") await runEat();
        else if (next.type === "celebrate") await runCelebrate();
      }
    } finally {
      processingQueueRef.current = false;
    }
  }, [runCelebrate, runDrink, runEat]);

  // Enqueue incoming reactions (preserving recent ones across Scan ready remounts)
  useEffect(() => {
    if (!reactions || reactions.length === 0) return;
    const now = Date.now();
    const isInitial = !didInitReactionsRef.current;
    didInitReactionsRef.current = true;

    const fresh = reactions.filter((r) => {
      if (r.id <= lastPlayedIdRef.current) return false;
      if (isInitial) return now - r.at < 2500;
      return true;
    });

    if (fresh.length === 0) {
      lastPlayedIdRef.current = Math.max(
        lastPlayedIdRef.current,
        ...reactions.map((r) => r.id),
      );
      return;
    }

    lastPlayedIdRef.current = Math.max(...fresh.map((r) => r.id));
    reactionQueueRef.current.push(...fresh);
    void drainReactionQueue();
  }, [drainReactionQueue, reactions]);

  // First-mount greeting wave (once per variant)
  useEffect(() => {
    if (!greetedVariants.has(variant)) {
      greetedVariants.add(variant);
      if (reactionQueueRef.current.length === 0) {
        scheduleTimeout(() => {
          if (actionRef.current === "none" && reactionQueueRef.current.length === 0) {
            void runWaveGreeting();
          }
        }, 180);
      }
    }
    resetSleepTimer();
  }, [resetSleepTimer, runWaveGreeting, scheduleTimeout, variant]);

  // Global eye tracking + sleep timer reset
  useEffect(() => {
    if (reduce) return;

    const onPointerMove = (e: PointerEvent) => {
      lastPointerAtRef.current = Date.now();
      if (sleepingRef.current) {
        // Gentle wake reset on movement? Keep sleep until tap, just reset timer if awake
      } else {
        resetSleepTimer();
      }
      const el = mascotBtnRef.current;
      if (!el || actionRef.current === "lookAround") return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / 160));
      const ny = Math.max(-1, Math.min(1, (e.clientY - cy) / 160));
      rawPupilX.set(nx * 4.5);
      rawPupilY.set(ny * 4);
    };

    const onPointerDown = () => {
      resetSleepTimer();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [rawPupilX, rawPupilY, reduce, resetSleepTimer]);

  // Idle eye saccades when pointer is quiet > 2s
  useEffect(() => {
    if (reduce) return;
    let timerId: number | null = null;
    const tick = () => {
      const delay = 1200 + Math.random() * 1600;
      timerId = window.setTimeout(() => {
        if (!mountedRef.current) return;
        if (
          !sleepingRef.current &&
          actionRef.current === "none" &&
          !draggingRef.current &&
          Date.now() - lastPointerAtRef.current > 2000
        ) {
          rawPupilX.set((Math.random() * 2 - 1) * 3.8);
          rawPupilY.set((Math.random() * 2 - 1) * 2.8);
        }
        tick();
      }, delay);
    };
    tick();
    return () => {
      if (timerId) window.clearTimeout(timerId);
    };
  }, [rawPupilX, rawPupilY, reduce]);

  // Random blink loop (2.2–5s, 90ms)
  useEffect(() => {
    if (reduce) return;
    let timerId: number | null = null;
    let closeId: number | null = null;
    const scheduleBlink = () => {
      const wait = 2200 + Math.random() * 2800;
      timerId = window.setTimeout(() => {
        if (!mountedRef.current) return;
        if (!sleepingRef.current && actionRef.current === "none") {
          setBlink(true);
          closeId = window.setTimeout(() => {
            if (mountedRef.current) setBlink(false);
          }, 90);
        }
        scheduleBlink();
      }, wait);
    };
    scheduleBlink();
    return () => {
      if (timerId) window.clearTimeout(timerId);
      if (closeId) window.clearTimeout(closeId);
    };
  }, [reduce]);

  // Streak-at-risk shiver loop every 4s
  useEffect(() => {
    if (reduce || !streakAtRisk) {
      shiverX.set(0);
      return;
    }
    const id = window.setInterval(() => {
      if (actionRef.current === "none" && !sleepingRef.current && !draggingRef.current) {
        void animate(shiverX, [0, -1.5, 1.5, -1.5, 1.5, 0], { duration: 0.3 });
      }
    }, 4000);
    return () => window.clearInterval(id);
  }, [reduce, shiverX, streakAtRisk]);

  // Idle behaviour scheduler (4.5–8s random playful actions)
  useEffect(() => {
    if (reduce || action !== "none" || sleeping || dragging) return;
    const delay = 4500 + Math.random() * 3500;
    const id = window.setTimeout(() => {
      if (!mountedRef.current || actionRef.current !== "none" || sleepingRef.current || draggingRef.current) {
        return;
      }
      const pick = Math.floor(Math.random() * 5);
      const token = ++actionTokenRef.current;

      if (pick === 0) {
        // lookAround
        setAction("lookAround");
        void (async () => {
          rawPupilX.set(-4);
          rawPupilY.set(-0.5);
          await sleep(600);
          if (!mountedRef.current || actionTokenRef.current !== token) return;
          rawPupilX.set(4);
          await sleep(600);
          if (!mountedRef.current || actionTokenRef.current !== token) return;
          rawPupilX.set(0);
          rawPupilY.set(0);
          finishAction(token);
        })();
      } else if (pick === 1) {
        // hop
        setAction("hop");
        setActionExpr("happy");
        void (async () => {
          await trackCtrl(animate(hopY, [0, -14, 0], { duration: 0.42, ease: "easeOut" }));
          if (!mountedRef.current || actionTokenRef.current !== token) return;
          jiggle(3.2);
          await sleep(240);
          finishAction(token);
        })();
      } else if (pick === 2) {
        // wiggle
        setAction("wiggle");
        setActionExpr("happy");
        void (async () => {
          await trackCtrl(animate(tilt, [0, -8, 8, -6, 0], { duration: 0.7, ease: "easeInOut" }));
          finishAction(token);
        })();
      } else if (pick === 3) {
        // wave
        setAction("wave");
        setActionExpr("happy");
        setActionArms("wave");
        void (async () => {
          await sleep(1200);
          finishAction(token);
        })();
      } else {
        // double blink
        void (async () => {
          setBlink(true);
          await sleep(90);
          if (!mountedRef.current) return;
          setBlink(false);
          await sleep(120);
          if (!mountedRef.current) return;
          setBlink(true);
          await sleep(90);
          if (!mountedRef.current) return;
          setBlink(false);
        })();
      }
    }, delay);

    return () => window.clearTimeout(id);
  }, [action, dragging, finishAction, hopY, jiggle, rawPupilX, rawPupilY, reduce, sleeping, tilt, trackCtrl]);

  // Cleanup on unmount
  useEffect(() => {
    mountedRef.current = true;
    const timers = timersRef.current;
    return () => {
      mountedRef.current = false;
      stopActiveAnimations();
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (talkIntervalRef.current) window.clearInterval(talkIntervalRef.current);
      if (talkStopTimerRef.current) window.clearTimeout(talkStopTimerRef.current);
      if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
      if (dragClearTimerRef.current) window.clearTimeout(dragClearTimerRef.current);
    };
  }, [stopActiveAnimations]);

  // Compute persistent mood -> override by dragging/pressing/action
  let resolvedExpr: MochiExpression = "normal";
  let resolvedMouth: MochiMouth = "smile";
  let resolvedArms: MochiArms = "rest";
  let resolvedBlush = false;
  let resolvedSweat = false;
  let resolvedBrows = false;

  if (sleeping) {
    resolvedExpr = "sleepy";
    resolvedMouth = "flat";
  } else if (streakAtRisk) {
    resolvedExpr = "worried";
    resolvedMouth = "wavy";
    resolvedBrows = true;
  } else if (saltyAlert) {
    resolvedExpr = "normal";
    resolvedMouth = "wavy";
    resolvedSweat = true;
    resolvedBlush = true;
  } else if (hydratedGoalHit) {
    resolvedExpr = "normal";
    resolvedMouth = "grin";
    resolvedBlush = true;
  }

  if (action !== "none") {
    if (actionExpr) resolvedExpr = actionExpr;
    if (actionMouth) resolvedMouth = actionMouth;
    if (actionArms) resolvedArms = actionArms;
    if (actionBlush) resolvedBlush = true;
  }

  if (dragHappy) {
    resolvedExpr = "happy";
    resolvedMouth = "grin";
  }
  if (dragging) {
    resolvedExpr = "surprised";
    resolvedMouth = "o";
  } else if (pressing) {
    resolvedExpr = "squeeze";
  }

  // Talking lip-sync overrides mouth unless eating/dragging
  if (talking && !dragging && action !== "eat") {
    resolvedMouth = talkOpen ? "o" : "smile";
  }

  const allowBlink = blink && (resolvedExpr === "normal" || resolvedExpr === "worried");

  return (
    <div
      ref={containerRef}
      className={[
        "relative mx-auto flex h-[216px] w-[216px] items-center justify-center overflow-visible",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Soft Pastel Radial Glow (warm pulsing halo when streak active) */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-1 rounded-full"
        style={{
          background: activeAura
            ? "radial-gradient(circle, rgba(245,158,61,0.28) 0%, rgba(238,122,90,0.12) 48%, rgba(250,244,238,0) 74%)"
            : "radial-gradient(circle, rgba(255,214,196,0.45) 0%, rgba(226,244,255,0.28) 52%, rgba(250,244,238,0) 76%)",
        }}
        animate={
          reduce || !activeAura
            ? undefined
            : { opacity: [0.7, 1, 0.7], scale: [0.96, 1.05, 0.96] }
        }
        transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Dual Pastel Progress Rings */}
      <svg
        width="212"
        height="212"
        viewBox="0 0 212 212"
        className="pointer-events-none absolute inset-0 m-auto -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="106"
          cy="106"
          r={OUTER_RADIUS}
          fill="rgba(255,253,251,0.52)"
          stroke="rgba(238,122,90,0.16)"
          strokeWidth="6.5"
        />
        <motion.circle
          cx="106"
          cy="106"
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
          cx="106"
          cy="106"
          r={INNER_RADIUS}
          fill="none"
          stroke="rgba(59,163,232,0.16)"
          strokeWidth="4.5"
        />
        <motion.circle
          cx="106"
          cy="106"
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

      {/* Floating Speech Bubble */}
      <AnimatePresence>
        {bubbleText && (
          <motion.div
            key={bubbleText}
            role="status"
            data-testid="mascot-bubble"
            initial={{ opacity: 0, y: 6, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.92 }}
            transition={
              reduce ? { duration: 0.1 } : { type: "spring", duration: 0.3, bounce: 0.25 }
            }
            className="pointer-events-none absolute -top-10 z-30 max-w-[244px] whitespace-nowrap rounded-2xl border border-[#2B2320]/10 bg-[#FFFDFB] px-3 py-1.5 text-[11.5px] font-semibold text-[#2B2320] shadow-[0_10px_24px_-8px_rgba(43,35,32,0.22)]"
          >
            {bubbleText}
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-[#2B2320]/10 bg-[#FFFDFB]"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Wake "!" Pop */}
      <AnimatePresence>
        {showWakeBang && (
          <motion.span
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.4, y: 6 }}
            animate={{ opacity: 1, scale: [0.4, 1.25, 1], y: -12 }}
            exit={{ opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.35 }}
            className="pointer-events-none absolute top-3 z-30 text-lg font-extrabold text-[#EE7A5A]"
          >
            !
          </motion.span>
        )}
      </AnimatePresence>

      {/* Sleeping "z z Z" Floating Text */}
      {sleeping && !reduce && (
        <div aria-hidden="true" className="pointer-events-none absolute right-9 top-9 z-20">
          {(["z", "z", "Z"] as const).map((letter, idx) => (
            <motion.span
              key={idx}
              className="absolute font-bold text-[#7D716B]"
              style={{ fontSize: 11 + idx * 3, left: idx * 7 }}
              initial={{ opacity: 0, y: 0 }}
              animate={{ opacity: [0, 0.95, 0], y: [0, -30] }}
              transition={{
                duration: 2.4,
                delay: idx * 0.65,
                repeat: Infinity,
                ease: "easeOut",
              }}
            >
              {letter}
            </motion.span>
          ))}
        </div>
      )}

      {/* Falling Water Droplet (drink reaction) */}
      <AnimatePresence>
        {showDrop && !reduce && (
          <motion.svg
            aria-hidden="true"
            width="24"
            height="28"
            viewBox="0 0 24 28"
            className="pointer-events-none absolute top-14 z-30"
            initial={{ y: -70, opacity: 0, scale: 0.85 }}
            animate={{ y: 38, opacity: [0, 1, 1, 0], scale: [0.9, 1.05, 0.7] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: "easeIn" }}
          >
            <path
              d="M12 2 C12 2 3 13 3 18.5 C3 23.2 7 26.5 12 26.5 C17 26.5 21 23.2 21 18.5 C21 13 12 2 12 2 Z"
              fill="#4CB4F5"
              stroke="#2B2320"
              strokeWidth="2"
            />
            <ellipse cx="9" cy="16" rx="2" ry="3.5" fill="#FFFFFF" opacity="0.7" />
          </motion.svg>
        )}
      </AnimatePresence>

      {/* Drink Sparkles */}
      <AnimatePresence>
        {showDrinkSparkles && !reduce && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
            {[
              { left: 32, top: 44 },
              { left: 162, top: 52 },
            ].map((pos, i) => (
              <motion.svg
                key={i}
                width="18"
                height="18"
                viewBox="0 0 20 20"
                className="absolute"
                style={{ left: pos.left, top: pos.top }}
                initial={{ opacity: 0, scale: 0.3, y: 6 }}
                animate={{ opacity: [0, 1, 0], scale: [0.4, 1.2, 0.8], y: -12 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.75, delay: i * 0.12 }}
              >
                <path
                  d="M10 1 L12 8 L19 10 L12 12 L10 19 L8 12 L1 10 L8 8 Z"
                  fill="#67C6FF"
                  stroke="#2B2320"
                  strokeWidth="1.2"
                />
              </motion.svg>
            ))}
          </div>
        )}
      </AnimatePresence>

      {/* Flying Crumb Particles (eat reaction) */}
      <AnimatePresence>
        {showCrumbs && !reduce && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            {CRUMB_OFFSETS.map((c, idx) => (
              <motion.span
                key={idx}
                initial={{ x: 0, y: 20, opacity: 1, scale: 0.8 }}
                animate={{ x: c.x, y: [20, c.peakY, c.endY], opacity: [1, 1, 0], scale: [0.9, 1.1, 0.6] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6, delay: idx * 0.06, ease: "easeOut" }}
                style={{ width: c.r * 2, height: c.r * 2, backgroundColor: c.color }}
                className="absolute rounded-full border border-[#2B2320]/40"
              />
            ))}
          </div>
        )}
      </AnimatePresence>

      {/* Celebrate 14-Piece Confetti Burst */}
      <AnimatePresence>
        {showConfetti && !reduce && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            {CONFETTI_PIECES.map((piece, idx) => {
              const rad = (piece.angle * Math.PI) / 180;
              const tx = Math.cos(rad) * piece.dist;
              const ty = Math.sin(rad) * piece.dist;
              return (
                <motion.span
                  key={idx}
                  initial={{ x: 0, y: 0, opacity: 1, scale: 0.5, rotate: 0 }}
                  animate={{
                    x: tx,
                    y: [0, ty - 40, ty + 70],
                    opacity: [1, 1, 0],
                    scale: [0.7, 1.15, 0.85],
                    rotate: piece.rot,
                  }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.1, delay: idx * 0.015, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute"
                >
                  {piece.shape === "star" ? (
                    <svg width="11" height="11" viewBox="0 0 14 14" fill={piece.color}>
                      <path d="M7 0 L8.8 4.8 L14 5.2 L9.8 8.3 L11.2 13.4 L7 10.4 L2.8 13.4 L4.2 8.3 L0 5.2 L5.2 4.8 Z" />
                    </svg>
                  ) : piece.shape === "rect" ? (
                    <span
                      style={{ backgroundColor: piece.color }}
                      className="block h-2 w-3 rounded-[3px]"
                    />
                  ) : (
                    <span
                      style={{ backgroundColor: piece.color }}
                      className="block h-2.5 w-2.5 rounded-full"
                    />
                  )}
                </motion.span>
              );
            })}
          </div>
        )}
      </AnimatePresence>

      {/* Dynamic Ground Shadow tied to hopY */}
      <motion.div
        aria-hidden="true"
        style={{
          scaleX: shadowScale,
          scaleY: shadowScale,
          opacity: shadowOpacity,
        }}
        className="pointer-events-none absolute bottom-[28px] z-0 h-3.5 w-[96px] rounded-full bg-[#2B2320]/14"
      />

      {/* Interactive Draggable / Squishable Mochi Button */}
      <motion.button
        ref={mascotBtnRef}
        type="button"
        data-testid="sculpt-hero"
        aria-label="Mochi, your de-bloat buddy. Tap, drag or fling me"
        drag={!reduce}
        dragSnapToOrigin
        dragElastic={0.55}
        dragConstraints={containerRef}
        dragTransition={{ bounceStiffness: 420, bounceDamping: 13 }}
        style={{ x: dragX, y: dragY }}
        onPointerDown={() => {
          resetSleepTimer();
          setPressing(true);
          if (!reduce) {
            trackCtrl(
              animate(squash, 0.16, { type: "spring", stiffness: 700, damping: 30 }),
            );
          }
        }}
        onPointerUp={() => {
          setPressing(false);
          if (!draggingRef.current && !reduce) {
            jiggle(2.5);
          }
        }}
        onPointerCancel={() => {
          setPressing(false);
          if (!draggingRef.current && !reduce) {
            jiggle(2);
          }
        }}
        onDragStart={() => {
          draggedRef.current = true;
          draggingRef.current = true;
          setDragging(true);
          setPressing(false);
          setSleeping(false);
          feedbackSelect();
        }}
        onDragEnd={() => {
          draggingRef.current = false;
          setDragging(false);
          showBubble("Wheee!", 2000, true);
          scheduleTimeout(() => {
            jiggle(4);
            setDragHappy(true);
            scheduleTimeout(() => setDragHappy(false), 800);
          }, 260);
          if (dragClearTimerRef.current) window.clearTimeout(dragClearTimerRef.current);
          dragClearTimerRef.current = window.setTimeout(() => {
            draggedRef.current = false;
          }, 120);
        }}
        onClick={() => {
          if (draggedRef.current) {
            draggedRef.current = false;
            return;
          }
          void runPoke();
        }}
        className="relative z-10 mt-2 flex h-[176px] w-[176px] cursor-grab items-center justify-center rounded-full bg-transparent outline-none select-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-[#EE7A5A]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#FAF4EE]"
      >
        {/* Hop, Spin, Tilt & Shiver Physics Layer */}
        <motion.div
          style={{
            y: hopY,
            x: shiverX,
            rotate: spin,
          }}
          className="flex items-center justify-center"
        >
          {/* Jelly Squash / Stretch + Tilt Layer */}
          <motion.div
            style={{
              scaleX,
              scaleY,
              rotate: tilt,
              transformOrigin: "50% 92%",
            }}
          >
            {/* Continuous Composed Breathing Loop */}
            <motion.div
              animate={
                reduce
                  ? undefined
                  : { scaleY: [1, 1.035, 1], scaleX: [1, 0.985, 1] }
              }
              transition={{
                duration: sleeping ? 3.6 : 2.4,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              style={{ transformOrigin: "50% 92%" }}
            >
              <Mochi
                size={170}
                expression={resolvedExpr}
                mouth={resolvedMouth}
                arms={resolvedArms}
                blink={allowBlink}
                blush={resolvedBlush}
                sweat={resolvedSweat}
                brows={resolvedBrows}
                pupilX={pupilX}
                pupilY={pupilY}
              />
            </motion.div>
          </motion.div>
        </motion.div>
      </motion.button>

      {/* Top-Right Streak Flame Pill */}
      {hasStreak && (
        <motion.span
          key={`streak-${streakPopSeq}`}
          data-testid="streak-pill"
          initial={streakPopSeq > 0 && !reduce ? { scale: 1.4 } : false}
          animate={
            streakAtRisk && !reduce
              ? { scale: [1, 1.06, 1] }
              : { scale: 1 }
          }
          transition={
            streakAtRisk
              ? { duration: 1.4, repeat: Infinity, ease: "easeInOut" }
              : { type: "spring", stiffness: 360, damping: 16 }
          }
          className={`pointer-events-none absolute right-2 top-2 z-20 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold tabular-nums shadow-xs ${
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
            style={{ transformBox: "fill-box", originX: 0.5, originY: 0.9 }}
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
    </div>
  );
}
