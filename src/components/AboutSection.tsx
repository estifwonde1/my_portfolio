import { portfolioData } from "@/data/portfolio";

const architectureNodes = [
  {
    step: "01",
    name: "Edge & Next.js UI",
    detail: "Streaming SSE / WebSockets",
    accent: "border-[#f4ede2]/15 text-[#f4ede2]",
  },
  {
    step: "02",
    name: "API Gateway",
    detail: "Auth, Redis Lua Rate Limits",
    accent: "border-[#8eb9e0]/35 text-[#8eb9e0]",
  },
  {
    step: "03",
    name: "AI Orchestrator",
    detail: "Hybrid RAG + Tool-Calling Loop",
    accent: "border-[#e85a3c]/40 text-[#f0876e]",
  },
  {
    step: "04",
    name: "Data & Async Plane",
    detail: "Postgres, pgvector, Kafka Queues",
    accent: "border-[#67b7a4]/40 text-[#7bd1bd]",
  },
];

export function AboutSection() {
  const { about } = portfolioData;

  return (
    <section
      id="about"
      className="scroll-mt-16 border-b border-[var(--border-subtle)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-xs tracking-wider text-[#e85a3c]">
            01 // ARCHITECTURE &amp; ABOUT
          </span>
          <h2 className="font-editorial text-3xl font-normal tracking-tight text-[#f7f0e6] sm:text-4xl">
            Engineering reliable systems from database indexes to LLM agents.
          </h2>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="text-base leading-relaxed text-[#d5c6b8]">
              {about.intro}
            </p>

            <div className="mt-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="mb-4 flex items-center justify-between font-mono text-[11px] text-[#9a8b7e]">
                <span>$ render --blueprint typical-production-stack</span>
                <span className="text-[#e4b269]">end-to-end ownership</span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {architectureNodes.map((node, idx) => (
                  <div
                    key={node.step}
                    className={`relative rounded-xl border bg-[#120d10] p-3 ${node.accent}`}
                  >
                    <div className="font-mono text-[10px] text-[#9a8b7e]">
                      STAGE_{node.step}
                    </div>
                    <div className="mt-1 font-mono text-xs font-semibold">
                      {node.name}
                    </div>
                    <div className="mt-1 text-[11px] text-[#b2a395]">
                      {node.detail}
                    </div>
                    {idx < architectureNodes.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="hidden font-mono text-xs text-[#9a8b7e] lg:absolute lg:-right-2.5 lg:top-1/2 lg:inline lg:-translate-y-1/2"
                      >
                        →
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="h-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <div className="font-mono text-xs text-[#e4b269]">
                # engineering_principles.md
              </div>
              <ul className="mt-4 space-y-4">
                {about.philosophy.map((item, index) => (
                  <li
                    key={item}
                    className="flex gap-3 text-sm leading-relaxed text-[#d5c6b8]"
                  >
                    <span className="mt-0.5 font-mono text-xs text-[#e85a3c]">
                      0{index + 1}.
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {about.pillars.map((pillar) => (
            <div
              key={pillar.code}
              className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 transition-colors hover:border-[#e4b269]/40"
            >
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="text-[#e85a3c]">[{pillar.code}]</span>
                <span className="text-[#9a8b7e] transition-colors group-hover:text-[#cbbcae]">
                  manifold::active
                </span>
              </div>
              <h3 className="font-editorial mt-3 text-xl font-medium text-[#f7f0e6]">
                {pillar.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#b2a395]">
                {pillar.description}
              </p>
              <div className="mt-5 flex flex-wrap gap-1.5">
                {pillar.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-[#f4ede2]/12 bg-[#120d10] px-2.5 py-0.5 font-mono text-[11px] text-[#d5c6b8]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
