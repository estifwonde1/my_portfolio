"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[app/error]", error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : null;

  return (
    <main className="bg-terminal-grid flex min-h-screen items-center justify-center px-5 py-16 text-[var(--fg-primary)]">
      <div className="terminal-shadow w-full max-w-xl rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-8 sm:p-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#e85a3c]/40 bg-[#e85a3c]/12 px-3 py-1 font-mono text-[10px] tracking-[0.18em] text-[#f0876e]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#e85a3c]" />
          <span>RUNTIME_INTERRUPT // SIGNAL LOST</span>
        </div>

        <h1 className="font-editorial mt-6 text-4xl font-normal tracking-tight text-[#f7f0e6] sm:text-5xl">
          Something drifted{" "}
          <span className="italic text-[#e85a3c]">out of sync</span>.
        </h1>

        <p className="mt-4 text-sm leading-relaxed text-[var(--fg-secondary)]">
          An unexpected error interrupted this view. You can retry rendering the
          segment or switch directly to the Reader edition.
        </p>

        {digest && (
          <div className="mt-4 rounded-xl border border-[#f4ede2]/12 bg-[#120d10] px-3.5 py-2 font-mono text-[11px] text-[#b2a395]">
            trace_digest: {digest}
          </div>
        )}

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex items-center gap-2 rounded-full bg-[#e85a3c] px-5 py-2.5 font-mono text-xs font-semibold text-[#130d10] transition-colors hover:bg-[#f06e52]"
          >
            <span>↻ Retry Render</span>
          </button>
          <Link
            href="/?mode=reader"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[#120d10] px-5 py-2.5 font-mono text-xs text-[#f4ede2] transition-colors hover:border-[#e4b269]/55 hover:text-[#f6c98e]"
          >
            <span>Open Reader Mode ↗</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
