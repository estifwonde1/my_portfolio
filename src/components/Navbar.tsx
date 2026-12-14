"use client";

import { useState } from "react";
import { portfolioData } from "@/data/portfolio";

const navItems = [
  { id: "about", index: "01", label: "about" },
  { id: "projects", index: "02", label: "systems" },
  { id: "stack", index: "03", label: "stack" },
  { id: "experience", index: "04", label: "logs" },
  { id: "contact", index: "05", label: "contact" },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { handle, hostname, availability } = portfolioData.identity;

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border-subtle)] bg-[#070a0f]/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Session prompt brand */}
        <a
          href="#top"
          className="group flex items-center gap-2 font-mono text-sm tracking-tight"
        >
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
          <span className="text-emerald-400">{handle}</span>
          <span className="text-slate-600">@</span>
          <span className="text-slate-300 group-hover:text-white transition-colors">
            {hostname}
          </span>
          <span className="hidden text-slate-600 sm:inline">:~</span>
          <span className="inline-block h-4 w-2 bg-emerald-400/80 animate-cursor" />
        </a>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {navItems.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className="rounded-md px-3 py-1.5 font-mono text-xs text-slate-400 transition-colors hover:bg-slate-800/60 hover:text-emerald-300"
            >
              <span className="text-emerald-500/70">{item.index}:</span>
              {item.label}
            </a>
          ))}
        </nav>

        {/* Status badge + mobile button */}
        <div className="flex items-center gap-3">
          <a
            href="#contact"
            className="hidden items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] text-emerald-300 transition-colors hover:border-emerald-400/50 hover:bg-emerald-500/15 sm:inline-flex"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            {availability}
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="inline-flex items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-xs text-slate-300 hover:border-emerald-500/40 hover:text-emerald-300 md:hidden"
          >
            {mobileOpen ? "[x]" : "[=]"}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {navItems.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-3 py-2 font-mono text-xs text-slate-300 hover:bg-slate-800/70 hover:text-emerald-300"
              >
                <span className="text-emerald-500/80">$ cd /{item.label}</span>
                <span className="ml-2 text-slate-600">#{item.index}</span>
              </a>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
