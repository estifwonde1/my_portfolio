import { portfolioData } from "@/data/portfolio";
import { InteractiveTerminal } from "./InteractiveTerminal";

const accentStyles = {
  emerald: "text-[#67b7a4] border-[#67b7a4]/25 bg-[#67b7a4]/[0.06]",
  cyan: "text-[#8eb9e0] border-[#8eb9e0]/25 bg-[#8eb9e0]/[0.06]",
  violet: "text-[#e85a3c] border-[#e85a3c]/25 bg-[#e85a3c]/[0.06]",
  amber: "text-[#e4b269] border-[#e4b269]/25 bg-[#e4b269]/[0.06]",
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
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[44rem] -translate-x-1/2 rounded-full bg-[#e85a3c]/12 blur-[120px]"
      />

      <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Left column: Intro & telemetry */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#e4b269]/30 bg-[var(--bg-surface)] px-3.5 py-1 font-mono text-xs text-[#d5c6b8]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#e85a3c]" />
              <span>./init-portfolio.sh --focus=backend,ai</span>
            </div>

            <h1 className="font-editorial mt-6 text-4xl font-normal tracking-tight text-[#f7f0e6] sm:text-6xl sm:leading-[1.06]">
              Hi, I&apos;m{" "}
              <span className="italic text-[#e85a3c]">{identity.name}</span>.
              <span className="mt-2 block text-[#e5d8ca]">
                Backend &amp; AI Systems Engineer.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#cbbcae] sm:text-lg">
              {identity.subheadline}
            </p>

            {/* Primary CTA actions */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#projects"
                className="inline-flex items-center gap-2 rounded-full bg-[#e85a3c] px-5 py-2.5 font-mono text-xs font-semibold text-[#130d10] transition-all hover:bg-[#f06e52]"
              >
                <span>./inspect-systems</span>
                <span aria-hidden="true">→</span>
              </a>
              <a
                href="#contact"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-2.5 font-mono text-xs text-[#f4ede2] transition-colors hover:border-[#e4b269]/55 hover:text-[#f6c98e]"
              >
                <span>POST /api/contact</span>
              </a>
              <a
                href={identity.socials[0]?.url ?? "#"}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-2.5 font-mono text-xs text-[#b2a395] transition-colors hover:text-[#f4ede2]"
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
                  className={`rounded-xl border px-3 py-2.5 ${accentStyles[metric.accent]}`}
                >
                  <div className="font-mono text-[10px] tracking-wider text-[#b2a395]">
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
