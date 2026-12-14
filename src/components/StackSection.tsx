import { portfolioData } from "@/data/portfolio";

export function StackSection() {
  return (
    <section
      id="stack"
      className="scroll-mt-16 border-b border-[var(--border-subtle)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div>
          <span className="font-mono text-xs tracking-wider text-emerald-400">
            03 // STACK &amp; RUNTIME
          </span>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Core languages, AI frameworks &amp; infrastructure.
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Tools I reach for when building low-latency backend services, production LLM
            workflows, and clean full-stack applications.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {portfolioData.stack.map((category) => (
            <div
              key={category.id}
              className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            >
              {/* Manifest header */}
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[#0a0e14] px-5 py-3 font-mono text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-emerald-400">$</span>
                  <span className="text-slate-300">{category.command}</span>
                </div>
                <span className="text-[11px] text-slate-500">
                  {category.items.length} entries
                </span>
              </div>

              <div className="p-5">
                <h3 className="text-base font-semibold text-white">
                  {category.label}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {category.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {category.items.map((item) => (
                    <div
                      key={item.name}
                      className="inline-flex items-center gap-2 rounded-md border border-slate-800 bg-[#080c12] px-3 py-1.5 font-mono text-xs text-slate-200 transition-colors hover:border-emerald-500/40"
                    >
                      <span>{item.name}</span>
                      {item.tag && (
                        <span className="text-[10px] text-slate-500">
                          [{item.tag}]
                        </span>
                      )}
                    </div>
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
