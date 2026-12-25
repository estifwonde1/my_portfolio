"use client";

import { useEffect, useRef, useState } from "react";
import { portfolioData, type ProjectItem } from "@/data/portfolio";
import {
  MEMORY_SHARDS,
  STORY_SEQUENCE,
  WORLD_LANDMARKS,
  WORLD_PALETTES,
  type LandmarkId,
  type WorldPaletteId,
} from "@/data/world";
import { InteractiveTerminal } from "@/components/InteractiveTerminal";

interface StoryInspectorDrawerProps {
  landmarkId: LandmarkId | null;
  focusedProjectId: string | null;
  shardId: string | null;
  journalOpen: boolean;
  discoveredLandmarks: LandmarkId[];
  discoveredShards: string[];
  paletteId: WorldPaletteId;
  onClose: () => void;
  onNavigateChapter: (id: LandmarkId) => void;
  onSelectShard: (id: string) => void;
  onFlyToShard: (id: string) => void;
  onOpenJournal: () => void;
  onSelectProject: (projectId: string) => void;
  onSetPalette: (palette: WorldPaletteId) => void;
  onResetProgress: () => void;
  onOverview: () => void;
}

const statusBadgeStyles: Record<ProjectItem["status"], string> = {
  PRODUCTION: "border-[#67b7a4]/40 bg-[#67b7a4]/12 text-[#7bd1bd]",
  OPEN_SOURCE: "border-[#4b7cf5]/40 bg-[#4b7cf5]/12 text-[#85a8ff]",
  ACTIVE_DEV: "border-[#e4b269]/40 bg-[#e4b269]/12 text-[#f0c784]",
};

export function StoryInspectorDrawer({
  landmarkId,
  focusedProjectId,
  shardId,
  journalOpen,
  discoveredLandmarks,
  discoveredShards,
  paletteId,
  onClose,
  onNavigateChapter,
  onSelectShard,
  onFlyToShard,
  onOpenJournal,
  onSelectProject,
  onSetPalette,
  onResetProgress,
  onOverview,
}: StoryInspectorDrawerProps) {
  const drawerRef = useRef<HTMLElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const copyLinkTimerRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (copyLinkTimerRef.current !== null) {
        window.clearTimeout(copyLinkTimerRef.current);
      }
    };
  }, []);

  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactWebsite, setContactWebsite] = useState("");
  const [contactStatus, setContactStatus] = useState<
    "idle" | "sending" | "sent" | "error"
  >("idle");
  const [contactResponse, setContactResponse] = useState<string | null>(null);
  const [activeStackTab, setActiveStackTab] = useState<string>("all");
  const [confirmReset, setConfirmReset] = useState(false);

  const isOpen = landmarkId !== null || shardId !== null || journalOpen;

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeBtnRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setConfirmReset(false);
        onCloseRef.current();
        return;
      }
      if (e.key === "Tab" && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (
            document.activeElement === first ||
            !drawerRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !drawerRef.current.contains(document.activeElement)
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen]);

  useEffect(() => {
    if (bodyScrollRef.current) {
      bodyScrollRef.current.scrollTop = 0;
    }
  }, [landmarkId, shardId, journalOpen]);

  const landmark = landmarkId
    ? WORLD_LANDMARKS.find((l) => l.id === landmarkId) ?? null
    : null;
  const shard = shardId
    ? MEMORY_SHARDS.find((s) => s.id === shardId) ?? null
    : null;

  if (!landmark && !shard && !journalOpen) return null;

  const pal = WORLD_PALETTES[paletteId];
  const isLight = pal.uiTheme === "light";
  const accentBtnText = isLight ? "text-white" : "text-[#130d10]";

  const chapterIndex = landmark ? STORY_SEQUENCE.indexOf(landmark.id) : -1;
  const prevChapter =
    chapterIndex > 0 ? STORY_SEQUENCE[chapterIndex - 1] : null;
  const nextChapter =
    chapterIndex >= 0 && chapterIndex < STORY_SEQUENCE.length - 1
      ? STORY_SEQUENCE[chapterIndex + 1]
      : null;

  const activeProject =
    portfolioData.projects.find((p) => p.id === focusedProjectId) ??
    portfolioData.projects[0];

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(portfolioData.identity.email);
      setCopiedEmail(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedEmail(false);
      }, 1800);
    } catch {
      setCopiedEmail(false);
    }
  };

  const handleCopyZoneLink = async () => {
    if (!landmark) return;
    try {
      const shareUrl = new URL(window.location.href);
      shareUrl.searchParams.delete("mode");
      shareUrl.searchParams.set("zone", landmark.id);
      await navigator.clipboard.writeText(shareUrl.toString());
      setCopiedLink(true);
      if (copyLinkTimerRef.current !== null) {
        window.clearTimeout(copyLinkTimerRef.current);
      }
      copyLinkTimerRef.current = window.setTimeout(() => {
        copyLinkTimerRef.current = null;
        setCopiedLink(false);
      }, 1800);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) {
      setContactStatus("error");
      setContactResponse(
        JSON.stringify(
          {
            status: 400,
            error: "VALIDATION_FAILED",
            message: "sender_name, reply_to, and payload are required.",
          },
          null,
          2
        )
      );
      return;
    }

    setContactStatus("sending");
    setContactResponse(null);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: contactName.trim(),
          email: contactEmail.trim(),
          message: contactMessage.trim(),
          website: contactWebsite,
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
        setContactStatus("error");
        setContactResponse(JSON.stringify(data, null, 2));
        return;
      }

      setContactStatus("sent");
      setContactResponse(JSON.stringify(data, null, 2));
      setContactName("");
      setContactEmail("");
      setContactMessage("");
      setContactWebsite("");
    } catch {
      setContactStatus("error");
      setContactResponse(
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

  const drawerShell = isLight
    ? "border-[#161314]/16 bg-[#f7f2ea]/95 text-[#191516] shadow-[0_28px_90px_-18px_rgba(22,19,20,0.28)]"
    : "border-[#f4ede2]/14 bg-[#140e11]/94 text-[#f4ede2] shadow-[0_28px_90px_-18px_rgba(0,0,0,0.92)]";
  const cardSurface = isLight
    ? "border-[#161314]/12 bg-[#efe8dc]/90"
    : "border-[#f4ede2]/10 bg-[#1b1317]/90";
  const insetSurface = isLight
    ? "border-[#161314]/12 bg-[#e7dfd1]/85"
    : "border-[#f4ede2]/10 bg-[#110c0f]";
  const bodyText = isLight ? "text-[#322c27]" : "text-[#d6c8ba]";
  const mutedText = isLight ? "text-[#5c5249]" : "text-[#b2a395]";

  return (
    <aside
      ref={drawerRef}
      role="dialog"
      aria-modal="true"
      aria-label={
        landmark
          ? landmark.title
          : shard
            ? shard.title
            : "Latent Field Journal"
      }
      className={`pointer-events-auto fixed bottom-3 right-3 top-16 z-40 flex w-[calc(100vw-1.5rem)] max-w-[510px] flex-col overflow-hidden rounded-3xl border backdrop-blur-2xl sm:bottom-4 sm:right-4 sm:top-20 ${drawerShell}`}
    >
      {/* Top Header */}
      <div
        className={`flex items-start justify-between gap-3 border-b px-6 py-4 ${
          isLight
            ? "border-[#161314]/10 bg-[#efe8dc]/80"
            : "border-[#f4ede2]/10 bg-[#191115]/80"
        }`}
      >
        <div>
          {landmark ? (
            <>
              <div
                className={`flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] ${mutedText}`}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: landmark.color }}
                />
                <span>{landmark.chapter}</span>
                <span>·</span>
                <span>{landmark.subtitle}</span>
              </div>
              <h2 className="font-editorial mt-1 text-2xl font-medium tracking-wide">
                {landmark.title}
              </h2>
            </>
          ) : shard ? (
            <>
              <div
                className={`flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] ${mutedText}`}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: shard.color }}
                />
                <span>
                  {shard.code} {"//"} {shard.region.toUpperCase()}
                </span>
              </div>
              <h2 className="font-editorial mt-1 text-2xl font-medium tracking-wide">
                {shard.title}
              </h2>
            </>
          ) : (
            <>
              <div
                className={`flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] ${mutedText}`}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: pal.uiAccent }}
                />
                <span>CODEX // SANCTUARIES &amp; LATENT ECHOES</span>
              </div>
              <h2 className="font-editorial mt-1 text-2xl font-medium tracking-wide">
                Field Journal
              </h2>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {landmark && (
            <button
              type="button"
              onClick={handleCopyZoneLink}
              aria-live="polite"
              title="Copy direct link to this sanctuary"
              className={`rounded-full border px-2.5 py-1 font-mono text-[10px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
                isLight
                  ? "border-[#161314]/15 text-[#5c5249] hover:border-[#2048d5] hover:text-[#161314] focus-visible:outline-[#2048d5]"
                  : "border-[#f4ede2]/15 text-[#b2a395] hover:border-[#e4b269] hover:text-[#f4ede2] focus-visible:outline-[#e4b269]"
              }`}
            >
              {copiedLink ? "copied ✓" : "link"}
            </button>
          )}
          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => {
              setConfirmReset(false);
              onClose();
            }}
            aria-label="Close inspector and return to free roam"
            className={`rounded-full border px-3 py-1 font-mono text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
              isLight
                ? "border-[#161314]/15 hover:border-[#2048d5] focus-visible:outline-[#2048d5]"
                : "border-[#f4ede2]/15 hover:border-[#e4b269] focus-visible:outline-[#e4b269]"
            }`}
          >
            ×
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div ref={bodyScrollRef} className="flex-1 overflow-y-auto px-6 py-5">
        {/* FIELD JOURNAL / CODEX VIEW */}
        {journalOpen && !landmark && !shard && (
          <div className="space-y-5">
            {/* Progress summary */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className={`rounded-2xl border p-3.5 ${cardSurface}`}>
                <div className={`font-mono text-[10px] tracking-wider ${mutedText}`}>
                  SANCTUARIES AWAKENED
                </div>
                <div className="mt-1 font-mono text-lg font-semibold">
                  <span style={{ color: pal.uiAccent }}>
                    {discoveredLandmarks.length}
                  </span>
                  <span className={`text-sm ${mutedText}`}>
                    {" "}
                    / {WORLD_LANDMARKS.length}
                  </span>
                </div>
              </div>
              <div className={`rounded-2xl border p-3.5 ${cardSurface}`}>
                <div className={`font-mono text-[10px] tracking-wider ${mutedText}`}>
                  LATENT ECHOES RECOVERED
                </div>
                <div className="mt-1 font-mono text-lg font-semibold">
                  <span style={{ color: pal.uiAccentSecondary }}>
                    {discoveredShards.length}
                  </span>
                  <span className={`text-sm ${mutedText}`}>
                    {" "}
                    / {MEMORY_SHARDS.length}
                  </span>
                </div>
              </div>
            </div>

            {/* Six Sanctuaries Atlas */}
            <div className={`rounded-2xl border p-4 ${cardSurface}`}>
              <div
                className="font-mono text-[10px] tracking-[0.14em]"
                style={{ color: pal.uiAccent }}
              >
                01 // SANCTUARIES ATLAS (KEYS 1–6)
              </div>
              <div className="mt-3 space-y-2">
                {WORLD_LANDMARKS.map((lm) => {
                  const visited = discoveredLandmarks.includes(lm.id);
                  return (
                    <button
                      key={lm.id}
                      type="button"
                      onClick={() => onNavigateChapter(lm.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${insetSurface} ${
                        isLight
                          ? "hover:border-[#2048d5]"
                          : "hover:border-[#e4b269]/60"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 font-mono text-[10px]">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{
                              backgroundColor: lm.color,
                              opacity: visited ? 1 : 0.4,
                            }}
                          />
                          <span className={mutedText}>{lm.chapter}</span>
                          {visited && (
                            <span style={{ color: lm.color }}>✦</span>
                          )}
                        </div>
                        <div className="font-editorial mt-0.5 truncate text-lg font-medium">
                          {lm.title}
                        </div>
                      </div>
                      <span
                        className="shrink-0 font-mono text-[10px]"
                        style={{ color: pal.uiAccent }}
                      >
                        Glide →
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Eight Latent Echoes Codex */}
            <div className={`rounded-2xl border p-4 ${cardSurface}`}>
              <div
                className="font-mono text-[10px] tracking-[0.14em]"
                style={{ color: pal.uiAccentSecondary }}
              >
                02 // HIDDEN LATENT ECHOES
              </div>
              <p className={`mt-1 text-xs leading-relaxed ${mutedText}`}>
                Eight fragments drift across the outer dunes and abyss. Press{" "}
                <strong className="text-current">[F]</strong> in flight to pulse
                a resonance wave.
              </p>

              <div className="mt-3 space-y-2">
                {MEMORY_SHARDS.map((item) => {
                  const found = discoveredShards.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border px-3.5 py-3 ${insetSurface}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-mono text-[10px]">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{
                              backgroundColor: found ? item.color : "#8a7b70",
                              opacity: found ? 1 : 0.45,
                            }}
                          />
                          <span className={mutedText}>
                            {item.code} · {item.region}
                          </span>
                        </div>

                        {found ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectShard(item.id)}
                              className="font-mono text-[10px] hover:underline"
                              style={{ color: pal.uiAccent }}
                            >
                              Read
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onFlyToShard(item.id);
                                onSelectShard(item.id);
                              }}
                              className={`font-mono text-[10px] hover:underline ${mutedText}`}
                            >
                              Fly →
                            </button>
                          </div>
                        ) : (
                          <span className={`font-mono text-[10px] ${mutedText}`}>
                            uncharted
                          </span>
                        )}
                      </div>

                      {found ? (
                        <div className="font-editorial mt-1 text-base font-medium">
                          {item.title}
                        </div>
                      ) : (
                        <p className={`mt-1 font-editorial text-sm italic ${mutedText}`}>
                          &ldquo;{item.hint}&rdquo;
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Atmosphere Palettes */}
            <div className={`rounded-2xl border p-4 ${cardSurface}`}>
              <div
                className="font-mono text-[10px] tracking-[0.14em]"
                style={{ color: pal.uiAccent }}
              >
                03 // ATMOSPHERE PALETTE
              </div>
              <div className="mt-3 grid gap-2">
                {(
                  ["terracotta", "alabaster", "indigo"] as WorldPaletteId[]
                ).map((p) => {
                  const cfg = WORLD_PALETTES[p];
                  const active = paletteId === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onSetPalette(p)}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${insetSurface}`}
                      style={
                        active
                          ? {
                              borderColor: pal.uiAccent,
                              backgroundColor: `${pal.uiAccent}16`,
                            }
                          : undefined
                      }
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-semibold">
                          {cfg.name}
                        </div>
                        <div className={`mt-0.5 text-[11px] ${mutedText}`}>
                          {cfg.subtitle}
                        </div>
                      </div>
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/25"
                        style={{ backgroundColor: cfg.uiAccent }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Reset journey progress */}
            {(discoveredLandmarks.length > 0 || discoveredShards.length > 0) && (
              <div
                className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 font-mono text-[11px] ${cardSurface}`}
              >
                <span className={mutedText}>
                  {confirmReset
                    ? "Clear all discovered sanctuaries & echoes?"
                    : "Replay exploration from scratch"}
                </span>
                {confirmReset ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetProgress();
                        setConfirmReset(false);
                      }}
                      className="rounded-full bg-[#e85a3c] px-3 py-1 text-[10px] font-semibold text-[#130d10]"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className={`text-[10px] ${mutedText}`}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className={`rounded-full border px-3 py-1 text-[10px] transition-colors ${insetSurface} hover:border-[#e85a3c]`}
                  >
                    Reset Journey
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* MEMORY SHARD / LATENT ANOMALY VIEW */}
        {shard && (
          <div className="space-y-5">
            <div
              className={`rounded-2xl border p-4 font-editorial text-base italic leading-relaxed ${cardSurface} ${mutedText}`}
            >
              &ldquo;{shard.hint}&rdquo;
            </div>

            <p className={`text-sm leading-relaxed ${bodyText}`}>{shard.body}</p>

            {shard.unlocksPalette && (
              <div
                className={`rounded-2xl border p-4 ${cardSurface}`}
                style={{ borderColor: `${pal.uiAccent}55` }}
              >
                <div
                  className="font-mono text-[11px] font-semibold tracking-wider"
                  style={{ color: pal.uiAccent }}
                >
                  ✦ GALLERY ATMOSPHERES
                </div>
                <p className={`mt-1.5 text-xs leading-relaxed ${bodyText}`}>
                  Shift the entire Latent Drift between volcanic Cinnabar,
                  sunlit Chalk &amp; Klein gallery daylight, and Nocturne
                  indigo.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(
                    ["terracotta", "alabaster", "indigo"] as WorldPaletteId[]
                  ).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onSetPalette(p)}
                      className={`rounded-full border px-3.5 py-1 font-mono text-[11px] transition-colors ${
                        paletteId === p
                          ? "font-semibold"
                          : `${mutedText} hover:opacity-100`
                      }`}
                      style={
                        paletteId === p
                          ? {
                              borderColor: pal.uiAccent,
                              backgroundColor: `${pal.uiAccent}1f`,
                              color: pal.uiAccent,
                            }
                          : undefined
                      }
                    >
                      {WORLD_PALETTES[p].name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div
              className={`rounded-2xl border p-4 font-mono text-[11px] ${cardSurface}`}
            >
              <div style={{ color: pal.uiAccent }}>
                LATENT ECHOES RECOVERED: {discoveredShards.length} /{" "}
                {MEMORY_SHARDS.length}
              </div>
              <p className={`mt-1 ${mutedText}`}>
                Drift beyond the outer ridges and press [F] to pulse a resonance
                wave across the dunes.
              </p>
            </div>
          </div>
        )}

        {/* CHAPTER I: THE LATENT CORE */}
        {landmark?.id === "core" && (
          <div className="space-y-5">
            <blockquote
              className={`rounded-2xl border-l-2 px-4 py-3 font-editorial text-base italic leading-relaxed ${cardSurface}`}
              style={{ borderLeftColor: landmark.color }}
            >
              &ldquo;{landmark.loreQuote}&rdquo;
            </blockquote>

            <div>
              <div
                className="font-mono text-xs"
                style={{ color: pal.uiAccent }}
              >
                {portfolioData.identity.name} · {portfolioData.identity.role}
              </div>
              <p className={`mt-2.5 text-sm leading-relaxed ${bodyText}`}>
                {portfolioData.about.intro}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {portfolioData.heroMetrics.map((m) => (
                <div
                  key={m.label}
                  className={`rounded-xl border px-3.5 py-2.5 ${cardSurface}`}
                >
                  <div className={`font-mono text-[10px] ${mutedText}`}>
                    {m.label}
                  </div>
                  <div
                    className="mt-0.5 font-mono text-sm font-semibold"
                    style={{ color: pal.uiAccent }}
                  >
                    {m.value}
                  </div>
                </div>
              ))}
            </div>

            <div className={`rounded-2xl border p-4 ${cardSurface}`}>
              <div
                className="font-mono text-[11px]"
                style={{ color: pal.uiAccentSecondary }}
              >
                # engineering_principles.md
              </div>
              <ul className="mt-3 space-y-2.5">
                {portfolioData.about.philosophy.map((p, idx) => (
                  <li
                    key={p}
                    className={`flex gap-2.5 text-xs leading-relaxed ${bodyText}`}
                  >
                    <span
                      className="font-mono"
                      style={{ color: pal.uiAccent }}
                    >
                      0{idx + 1}.
                    </span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5">
              {portfolioData.about.pillars.map((pillar) => (
                <div
                  key={pillar.code}
                  className={`rounded-2xl border p-4 ${cardSurface}`}
                >
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span style={{ color: pal.uiAccent }}>[{pillar.code}]</span>
                    <span className={mutedText}>manifold::active</span>
                  </div>
                  <h3 className="font-editorial mt-1.5 text-lg font-medium">
                    {pillar.title}
                  </h3>
                  <p className={`mt-1 text-xs leading-relaxed ${mutedText}`}>
                    {pillar.description}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {pillar.tags.map((tag) => (
                      <span
                        key={tag}
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${insetSurface}`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CHAPTER II: THE ATTENTION CATHEDRAL (PROJECTS) */}
        {landmark?.id === "forge" && activeProject && (
          <div className="space-y-5">
            <blockquote
              className={`rounded-2xl border-l-2 px-4 py-3 font-editorial text-base italic leading-relaxed ${cardSurface}`}
              style={{ borderLeftColor: landmark.color }}
            >
              &ldquo;{landmark.loreQuote}&rdquo;
            </blockquote>

            <div>
              <div
                className={`mb-2 font-mono text-[10px] uppercase tracking-wider ${mutedText}`}
              >
                Select architecture (or click its sculpture in the Cathedral):
              </div>
              <div className="grid grid-cols-2 gap-2">
                {portfolioData.projects.map((proj) => {
                  const selected = proj.id === activeProject.id;
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => onSelectProject(proj.id)}
                      className={`rounded-xl border px-3 py-2 text-left transition-colors ${cardSurface}`}
                      style={
                        selected
                          ? {
                              borderColor: pal.uiAccent,
                              backgroundColor: `${pal.uiAccent}18`,
                            }
                          : undefined
                      }
                    >
                      <div className="font-mono text-xs font-semibold">
                        {proj.name}
                      </div>
                      <div
                        className={`mt-0.5 truncate font-mono text-[10px] ${mutedText}`}
                      >
                        {proj.status}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`rounded-2xl border p-4 ${cardSurface}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`font-mono text-[11px] ${mutedText}`}>
                  ~/systems/{activeProject.slug}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${statusBadgeStyles[activeProject.status]}`}
                >
                  {activeProject.status}
                </span>
              </div>

              <h3 className="font-editorial mt-2 text-2xl font-medium">
                {activeProject.name}
              </h3>
              <p
                className="mt-0.5 font-mono text-xs"
                style={{ color: pal.uiAccentSecondary }}
              >
                {activeProject.tagline}
              </p>
              <p className={`mt-2.5 text-xs leading-relaxed ${bodyText}`}>
                {activeProject.description}
              </p>

              <div
                className={`mt-4 grid grid-cols-3 gap-2 rounded-xl border p-2.5 ${insetSurface}`}
              >
                {activeProject.metrics.map((metric) => (
                  <div key={metric.label}>
                    <div className={`font-mono text-[9px] ${mutedText}`}>
                      {metric.label}
                    </div>
                    <div
                      className="mt-0.5 font-mono text-xs font-semibold"
                      style={{ color: pal.uiAccent }}
                    >
                      {metric.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className={`mt-4 rounded-xl border p-3 ${insetSurface}`}>
                <div
                  className="font-mono text-[10px]"
                  style={{ color: pal.uiAccent }}
                >
                  $ cat {activeProject.slug}/architecture.flow
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  {activeProject.architectureFlow.map((step, i) => (
                    <span key={step} className="inline-flex items-center gap-1.5">
                      <span
                        className={`rounded border px-2 py-0.5 ${cardSurface}`}
                      >
                        {step}
                      </span>
                      {i < activeProject.architectureFlow.length - 1 && (
                        <span style={{ color: pal.uiAccent }}>→</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>

              <ul className="mt-4 space-y-2">
                {activeProject.highlights.map((h) => (
                  <li
                    key={h}
                    className={`flex gap-2 text-xs leading-relaxed ${bodyText}`}
                  >
                    <span style={{ color: pal.uiAccent }}>▸</span>
                    <span>{h}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {activeProject.stack.map((tech) => (
                  <span
                    key={tech}
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${insetSurface}`}
                  >
                    {tech}
                  </span>
                ))}
              </div>

              <div
                className={`mt-4 flex items-center gap-4 border-t pt-3 font-mono text-xs ${
                  isLight ? "border-[#161314]/10" : "border-[#f4ede2]/10"
                }`}
              >
                <a
                  href={activeProject.repoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                >
                  source_repo ↗
                </a>
                {activeProject.demoUrl && (
                  <a
                    href={activeProject.demoUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: pal.uiAccent }}
                    className="hover:underline"
                  >
                    live_demo ↗
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

        {/* CHAPTER III: THE EMBEDDING ARCHIPELAGO (STACK) */}
        {landmark?.id === "constellation" && (
          <div className="space-y-4">
            <blockquote
              className={`rounded-2xl border-l-2 px-4 py-3 font-editorial text-base italic leading-relaxed ${cardSurface}`}
              style={{ borderLeftColor: landmark.color }}
            >
              &ldquo;{landmark.loreQuote}&rdquo;
            </blockquote>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveStackTab("all")}
                className={`rounded-full border px-3 py-1 font-mono text-[11px] transition-colors ${cardSurface}`}
                style={
                  activeStackTab === "all"
                    ? { borderColor: pal.uiAccent, color: pal.uiAccent }
                    : undefined
                }
              >
                all_clusters
              </button>
              {portfolioData.stack.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveStackTab(cat.id)}
                  className={`rounded-full border px-3 py-1 font-mono text-[11px] transition-colors ${cardSurface}`}
                  style={
                    activeStackTab === cat.id
                      ? { borderColor: pal.uiAccent, color: pal.uiAccent }
                      : undefined
                  }
                >
                  {cat.id}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {portfolioData.stack
                .filter(
                  (c) => activeStackTab === "all" || c.id === activeStackTab
                )
                .map((category) => (
                  <div
                    key={category.id}
                    className={`overflow-hidden rounded-2xl border ${cardSurface}`}
                  >
                    <div
                      className={`flex items-center justify-between border-b px-4 py-2 font-mono text-[11px] ${
                        isLight
                          ? "border-[#161314]/10 bg-[#e7dfd1]/70"
                          : "border-[#f4ede2]/10 bg-[#120c0f]/80"
                      }`}
                    >
                      <span style={{ color: pal.uiAccent }}>
                        $ {category.command}
                      </span>
                      <span className={mutedText}>
                        {category.items.length} vectors
                      </span>
                    </div>
                    <div className="p-4">
                      <h3 className="font-editorial text-lg font-medium">
                        {category.label}
                      </h3>
                      <p className={`mt-1 text-xs ${mutedText}`}>
                        {category.description}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {category.items.map((item) => (
                          <span
                            key={item.name}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] ${insetSurface}`}
                          >
                            <span>{item.name}</span>
                            {item.tag && (
                              <span className={`text-[9px] ${mutedText}`}>
                                [{item.tag}]
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* CHAPTER IV: THE LATENT STRATA (EXPERIENCE) */}
        {landmark?.id === "chronicle" && (
          <div className="space-y-4">
            <blockquote
              className={`rounded-2xl border-l-2 px-4 py-3 font-editorial text-base italic leading-relaxed ${cardSurface}`}
              style={{ borderLeftColor: landmark.color }}
            >
              &ldquo;{landmark.loreQuote}&rdquo;
            </blockquote>

            <div className="space-y-3.5">
              {portfolioData.experience.map((exp, idx) => (
                <div
                  key={exp.commitHash}
                  className={`rounded-2xl border p-4 ${cardSurface}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                    <div className="flex items-center gap-2">
                      <span style={{ color: pal.uiAccentSecondary }}>
                        commit {exp.commitHash}
                      </span>
                      {idx === 0 && (
                        <span
                          className="rounded-full border px-2 py-0.5 text-[9px]"
                          style={{
                            borderColor: `${pal.uiAccent}55`,
                            color: pal.uiAccent,
                          }}
                        >
                          HEAD -&gt; main
                        </span>
                      )}
                    </div>
                    <span className={mutedText}>{exp.period}</span>
                  </div>

                  <h3 className="font-editorial mt-2 text-xl font-medium">
                    {exp.role}
                  </h3>
                  <div
                    className="font-mono text-xs"
                    style={{ color: pal.uiAccent }}
                  >
                    @ {exp.company} · {exp.location}
                  </div>
                  <p className={`mt-2 text-xs leading-relaxed ${mutedText}`}>
                    {exp.summary}
                  </p>

                  <ul className="mt-3 space-y-1.5">
                    {exp.impact.map((bullet) => (
                      <li
                        key={bullet}
                        className={`flex gap-2 text-xs leading-relaxed ${bodyText}`}
                      >
                        <span
                          className="font-mono"
                          style={{ color: pal.uiAccent }}
                        >
                          +
                        </span>
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>

                  <div
                    className={`mt-3 flex flex-wrap gap-1 border-t pt-3 ${
                      isLight ? "border-[#161314]/10" : "border-[#f4ede2]/10"
                    }`}
                  >
                    {exp.stack.map((tech) => (
                      <span
                        key={tech}
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${insetSurface}`}
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CHAPTER V: THE PROMPT APERTURE (TERMINAL) */}
        {landmark?.id === "obelisk" && (
          <div className="space-y-4">
            <blockquote
              className={`rounded-2xl border-l-2 px-4 py-3 font-editorial text-base italic leading-relaxed ${cardSurface}`}
              style={{ borderLeftColor: landmark.color }}
            >
              &ldquo;{landmark.loreQuote}&rdquo;
            </blockquote>

            <div
              className={`rounded-xl border px-3.5 py-2 font-mono text-[11px] ${cardSurface}`}
            >
              Try direct commands:{" "}
              <span style={{ color: pal.uiAccent }}>warp forge</span>,{" "}
              <span style={{ color: pal.uiAccent }}>warp beacon</span>,{" "}
              <span style={{ color: pal.uiAccentSecondary }}>scan</span>,{" "}
              <span>overview</span>
            </div>

            <InteractiveTerminal
              theme={isLight ? "light" : "dark"}
              onWarpLandmark={(dest) => onNavigateChapter(dest)}
              onOverview={onOverview}
              onOpenJournal={onOpenJournal}
              worldStats={{
                landmarksFound: discoveredLandmarks.length,
                totalLandmarks: WORLD_LANDMARKS.length,
                shardsFound: discoveredShards.length,
                totalShards: MEMORY_SHARDS.length,
              }}
            />
          </div>
        )}

        {/* CHAPTER VI: THE ECLIPSE GATE (CONTACT) */}
        {landmark?.id === "beacon" && (
          <div className="space-y-4">
            <blockquote
              className={`rounded-2xl border-l-2 px-4 py-3 font-editorial text-base italic leading-relaxed ${cardSurface}`}
              style={{ borderLeftColor: landmark.color }}
            >
              &ldquo;{landmark.loreQuote}&rdquo;
            </blockquote>

            <div className={`rounded-2xl border p-4 ${cardSurface}`}>
              <div className={`font-mono text-[10px] ${mutedText}`}>
                $ echo $CONTACT_EMAIL
              </div>
              <div
                className={`mt-2 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${insetSurface}`}
              >
                <a
                  href={`mailto:${portfolioData.identity.email}`}
                  style={{ color: pal.uiAccent }}
                  className="truncate font-mono text-xs hover:underline"
                >
                  {portfolioData.identity.email}
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  aria-live="polite"
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${cardSurface}`}
                >
                  {copiedEmail ? "copied ✓" : "copy"}
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {portfolioData.identity.socials.map((s) => (
                  <a
                    key={s.label}
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className={`rounded-full border px-3 py-1 font-mono text-[11px] transition-colors ${insetSurface}`}
                  >
                    {s.label} ↗
                  </a>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleContactSubmit}
              className={`space-y-3 rounded-2xl border p-4 ${cardSurface}`}
            >
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span>
                  <span style={{ color: pal.uiAccent }}>POST</span>{" "}
                  <span>/api/contact</span>
                </span>
                <span className={`text-[10px] ${mutedText}`}>TLS 1.3</span>
              </div>

              {/* Honeypot field for bot filtering */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="world-contact-website">Website</label>
                <input
                  id="world-contact-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={contactWebsite}
                  onChange={(e) => setContactWebsite(e.target.value)}
                />
              </div>

              <div>
                <label
                  htmlFor="world-contact-name"
                  className={`block font-mono text-[10px] ${mutedText}`}
                >
                  &quot;sender_name&quot;:
                </label>
                <input
                  id="world-contact-name"
                  type="text"
                  required
                  maxLength={120}
                  value={contactName}
                  onChange={(e) => {
                    setContactName(e.target.value);
                    if (contactStatus === "error" || contactStatus === "sent") {
                      setContactStatus("idle");
                      setContactResponse(null);
                    }
                  }}
                  placeholder="Your name"
                  className={`mt-1 w-full rounded-xl border px-3 py-2 font-mono text-xs focus:outline-none ${insetSurface}`}
                />
              </div>

              <div>
                <label
                  htmlFor="world-contact-email"
                  className={`block font-mono text-[10px] ${mutedText}`}
                >
                  &quot;reply_to&quot;:
                </label>
                <input
                  id="world-contact-email"
                  type="email"
                  required
                  maxLength={200}
                  value={contactEmail}
                  onChange={(e) => {
                    setContactEmail(e.target.value);
                    if (contactStatus === "error" || contactStatus === "sent") {
                      setContactStatus("idle");
                      setContactResponse(null);
                    }
                  }}
                  placeholder="you@domain.com"
                  className={`mt-1 w-full rounded-xl border px-3 py-2 font-mono text-xs focus:outline-none ${insetSurface}`}
                />
              </div>

              <div>
                <label
                  htmlFor="world-contact-msg"
                  className={`block font-mono text-[10px] ${mutedText}`}
                >
                  &quot;payload&quot;:
                </label>
                <textarea
                  id="world-contact-msg"
                  rows={3}
                  required
                  maxLength={4000}
                  value={contactMessage}
                  onChange={(e) => {
                    setContactMessage(e.target.value);
                    if (contactStatus === "error" || contactStatus === "sent") {
                      setContactStatus("idle");
                      setContactResponse(null);
                    }
                  }}
                  placeholder="Tell me about the system, collaboration, or idea..."
                  className={`mt-1 w-full rounded-xl border px-3 py-2 font-mono text-xs focus:outline-none ${insetSurface}`}
                />
              </div>

              <button
                type="submit"
                disabled={contactStatus === "sending"}
                className={`w-full rounded-full px-4 py-2.5 font-mono text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-60 ${accentBtnText}`}
                style={{ backgroundColor: pal.uiAccent }}
              >
                {contactStatus === "sending"
                  ? "transmitting..."
                  : "transmit_signal --send"}
              </button>

              {contactResponse && (
                <pre
                  role={contactStatus === "error" ? "alert" : "status"}
                  aria-live="polite"
                  className={`mt-2 whitespace-pre-wrap break-words rounded-xl border p-3 font-mono text-[11px] ${
                    contactStatus === "sent"
                      ? "border-[#67b7a4]/40 bg-[#67b7a4]/12 text-[#67b7a4]"
                      : "border-[#e85a3c]/40 bg-[#e85a3c]/12 text-[#e85a3c]"
                  }`}
                >
                  {contactResponse}
                </pre>
              )}
            </form>
          </div>
        )}
      </div>

      {/* Bottom Footer for Shard View */}
      {shard && !landmark && (
        <div
          className={`flex items-center justify-between gap-2 border-t px-5 py-3 font-mono text-[11px] ${
            isLight
              ? "border-[#161314]/10 bg-[#efe8dc]/90"
              : "border-[#f4ede2]/10 bg-[#191115]/95"
          }`}
        >
          <button
            type="button"
            onClick={onOpenJournal}
            className={`rounded-full border px-3 py-1 transition-colors ${cardSurface}`}
          >
            ← Field Journal
          </button>
          <span className={`text-[10px] ${mutedText}`}>
            {discoveredShards.length} / {MEMORY_SHARDS.length} echoes
          </span>
          <button
            type="button"
            onClick={onClose}
            className={`rounded-full px-3.5 py-1 font-semibold transition-opacity hover:opacity-90 ${accentBtnText}`}
            style={{ backgroundColor: pal.uiAccent }}
          >
            Free Roam
          </button>
        </div>
      )}

      {/* Bottom Chapter Stepper Footer */}
      {landmark && (
        <div
          className={`flex items-center justify-between gap-2 border-t px-5 py-3 font-mono text-[11px] ${
            isLight
              ? "border-[#161314]/10 bg-[#efe8dc]/90"
              : "border-[#f4ede2]/10 bg-[#191115]/95"
          }`}
        >
          {prevChapter ? (
            <button
              type="button"
              onClick={() => onNavigateChapter(prevChapter)}
              className={`rounded-full border px-3 py-1 transition-colors ${cardSurface}`}
            >
              ← Prev
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className={`rounded-full border px-3 py-1 transition-colors ${cardSurface}`}
            >
              Free Roam
            </button>
          )}

          <span className={`text-[10px] ${mutedText}`}>
            {landmark.chapterIndex} / {STORY_SEQUENCE.length}
          </span>

          {nextChapter ? (
            <button
              type="button"
              onClick={() => onNavigateChapter(nextChapter)}
              className={`rounded-full px-3.5 py-1 font-semibold transition-opacity hover:opacity-90 ${accentBtnText}`}
              style={{ backgroundColor: pal.uiAccent }}
            >
              Next Sanctuary →
            </button>
          ) : (
            <button
              type="button"
              onClick={onOverview}
              className={`rounded-full px-3.5 py-1 font-semibold transition-opacity hover:opacity-90 ${accentBtnText}`}
              style={{ backgroundColor: pal.uiAccent }}
            >
              Panoramic View ✦
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
