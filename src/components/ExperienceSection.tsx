import { portfolioData } from "@/data/portfolio";

export function ExperienceSection() {
  return (
    <section
      id="experience"
      className="scroll-mt-16 border-b border-[var(--border-subtle)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div>
          <span className="font-mono text-xs tracking-wider text-[#e85a3c]">
            04 // GIT LOG --EXPERIENCE
          </span>
          <h2 className="font-editorial mt-2 text-3xl font-normal tracking-tight text-[#f7f0e6] sm:text-4xl">
            Production engineering timeline.
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[#b2a395]">
            Engineering milestones structured around measurable backend
            reliability, latency wins, and applied AI delivery.
          </p>
        </div>

        <div className="relative mt-10 space-y-6 before:absolute before:bottom-4 before:left-[15px] before:top-4 before:w-px before:bg-[#f4ede2]/14 sm:before:left-[19px]">
          {portfolioData.experience.map((item, idx) => (
            <div key={item.commitHash} className="relative pl-10 sm:pl-12">
              <div
                aria-hidden="true"
                className={`absolute left-2 top-6 h-4 w-4 rounded-full border-2 sm:left-3 ${
                  idx === 0
                    ? "border-[#e85a3c] bg-[#e85a3c]/25 shadow-[0_0_12px_rgba(232,90,60,0.65)]"
                    : "border-[#9a8b7e] bg-[#110d0f]"
                }`}
              />

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 transition-colors hover:border-[#e4b269]/35">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[#e4b269]">
                      commit {item.commitHash}
                    </span>
                    {idx === 0 && (
                      <span className="rounded-full border border-[#e85a3c]/40 bg-[#e85a3c]/12 px-2 py-0.5 text-[10px] text-[#f0876e]">
                        HEAD -&gt; main
                      </span>
                    )}
                  </div>
                  <span className="text-[#b2a395]">
                    {item.period} · {item.location}
                  </span>
                </div>

                <div className="mt-3">
                  <h3 className="font-editorial text-2xl font-medium text-[#f7f0e6]">
                    {item.role}
                  </h3>
                  <div className="font-mono text-xs text-[#e85a3c]">
                    @ {item.company}
                  </div>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#b2a395]">
                  {item.summary}
                </p>

                <ul className="mt-4 space-y-2">
                  {item.impact.map((bullet) => (
                    <li
                      key={bullet}
                      className="flex gap-2.5 text-sm leading-relaxed text-[#d5c6b8]"
                    >
                      <span className="mt-1 font-mono text-xs text-[#e85a3c]">
                        +
                      </span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-5 flex flex-wrap gap-1.5 border-t border-[#f4ede2]/10 pt-4">
                  {item.stack.map((tech) => (
                    <span
                      key={tech}
                      className="rounded-full border border-[#f4ede2]/12 bg-[#120d10] px-2.5 py-0.5 font-mono text-[11px] text-[#cbbcae]"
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
