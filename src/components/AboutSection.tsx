import { portfolioData } from "@/data/portfolio";

const architectureNodes = [
  {
    step: "01",
    name: "Edge & Next.js UI",
    detail: "Streaming SSE / WebSockets",
    accent: "border-slate-700 text-slate-200",
  },
  {
    step: "02",
    name: "API Gateway",
    detail: "Auth, Redis Lua Rate Limits",
    accent: "border-sky-500/40 text-sky-300",
  },
  {
    step: "03",
    name: "AI Orchestrator",
    detail: "Hybrid RAG + Tool-Calling Loop",
    accent: "border-violet-500/40 text-violet-300",
  },
  {
    step: "04",
    name: "Data & Async Plane",
    detail: "Postgres, pgvector, Kafka Queues",
    accent: "border-emerald-500/40 text-emerald-300",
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
        {/* Section header */}
        <div className="flex flex-col gap-2">
          <span className="font-mono text-xs tracking-wider text-emerald-400">
            01 // ARCHITECTURE &amp; ABOUT
          </span>
          <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Engineering reliable systems from database indexes to LLM agents.
          </h2>
        </div>

        {/* Narrative + Philosophy */}
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="text-base leading-relaxed text-slate-300">
              {about.intro}
            </p>

            {/* System pipeline blueprint */}
            <div className="mt-8 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="mb-4 flex items-center justify-between font-mono text-[11px] text-slate-500">
                <span>$ render --blueprint typical-production-stack</span>
                <span className="text-emerald-400">end-to-end ownership</span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {architectureNodes.map((node, idx) => (
                  <div
                    key={node.step}
                    className={`relative rounded-lg border bg-[#080c12] p-3 ${node.accent}`}
                  >
                    <div className="font-mono text-[10px] text-slate-500">
                      STAGE_{node.step}
                    </div>
                    <div className="mt-1 font-mono text-xs font-semibold">
                      {node.name}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      {node.detail}
                    </div>
                    {idx < architectureNodes.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="hidden font-mono text-xs text-slate-600 lg:absolute lg:-right-2.5 lg:top-1/2 lg:inline lg:-translate-y-1/2"
                      >
                        →
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Engineering principles card */}
          <div className="lg:col-span-5">
            <div className="h-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <div className="font-mono text-xs text-sky-400">
                # engineering_principles.md
              </div>
              <ul className="mt-4 space-y-4">
                {about.philosophy.map((item, index) => (
                  <li key={item} className="flex gap-3 text-sm leading-relaxed text-slate-300">
                    <span className="mt-0.5 font-mono text-xs text-emerald-400">
                      0{index + 1}.
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* 3 Core Focus Pillars */}
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {about.pillars.map((pillar) => (
            <div
              key={pillar.code}
              className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 transition-colors hover:border-emerald-500/35"
            >
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="text-emerald-400">[{pillar.code}]</span>
                <span className="text-slate-600 group-hover:text-slate-400 transition-colors">
                  module::active
                </span>
              </div>
              <h3 className="mt-3 text-lg font-semibold text-white">
                {pillar.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                {pillar.description}
              </p>
              <div className="mt-5 flex flex-wrap gap-1.5">
                {pillar.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded border border-slate-800 bg-[#080c12] px-2 py-0.5 font-mono text-[11px] text-slate-300"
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
