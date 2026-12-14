import { portfolioData } from "@/data/portfolio";

export function ExperienceSection() {
  return (
    <section
      id="experience"
      className="scroll-mt-16 border-b border-[var(--border-subtle)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div>
          <span className="font-mono text-xs tracking-wider text-emerald-400">
            04 // GIT LOG --EXPERIENCE
          </span>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Production engineering timeline.
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Sample career log structured around measurable backend reliability, latency
            wins, and applied AI delivery.
          </p>
        </div>

        <div className="relative mt-10 space-y-6 before:absolute before:bottom-4 before:left-[15px] before:top-4 before:w-px before:bg-slate-800 sm:before:left-[19px]">
          {portfolioData.experience.map((item, idx) => (
            <div key={item.commitHash} className="relative pl-10 sm:pl-12">
              {/* Git commit node */}
              <div
                aria-hidden="true"
                className={`absolute left-2 top-6 h-4 w-4 rounded-full border-2 sm:left-3 ${
                  idx === 0
                    ? "border-emerald-400 bg-emerald-400/25 shadow-[0_0_12px_rgba(52,211,153,0.65)]"
                    : "border-slate-600 bg-[#070a0f]"
                }`}
              />

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 transition-colors hover:border-slate-700">
                {/* Commit metadata bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-amber-300">commit {item.commitHash}</span>
                    {idx === 0 && (
                      <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">
                        HEAD -&gt; main
                      </span>
                    )}
                  </div>
                  <span className="text-slate-400">
                    {item.period} · {item.location}
                  </span>
                </div>

                {/* Role & Company */}
                <div className="mt-3">
                  <h3 className="text-lg font-semibold text-white">
                    {item.role}
                  </h3>
                  <div className="font-mono text-xs text-sky-400">
                    @ {item.company}
                  </div>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-slate-400">
                  {item.summary}
                </p>

                {/* Impact list */}
                <ul className="mt-4 space-y-2">
                  {item.impact.map((bullet) => (
                    <li
                      key={bullet}
                      className="flex gap-2.5 text-sm leading-relaxed text-slate-300"
                    >
                      <span className="mt-1 font-mono text-xs text-emerald-400">
                        +
                      </span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>

                {/* Stack badges */}
                <div className="mt-5 flex flex-wrap gap-1.5 border-t border-slate-800/80 pt-4">
                  {item.stack.map((tech) => (
                    <span
                      key={tech}
                      className="rounded border border-slate-800 bg-[#080c12] px-2 py-0.5 font-mono text-[11px] text-slate-400"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
