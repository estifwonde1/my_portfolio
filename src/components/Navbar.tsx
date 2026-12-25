"use client";

import { useEffect, useState } from "react";
import { portfolioData } from "@/data/portfolio";

const navItems = [
  { id: "about", index: "01", label: "about" },
  { id: "projects", index: "02", label: "systems" },
  { id: "stack", index: "03", label: "stack" },
  { id: "experience", index: "04", label: "logs" },
  { id: "contact", index: "05", label: "contact" },
];

interface NavbarProps {
  onReturnToWorld?: () => void;
}

export function Navbar({ onReturnToWorld }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("about");
  const { name, handle } = portfolioData.identity;

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const elements = navItems
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const visibleRatios = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visibleRatios.set(
            entry.target.id,
            entry.isIntersecting ? entry.intersectionRatio : 0
          );
        }
        let bestId = "";
        let bestRatio = 0;
        for (const item of navItems) {
          const ratio = visibleRatios.get(item.id) ?? 0;
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestId = item.id;
          }
        }
        if (bestId) {
          setActiveSection(bestId);
        }
      },
      {
        rootMargin: "-20% 0px -55% 0px",
        threshold: [0, 0.15, 0.35, 0.6],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border-subtle)] bg-[#110d0f]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Editorial Atelier Brand */}
        <a
          href="#top"
          className="group flex items-center gap-2.5 font-mono text-sm tracking-tight"
        >
          <span className="inline-block h-2 w-2 rounded-full bg-[#e85a3c] shadow-[0_0_8px_rgba(232,90,60,0.8)]" />
          <span className="font-editorial text-lg tracking-wide text-[#f4ede2]">
            {name}
          </span>
          <span className="hidden rounded border border-[#f4ede2]/14 bg-[#1b1418] px-2 py-0.5 text-[10px] text-[#b2a395] sm:inline">
            {handle} · READER
          </span>
        </a>

        {/* Desktop section nav */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                aria-current={isActive ? "location" : undefined}
                className={`rounded-md px-3 py-1.5 font-mono text-xs transition-colors ${
                  isActive
                    ? "bg-[#22191d] text-[#f6c98e]"
                    : "text-[#b2a395] hover:bg-[#22191d] hover:text-[#f6c98e]"
                }`}
              >
                <span
                  className={
                    isActive ? "text-[#e85a3c]" : "text-[#e85a3c]/80"
                  }
                >
                  {item.index}:
                </span>
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Return to 3D World + mobile menu */}
        <div className="flex items-center gap-2.5">
          {onReturnToWorld && (
            <button
              type="button"
              onClick={onReturnToWorld}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e4b269]/45 bg-[#e85a3c]/15 px-3.5 py-1.5 font-mono text-xs text-[#f6c98e] transition-colors hover:bg-[#e85a3c]/25"
            >
              <span>✦ Latent Drift</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="inline-flex items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-xs text-[#d5c6b8] hover:border-[#e4b269]/50 hover:text-[#f4ede2] md:hidden"
          >
            {mobileOpen ? "[x]" : "[=]"}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  aria-current={isActive ? "location" : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-md px-3 py-2 font-mono text-xs ${
                    isActive
                      ? "bg-[#22191d] text-[#f6c98e]"
                      : "text-[#d5c6b8] hover:bg-[#22191d] hover:text-[#f6c98e]"
                  }`}
                >
                  <span className="text-[#e85a3c]">$ cd /{item.label}</span>
                  <span className="ml-2 text-[#9a8b7e]">#{item.index}</span>
                </a>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
