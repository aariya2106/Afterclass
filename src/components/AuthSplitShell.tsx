import Link from "next/link";
import type { ReactNode } from "react";

interface AuthSplitShellProps {
  rightTag: string;
  posterTag: string;
  headline: string;
  subcopy: string;
  posterHref?: string;
  children: ReactNode;
}

const STEP_BAR_HEIGHTS = [22, 38, 58, 82, 106, 132];
const STEP_BAR_COLORS = [
  "#A9D9C5",
  "#91D4BE",
  "#72C6AE",
  "#55AA98",
  "#368778",
  "#163B36",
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
    <div className="min-h-screen bg-bg-canvas text-text-primary flex flex-col">
      <header className="h-12 px-6 border-b border-[#345F57] bg-bg-surface flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-text-primary font-bold tracking-tight text-base"
        >
          <span className="text-accent-lime font-bold" aria-hidden="true">
            &#8599;
          </span>
          <span>afterclass.</span>
        </Link>

        <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-text-muted">
          {rightTag}
        </span>
      </header>

      <main className="flex-1 p-5 sm:p-7 max-w-[1280px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 rounded-xl bg-[#194B45] border border-[#5B9C8E] p-7 sm:p-9 flex flex-col justify-between min-h-[360px] lg:min-h-[580px] shadow-sm">
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-accent-mint">
                {posterTag}
              </span>
              <Link
                href={posterHref}
                aria-label="Go to workspace"
                className="text-accent-lime font-bold text-lg leading-none"
              >
                &#8599;
              </Link>
            </div>

            <div className="space-y-3 max-w-xl">
              <h1 className="text-4xl sm:text-5xl lg:text-[58px] font-extrabold tracking-tight leading-[1.04] text-accent-lime whitespace-pre-line">
                {headline}
              </h1>
              <p className="text-xs sm:text-sm font-medium text-[#C2DCD1] max-w-md leading-relaxed">
                {subcopy}
              </p>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="pt-10 grid grid-cols-6 gap-2.5 items-end h-36"
          >
            {STEP_BAR_HEIGHTS.map((heightPx, idx) => (
              <div
                key={idx}
                style={{
                  height: `${heightPx}px`,
                  backgroundColor: STEP_BAR_COLORS[idx],
                }}
                className="rounded-sm"
              />
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-xl bg-bg-card border border-[#527D72] p-6 sm:p-8 flex flex-col justify-center shadow-sm">
          {children}
        </section>
      </main>
    </div>
  );
}
