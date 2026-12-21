"use client";

import { useEffect, useRef, useState } from "react";
import { portfolioData } from "@/data/portfolio";

export function ContactSection() {
  const { identity } = portfolioData;
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle"
  );
  const [responsePayload, setResponsePayload] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(identity.email);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      setStatus("error");
      setResponsePayload(
        JSON.stringify(
          {
            status: 400,
            error: "VALIDATION_FAILED",
            message: "Fields sender_name, reply_to, and payload are required.",
          },
          null,
          2
        )
      );
      return;
    }

    setStatus("sending");
    setResponsePayload(null);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
          website,
        }),
      });
      const data = await res.json().catch(() => ({
        status: res.status,
        ok: res.ok,
        error: res.ok ? undefined : "UNEXPECTED_RESPONSE",
        message: res.ok
          ? "Signal received."
          : `Server returned HTTP ${res.status}. Please email directly instead.`,
      }));
      if (!res.ok) {
        setStatus("error");
        setResponsePayload(JSON.stringify(data, null, 2));
        return;
      }

      setStatus("sent");
      setResponsePayload(JSON.stringify(data, null, 2));
      setName("");
      setEmail("");
      setMessage("");
      setWebsite("");
    } catch {
      setStatus("error");
      setResponsePayload(
        JSON.stringify(
          {
            status: 0,
            error: "NETWORK_ERROR",
            message:
              "Could not reach /api/contact. Please email directly instead.",
          },
          null,
          2
        )
      );
    }
  };

  return (
    <section id="contact" className="scroll-mt-16 py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div>
          <span className="font-mono text-xs tracking-wider text-[#e85a3c]">
            05 // CONNECT &amp; HANDSHAKE
          </span>
          <h2 className="font-editorial mt-2 text-3xl font-normal tracking-tight text-[#f7f0e6] sm:text-4xl">
            Let&apos;s build something resilient together.
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[#b2a395]">
            Interested in backend architecture, AI/LLM systems, or full-stack
            engineering roles? Open a connection below or ping me directly.
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="font-mono text-[11px] text-[#9a8b7e]">
                $ echo $CONTACT_EMAIL
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#f4ede2]/12 bg-[#120d10] px-3.5 py-2.5">
                <a
                  href={`mailto:${identity.email}`}
                  className="truncate font-mono text-sm text-[#e85a3c] hover:underline"
                >
                  {identity.email}
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  aria-live="polite"
                  className="shrink-0 rounded-full border border-[#f4ede2]/16 px-2.5 py-1 font-mono text-[11px] text-[#d5c6b8] transition-colors hover:border-[#e4b269]/55 hover:text-[#f6c98e]"
                >
                  {copied ? "copied ✓" : "copy"}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="font-mono text-[11px] text-[#9a8b7e]">
                $ cat endpoints.json
              </div>
              <ul className="mt-4 space-y-3">
                {identity.socials.map((social) => (
                  <li key={social.label}>
                    <a
                      href={social.url}
                      target="_blank"
                      rel="noreferrer"
                      className="group flex items-center justify-between rounded-xl border border-[#f4ede2]/10 bg-[#120d10] px-4 py-3 transition-colors hover:border-[#e4b269]/45"
                    >
                      <div>
                        <div className="font-mono text-xs text-[#f4ede2] transition-colors group-hover:text-[#f6c98e]">
                          {social.label}
                        </div>
                        <div className="font-mono text-[11px] text-[#9a8b7e]">
                          {social.handle}
                        </div>
                      </div>
                      <span className="font-mono text-xs text-[#9a8b7e] group-hover:text-[#e85a3c]">
                        ↗
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[#130e11] px-5 py-3 font-mono text-xs">
                <div>
                  <span className="text-[#e85a3c]">POST</span>{" "}
                  <span className="text-[#d5c6b8]">/api/contact</span>
                </div>
                <span className="text-[11px] text-[#9a8b7e]">
                  content-type: application/json
                </span>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 p-6">
                {/* Honeypot */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="contact-website">Website</label>
                  <input
                    id="contact-website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block font-mono text-[11px] text-[#b2a395]"
                    >
                      &quot;sender_name&quot;:
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      maxLength={120}
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (status === "error" || status === "sent") {
                          setStatus("idle");
                          setResponsePayload(null);
                        }
                      }}
                      placeholder="Jane Doe"
                      className="mt-1.5 w-full rounded-xl border border-[#f4ede2]/12 bg-[#120d10] px-3.5 py-2.5 font-mono text-xs text-[#f4ede2] placeholder:text-[#7d6e63] focus:border-[#e4b269]/60 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-email"
                      className="block font-mono text-[11px] text-[#b2a395]"
                    >
                      &quot;reply_to&quot;:
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      maxLength={200}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (status === "error" || status === "sent") {
                          setStatus("idle");
                          setResponsePayload(null);
                        }
                      }}
                      placeholder="jane@company.com"
                      className="mt-1.5 w-full rounded-xl border border-[#f4ede2]/12 bg-[#120d10] px-3.5 py-2.5 font-mono text-xs text-[#f4ede2] placeholder:text-[#7d6e63] focus:border-[#e4b269]/60 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block font-mono text-[11px] text-[#b2a395]"
                  >
                    &quot;payload&quot;:
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    required
                    maxLength={4000}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (status === "error" || status === "sent") {
                        setStatus("idle");
                        setResponsePayload(null);
                      }
                    }}
                    placeholder="Tell me about the system, role, or AI project you're building..."
                    className="mt-1.5 w-full rounded-xl border border-[#f4ede2]/12 bg-[#120d10] px-3.5 py-2.5 font-mono text-xs text-[#f4ede2] placeholder:text-[#7d6e63] focus:border-[#e4b269]/60 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="font-mono text-[11px] text-[#9a8b7e]">
                    TLS 1.3 · avg response &lt; 24h
                  </span>
                  <button
                    type="submit"
                    disabled={status === "sending"}
                    className="inline-flex items-center gap-2 rounded-full bg-[#e85a3c] px-5 py-2.5 font-mono text-xs font-semibold text-[#130d10] transition-colors hover:bg-[#f06e52] disabled:opacity-60"
                  >
                    <span>
                      {status === "sending"
                        ? "transmitting..."
                        : "curl -X POST --send"}
                    </span>
                  </button>
                </div>

                {responsePayload && (
                  <div
                    role={status === "error" ? "alert" : "status"}
                    aria-live="polite"
                    className={`mt-4 rounded-xl border p-3.5 font-mono text-xs ${
                      status === "sent"
                        ? "border-[#67b7a4]/35 bg-[#67b7a4]/10 text-[#7bd1bd]"
                        : "border-[#e85a3c]/35 bg-[#e85a3c]/10 text-[#f0876e]"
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
