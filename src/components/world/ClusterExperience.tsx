"use client";

import dynamic from "next/dynamic";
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
import type { ClusterWorldHandle, TelemetrySnapshot } from "./ClusterCanvas";
import { RadarCompass } from "./RadarCompass";
import { StoryInspectorDrawer } from "./StoryInspectorDrawer";
import { Navbar } from "@/components/Navbar";
import { HeroSection } from "@/components/HeroSection";
import { AboutSection } from "@/components/AboutSection";
import { ProjectsSection } from "@/components/ProjectsSection";
import { StackSection } from "@/components/StackSection";
import { ExperienceSection } from "@/components/ExperienceSection";
import { ContactSection } from "@/components/ContactSection";
import { Footer } from "@/components/Footer";

const ClusterCanvas = dynamic(
  () => import("./ClusterCanvas").then((mod) => mod.ClusterCanvas),
  { ssr: false }
);

interface DiscoveryToast {
  id: string;
  label: string;
  title: string;
  color: string;
  kind: "landmark" | "shard";
  targetId: string;
}

const PALETTE_ORDER: WorldPaletteId[] = ["terracotta", "alabaster", "indigo"];
const STORAGE_KEY = "latent-atelier-state-v1";
const VALID_LANDMARKS = new Set<string>(WORLD_LANDMARKS.map((l) => l.id));
const VALID_SHARDS = new Set<string>(MEMORY_SHARDS.map((s) => s.id));

interface PersistedState {
  paletteId?: WorldPaletteId;
  discoveredLandmarks?: LandmarkId[];
  discoveredShards?: string[];
}

export function ClusterExperience() {
  const worldRef = useRef<ClusterWorldHandle | null>(null);

  const [viewMode, setViewMode] = useState<"world" | "reader">("world");
  const [worldMounted, setWorldMounted] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [entered, setEntered] = useState(false);
  const [storyMode, setStoryMode] = useState(false);
  const [paletteId, setPaletteId] = useState<WorldPaletteId>("terracotta");
  const [audioOn, setAudioOn] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [mobileSanctuariesOpen, setMobileSanctuariesOpen] = useState(false);

  const [activeLandmarkId, setActiveLandmarkId] = useState<LandmarkId | null>(
    null
  );
  const [focusedProjectId, setFocusedProjectId] = useState<string | null>(
    portfolioData.projects[0]?.id ?? null
  );
  const [activeShardId, setActiveShardId] = useState<string | null>(null);
  const [journalOpen, setJournalOpen] = useState(false);
  const [approachedLandmarkId, setApproachedLandmarkId] =
    useState<LandmarkId | null>(null);

  const [discoveredLandmarks, setDiscoveredLandmarks] = useState<LandmarkId[]>(
    []
  );
  const [discoveredShards, setDiscoveredShards] = useState<string[]>([]);
  const [toast, setToast] = useState<DiscoveryToast | null>(null);
  const [showControlsHint, setShowControlsHint] = useState(true);
  const [hydrated, setHydrated] = useState(false);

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
  const pendingZoneRef = useRef<LandmarkId | null>(null);

  const pal = WORLD_PALETTES[paletteId];
  const isLight = pal.uiTheme === "light";
  const accentBtnText = isLight ? "text-white" : "text-[#130d10]";

  // Hydrate persisted state, URL ?mode=reader, and prefers-reduced-motion
  useEffect(() => {
    let cancelled = false;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMqChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onMqChange);

    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as PersistedState;
          if (parsed.paletteId && PALETTE_ORDER.includes(parsed.paletteId)) {
            setPaletteId(parsed.paletteId);
          }
          if (Array.isArray(parsed.discoveredLandmarks)) {
            setDiscoveredLandmarks(
              parsed.discoveredLandmarks.filter((id): id is LandmarkId =>
                VALID_LANDMARKS.has(id)
              )
            );
          }
          if (Array.isArray(parsed.discoveredShards)) {
            setDiscoveredShards(
              parsed.discoveredShards.filter((id) => VALID_SHARDS.has(id))
            );
          }
        }
      } catch {
        // ignore storage failures
      }

      setReducedMotion(mq.matches);
      const params = new URLSearchParams(window.location.search);
      const zoneParam = params.get("zone");
      if (params.get("mode") === "reader") {
        setViewMode("reader");
        setWorldMounted(false);
      } else {
        setViewMode("world");
        setWorldMounted(true);
        if (zoneParam && VALID_LANDMARKS.has(zoneParam)) {
          const zoneId = zoneParam as LandmarkId;
          pendingZoneRef.current = zoneId;
          setEntered(true);
          setActiveLandmarkId(zoneId);
          setDiscoveredLandmarks((prev) =>
            prev.includes(zoneId) ? prev : [...prev, zoneId]
          );
        }
      }
      setHydrated(true);
    });

    return () => {
      cancelled = true;
      mq.removeEventListener("change", onMqChange);
    };
  }, []);

  // Save discovery progress & palette to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: PersistedState = {
        paletteId,
        discoveredLandmarks,
        discoveredShards,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota / private mode errors
    }
  }, [hydrated, paletteId, discoveredLandmarks, discoveredShards]);

  // Fly to deep-linked ?zone=<landmarkId> once the dynamically loaded 3D handle mounts
  useEffect(() => {
    if (!hydrated || viewMode !== "world" || !pendingZoneRef.current) return;
    const zoneId = pendingZoneRef.current;
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (worldRef.current) {
        pendingZoneRef.current = null;
        worldRef.current.flyToLandmark(zoneId);
        window.clearInterval(timer);
      } else if (attempts >= 40) {
        pendingZoneRef.current = null;
        window.clearInterval(timer);
      }
    }, 80);
    return () => window.clearInterval(timer);
  }, [hydrated, viewMode]);

  // Keep ?zone=<landmarkId> synced in world mode so sanctuary views are shareable and refresh-safe
  useEffect(() => {
    if (!hydrated || viewMode !== "world") return;
    try {
      const url = new URL(window.location.href);
      if (activeLandmarkId) {
        url.searchParams.set("zone", activeLandmarkId);
      } else {
        url.searchParams.delete("zone");
      }
      if (url.toString() !== window.location.href) {
        window.history.replaceState({}, "", url.toString());
      }
    } catch {
      // ignore history errors
    }
  }, [hydrated, viewMode, activeLandmarkId]);

  const switchViewMode = useCallback((next: "world" | "reader") => {
    if (next === "world" && webglFailed) return;

    if (next === "reader") {
      // Pause ambient drone when switching into Reader Mode
      ambientAudio.setEnabled(false);
      setAudioOn(false);
      setMobileSanctuariesOpen(false);
    } else {
      setWorldMounted(true);
    }

    setViewMode(next);

    try {
      const url = new URL(window.location.href);
      if (next === "reader") {
        url.searchParams.set("mode", "reader");
        url.searchParams.delete("zone");
      } else {
        url.searchParams.delete("mode");
      }
      window.history.replaceState({}, "", url.toString());
    } catch {
      // ignore history errors
    }
  }, [webglFailed]);

  const handleWebGLError = useCallback(() => {
    setWebglFailed(true);
    setWorldMounted(false);
    ambientAudio.setEnabled(false);
    setAudioOn(false);
    setViewMode("reader");
  }, []);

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

  const handleToggleAudio = useCallback(() => {
    const actual = ambientAudio.setEnabled(!audioOn);
    setAudioOn(actual);
  }, [audioOn]);

  const handleOpenJournal = useCallback(() => {
    setZenMode(false);
    setMobileSanctuariesOpen(false);
    setActiveLandmarkId(null);
    setActiveShardId(null);
    setJournalOpen(true);
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setActiveLandmarkId(null);
    setActiveShardId(null);
    setJournalOpen(false);
  }, []);

  const handleResetProgress = useCallback(() => {
    setDiscoveredLandmarks([]);
    setDiscoveredShards([]);
    setToast(null);
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          paletteId,
          discoveredLandmarks: [],
          discoveredShards: [],
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [paletteId]);

  const drawerOpen =
    activeLandmarkId !== null || activeShardId !== null || journalOpen;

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
      setMobileSanctuariesOpen(false);
      setJournalOpen(false);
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
    setMobileSanctuariesOpen(false);
    setJournalOpen(false);
    setActiveLandmarkId(null);
    setActiveShardId(id);
  }, []);

  const handleWarpLandmark = useCallback(
    (id: LandmarkId, openDrawer = true) => {
      setZenMode(false);
      setMobileSanctuariesOpen(false);
      worldRef.current?.flyToLandmark(id);
      handleDiscoverLandmark(id);
      if (openDrawer) {
        setJournalOpen(false);
        setActiveShardId(null);
        setActiveLandmarkId(id);
      }
    },
    [handleDiscoverLandmark]
  );

  // Global hotkeys in 3D world: 'H' (Zen), 'J' (Journal), 'M' (Audio), '1'-'6' (Sanctuaries), 'Escape'
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!entered || viewMode !== "world") return;
      if (e.key === "Escape") {
        setMobileSanctuariesOpen(false);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (["input", "textarea", "select"].includes(
          target.tagName.toLowerCase()
        ) ||
          target.isContentEditable)
      ) {
        return;
      }
      if (drawerOpen) return;

      const lower = e.key.toLowerCase();
      if (lower === "h") {
        setZenMode((prev) => !prev);
      } else if (lower === "j") {
        e.preventDefault();
        handleOpenJournal();
      } else if (lower === "m") {
        e.preventDefault();
        handleToggleAudio();
      } else if (lower >= "1" && lower <= "6") {
        const lmId = STORY_SEQUENCE[Number(lower) - 1];
        if (lmId) {
          e.preventDefault();
          handleWarpLandmark(lmId, true);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    entered,
    viewMode,
    drawerOpen,
    handleOpenJournal,
    handleToggleAudio,
    handleWarpLandmark,
  ]);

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
    setJournalOpen(false);
    setActiveShardId(null);
    setActiveLandmarkId("core");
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

  const handleUserSteer = useCallback(() => {
    setStoryMode((prev) => (prev ? false : prev));
  }, []);

  const currentApproached = approachedLandmarkId
    ? WORLD_LANDMARKS.find((l) => l.id === approachedLandmarkId) ?? null
    : null;

  const currentStoryIdx = (() => {
    const refId = activeLandmarkId ?? approachedLandmarkId;
    if (!refId) return 0;
    const idx = STORY_SEQUENCE.indexOf(refId);
    return idx >= 0 ? idx : 0;
  })();

  const nextStoryLandmarkId = (() => {
    const refId = activeLandmarkId ?? approachedLandmarkId;
    if (!refId) return STORY_SEQUENCE[0];
    const idx = STORY_SEQUENCE.indexOf(refId);
    if (idx < 0 || idx >= STORY_SEQUENCE.length - 1) return null;
    return STORY_SEQUENCE[idx + 1];
  })();

  const nearUndiscoveredShard =
    telemetry.nearestShardDist !== null && telemetry.nearestShardDist < 28;

  const glassSurface = isLight
    ? "border-[#161314]/15 bg-[#f7f2ea]/85 text-[#161314] shadow-[0_12px_40px_-14px_rgba(22,19,20,0.18)]"
    : "border-[#f4ede2]/14 bg-[#140e11]/80 text-[#f4ede2] shadow-[0_16px_48px_-16px_rgba(0,0,0,0.75)]";
  const mutedText = isLight ? "text-[#5c5249]" : "text-[#b2a395]";

  return (
    <>
      {/* PERSISTENT 3D WORLD CONTAINER (PAUSED & HIDDEN IN READER MODE SO STATE IS PRESERVED) */}
      <div
        className={
          viewMode === "world"
            ? "relative h-screen w-screen overflow-hidden bg-[#130d10] text-[#f4ede2]"
            : "hidden"
        }
        aria-hidden={viewMode !== "world"}
      >
        {worldMounted && !webglFailed && (
          <ClusterCanvas
            worldRef={worldRef}
            entered={entered}
            paused={viewMode !== "world"}
            drawerOpen={drawerOpen}
            reducedMotion={reducedMotion}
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
            onUserSteer={handleUserSteer}
            onWebGLError={handleWebGLError}
          />
        )}

        {/* ARRIVAL PROLOGUE OVERLAY */}
        {viewMode === "world" && !entered && (
          <div
            className={`pointer-events-auto fixed inset-0 z-30 flex items-center justify-center px-5 transition-colors duration-500 ${
              isLight
                ? "bg-[radial-gradient(circle_at_center,rgba(232,225,213,0.22)_0%,rgba(218,209,195,0.78)_100%)]"
                : "bg-[radial-gradient(circle_at_center,rgba(19,13,16,0.22)_0%,rgba(14,9,11,0.84)_100%)]"
            }`}
          >
            <div
              className={`w-full max-w-2xl rounded-3xl border p-7 backdrop-blur-2xl transition-colors duration-500 sm:p-11 ${
                isLight
                  ? "border-[#161314]/15 bg-[#f7f2ea]/88 text-[#161314] shadow-[0_36px_110px_-20px_rgba(22,19,20,0.24)]"
                  : "border-[#f4ede2]/16 bg-[#140e11]/82 text-[#f4ede2] shadow-[0_36px_110px_-20px_rgba(0,0,0,0.92)]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 font-mono text-[10px] tracking-[0.18em]"
                  style={{
                    borderColor: `${pal.uiAccentSecondary}59`,
                    backgroundColor: `${pal.uiAccent}1f`,
                    color: isLight ? pal.uiAccent : pal.uiAccentSecondary,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full animate-pulse"
                    style={{ backgroundColor: pal.uiAccent }}
                  />
                  <span>
                    LATENT ATELIER // {portfolioData.identity.handle.toUpperCase()}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCyclePalette}
                  className={`rounded-full border px-3 py-1 font-mono text-[10px] tracking-wider transition-colors ${
                    isLight
                      ? "border-[#161314]/15 bg-[#ece4d7]/80 text-[#3f3730] hover:border-[#2048d5] hover:text-[#161314]"
                      : "border-[#f4ede2]/15 bg-[#1d1418]/70 text-[#d4c3b4] hover:border-[#e4b269]/50 hover:text-[#f4ede2]"
                  }`}
                >
                  Palette: {pal.name} ↻
                </button>
              </div>

              <h1
                className={`font-editorial mt-6 text-4xl font-normal tracking-tight sm:text-6xl sm:leading-[1.03] ${
                  isLight ? "text-[#161314]" : "text-[#f7f0e6]"
                }`}
              >
                From first idea to{" "}
                <span className="italic" style={{ color: pal.uiAccent }}>
                  working system.
                </span>
              </h1>

              <p
                className={`mt-4 max-w-xl text-sm leading-relaxed sm:text-[15px] ${
                  isLight ? "text-[#473e37]" : "text-[#cbbcae]"
                }`}
              >
                Every project starts small. Follow a pawn across the board as an
                idea is shaped, tested, and promoted into a production system.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleStartFreeRoam}
                  className={`inline-flex items-center gap-2 rounded-full px-6 py-3 font-mono text-xs font-semibold tracking-wide transition-all hover:opacity-90 ${accentBtnText}`}
                  style={{ backgroundColor: pal.uiAccent }}
                >
                  <span>✦ Watch the idea grow</span>
                </button>

                <button
                  type="button"
                  onClick={handleStartDrift}
                  className={`inline-flex items-center gap-2 rounded-full border px-5 py-3 font-mono text-xs transition-colors ${
                    isLight
                      ? "border-[#2048d5]/35 bg-[#2048d5]/10 text-[#2048d5] hover:bg-[#2048d5]/18"
                      : "border-[#e4b269]/45 bg-[#e4b269]/10 text-[#f6c98e] hover:bg-[#e4b269]/20"
                  }`}
                >
                  <span>◎ Explore the board</span>
                </button>

                <button
                  type="button"
                  onClick={handleStartStory}
                  className={`inline-flex items-center gap-2 rounded-full border px-5 py-3 font-mono text-xs transition-colors ${
                    isLight
                      ? "border-[#161314]/20 bg-[#ece4d7]/80 text-[#161314] hover:border-[#2048d5]"
                      : "border-[#f4ede2]/20 bg-[#1c1418]/75 text-[#f4ede2] hover:border-[#e4b269]/60"
                  }`}
                >
                  <span>Guided Journey →</span>
                </button>

                <button
                  type="button"
                  onClick={() => switchViewMode("reader")}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-3 font-mono text-xs transition-colors ${
                    isLight
                      ? "text-[#5c5249] hover:text-[#161314]"
                      : "text-[#b2a395] hover:text-[#f4ede2]"
                  }`}
                >
                  <span>Reader Mode ↗</span>
                </button>
              </div>

              <div
                className={`mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t pt-5 font-mono text-[11px] ${
                  isLight
                    ? "border-[#161314]/12 text-[#5c5249]"
                    : "border-[#f4ede2]/10 text-[#b2a395]"
                }`}
              >
                <span>
                  <strong className={isLight ? "text-[#161314]" : "text-[#f4ede2]"}>
                    WASD
                  </strong>{" "}
                  soar (+Shift surge)
                </span>
                <span>
                  <strong className={isLight ? "text-[#161314]" : "text-[#f4ede2]"}>
                    Space / Q
                  </strong>{" "}
                  ascend · descend
                </span>
                <span>
                  <strong className={isLight ? "text-[#161314]" : "text-[#f4ede2]"}>
                    F
                  </strong>{" "}
                  resonance ping
                </span>
                <span>
                  <strong className={isLight ? "text-[#161314]" : "text-[#f4ede2]"}>
                    Drag / Pinch
                  </strong>{" "}
                  look · zoom · glide
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ZEN MODE MINIMAL RESTORE PILL */}
        {viewMode === "world" && entered && zenMode && (
          <div className="pointer-events-auto fixed bottom-4 right-4 z-30 flex items-center gap-2">
            <button
              type="button"
              onClick={() => worldRef.current?.triggerPing()}
              className={`rounded-full border px-3.5 py-1.5 font-mono text-[10px] tracking-wider backdrop-blur-md transition-opacity opacity-75 hover:opacity-100 ${glassSurface}`}
            >
              ◎ Ping [F]
            </button>
            <button
              type="button"
              onClick={() => setZenMode(false)}
              className={`rounded-full border px-3.5 py-1.5 font-mono text-[10px] tracking-wider backdrop-blur-md transition-opacity opacity-75 hover:opacity-100 ${glassSurface}`}
            >
              Show HUD [H]
            </button>
          </div>
        )}

        {/* IN-WORLD HUD OVERLAY */}
        {viewMode === "world" && entered && !zenMode && (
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

                <button
                  type="button"
                  onClick={handleOpenJournal}
                  title="Open Field Journal & Echoes Codex (J)"
                  className={`flex items-center gap-3 rounded-full px-2 py-0.5 font-mono text-[10px] transition-colors ${mutedText} ${
                    isLight
                      ? "hover:bg-[#161314]/8 hover:text-[#161314]"
                      : "hover:bg-[#f4ede2]/10 hover:text-[#f4ede2]"
                  }`}
                >
                  <span>
                    <span style={{ color: pal.uiAccent }}>
                      {discoveredLandmarks.length}
                    </span>
                    /{WORLD_LANDMARKS.length}{" "}
                    <span className="hidden sm:inline">sanctuaries</span>
                  </span>
                  <span>
                    <span style={{ color: pal.uiAccentSecondary }}>
                      {discoveredShards.length}
                    </span>
                    /{MEMORY_SHARDS.length}{" "}
                    <span className="hidden sm:inline">echoes</span>
                  </span>
                  <span className="hidden opacity-75 md:inline">[J]</span>
                </button>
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
                            : "text-[#b2a395] hover:bg-[#f4ede2]/8 hover:text-[#f4ede2]"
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
                {/* Mobile/Tablet Sanctuary Navigator toggle */}
                <button
                  type="button"
                  onClick={() => setMobileSanctuariesOpen((prev) => !prev)}
                  aria-expanded={mobileSanctuariesOpen}
                  className={`rounded-full border px-3 py-1.5 font-mono text-[11px] backdrop-blur-xl transition-colors xl:hidden ${glassSurface}`}
                >
                  ✦ Map
                </button>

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
                  onClick={() => switchViewMode("reader")}
                  className={`rounded-full border px-3 py-1.5 font-mono text-[11px] backdrop-blur-xl transition-colors ${glassSurface}`}
                >
                  Reader
                </button>
              </div>
            </header>

            {/* MOBILE / TABLET SANCTUARY PICKER POPOVER */}
            {mobileSanctuariesOpen && (
              <div
                className={`pointer-events-auto mx-auto mt-2 w-full max-w-md rounded-2xl border p-3 backdrop-blur-2xl xl:hidden ${glassSurface}`}
              >
                <div className="mb-2 flex items-center justify-between px-1 font-mono text-[10px] tracking-[0.14em]">
                  <span className={mutedText}>JUMP TO SANCTUARY</span>
                  <button
                    type="button"
                    onClick={() => setMobileSanctuariesOpen(false)}
                    className={mutedText}
                  >
                    close ×
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {WORLD_LANDMARKS.map((lm) => {
                    const visited = discoveredLandmarks.includes(lm.id);
                    return (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => handleWarpLandmark(lm.id, true)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left font-mono text-[11px] transition-colors ${
                          isLight
                            ? "border-[#161314]/12 hover:border-[#2048d5]"
                            : "border-[#f4ede2]/12 hover:border-[#e4b269]"
                        }`}
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor: lm.color,
                            opacity: visited ? 1 : 0.5,
                          }}
                        />
                        <span className="truncate">
                          {lm.title.replace(/^The\s+/i, "")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* GUIDED STORY MODE PROGRESS PILL */}
            {storyMode && !drawerOpen && (
              <div
                className={`pointer-events-auto mx-auto mt-2 flex items-center gap-3 rounded-full border px-4 py-1.5 font-mono text-[10px] tracking-wider backdrop-blur-xl ${glassSurface}`}
              >
                <span style={{ color: pal.uiAccent }}>
                  GUIDED JOURNEY · CHAPTER {currentStoryIdx + 1}/
                  {STORY_SEQUENCE.length}
                </span>
                {nextStoryLandmarkId ? (
                  <button
                    type="button"
                    onClick={() => handleWarpLandmark(nextStoryLandmarkId, true)}
                    className="underline decoration-dotted underline-offset-4 hover:opacity-80"
                  >
                    Next Chapter →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setStoryMode(false);
                      worldRef.current?.resetOverview();
                    }}
                    className="underline decoration-dotted underline-offset-4 hover:opacity-80"
                  >
                    Panoramic Finale ✦
                  </button>
                )}
              </div>
            )}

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
                  <span
                    className={`font-mono text-[10px] tracking-wider ${mutedText}`}
                  >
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
                        onClick={() =>
                          handleSelectLandmark(currentApproached.id)
                        }
                        className={`rounded-full px-4 py-1.5 font-mono text-[11px] font-semibold transition-opacity hover:opacity-90 ${accentBtnText}`}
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
                        <span style={{ color: pal.uiAccent }}>F / H / J</span> ·
                        Ping / Zen / Journal
                      </div>
                      <div className={mutedText}>
                        <span style={{ color: pal.uiAccentSecondary }}>
                          1–6 / M
                        </span>{" "}
                        · Sanctuaries / Audio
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
        {viewMode === "world" && (
          <StoryInspectorDrawer
            landmarkId={activeLandmarkId}
            focusedProjectId={focusedProjectId}
            shardId={activeShardId}
            journalOpen={journalOpen}
            discoveredLandmarks={discoveredLandmarks}
            discoveredShards={discoveredShards}
            paletteId={paletteId}
            onClose={handleCloseDrawer}
            onNavigateChapter={(id) => handleWarpLandmark(id, true)}
            onSelectShard={handleSelectShard}
            onFlyToShard={(id) => worldRef.current?.flyToShard(id)}
            onOpenJournal={handleOpenJournal}
            onSelectProject={(projectId) => setFocusedProjectId(projectId)}
            onSetPalette={(p) => setPaletteId(p)}
            onResetProgress={handleResetProgress}
            onOverview={() => {
              handleCloseDrawer();
              worldRef.current?.resetOverview();
            }}
          />
        )}
      </div>

      {/* READER / CLASSIC PORTFOLIO VIEW */}
      {viewMode === "reader" && (
        <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--fg-primary)]">
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-[#e85a3c] focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-semibold focus:text-[#130d10]"
          >
            Skip to main content
          </a>
          <Navbar
            onReturnToWorld={
              webglFailed ? undefined : () => switchViewMode("world")
            }
          />

          {webglFailed && (
            <div className="border-b border-[#e4b269]/25 bg-[#e85a3c]/10 px-4 py-2 text-center font-mono text-xs text-[#f4c88c]">
              3D WebGL view is unavailable on this device — showing the full
              Reader edition.
            </div>
          )}

          <main id="main-content" className="flex-1">
            <section className="vision-hero relative isolate flex min-h-[86svh] items-center overflow-hidden border-b border-[var(--border-subtle)] px-6 py-24 sm:px-10 lg:px-16">
              <div className="vision-orbit" aria-hidden="true">
                <div className="vision-form" />
                <div className="vision-ring vision-ring-one" />
                <div className="vision-ring vision-ring-two" />
                <div className="vision-glow" />
              </div>
              <div className="relative z-10 mx-auto grid w-full max-w-6xl items-end gap-12 lg:grid-cols-[1.05fr_.95fr]">
                <div className="max-w-2xl">
                  <p className="mb-8 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.24em] text-[#e4b269]">
                    <span className="h-px w-8 bg-[#e4b269]" /> Independent engineer · {portfolioData.identity.location}
                  </p>
                  <h1 className="font-editorial text-6xl font-normal leading-[.94] tracking-[-.045em] text-[#f4ede2] sm:text-7xl lg:text-[6.5rem]">
                    Estifanos<span className="text-[#e85a3c]">.</span>
                  </h1>
                  <p className="mt-7 max-w-lg text-lg leading-8 text-[#c4b5a6] sm:text-xl">
                    I build thoughtful software for complicated problems.
                  </p>
                  <div className="mt-10 flex flex-wrap items-center gap-5">
                    <a href="#projects" className="inline-flex items-center gap-3 rounded-full bg-[#e8d7c4] px-6 py-3 font-mono text-xs font-semibold text-[#181215] transition hover:bg-white">
                      Explore selected work <span aria-hidden="true">↘</span>
                    </a>
                    <a href="#top" className="font-mono text-xs text-[#d2c7bc] underline decoration-white/20 underline-offset-4 hover:text-white">
                      Open interactive console ↓
                    </a>
                    <a href="#contact" className="font-mono text-xs text-[#c4b5a6] underline decoration-white/20 underline-offset-4 hover:text-white">
                      Get in touch
                    </a>
                  </div>
                </div>
                <div className="hidden justify-self-end pb-2 lg:block">
                  <p className="max-w-xs border-l border-[#e85a3c]/60 pl-5 text-sm leading-7 text-[#b3a396]">
                    Backend systems, applied AI, and full-stack products — made with care for the details beneath the surface.
                  </p>
                  <p className="mt-8 pl-5 font-mono text-[10px] uppercase tracking-[.2em] text-[#8a7b70]">
                    Selected work · 2024—26
                  </p>
                </div>
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[var(--bg-canvas)] to-transparent"
              />
            </section>
            <HeroSection />
            <AboutSection />
            <ProjectsSection />
            <StackSection />
            <ExperienceSection />
            <ContactSection />
          </main>
          <Footer />
        </div>
      )}
    </>
  );
}
