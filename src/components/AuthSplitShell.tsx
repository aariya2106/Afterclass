import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, BookOpen, Sparkles, Timer } from "lucide-react";

interface AuthSplitShellProps {
  rightTag: string;
  posterTag: string;
  headline: string;
  subcopy: string;
  posterHref?: string;
  children: ReactNode;
}

const STEP_BAR_HEIGHTS = [24, 42, 62, 84, 108, 134];
const STEP_BAR_COLORS = [
  "#E6F4F1",
  "#B8EDE9",
  "#6BB3A7",
  "#FFF3B8",
  "#D6F7F4",
  "#FFF6CA",
];

export function AuthSplitShell({
  rightTag,
  posterTag,
  headline,
  subcopy,
  posterHref = "/dashboard",
  children,
}: AuthSplitShellProps) {
  return (
    <div className="min-h-screen bg-[#FFF3B8] text-[#0E2E2A] selection:bg-[#216E69] selection:text-[#FFFDF5] flex flex-col">
      <header className="sticky top-0 z-20 border-b-2 border-[#0E2E2A] bg-[#FFF6CA]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-6 py-3.5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2 text-lg font-black tracking-tight text-[#0E2E2A]"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border-2 border-[#0E2E2A] bg-[#216E69] text-sm text-[#FFF3B8]">
              ✳
            </span>
            <span>AfterClass</span>
          </Link>

          <span className="rounded-full border-2 border-[#0E2E2A] bg-[#E6F4F1] px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-[#1A625C]">
            {rightTag}
          </span>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1280px] flex-1 grid-cols-1 items-stretch gap-6 p-5 sm:p-8 lg:grid-cols-12">
        <section className="flex min-h-[360px] flex-col justify-between rounded-2xl border-2 border-[#0E2E2A] bg-[#216E69] p-7 text-[#FFFDF5] shadow-[8px_8px_0_#0E2E2A] sm:p-10 lg:col-span-7 lg:min-h-[580px]">
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#B8EDE9]/40 bg-[#185450] px-3 py-1 text-[10px] font-black uppercase tracking-[0.16em] text-[#D6F7F4]">
                {posterTag}
              </span>
              <Link
                href={posterHref}
                aria-label="Go to workspace"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border-2 border-[#0E2E2A] bg-[#FFF3B8] text-[#0E2E2A] transition hover:-translate-x-0.5 hover:-translate-y-0.5"
              >
                <ArrowUpRight size={18} strokeWidth={2.5} />
              </Link>
            </div>

            <div className="max-w-xl space-y-4">
              <h1 className="whitespace-pre-line text-4xl font-black leading-[1.04] tracking-tight text-[#FFF3B8] sm:text-5xl lg:text-[58px]">
                {headline}
              </h1>
              <p className="max-w-md text-sm font-medium leading-relaxed text-[#D6F7F4] sm:text-base">
                {subcopy}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#0E2E2A]/40 bg-[#185450] px-3 py-1.5 text-[11px] font-bold text-[#D6F7F4]">
                <Sparkles size={13} className="text-[#FFF3B8]" />
                AI session planner
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#0E2E2A]/40 bg-[#185450] px-3 py-1.5 text-[11px] font-bold text-[#D6F7F4]">
                <BookOpen size={13} className="text-[#FFF3B8]" />
                Note flashcards
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#0E2E2A]/40 bg-[#185450] px-3 py-1.5 text-[11px] font-bold text-[#D6F7F4]">
                <Timer size={13} className="text-[#FFF3B8]" />
                Focus timer
              </span>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="grid h-40 grid-cols-6 items-end gap-2.5 pt-10"
          >
            {STEP_BAR_HEIGHTS.map((heightPx, idx) => (
              <div
                key={idx}
                style={{
                  height: `${heightPx}px`,
                  backgroundColor: STEP_BAR_COLORS[idx],
                }}
                className="rounded-t-md border-2 border-[#0E2E2A] shadow-[2px_2px_0_rgba(14,46,42,0.45)]"
              />
            ))}
          </div>
        </section>

        <section className="flex flex-col justify-center rounded-2xl border-2 border-[#0E2E2A] bg-[#E6F4F1] p-6 text-[#0E2E2A] shadow-[8px_8px_0_#0E2E2A] sm:p-9 lg:col-span-5">
          {children}
        </section>
      </main>
    </div>
  );
}
