"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Pause, Play, Timer } from "lucide-react";
import { useStudyTimer } from "@/components/study-timer-provider";
import { formatClock } from "@/lib/timer/state";

const HIDDEN_ROUTES = new Set(["/", "/study", "/login", "/signup", "/onboarding"]);

export default function FloatingTimerWidget() {
  const pathname = usePathname();
  const {
    hydrated,
    duration,
    seconds,
    running,
    mode,
    pendingConfidenceSessionId,
    startTimer,
    pauseTimer,
  } = useStudyTimer();

  if (!hydrated || HIDDEN_ROUTES.has(pathname)) {
    return null;
  }

  const isPartialFocus = mode === "focus" && seconds < duration * 60;
  const shouldShow =
    running ||
    mode === "break" ||
    pendingConfidenceSessionId !== null ||
    isPartialFocus;

  if (!shouldShow) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      className="fixed right-4 bottom-4 z-50 flex items-center gap-3 rounded-2xl border border-accent-mint/40 bg-bg-card/95 px-4 py-3 text-text-primary shadow-2xl backdrop-blur-md"
    >
      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-bg-olive text-accent-mint">
        <Timer size={16} />
      </div>

      <div className="min-w-[84px]">
        <p className="text-[9px] font-bold uppercase tracking-widest text-accent-mint">
          {pendingConfidenceSessionId
            ? "Session done"
            : mode === "break"
              ? "5m break"
              : running
                ? "Focusing"
                : "Paused"}
        </p>
        <p className="text-base font-black tabular-nums leading-tight">
          {pendingConfidenceSessionId ? "Rate now" : formatClock(seconds)}
        </p>
      </div>

      {!pendingConfidenceSessionId && (
        <button
          type="button"
          onClick={running ? pauseTimer : () => startTimer()}
          aria-label={running ? "Pause timer" : "Resume timer"}
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-lime text-text-dark transition hover:bg-accent-lime-hover"
        >
          {running ? <Pause size={14} /> : <Play size={14} />}
        </button>
      )}

      <Link
        href="/study"
        className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-1.5 text-[11px] font-bold text-accent-mint transition hover:border-accent-mint"
      >
        {pendingConfidenceSessionId ? "Finish →" : "Study →"}
      </Link>
    </div>
  );
}
