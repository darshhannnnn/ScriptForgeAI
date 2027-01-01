"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  GitCompare,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";

const SCENE_1_HEADER = "SCENE 1 — 8:00 PM";
const SCENE_1_TEXT =
  "Nora sets her car keys on the kitchen counter and leaves on foot in the rain.";

const SCENE_3_HEADER = "SCENE 3 — 8:20 PM";
const SCENE_3_PREFIX = "Nora ";
const SCENE_3_CONFLICT = "pulls off the highway, kills the headlights";
const SCENE_3_FIXED = "steps out of the rain into a waiting cab";
const SCENE_3_SUFFIX = ", and checks the mirror.";

const SCENE_3_FULL_ORIGINAL =
  SCENE_3_PREFIX + SCENE_3_CONFLICT + SCENE_3_SUFFIX;

const TOTAL_TYPE_CHARS = SCENE_1_TEXT.length + SCENE_3_FULL_ORIGINAL.length;

// Stages: "typing" -> "flagged" -> "reason" -> "fixing" -> "resolved"
export default function ContinuityDemo() {
  const prefersReducedMotion = useReducedMotion();
  const [stage, setStage] = useState("typing");
  const [typedCount, setTypedCount] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [userTookControl, setUserTookControl] = useState(false);
  const timerRef = useRef(null);

  const clearScheduled = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Under reduced motion, derive readable contradiction state without synchronous setState in effects
  const effectiveStage =
    prefersReducedMotion && !userTookControl && stage === "typing"
      ? "reason"
      : stage;
  const effectiveTypedCount = prefersReducedMotion ? TOTAL_TYPE_CHARS : typedCount;
  const effectivePaused = prefersReducedMotion ? true : isPaused;

  // Typing loop
  useEffect(() => {
    if (prefersReducedMotion || effectivePaused || userTookControl || effectiveStage !== "typing") {
      return;
    }

    if (effectiveTypedCount < TOTAL_TYPE_CHARS) {
      timerRef.current = setTimeout(() => {
        setTypedCount((prev) => Math.min(TOTAL_TYPE_CHARS, prev + 2));
      }, 28);
    } else {
      timerRef.current = setTimeout(() => {
        setStage("flagged");
      }, 380);
    }

    return clearScheduled;
  }, [effectiveStage, effectiveTypedCount, effectivePaused, userTookControl, prefersReducedMotion, clearScheduled]);

  // Stage progression after typing
  useEffect(() => {
    if (prefersReducedMotion || effectivePaused || userTookControl || effectiveStage === "typing") {
      return;
    }

    const delays = {
      flagged: 1100,
      reason: 2600,
      fixing: 650,
      resolved: 2600,
    };

    const nextStage = {
      flagged: "reason",
      reason: "fixing",
      fixing: "resolved",
      resolved: "typing",
    };

    timerRef.current = setTimeout(() => {
      if (effectiveStage === "resolved") {
        setTypedCount(0);
      }
      setStage(nextStage[effectiveStage]);
    }, delays[effectiveStage]);

    return clearScheduled;
  }, [effectiveStage, effectivePaused, userTookControl, prefersReducedMotion, clearScheduled]);

  const handleAcceptFix = () => {
    clearScheduled();
    setUserTookControl(true);
    setTypedCount(TOTAL_TYPE_CHARS);
    setStage("resolved");
  };

  const handleReplay = () => {
    clearScheduled();
    setUserTookControl(false);
    if (prefersReducedMotion) {
      setTypedCount(TOTAL_TYPE_CHARS);
      setStage("reason");
      setIsPaused(true);
    } else {
      setTypedCount(0);
      setStage("typing");
      setIsPaused(false);
    }
  };

  const handleTogglePause = () => {
    clearScheduled();
    setIsPaused((prev) => !prev);
  };

  // Slice visible typed text per scene
  const s1Visible = SCENE_1_TEXT.slice(0, Math.min(effectiveTypedCount, SCENE_1_TEXT.length));
  const s3Progress = Math.max(0, effectiveTypedCount - SCENE_1_TEXT.length);
  const s3Visible = SCENE_3_FULL_ORIGINAL.slice(0, s3Progress);

  const isFlagged =
    effectiveStage === "flagged" ||
    effectiveStage === "reason" ||
    effectiveStage === "fixing";
  const showReason =
    effectiveStage === "reason" ||
    effectiveStage === "fixing" ||
    effectiveStage === "resolved";
  const isResolved = effectiveStage === "resolved";
  const issueCount = isFlagged ? 1 : 0;

  return (
    <div
      className="w-full rounded-2xl border border-border bg-card/95 shadow-xl shadow-slate-950/5 dark:shadow-slate-950/40 overflow-hidden"
      onMouseEnter={() => {
        if (!prefersReducedMotion && !userTookControl) setIsPaused(true);
      }}
      onMouseLeave={() => {
        if (!prefersReducedMotion && !userTookControl) setIsPaused(false);
      }}
      aria-label="Interactive sample draft demonstrating continuity checking"
    >
      {/* Editor Chrome */}
      <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/60 px-4 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate font-mono text-xs font-medium text-foreground">
            Sample draft
          </span>
          <span className="hidden sm:inline text-muted-foreground/50">·</span>
          <span className="hidden sm:inline font-mono text-xs text-muted-foreground">
            Continuity check
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Animated issue counter */}
          <div
            className={`inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 font-mono text-xs font-medium transition-colors duration-300 ${
              isFlagged
                ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                : isResolved
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-border bg-background text-muted-foreground"
            }`}
            aria-live="polite"
          >
            {isFlagged ? (
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            ) : isResolved ? (
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            ) : null}
            <span className="relative inline-block overflow-hidden tabular-nums">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={effectiveStage === "typing" ? "checking" : issueCount}
                  initial={prefersReducedMotion ? false : { y: -10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={prefersReducedMotion ? false : { y: 10, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="inline-block"
                >
                  {effectiveStage === "typing"
                    ? "Reading..."
                    : `${issueCount} ${issueCount === 1 ? "issue" : "issues"}`}
                </motion.span>
              </AnimatePresence>
            </span>
          </div>

          {!prefersReducedMotion && (
            <button
              type="button"
              onClick={handleTogglePause}
              aria-label={isPaused ? "Resume demo animation" : "Pause demo animation"}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              {isPaused ? (
                <Play className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Pause className="h-3 w-3" aria-hidden="true" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={handleReplay}
            aria-label="Replay continuity check demo"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Script Body — fixed minimum height prevents layout shift */}
      <div className="p-5 sm:p-6 min-h-[196px] space-y-5 font-screenplay text-[14.5px] sm:text-[15.5px] leading-relaxed text-foreground">
        {/* Scene 1 */}
        <div>
          <p className="mb-1 font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {SCENE_1_HEADER}
          </p>
          <p className="min-h-[3.1em]">
            {effectiveStage === "typing" ? (
              <>
                {s1Visible}
                {effectiveTypedCount < SCENE_1_TEXT.length && (
                  <span
                    className="ml-0.5 inline-block h-[1.1em] w-[2px] align-middle bg-emerald-500 animate-pulse"
                    aria-hidden="true"
                  />
                )}
              </>
            ) : (
              <>
                {"Nora "}
                <span
                  className={`rounded px-0.5 transition-colors duration-300 ${
                    showReason && !isResolved
                      ? "bg-slate-200/80 dark:bg-slate-700/60"
                      : ""
                  }`}
                >
                  sets her car keys on the kitchen counter and leaves on foot
                </span>
                {" in the rain."}
              </>
            )}
          </p>
        </div>

        {/* Scene 3 */}
        <div
          className={`transition-opacity duration-300 ${
            s3Progress > 0 || effectiveStage !== "typing" ? "opacity-100" : "opacity-35"
          }`}
        >
          <p className="mb-1 font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {SCENE_3_HEADER}
          </p>
          <p className="min-h-[3.1em]">
            {effectiveStage === "typing" ? (
              <>
                {s3Visible}
                {s3Progress > 0 && effectiveTypedCount < TOTAL_TYPE_CHARS && (
                  <span
                    className="ml-0.5 inline-block h-[1.1em] w-[2px] align-middle bg-emerald-500 animate-pulse"
                    aria-hidden="true"
                  />
                )}
              </>
            ) : isResolved ? (
              <>
                {SCENE_3_PREFIX}
                <motion.span
                  key="fixed-phrase"
                  initial={prefersReducedMotion ? false : { backgroundColor: "rgba(16, 185, 129, 0.25)" }}
                  animate={{ backgroundColor: "rgba(16, 185, 129, 0.12)" }}
                  transition={{ duration: 0.9 }}
                  className="rounded px-1 text-emerald-800 dark:text-emerald-200"
                >
                  {SCENE_3_FIXED}
                </motion.span>
                {SCENE_3_SUFFIX}
              </>
            ) : (
              <>
                {SCENE_3_PREFIX}
                <span className="rounded bg-amber-500/20 px-1 underline decoration-amber-500 decoration-wavy underline-offset-4 text-foreground">
                  {SCENE_3_CONFLICT}
                </span>
                {SCENE_3_SUFFIX}
              </>
            )}
          </p>
        </div>
      </div>

      {/* Reason & Suggested Fix Drawer — reserved slot prevents page jump */}
      <div className="border-t border-border bg-muted/40 p-4 sm:px-6 min-h-[168px] flex flex-col justify-center">
        <AnimatePresence mode="wait">
          {!showReason ? (
            <motion.div
              key="waiting"
              initial={false}
              animate={{ opacity: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="flex items-center gap-2.5 text-sm text-muted-foreground"
            >
              <GitCompare className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <span>
                {effectiveStage === "flagged"
                  ? "Contradiction detected between Scene 1 and Scene 3..."
                  : "Checking characters, props, and timeline across scenes..."}
              </span>
            </motion.div>
          ) : isResolved ? (
            <motion.div
              key="resolved"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div className="space-y-1">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Fix accepted · synced to story graph
                </p>
                <p className="text-xs text-muted-foreground">
                  Scene 3 now matches Nora leaving her car keys behind in Scene 1.
                </p>
              </div>
              <button
                type="button"
                onClick={handleReplay}
                className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Replay
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="suggestion"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: 0.25 }}
              className="space-y-3"
            >
              <div className="space-y-1">
                <p className="font-mono text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  Continuity · Scene 1 → Scene 3
                </p>
                <p className="text-sm text-foreground">
                  Nora left her keys at home and walked out in Scene 1, yet she is driving in Scene 3.
                </p>
              </div>

              <div className="rounded-lg border border-border bg-card p-2.5 font-mono text-xs leading-relaxed space-y-1">
                <p className="text-red-700 dark:text-red-300 line-through decoration-red-500/70">
                  - {SCENE_3_CONFLICT}
                </p>
                <p className="text-emerald-700 dark:text-emerald-300">
                  + {SCENE_3_FIXED}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleAcceptFix}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-medium text-primary-foreground transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer hover:bg-emerald-700 dark:hover:bg-emerald-400 ${
                    effectiveStage === "fixing" && !prefersReducedMotion ? "scale-95" : "scale-100"
                  }`}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Accept fix
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
