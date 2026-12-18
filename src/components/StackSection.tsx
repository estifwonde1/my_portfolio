import { portfolioData } from "@/data/portfolio";

export function StackSection() {
  return (
    <section
      id="stack"
      className="scroll-mt-16 border-b border-[var(--border-subtle)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div>
          <span className="font-mono text-xs tracking-wider text-[#e85a3c]">
            03 // STACK &amp; RUNTIME
          </span>
          <h2 className="font-editorial mt-2 text-3xl font-normal tracking-tight text-[#f7f0e6] sm:text-4xl">
            Core languages, AI frameworks &amp; infrastructure.
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[#b2a395]">
            Tools I reach for when building low-latency backend services,
            production LLM workflows, and clean full-stack applications.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {portfolioData.stack.map((category) => (
            <div
              key={category.id}
              className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[#130e11] px-5 py-3 font-mono text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-[#e85a3c]">$</span>
                  <span className="text-[#d5c6b8]">{category.command}</span>
                </div>
                <span className="text-[11px] text-[#9a8b7e]">
                  {category.items.length} entries
                </span>
              </div>

              <div className="p-5">
                <h3 className="font-editorial text-xl font-medium text-[#f7f0e6]">
                  {category.label}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#b2a395]">
                  {category.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {category.items.map((item) => (
                    <div
                      key={item.name}
                      className="inline-flex items-center gap-2 rounded-full border border-[#f4ede2]/12 bg-[#120d10] px-3 py-1.5 font-mono text-xs text-[#e5d8ca] transition-colors hover:border-[#e4b269]/45"
                    >
                      <span>{item.name}</span>
                      {item.tag && (
                        <span className="text-[10px] text-[#9a8b7e]">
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
