"use client";

import { useState } from "react";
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
  PRODUCTION: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  OPEN_SOURCE: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  ACTIVE_DEV: "border-amber-500/30 bg-amber-500/10 text-amber-300",
};

export function ProjectsSection() {
  const [activeFilter, setActiveFilter] = useState<ProjectCategory>("all");
  const [expandedId, setExpandedId] = useState<string | null>(
    portfolioData.projects[0]?.id ?? null
  );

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
        {/* Header + Filter Controls */}
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <span className="font-mono text-xs tracking-wider text-emerald-400">
              02 // FEATURED SYSTEMS
            </span>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Production backends, AI engines &amp; developer tooling.
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Placeholder case studies tailored for backend &amp; AI engineering — inspect each
              system&apos;s architecture flow and key engineering tradeoffs.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter projects by category"
            className="flex flex-wrap gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
          >
            {FILTER_TABS.map((tab) => {
              const active = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 font-mono text-[11px] transition-colors ${
                    active
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Project cards */}
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {filteredProjects.map((project) => {
            const isExpanded = expandedId === project.id;

            return (
              <article
                key={project.id}
                className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors hover:border-emerald-500/35"
              >
                <div className="p-6">
                  {/* Top metadata bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs text-slate-500">
                      ~/systems/{project.slug}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] tracking-wider ${statusBadgeStyles[project.status]}`}
                    >
                      {project.status}
                    </span>
                  </div>

                  {/* Title & description */}
                  <h3 className="mt-3 text-xl font-semibold text-white">
                    {project.name}
                  </h3>
                  <p className="mt-1 font-mono text-xs text-sky-400">
                    {project.tagline}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-slate-400">
                    {project.description}
                  </p>

                  {/* Metrics row */}
                  <div className="mt-5 grid grid-cols-3 gap-2 rounded-lg border border-slate-800/80 bg-[#080c12] p-3">
                    {project.metrics.map((metric) => (
                      <div key={metric.label}>
                        <div className="font-mono text-[10px] text-slate-500">
                          {metric.label}
                        </div>
                        <div className="mt-0.5 font-mono text-xs font-semibold text-emerald-300">
                          {metric.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Tech stack tags */}
                  <div className="mt-5 flex flex-wrap gap-1.5">
                    {project.stack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded border border-slate-800 bg-slate-900/70 px-2 py-0.5 font-mono text-[11px] text-slate-300"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>

                  {/* Expandable architecture drawer */}
                  {isExpanded && (
                    <div className="mt-5 rounded-lg border border-emerald-500/20 bg-[#080c12] p-4">
                      <div className="font-mono text-[11px] text-emerald-400">
                        $ cat {project.slug}/architecture.md
                      </div>

                      {/* Data flow pipeline */}
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                        {project.architectureFlow.map((node, index) => (
                          <span key={node} className="inline-flex items-center gap-1.5">
                            <span className="rounded border border-slate-700/80 bg-slate-900 px-2 py-0.5 text-slate-200">
                              {node}
                            </span>
                            {index < project.architectureFlow.length - 1 && (
                              <span className="text-emerald-500/70">→</span>
                            )}
                          </span>
                        ))}
                      </div>

                      {/* Highlights */}
                      <ul className="mt-4 space-y-2 border-t border-slate-800/80 pt-3">
                        {project.highlights.map((highlight) => (
                          <li
                            key={highlight}
                            className="flex gap-2 text-xs leading-relaxed text-slate-300"
                          >
                            <span className="font-mono text-emerald-400">▸</span>
                            <span>{highlight}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Card footer actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[#0a0e14]/70 px-6 py-3.5 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(isExpanded ? null : project.id)
                    }
                    className="text-emerald-400 transition-colors hover:text-emerald-300"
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
                      className="text-slate-400 transition-colors hover:text-white"
                    >
                      source ↗
                    </a>
                    {project.demoUrl && (
                      <a
                        href={project.demoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sky-400 transition-colors hover:text-sky-300"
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
