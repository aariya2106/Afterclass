import { LayoutDashboard, BookOpen, CalendarDays, Library, ChartNoAxesColumnIncreasing, Trophy, Sparkles, Settings } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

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

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return hours ? `${hours}h ${remaining}m` : `${remaining}m`;
}

export default async function ProgressPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) redirect("/login");

  const [profileRes, subjectsRes, tasksRes, activityRes, sessionsRes] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("display_name, nickname, daily_goal_minutes")
        .eq("user_id", user.id)
        .maybeSingle(),

      supabase
        .from("subjects")
        .select("id, name, strength, goal_percentage")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true }),

      supabase
        .from("tasks")
        .select("id, title, subject_id, status, estimate")
        .eq("user_id", user.id),

      supabase
        .from("activity_days")
        .select("date, tasks, study_minutes")
        .eq("user_id", user.id)
        .order("date", { ascending: false })
        .limit(365),

      supabase
        .from("study_sessions")
        .select("duration_minutes, completed_at")
        .eq("user_id", user.id)
        .order("completed_at", { ascending: false })
        .limit(10000),
    ]);

  const profile = profileRes.data;
  const subjects = subjectsRes.data ?? [];
  const tasks = tasksRes.data ?? [];
  const activityDays = activityRes.data ?? [];
  const studySessions = sessionsRes.data ?? [];

  // Keep historical activity_days values as a fallback.
  const activityByDate = new Map<
    string,
    { date: string; tasks: number; study_minutes: number }
  >();

  for (const day of activityDays) {
    activityByDate.set(day.date, {
      date: day.date,
      tasks: day.tasks ?? 0,
      study_minutes: day.study_minutes ?? 0,
    });
  }

  // Completed sessions are the primary source for study minutes.
  const sessionMinutesByDate = new Map<string, number>();

  for (const session of studySessions) {
    if (!session.completed_at) continue;

    const key = session.completed_at.slice(0, 10);
    sessionMinutesByDate.set(
      key,
      (sessionMinutesByDate.get(key) ?? 0) + session.duration_minutes
    );
  }

  for (const [key, minutes] of sessionMinutesByDate) {
    const existing = activityByDate.get(key);

    activityByDate.set(key, {
      date: key,
      tasks: existing?.tasks ?? 0,
      study_minutes: minutes,
    });
  }

  const activity = Array.from(activityByDate.values()).sort(
    (a, b) => b.date.localeCompare(a.date)
  );

  const displayName =
    profile?.nickname ||
    profile?.display_name ||
    user.user_metadata?.full_name ||
    user.email?.split("@")[0] ||
    "Student";

  const today = new Date();
  const todayKey = dateKey(today);
  const dailyGoal = profile?.daily_goal_minutes ?? 60;

  const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));

    const key = dateKey(date);
    const record = activity.find((item) => item.date === key);

    return {
      key,
      label: date.toLocaleDateString("en-US", { weekday: "short" }),
      minutes: record?.study_minutes ?? 0,
      tasks: record?.tasks ?? 0,
    };
  });

  const weeklyMinutes = lastSevenDays.reduce(
    (sum, day) => sum + day.minutes,
    0
  );

  const weeklyTasks = lastSevenDays.reduce(
    (sum, day) => sum + day.tasks,
    0
  );

  const maxMinutes = Math.max(
    dailyGoal,
    ...lastSevenDays.map((day) => day.minutes),
    1
  );

  const completedTasks = tasks.filter(
    (task) => (task.status || "").toLowerCase() === "done"
  ).length;

  const todayRecord = activity.find((day) => day.date === todayKey);
  const todayMinutes = todayRecord?.study_minutes ?? 0;

  const activityMap = new Map(
    activity.map((day) => [day.date, day.study_minutes ?? 0])
  );

  let streak = 0;
  const streakDate = new Date(today);

  if ((activityMap.get(todayKey) ?? 0) === 0) {
    streakDate.setDate(streakDate.getDate() - 1);
  }

  for (let i = 0; i < 365; i++) {
    const key = dateKey(streakDate);
    if ((activityMap.get(key) ?? 0) <= 0) break;
    streak++;
    streakDate.setDate(streakDate.getDate() - 1);
  }

  const hasActivityData = activity.length > 0;
  const hasTaskData = !tasksRes.error;
  const totalStudyMinutes = activity.reduce(
    (sum, day) => sum + (day.study_minutes ?? 0),
    0
  );

  const totalActivityDays = activity.filter(
    (day) => (day.study_minutes ?? 0) > 0
  ).length;

  const subjectStats = subjects.map((subject) => {
    const subjectTasks = tasks.filter(
      (task) => task.subject_id === subject.id
    );

    const completed = subjectTasks.filter(
      (task) => (task.status || "").toLowerCase() === "done"
    ).length;

    const percentage = subjectTasks.length
      ? Math.round((completed / subjectTasks.length) * 100)
      : 0;

    return {
      ...subject,
      total: subjectTasks.length,
      completed,
      percentage,
    };
  });

  const weeklyAverage = Math.round(weeklyMinutes / 7);
  const goalDays = lastSevenDays.filter(
    (day) => day.minutes >= dailyGoal
  ).length;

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
              const active = item.href === "/progress";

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
          <p className="truncate text-sm font-bold">{displayName}</p>
          <p className="mt-1 text-xs text-text-muted">Your learning space</p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex h-16 items-center justify-between border-b border-border-subtle bg-bg-surface/80 px-5 sm:px-8">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-text-muted">
              Study analytics
            </p>
            <p className="mt-1 text-xs text-accent-mint">
              Your learning journey
            </p>
          </div>

          <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted">
            {today.toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
            })}
          </span>
        </header>

        <main className="mx-auto w-full max-w-[1320px] space-y-8 p-5 sm:p-8">
          <section className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-accent-mint">
                Study analytics
              </p>
              <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
                Progress
              </h1>
              <p className="mt-3 text-sm text-text-muted">
                See how your effort adds up, across every subject.
              </p>
            </div>
          </section>

          <section className="grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-lg">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-text-muted">
                Study time | Last 7 days
              </p>
              <p className="mt-3 font-merriweather text-3xl font-bold text-accent-mint">
                {hasActivityData ? formatMinutes(weeklyMinutes) : "â€”"}
              </p>
              <p className="mt-2 text-xs text-text-muted">
                {hasActivityData
                  ? `${formatMinutes(weeklyAverage)} daily average`
                  : "Study activity will appear here"}
              </p>
            </article>

            <article className="rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-lg">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-text-muted">
                Tasks done
              </p>
              <p className="mt-3 font-merriweather text-3xl font-bold text-accent-mint">
                {hasTaskData ? completedTasks : "â€”"}
              </p>
              <p className="mt-2 text-xs text-text-muted">
                {hasTaskData
                  ? `${tasks.length} total tasks`
                  : "Task analytics will appear here"}
              </p>
            </article>

            <article className="rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-lg">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-text-muted">
                Study streak
              </p>
              <p className="mt-3 font-merriweather text-3xl font-bold text-accent-mint">
                {hasActivityData ? `${streak} days` : "â€”"}
              </p>
              <p className="mt-2 text-xs text-text-muted">
                Daily goal: {dailyGoal} min
              </p>
            </article>
          </section>

          <section className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.9fr)]">
            <article className="rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-lg sm:p-6">
              <div className="mb-6">
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-accent-mint">
                  Your consistency
                </p>
                <h2 className="mt-1 text-xl font-bold">Weekly activity</h2>
                <p className="mt-1 text-xs text-text-muted">
                  Study minutes over the last seven days
                </p>
              </div>

              {hasActivityData ? (
                <div className="flex h-48 items-end justify-between gap-2">
                  {lastSevenDays.map((day) => (
                    <div key={day.key} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                      <span className="text-[9px] text-text-muted">
                        {day.minutes || ""}
                      </span>
                      <div className="flex h-32 w-full items-end rounded-t-md bg-bg-surface">
                        <div
                          className="w-full rounded-t-md bg-accent-mint transition-all"
                          style={{
                            height: `${day.minutes ? Math.max(5, (day.minutes / maxMinutes) * 100) : 0}%`,
                          }}
                        />
                      </div>
                      <span className="text-[10px] text-text-muted">{day.label}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-border-subtle bg-bg-surface/50 px-5 text-center">
                  <div>
                    <p className="text-sm font-bold">No activity recorded yet</p>
                    <p className="mt-2 text-xs text-text-muted">
                      Your weekly chart will grow as study sessions are recorded.
                    </p>
                  </div>
                </div>
              )}
            </article>

            <article className="rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-lg sm:p-6">
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-accent-mint">
                Study consistency
              </p>
              <h2 className="mt-2 text-xl font-bold">Your weekly rhythm</h2>

              <p className="mt-5 font-merriweather text-5xl font-bold text-accent-mint">
                {hasActivityData ? `${goalDays}/7` : "â€”"}
              </p>
              <p className="mt-2 text-xs text-text-muted">
                Days you reached your daily study goal
              </p>

              <div className="mt-6 h-2 overflow-hidden rounded-full bg-bg-surface">
                <div
                  className="h-full rounded-full bg-accent-mint"
                  style={{ width: `${(goalDays / 7) * 100}%` }}
                />
              </div>

              <div className="mt-5 space-y-3 border-t border-border-subtle pt-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-text-muted">Weekly study time</span>
                  <span className="font-bold">{hasActivityData ? formatMinutes(weeklyMinutes) : "â€”"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Completed activity days</span>
                  <span className="font-bold">{hasActivityData ? totalActivityDays : "â€”"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Today's study time</span>
                  <span className="font-bold">{hasActivityData ? formatMinutes(todayMinutes) : "â€”"}</span>
                </div>
              </div>
            </article>
          </section>

          <section className="overflow-hidden rounded-2xl border border-border-subtle bg-bg-card shadow-lg">
            <div className="border-b border-border-subtle px-5 py-5 sm:px-7">
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-accent-mint">
                Across your workspace
              </p>
              <h2 className="mt-1 text-xl font-bold">Subject performance</h2>
              <p className="mt-1 text-xs text-text-muted">
                Task completion and goals by subject
              </p>
            </div>

            {subjectStats.length ? (
              <div className="divide-y divide-border-subtle">
                {subjectStats.map((subject) => (
                  <div key={subject.id} className="px-5 py-5 sm:px-7">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold">{subject.name}</h3>
                        <p className="mt-1 text-[10px]">
                          {subject.strength && (
                            <span className={
                              subject.strength.toLowerCase() === "strong"
                                ? "text-accent-mint"
                                : subject.strength.toLowerCase() === "mediocre"
                                  ? "text-accent-lime"
                                  : "text-status-red-text"
                            }>
                              {subject.strength.charAt(0).toUpperCase() + subject.strength.slice(1)}
                            </span>
                          )}
                          {subject.strength && subject.goal_percentage !== null ? " | " : ""}
                          <span className="text-text-muted">
                            {subject.goal_percentage !== null
                              ? `Target ${subject.goal_percentage}%`
                              : "No target set"}
                          </span>
                        </p>
                      </div>
                      <p className="text-xs text-text-muted">
                        {hasTaskData
                          ? `${subject.completed}/${subject.total} tasks completed`
                          : "Task data unavailable"}
                      </p>
                    </div>

                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-bg-surface">
                      <div
                        className="h-full rounded-full bg-accent-mint"
                        style={{ width: `${subject.percentage}%` }}
                      />
                    </div>
                    <p className="mt-2 text-right text-[10px] font-bold text-accent-mint">
                      {hasTaskData ? `${subject.percentage}% completed` : "â€”"}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-bold">No subjects added yet</p>
                <p className="mt-2 text-xs text-text-muted">
                  Add subjects to see your learning progress here.
                </p>
                <Link
                  href="/subjects"
                  className="mt-4 inline-flex rounded-lg bg-accent-mint px-4 py-2 text-xs font-bold text-text-dark"
                >
                  Add a subject
                </Link>
              </div>
            )}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-text-muted">
            <span>Keep showing up. Progress follows consistency.</span>
            <Link href="/study" className="font-bold text-accent-mint hover:underline">
              Start a study session â†’
            </Link>
          </div>
        </main>
      </div>
    </div>
  );
}
