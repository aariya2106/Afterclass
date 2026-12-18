import Link from "next/link";

const features = [
  {
    number: "01",
    title: "Plan your week",
    description:
      "See what's due and make time for your next study session.",
  },
  {
    number: "02",
    title: "Review what matters",
    description:
      "Keep notes by subject and revisit tricky concepts with flashcards.",
  },
  {
    number: "03",
    title: "See your progress",
    description:
      "Track study time and see how your habits build over time.",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-bg-canvas text-text-primary">
      {/* Navigation */}
      <header className="border-b border-border-subtle bg-bg-surface">
        <nav className="mx-auto flex max-w-[1200px] items-center justify-between px-6 py-4 sm:px-10">
          <Link href="/" className="text-lg font-black tracking-tight">
            <span className="text-accent-mint">✦</span> afterclass.
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-md border border-border-subtle px-4 py-2 text-xs font-bold transition hover:bg-white/10"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="rounded-md bg-accent-lime px-4 py-2 text-xs font-bold text-text-dark transition hover:bg-accent-lime-hover"
            >
              Sign up
            </Link>
          </div>
        </nav>
      </header>

      <div className="mx-auto max-w-[1200px] px-6 sm:px-10">
        {/* Hero */}
        <section className="grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-2 lg:gap-16 lg:py-24">
          <div>
            <p className="mb-5 text-[10px] font-bold uppercase tracking-[0.2em] text-accent-mint">
              Welcome to AfterClass
            </p>

            <h1 className="max-w-[540px] text-5xl font-black leading-[1.08] tracking-tight sm:text-6xl lg:text-[68px]">
              A clearer way
              <br />
              to study.
            </h1>

            <p className="mt-5 max-w-[420px] text-sm leading-7 text-text-muted">
              Keep deadlines, notes, and flashcards in one place so you know
              what to study next.
            </p>

            <Link
              href="/signup"
              className="mt-7 inline-flex items-center gap-2 rounded-md bg-accent-mint px-5 py-3 text-xs font-bold text-text-dark transition hover:bg-[#BDE8D7]"
            >
              Get started <span>↗</span>
            </Link>
          </div>

          {/* Study workspace preview */}
          <div className="rounded-xl bg-accent-mint p-5 text-[#24352E] shadow-2xl shadow-black/20 sm:p-7">
            <div className="mb-5 flex items-center justify-between">
              <p className="text-[9px] font-black uppercase tracking-wider">
                The study workspace
              </p>
              <span className="text-[9px] font-bold uppercase tracking-wider">
                Preview
              </span>
            </div>

            <div className="rounded-lg bg-bg-olive p-4 text-text-primary shadow-lg">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold">Today's study plan</h2>
                <span className="rounded bg-[#3D5068] px-2 py-1 text-[8px] font-bold uppercase">
                  Monday
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-3 rounded-md bg-bg-card p-3">
                  <span className="text-[9px] text-accent-mint">01</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold">Revise cell respiration</p>
                    <p className="mt-1 text-[8px] text-[#B9C4CE]">Biology</p>
                  </div>
                  <span className="text-[8px]">25 min</span>
                </div>

                <div className="flex items-center gap-3 rounded-md bg-bg-card p-3">
                  <span className="text-[9px] text-accent-mint">02</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold">Review derivatives</p>
                    <p className="mt-1 text-[8px] text-[#B9C4CE]">Mathematics</p>
                  </div>
                  <span className="text-[8px]">12 cards</span>
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between">
              <p className="text-[9px] font-black uppercase tracking-wider">
                Small steps add up
              </p>
              <div className="flex gap-1">
                {["bg-accent-lime", "bg-accent-mint", "bg-bg-olive", "bg-bg-card", "bg-accent-mint", "bg-accent-lime"].map(
                  (color, index) => (
                    <span
                      key={index}
                      className={`h-2.5 w-4 rounded-[2px] ${color}`}
                    />
                  )
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="border-t border-border-subtle py-8 sm:py-10">
          <p className="mb-5 text-[9px] font-bold uppercase tracking-[0.2em] text-accent-mint">
            Your study toolkit
          </p>

          <div className="grid gap-4 md:grid-cols-3">
            {features.map((feature) => (
              <article
                key={feature.number}
                className="rounded-lg border border-border-subtle bg-bg-surface p-5 transition hover:-translate-y-1 hover:border-accent-mint"
              >
                <p className="mb-3 text-[9px] font-bold text-accent-mint">
                  {feature.number}
                </p>
                <h2 className="text-base font-bold">
                  {feature.title}
                </h2>
                <p className="mt-2 text-[11px] leading-5 text-text-muted">
                  {feature.description}
                </p>
              </article>
            ))}
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="mt-4 border-t border-border-subtle bg-bg-surface">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between px-6 py-5 sm:px-10">
          <Link href="/" className="text-sm font-black">
            afterclass.
          </Link>
          <p className="text-[9px] text-text-muted">
            A workspace for students
          </p>
        </div>
      </footer>
    </main>
  );
}