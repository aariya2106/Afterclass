"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";
import {
  TIMER_STORAGE_KEY,
  changeDurationState,
  computeRemainingSeconds,
  createDefaultTimerState,
  finishBreakState,
  formatClock,
  parsePersistedTimer,
  pauseTimerState,
  resetTimerState,
  startBreakState,
  startTimerState,
  type PersistedTimerState,
  type TimerMode,
} from "@/lib/timer/state";

export type CompletedSessionItem = {
  id: string;
  duration: number;
  time: string;
};

type StudyTimerContextValue = {
  hydrated: boolean;
  duration: number;
  seconds: number;
  running: boolean;
  mode: TimerMode;
  selectedTaskId: string | null;
  pendingConfidenceSessionId: string | null;
  sessionError: string;
  lastCompletedSession: CompletedSessionItem | null;
  setSelectedTaskId: (taskId: string | null) => void;
  startTimer: (overrideTaskId?: string | null) => boolean;
  pauseTimer: () => void;
  resetTimer: () => void;
  changeDuration: (minutes: number) => void;
  submitConfidenceRating: (rating: number) => Promise<boolean>;
  clearSessionError: () => void;
};

const StudyTimerContext = createContext<StudyTimerContextValue | null>(null);

function playAlarm() {
  if (typeof window === "undefined") return;
  const alarm = new Audio("/audio/alarm.mp3");
  void alarm.play().catch((error) => {
    console.warn("Could not play the timer alarm:", error);
  });
}

function notifyIfHidden(title: string, body: string) {
  if (
    typeof window !== "undefined" &&
    typeof Notification !== "undefined" &&
    document.hidden &&
    Notification.permission === "granted"
  ) {
    try {
      new Notification(title, { body });
    } catch {
      // Ignore notification errors in restricted contexts.
    }
  }
}

export function StudyTimerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedTimerState>(() =>
    createDefaultTimerState()
  );
  const [hydrated, setHydrated] = useState(false);
  const [seconds, setSeconds] = useState(() => createDefaultTimerState().remainingSeconds);
  const [sessionError, setSessionError] = useState("");
  const [lastCompletedSession, setLastCompletedSession] =
    useState<CompletedSessionItem | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  const completionLockRef = useRef(false);

  const commitState = useCallback(
    (
      updater:
        | PersistedTimerState
        | ((prev: PersistedTimerState) => PersistedTimerState)
    ) => {
      setState((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        stateRef.current = next;
        try {
          window.localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota / privacy mode errors.
        }
        setSeconds(computeRemainingSeconds(next, Date.now()));
        return next;
      });
    },
    []
  );

  // Hydrate persisted timer state on mount & listen for cross-tab changes
  useEffect(() => {
    try {
      const saved = parsePersistedTimer(
        window.localStorage.getItem(TIMER_STORAGE_KEY)
      );
      stateRef.current = saved;
      setState(saved);
      setSeconds(computeRemainingSeconds(saved, Date.now()));
    } catch {
      // Ignore storage read errors.
    }
    setHydrated(true);

    function handleStorage(event: StorageEvent) {
      if (event.key !== TIMER_STORAGE_KEY) return;
      const updated = parsePersistedTimer(event.newValue);
      stateRef.current = updated;
      setState(updated);
      setSeconds(computeRemainingSeconds(updated, Date.now()));
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // Recompute wall-clock remaining seconds on interval + visibility/focus changes
  useEffect(() => {
    if (!hydrated) return;

    function syncClock() {
      const current = stateRef.current;
      const nextSeconds = computeRemainingSeconds(current, Date.now());
      setSeconds(nextSeconds);
    }

    syncClock();

    if (!state.running) return;

    const interval = window.setInterval(syncClock, 500);
    document.addEventListener("visibilitychange", syncClock);
    window.addEventListener("focus", syncClock);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", syncClock);
      window.removeEventListener("focus", syncClock);
    };
  }, [hydrated, state.running, state.endTimeMs]);

  // Keep browser tab title updated while timer is active
  useEffect(() => {
    if (!hydrated) return;

    if (state.running) {
      const label = state.mode === "break" ? "Break" : "Focus";
      document.title = `${formatClock(seconds)} · ${label} — AfterClass`;
      return;
    }

    if (state.pendingConfidenceSessionId) {
      document.title = "Session complete — AfterClass";
      return;
    }

    document.title = "AfterClass";
  }, [hydrated, state.running, state.mode, state.pendingConfidenceSessionId, seconds]);

  // Handle timer completion globally, even while browsing other pages
  useEffect(() => {
    if (!hydrated || !state.running || seconds !== 0 || completionLockRef.current) {
      return;
    }

    completionLockRef.current = true;
    const completedSnapshot = stateRef.current;
    const endMs = completedSnapshot.endTimeMs ?? Date.now();

    if (completedSnapshot.mode === "break") {
      playAlarm();
      notifyIfHidden("Break complete", "Ready for your next focus session.");
      commitState((prev) => finishBreakState(prev));
      completionLockRef.current = false;
      return;
    }

    playAlarm();
    notifyIfHidden(
      "Focus session complete!",
      "Head back to AfterClass to rate your confidence and start your break."
    );

    async function saveCompletedSession() {
      setSessionError("");

      const completedAt = new Date(endMs);
      const startedAt =
        completedSnapshot.startedAt ??
        new Date(
          completedAt.getTime() - completedSnapshot.duration * 60000
        ).toISOString();

      commitState((prev) => ({
        ...prev,
        running: false,
        endTimeMs: null,
        remainingSeconds: 0,
      }));

      try {
        const supabase = createClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (!user) throw new Error("Please sign in to save your study session.");

        const { data: savedSession, error: sessionInsertError } =
          await supabase
            .from("study_sessions")
            .insert({
              user_id: user.id,
              task_id: completedSnapshot.selectedTaskId,
              duration_minutes: completedSnapshot.duration,
              started_at: startedAt,
              completed_at: completedAt.toISOString(),
            })
            .select("id")
            .single();

        if (sessionInsertError) throw sessionInsertError;

        setLastCompletedSession({
          id: savedSession.id,
          duration: completedSnapshot.duration,
          time: completedAt.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        });

        const todayKey = [
          completedAt.getFullYear(),
          String(completedAt.getMonth() + 1).padStart(2, "0"),
          String(completedAt.getDate()).padStart(2, "0"),
        ].join("-");

        const { data: existingDay, error: dayReadError } = await supabase
          .from("activity_days")
          .select("tasks, study_minutes")
          .eq("user_id", user.id)
          .eq("date", todayKey)
          .maybeSingle();

        if (dayReadError) throw dayReadError;

        const { error: activityError } = await supabase
          .from("activity_days")
          .upsert(
            {
              user_id: user.id,
              date: todayKey,
              app_opened: true,
              tasks: existingDay?.tasks ?? 0,
              study_minutes:
                (existingDay?.study_minutes ?? 0) + completedSnapshot.duration,
            },
            { onConflict: "user_id,date" }
          );

        if (activityError) throw activityError;

        commitState((prev) => ({
          ...prev,
          running: false,
          endTimeMs: null,
          remainingSeconds: 0,
          startedAt: null,
          pendingConfidenceSessionId: savedSession.id,
        }));
      } catch (error) {
        setSessionError(
          error instanceof Error
            ? error.message
            : "Your study session could not be fully saved."
        );
        commitState((prev) => startBreakState(prev, Date.now()));
      } finally {
        completionLockRef.current = false;
      }
    }

    void saveCompletedSession();
  }, [hydrated, state.running, seconds, commitState]);

  const setSelectedTaskId = useCallback(
    (taskId: string | null) => {
      commitState((prev) => ({ ...prev, selectedTaskId: taskId }));
    },
    [commitState]
  );

  const startTimer = useCallback(
    (overrideTaskId?: string | null) => {
      const current = stateRef.current;
      const effectiveTaskId =
        overrideTaskId !== undefined ? overrideTaskId : current.selectedTaskId;

      if (current.mode === "focus" && !effectiveTaskId) {
        return false;
      }

      completionLockRef.current = false;
      setSessionError("");

      if (
        typeof window !== "undefined" &&
        typeof Notification !== "undefined" &&
        Notification.permission === "default"
      ) {
        void Notification.requestPermission().catch(() => {});
      }

      commitState((prev) =>
        startTimerState(
          {
            ...prev,
            selectedTaskId:
              overrideTaskId !== undefined ? overrideTaskId : prev.selectedTaskId,
          },
          Date.now()
        )
      );

      return true;
    },
    [commitState]
  );

  const pauseTimer = useCallback(() => {
    commitState((prev) => pauseTimerState(prev, Date.now()));
  }, [commitState]);

  const resetTimer = useCallback(() => {
    completionLockRef.current = false;
    setSessionError("");
    commitState((prev) => resetTimerState(prev));
  }, [commitState]);

  const changeDuration = useCallback(
    (minutes: number) => {
      completionLockRef.current = false;
      setSessionError("");
      commitState((prev) => changeDurationState(prev, minutes));
    },
    [commitState]
  );

  const submitConfidenceRating = useCallback(
    async (rating: number) => {
      const sessionId = stateRef.current.pendingConfidenceSessionId;
      if (!sessionId) return false;

      setSessionError("");

      try {
        const supabase = createClient();
        const { error } = await supabase
          .from("study_sessions")
          .update({ confidence_rating: rating })
          .eq("id", sessionId);

        if (error) throw error;

        completionLockRef.current = false;
        commitState((prev) => startBreakState(prev, Date.now()));
        return true;
      } catch (error) {
        setSessionError(
          error instanceof Error
            ? error.message
            : "Your confidence rating could not be saved."
        );
        return false;
      }
    },
    [commitState]
  );

  const clearSessionError = useCallback(() => {
    setSessionError("");
  }, []);

  return (
    <StudyTimerContext.Provider
      value={{
        hydrated,
        duration: state.duration,
        seconds,
        running: state.running,
        mode: state.mode,
        selectedTaskId: state.selectedTaskId,
        pendingConfidenceSessionId: state.pendingConfidenceSessionId,
        sessionError,
        lastCompletedSession,
        setSelectedTaskId,
        startTimer,
        pauseTimer,
        resetTimer,
        changeDuration,
        submitConfidenceRating,
        clearSessionError,
      }}
    >
      {children}
    </StudyTimerContext.Provider>
  );
}

export function useStudyTimer() {
  const ctx = useContext(StudyTimerContext);
  if (!ctx) {
    throw new Error("useStudyTimer must be used within StudyTimerProvider");
  }
  return ctx;
}
