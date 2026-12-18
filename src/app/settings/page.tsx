import { LayoutDashboard, BookOpen, CalendarDays, Library, ChartNoAxesColumnIncreasing, Trophy, Sparkles, Settings } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import AccountActions from "./account-actions";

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

export default async function SettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  const displayName =
    profile?.display_name ||
    user.user_metadata?.full_name ||
    user.email?.split("@")[0] ||
    "Student";

  const educationLevel = profile?.education_level || "high_school";
  const timezone = profile?.timezone || "Asia/Dhaka";
  const dailyGoal = profile?.daily_goal_minutes ?? 60;

  async function updateAccount(formData: FormData) {
    "use server";

    const name = String(formData.get("display_name") || "").trim();

    if (!name || name.length > 100) {
      throw new Error("Please enter a valid display name.");
    }

    const client = await createClient();
    const { data: { user: currentUser }, error: authError } = await client.auth.getUser();

    if (authError || !currentUser) redirect("/login");

    const { error: saveError } = await client
      .from("profiles")
      .upsert({
        user_id: currentUser.id,
        display_name: name,
      }, { onConflict: "user_id" });

    if (saveError) {
      throw new Error("Could not save your profile: " + saveError.message);
    }

    revalidatePath("/settings");
    revalidatePath("/dashboard");
  }

  async function updatePreferences(formData: FormData) {
    "use server";

    const goal = Number(formData.get("daily_goal_minutes"));
    const newTimezone = String(formData.get("timezone") || "").trim();

    if (
      !Number.isInteger(goal) ||
      goal < 15 ||
      goal > 600 ||
      !newTimezone ||
      newTimezone.length > 100
    ) return;

    const client = await createClient();
    const { data: { user: currentUser } } = await client.auth.getUser();

    if (!currentUser) redirect("/login");

    await client
      .from("profiles")
      .update({
        daily_goal_minutes: goal,
        timezone: newTimezone,
      })
      .eq("user_id", currentUser.id);

    revalidatePath("/settings");
    revalidatePath("/dashboard");
  }

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  const cardClass =
    "rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-lg sm:p-6";

  const fieldClass =
    "w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2.5 text-xs text-text-primary outline-none transition focus:border-accent-mint focus-visible:outline-none focus-visible:outline-offset-0";

  return (
    <div className="min-h-screen flex bg-bg-canvas text-text-primary">
      {/* Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-bg-surface border-r border-border-subtle">
        <Link
          href="/dashboard"
          className="flex h-20 items-center gap-2 border-b border-border-subtle px-7 text-2xl font-black tracking-tight"
        >
          <span className="text-accent-mint">✳</span>
          afterclass.
        </Link>

        <div className="px-5 pt-8">
          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-text-muted">
            Workspace
          </p>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = item.href === "/settings";

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-3 text-sm transition-colors ${
                    active
                      ? "border-border-subtle bg-bg-olive font-bold text-accent-mint"
                      : "border-transparent text-text-muted hover:bg-bg-olive hover:text-text-primary"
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

      {/* Main area */}
      <div className="flex-1 min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-border-subtle bg-bg-surface/80 px-5 sm:px-8">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-text-muted">
            Preferences
          </p>

          <div className="flex items-center gap-4">
            <Link
              href="/ai-helper"
              className="rounded-lg border border-border-subtle bg-bg-olive px-4 py-2 text-xs font-bold text-accent-mint transition hover:border-accent-mint"
            >
              ✧ Ask AI
            </Link>
            <span className="hidden text-[10px] font-bold uppercase tracking-widest text-text-muted sm:block">
              {today}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] space-y-6 p-5 sm:p-8">
          {/* Page heading */}
          <section>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-accent-mint">
              Preferences
            </p>
            <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
              Settings
            </h1>
            <p className="mt-2 text-sm text-text-muted">
              Make your workspace work the way you study.
            </p>
          </section>

          {/* Account and study preferences */}
          <section className="grid gap-5 lg:grid-cols-2">
            <article className={cardClass}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold">Account and profile</h2>
                <span className="rounded-md bg-bg-olive px-3 py-1.5 text-[10px] font-bold text-accent-mint">
                  Profile
                </span>
              </div>

              <div className="divide-y divide-border-subtle">
                <div className="py-3">
                  <p className="text-[10px] font-bold text-text-muted">Display name</p>
                  <p className="mt-1 text-xs">{displayName}</p>
                </div>
                <div className="py-3">
                  <p className="text-[10px] font-bold text-text-muted">Email</p>
                  <p className="mt-1 text-xs">{user.email || "Not available"}</p>
                </div>
                <div className="py-3">
                  <p className="text-[10px] font-bold text-text-muted">Education level</p>
                  <p className="mt-1 text-xs">
                    {educationLevel === "high_school" ? "High school" : "University"}
                  </p>
                </div>
              </div>

              <details className="group mt-4 border-t border-border-subtle pt-4">
                <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-bold text-accent-mint">
                  Edit account
                  <span className="rounded-md border border-border-subtle px-3 py-1.5 transition group-open:bg-bg-olive">
                    Edit
                  </span>
                </summary>

                <form action={updateAccount} className="mt-4 space-y-3">
                  <label className="block space-y-1.5 text-[10px] font-bold text-text-muted">
                    Display name
                    <input
                      name="display_name"
                      defaultValue={profile?.display_name || displayName}
                      maxLength={100}
                      required
                      className={fieldClass}
                    />
                  </label>


                  <button
                    type="submit"
                    className="w-full rounded-lg bg-accent-mint px-4 py-2.5 text-xs font-bold text-text-dark transition hover:bg-[#BDE8D7]"
                  >
                    Save changes
                  </button>
                </form>
              </details>
            </article>

            <article className={cardClass}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold">Study preferences</h2>
                <span className="rounded-md bg-bg-olive px-3 py-1.5 text-[10px] font-bold text-accent-mint">
                  Preferences
                </span>
              </div>

              <form action={updatePreferences}>
                <div className="divide-y divide-border-subtle">
                  <div className="py-3">
                    <label htmlFor="daily_goal_minutes" className="text-[10px] font-bold text-text-muted">
                      Daily study goal
                    </label>
                    <div className="mt-1 flex items-center gap-2">
                      <input
                        id="daily_goal_minutes"
                        name="daily_goal_minutes"
                        type="number"
                        min="15"
                        max="600"
                        defaultValue={dailyGoal}
                        required
                        className="w-24 rounded-md border border-border-subtle bg-bg-surface px-2 py-1.5 text-xs outline-none focus:border-accent-mint"
                      />
                      <span className="text-xs text-text-muted">minutes</span>
                    </div>
                  </div>

                  <div className="py-3">
                    <p className="text-[10px] font-bold text-text-muted">Focus length</p>
                    <p className="mt-1 text-xs">25 minutes · Default study timer</p>
                  </div>

                  <div className="py-3">
                    <p className="text-[10px] font-bold text-text-muted">Short break</p>
                    <p className="mt-1 text-xs">5 minutes</p>
                  </div>

                  <div className="py-3">
                    <p className="text-[10px] font-bold text-text-muted">Long break</p>
                    <p className="mt-1 text-xs">15 minutes after 4 sessions</p>
                  </div>

                  <div className="py-3">
                    <label htmlFor="timezone" className="text-[10px] font-bold text-text-muted">
                      Time zone
                    </label>
                    <input
                      id="timezone"
                      name="timezone"
                      defaultValue={timezone}
                      maxLength={100}
                      required
                      className={`${fieldClass} mt-1`}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="mt-4 w-full rounded-lg bg-accent-mint px-4 py-2.5 text-xs font-bold text-text-dark transition hover:bg-[#BDE8D7]"
                >
                  Save preferences
                </button>
              </form>
            </article>
          </section>

          {/* Connections and privacy */}
          <section className="grid gap-5 lg:grid-cols-2">
            <article className={cardClass}>
              <h2 className="text-base font-bold">Connections</h2>

              <div className="mt-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold">Google Classroom / Calendar</p>
                  <p className="mt-1 text-[10px] leading-5 text-text-muted">
                    Connect your Google account to enable calendar and classroom features.
                  </p>
                </div>
                <span className="shrink-0 rounded-md border border-border-subtle px-3 py-2 text-[10px] font-bold text-text-muted">
                  Not connected
                </span>
              </div>

              <p className="mt-4 border-t border-border-subtle pt-4 text-[10px] leading-5 text-text-muted">
                Google integration is not available yet. You can continue using AfterClass without it.
              </p>
            </article>

            <article className={cardClass}>
              <h2 className="text-base font-bold">Data and privacy</h2>

              <div className="mt-4 border-b border-border-subtle pb-4">
                <p className="text-xs font-bold">Export study data</p>
                <p className="mt-1 text-[10px] leading-5 text-text-muted">
                  Download a copy of your subjects, goals and study records.
                </p>
                <span className="mt-2 inline-block rounded-md border border-border-subtle px-3 py-1.5 text-[10px] font-bold text-text-muted">
                  Coming soon
                </span>
              </div>

              <div className="pt-4">
                <p className="text-xs font-bold">Account actions</p>
                <p className="mt-1 mb-4 text-[10px] leading-5 text-text-muted">
                  Manage your account session or permanently remove your account.
                </p>
                <AccountActions />
              </div>
            </article>
          </section>
        </main>
      </div>
    </div>
  );
}



