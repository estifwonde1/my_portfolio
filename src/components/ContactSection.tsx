"use client";

import { useState } from "react";
import { portfolioData } from "@/data/portfolio";

export function ContactSection() {
  const { identity } = portfolioData;
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sent" | "error">("idle");
  const [responsePayload, setResponsePayload] = useState<string | null>(null);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(identity.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      setStatus("error");
      setResponsePayload(
        JSON.stringify(
          {
            status: 400,
            error: "VALIDATION_FAILED",
            message: "Fields name, email, and message are required.",
          },
          null,
          2
        )
      );
      return;
    }

    // Wire this handler to a Next.js Route Handler (e.g. /api/contact with Resend)
    // when you're ready to receive real messages in production.
    setStatus("sent");
    setResponsePayload(
      JSON.stringify(
        {
          status: 200,
          ok: true,
          message: `Handshake acknowledged for ${name.trim()}.`,
          note: "Demo response — wire POST /api/contact to Resend or Formspree for live delivery.",
        },
        null,
        2
      )
    );
    setName("");
    setEmail("");
    setMessage("");
  };

  return (
    <section id="contact" className="scroll-mt-16 py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div>
          <span className="font-mono text-xs tracking-wider text-emerald-400">
            05 // CONNECT &amp; HANDSHAKE
          </span>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Let&apos;s build something resilient together.
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Interested in backend architecture, AI/LLM systems, or full-stack engineering
            roles? Open a connection below or ping me directly.
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          {/* Left: Direct endpoints */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="font-mono text-[11px] text-slate-500">
                $ echo $CONTACT_EMAIL
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080c12] px-3.5 py-2.5">
                <a
                  href={`mailto:${identity.email}`}
                  className="truncate font-mono text-sm text-emerald-300 hover:underline"
                >
                  {identity.email}
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="shrink-0 rounded border border-slate-700 px-2.5 py-1 font-mono text-[11px] text-slate-300 transition-colors hover:border-emerald-500/50 hover:text-emerald-300"
                >
                  {copied ? "copied ✓" : "copy"}
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="font-mono text-[11px] text-slate-500">
                $ cat endpoints.json
              </div>
              <ul className="mt-4 space-y-3">
                {identity.socials.map((social) => (
                  <li key={social.label}>
                    <a
                      href={social.url}
                      target="_blank"
                      rel="noreferrer"
                      className="group flex items-center justify-between rounded-lg border border-slate-800/80 bg-[#080c12] px-4 py-3 transition-colors hover:border-emerald-500/40"
                    >
                      <div>
                        <div className="font-mono text-xs text-white group-hover:text-emerald-300 transition-colors">
                          {social.label}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {social.handle}
                        </div>
                      </div>
                      <span className="font-mono text-xs text-slate-500 group-hover:text-emerald-400">
                        ↗
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right: Terminal-style POST /api/contact form */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[#0a0e14] px-5 py-3 font-mono text-xs">
                <div>
                  <span className="text-emerald-400">POST</span>{" "}
                  <span className="text-slate-300">/api/v1/contact</span>
                </div>
                <span className="text-[11px] text-slate-500">
                  content-type: application/json
                </span>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block font-mono text-[11px] text-slate-400"
                    >
                      &quot;sender_name&quot;:
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jane Doe"
                      className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#080c12] px-3.5 py-2.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/60 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-email"
                      className="block font-mono text-[11px] text-slate-400"
                    >
                      &quot;reply_to&quot;:
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="jane@company.com"
                      className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#080c12] px-3.5 py-2.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/60 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block font-mono text-[11px] text-slate-400"
                  >
                    &quot;payload&quot;:
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell me about the system, role, or AI project you're building..."
                    className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#080c12] px-3.5 py-2.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/60 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="font-mono text-[11px] text-slate-500">
                    TLS 1.3 · avg response &lt; 24h
                  </span>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 font-mono text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
                  >
                    <span>curl -X POST --send</span>
                  </button>
                </div>

                {responsePayload && (
                  <div
                    className={`mt-4 rounded-lg border p-3.5 font-mono text-xs ${
                      status === "sent"
                        ? "border-emerald-500/30 bg-emerald-500/[0.06] text-emerald-300"
                        : "border-rose-500/30 bg-rose-500/[0.06] text-rose-300"
                    }`}
                  >
                    <pre className="whitespace-pre-wrap break-words">
                      {responsePayload}
                    </pre>
                  </div>
                )}
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
