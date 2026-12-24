"use client";

import { useRef, useState } from "react";
import {
  portfolioData,
  type ProjectCategory,
  type ProjectItem,
} from "@/data/portfolio";

const FILTER_TABS: { id: ProjectCategory; label: string }[] = [
  { id: "all", label: "ALL_SYSTEMS" },
  { id: "ai", label: "AI / LLM" },
  { id: "backend", label: "BACKEND" },
  { id: "fullstack", label: "FULL-STACK" },
];

const statusBadgeStyles: Record<ProjectItem["status"], string> = {
  PRODUCTION: "border-[#67b7a4]/35 bg-[#67b7a4]/12 text-[#7bd1bd]",
  OPEN_SOURCE: "border-[#4b7cf5]/35 bg-[#4b7cf5]/12 text-[#85a8ff]",
  ACTIVE_DEV: "border-[#e4b269]/35 bg-[#e4b269]/12 text-[#f0c784]",
};

export function ProjectsSection() {
  const [activeFilter, setActiveFilter] = useState<ProjectCategory>("all");
  const [expandedId, setExpandedId] = useState<string | null>(
    portfolioData.projects[0]?.id ?? null
  );
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const selectFilter = (nextFilter: ProjectCategory) => {
    setActiveFilter(nextFilter);
    const nextList =
      nextFilter === "all"
        ? portfolioData.projects
        : portfolioData.projects.filter((project) =>
            project.categories.includes(nextFilter)
          );
    if (expandedId && !nextList.some((project) => project.id === expandedId)) {
      setExpandedId(nextList[0]?.id ?? null);
    }
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % FILTER_TABS.length;
    else if (e.key === "ArrowLeft")
      nextIdx = (idx - 1 + FILTER_TABS.length) % FILTER_TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = FILTER_TABS.length - 1;
    if (nextIdx === null) return;
    e.preventDefault();
    const targetTab = FILTER_TABS[nextIdx];
    selectFilter(targetTab.id);
    tabRefs.current[targetTab.id]?.focus();
  };

  const filteredProjects =
    activeFilter === "all"
      ? portfolioData.projects
      : portfolioData.projects.filter((project) =>
          project.categories.includes(activeFilter)
        );

  return (
    <section
      id="projects"
      className="scroll-mt-16 border-b border-[var(--border-subtle)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <span className="font-mono text-xs tracking-wider text-[#e85a3c]">
              02 // FEATURED SYSTEMS
            </span>
            <h2 className="font-editorial mt-2 text-3xl font-normal tracking-tight text-[#f7f0e6] sm:text-4xl">
              Production backends, AI engines &amp; developer tooling.
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[#b2a395]">
              Selected architecture case studies across distributed backend
              systems and applied AI — expand any system to inspect its data
              flow and tradeoffs.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter projects by category"
            className="flex flex-wrap gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
          >
            {FILTER_TABS.map((tab, idx) => {
              const active = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`projects-tab-${tab.id}`}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  type="button"
                  role="tab"
                  tabIndex={active ? 0 : -1}
                  aria-selected={active}
                  aria-controls="projects-tabpanel"
                  onClick={() => selectFilter(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`rounded-full px-3 py-1.5 font-mono text-[11px] transition-colors ${
                    active
                      ? "bg-[#e85a3c]/20 text-[#f6c98e]"
                      : "text-[#b2a395] hover:text-[#f4ede2]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          id="projects-tabpanel"
          role="tabpanel"
          aria-labelledby={`projects-tab-${activeFilter}`}
          className="mt-10 grid gap-6 lg:grid-cols-2"
        >
          {filteredProjects.map((project) => {
            const isExpanded = expandedId === project.id;

            return (
              <article
                key={project.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors hover:border-[#e4b269]/40"
              >
                <div className="p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs text-[#9a8b7e]">
                      ~/systems/{project.slug}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] tracking-wider ${statusBadgeStyles[project.status]}`}
                    >
                      {project.status}
                    </span>
                  </div>

                  <h3 className="font-editorial mt-3 text-2xl font-medium text-[#f7f0e6]">
                    {project.name}
                  </h3>
                  <p className="mt-1 font-mono text-xs text-[#e4b269]">
                    {project.tagline}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-[#cbbcae]">
                    {project.description}
                  </p>

                  <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-[#f4ede2]/10 bg-[#120d10] p-3">
                    {project.metrics.map((metric) => (
                      <div key={metric.label}>
                        <div className="font-mono text-[10px] text-[#9a8b7e]">
                          {metric.label}
                        </div>
                        <div className="mt-0.5 font-mono text-xs font-semibold text-[#e85a3c]">
                          {metric.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 flex flex-wrap gap-1.5">
                    {project.stack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded-full border border-[#f4ede2]/12 bg-[#120d10] px-2.5 py-0.5 font-mono text-[11px] text-[#d5c6b8]"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>

                  {isExpanded && (
                    <div
                      id={`architecture-${project.id}`}
                      className="mt-5 rounded-xl border border-[#e85a3c]/25 bg-[#120d10] p-4"
                    >
                      <div className="font-mono text-[11px] text-[#e85a3c]">
                        $ cat {project.slug}/architecture.md
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                        {project.architectureFlow.map((node, index) => (
                          <span
                            key={node}
                            className="inline-flex items-center gap-1.5"
                          >
                            <span className="rounded border border-[#f4ede2]/14 bg-[#1c1519] px-2 py-0.5 text-[#f4ede2]">
                              {node}
                            </span>
                            {index < project.architectureFlow.length - 1 && (
                              <span className="text-[#e85a3c]">→</span>
                            )}
                          </span>
                        ))}
                      </div>

                      <ul className="mt-4 space-y-2 border-t border-[#f4ede2]/10 pt-3">
                        {project.highlights.map((highlight) => (
                          <li
                            key={highlight}
                            className="flex gap-2 text-xs leading-relaxed text-[#d5c6b8]"
                          >
                            <span className="font-mono text-[#e85a3c]">▸</span>
                            <span>{highlight}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[#130e11] px-6 py-3.5 font-mono text-xs">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={`architecture-${project.id}`}
                    onClick={() =>
                      setExpandedId(isExpanded ? null : project.id)
                    }
                    className="text-[#e4b269] transition-colors hover:text-[#f6c98e]"
                  >
                    {isExpanded
                      ? "[-] hide architecture"
                      : "[+] inspect architecture"}
                  </button>

                  <div className="flex items-center gap-4">
                    <a
                      href={project.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#b2a395] transition-colors hover:text-[#f4ede2]"
                    >
                      source ↗
                    </a>
                    {project.demoUrl && (
                      <a
                        href={project.demoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#e85a3c] transition-colors hover:text-[#f0876e]"
                      >
                        live_demo ↗
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
