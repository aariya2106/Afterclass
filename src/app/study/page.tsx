"use client";
import { LayoutDashboard, BookOpen, CalendarDays, Library, ChartNoAxesColumnIncreasing, Trophy, Sparkles, Settings } from "lucide-react";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
type Task = {
  id: string;
  title: string;
  subject: string;
  subject_id: string | null;
  estimate: number;
  completed: boolean;
};

type Subject = {
  id: string;
  name: string;
};

type Session = {
  id: string;
  duration: number;
  time: string;
};

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Study", href: "/study", icon: BookOpen },
  { label: "Calendar", href: "/calendar", icon: CalendarDays },
  { label: "Subjects", href: "/subjects", icon: Library },
  { label: "Progress", href: "/progress", icon: ChartNoAxesColumnIncreasing },
  { label: "Leaderboard", href: "/leaderboard", icon: Trophy },
  { label: "AI helper", href: "/ai-helper", icon: Sparkles },
  { label: "Settings", href: "/settings", icon: Settings },
];

export default function StudyPage() {
  const [duration, setDuration] = useState(25);
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [filter, setFilter] = useState("All");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [newTask, setNewTask] = useState("");
  const [newSubject, setNewSubject] = useState("");
  const [newEstimate, setNewEstimate] = useState("25");
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [taskError, setTaskError] = useState("");
  const [savingTask, setSavingTask] = useState(false);
  const [mode, setMode] = useState<"focus" | "break">("focus");
  const [sessionError, setSessionError] = useState("");
  const startedAtRef = useRef<string | null>(null);
  const completionHandledRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function loadTasks() {
      const supabase = createClient();

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          throw new Error("Please sign in to load your study tasks.");
        }

        const [
          { data: subjectData, error: subjectError },
          { data: taskData, error: tasksError },
        ] = await Promise.all([
          supabase
            .from("subjects")
            .select("id, name")
            .order("name"),

          supabase
            .from("tasks")
            .select("id, title, estimate, status, subject_id")
            .order("created_at", { ascending: false }),
        ]);

        if (subjectError) throw subjectError;
        if (tasksError) throw tasksError;

        if (cancelled) return;

        const loadedSubjects = subjectData ?? [];
        const subjectMap = new Map(
          loadedSubjects.map((subject) => [subject.id, subject.name])
        );

        setSubjects(loadedSubjects);

        setTasks(
          (taskData ?? []).map((task) => ({
            id: task.id,
            title: task.title,
            subject_id: task.subject_id,
            subject: task.subject_id
              ? subjectMap.get(task.subject_id) ?? "General"
              : "General",
            estimate: task.estimate,
            completed: task.status === "done",
          }))
        );
      } catch (error) {
        if (!cancelled) {
          setTaskError(
            error instanceof Error
              ? error.message
              : "Could not load your study tasks."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingTasks(false);
        }
      }
    }

    loadTasks();

    return () => {
      cancelled = true;
    };
  }, []);


  useEffect(() => {
    let cancelled = false;

    async function loadSessions() {
      const supabase = createClient();

      const { data, error } = await supabase
        .from("study_sessions")
        .select("id, duration_minutes, completed_at")
        .order("completed_at", { ascending: false })
        .limit(20);

      if (cancelled) return;

      if (error) {
        setSessionError(error.message);
        return;
      }

      setSessions(
        (data ?? []).map((session) => ({
          id: session.id,
          duration: session.duration_minutes,
          time: new Date(session.completed_at).toLocaleString([], {
            dateStyle: "medium",
            timeStyle: "short",
          }),
        }))
      );
    }

    void loadSessions();

    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!running) return;

    const interval = window.setInterval(() => {
      setSeconds((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [running]);

  useEffect(() => {
    if (!running || seconds !== 0 || completionHandledRef.current) return;

    completionHandledRef.current = true;
    setRunning(false);

    if (mode === "break") {
      setMode("focus");
      setSeconds(duration * 60);
      return;
    }

    const alarm = new Audio("/audio/alarm.mp3");
    void alarm.play().catch((error) => {
      console.warn("Could not play the timer alarm:", error);
    });
    async function saveCompletedSession() {
      setSessionError("");

      const completedAt = new Date();
      const startedAt =
        startedAtRef.current ??
        new Date(completedAt.getTime() - duration * 60000).toISOString();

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
              duration_minutes: duration,
              started_at: startedAt,
              completed_at: completedAt.toISOString(),
            })
            .select("id")
            .single();

        if (sessionInsertError) throw sessionInsertError;

        setSessions((current) => [
          {
            id: savedSession.id,
            duration,
            time: completedAt.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          },
          ...current,
        ]);

        const today = new Date();
        const todayKey = [
          today.getFullYear(),
          String(today.getMonth() + 1).padStart(2, "0"),
          String(today.getDate()).padStart(2, "0"),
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
              study_minutes: (existingDay?.study_minutes ?? 0) + duration,
            },
            { onConflict: "user_id,date" }
          );

        if (activityError) throw activityError;
      } catch (error) {
        setSessionError(
          error instanceof Error
            ? error.message
            : "Your study session could not be fully saved."
        );
      } finally {
        setMode("break");
        setSeconds(5 * 60);
        completionHandledRef.current = false;
        setRunning(true);
      }
    }

    void saveCompletedSession();
  }, [running, seconds, duration, mode]);

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  const activeDuration = mode === "break" ? 5 : duration;
  const progress = ((activeDuration * 60 - seconds) / (activeDuration * 60)) * 100;

  function startTimer() {
    if (seconds === 0) setSeconds(activeDuration * 60);

    if (mode === "focus" && !startedAtRef.current) {
      startedAtRef.current = new Date().toISOString();
    }

    completionHandledRef.current = false;
    setRunning(true);
  }

  function resetTimer() {
    setRunning(false);
    setSeconds(duration * 60);
  }

  function changeDuration(value: number) {
    setDuration(value);
    setSeconds(value * 60);
    setRunning(false);
  }

  async function addTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!newTask.trim() || savingTask) return;

    setTaskError("");

    const matchingSubject = subjects.find(
      (subject) =>
        subject.name.toLowerCase() === newSubject.trim().toLowerCase()
    );

    if (newSubject.trim() && !matchingSubject) {
      setTaskError("Subject not found. Check the name or leave the subject field blank.");
      return;
    }

    setSavingTask(true);

    const supabase = createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setTaskError("Please sign in again before adding a task.");
      setSavingTask(false);
      return;
    }

    const { data, error } = await supabase
      .from("tasks")
      .insert({
        user_id: user.id,
        title: newTask.trim(),
        subject_id: matchingSubject?.id ?? null,
        estimate: Number(newEstimate),
        status: "pending",
      })
      .select("id, title, estimate, status, subject_id")
      .single();

    if (error) {
      setTaskError(error.message);
      setSavingTask(false);
      return;
    }

    setTasks((current) => [
      {
        id: data.id,
        title: data.title,
        subject_id: data.subject_id,
        subject: matchingSubject?.name ?? "General",
        estimate: data.estimate,
        completed: false,
      },
      ...current,
    ]);

    setNewTask("");
    setNewSubject("");
    setNewEstimate("25");
    setSavingTask(false);
  }

  async function toggleTask(id: string) {
    const task = tasks.find((item) => item.id === id);

    if (!task) return;

    setTaskError("");

    const nextCompleted = !task.completed;
    const supabase = createClient();

    const { error } = await supabase
      .from("tasks")
      .update({
        status: nextCompleted ? "done" : "pending",
        completed_at: nextCompleted ? new Date().toISOString() : null,
      })
      .eq("id", id);

    if (error) {
      setTaskError(error.message);
      return;
    }

    setTasks((current) =>
      current.map((item) =>
        item.id === id ? { ...item, completed: nextCompleted } : item
      )
    );
  }

  async function deleteTask(id: string) {
    const task = tasks.find((item) => item.id === id);

    if (!task) return;

    const confirmed = window.confirm(
      `Delete "${task.title}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setTaskError("");

    const supabase = createClient();

    const { error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", id);

    if (error) {
      setTaskError(error.message);
      return;
    }

    setTasks((current) => current.filter((item) => item.id !== id));
  }
  const visibleTasks = tasks.filter((task) => {
    if (filter === "Pending") return !task.completed;
    if (filter === "Completed") return task.completed;
    return true;
  });

  const completedCount = tasks.filter((task) => task.completed).length;

  return (
    <div className="min-h-screen flex bg-bg-canvas text-text-primary">
      {/* Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-bg-surface border-r border-border-subtle">
        <Link
          href="/dashboard"
          className="flex h-20 items-center border-b border-border-subtle px-7 text-2xl font-black tracking-tight"
        >
          <span className="text-accent-mint">{"\u2733"}</span>
          <span className="ml-2">afterclass.</span>
        </Link>

        <div className="px-5 pt-8">
          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-text-muted">
            Workspace
          </p>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item, index) => {
              const active = item.href === "/study";

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors ${
                    active
                      ? "border border-accent-mint/20 bg-[#A9DCC8]/10 font-bold text-accent-mint"
                      : "text-text-muted hover:bg-bg-card hover:text-text-primary"
                  }`}
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                  <item.icon size={18} strokeWidth={1.7} />
                </span>
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-auto border-t border-border-subtle p-6">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-text-muted">
            Personal workspace
          </p>
          <p className="text-sm font-bold text-text-primary">
            Make today count.
          </p>
          <p className="mt-1 text-xs text-text-muted">Your learning space</p>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 min-w-0">
        <header className="h-16 px-5 sm:px-8 flex items-center justify-between border-b border-border-subtle bg-bg-surface">
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] font-bold text-text-muted">
              Your study space
            </p>
            <p className="text-xs text-accent-mint mt-1">
              Focus mode / Study
            </p>
          </div>

          <Link
            href="/dashboard"
            className="text-xs font-semibold text-text-muted hover:text-accent-mint transition-colors"
          >
            ? Dashboard
          </Link>
        </header>

        <main className="max-w-[1320px] mx-auto p-5 sm:p-8 space-y-8">
          {/* Heading */}
          <section className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-accent-mint font-bold mb-2">
                YOUR FOCUS WORKSPACE
              </p>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
                Time to focus.
              </h1>
              <p className="text-sm text-text-muted mt-2">
                One task at a time. Make every session count.
              </p>
            </div>

            <div className="rounded-xl border border-border-subtle bg-bg-card px-4 py-3">
              <p className="text-[10px] uppercase tracking-widest text-text-muted">
                Tasks completed
              </p>
              <p className="text-xl font-bold text-accent-mint mt-1">
                {completedCount}
                <span className="text-xs text-text-muted font-normal">
                  {" "} / {tasks.length}
                </span>
              </p>
            </div>
          </section>

          {/* Timer + Session information */}
          <section className="grid grid-cols-1 xl:grid-cols-5 gap-5">
            {/* Timer */}
            <div className="xl:col-span-3 rounded-2xl bg-bg-card border border-border-subtle p-6 sm:p-8 shadow-[0_14px_36px_rgba(0,0,0,0.16)]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.16em] font-bold text-accent-mint">
                    Focus session
                  </p>
                  <h2 className="text-lg font-bold mt-2">
                    {running ? "Stay in the zone." : "Ready when you are."}
                  </h2>
                </div>

                <span className="rounded-full bg-accent-mint/10 border border-accent-mint/20 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-accent-mint">
                  {running ? "? Focusing" : "? Standby"}
                </span>
              </div>

              <div className="flex flex-col items-center py-9">
                <div
                  className="w-64 h-64 rounded-full flex items-center justify-center"
                  style={{
                    background: `conic-gradient(#A9D9C5 ${progress}%, #345650 ${progress}%)`,
                  }}
                >
                  <div className="w-[236px] h-[236px] rounded-full bg-bg-card relative flex items-center justify-center border border-border-subtle">
                    <p className="text-5xl font-black tabular-nums tracking-tight">
                      {String(minutes).padStart(2, "0")}:
                      {String(remainingSeconds).padStart(2, "0")}
                    </p>
                    <p className="text-xs text-accent-mint absolute bottom-10">
                      {mode === "break" ? "5-minute break" : `${duration}-minute session`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap justify-center gap-2 mt-8">
                  {[15, 25, 45, 60].map((value) => (
                    <button
                      key={value}
                      onClick={() => changeDuration(value)}
                      disabled={running}
                      className={`rounded-lg px-4 py-2 text-xs font-semibold border transition-colors disabled:opacity-40 ${
                        duration === value
                          ? "bg-accent-mint text-text-dark border-accent-mint"
                          : "bg-bg-surface border-border-subtle text-text-muted hover:text-text-primary"
                      }`}
                    >
                      {value} min
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3 mt-6">
                  <button
                    onClick={running ? () => setRunning(false) : startTimer}
                    className="min-w-36 rounded-lg bg-accent-lime hover:bg-accent-lime-hover text-text-dark font-bold text-sm px-7 py-3 transition-colors"
                  >
                    {running ? "Pause session" : mode === "break" ? "Resume break" : "Start focus"}
                  </button>

                  <button
                    onClick={resetTimer}
                    className="rounded-lg border border-border-subtle bg-bg-surface hover:bg-bg-olive text-text-primary text-sm font-semibold px-5 py-3 transition-colors"
                  >
                    Reset
                  </button>
                </div>
              </div>

              {sessionError && (
                <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
                  {sessionError}
                </p>
              )}
              <p className="text-center text-[11px] text-text-muted">
                {mode === "break" ? "Take a short break. Your next focus session will be ready afterward." : "Choose a duration, start your timer, and focus on one thing."}
              </p>
            </div>

            {/* Session summary */}
            <div className="xl:col-span-2 flex flex-col gap-5">
              <div className="rounded-2xl bg-bg-olive border border-border-subtle p-6 flex-1">
                <p className="text-[10px] uppercase tracking-[0.16em] font-bold text-accent-mint">
                  Session overview
                </p>

                <div className="mt-6 space-y-5">
                  <div>
                    <p className="text-xs text-text-muted">Selected duration</p>
                    <p className="text-3xl font-black mt-1">
                      {duration} <span className="text-sm font-normal text-text-muted">minutes</span>
                    </p>
                  </div>

                  <div className="h-px bg-border-subtle" />

                  <div>
                    <p className="text-xs text-text-muted">Completed sessions</p>
                    <p className="text-3xl font-black text-accent-mint mt-1">
                      {sessions.length}
                    </p>
                  </div>

                  <div className="h-px bg-border-subtle" />

                  <div>
                    <p className="text-xs text-text-muted">Estimated focus time</p>
                    <p className="text-3xl font-black mt-1">
                      {sessions.reduce((sum, session) => sum + session.duration, 0)}
                      <span className="text-sm font-normal text-text-muted"> min</span>
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-bg-card border border-border-subtle p-6">
                <p className="text-[10px] uppercase tracking-[0.16em] font-bold text-accent-mint">
                  A little reminder
                </p>
                <p className="text-xl font-bold leading-relaxed mt-4">
                  Progress comes from showing up, one session at a time.
                </p>
                <p className="text-xs text-text-muted mt-3">
                  Keep your focus on the next small step.
                </p>
              </div>
            </div>
          </section>

          {/* Tasks */}
          <section className="rounded-2xl bg-bg-card border border-border-subtle p-5 sm:p-7 shadow-[0_12px_32px_rgba(0,0,0,0.14)]">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] font-bold text-accent-mint">
                  YOUR WORKLOAD
                </p>
                <h2 className="text-xl font-bold mt-2">Study tasks</h2>
                <p className="text-xs text-text-muted mt-1">
                  Organize your work and keep track of what is done.
                </p>
              </div>

              <div className="flex gap-1 rounded-lg bg-bg-surface p-1">
                {["All", "Pending", "Completed"].map((item) => (
                  <button
                    key={item}
                    onClick={() => setFilter(item)}
                    className={`px-3 py-2 rounded-md text-[11px] font-semibold transition-colors ${
                      filter === item
                        ? "bg-accent-mint text-text-dark"
                        : "text-text-muted hover:text-text-primary"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={addTask}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 mb-6"
            >
              <input
                value={newTask}
                onChange={(event) => setNewTask(event.target.value)}
                placeholder="What do you need to study?"
                className="sm:col-span-5 min-w-0 rounded-lg bg-bg-surface border border-border-subtle px-4 py-3 text-sm outline-none focus:border-accent-mint placeholder:text-text-muted"
              />

              <select
  value={newSubject}
  onChange={(event) => setNewSubject(event.target.value)}
  className="sm:col-span-3 min-w-0 rounded-lg bg-bg-surface border border-border-subtle px-4 py-3 text-sm outline-none focus:border-accent-mint"
>
  <option value="">General (no subject)</option>
  {subjects.map((subject) => (
    <option key={subject.id} value={subject.name}>
      {subject.name}
    </option>
  ))}
</select>

              <select
                value={newEstimate}
                onChange={(event) => setNewEstimate(event.target.value)}
                className="sm:col-span-2 rounded-lg bg-bg-surface border border-border-subtle px-3 py-3 text-xs outline-none focus:border-accent-mint"
              >
                <option value="15">15 min</option>
                <option value="25">25 min</option>
                <option value="45">45 min</option>
                <option value="60">60 min</option>
              </select>

              <button
                type="submit"
                disabled={savingTask}
                className="sm:col-span-2 rounded-lg bg-accent-lime text-text-dark text-xs font-bold px-4 py-3 hover:bg-accent-lime-hover transition-colors disabled:opacity-50"
              >
                {savingTask ? "Saving..." : "+ Add task"}
              </button>
            </form>

            {taskError && (
              <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
                {taskError}
              </p>
            )}

            {loadingTasks ? (
              <p className="py-10 text-center text-sm text-text-muted">
                Loading your tasks...
              </p>
            ) : visibleTasks.length > 0 ? (
              <div className="divide-y divide-border-subtle">
                {visibleTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center gap-4 py-4 first:pt-1"
                  >
                    <button
                      onClick={() => toggleTask(task.id)}
                      aria-label={task.completed ? "Mark as pending" : "Mark as completed"}
                      className={`w-5 h-5 shrink-0 rounded-full border flex items-center justify-center text-xs transition-colors ${
                        task.completed
                          ? "bg-green-500 border-green-500 text-white"
                          : "border-red-400 hover:border-red-300"
                      }`}
                    >
                      {task.completed ? "?" : ""}
                    </button>

                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-semibold truncate ${
                        task.completed ? "line-through text-text-muted" : "text-text-primary"
                      }`}>
                        {task.title}
                      </p>
                      <p className="text-[11px] text-text-muted mt-1">
                        {task.subject} · {task.estimate} minutes
                      </p>
                    </div>

                    <span className={`text-[10px] font-semibold rounded-full px-3 py-1 ${
                      task.completed
                        ? "bg-green-500/10 text-green-300"
                        : "bg-red-500/10 text-red-300"
                    }`}>
                      {task.completed ? "Completed" : "Pending"}
                    </span>

                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      className="rounded-lg px-2 py-1 text-[11px] font-semibold text-text-muted transition hover:bg-red-500/10 hover:text-red-300"
                      aria-label={`Delete ${task.title}`}
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 text-center border border-dashed border-border-subtle rounded-xl">
                <p className="text-2xl text-accent-mint mb-3">?</p>
                <p className="text-sm font-semibold">
                  {filter === "Completed"
                    ? "No completed tasks yet."
                    : filter === "Pending"
                      ? "You're all caught up!"
                      : "Your study list is empty."}
                </p>
                <p className="text-xs text-text-muted mt-2">
                  Add a task above to start organizing your study time.
                </p>
              </div>
            )}
          </section>

          {/* Recent sessions */}
          <section className="rounded-2xl bg-bg-card border border-border-subtle p-5 sm:p-7">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] font-bold text-accent-mint">
                  YOUR ACTIVITY
                </p>
                <h2 className="text-lg font-bold mt-2">Recent sessions</h2>
              </div>
              <span className="text-[10px] text-text-muted">
                This visit
              </span>
            </div>

            {sessions.length > 0 ? (
              <div className="divide-y divide-border-subtle">
                {sessions.map((session) => (
                  <div key={session.id} className="flex justify-between gap-4 py-3">
                    <div>
                      <p className="text-sm font-semibold">Focus session completed</p>
                      <p className="text-[11px] text-text-muted mt-1">
                        {session.time}
                      </p>
                    </div>
                    <p className="text-sm font-bold text-accent-mint">
                      {session.duration} min
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-muted py-5">
                Your completed focus sessions will appear here.
              </p>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}













