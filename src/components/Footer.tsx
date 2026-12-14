import { portfolioData } from "@/data/portfolio";

export function Footer() {
  const { handle, hostname } = portfolioData.identity;

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[#06090e]">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-5 font-mono text-[11px] text-slate-500 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
            [0] zsh
          </span>
          <span>
            {handle}@{hostname}
          </span>
          <span className="text-slate-700">|</span>
          <span>Next.js · TypeScript · Tailwind CSS</span>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-slate-600">
            Edit src/data/portfolio.ts to customize
          </span>
          <a
            href="#top"
            className="text-slate-400 transition-colors hover:text-emerald-300"
          >
            ↑ top
          </a>
        </div>
      </div>
    </footer>
  );
}
