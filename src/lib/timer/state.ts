export type TimerMode = "focus" | "break";

export type PersistedTimerState = {
  duration: number;
  mode: TimerMode;
  running: boolean;
  endTimeMs: number | null;
  remainingSeconds: number;
  startedAt: string | null;
  selectedTaskId: string | null;
  pendingConfidenceSessionId: string | null;
};

export const TIMER_STORAGE_KEY = "afterclass.studyTimer.v1";
export const DEFAULT_FOCUS_MINUTES = 25;
export const BREAK_MINUTES = 5;

export function createDefaultTimerState(
  duration = DEFAULT_FOCUS_MINUTES
): PersistedTimerState {
  return {
    duration,
    mode: "focus",
    running: false,
    endTimeMs: null,
    remainingSeconds: duration * 60,
    startedAt: null,
    selectedTaskId: null,
    pendingConfidenceSessionId: null,
  };
}

export function activeDurationMinutes(state: {
  mode: TimerMode;
  duration: number;
}): number {
  return state.mode === "break" ? BREAK_MINUTES : state.duration;
}

export function computeRemainingSeconds(
  state: Pick<PersistedTimerState, "running" | "endTimeMs" | "remainingSeconds">,
  nowMs: number
): number {
  if (!state.running || state.endTimeMs === null) {
    return Math.max(0, Math.round(state.remainingSeconds));
  }
  return Math.max(0, Math.ceil((state.endTimeMs - nowMs) / 1000));
}

export function startTimerState(
  state: PersistedTimerState,
  nowMs: number
): PersistedTimerState {
  const activeSeconds = activeDurationMinutes(state) * 60;
  const baseSeconds =
    state.remainingSeconds > 0 ? state.remainingSeconds : activeSeconds;

  return {
    ...state,
    running: true,
    endTimeMs: nowMs + baseSeconds * 1000,
    remainingSeconds: baseSeconds,
    startedAt:
      state.mode === "focus"
        ? state.startedAt ?? new Date(nowMs).toISOString()
        : state.startedAt,
  };
}

export function pauseTimerState(
  state: PersistedTimerState,
  nowMs: number
): PersistedTimerState {
  const remaining = computeRemainingSeconds(state, nowMs);
  return {
    ...state,
    running: false,
    endTimeMs: null,
    remainingSeconds: remaining,
  };
}

export function resetTimerState(
  state: PersistedTimerState
): PersistedTimerState {
  return {
    ...state,
    mode: "focus",
    running: false,
    endTimeMs: null,
    remainingSeconds: state.duration * 60,
    startedAt: null,
  };
}

export function changeDurationState(
  state: PersistedTimerState,
  nextDuration: number
): PersistedTimerState {
  const clamped = Math.min(240, Math.max(1, Math.round(nextDuration)));
  return {
    ...state,
    duration: clamped,
    mode: "focus",
    running: false,
    endTimeMs: null,
    remainingSeconds: clamped * 60,
    startedAt: null,
  };
}

export function startBreakState(
  state: PersistedTimerState,
  nowMs: number
): PersistedTimerState {
  const breakSeconds = BREAK_MINUTES * 60;
  return {
    ...state,
    mode: "break",
    running: true,
    endTimeMs: nowMs + breakSeconds * 1000,
    remainingSeconds: breakSeconds,
    pendingConfidenceSessionId: null,
    startedAt: null,
  };
}

export function finishBreakState(
  state: PersistedTimerState
): PersistedTimerState {
  return {
    ...state,
    mode: "focus",
    running: false,
    endTimeMs: null,
    remainingSeconds: state.duration * 60,
    startedAt: null,
  };
}

export function parsePersistedTimer(raw: string | null): PersistedTimerState {
  if (!raw) return createDefaultTimerState();

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const rawDuration = Number(parsed.duration);
    const duration =
      Number.isFinite(rawDuration) && rawDuration >= 1 && rawDuration <= 240
        ? Math.round(rawDuration)
        : DEFAULT_FOCUS_MINUTES;

    const mode: TimerMode = parsed.mode === "break" ? "break" : "focus";
    const running = Boolean(parsed.running);
    const endTimeMs =
      typeof parsed.endTimeMs === "number" && Number.isFinite(parsed.endTimeMs)
        ? parsed.endTimeMs
        : null;
    const rawRemaining = Number(parsed.remainingSeconds);
    const remainingSeconds =
      Number.isFinite(rawRemaining) && rawRemaining >= 0
        ? Math.round(rawRemaining)
        : (mode === "break" ? BREAK_MINUTES : duration) * 60;

    return {
      duration,
      mode,
      running: running && endTimeMs !== null,
      endTimeMs: running && endTimeMs !== null ? endTimeMs : null,
      remainingSeconds,
      startedAt: typeof parsed.startedAt === "string" ? parsed.startedAt : null,
      selectedTaskId:
        typeof parsed.selectedTaskId === "string" ? parsed.selectedTaskId : null,
      pendingConfidenceSessionId:
        typeof parsed.pendingConfidenceSessionId === "string"
          ? parsed.pendingConfidenceSessionId
          : null,
    };
  } catch {
    return createDefaultTimerState();
  }
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
