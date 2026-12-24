import Link from "next/link";
import { portfolioData } from "@/data/portfolio";

export default function NotFound() {
  return (
    <main className="bg-terminal-grid flex min-h-screen items-center justify-center px-5 py-16 text-[var(--fg-primary)]">
      <div className="terminal-shadow w-full max-w-xl rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-8 sm:p-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#e4b269]/35 bg-[#e85a3c]/12 px-3 py-1 font-mono text-[10px] tracking-[0.18em] text-[#e4b269]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#e85a3c]" />
          <span>ERR_404 // UNCHARTED COORDINATES</span>
        </div>

        <h1 className="font-editorial mt-6 text-4xl font-normal tracking-tight text-[#f7f0e6] sm:text-5xl">
          You drifted past the{" "}
          <span className="italic text-[#e85a3c]">charted map</span>.
        </h1>

        <p className="mt-4 text-sm leading-relaxed text-[var(--fg-secondary)]">
          That route does not exist inside {portfolioData.identity.name}&apos;s
          Latent Atelier. Return to the 3D drift or open the classic Reader
          edition below.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full bg-[#e85a3c] px-5 py-2.5 font-mono text-xs font-semibold text-[#130d10] transition-colors hover:bg-[#f06e52]"
          >
            <span>✦ Return to Latent Drift</span>
          </Link>
          <Link
            href="/?mode=reader"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[#120d10] px-5 py-2.5 font-mono text-xs text-[#f4ede2] transition-colors hover:border-[#e4b269]/55 hover:text-[#f6c98e]"
          >
            <span>Open Reader Mode ↗</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
