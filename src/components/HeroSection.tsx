import { portfolioData } from "@/data/portfolio";
import { InteractiveTerminal } from "./InteractiveTerminal";

const accentStyles = {
  emerald: "text-emerald-400 border-emerald-500/20 bg-emerald-500/[0.04]",
  cyan: "text-sky-400 border-sky-500/20 bg-sky-500/[0.04]",
  violet: "text-violet-400 border-violet-500/20 bg-violet-500/[0.04]",
  amber: "text-amber-300 border-amber-500/20 bg-amber-500/[0.04]",
};

export function HeroSection() {
  const { identity, heroMetrics } = portfolioData;

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-terminal-grid"
    >
      {/* Subtle radial top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[44rem] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[120px]"
      />

      <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Left column: Intro & telemetry */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-xs text-slate-300">
              <span className="text-emerald-400">$</span>
              <span>./init-portfolio.sh --focus=backend,ai</span>
            </div>

            <h1 className="mt-6 text-3xl font-semibold tracking-tight text-white sm:text-5xl sm:leading-[1.1]">
              Hi, I&apos;m{" "}
              <span className="text-emerald-400">{identity.name}</span>.
              <span className="mt-2 block text-slate-200">
                Backend &amp; AI Systems Engineer.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
              {identity.subheadline}
            </p>

            {/* Primary CTA actions */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#projects"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 font-mono text-xs font-semibold text-slate-950 transition-all hover:bg-emerald-400"
              >
                <span>./inspect-systems</span>
                <span aria-hidden="true">→</span>
              </a>
              <a
                href="#contact"
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-2.5 font-mono text-xs text-slate-200 transition-colors hover:border-emerald-500/40 hover:text-emerald-300"
              >
                <span>POST /contact</span>
              </a>
              <a
                href={identity.socials[0]?.url ?? "#"}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2.5 font-mono text-xs text-slate-400 transition-colors hover:text-white"
              >
                <span>git remote -v</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>

            {/* Key engineering telemetry strip */}
            <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {heroMetrics.map((metric) => (
                <div
                  key={metric.label}
                  className={`rounded-lg border px-3 py-2.5 ${accentStyles[metric.accent]}`}
                >
                  <div className="font-mono text-[10px] tracking-wider text-slate-500">
                    {metric.label}
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold">
                    {metric.value}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right column: Live interactive terminal */}
          <div className="lg:col-span-6">
            <InteractiveTerminal />
          </div>
        </div>
      </div>
    </section>
  );
}
