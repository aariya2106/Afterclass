import Link from "next/link";
import {
  BookOpen,
  CalendarClock,
  FolderOpen,
  Sparkles,
  Timer,
  TrendingUp,
  ArrowUpRight,
  Check,
} from "lucide-react";

const steps = [
  {
    number: "01",
    title: "Add subjects & materials",
    description: "Drop in your PDFs, lecture slides, DOCX, or TXT notes under Notes, Past papers, and Assignments.",
  },
  {
    number: "02",
    title: "Track deadlines & tasks",
    description: "Set due dates once. AfterClass ranks what matters most using urgency, weak subjects, and target grades.",
  },
  {
    number: "03",
    title: "Plan, focus & recall",
    description: "Ask the AI helper to build your session, start the background timer, and review generated flashcards.",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#FFF3B8] text-[#0E2E2A] selection:bg-[#216E69] selection:text-[#FFFDF5]">
      {/* Navigation */}
      <header className="sticky top-0 z-20 border-b-2 border-[#0E2E2A] bg-[#FFF6CA]/95 backdrop-blur-sm">
        <nav className="mx-auto flex max-w-[1200px] items-center justify-between px-6 py-4 sm:px-10">
          <Link
            href="/"
            className="flex items-center gap-2 text-xl font-black tracking-tight text-[#0E2E2A]"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border-2 border-[#0E2E2A] bg-[#216E69] text-sm text-[#FFF3B8]">
              ✳
            </span>
            afterclass.
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg border-2 border-[#0E2E2A] bg-[#FFF6CA] px-4 py-2 text-xs font-bold text-[#0E2E2A] transition hover:bg-[#E6F4F1]"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1 rounded-lg border-2 border-[#0E2E2A] bg-[#216E69] px-4 py-2 text-xs font-bold text-[#FFFDF5] shadow-[3px_3px_0_#0E2E2A] transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[#195955] hover:shadow-[4px_4px_0_#0E2E2A]"
            >
              Sign up
              <ArrowUpRight size={14} strokeWidth={2.5} />
            </Link>
          </div>
        </nav>
      </header>

      <div className="mx-auto max-w-[1200px] px-6 sm:px-10">
        {/* Hero */}
        <section className="grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-[#0E2E2A] bg-[#E6F4F1] px-3.5 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-[#1A625C]">
              <Sparkles size={12} strokeWidth={2.5} />
              Your AI-backed study desk
            </span>

            <h1 className="mt-6 text-5xl font-black leading-[1.05] tracking-tight text-[#0E2E2A] sm:text-6xl lg:text-[64px]">
              Stop guessing
              <br />
              what to{" "}
              <span className="relative inline-block">
                <span className="relative z-10">study next.</span>
                <span
                  aria-hidden="true"
                  className="absolute right-0 bottom-1 left-0 -z-0 h-4 bg-[#6BB3A7]/65 sm:bottom-2 sm:h-5"
                />
              </span>
            </h1>

            <p className="mt-6 max-w-[490px] text-sm leading-7 text-[#2F544E] sm:text-base sm:leading-8">
              All your deadlines, subjects, and study materials in one calm
              workspace — with built-in AI to plan your sessions and turn your
              notes into flashcards.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-xl border-2 border-[#0E2E2A] bg-[#216E69] px-6 py-3.5 text-sm font-bold text-[#FFFDF5] shadow-[4px_4px_0_#0E2E2A] transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[#195955] hover:shadow-[6px_6px_0_#0E2E2A]"
              >
                Start studying free
                <ArrowUpRight size={16} strokeWidth={2.5} />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border-2 border-[#0E2E2A] bg-[#E6F4F1] px-5 py-3.5 text-sm font-bold text-[#0E2E2A] transition hover:bg-[#CFE8E2]"
              >
                I have an account
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold text-[#1A625C]">
              <span className="inline-flex items-center gap-1.5">
                <Check size={14} strokeWidth={3} />
                AI session planner
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check size={14} strokeWidth={3} />
                Note-to-flashcard decks
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check size={14} strokeWidth={3} />
                Background focus timer
              </span>
            </div>
          </div>

          {/* Interactive-style editorial preview card */}
          <div className="relative">
            <div className="rounded-2xl border-2 border-[#0E2E2A] bg-[#216E69] p-5 text-[#FFFDF5] shadow-[8px_8px_0_#0E2E2A] sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#B8EDE9]">
                  Inside your workspace
                </p>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B8EDE9]/40 bg-[#185450] px-2.5 py-1 text-[10px] font-bold text-[#D6F7F4]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FFF3B8]" />
                  25:00 · Focusing
                </span>
              </div>

              {/* Priority Hero Mini */}
              <div className="rounded-xl border-2 border-[#0E2E2A] bg-[#E6F4F1] p-4 text-[#0E2E2A]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#1A625C]">
                      Study this next
                    </p>
                    <h2 className="mt-1 text-lg font-black leading-tight">
                      Revise cell respiration
                    </h2>
                    <p className="mt-1 text-[11px] font-semibold text-[#2F544E]">
                      Biology (weak) · Due today · 25 min
                    </p>
                  </div>
                  <div className="shrink-0 rounded-lg border-2 border-[#0E2E2A] bg-[#FFF3B8] px-3 py-1.5 text-center">
                    <p className="text-xl font-black leading-none text-[#0E2E2A]">
                      84
                    </p>
                    <p className="mt-0.5 text-[8px] font-black uppercase tracking-wider text-[#2F544E]">
                      Score
                    </p>
                  </div>
                </div>
              </div>

              {/* Deadlines + Flashcards Mini Grid */}
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border-2 border-[#0E2E2A] bg-[#FFF6CA] p-3.5 text-[#0E2E2A]">
                  <p className="text-[9px] font-black uppercase tracking-[0.16em] text-[#2F544E]">
                    Deadlines
                  </p>
                  <div className="mt-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] font-bold">
                        Lab reflection
                      </span>
                      <span className="shrink-0 rounded bg-[#C9413B] px-2 py-0.5 text-[9px] font-black text-white">
                        Overdue
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] font-bold">
                        Biology exam
                      </span>
                      <span className="shrink-0 rounded bg-[#C9413B] px-2 py-0.5 text-[9px] font-black text-white">
                        2 days
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] font-bold">
                        Calc problem set
                      </span>
                      <span className="shrink-0 rounded border border-[#246E68]/40 bg-[#E6F4F1] px-2 py-0.5 text-[9px] font-bold text-[#1A625C]">
                        8 days
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-xl border-2 border-[#0E2E2A] bg-[#6BB3A7] p-3.5 text-[#0E2E2A]">
                  <div>
                    <p className="text-[9px] font-black uppercase tracking-[0.16em] text-[#143D39]">
                      AI flashcards
                    </p>
                    <p className="mt-2 text-xs font-black leading-snug">
                      “Where does oxidative phosphorylation happen?”
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-[#0E2E2A]/20 pt-2 text-[10px] font-bold text-[#143D39]">
                    <span>From: bio-notes.pdf</span>
                    <span>12 cards</span>
                  </div>
                </div>
              </div>

              {/* Streak strip */}
              <div className="mt-3 flex items-center justify-between rounded-lg bg-[#185450] px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#D6F7F4]">
                  12-day study streak
                </p>
                <div className="flex gap-1">
                  {[
                    "bg-[#FFF3B8]",
                    "bg-[#6BB3A7]",
                    "bg-[#FFF3B8]",
                    "bg-[#D6F7F4]",
                    "bg-[#6BB3A7]",
                    "bg-[#FFF3B8]",
                    "bg-[#D6F7F4]",
                  ].map((color, idx) => (
                    <span
                      key={idx}
                      className={`h-3 w-3 rounded-[3px] border border-[#0E2E2A]/25 ${color}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Bento Grid */}
        <section className="border-t-2 border-[#0E2E2A] py-14 sm:py-16">
          <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#1A625C]">
                What&apos;s inside AfterClass
              </p>
              <h2 className="mt-2 text-3xl font-black tracking-tight text-[#0E2E2A] sm:text-4xl">
                Built around how students actually study.
              </h2>
            </div>
            <p className="max-w-sm text-xs leading-6 text-[#2F544E]">
              No scattered tabs or bloated project boards — just the tools that
              turn messy syllabi into finished sessions.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-6">
            {/* 1. AI Session Planner — large highlight */}
            <article className="flex flex-col justify-between rounded-2xl border-2 border-[#0E2E2A] bg-[#216E69] p-6 text-[#FFFDF5] shadow-[5px_5px_0_#0E2E2A] md:col-span-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#0E2E2A] bg-[#FFF3B8] text-[#0E2E2A]">
                    <Sparkles size={19} strokeWidth={2.2} />
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#B8EDE9]">
                    01 · AI helper
                  </span>
                </div>
                <h3 className="mt-5 text-2xl font-black tracking-tight text-[#FFF3B8]">
                  AI help to plan your study sessions
                </h3>
                <p className="mt-2.5 max-w-xl text-sm leading-6 text-[#D6F7F4]">
                  Tell the chatbot how much time you have. It reads your
                  deadlines, weak subjects, and uploaded notes to map out a
                  realistic plan — then adds every block straight to your to-do
                  list in one click.
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2 rounded-xl border-2 border-[#0E2E2A] bg-[#185450] p-3 text-xs">
                <span className="rounded bg-[#FFF3B8] px-2 py-0.5 font-black text-[#0E2E2A]">
                  01
                </span>
                <span className="font-bold text-[#FFFDF5]">
                  25 min · Revise cell respiration
                </span>
                <span className="ml-auto rounded bg-[#6BB3A7] px-2.5 py-1 text-[10px] font-black text-[#0E2E2A]">
                  + Add to-do
                </span>
              </div>
            </article>

            {/* 2. Flashcard generator */}
            <article className="flex flex-col justify-between rounded-2xl border-2 border-[#0E2E2A] bg-[#6BB3A7] p-6 text-[#0E2E2A] shadow-[5px_5px_0_#0E2E2A] md:col-span-2">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#0E2E2A] bg-[#FFF3B8] text-[#0E2E2A]">
                    <BookOpen size={19} strokeWidth={2.2} />
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#143D39]">
                    02
                  </span>
                </div>
                <h3 className="mt-5 text-xl font-black tracking-tight">
                  Generate flashcards from your notes
                </h3>
                <p className="mt-2.5 text-sm leading-6 text-[#143D39]">
                  Pick a subject and your uploaded PDF, slides, DOCX, or TXT
                  files. Get active-recall decks you can flip, review, and mark
                  mastered.
                </p>
              </div>
              <p className="mt-5 border-t border-[#0E2E2A]/25 pt-3 text-[11px] font-bold text-[#0E2E2A]">
                Saved right inside each subject →
              </p>
            </article>

            {/* 3. Deadlines & class calendar */}
            <article className="rounded-2xl border-2 border-[#0E2E2A] bg-[#E6F4F1] p-6 text-[#0E2E2A] shadow-[5px_5px_0_#0E2E2A] md:col-span-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#0E2E2A] bg-[#C9413B] text-white">
                  <CalendarClock size={19} strokeWidth={2.2} />
                </span>
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#2F544E]">
                  03
                </span>
              </div>
              <h3 className="mt-5 text-xl font-black tracking-tight">
                All your deadlines in one place
              </h3>
              <p className="mt-2.5 text-sm leading-6 text-[#2F544E]">
                See exams, assignments, task due dates, and weekly class blocks
                together — with bold red tags for anything overdue or urgent.
              </p>
            </article>

            {/* 4. Subjects & materials */}
            <article className="rounded-2xl border-2 border-[#0E2E2A] bg-[#E6F4F1] p-6 text-[#0E2E2A] shadow-[5px_5px_0_#0E2E2A] md:col-span-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#0E2E2A] bg-[#216E69] text-[#FFF3B8]">
                  <FolderOpen size={19} strokeWidth={2.2} />
                </span>
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#2F544E]">
                  04
                </span>
              </div>
              <h3 className="mt-5 text-xl font-black tracking-tight">
                Subjects & materials organized
              </h3>
              <p className="mt-2.5 text-sm leading-6 text-[#2F544E]">
                Keep Notes, Past papers, and Assignments neatly sorted per
                subject with target grades, strength labels, and quick file
                access.
              </p>
            </article>

            {/* 5. Background focus timer */}
            <article className="rounded-2xl border-2 border-[#0E2E2A] bg-[#FFF8D1] p-6 text-[#0E2E2A] shadow-[5px_5px_0_#0E2E2A] md:col-span-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#0E2E2A] bg-[#216E69] text-[#FFF3B8]">
                  <Timer size={19} strokeWidth={2.2} />
                </span>
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#2F544E]">
                  05
                </span>
              </div>
              <h3 className="mt-5 text-xl font-black tracking-tight">
                A timer that never stops on you
              </h3>
              <p className="mt-2.5 text-sm leading-6 text-[#2F544E]">
                Keep focusing across pages and tabs with a floating mini-timer,
                tab countdown, alarm chime, and automatic session logging.
              </p>
            </article>

            {/* 6. Progress & streaks wide card */}
            <article className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border-2 border-[#0E2E2A] bg-[#E6F4F1] p-6 text-[#0E2E2A] shadow-[5px_5px_0_#0E2E2A] md:col-span-6">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-[#1A625C]">
                  <TrendingUp size={14} strokeWidth={2.5} />
                  06 · Momentum & progress
                </div>
                <h3 className="mt-2 text-2xl font-black tracking-tight">
                  Watch your study habits build week by week.
                </h3>
                <p className="mt-2 text-sm leading-6 text-[#2F544E]">
                  Track your daily streak, focus minutes, completed tasks, and
                  mastered flashcards — plus switch between this warm light mode
                  and calm dark mode anytime in Settings.
                </p>
              </div>
              <div className="flex gap-1.5 rounded-xl border-2 border-[#0E2E2A] bg-[#FFF6CA] p-3">
                {[
                  "bg-[#E6F4F1]",
                  "bg-[#6BB3A7]",
                  "bg-[#216E69]",
                  "bg-[#6BB3A7]",
                  "bg-[#216E69]",
                  "bg-[#FFF3B8]",
                  "bg-[#216E69]",
                ].map((color, idx) => (
                  <span
                    key={idx}
                    className={`h-7 w-7 rounded-md border border-[#0E2E2A]/30 ${color}`}
                  />
                ))}
              </div>
            </article>
          </div>
        </section>

        {/* How it works */}
        <section className="border-t-2 border-[#0E2E2A] py-14 sm:py-16">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#1A625C]">
            How it works
          </p>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {steps.map((step) => (
              <div
                key={step.number}
                className="border-l-4 border-[#216E69] pl-5"
              >
                <p className="text-xs font-black tracking-widest text-[#1A625C]">
                  {step.number}
                </p>
                <h3 className="mt-2 text-lg font-black text-[#0E2E2A]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-[#2F544E]">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="pb-16">
          <div className="flex flex-wrap items-center justify-between gap-6 rounded-3xl border-2 border-[#0E2E2A] bg-[#216E69] p-8 text-[#FFFDF5] shadow-[8px_8px_0_#0E2E2A] sm:p-11">
            <div className="max-w-xl">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#B8EDE9]">
                Ready when you are
              </p>
              <h2 className="mt-2 text-3xl font-black tracking-tight text-[#FFF3B8] sm:text-4xl">
                Give your next exam week a clearer plan.
              </h2>
              <p className="mt-3 text-sm leading-6 text-[#D6F7F4]">
                Set up your subjects in a minute and let AfterClass keep track
                of what needs your attention first.
              </p>
            </div>
            <Link
              href="/signup"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border-2 border-[#0E2E2A] bg-[#FFF3B8] px-6 py-3.5 text-sm font-black text-[#0E2E2A] shadow-[4px_4px_0_#0E2E2A] transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[#FFF9D6]"
            >
              Create your workspace
              <ArrowUpRight size={16} strokeWidth={2.5} />
            </Link>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="border-t-2 border-[#0E2E2A] bg-[#FFF6CA]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-6 sm:px-10">
          <Link href="/" className="text-base font-black text-[#0E2E2A]">
            <span className="text-[#216E69]">✳</span> afterclass.
          </Link>
          <div className="flex items-center gap-6 text-xs font-bold text-[#2F544E]">
            <Link href="/login" className="hover:text-[#0E2E2A]">
              Log in
            </Link>
            <Link href="/signup" className="hover:text-[#0E2E2A]">
              Sign up
            </Link>
            <span className="text-[11px] font-semibold">
              A calmer workspace for students
            </span>
          </div>
        </div>
      </footer>
    </main>
  );
}
