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

type Subject = {
  id: string;
  name: string;
  color?: string | null;
  strength?: string | null;
  goal_percentage?: number | null;
};

type Task = {
  id: string;
  title: string;
  subject_id?: string | null;
  due_date?: string | null;
  estimate?: number | null;
  status?: string | null;
};

type Deadline = {
  id: string;
  title: string;
  type?: string | null;
  due_time?: string | null;
  subject_id?: string | null;
};

type ActivityDay = {
  date: string;
  app_opened?: boolean | null;
  tasks?: number | null;
  study_minutes?: number | null;
  cards?: number | null;
};

function urgency(date?: string | null) {
  if (!date) return { score: 0, label: "No due date", tone: "normal" as const };

  const due = new Date(date);
  if (Number.isNaN(due.getTime())) {
    return { score: 0, label: "No due date", tone: "normal" as const };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);

  const days = Math.round((due.getTime() - today.getTime()) / 86400000);

  if (days < 0) return { score: 1, label: "Overdue", tone: "overdue" as const };
  if (days === 0) return { score: 1, label: "Due today", tone: "urgent" as const };

  return {
    score: Math.max(0, 1 - days / 14),
    label: `${days} ${days === 1 ? "day" : "days"} left`,
    tone: days <= 5 ? "urgent" as const : "normal" as const,
  };
}

function weakness(strength?: string | null) {
  switch ((strength || "").toLowerCase()) {
    case "weak": return 1;
    case "strong": return 0;
    default: return 0.5;
  }
}

function activityColor(points: number) {
  if (points >= 12) return "bg-accent-lime";
  if (points >= 6) return "bg-[#6FAF99]";
  if (points >= 2) return "bg-[#407D6C]";
  if (points >= 1) return "bg-[#294F45]";
  return "bg-bg-surface";
}

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) redirect("/login");

  // Subjects and profiles exist in the current database.
  // The other queries safely return empty data until their tables are created.
  const [
    profileRes,
    subjectsRes,
    tasksRes,
    deadlinesRes,
    activityRes,
    quotesRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle(),

    supabase
      .from("subjects")
      .select("id, name, color")
      .eq("user_id", user.id),

    supabase
      .from("tasks")
      .select("id, title, subject_id, due_date, estimate, status")
      .eq("user_id", user.id),

    supabase
      .from("deadlines")
      .select("id, title, type, due_time, subject_id")
      .eq("user_id", user.id),

    supabase
      .from("activity_days")
      .select("date, app_opened, tasks, study_minutes, cards")
      .eq("user_id", user.id)
      .order("date", { ascending: false })
      .limit(132),

    supabase.from("quotes").select("text, author").limit(50),
  ]);

  const profile = profileRes.data;
  const subjects: Subject[] = subjectsRes.data ?? [];
  const tasks: Task[] = tasksRes.data ?? [];
  const deadlines: Deadline[] = deadlinesRes.data ?? [];
  const activity: ActivityDay[] = activityRes.data ?? [];
  const quotes = quotesRes.data ?? [];

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const displayName =
    profile?.display_name ||
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split("@")[0] ||
    "Student";

  const firstName = String(displayName).trim().split(/\s+/)[0] || "Student";

  const rankedTasks = tasks
    .filter((task) => (task.status || "").toLowerCase() !== "done")
    .map((task) => {
      const subject = task.subject_id
        ? subjectMap.get(task.subject_id)
        : undefined;

      const due = urgency(task.due_date);
      const weak = weakness(subject?.strength);
      const goal = subject?.goal_percentage ?? 80;
      const gradeGap = Math.max(0, Math.min(1, (goal - 70) / 20));
      const score = Math.round(
        50 * due.score + 30 * weak + 20 * gradeGap
      );

      const reasons = [];
      if (due.label !== "No due date") reasons.push(due.label.toLowerCase());

      return {
        task,
        score,
        reason: reasons.length
          ? `Prioritized because of ${reasons.join(" and ")}.`
          : "Your highest-priority open task.",
      };
    })
    .sort((a, b) => b.score - a.score);

  const topPriority = rankedTasks[0] ?? null;

  const today = new Date();
  const todayString = today.toISOString().slice(0, 10);

  const todayTasks = tasks.filter((task) =>
    task.due_date
      ? task.due_date.slice(0, 10) === todayString
      : true
  );

  const visibleTasks = (todayTasks.length ? todayTasks : tasks).slice(0, 5);
  const completedCount = visibleTasks.filter((task) => task.status === "done").length;

  const pointsByDate = new Map<string, number>();

  for (const day of activity) {
    const points =
      (day.app_opened ? 1 : 0) +
      Math.min(day.tasks ?? 0, 5) * 2 +
      Math.floor((day.study_minutes ?? 0) / 10) +
      Math.floor((day.cards ?? 0) / 10);

    pointsByDate.set(day.date.slice(0, 10), points);
  }

  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  for (let i = 0; i < 365; i++) {
    const key = cursor.toISOString().slice(0, 10);
    const points = pointsByDate.get(key) ?? 0;

    if (points > 0) {
      streak++;
    } else if (i > 0) {
      break;
    }

    cursor.setDate(cursor.getDate() - 1);
  }

  const gridStart = new Date();
  gridStart.setDate(gridStart.getDate() - 131);

  const gridCells = Array.from({ length: 132 }, (_, i) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + i);
    const key = date.toISOString().slice(0, 10);

    return {
      date: key,
      points: pointsByDate.get(key) ?? 0,
    };
  });

  const quoteIndex = Math.floor(Date.now() / 86400000);
  const quote = quotes.length
    ? quotes[quoteIndex % quotes.length]
    : { text: "Start with the next small thing.", author: null };

  const formattedDeadlines = deadlines
    .map((deadline) => {
      const subject = deadline.subject_id
        ? subjectMap.get(deadline.subject_id)
        : undefined;

      const due = urgency(deadline.due_time);

      return {
        ...deadline,
        subjectName: subject?.name ?? "",
        badge: due.label,
        tone: due.tone,
        sortTime: deadline.due_time
          ? new Date(deadline.due_time).getTime()
          : Number.MAX_SAFE_INTEGER,
      };
    })
    .sort((a, b) => a.sortTime - b.sortTime);

  const dateLabel = today.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="min-h-screen flex bg-bg-canvas text-text-primary">
      {/* Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-bg-surface border-r border-border-subtle">
        <Link
          href="/dashboard"
          aria-label="AfterClass home"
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
            {NAV_ITEMS.map((item, index) => (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors ${
                  index === 0
                    ? "border border-accent-mint/20 bg-[#A9DCC8]/10 font-bold text-accent-mint"
                    : "text-text-muted hover:bg-bg-card hover:text-text-primary"
                }`}
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                  <item.icon size={18} strokeWidth={1.7} />
                </span>
                {item.label}
              </Link>
            ))}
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

      {/* Main area */}
      <div className="flex-1 min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-border-subtle bg-bg-surface/80 px-5 sm:px-8">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-text-muted">
            Your study space
          </p>

          <div className="flex items-center gap-4">
            <Link
              href="/ai-helper"
              className="rounded-lg border border-accent-lime/30 bg-bg-olive px-4 py-2 text-xs font-bold text-accent-lime transition hover:bg-accent-lime hover:text-text-dark"
            >
              Ask AI
            </Link>
            <span className="hidden text-[10px] font-bold uppercase tracking-widest text-text-muted sm:block">
              {today.toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] space-y-7 p-5 sm:p-8">
          {/* Greeting */}
          <section className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-accent-lime">
                {dateLabel}
              </p>
              <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                Let's get to work,
                <br className="hidden sm:block" /> {firstName}.
              </h1>
              <p className="mt-3 text-sm text-text-muted">
                A little progress every day adds up.
              </p>
            </div>

            <Link
              href="/study"
              className="rounded-xl bg-accent-lime px-5 py-3 text-sm font-bold text-text-dark shadow-lg transition hover:bg-[#BDE8D7]"
            >
              Start studying
            </Link>
          </section>

          {/* Priority banner */}
          <section className="relative overflow-hidden rounded-3xl bg-accent-mint p-6 text-text-dark shadow-[0_18px_45px_rgba(0,0,0,0.18)] sm:p-9">
            <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border-[35px] border-text-dark/5" />
            <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
              <div className="max-w-2xl">
                <p className="mb-4 text-[10px] font-black uppercase tracking-[0.2em] text-text-dark/70">
                  Study this next
                </p>
                <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
                  {topPriority?.task.title ?? "Your next chapter starts here."}
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-text-dark/80">
                  {topPriority?.reason ??
                    (subjects.length
                      ? `You have ${subjects.length} subjects set up. Add a study task to see your next priority here.`
                      : "Set up your subjects and create your first study task to get started.")}
                </p>
                <Link
                  href={topPriority ? "/study" : "/onboarding"}
                  className="mt-6 inline-flex rounded-lg bg-bg-canvas px-4 py-2.5 text-xs font-bold text-text-primary transition hover:bg-bg-surface"
                >
                  {topPriority ? "View study task" : "Set up workspace"}
                </Link>
              </div>

              <div className="shrink-0 sm:text-right">
                <p className="text-5xl font-black tracking-tighter sm:text-6xl">
                  {topPriority ? `${topPriority.score} mins` : "--"}
                </p>
                <p className="mt-1 text-[10px] font-black uppercase tracking-[0.18em] text-text-dark/70">
                  Priority / 100
                </p>
              </div>
            </div>
          </section>

          {/* Deadlines and tasks */}
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-lg sm:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">
                    Keep an eye on
                  </p>
                  <h2 className="mt-1 text-lg font-bold">Upcoming deadlines</h2>
                </div>
                <Link
                  href="/calendar"
                  className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-[11px] font-semibold text-text-muted hover:text-text-primary"
                >
                  Calendar
                </Link>
              </div>

              {formattedDeadlines.length ? (
                <ul className="divide-y divide-border-subtle">
                  {formattedDeadlines.slice(0, 5).map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 py-4 first:pt-1">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{item.title}</p>
                        <p className="mt-1 text-xs text-text-muted">
                          {[item.subjectName, item.type].filter(Boolean).join(" - ") || "Deadline"}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-extrabold ${
                        item.tone === "normal"
                          ? "border border-border-subtle bg-bg-surface text-text-muted"
                          : "bg-[#593B35] text-[#F0B9A9]"
                      }`}>
                        {item.badge}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rounded-xl border border-dashed border-border-subtle bg-bg-surface/60 px-4 py-8 text-center">
                  <p className="text-2xl"></p>
                  <p className="mt-3 text-sm font-semibold">No deadlines yet</p>
                  <p className="mt-1 text-xs text-text-muted">
                    Your upcoming deadlines will appear here.
                  </p>
                </div>
              )}
            </section>

            <section className="flex flex-col rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-lg sm:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">
                    Make today count
                  </p>
                  <h2 className="mt-1 text-lg font-bold">Today's tasks</h2>
                </div>
                <Link
                  href="/study"
                  className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-xs font-extrabold text-text-muted hover:text-text-primary"
                >
                  Study
                </Link>
              </div>

              {visibleTasks.length ? (
                <ul className="flex-1 divide-y divide-border-subtle">
                  {visibleTasks.map((task) => {
                    const subject = task.subject_id
                      ? subjectMap.get(task.subject_id)
                      : undefined;

                    const done = (task.status || "").toLowerCase() === "done";

                    return (
                      <li
                        key={task.id}
                        className="flex items-center justify-between gap-3 py-4 first:pt-1"
                      >
                        <div className="min-w-0">
                          <p className={`truncate text-sm font-semibold ${done ? "text-text-muted line-through" : ""}`}>
                            {task.title}
                          </p>
                          <p className="mt-1 text-xs text-text-muted">
                            {[subject?.name, task.estimate ? `${task.estimate} min` : null].filter(Boolean).join(" - ") || "Study task"}
                          </p>
                        </div>

                        <span
                          className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-extrabold ${
                            done
                              ? "bg-[#A9DCC8]/15 text-accent-mint"
                              : "border border-border-subtle bg-bg-surface text-text-muted"
                          }`}
                        >
                          {done ? "Done" : task.status || "To do"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="flex-1 rounded-xl border border-dashed border-border-subtle bg-bg-surface/60 px-4 py-8 text-center">
                  <p className="text-2xl"></p>
                  <p className="mt-3 text-sm font-semibold">Nothing on your list yet</p>
                  <p className="mt-1 text-xs text-text-muted">
                    Add a task to start organizing your study sessions.
                  </p>
                </div>
              )}

              <p className="mt-5 border-t border-border-subtle pt-4 text-xs text-text-muted">
                {completedCount} of {visibleTasks.length} tasks completed
              </p>
            </section>
          </div>

          {/* Activity and reminder */}
          <div className="grid gap-5">


            <section className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-bg-olive p-6 shadow-lg sm:p-7">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-accent-lime">
                  Today's reminder
                </p>
                <div className="my-6 text-3xl text-accent-lime/70"></div>
                <blockquote className="text-xl font-bold leading-relaxed sm:text-2xl">
                  {quote.text}
                </blockquote>
                <p className="mt-4 text-xs text-text-muted">
                  - {quote.author}
                </p>
              </div>
              <p className="mt-8 border-t border-border-subtle pt-4 text-[10px] text-text-muted">
                A little reminder for your day.
              </p>
            </section>
          </div>

          <footer className="border-t border-border-subtle py-5 text-center text-[10px] text-text-muted">
            AFTERCLASS - YOUR SPACE TO LEARN AND GROW
          </footer>
        </main>
      </div>
    </div>
  );
}







