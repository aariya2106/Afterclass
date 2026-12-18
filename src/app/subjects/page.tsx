import { LayoutDashboard, BookOpen, CalendarDays, Library, ChartNoAxesColumnIncreasing, Trophy, Sparkles, Settings } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import DeleteSubjectButton from "./delete-subject-button";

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

const FILTERS = [
  { label: "All", value: "all" },
  { label: "Weak", value: "weak" },
  { label: "Mediocre", value: "mediocre" },
  { label: "Strong", value: "strong" },
];

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function statusLabel(status: string) {
  switch (status) {
    case "completed": return "Ready";
    case "processing": return "Processing";
    case "failed": return "Failed";
    default: return "Pending";
  }
}

export default async function SubjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ strength?: string }>;
}) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) redirect("/login");

  const params = await searchParams;
  const activeFilter = FILTERS.some((f) => f.value === params.strength)
    ? params.strength!
    : "all";

  async function addSubject(formData: FormData) {
    "use server";

    const name = String(formData.get("name") || "").trim();
    const strength = String(formData.get("strength") || "mediocre");
    const goalValue = String(formData.get("goal") || "").trim();
    const goal = goalValue === "" ? null : Number(goalValue);

    if (
      !name ||
      name.length > 100 ||
      !["weak", "mediocre", "strong"].includes(strength) ||
      (goal !== null && (!Number.isFinite(goal) || goal < 0 || goal > 100))
    ) {
      return;
    }

    const client = await createClient();
    const { data: { user: currentUser } } = await client.auth.getUser();

    if (!currentUser) redirect("/login");

    const { error } = await client.from("subjects").insert({
      user_id: currentUser.id,
      name,
      color: "#A9DCC8",
      strength,
      goal_percentage: goal,
    });

    if (!error) {
      revalidatePath("/subjects");
      revalidatePath("/dashboard");
    }
  }

  const [
    profileRes,
    subjectsRes,
    filesRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, nickname")
      .eq("user_id", user.id)
      .maybeSingle(),

    supabase
      .from("subjects")
      .select("id, name, color, strength, goal_percentage, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),

    supabase
      .from("files")
      .select("id, subject_id, original_name, processing_status, size_bytes, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const subjects = subjectsRes.data ?? [];
  const files = filesRes.data ?? [];

  const displayName =
    profileRes.data?.nickname ||
    profileRes.data?.display_name ||
    user.user_metadata?.full_name ||
    user.email?.split("@")[0] ||
    "Student";

  const filteredSubjects = activeFilter === "all"
    ? subjects
    : subjects.filter((subject) => subject.strength === activeFilter);

  const totalFiles = files.length;
  const readyFiles = files.filter(
    (file) => file.processing_status === "completed"
  ).length;

  const strengthLabel = (strength: string | null) => {
    if (strength === "weak") return "Weak";
    if (strength === "strong") return "Strong";
    return "Mediocre";
  };

  const strengthColor = (strength: string | null) => {
    if (strength === "weak") return "text-status-red-text";
    if (strength === "strong") return "text-[#B9F58C]";
    return "text-accent-lime";
  };

  return (
    <div className="min-h-screen flex bg-bg-canvas text-text-primary">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border-subtle bg-bg-surface lg:flex">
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
              const active = item.href === "/subjects";

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${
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

      <main className="min-w-0 flex-1">
        <header className="flex h-16 items-center justify-between border-b border-border-subtle bg-bg-surface/80 px-5 sm:px-9">
          <div className="text-xs text-text-muted">
            WORKSPACE <span className="mx-2">/</span>
            <span className="font-bold text-accent-mint">SUBJECTS</span>
          </div>
          <Link
            href="/study"
            className="rounded-xl border border-border-subtle px-4 py-2 text-xs font-bold transition hover:border-accent-mint hover:text-accent-mint"
          >
            {"\u2727"} Ask AI
          </Link>
        </header>

        <div className="mx-auto w-full max-w-[1320px] space-y-8 p-5 sm:p-8">
          <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-accent-mint">
                Resource library
              </p>
              <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
                Subjects
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-text-muted">
                Your notes, flashcards, grades and goals by subject.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <DeleteSubjectButton subjects={subjects ?? []} />
              <details className="group relative">
              <summary className="list-none cursor-pointer rounded-xl bg-accent-mint px-5 py-3 text-sm font-bold text-text-dark shadow-md transition hover:bg-[#BDE8D7]">
                + Add subject
              </summary>

              <form
                action={addSubject}
                className="absolute right-0 z-30 mt-3 w-[min(88vw,340px)] space-y-4 rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-2xl"
              >
                <div>
                  <h2 className="text-lg font-bold">New subject</h2>
                  <p className="mt-1 text-xs text-text-muted">
                    Add a subject to your workspace.
                  </p>
                </div>

                <label className="block space-y-2 text-xs font-bold text-text-muted">
                  Subject name
                  <input
                    name="name"
                    required
                    maxLength={100}
                    placeholder="e.g. Mathematics"
                    className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-3 text-sm text-text-primary outline-none focus:border-accent-mint"
                  />
                </label>

                <label className="block space-y-2 text-xs font-bold text-text-muted">
                  Current strength
                  <select
                    name="strength"
                    defaultValue="mediocre"
                    className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-3 text-sm text-text-primary outline-none focus:border-accent-mint"
                  >
                    <option value="weak">Weak</option>
                    <option value="mediocre">Mediocre</option>
                    <option value="strong">Strong</option>
                  </select>
                </label>

                <label className="block space-y-2 text-xs font-bold text-text-muted">
                  Target grade (%)
                  <input
                    name="goal"
                    type="number"
                    min="0"
                    max="100"
                    placeholder="e.g. 85"
                    className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-3 text-sm text-text-primary outline-none focus:border-accent-mint"
                  />
                </label>

                <button
                  type="submit"
                  className="w-full rounded-lg bg-accent-mint px-4 py-3 text-sm font-bold text-text-dark transition hover:bg-[#BDE8D7]"
                >
                  Create subject
                </button>
              </form>
              </details>
            </div>
          </section>

          <section className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {FILTERS.map((filter) => (
                <Link
                  key={filter.value}
                  href={
                    filter.value === "all"
                      ? "/subjects"
                      : `/subjects?strength=${filter.value}`
                  }
                  className={`rounded-lg border px-4 py-2 text-xs font-bold transition ${
                    activeFilter === filter.value
                      ? "border-accent-mint bg-accent-mint text-text-dark"
                      : "border-border-subtle bg-bg-surface text-text-muted hover:border-accent-mint hover:text-text-primary"
                  }`}
                >
                  {filter.label}
                </Link>
              ))}
            </div>

            <p className="text-xs text-text-muted">
              {filteredSubjects.length} of {subjects.length} subjects
            </p>
          </section>

          {filteredSubjects.length > 0 ? (
            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredSubjects.map((subject, index) => {
                const subjectFiles = files.filter(
                  (file) => file.subject_id === subject.id
                );
                const subjectReady = subjectFiles.filter(
                  (file) => file.processing_status === "completed"
                ).length;

                return (
                  <article
                    key={subject.id}
                    className="group rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-lg transition duration-200 hover:-translate-y-1 hover:border-accent-mint/60"
                  >
                    <div className="mb-5 flex items-start justify-between">
                      <div>
                        <p className={`text-[9px] font-bold uppercase tracking-[0.16em] ${strengthColor(subject.strength)}`}>
                          {strengthLabel(subject.strength)} subject
                        </p>
                        <div
                          className="mt-3 h-1 w-16 rounded-full"
                          style={{ backgroundColor: subject.color || "#A9DCC8" }}
                        />
                      </div>
                      <span className="font-serif text-3xl font-bold text-accent-mint/80">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                    </div>

                    <h2 className="text-xl font-bold">{subject.name}</h2>

                    <p className="mt-2 text-xs text-text-muted">
                      {subjectFiles.length}{" "}
                      {subjectFiles.length === 1 ? "file" : "files"} in library
                    </p>

                    <div className="mt-5 border-t border-border-subtle pt-4">
                      <div className="mb-2 flex justify-between text-[10px] font-bold uppercase tracking-wider text-text-muted">
                        <span>Strength</span>
                        <span>Target grade</span>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span className={`text-sm font-bold ${strengthColor(subject.strength)}`}>
                          {strengthLabel(subject.strength)}
                        </span>
                        <span className="font-serif text-2xl font-bold text-text-primary">
                          {subject.goal_percentage !== null
                            ? `${Number(subject.goal_percentage)}%`
                            : "Not set"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between text-[11px] text-text-muted">
                      <span>{subjectReady} materials ready</span>
                      <span>{subjectFiles.length - subjectReady} pending</span>
                    </div>

                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-bg-surface">
                      <div
                        className="h-full rounded-full bg-accent-mint"
                        style={{
                          width: subjectFiles.length
                            ? `${(subjectReady / subjectFiles.length) * 100}%`
                            : "0%",
                        }}
                      />
                    </div>

                    <Link
                      href={`/subjects/${subject.id}`}
                      className="mt-5 inline-flex items-center gap-2 rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-xs font-bold text-text-primary transition hover:border-accent-mint hover:text-accent-mint"
                    >
                      Open subject
                    </Link>
                  </article>
                );
              })}
            </section>
          ) : (
            <section className="rounded-2xl border border-dashed border-border-subtle bg-bg-surface/60 px-6 py-16 text-center">
              <p className="text-3xl text-accent-mint">\u25c7</p>
              <h2 className="mt-4 text-xl font-bold">
                {subjects.length ? "No subjects in this category" : "Your library starts here"}
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-text-muted">
                {subjects.length
                  ? "Try another strength filter to see your subjects."
                  : "Add your first subject to organize your notes and study materials."}
              </p>
            </section>
          )}

          <section className="overflow-hidden rounded-2xl border border-border-subtle bg-bg-card shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-5 py-5 sm:px-7">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-accent-mint">
                  Your collection
                </p>
                <h2 className="mt-1 text-xl font-bold">Recent materials</h2>
                <p className="mt-1 text-xs text-text-muted">
                  {totalFiles} total materials Â· {readyFiles} ready
                </p>
              </div>
              <Link
                href="/study"
                className="rounded-lg border border-border-subtle px-4 py-2 text-xs font-bold text-text-primary transition hover:border-accent-mint hover:text-accent-mint"
              >
                Study 
              </Link>
            </div>

            {files.length > 0 ? (
              <div className="divide-y divide-border-subtle">
                {files.slice(0, 8).map((file) => {
                  const subject = subjects.find(
                    (item) => item.id === file.subject_id
                  );

                  const status = file.processing_status;
                  const statusStyle =
                    status === "completed"
                      ? "bg-accent-mint/15 text-accent-mint"
                      : status === "failed"
                        ? "bg-status-red-bg text-status-red-text"
                        : "bg-accent-lime/15 text-accent-lime";

                  return (
                    <div
                      key={file.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition hover:bg-bg-surface/60 sm:px-7"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-bg-surface text-lg text-accent-mint">
                          â–¤
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">
                            {file.original_name}
                          </p>
                          <p className="mt-1 text-[10px] text-text-muted">
                            {subject?.name || "Unknown subject"} Â· {formatSize(Number(file.size_bytes))}
                          </p>
                        </div>
                      </div>

                      <span className={`rounded-md px-3 py-1.5 text-[10px] font-bold ${statusStyle}`}>
                        {statusLabel(status)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-bold">No materials uploaded yet</p>
                <p className="mt-2 text-xs text-text-muted">
                  Your uploaded notes and files will appear here.
                </p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}





