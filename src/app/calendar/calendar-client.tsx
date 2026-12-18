"use client";
import { LayoutDashboard, BookOpen, CalendarDays, Library, ChartNoAxesColumnIncreasing, Trophy, Sparkles, Settings } from "lucide-react";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { addDeadline, addClassBlock, setDeadlineDone, deleteDeadline, deleteClassBlock } from "./actions";
import { useEffect, useMemo, useState } from "react";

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

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function sameDay(a: string, b: string) {
  return a === b;
}

import type { loadCalendarPage } from "@/lib/calendar/queries";

type CalendarData = NonNullable<Awaited<ReturnType<typeof loadCalendarPage>>>;

export default function CalendarClient({ data }: { data: CalendarData }) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [deadlineDate, setDeadlineDate] = useState(data.todayKey);
  const [deadlineTime, setDeadlineTime] = useState("23:59");
  const [deadlineType, setDeadlineType] = useState("assignment");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showClassForm, setShowClassForm] = useState(false);
  const [classSubject, setClassSubject] = useState("");
  const [classWeekday, setClassWeekday] = useState("1");
  const [classStart, setClassStart] = useState("09:00");
  const [classEnd, setClassEnd] = useState("10:00");

  useEffect(() => {
    if (!showForm) return;

    const frame = requestAnimationFrame(() => {
      document.getElementById("deadline-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [showForm, deadlineDate]);

  const view = data.view === "week" ? "Week" : data.view === "class" ? "Class" : "Month";
  const selectedDate = data.selectedKey;
  const year = data.year;
  const month = data.month - 1;
  const todayKey = data.todayKey;

  const calendarDays = (data.grid?.flat() ?? data.week ?? []).map((cell) => ({
    date: new Date(`${cell.dateKey}T12:00:00`),
    dateKey: cell.dateKey,
    inMonth: cell.inMonth,
    isToday: cell.isToday,
  }));
async function changeMonth(amount: number) {
    const target = new Date(data.year, data.month - 1 + amount, 1);
    const monthParam = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}`;
    router.push(`/calendar?view=month&m=${monthParam}`);
  }

  async function handleAddDeadline(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setSaving(true);

    try {
      const formData = new FormData(event.currentTarget);
      const result = await addDeadline(formData);

      if (result.ok === false) {
        setFormError(result.error);
        return;
      }

      setTitle("");
      setSubject("");
      setDeadlineDate(data.todayKey);
      setDeadlineTime("23:59");
      setDeadlineType("assignment");
      setShowForm(false);
      router.refresh();
    } catch {
      setFormError("Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  }
  async function handleAddClassBlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setSaving(true);

    try {
      const formData = new FormData(event.currentTarget);
      const result = await addClassBlock(formData);

      if (result.ok === false) {
        setFormError(result.error);
        return;
      }

      setClassSubject("");
      setClassWeekday("1");
      setClassStart("09:00");
      setClassEnd("10:00");
      setShowClassForm(false);
      router.refresh();
    } catch {
      setFormError("Could not save the class. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function formatDate(value: string) {
    return new Date(`${value}T12:00:00`).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  }

  function statusFor(value: string) {
    if (value < todayKey) return "Overdue";
    if (value === todayKey) return "Due today";
    return "Upcoming";
  }

  return (
    <div className="min-h-screen flex bg-bg-canvas text-text-primary">
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-border-subtle bg-bg-surface">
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
            {NAV_ITEMS.map((item) => {
              const active = item.href === "/calendar";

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
          <p className="text-sm font-bold">Your schedule</p>
          <p className="mt-1 text-xs text-text-muted">Make time for what matters.</p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex h-16 items-center justify-between border-b border-border-subtle bg-bg-surface/80 px-5 sm:px-8">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-text-muted">
              Your schedule
            </p>
            <p className="mt-1 text-xs text-accent-mint">Calendar / Deadlines</p>
          </div>

          <button
            onClick={() => {
              if (view === "Class") {
                setShowForm(false);
                setShowClassForm((value) => !value);
              } else {
                setShowClassForm(false);
                setShowForm((value) => !value);
              }
              setFormError("");
            }}
            className="rounded-xl bg-accent-mint px-4 py-2.5 text-xs font-bold text-text-dark transition hover:bg-[#BDE8D7]"
          >
            {view === "Class" ? "+ Add class" : "+ Add deadline"}
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1320px] space-y-8 p-5 sm:p-8">
          <section className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-accent-mint">
                Schedule and deadlines
              </p>
              <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
                Calendar
              </h1>
              <p className="mt-3 text-sm text-text-muted">
                Classes, deadlines, and important dates in one view.
              </p>
            </div>
          </section>

          {showForm && (
            <form
              id="deadline-form"
              onSubmit={handleAddDeadline}
              className="grid gap-4 rounded-2xl border border-border-subtle bg-bg-card p-5 sm:grid-cols-2 lg:grid-cols-4"
            >
              <label className="space-y-2 text-xs font-bold text-text-muted">
                Deadline title
                <input
                  name="title"
                  required
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Biology assignment"
                  className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-3 text-sm text-text-primary outline-none focus:border-accent-mint"
                />
              </label>

              <label className="space-y-2 text-xs font-bold text-text-muted">
                Subject
                <select
                  name="subject_id"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-3 text-sm text-text-primary outline-none focus:border-accent-mint"
                >
                  <option value="">General</option>
                  {Object.values(data.subjects).map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-xs font-bold text-text-muted">
                Date
                <input
                  name="date"
                  required
                  type="date"
                  value={deadlineDate}
                  onChange={(event) => setDeadlineDate(event.target.value)}
                  className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-3 text-sm text-text-primary outline-none focus:border-accent-mint"
                />
              </label>

              <label className="space-y-2 text-xs font-bold text-text-muted">
                Time
                <input
                  name="time"
                  required
                  type="time"
                  value={deadlineTime}
                  onChange={(event) => setDeadlineTime(event.target.value)}
                  className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-3 text-sm text-text-primary outline-none focus:border-accent-mint"
                />
              </label>

              <label className="space-y-2 text-xs font-bold text-text-muted">
                Type
                <select
                  name="type"
                  value={deadlineType}
                  onChange={(event) => setDeadlineType(event.target.value)}
                  className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-3 text-sm text-text-primary outline-none focus:border-accent-mint"
                >
                  <option value="assignment">Assignment</option>
                  <option value="exam">Exam</option>
                  <option value="project">Project</option>
                  <option value="other">Other</option>
                </select>
              </label>

              <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
                <button
                  type="submit"
                  className="rounded-lg bg-accent-mint px-5 py-2.5 text-xs font-bold text-text-dark hover:bg-[#BDE8D7]"
                >
                  Save deadline
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-lg border border-border-subtle px-5 py-2.5 text-xs font-bold text-text-muted hover:text-text-primary"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {view === "Class" && showClassForm && (
            <form
              onSubmit={handleAddClassBlock}
              className="grid gap-4 rounded-2xl border border-border-subtle bg-bg-card p-5 sm:grid-cols-2 lg:grid-cols-4"
            >
              <label className="space-y-2 text-xs font-bold text-text-muted">
                Subject
                <select
                  name="subject_id"
                  value={classSubject}
                  onChange={(event) => setClassSubject(event.target.value)}
                  required
                  className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2.5 text-sm text-text-primary"
                >
                  <option value="">Choose a subject</option>
                  {Object.values(data.subjects).map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-xs font-bold text-text-muted">
                Day
                <select
                  name="weekday"
                  value={classWeekday}
                  onChange={(event) => setClassWeekday(event.target.value)}
                  className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2.5 text-sm text-text-primary"
                >
                  {WEEKDAYS.map((day, index) => (
                    <option key={day} value={String(index + 1)}>{day}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-xs font-bold text-text-muted">
                Start time
                <input
                  type="time"
                  name="start"
                  value={classStart}
                  onChange={(event) => setClassStart(event.target.value)}
                  required
                  className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2.5 text-sm text-text-primary"
                />
              </label>

              <label className="space-y-2 text-xs font-bold text-text-muted">
                End time
                <input
                  type="time"
                  name="end"
                  value={classEnd}
                  onChange={(event) => setClassEnd(event.target.value)}
                  required
                  className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2.5 text-sm text-text-primary"
                />
              </label>

              {formError && (
                <p className="text-xs font-medium text-red-500 sm:col-span-2 lg:col-span-4">{formError}</p>
              )}

              <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-accent-mint px-5 py-2.5 text-xs font-bold text-text-dark disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save class"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowClassForm(false);
                    setFormError("");
                  }}
                  className="rounded-lg border border-border-subtle px-5 py-2.5 text-xs font-bold text-text-muted hover:text-text-primary"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(280px,0.9fr)]">
            <section className="overflow-hidden rounded-2xl border border-border-subtle bg-bg-card shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle px-5 py-4 sm:px-6">
                <h2 className="text-xl font-bold">
                  {MONTHS[month]} {year}
                </h2>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => changeMonth(-1)}
                    aria-label="Previous month"
                    className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm hover:border-accent-mint"
                  >
                    {"\u2039"}
                  </button>
                  <button
                    onClick={() => changeMonth(1)}
                    aria-label="Next month"
                    className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm hover:border-accent-mint"
                  >
                    {"\u203A"}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
                <div className="flex gap-2">
                  {(["Month", "Week", "Class"] as const).map((item) => (
                    <button
                      key={item}
                      onClick={() => router.push(`/calendar?view=${item.toLowerCase()}&d=${selectedDate}&m=${selectedDate.slice(0, 7)}`)}
                      className={`rounded-lg border px-3 py-2 text-[11px] font-bold transition ${
                        view === item
                          ? "border-accent-mint bg-accent-mint text-text-dark"
                          : "border-border-subtle bg-bg-surface text-text-muted hover:border-accent-mint"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => router.push(`/calendar?view=month&m=${todayKey.slice(0, 7)}&d=${todayKey}`)}
                  className="text-xs font-bold text-accent-mint hover:underline"
                >
                  Today
                </button>
              </div>

              {view === "Class" ? (
                <div className="space-y-4 px-4 pb-5 sm:px-6">
                  {formError && (
                    <p className="rounded-lg bg-red-500/10 p-3 text-xs text-red-500">{formError}</p>
                  )}
                  {WEEKDAYS.map((day, index) => {
                    const blocks = data.timetable[index] ?? [];
                    return (
                      <div key={day} className="rounded-xl border border-border-subtle bg-bg-surface p-4">
                        <div className="mb-3 flex items-center justify-between">
                          <h3 className="text-xs font-black tracking-wider text-accent-mint">{day}</h3>
                          <span className="text-[10px] text-text-muted">
                            {blocks.length} {blocks.length === 1 ? "class" : "classes"}
                          </span>
                        </div>
                        {blocks.length === 0 ? (
                          <p className="py-2 text-xs text-text-muted">No classes scheduled.</p>
                        ) : (
                          <div className="space-y-2">
                            {blocks.map((block) => (
                              <div key={block.id} className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-bg-card p-3">
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-bold">
                                    {data.subjects[block.subject_id ?? ""]?.name ?? "Class"}
                                  </p>
                                  <p className="mt-1 text-[11px] text-text-muted">
                                    {block.start_time.slice(0, 5)} – {block.end_time.slice(0, 5)}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={async () => {
                                    setFormError("");
                                    setSaving(true);
                                    try {
                                      const result = await deleteClassBlock(block.id);
                                      if (result.ok === false) {
                                        setFormError(result.error);
                                      } else {
                                        router.refresh();
                                      }
                                    } catch {
                                      setFormError("Could not remove this class. Please try again.");
                                    } finally {
                                      setSaving(false);
                                    }
                                  }}
                                  className="shrink-0 rounded-lg border border-border-subtle px-3 py-2 text-[10px] font-bold text-text-muted transition hover:border-red-400 hover:text-red-400 disabled:opacity-50"
                                >
                                  Remove
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <>              <div className="grid grid-cols-7 gap-1 px-3 sm:px-5">
                {WEEKDAYS.map((day) => (
                  <div key={day} className="py-2 text-center text-[9px] font-bold tracking-wider text-text-muted">
                    {day}
                  </div>
                ))}
              </div>

              <div className={`grid grid-cols-7 gap-1 px-3 pb-5 sm:px-5 ${view === "Week" ? "" : ""}`}>
                {calendarDays.map((day) => {
                  const key = day.dateKey;
                  const dayEvents = data.eventsByDay[key] ?? [];
                  const selected = key === selectedDate;

                  return (
                    <button
                      key={key}
                      onClick={() => {
                        setDeadlineDate(key);
                        setShowForm(true);
                        setShowClassForm(false);
                        setFormError("");
                        router.push(`/calendar?view=${data.view}&m=${key.slice(0, 7)}&d=${key}`, { scroll: false });
                      }}
                      className={`relative min-h-[72px] rounded-lg border p-2 text-left transition sm:min-h-[88px] ${
                        selected
                          ? "border-accent-mint bg-accent-mint/10"
                          : "border-transparent bg-bg-surface hover:border-border-subtle"
                      } ${!day.inMonth && view === "Month" ? "opacity-40" : ""}`}
                    >
                      <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] ${
                        day.isToday ? "bg-accent-mint font-black text-text-dark" : "text-text-muted"
                      }`}>
                        {day.date.getDate()}
                      </span>

                      <div className="mt-1 space-y-1">
                        {dayEvents.slice(0, 2).map((item) => (
                          <span
                            key={`${item.kind}-${item.id}`}
                            className={`block truncate rounded px-1 py-0.5 text-[10px] font-extrabold ${
                              item.kind === "deadline" ? "bg-[#F5EBC5] text-[#173F38]"
                                : "bg-[#F5EBC5]/30 text-text-primary"
                            }`}
                          >
                            {item.kind === "deadline"
                              ? item.title
                              : `${item.startTime} ${data.subjects[item.subjectId ?? ""]?.name ?? "Class"}`}
                          </span>
                        ))}
                        {dayEvents.length > 2 && (
                          <span className="text-[8px] text-text-muted">
                            +{dayEvents.length - 2} more
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
                </>
              )}            </section>

            <aside className="space-y-5">
              <section className="rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-lg">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-accent-mint">
                      Your schedule
                    </p>
                    <h2 className="mt-1 text-xl font-bold">Upcoming</h2>
                    <p className="mt-1 text-xs text-text-muted">This week and next</p>
                  </div>
                  <span className="rounded-lg bg-accent-mint/10 px-2 py-1 text-xs font-bold text-accent-mint">
                    {data.upcoming.count}
                  </span>
                </div>

                {data.upcoming.count ? (
                  <div className="divide-y divide-border-subtle">
                    {[...data.upcoming.overdue, ...data.upcoming.items].map((item) => (
                      <div key={item.id} className="py-4 first:pt-0 last:pb-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold">{item.title}</p>
                            <p className="mt-1 text-[10px] text-text-muted">
                              {(item.subjectId ? data.subjects[item.subjectId]?.name : null) ?? "General"} · {formatDate(item.dateKey)}
                            </p>
                          </div>
                          <span className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-extrabold ${
                            item.urgency === "overdue" ? "bg-status-red-bg text-status-red-text" : "bg-[#F5EBC5] text-[#173F38]"
                          }`}>
                            {item.label}
                          </span>
                        </div>
                        <p className="mt-2 text-[9px] font-bold uppercase tracking-wider text-text-muted">
                          {item.type}
                        </p>
                        <div className="mt-3 flex items-center gap-2">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={async () => {
                              setSaving(true);
                              setFormError("");
                              try {
                                const result = await setDeadlineDone(item.id, true);
                                if (result.ok === false) {
                                  setFormError(result.error);
                                } else {
                                  router.refresh();
                                }
                              } catch {
                                setFormError("Could not update this deadline. Please try again.");
                              } finally {
                                setSaving(false);
                              }
                            }}
                            className="rounded-lg bg-accent-mint/10 px-3 py-2 text-[10px] font-bold text-accent-mint transition hover:bg-accent-mint/20 disabled:opacity-50"
                          >
                            Mark done
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={async () => {
                              setSaving(true);
                              setFormError("");
                              try {
                                const result = await deleteDeadline(item.id);
                                if (result.ok === false) {
                                  setFormError(result.error);
                                } else {
                                  router.refresh();
                                }
                              } catch {
                                setFormError("Could not delete this deadline. Please try again.");
                              } finally {
                                setSaving(false);
                              }
                            }}
                            className="rounded-lg border border-border-subtle px-3 py-2 text-[10px] font-bold text-text-muted transition hover:border-red-400 hover:text-red-400 disabled:opacity-50"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-border-subtle bg-bg-surface/60 px-4 py-8 text-center">
                    <p className="text-sm font-bold">Nothing scheduled yet</p>
                    <p className="mt-2 text-xs leading-5 text-text-muted">
                      Add a deadline to start organizing your schedule.
                    </p>
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-lg">
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-accent-mint">
                  Calendar connection
                </p>
                <h2 className="mt-1 text-lg font-bold">Google Calendar</h2>
                <p className="mt-2 text-xs leading-5 text-text-muted">
                  Connect your calendar to bring your external schedule into AfterClass.
                </p>
                <button
                  disabled
                  className="mt-4 w-full cursor-not-allowed rounded-lg border border-border-subtle bg-bg-surface px-4 py-2.5 text-xs font-bold text-text-muted"
                >
                  Coming soon
                </button>
                <p className="mt-2 text-[10px] text-text-muted">
                  You can always add deadlines manually.
                </p>
              </section>
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}




