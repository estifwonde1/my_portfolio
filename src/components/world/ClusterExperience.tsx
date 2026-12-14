"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { portfolioData } from "@/data/portfolio";
import {
  MEMORY_SHARDS,
  STORY_SEQUENCE,
  WORLD_LANDMARKS,
  WORLD_PALETTES,
  type LandmarkId,
  type WorldPaletteId,
} from "@/data/world";
import { ambientAudio } from "@/lib/ambientAudio";
import {
  ClusterCanvas,
  type ClusterWorldHandle,
  type TelemetrySnapshot,
} from "./ClusterCanvas";
import { RadarCompass } from "./RadarCompass";
import { StoryInspectorDrawer } from "./StoryInspectorDrawer";
import { HeroSection } from "@/components/HeroSection";
import { AboutSection } from "@/components/AboutSection";
import { ProjectsSection } from "@/components/ProjectsSection";
import { StackSection } from "@/components/StackSection";
import { ExperienceSection } from "@/components/ExperienceSection";
import { ContactSection } from "@/components/ContactSection";
import { Footer } from "@/components/Footer";

interface DiscoveryToast {
  id: string;
  label: string;
  title: string;
  color: string;
  kind: "landmark" | "shard";
  targetId: string;
}

const PALETTE_ORDER: WorldPaletteId[] = ["terracotta", "alabaster", "indigo"];

export function ClusterExperience() {
  const worldRef = useRef<ClusterWorldHandle>(null);

  const [viewMode, setViewMode] = useState<"world" | "reader">("world");
  const [entered, setEntered] = useState(false);
  const [storyMode, setStoryMode] = useState(false);
  const [paletteId, setPaletteId] = useState<WorldPaletteId>("terracotta");
  const [audioOn, setAudioOn] = useState(false);
  const [zenMode, setZenMode] = useState(false);

  const [activeLandmarkId, setActiveLandmarkId] = useState<LandmarkId | null>(
    null
  );
  const [focusedProjectId, setFocusedProjectId] = useState<string | null>(
    portfolioData.projects[0]?.id ?? null
  );
  const [activeShardId, setActiveShardId] = useState<string | null>(null);
  const [approachedLandmarkId, setApproachedLandmarkId] =
    useState<LandmarkId | null>(null);

  const [discoveredLandmarks, setDiscoveredLandmarks] = useState<LandmarkId[]>(
    []
  );
  const [discoveredShards, setDiscoveredShards] = useState<string[]>([]);
  const [toast, setToast] = useState<DiscoveryToast | null>(null);
  const [showControlsHint, setShowControlsHint] = useState(true);

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>({
    x: 0,
    y: 4,
    z: 38,
    yaw: 0,
    altitude: 3,
    distanceFromOrigin: 38,
    isUncharted: false,
    speed: 0,
    nearestShardDist: null,
  });

  const toastTimeoutRef = useRef<number | null>(null);

  const pal = WORLD_PALETTES[paletteId];
  const isLight = pal.uiTheme === "light";

  const showToast = useCallback((next: DiscoveryToast) => {
    setToast(next);
    if (toastTimeoutRef.current) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = window.setTimeout(() => {
      setToast(null);
    }, 5600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        window.clearTimeout(toastTimeoutRef.current);
      }
      ambientAudio.dispose();
    };
  }, []);

  // Global 'H' hotkey to toggle Zen Mode (pure art exploration without chrome)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!entered) return;
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        ["input", "textarea", "select"].includes(target.tagName.toLowerCase())
      ) {
        return;
      }
      if (e.key.toLowerCase() === "h") {
        setZenMode((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [entered]);

  const handleDiscoverLandmark = useCallback(
    (id: LandmarkId) => {
      setDiscoveredLandmarks((prev) => {
        if (prev.includes(id)) return prev;
        const lm = WORLD_LANDMARKS.find((l) => l.id === id);
        if (lm) {
          ambientAudio.playDiscoveryChime(false);
          showToast({
            id: `lm-${id}`,
            label: `${lm.chapter} · AWAKENED`,
            title: lm.title,
            color: lm.color,
            kind: "landmark",
            targetId: lm.id,
          });
        }
        return [...prev, id];
      });
    },
    [showToast]
  );

  const handleDiscoverShard = useCallback(
    (id: string) => {
      setDiscoveredShards((prev) => {
        if (prev.includes(id)) return prev;
        const shard = MEMORY_SHARDS.find((s) => s.id === id);
        if (shard) {
          ambientAudio.playDiscoveryChime(true);
          showToast({
            id: `shard-${id}`,
            label: `LATENT ECHO // ${shard.region.toUpperCase()}`,
            title: shard.title,
            color: shard.color,
            kind: "shard",
            targetId: shard.id,
          });
        }
        return [...prev, id];
      });
    },
    [showToast]
  );

  const handleSelectLandmark = useCallback(
    (id: LandmarkId, projectId?: string) => {
      setZenMode(false);
      setActiveShardId(null);
      setActiveLandmarkId(id);
      if (projectId) {
        setFocusedProjectId(projectId);
      }
    },
    []
  );

  const handleSelectShard = useCallback((id: string) => {
    setZenMode(false);
    setActiveLandmarkId(null);
    setActiveShardId(id);
  }, []);

  const handleWarpLandmark = useCallback(
    (id: LandmarkId, openDrawer = true) => {
      worldRef.current?.flyToLandmark(id);
      handleDiscoverLandmark(id);
      if (openDrawer) {
        setActiveShardId(null);
        setActiveLandmarkId(id);
      }
    },
    [handleDiscoverLandmark]
  );

  const handleStartFreeRoam = () => {
    setEntered(true);
    setStoryMode(false);
    worldRef.current?.flyToPoint(0, 22);
  };

  const handleStartDrift = () => {
    setEntered(true);
    setStoryMode(false);
    worldRef.current?.driftIntoUnknown();
  };

  const handleStartStory = () => {
    setEntered(true);
    setStoryMode(true);
    worldRef.current?.flyToLandmark("core");
    handleDiscoverLandmark("core");
  };

  const handleToggleAudio = () => {
    const next = !audioOn;
    ambientAudio.setEnabled(next);
    setAudioOn(next);
  };

  const handleCyclePalette = () => {
    const idx = PALETTE_ORDER.indexOf(paletteId);
    const next = PALETTE_ORDER[(idx + 1) % PALETTE_ORDER.length];
    setPaletteId(next);
    ambientAudio.playChime(
      next === "alabaster" ? 554.37 : next === "indigo" ? 369.99 : 440,
      0.6
    );
  };

  const handleCloseDrawer = () => {
    setActiveLandmarkId(null);
    setActiveShardId(null);
  };

  const currentApproached = approachedLandmarkId
    ? WORLD_LANDMARKS.find((l) => l.id === approachedLandmarkId) ?? null
    : null;

  const nextStoryLandmarkId = (() => {
    const refId = activeLandmarkId ?? approachedLandmarkId;
    if (!refId) return STORY_SEQUENCE[0];
    const idx = STORY_SEQUENCE.indexOf(refId);
    if (idx < 0 || idx >= STORY_SEQUENCE.length - 1) return null;
    return STORY_SEQUENCE[idx + 1];
  })();

  const drawerOpen = activeLandmarkId !== null || activeShardId !== null;
  const nearUndiscoveredShard =
    telemetry.nearestShardDist !== null && telemetry.nearestShardDist < 28;

  // Palette-adaptive glass pill styling
  const glassSurface = isLight
    ? "border-[#161314]/15 bg-[#f7f2ea]/82 text-[#161314] shadow-[0_12px_40px_-14px_rgba(22,19,20,0.18)]"
    : "border-[#f4ede2]/14 bg-[#140e11]/78 text-[#f4ede2] shadow-[0_16px_48px_-16px_rgba(0,0,0,0.75)]";
  const mutedText = isLight ? "text-[#63584f]" : "text-[#a8988b]";

  // Classic / Reader Mode view
  if (viewMode === "reader") {
    return (
      <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--fg-primary)]">
        <header className="sticky top-0 z-50 border-b border-[var(--border-subtle)] bg-[#110d0f]/90 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5 font-mono text-sm">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: pal.uiAccent }}
              />
              <span className="font-editorial text-lg tracking-wide text-[#f4ede2]">
                {portfolioData.identity.name}
              </span>
              <span className="hidden rounded border border-[#f4ede2]/15 bg-[#1b1418] px-2 py-0.5 text-[10px] text-[#b6a698] sm:inline">
                READER_MODE
              </span>
            </div>

            <button
              type="button"
              onClick={() => setViewMode("world")}
              className="inline-flex items-center gap-2 rounded-full border border-[#e4b269]/45 bg-[#e85a3c]/15 px-4 py-1.5 font-mono text-xs text-[#f6c98e] transition-colors hover:bg-[#e85a3c]/25"
            >
              <span>✦ Return to Latent Drift</span>
            </button>
          </div>
        </header>

        <main className="flex-1">
          <HeroSection />
          <AboutSection />
          <ProjectsSection />
          <StackSection />
          <ExperienceSection />
          <ContactSection />
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#130d10] text-[#f4ede2]">
      {/* Live Full-Viewport Three.js Latent World */}
      <ClusterCanvas
        ref={worldRef}
        entered={entered}
        paletteId={paletteId}
        activeLandmarkId={activeLandmarkId}
        discoveredLandmarks={discoveredLandmarks}
        discoveredShards={discoveredShards}
        showLabels={!zenMode}
        onSelectLandmark={handleSelectLandmark}
        onDiscoverLandmark={handleDiscoverLandmark}
        onApproachLandmark={setApproachedLandmarkId}
        onDiscoverShard={handleDiscoverShard}
        onSelectShard={handleSelectShard}
        onTelemetry={setTelemetry}
        onUserSteer={() => {
          if (storyMode) setStoryMode(false);
        }}
      />

      {/* ARRIVAL PROLOGUE OVERLAY */}
      {!entered && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[radial-gradient(circle_at_center,rgba(19,13,16,0.22)_0%,rgba(14,9,11,0.84)_100%)] px-5">
          <div className="w-full max-w-2xl rounded-3xl border border-[#f4ede2]/16 bg-[#140e11]/78 p-7 shadow-[0_36px_110px_-20px_rgba(0,0,0,0.92)] backdrop-blur-2xl sm:p-11">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#e4b269]/35 bg-[#e85a3c]/12 px-3.5 py-1 font-mono text-[10px] tracking-[0.18em] text-[#f4c88c]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#e85a3c] animate-pulse" />
                <span>LATENT ATELIER // {portfolioData.identity.handle.toUpperCase()}</span>
              </div>

              <button
                type="button"
                onClick={handleCyclePalette}
                className="rounded-full border border-[#f4ede2]/15 bg-[#1d1418]/70 px-3 py-1 font-mono text-[10px] tracking-wider text-[#d4c3b4] transition-colors hover:border-[#e4b269]/50 hover:text-[#f4ede2]"
              >
                Palette: {pal.name} ↻
              </button>
            </div>

            <h1 className="font-editorial mt-6 text-4xl font-normal tracking-tight text-[#f7f0e6] sm:text-6xl sm:leading-[1.03]">
              Step inside the{" "}
              <span className="italic text-[#e85a3c]">Latent Drift</span> of{" "}
              {portfolioData.identity.name}.
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#cbbcae] sm:text-[15px]">
              A vast, denoising terrain of generative systems, distributed
              architecture, and uncharted wilderness. Soar between six
              sanctuaries — or ignore every beacon and get genuinely lost past
              the outer ridges.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleStartFreeRoam}
                className="inline-flex items-center gap-2 rounded-full bg-[#e85a3c] px-6 py-3 font-mono text-xs font-semibold tracking-wide text-[#130d10] transition-all hover:bg-[#f06e52] hover:shadow-[0_0_32px_rgba(232,90,60,0.45)]"
              >
                <span>✦ Wander Freely</span>
              </button>

              <button
                type="button"
                onClick={handleStartDrift}
                className="inline-flex items-center gap-2 rounded-full border border-[#e4b269]/45 bg-[#e4b269]/10 px-5 py-3 font-mono text-xs text-[#f6c98e] transition-colors hover:bg-[#e4b269]/20"
              >
                <span>◎ Drift &amp; Get Lost</span>
              </button>

              <button
                type="button"
                onClick={handleStartStory}
                className="inline-flex items-center gap-2 rounded-full border border-[#f4ede2]/20 bg-[#1c1418]/75 px-5 py-3 font-mono text-xs text-[#f4ede2] transition-colors hover:border-[#e4b269]/60"
              >
                <span>Guided Journey →</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("reader")}
                className="inline-flex items-center gap-1 rounded-full px-3 py-3 font-mono text-xs text-[#9c8c7f] transition-colors hover:text-[#f4ede2]"
              >
                <span>Reader Mode ↗</span>
              </button>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#f4ede2]/10 pt-5 font-mono text-[11px] text-[#9e8e81]">
              <span>
                <strong className="text-[#f4ede2]">WASD</strong> soar (+Shift surge)
              </span>
              <span>
                <strong className="text-[#f4ede2]">Space / Q</strong> ascend · descend
              </span>
              <span>
                <strong className="text-[#f4ede2]">F</strong> resonance ping
              </span>
              <span>
                <strong className="text-[#f4ede2]">Drag / Click</strong> look · glide
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ZEN MODE MINIMAL RESTORE PILL */}
      {entered && zenMode && (
        <div className="pointer-events-auto fixed bottom-4 right-4 z-30 flex items-center gap-2">
          <button
            type="button"
            onClick={() => worldRef.current?.triggerPing()}
            className={`rounded-full border px-3.5 py-1.5 font-mono text-[10px] tracking-wider backdrop-blur-md transition-opacity opacity-70 hover:opacity-100 ${glassSurface}`}
          >
            ◎ Ping [F]
          </button>
          <button
            type="button"
            onClick={() => setZenMode(false)}
            className={`rounded-full border px-3.5 py-1.5 font-mono text-[10px] tracking-wider backdrop-blur-md transition-opacity opacity-70 hover:opacity-100 ${glassSurface}`}
          >
            Show HUD [H]
          </button>
        </div>
      )}

      {/* IN-WORLD HUD OVERLAY */}
      {entered && !zenMode && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
          {/* TOP BAR */}
          <header className="flex flex-wrap items-center justify-between gap-2">
            {/* Brand + Discovery Progress */}
            <div
              className={`pointer-events-auto flex items-center gap-3 rounded-full border px-4 py-2 backdrop-blur-xl transition-colors duration-300 ${glassSurface}`}
            >
              <button
                type="button"
                onClick={() => {
                  handleCloseDrawer();
                  worldRef.current?.resetOverview();
                }}
                className="flex items-center gap-2"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: pal.uiAccent }}
                />
                <span className="font-editorial text-base font-medium tracking-wide">
                  {portfolioData.identity.name}
                </span>
              </button>

              <span
                className={`h-3.5 w-px ${isLight ? "bg-[#161314]/15" : "bg-[#f4ede2]/15"}`}
              />

              <div className={`flex items-center gap-3 font-mono text-[10px] ${mutedText}`}>
                <span title="Sanctuaries awakened">
                  <span style={{ color: pal.uiAccent }}>
                    {discoveredLandmarks.length}
                  </span>
                  /{WORLD_LANDMARKS.length} sanctuaries
                </span>
                <span title="Hidden latent echoes recovered">
                  <span style={{ color: pal.uiAccentSecondary }}>
                    {discoveredShards.length}
                  </span>
                  /{MEMORY_SHARDS.length} echoes
                </span>
              </div>
            </div>

            {/* Center Quick-Glide Sanctuary Rail (Desktop) */}
            <nav
              aria-label="Sanctuaries"
              className={`pointer-events-auto hidden items-center gap-0.5 rounded-full border p-1 backdrop-blur-xl transition-colors duration-300 xl:flex ${glassSurface}`}
            >
              {WORLD_LANDMARKS.map((lm) => {
                const isActive = activeLandmarkId === lm.id;
                const isVisited = discoveredLandmarks.includes(lm.id);
                return (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => handleWarpLandmark(lm.id, true)}
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[10px] tracking-wider transition-colors ${
                      isActive
                        ? isLight
                          ? "bg-[#2048d5]/15 text-[#2048d5]"
                          : "bg-[#e85a3c]/20 text-[#f6c98e]"
                        : isLight
                          ? "text-[#5a5047] hover:bg-[#161314]/5 hover:text-[#161314]"
                          : "text-[#a8988b] hover:bg-[#f4ede2]/8 hover:text-[#f4ede2]"
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor: lm.color,
                        opacity: isVisited || isActive ? 1 : 0.45,
                      }}
                    />
                    <span>{lm.title.replace(/^The\s+/i, "")}</span>
                  </button>
                );
              })}
            </nav>

            {/* Right Utility Controls */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => worldRef.current?.triggerPing()}
                title="Emit Resonance Ping wave & guiding filament (F)"
                className={`rounded-full border px-3 py-1.5 font-mono text-[11px] backdrop-blur-xl transition-colors ${glassSurface}`}
              >
                <span style={{ color: pal.uiAccent }}>◎</span> Ping
              </button>

              <button
                type="button"
                onClick={() => {
                  handleCloseDrawer();
                  worldRef.current?.driftIntoUnknown();
                }}
                title="Launch out into the misty uncharted wilderness"
                className={`hidden rounded-full border px-3 py-1.5 font-mono text-[11px] backdrop-blur-xl transition-colors md:inline-flex ${glassSurface}`}
              >
                Get Lost
              </button>

              <button
                type="button"
                onClick={handleCyclePalette}
                title={`Atmosphere: ${pal.name} — ${pal.subtitle}`}
                className={`rounded-full border px-3 py-1.5 font-mono text-[11px] backdrop-blur-xl transition-colors ${glassSurface}`}
              >
                ✦ {pal.shortName}
              </button>

              <button
                type="button"
                onClick={handleToggleAudio}
                aria-pressed={audioOn}
                className={`rounded-full border px-3 py-1.5 font-mono text-[11px] backdrop-blur-xl transition-colors ${glassSurface}`}
                style={
                  audioOn
                    ? { borderColor: pal.uiAccent, color: pal.uiAccent }
                    : undefined
                }
              >
                {audioOn ? "♪ Sound" : "♪ Muted"}
              </button>

              <button
                type="button"
                onClick={() => setZenMode(true)}
                title="Hide UI for pure immersion (H)"
                className={`hidden rounded-full border px-3 py-1.5 font-mono text-[11px] backdrop-blur-xl transition-colors sm:inline-flex ${glassSurface}`}
              >
                Zen
              </button>

              <button
                type="button"
                onClick={() => setViewMode("reader")}
                className={`rounded-full border px-3 py-1.5 font-mono text-[11px] backdrop-blur-xl transition-colors ${glassSurface}`}
              >
                Reader
              </button>
            </div>
          </header>

          {/* FLOATING DISCOVERY TOAST */}
          {toast && (
            <div
              className={`pointer-events-auto mx-auto mt-2 flex items-center gap-3 rounded-full border px-4 py-2 backdrop-blur-2xl ${glassSurface}`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: toast.color }}
              />
              <div className="flex items-baseline gap-2">
                <span className={`font-mono text-[10px] tracking-wider ${mutedText}`}>
                  {toast.label}
                </span>
                <span className="font-editorial text-base font-medium">
                  {toast.title}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (toast.kind === "landmark") {
                    handleWarpLandmark(toast.targetId as LandmarkId, true);
                  } else {
                    worldRef.current?.flyToShard(toast.targetId);
                    handleSelectShard(toast.targetId);
                  }
                  setToast(null);
                }}
                className="rounded-full px-3 py-0.5 font-mono text-[10px] font-semibold"
                style={{
                  backgroundColor: `${pal.uiAccent}26`,
                  color: pal.uiAccent,
                }}
              >
                Read →
              </button>
            </div>
          )}

          {/* BOTTOM ROW: Radar + Story Whisper / Uncharted Drift + Controls */}
          <div className="flex items-end justify-between gap-3">
            <RadarCompass
              telemetry={telemetry}
              paletteId={paletteId}
              discoveredLandmarks={discoveredLandmarks}
              discoveredShards={discoveredShards}
              activeLandmarkId={activeLandmarkId}
              onWarpLandmark={(id) => handleWarpLandmark(id, true)}
              onPing={() => worldRef.current?.triggerPing()}
            />

            {/* Center: Poetic Sanctuary Whisper or Uncharted Drift Status */}
            <div className="mx-auto flex max-w-xl flex-col items-center gap-2">
              {nearUndiscoveredShard && !drawerOpen && (
                <div
                  className={`rounded-full border px-4 py-1 font-mono text-[10px] tracking-[0.14em] backdrop-blur-xl animate-pulse ${glassSurface}`}
                >
                  ◈ An uncharted latent echo is humming nearby
                </div>
              )}

              {currentApproached && !drawerOpen && (
                <div
                  className={`pointer-events-auto w-full rounded-2xl border px-5 py-4 backdrop-blur-2xl ${glassSurface}`}
                >
                  <div
                    className={`flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] ${mutedText}`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: currentApproached.color }}
                    />
                    <span>{currentApproached.chapter}</span>
                    <span>{"//"}</span>
                    <span className="font-editorial text-base font-medium tracking-normal text-current">
                      {currentApproached.title}
                    </span>
                  </div>

                  <p
                    className={`mt-1.5 text-xs leading-relaxed sm:text-sm ${
                      isLight ? "text-[#3a332e]" : "text-[#d5c6b8]"
                    }`}
                  >
                    {currentApproached.whisper}
                  </p>

                  <div className="mt-3.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectLandmark(currentApproached.id)}
                      className="rounded-full px-4 py-1.5 font-mono text-[11px] font-semibold text-white transition-opacity hover:opacity-90"
                      style={{ backgroundColor: pal.uiAccent }}
                    >
                      {currentApproached.actionLabel}
                    </button>

                    {nextStoryLandmarkId && (
                      <button
                        type="button"
                        onClick={() =>
                          handleWarpLandmark(nextStoryLandmarkId, false)
                        }
                        className={`rounded-full border px-3.5 py-1.5 font-mono text-[11px] transition-colors ${
                          isLight
                            ? "border-[#161314]/20 hover:border-[#2048d5]"
                            : "border-[#f4ede2]/20 hover:border-[#e4b269]"
                        }`}
                      >
                        Next Sanctuary →
                      </button>
                    )}
                  </div>
                </div>
              )}

              {!currentApproached && !drawerOpen && (
                <div
                  className={`pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-full border px-4 py-1.5 font-mono text-[10px] tracking-wider backdrop-blur-xl ${glassSurface}`}
                >
                  {telemetry.isUncharted ? (
                    <>
                      <span
                        className="animate-signal-drift font-semibold"
                        style={{ color: pal.uiAccent }}
                      >
                        UNCHARTED LATENT WILDERNESS
                      </span>
                      <span className={mutedText}>·</span>
                      <button
                        type="button"
                        onClick={() => worldRef.current?.triggerPing()}
                        className="underline decoration-dotted underline-offset-4 hover:opacity-80"
                      >
                        Pulse guiding thread [F]
                      </button>
                    </>
                  ) : (
                    <>
                      <span className={mutedText}>Wandering the drift</span>
                      <span className={mutedText}>·</span>
                      <button
                        type="button"
                        onClick={() => worldRef.current?.triggerPing()}
                        style={{ color: pal.uiAccent }}
                        className="hover:opacity-80"
                      >
                        Ping Resonance [F]
                      </button>
                      <span className={mutedText}>·</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleWarpLandmark(
                            nextStoryLandmarkId ?? STORY_SEQUENCE[0],
                            false
                          )
                        }
                        className="hover:opacity-80"
                      >
                        Follow thread →
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Right: Compact Flight Controls Legend */}
            {!drawerOpen && (
              <div className="pointer-events-auto hidden flex-col items-end gap-1.5 md:flex">
                {showControlsHint ? (
                  <div
                    className={`rounded-2xl border px-3.5 py-2.5 font-mono text-[10px] leading-relaxed backdrop-blur-xl ${glassSurface}`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-4">
                      <span className="tracking-[0.14em] opacity-85">
                        FLIGHT &amp; DRIFT
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowControlsHint(false)}
                        className={`hover:opacity-100 ${mutedText}`}
                        aria-label="Hide controls legend"
                      >
                        [−]
                      </button>
                    </div>
                    <div className={mutedText}>
                      <span style={{ color: pal.uiAccent }}>WASD</span> · Soar
                      (+Shift surge)
                    </div>
                    <div className={mutedText}>
                      <span style={{ color: pal.uiAccentSecondary }}>
                        Space / Q
                      </span>{" "}
                      · Ascend / Descend
                    </div>
                    <div className={mutedText}>
                      <span style={{ color: pal.uiAccent }}>F / H</span> ·
                      Resonance Ping / Zen
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowControlsHint(true)}
                    className={`rounded-full border px-3 py-1.5 font-mono text-[10px] backdrop-blur-xl ${glassSurface}`}
                  >
                    [?] Flight
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* EDITORIAL STORY & PORTFOLIO INSPECTOR DRAWER */}
      <StoryInspectorDrawer
        landmarkId={activeLandmarkId}
        focusedProjectId={focusedProjectId}
        shardId={activeShardId}
        discoveredLandmarks={discoveredLandmarks}
        discoveredShards={discoveredShards}
        paletteId={paletteId}
        onClose={handleCloseDrawer}
        onNavigateChapter={(id) => handleWarpLandmark(id, true)}
        onSelectProject={(projectId) => setFocusedProjectId(projectId)}
        onSetPalette={(p) => setPaletteId(p)}
        onOverview={() => {
          handleCloseDrawer();
          worldRef.current?.resetOverview();
        }}
      />
    </div>
  );
}
