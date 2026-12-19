import { describe, expect, it } from "vitest";
import {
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
} from "./state";

describe("study timer state", () => {
  it("keeps accurate wall-clock countdown even across background delays", () => {
    const t0 = 1_700_000_000_000;
    const initial = createDefaultTimerState(25);
    const started = startTimerState(initial, t0);

    expect(started.running).toBe(true);
    expect(started.endTimeMs).toBe(t0 + 25 * 60 * 1000);
    expect(computeRemainingSeconds(started, t0)).toBe(25 * 60);

    // Simulate returning after 10 minutes + 500ms on another web page/tab
    const tLater = t0 + 10 * 60 * 1000 + 500;
    expect(computeRemainingSeconds(started, tLater)).toBe(15 * 60);

    // Simulate returning after the full 25 minutes elapsed
    const tExpired = t0 + 26 * 60 * 1000;
    expect(computeRemainingSeconds(started, tExpired)).toBe(0);
  });

  it("pauses and resumes from remaining wall-clock seconds", () => {
    const t0 = 1_700_000_000_000;
    const started = startTimerState(createDefaultTimerState(25), t0);
    const paused = pauseTimerState(started, t0 + 5 * 60 * 1000);

    expect(paused.running).toBe(false);
    expect(paused.endTimeMs).toBeNull();
    expect(paused.remainingSeconds).toBe(20 * 60);

    const tResume = t0 + 12 * 60 * 1000;
    const resumed = startTimerState(paused, tResume);
    expect(resumed.endTimeMs).toBe(tResume + 20 * 60 * 1000);
    expect(computeRemainingSeconds(resumed, tResume + 60 * 1000)).toBe(19 * 60);
  });

  it("resets, changes duration, and transitions through breaks", () => {
    const t0 = 1_700_000_000_000;
    const changed = changeDurationState(createDefaultTimerState(25), 45);
    expect(changed.duration).toBe(45);
    expect(changed.remainingSeconds).toBe(45 * 60);

    const onBreak = startBreakState(changed, t0);
    expect(onBreak.mode).toBe("break");
    expect(onBreak.running).toBe(true);
    expect(computeRemainingSeconds(onBreak, t0 + 60 * 1000)).toBe(4 * 60);

    const afterBreak = finishBreakState(onBreak);
    expect(afterBreak.mode).toBe("focus");
    expect(afterBreak.running).toBe(false);
    expect(afterBreak.remainingSeconds).toBe(45 * 60);

    const reset = resetTimerState(onBreak);
    expect(reset.mode).toBe("focus");
    expect(reset.running).toBe(false);
    expect(reset.remainingSeconds).toBe(45 * 60);
  });

  it("parses valid and corrupted localStorage payloads safely", () => {
    expect(parsePersistedTimer(null)).toEqual(createDefaultTimerState(25));
    expect(parsePersistedTimer("not-json")).toEqual(createDefaultTimerState(25));

    const valid = parsePersistedTimer(
      JSON.stringify({
        duration: 45,
        mode: "focus",
        running: true,
        endTimeMs: 1_700_000_100_000,
        remainingSeconds: 100,
        selectedTaskId: "task-1",
      })
    );
    expect(valid.duration).toBe(45);
    expect(valid.running).toBe(true);
    expect(valid.selectedTaskId).toBe("task-1");

    expect(formatClock(125)).toBe("02:05");
    expect(formatClock(0)).toBe("00:00");
  });
});
