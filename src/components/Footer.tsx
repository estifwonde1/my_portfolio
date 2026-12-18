import { portfolioData } from "@/data/portfolio";

export function Footer() {
  const { handle, hostname } = portfolioData.identity;

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[#0e0a0c]">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-5 font-mono text-[11px] text-[#9a8b7e] sm:flex-row sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-[#e85a3c]/15 px-2 py-0.5 text-[#f0876e]">
            [0] zsh
          </span>
          <span>
            {handle}@{hostname}
          </span>
          <span className="text-[#5e524a]">|</span>
          <span>Next.js · TypeScript · Three.js</span>
        </div>

        <div className="flex items-center gap-4">
          <a
            href="#top"
            className="text-[#b2a395] transition-colors hover:text-[#f6c98e]"
          >
            ↑ top
          </a>
        </div>
      </div>
    </footer>
  );
}
