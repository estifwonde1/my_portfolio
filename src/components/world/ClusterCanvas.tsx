"use client";

import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import {
  getTerrainHeight,
  MEMORY_SHARDS,
  STORY_SEQUENCE,
  TERRAIN_SIZE,
  UNCHARTED_RADIUS,
  WORLD_BOUNDS,
  WORLD_LANDMARKS,
  WORLD_PALETTES,
  type LandmarkId,
  type WorldPaletteId,
} from "@/data/world";
import { ambientAudio } from "@/lib/ambientAudio";
import {
  createAttentionRibbonMaterial,
  createLatentMorphMaterial,
  createMoteFieldMaterial,
  createSkyDomeMaterial,
  createTerrainShaderMaterial,
} from "./worldShaders";
import { buildSanctuaries, type ClickableMeta } from "./sanctuaries";
import { buildWilderness } from "./wilderness";

export interface TelemetrySnapshot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  altitude: number;
  distanceFromOrigin: number;
  isUncharted: boolean;
  speed: number;
  nearestShardDist: number | null;
}

export interface ClusterWorldHandle {
  flyToLandmark: (id: LandmarkId) => void;
  flyToShard: (id: string) => void;
  flyToPoint: (x: number, z: number) => void;
  resetOverview: () => void;
  triggerPing: () => void;
  driftIntoUnknown: () => void;
}

export interface ClusterCanvasProps {
  worldRef: RefObject<ClusterWorldHandle | null>;
  entered: boolean;
  paused: boolean;
  drawerOpen: boolean;
  reducedMotion: boolean;
  paletteId: WorldPaletteId;
  activeLandmarkId: LandmarkId | null;
  discoveredLandmarks: LandmarkId[];
  discoveredShards: string[];
  showLabels: boolean;
  onSelectLandmark: (id: LandmarkId, projectId?: string) => void;
  onDiscoverLandmark: (id: LandmarkId) => void;
  onApproachLandmark: (id: LandmarkId | null) => void;
  onDiscoverShard: (id: string) => void;
  onSelectShard: (id: string) => void;
  onTelemetry: (snapshot: TelemetrySnapshot) => void;
  onUserSteer?: () => void;
  onWebGLError?: () => void;
}

interface RippleEffect {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function wrapAngleDelta(delta: number) {
  let diff = ((delta + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function lerpAngle(a: number, b: number, t: number) {
  return a + wrapAngleDelta(b - a) * t;
}

export function ClusterCanvas({
  worldRef,
  entered,
  paused,
  drawerOpen,
  reducedMotion,
  paletteId,
  activeLandmarkId,
  discoveredLandmarks,
  discoveredShards,
  showLabels,
  onSelectLandmark,
  onDiscoverLandmark,
  onApproachLandmark,
  onDiscoverShard,
  onSelectShard,
  onTelemetry,
  onUserSteer,
  onWebGLError,
}: ClusterCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const shardLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const callbacksRef = useRef({
    onSelectLandmark,
    onDiscoverLandmark,
    onApproachLandmark,
    onDiscoverShard,
    onSelectShard,
    onTelemetry,
    onUserSteer,
    onWebGLError,
  });

  useEffect(() => {
    callbacksRef.current = {
      onSelectLandmark,
      onDiscoverLandmark,
      onApproachLandmark,
      onDiscoverShard,
      onSelectShard,
      onTelemetry,
      onUserSteer,
      onWebGLError,
    };
  }, [
    onSelectLandmark,
    onDiscoverLandmark,
    onApproachLandmark,
    onDiscoverShard,
    onSelectShard,
    onTelemetry,
    onUserSteer,
    onWebGLError,
  ]);

  const stateRef = useRef({
    entered,
    paused,
    drawerOpen,
    reducedMotion,
    paletteId,
    paletteTransition: 0,
    activeLandmarkId,
    showLabels,
    discoveredLandmarks: new Set<LandmarkId>(discoveredLandmarks),
    discoveredShards: new Set<string>(discoveredShards),
  });

  const resumeLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const prevPalette = stateRef.current.paletteId;
    stateRef.current.entered = entered;
    stateRef.current.paused = paused;
    stateRef.current.drawerOpen = drawerOpen;
    stateRef.current.reducedMotion = reducedMotion;
    stateRef.current.paletteId = paletteId;
    stateRef.current.activeLandmarkId = activeLandmarkId;
    stateRef.current.showLabels = showLabels;
    stateRef.current.discoveredLandmarks = new Set(discoveredLandmarks);
    stateRef.current.discoveredShards = new Set(discoveredShards);

    if (prevPalette !== paletteId) {
      stateRef.current.paletteTransition = 3.2;
    }

    if (!paused) {
      resumeLoopRef.current?.();
    }
  }, [
    entered,
    paused,
    drawerOpen,
    reducedMotion,
    paletteId,
    activeLandmarkId,
    showLabels,
    discoveredLandmarks,
    discoveredShards,
  ]);

  // Fluid 3D flight & camera state
  const navRef = useRef({
    probePos: new THREE.Vector3(0, getTerrainHeight(0, 38) + 3.2, 38),
    probeVel: new THREE.Vector3(0, 0, 0),
    targetAltitudeOffset: 3.2,
    glideTarget: null as THREE.Vector3 | null,
    yaw: 0,
    targetYaw: 0,
    pitch: 0.34,
    targetPitch: 0.34,
    distance: 19,
    targetDistance: 19,
    camPos: new THREE.Vector3(0, 14, 58),
    lookTarget: new THREE.Vector3(0, 3.5, 18),
    customLookOffset: new THREE.Vector3(0, 1.2, 0),
    targetLookOffset: new THREE.Vector3(0, 1.2, 0),
    isAutopilot: false,
    keys: new Set<string>(),
    nearbyLandmark: null as LandmarkId | null,
    hoveredId: null as string | null,
    pingActive: false,
    pingAge: 0,
    pingOrigin: new THREE.Vector3(0, 0, 0),
    guideAge: 99,
    guideTarget: new THREE.Vector3(0, 4, 0),
    probeBank: 0,
    probeTilt: 0,
    probeHeading: 0,
  });

  const spawnRippleRef = useRef<
    ((x: number, z: number, colorHex?: number) => void) | null
  >(null);

  const triggerPingInternal = () => {
    const nav = navRef.current;
    nav.pingActive = true;
    nav.pingAge = 0;
    nav.pingOrigin.copy(nav.probePos);
    nav.guideAge = 0;

    const distOrigin = Math.hypot(nav.probePos.x, nav.probePos.z);
    const chosen = new THREE.Vector3(0, getTerrainHeight(0, 0) + 5.0, 0);

    if (distOrigin < UNCHARTED_RADIUS + 20) {
      let bestDist = Infinity;
      for (const lm of WORLD_LANDMARKS) {
        const isDisc = stateRef.current.discoveredLandmarks.has(lm.id);
        const d = Math.hypot(
          nav.probePos.x - lm.position[0],
          nav.probePos.z - lm.position[2]
        );
        const weighted = isDisc ? d + 160 : d;
        if (d > 14 && weighted < bestDist) {
          bestDist = weighted;
          chosen.set(
            lm.position[0],
            getTerrainHeight(lm.position[0], lm.position[2]) + 5.5,
            lm.position[2]
          );
        }
      }
    }

    nav.guideTarget.copy(chosen);
    spawnRippleRef.current?.(
      nav.probePos.x,
      nav.probePos.z,
      WORLD_PALETTES[stateRef.current.paletteId].pulseColor
    );
    ambientAudio.playResonancePing();
  };

  const flyToLandmarkInternal = (id: LandmarkId) => {
    const lm = WORLD_LANDMARKS.find((l) => l.id === id);
    if (!lm) return;
    const nav = navRef.current;
    const groundY = getTerrainHeight(lm.position[0], lm.position[2]);
    nav.glideTarget = new THREE.Vector3(
      lm.position[0],
      groundY + 3.0,
      lm.position[2]
    );
    nav.targetAltitudeOffset = 3.0;
    nav.isAutopilot = true;

    const offset = new THREE.Vector3(...lm.cameraOffset);
    const horizontalDist = Math.hypot(offset.x, offset.z);
    nav.targetYaw = Math.atan2(offset.x, offset.z);
    nav.targetPitch = clamp(
      Math.atan2(offset.y, Math.max(horizontalDist, 0.01)),
      0.16,
      1.12
    );
    nav.targetDistance = clamp(offset.length(), 14, 34);
    nav.targetLookOffset.set(
      lm.lookAtOffset[0],
      lm.lookAtOffset[1],
      lm.lookAtOffset[2]
    );

    spawnRippleRef.current?.(lm.position[0], lm.position[2], lm.accentHex);
    ambientAudio.playGlidePulse();
  };

  const flyToShardInternal = (id: string) => {
    const shard = MEMORY_SHARDS.find((s) => s.id === id);
    if (!shard) return;
    const nav = navRef.current;
    const groundY = getTerrainHeight(shard.position[0], shard.position[2]);
    nav.glideTarget = new THREE.Vector3(
      shard.position[0],
      groundY + 3.5,
      shard.position[2]
    );
    nav.targetAltitudeOffset = 3.5;
    nav.isAutopilot = true;
    nav.targetDistance = 13.5;
    nav.targetPitch = 0.32;
    nav.targetLookOffset.set(0, 1.8, 0);
    spawnRippleRef.current?.(
      shard.position[0],
      shard.position[2],
      shard.accentHex
    );
    ambientAudio.playGlidePulse();
  };

  const flyToPointInternal = (x: number, z: number) => {
    const clampedX = clamp(x, -WORLD_BOUNDS, WORLD_BOUNDS);
    const clampedZ = clamp(z, -WORLD_BOUNDS, WORLD_BOUNDS);
    const groundY = getTerrainHeight(clampedX, clampedZ);
    const nav = navRef.current;
    nav.glideTarget = new THREE.Vector3(
      clampedX,
      groundY + nav.targetAltitudeOffset,
      clampedZ
    );
    nav.targetLookOffset.set(0, 1.2, 0);
    nav.isAutopilot = false;
    spawnRippleRef.current?.(
      clampedX,
      clampedZ,
      WORLD_PALETTES[stateRef.current.paletteId].denoiseAccent
    );
    ambientAudio.playGlidePulse();
  };

  const resetOverviewInternal = () => {
    const nav = navRef.current;
    nav.glideTarget = new THREE.Vector3(0, getTerrainHeight(0, 12) + 18, 12);
    nav.targetAltitudeOffset = 18;
    nav.targetYaw = 0;
    nav.targetPitch = 0.68;
    nav.targetDistance = 68;
    nav.targetLookOffset.set(0, -4, -18);
    nav.isAutopilot = true;
    ambientAudio.playGlidePulse();
  };

  const driftIntoUnknownInternal = () => {
    const nav = navRef.current;
    const angle = Math.random() * Math.PI * 2;
    const radius = 128 + Math.random() * 44;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    const groundY = getTerrainHeight(tx, tz);
    nav.glideTarget = new THREE.Vector3(tx, groundY + 6.5, tz);
    nav.targetAltitudeOffset = 6.5;
    nav.targetYaw = angle + Math.PI * 0.65;
    nav.targetPitch = 0.28;
    nav.targetDistance = 21;
    nav.targetLookOffset.set(0, 1.4, 0);
    nav.isAutopilot = false;
    spawnRippleRef.current?.(
      tx,
      tz,
      WORLD_PALETTES[stateRef.current.paletteId].pulseColor
    );
    ambientAudio.playResonancePing();
  };

  useEffect(() => {
    worldRef.current = {
      flyToLandmark: flyToLandmarkInternal,
      flyToShard: flyToShardInternal,
      flyToPoint: flyToPointInternal,
      resetOverview: resetOverviewInternal,
      triggerPing: triggerPingInternal,
      driftIntoUnknown: driftIntoUnknownInternal,
    };
    return () => {
      worldRef.current = null;
    };
  }, [worldRef]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialPal = WORLD_PALETTES[stateRef.current.paletteId];

    // ---------- WEBGL RENDERER WITH GRACEFUL FALLBACK ----------
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      callbacksRef.current.onWebGLError?.();
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialPal.bgColor);
    scene.fog = new THREE.FogExp2(initialPal.fogColor, initialPal.fogDensity);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.2, 480);
    camera.position.set(0, 18, 62);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      initialPal.bloomStrength,
      0.55,
      initialPal.bloomThreshold
    );
    composer.addPass(bloomPass);
    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    // ---------- LIGHTING ----------
    const hemiLight = new THREE.HemisphereLight(
      initialPal.hemiSky,
      initialPal.hemiGround,
      1.15
    );
    scene.add(hemiLight);

    const ambientLight = new THREE.AmbientLight(initialPal.ambientLight, 0.72);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(initialPal.sunLight, 1.35);
    dirLight.position.set(42, 74, -85);
    scene.add(dirLight);

    // ---------- PAINTERLY ATMOSPHERIC SKY DOME ----------
    const skyMat = createSkyDomeMaterial(
      new THREE.Color(initialPal.skyZenith),
      new THREE.Color(initialPal.skyMid),
      new THREE.Color(initialPal.skyHorizon),
      new THREE.Color(initialPal.sunColor)
    );
    skyMat.uniforms.uIsLightMode.value = initialPal.uiTheme === "light" ? 1 : 0;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(410, 48, 32),
      skyMat
    );
    skyDome.frustumCulled = false;
    scene.add(skyDome);

    // ---------- CELESTIAL STARFIELD & GPU-ANIMATED LATENT SPORES ----------
    const starCount = 1400;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const radius = 210 + Math.random() * 140;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.78 + 0.12);
      starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = radius * Math.cos(phi) + 8;
      starPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(starPositions, 3)
    );
    const starMat = new THREE.PointsMaterial({
      color: initialPal.starTint,
      size: 0.72,
      transparent: true,
      opacity: initialPal.uiTheme === "light" ? 0.16 : 0.65,
      sizeAttenuation: true,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    const moteCount = 900;
    const motePositions = new Float32Array(moteCount * 3);
    const motePhases = new Float32Array(moteCount);
    const moteFloors = new Float32Array(moteCount);
    const moteHeightOffsets = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      const mx = (Math.random() - 0.5) * 340;
      const mz = (Math.random() - 0.5) * 340;
      motePositions[i * 3] = mx;
      motePositions[i * 3 + 1] = 0;
      motePositions[i * 3 + 2] = mz;
      moteFloors[i] = getTerrainHeight(mx, mz);
      moteHeightOffsets[i] = Math.random() * 27;
      motePhases[i] = Math.random() * Math.PI * 2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(motePositions, 3)
    );
    moteGeo.setAttribute("aPhase", new THREE.BufferAttribute(motePhases, 1));
    moteGeo.setAttribute("aFloorY", new THREE.BufferAttribute(moteFloors, 1));
    moteGeo.setAttribute(
      "aHeightOffset",
      new THREE.BufferAttribute(moteHeightOffsets, 1)
    );
    const moteMat = createMoteFieldMaterial(initialPal.moteTint, 18.0, dpr);
    const moteField = new THREE.Points(moteGeo, moteMat);
    moteField.frustumCulled = false;
    scene.add(moteField);

    // ---------- EXPANSIVE DIFFUSION-DENOISING TOPOGRAPHIC TERRAIN ----------
    const terrainGeo = new THREE.PlaneGeometry(
      TERRAIN_SIZE,
      TERRAIN_SIZE,
      156,
      156
    );
    terrainGeo.rotateX(-Math.PI / 2);
    const tPos = terrainGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const vx = tPos.getX(i);
      const vz = tPos.getZ(i);
      tPos.setY(i, getTerrainHeight(vx, vz));
    }
    terrainGeo.computeVertexNormals();

    const terrainMat = createTerrainShaderMaterial({
      groundLow: new THREE.Color(initialPal.groundLow),
      groundHigh: new THREE.Color(initialPal.groundHigh),
      contourColor: new THREE.Color(initialPal.contourColor),
      denoiseAccent: new THREE.Color(initialPal.denoiseAccent),
      pulseColor: new THREE.Color(initialPal.pulseColor),
      fogColor: new THREE.Color(initialPal.fogColor),
      fogDensity: initialPal.fogDensity,
    });
    terrainMat.uniforms.uIsLightMode.value =
      initialPal.uiTheme === "light" ? 1 : 0;
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    scene.add(terrainMesh);

    // Sculptural chessboard courtyard framing The Latent Core (project-growth prologue).
    // The inner 4x4 opens cleanly around the core dais; two InstancedMeshes cut draw calls from 64 to 2.
    const BOARD_PALETTES: Record<
      WorldPaletteId,
      {
        light: number;
        dark: number;
        frame: number;
        trim: number;
        pawn: number;
        pawnEmissive: number;
      }
    > = {
      terracotta: {
        light: 0xd4bfa4,
        dark: 0x2b201e,
        frame: 0x181114,
        trim: 0xe4b269,
        pawn: 0xf0d6b3,
        pawnEmissive: 0x6b3a1f,
      },
      alabaster: {
        light: 0xf2ece2,
        dark: 0x32466e,
        frame: 0xd9d0c2,
        trim: 0x2048d5,
        pawn: 0x222634,
        pawnEmissive: 0x142b72,
      },
      indigo: {
        light: 0xcfd4de,
        dark: 0x172038,
        frame: 0x0d1324,
        trim: 0xd9c066,
        pawn: 0xe8d9be,
        pawnEmissive: 0x3d486e,
      },
    };
    const initBoardPal = BOARD_PALETTES[stateRef.current.paletteId];

    const tilePitch = 3.2;
    const tileSize = 2.98;
    const boardSpan = tilePitch * 8; // 25.6
    const boardGroundY = getTerrainHeight(0, 0);
    const boardGroup = new THREE.Group();
    boardGroup.position.set(0, boardGroundY, 0);

    // Bevelled stone border rails wrapping the 8x8 court so the inner dais sits flush on ground
    const boardFrameMat = new THREE.MeshStandardMaterial({
      color: initBoardPal.frame,
      roughness: 0.62,
      metalness: 0.34,
    });
    const boardTrimMat = new THREE.MeshStandardMaterial({
      color: initBoardPal.trim,
      emissive: initBoardPal.trim,
      emissiveIntensity: 0.22,
      roughness: 0.28,
      metalness: 0.85,
    });

    const railWidth = 1.0;
    const railHeight = 0.32;
    const outerSpan = boardSpan + railWidth * 2;
    const northSouthRailGeo = new THREE.BoxGeometry(outerSpan, railHeight, railWidth);
    const eastWestRailGeo = new THREE.BoxGeometry(railWidth, railHeight, boardSpan);
    const railOffset = boardSpan / 2 + railWidth / 2;

    const northRail = new THREE.Mesh(northSouthRailGeo, boardFrameMat);
    northRail.position.set(0, railHeight / 2 - 0.14, -railOffset);
    const southRail = new THREE.Mesh(northSouthRailGeo, boardFrameMat);
    southRail.position.set(0, railHeight / 2 - 0.14, railOffset);
    const westRail = new THREE.Mesh(eastWestRailGeo, boardFrameMat);
    westRail.position.set(-railOffset, railHeight / 2 - 0.14, 0);
    const eastRail = new THREE.Mesh(eastWestRailGeo, boardFrameMat);
    eastRail.position.set(railOffset, railHeight / 2 - 0.14, 0);
    boardGroup.add(northRail, southRail, westRail, eastRail);

    // Crisp recessed brass border inlay around the outer perimeter
    const trimThick = 0.08;
    const trimY = 0.19;
    const nsTrimGeo = new THREE.BoxGeometry(boardSpan + 0.16, 0.04, trimThick);
    const ewTrimGeo = new THREE.BoxGeometry(trimThick, 0.04, boardSpan + 0.16);
    const trimOffset = boardSpan / 2 + 0.06;
    const trimN = new THREE.Mesh(nsTrimGeo, boardTrimMat);
    trimN.position.set(0, trimY, -trimOffset);
    const trimS = new THREE.Mesh(nsTrimGeo, boardTrimMat);
    trimS.position.set(0, trimY, trimOffset);
    const trimW = new THREE.Mesh(ewTrimGeo, boardTrimMat);
    trimW.position.set(-trimOffset, trimY, 0);
    const trimE = new THREE.Mesh(ewTrimGeo, boardTrimMat);
    trimE.position.set(trimOffset, trimY, 0);
    boardGroup.add(trimN, trimS, trimW, trimE);

    // Four minimal corner brass finials grounding the architectural silhouette
    const finialGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.42, 16);
    const cornerOff = outerSpan / 2 - 0.45;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const finial = new THREE.Mesh(finialGeo, boardTrimMat);
        finial.position.set(sx * cornerOff, 0.36, sz * cornerOff);
        boardGroup.add(finial);
      }
    }

    // Sub-floor grout pad beneath the outer tiles (skipping center courtyard circle visually via y=-0.06)
    const tileGeo = new THREE.BoxGeometry(tileSize, 0.18, tileSize);
    const lightTileMat = new THREE.MeshStandardMaterial({
      color: initBoardPal.light,
      roughness: 0.56,
      metalness: 0.12,
    });
    const darkTileMat = new THREE.MeshStandardMaterial({
      color: initBoardPal.dark,
      roughness: 0.68,
      metalness: 0.22,
    });

    const lightCoords: [number, number][] = [];
    const darkCoords: [number, number][] = [];
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        // Leave the central 4x4 open so The Latent Core dais stands unobstructed
        if (row >= 2 && row <= 5 && col >= 2 && col <= 5) continue;
        const tx = (col - 3.5) * tilePitch;
        const tz = (row - 3.5) * tilePitch;
        if ((row + col) % 2 === 0) {
          lightCoords.push([tx, tz]);
        } else {
          darkCoords.push([tx, tz]);
        }
      }
    }

    const tileDummy = new THREE.Object3D();
    const lightTilesMesh = new THREE.InstancedMesh(
      tileGeo,
      lightTileMat,
      lightCoords.length
    );
    lightCoords.forEach(([tx, tz], idx) => {
      // Top surface at y = +0.04, safely beneath dais outerHalo (y = 0.08)
      tileDummy.position.set(tx, -0.05, tz);
      tileDummy.updateMatrix();
      lightTilesMesh.setMatrixAt(idx, tileDummy.matrix);
    });
    lightTilesMesh.instanceMatrix.needsUpdate = true;

    const darkTilesMesh = new THREE.InstancedMesh(
      tileGeo,
      darkTileMat,
      darkCoords.length
    );
    darkCoords.forEach(([tx, tz], idx) => {
      tileDummy.position.set(tx, -0.05, tz);
      tileDummy.updateMatrix();
      darkTilesMesh.setMatrixAt(idx, tileDummy.matrix);
    });
    darkTilesMesh.instanceMatrix.needsUpdate = true;
    boardGroup.add(lightTilesMesh, darkTilesMesh);

    // Sculpted turned-brass / porcelain Pawn silhouette (LatheGeometry)
    const pawnMat = new THREE.MeshStandardMaterial({
      color: initBoardPal.pawn,
      emissive: initBoardPal.pawnEmissive,
      emissiveIntensity: 0.28,
      metalness: 0.36,
      roughness: 0.26,
    });
    const companionMat = new THREE.MeshStandardMaterial({
      color: initBoardPal.dark,
      emissive: initBoardPal.trim,
      emissiveIntensity: 0.08,
      metalness: 0.42,
      roughness: 0.4,
    });

    const pawnProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.95, 0.0),
      new THREE.Vector2(0.92, 0.16),
      new THREE.Vector2(0.76, 0.28),
      new THREE.Vector2(0.78, 0.38),
      new THREE.Vector2(0.56, 0.56),
      new THREE.Vector2(0.42, 1.15),
      new THREE.Vector2(0.32, 1.56),
      new THREE.Vector2(0.54, 1.66),
      new THREE.Vector2(0.48, 1.76),
      new THREE.Vector2(0.28, 1.84),
      new THREE.Vector2(0.52, 2.04),
      new THREE.Vector2(0.62, 2.34),
      new THREE.Vector2(0.52, 2.66),
      new THREE.Vector2(0.26, 2.86),
      new THREE.Vector2(0.0, 2.92),
    ];
    const pawnGeo = new THREE.LatheGeometry(pawnProfile, 36);
    const pawn = new THREE.Group();
    const pawnBody = new THREE.Mesh(pawnGeo, pawnMat);
    pawn.add(pawnBody);

    // Subtle ascending halo ring that blossoms as the pawn reaches promotion
    const pawnHaloMat = new THREE.MeshBasicMaterial({
      color: initBoardPal.trim,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    const pawnHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.032, 10, 48).rotateX(Math.PI / 2),
      pawnHaloMat
    );
    pawnHalo.position.y = 0.08;
    pawn.add(pawnHalo);

    // Promotion crown ring hovering softly above the pawn
    const promotionRingMat = new THREE.MeshBasicMaterial({
      color: initBoardPal.trim,
      transparent: true,
      opacity: 0.0,
    });
    const promotionRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.66, 0.038, 10, 48),
      promotionRingMat
    );
    promotionRing.position.y = 3.35;
    pawn.add(promotionRing);

    const pawnLight = new THREE.PointLight(initBoardPal.trim, 2.6, 14, 1.6);
    pawnLight.position.set(0, 2.2, 0);
    pawn.add(pawnLight);

    // Perimeter progression path from SW origin (row 7, col 0) → SE → NE promotion (row 0, col 7)
    const squareToXZ = (row: number, col: number): [number, number] => [
      (col - 3.5) * tilePitch,
      (row - 3.5) * tilePitch,
    ];
    const pawnWaypoints: [number, number][] = [
      squareToXZ(7, 0),
      squareToXZ(7, 2),
      squareToXZ(7, 4),
      squareToXZ(7, 6),
      squareToXZ(6, 7),
      squareToXZ(4, 7),
      squareToXZ(2, 7),
      squareToXZ(0, 7),
    ];
    pawn.position.set(pawnWaypoints[0][0], 0.05, pawnWaypoints[0][1]);
    boardGroup.add(pawn);

    // Next-square destination marker ring
    const nextSquareMat = new THREE.MeshBasicMaterial({
      color: initBoardPal.trim,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const nextSquareRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.12, 40).rotateX(-Math.PI / 2),
      nextSquareMat
    );
    nextSquareRing.position.set(pawnWaypoints[1][0], 0.075, pawnWaypoints[1][1]);
    boardGroup.add(nextSquareRing);

    // Quiet companion chess silhouettes on the far northwest corner for museum scale
    const rookProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.92, 0.0),
      new THREE.Vector2(0.92, 0.2),
      new THREE.Vector2(0.74, 0.42),
      new THREE.Vector2(0.62, 2.05),
      new THREE.Vector2(0.82, 2.32),
      new THREE.Vector2(0.82, 2.95),
      new THREE.Vector2(0.56, 2.95),
      new THREE.Vector2(0.56, 2.66),
      new THREE.Vector2(0.0, 2.66),
    ];
    const rookMesh = new THREE.Mesh(
      new THREE.LatheGeometry(rookProfile, 24),
      companionMat
    );
    const [rookX, rookZ] = squareToXZ(0, 0);
    rookMesh.position.set(rookX, 0.05, rookZ);
    boardGroup.add(rookMesh);

    const bishopProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.9, 0.0),
      new THREE.Vector2(0.84, 0.22),
      new THREE.Vector2(0.64, 0.45),
      new THREE.Vector2(0.42, 1.85),
      new THREE.Vector2(0.62, 2.0),
      new THREE.Vector2(0.32, 2.15),
      new THREE.Vector2(0.58, 2.68),
      new THREE.Vector2(0.32, 3.22),
      new THREE.Vector2(0.18, 3.45),
      new THREE.Vector2(0.0, 3.55),
    ];
    const bishopMesh = new THREE.Mesh(
      new THREE.LatheGeometry(bishopProfile, 28),
      companionMat
    );
    const [bishopX, bishopZ] = squareToXZ(0, 1);
    bishopMesh.position.set(bishopX, 0.05, bishopZ);
    boardGroup.add(bishopMesh);

    scene.add(boardGroup);

    const timeShaderMaterials: THREE.ShaderMaterial[] = [
      skyMat,
      terrainMat,
      moteMat,
    ];

    // ---------- HIGH-ALTITUDE SKY ATTENTION RIBBONS ----------
    for (let i = 0; i < STORY_SEQUENCE.length - 1; i++) {
      const a = WORLD_LANDMARKS.find((l) => l.id === STORY_SEQUENCE[i]);
      const b = WORLD_LANDMARKS.find((l) => l.id === STORY_SEQUENCE[i + 1]);
      if (!a || !b) continue;

      const yA = getTerrainHeight(a.position[0], a.position[2]) + 5.2;
      const yB = getTerrainHeight(b.position[0], b.position[2]) + 5.2;
      const pA = new THREE.Vector3(a.position[0], yA, a.position[2]);
      const pB = new THREE.Vector3(b.position[0], yB, b.position[2]);

      const mid1 = pA.clone().lerp(pB, 0.33);
      const mid2 = pA.clone().lerp(pB, 0.67);
      const arcHeight = Math.min(28, pA.distanceTo(pB) * 0.24);
      mid1.y = Math.max(yA, yB) + arcHeight;
      mid2.y = Math.max(yA, yB) + arcHeight * 0.92;

      const perp = new THREE.Vector3(-(pB.z - pA.z), 0, pB.x - pA.x)
        .normalize()
        .multiplyScalar((i % 2 === 0 ? 1 : -1) * 7.5);
      mid1.add(perp);
      mid2.sub(perp.clone().multiplyScalar(0.5));

      const curve = new THREE.CatmullRomCurve3([pA, mid1, mid2, pB]);
      const tubeGeo = new THREE.TubeGeometry(curve, 64, 0.085, 6, false);
      const ribbonMat = createAttentionRibbonMaterial(
        a.accentHex,
        b.secondaryHex,
        0.14 + i * 0.025,
        i * 0.37
      );
      ribbonMat.uniforms.uOpacity.value = 0.52;
      timeShaderMaterials.push(ribbonMat);
      scene.add(new THREE.Mesh(tubeGeo, ribbonMat));
    }

    // ---------- GUIDING SILK FILAMENT ----------
    const guideSegments = 48;
    const guidePositions = new Float32Array((guideSegments + 1) * 3);
    const guideGeo = new THREE.BufferGeometry();
    guideGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(guidePositions, 3)
    );
    const guideMat = new THREE.LineBasicMaterial({
      color: initialPal.pulseColor,
      transparent: true,
      opacity: 0,
      blending:
        initialPal.uiTheme === "light"
          ? THREE.NormalBlending
          : THREE.AdditiveBlending,
      depthWrite: false,
    });
    const guideLine = new THREE.Line(guideGeo, guideMat);
    guideLine.frustumCulled = false;
    scene.add(guideLine);

    // ---------- ARTISANAL EXPLORER VESSEL + 3D RIBBON WAKE ----------
    const probeGroup = new THREE.Group();
    probeGroup.position.copy(navRef.current.probePos);

    const probeMorphMat = createLatentMorphMaterial(
      0xe85a3c,
      0xf6c98e,
      0x221518
    );
    probeMorphMat.uniforms.uDisplacement.value = 0.08;
    timeShaderMaterials.push(probeMorphMat);

    const probeCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.42, 3),
      probeMorphMat
    );
    probeGroup.add(probeCore);

    const probeRingOuter = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.026, 12, 56),
      new THREE.MeshStandardMaterial({
        color: 0xf4ede2,
        emissive: 0xe4b269,
        emissiveIntensity: 0.7,
        roughness: 0.25,
        metalness: 0.85,
      })
    );
    probeRingOuter.rotation.x = Math.PI / 2;
    probeGroup.add(probeRingOuter);

    const probeRingInner = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.018, 10, 44),
      new THREE.MeshBasicMaterial({
        color: 0xf6c98e,
        transparent: true,
        opacity: 0.72,
      })
    );
    probeGroup.add(probeRingInner);

    const probeLight = new THREE.PointLight(0xf4b678, 4.5, 22, 1.4);
    probeGroup.add(probeLight);
    scene.add(probeGroup);

    const TRAIL_LEN = 48;
    const trailHistory: THREE.Vector3[] = Array.from({ length: TRAIL_LEN }, () =>
      navRef.current.probePos.clone()
    );
    const trailGeo = new THREE.BufferGeometry();
    const trailVerts = new Float32Array(TRAIL_LEN * 2 * 3);
    const trailAlphas = new Float32Array(TRAIL_LEN * 2);
    const trailIndices: number[] = [];
    for (let i = 0; i < TRAIL_LEN - 1; i++) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      trailIndices.push(a, b, c, b, d, c);
    }
    for (let i = 0; i < TRAIL_LEN; i++) {
      const fade = Math.pow(1 - i / (TRAIL_LEN - 1), 1.6);
      trailAlphas[i * 2] = fade;
      trailAlphas[i * 2 + 1] = fade;
    }
    trailGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(trailVerts, 3)
    );
    trailGeo.setAttribute("aFade", new THREE.BufferAttribute(trailAlphas, 1));
    trailGeo.setIndex(trailIndices);

    const trailMat = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending:
        initialPal.uiTheme === "light"
          ? THREE.NormalBlending
          : THREE.AdditiveBlending,
      uniforms: {
        uColorHead: { value: new THREE.Color(initialPal.pulseColor) },
        uColorTail: { value: new THREE.Color(initialPal.denoiseAccent) },
        uOpacity: { value: 0.65 },
      },
      vertexShader: /* glsl */ `
        attribute float aFade;
        varying float vFade;
        void main() {
          vFade = aFade;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColorHead;
        uniform vec3 uColorTail;
        uniform float uOpacity;
        varying float vFade;
        void main() {
          vec3 col = mix(uColorTail, uColorHead, vFade);
          gl_FragColor = vec4(col, vFade * uOpacity);
        }
      `,
    });
    const trailMesh = new THREE.Mesh(trailGeo, trailMat);
    trailMesh.frustumCulled = false;
    scene.add(trailMesh);

    // ---------- BUILD SANCTUARIES & WILDERNESS MODULES ----------
    const clickableObjects: THREE.Object3D[] = [];
    const tagClickable = (obj: THREE.Object3D, meta: ClickableMeta) => {
      obj.userData.clickable = meta;
      clickableObjects.push(obj);
    };

    const brassMaterial = new THREE.MeshStandardMaterial({
      color: 0xe6c387,
      emissive: 0x8a5b28,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.85,
    });

    const {
      animators: landmarkAnimators,
      worldAnchors: landmarkWorldAnchors,
      lights: sanctuaryLights,
      setPixelRatio: setSanctuariesPixelRatio,
    } = buildSanctuaries(
      scene,
      timeShaderMaterials,
      tagClickable,
      brassMaterial,
      dpr
    );

    const { floatingRelics, spirits, shardEntries, spiritTrailLength } =
      buildWilderness(scene, tagClickable, brassMaterial);

    // ---------- SHARED GEOMETRY FOR CLICK-TO-GLIDE RIPPLES ----------
    const sharedRippleGeo = new THREE.RingGeometry(0.45, 0.68, 44).rotateX(
      -Math.PI / 2
    );
    const ripples: RippleEffect[] = [];
    const spawnRipple = (x: number, z: number, colorHex = 0xe85a3c) => {
      const gy = getTerrainHeight(x, z);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(sharedRippleGeo, mat);
      mesh.position.set(x, gy + 0.25, z);
      scene.add(mesh);
      ripples.push({ mesh, material: mat, age: 0, maxAge: 1.25 });
    };
    spawnRippleRef.current = spawnRipple;

    // ---------- POINTER, MULTI-TOUCH PINCH & KEYBOARD INTERACTION ----------
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const activePointers = new Map<number, { x: number; y: number }>();
    let primaryPointerId: number | null = null;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let dragged = false;
    let lastPinchDist = 0;
    let lastHoverCheck = 0;

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const getPinchDistance = () => {
      const pts = Array.from(activePointers.values());
      if (pts.length < 2) return 0;
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (stateRef.current.paused) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;

      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 1) {
        primaryPointerId = e.pointerId;
        dragged = false;
        pointerDownX = e.clientX;
        pointerDownY = e.clientY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
      } else if (activePointers.size === 2) {
        dragged = true;
        lastPinchDist = getPinchDistance();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (stateRef.current.paused) return;

      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        // Two-finger pinch zoom on touch screens
        if (activePointers.size >= 2) {
          const dist = getPinchDistance();
          if (lastPinchDist > 0 && dist > 0) {
            const delta = lastPinchDist - dist;
            navRef.current.targetDistance = clamp(
              navRef.current.targetDistance + delta * 0.085,
              8.5,
              78
            );
          }
          lastPinchDist = dist;
          return;
        }

        if (e.pointerId === primaryPointerId) {
          const dx = e.clientX - lastPointerX;
          const dy = e.clientY - lastPointerY;
          lastPointerX = e.clientX;
          lastPointerY = e.clientY;

          if (
            !dragged &&
            Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) > 6
          ) {
            dragged = true;
            navRef.current.isAutopilot = false;
            renderer.domElement.style.cursor = "grabbing";
            callbacksRef.current.onUserSteer?.();
          }

          if (dragged) {
            navRef.current.targetYaw -= dx * 0.0058;
            navRef.current.targetPitch = clamp(
              navRef.current.targetPitch + dy * 0.0048,
              0.08,
              1.28
            );
          }
        }
        return;
      }

      if (!stateRef.current.entered || e.pointerType === "touch") return;

      // Throttle hover raycasting to ~20Hz
      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickableObjects, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData.clickable as
          | ClickableMeta
          | undefined;
        navRef.current.hoveredId = meta?.id ?? null;
        renderer.domElement.style.cursor = "pointer";
      } else {
        navRef.current.hoveredId = null;
        renderer.domElement.style.cursor = "grab";
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasTracked = activePointers.delete(e.pointerId);
      if (activePointers.size < 2) {
        lastPinchDist = 0;
      }
      if (!wasTracked) return;

      const wasPrimary = e.pointerId === primaryPointerId;
      if (wasPrimary) {
        primaryPointerId = null;
        renderer.domElement.style.cursor = "grab";
      }

      if (!wasPrimary || dragged || !stateRef.current.entered || stateRef.current.paused) {
        return;
      }

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);

      const hits = raycaster.intersectObjects(clickableObjects, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData.clickable as
          | ClickableMeta
          | undefined;
        if (meta) {
          if (meta.kind === "landmark" && meta.landmarkId) {
            flyToLandmarkInternal(meta.landmarkId);
            callbacksRef.current.onDiscoverLandmark(meta.landmarkId);
            callbacksRef.current.onSelectLandmark(meta.landmarkId);
            return;
          }
          if (meta.kind === "project" && meta.landmarkId) {
            flyToLandmarkInternal(meta.landmarkId);
            callbacksRef.current.onDiscoverLandmark(meta.landmarkId);
            callbacksRef.current.onSelectLandmark(
              meta.landmarkId,
              meta.projectId
            );
            return;
          }
          if (meta.kind === "shard") {
            flyToShardInternal(meta.id);
            callbacksRef.current.onDiscoverShard(meta.id);
            callbacksRef.current.onSelectShard(meta.id);
            return;
          }
        }
      }

      const floorHits = raycaster.intersectObject(terrainMesh, false);
      if (floorHits.length > 0) {
        const pt = floorHits[0].point;
        flyToPointInternal(pt.x, pt.z);
        callbacksRef.current.onUserSteer?.();
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (e.pointerId === primaryPointerId) {
        primaryPointerId = null;
        renderer.domElement.style.cursor = "grab";
      }
      if (activePointers.size < 2) {
        lastPinchDist = 0;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!stateRef.current.entered || stateRef.current.paused) return;
      e.preventDefault();
      navRef.current.targetDistance = clamp(
        navRef.current.targetDistance + e.deltaY * 0.016,
        8.5,
        78
      );
    };

    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target.isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        !stateRef.current.entered ||
        stateRef.current.paused ||
        stateRef.current.drawerOpen
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      const key = e.key.toLowerCase();

      // Let Space activate focused buttons/links/tabs instead of hijacking for ascent
      if (
        key === " " &&
        e.target instanceof HTMLElement &&
        e.target.closest("button, a, [role='button'], [role='tab']")
      ) {
        return;
      }

      if (key === "f") {
        e.preventDefault();
        triggerPingInternal();
        return;
      }

      if (
        [
          "w",
          "a",
          "s",
          "d",
          "q",
          "e",
          "c",
          " ",
          "arrowup",
          "arrowdown",
          "arrowleft",
          "arrowright",
          "shift",
        ].includes(key)
      ) {
        if (
          key === " " ||
          key === "arrowup" ||
          key === "arrowdown" ||
          key === "arrowleft" ||
          key === "arrowright"
        ) {
          e.preventDefault();
        }
        navRef.current.keys.add(key);
        if (key !== "shift") {
          navRef.current.glideTarget = null;
          navRef.current.isAutopilot = false;
          navRef.current.targetLookOffset.set(0, 1.3, 0);
          callbacksRef.current.onUserSteer?.();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      navRef.current.keys.delete(e.key.toLowerCase());
    };

    const clearInputs = () => {
      navRef.current.keys.clear();
      activePointers.clear();
      primaryPointerId = null;
      lastPinchDist = 0;
    };

    const onResize = () => {
      if (!container || stateRef.current.paused) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(nextDpr);
      composer.setPixelRatio(nextDpr);
      moteMat.uniforms.uPixelRatio.value = nextDpr;
      setSanctuariesPixelRatio(nextDpr);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      bloomPass.setSize(w, h);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      clearInputs();
      callbacksRef.current.onWebGLError?.();
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearInputs);
    window.addEventListener("resize", onResize);
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);

    // ---------- ANIMATION LOOP (PAUSES WHEN READER MODE OR TAB HIDDEN) ----------
    const clock = new THREE.Clock();
    let animId = 0;
    let isLoopRunning = false;
    let isDisposed = false;
    let elapsed = 0;
    let telemetryTimer = 0;
    let lastTelemetrySig = "";

    const projVec = new THREE.Vector3();
    const tmpVecA = new THREE.Vector3();
    const tmpVecB = new THREE.Vector3();
    const tmpVecC = new THREE.Vector3();
    const upAxis = new THREE.Vector3(0, 1, 0);

    const cBg = new THREE.Color();
    const cFog = new THREE.Color();
    const cZenith = new THREE.Color();
    const cMid = new THREE.Color();
    const cHorizon = new THREE.Color();
    const cSun = new THREE.Color();
    const cGroundLow = new THREE.Color();
    const cGroundHigh = new THREE.Color();
    const cContour = new THREE.Color();
    const cDenoise = new THREE.Color();
    const cPulse = new THREE.Color();
    const cStar = new THREE.Color();
    const cMote = new THREE.Color();
    const cHemiSky = new THREE.Color();
    const cHemiGnd = new THREE.Color();
    const cAmb = new THREE.Color();
    const cSunL = new THREE.Color();
    const cBoardLight = new THREE.Color();
    const cBoardDark = new THREE.Color();
    const cBoardFrame = new THREE.Color();
    const cBoardTrim = new THREE.Color();
    const cPawn = new THREE.Color();
    const cPawnEmissive = new THREE.Color();

    const animate = () => {
      if (isDisposed || stateRef.current.paused || document.hidden) {
        isLoopRunning = false;
        return;
      }
      isLoopRunning = true;
      animId = window.requestAnimationFrame(animate);

      const dt = Math.min(clock.getDelta(), 0.05);
      const reduced = stateRef.current.reducedMotion;
      elapsed += reduced ? dt * 0.25 : dt;
      const nav = navRef.current;

      // 1. Update custom GLSL shader clocks
      moteMat.uniforms.uReducedMotion.value = reduced ? 1.0 : 0.0;
      for (const mat of timeShaderMaterials) {
        mat.uniforms.uTime.value = elapsed;
      }

      // 2. Smoothly morph world atmosphere only while transitioning (plus subtle fog depth)
      const pal = WORLD_PALETTES[stateRef.current.paletteId];
      const lerpRate = 1 - Math.exp(-dt * 2.6);

      if (scene.fog instanceof THREE.FogExp2) {
        const distFromOrig = Math.hypot(nav.probePos.x, nav.probePos.z);
        const driftHaze =
          clamp((distFromOrig - UNCHARTED_RADIUS) / 110, 0, 1) * 0.0032;
        const targetFogD = pal.fogDensity + driftHaze;
        scene.fog.density = THREE.MathUtils.lerp(
          scene.fog.density,
          targetFogD,
          lerpRate
        );
        terrainMat.uniforms.uFogDensity.value = scene.fog.density;
      }

      if (stateRef.current.paletteTransition > 0) {
        stateRef.current.paletteTransition = Math.max(
          0,
          stateRef.current.paletteTransition - dt
        );
        const lightModeTarget = pal.uiTheme === "light" ? 1.0 : 0.0;
        const step = stateRef.current.paletteTransition === 0 ? 1 : lerpRate;

        cBg.setHex(pal.bgColor);
        cFog.setHex(pal.fogColor);
        cZenith.setHex(pal.skyZenith);
        cMid.setHex(pal.skyMid);
        cHorizon.setHex(pal.skyHorizon);
        cSun.setHex(pal.sunColor);
        cGroundLow.setHex(pal.groundLow);
        cGroundHigh.setHex(pal.groundHigh);
        cContour.setHex(pal.contourColor);
        cDenoise.setHex(pal.denoiseAccent);
        cPulse.setHex(pal.pulseColor);
        cStar.setHex(pal.starTint);
        cMote.setHex(pal.moteTint);
        cHemiSky.setHex(pal.hemiSky);
        cHemiGnd.setHex(pal.hemiGround);
        cAmb.setHex(pal.ambientLight);
        cSunL.setHex(pal.sunLight);

        if (scene.background instanceof THREE.Color) {
          scene.background.lerp(cBg, step);
        }
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.lerp(cFog, step);
        }

        skyMat.uniforms.uZenith.value.lerp(cZenith, step);
        skyMat.uniforms.uMid.value.lerp(cMid, step);
        skyMat.uniforms.uHorizon.value.lerp(cHorizon, step);
        skyMat.uniforms.uSunColor.value.lerp(cSun, step);
        skyMat.uniforms.uIsLightMode.value = THREE.MathUtils.lerp(
          skyMat.uniforms.uIsLightMode.value,
          lightModeTarget,
          step
        );

        terrainMat.uniforms.uGroundLow.value.lerp(cGroundLow, step);
        terrainMat.uniforms.uGroundHigh.value.lerp(cGroundHigh, step);
        terrainMat.uniforms.uContourColor.value.lerp(cContour, step);
        terrainMat.uniforms.uDenoiseAccent.value.lerp(cDenoise, step);
        terrainMat.uniforms.uPulseColor.value.lerp(cPulse, step);
        terrainMat.uniforms.uFogColor.value.lerp(cFog, step);
        terrainMat.uniforms.uIsLightMode.value = THREE.MathUtils.lerp(
          terrainMat.uniforms.uIsLightMode.value,
          lightModeTarget,
          step
        );

        starMat.color.lerp(cStar, step);
        starMat.opacity = THREE.MathUtils.lerp(
          starMat.opacity,
          pal.uiTheme === "light" ? 0.16 : 0.68,
          step
        );
        moteMat.uniforms.uColor.value.lerp(cMote, step);
        hemiLight.color.lerp(cHemiSky, step);
        hemiLight.groundColor.lerp(cHemiGnd, step);
        ambientLight.color.lerp(cAmb, step);
        dirLight.color.lerp(cSunL, step);

        const bp = BOARD_PALETTES[stateRef.current.paletteId];
        cBoardLight.setHex(bp.light);
        cBoardDark.setHex(bp.dark);
        cBoardFrame.setHex(bp.frame);
        cBoardTrim.setHex(bp.trim);
        cPawn.setHex(bp.pawn);
        cPawnEmissive.setHex(bp.pawnEmissive);
        lightTileMat.color.lerp(cBoardLight, step);
        darkTileMat.color.lerp(cBoardDark, step);
        boardFrameMat.color.lerp(cBoardFrame, step);
        boardTrimMat.color.lerp(cBoardTrim, step);
        boardTrimMat.emissive.lerp(cBoardTrim, step);
        pawnMat.color.lerp(cPawn, step);
        pawnMat.emissive.lerp(cPawnEmissive, step);
        companionMat.color.lerp(cBoardDark, step);
        companionMat.emissive.lerp(cBoardTrim, step);
        pawnHaloMat.color.lerp(cBoardTrim, step);
        promotionRingMat.color.lerp(cBoardTrim, step);
        nextSquareMat.color.lerp(cBoardTrim, step);
        pawnLight.color.lerp(cBoardTrim, step);

        bloomPass.strength = THREE.MathUtils.lerp(
          bloomPass.strength,
          pal.bloomStrength,
          step
        );
        bloomPass.threshold = THREE.MathUtils.lerp(
          bloomPass.threshold,
          pal.bloomThreshold,
          step
        );
        guideMat.color.lerp(cPulse, step);
        trailMat.uniforms.uColorHead.value.lerp(cPulse, step);
        trailMat.uniforms.uColorTail.value.lerp(cDenoise, step);
        const nextBlending =
          pal.uiTheme === "light"
            ? THREE.NormalBlending
            : THREE.AdditiveBlending;
        if (guideMat.blending !== nextBlending) {
          guideMat.blending = nextBlending;
          guideMat.needsUpdate = true;
        }
        if (trailMat.blending !== nextBlending) {
          trailMat.blending = nextBlending;
          trailMat.needsUpdate = true;
        }
      }

      // 3. Camera & Free-Roam 3D Flight
      if (!stateRef.current.entered) {
        const introAngle = reduced ? 0.36 : elapsed * 0.06 - 0.32;
        camera.position.set(
          Math.sin(introAngle) * 44,
          20.5 + (reduced ? 0 : Math.sin(elapsed * 0.22) * 2.4),
          Math.cos(introAngle) * 44
        );
        camera.lookAt(0, 3.2, -3.5);
        nav.camPos.copy(camera.position);
        nav.lookTarget.set(0, 3.2, -3.5);
      } else {
        if (stateRef.current.drawerOpen) {
          if (nav.keys.size > 0) {
            nav.keys.clear();
          }
          if (activePointers.size > 0) {
            activePointers.clear();
            primaryPointerId = null;
            lastPinchDist = 0;
            renderer.domElement.style.cursor = "grab";
          }
        }
        const keys = nav.keys;
        const forwardInput =
          (keys.has("w") || keys.has("arrowup") ? 1 : 0) -
          (keys.has("s") || keys.has("arrowdown") ? 1 : 0);
        const strafeInput =
          (keys.has("d") || keys.has("arrowright") ? 1 : 0) -
          (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
        const verticalInput =
          (keys.has(" ") || keys.has("e") ? 1 : 0) -
          (keys.has("q") || keys.has("c") ? 1 : 0);

        const isBoosting = keys.has("shift");
        const maxSpeed = isBoosting ? 42 : 22;

        if (verticalInput !== 0) {
          nav.targetAltitudeOffset = clamp(
            nav.targetAltitudeOffset + verticalInput * dt * 16,
            2.2,
            34
          );
        }

        if (forwardInput !== 0 || strafeInput !== 0) {
          const forwardX = -Math.sin(nav.yaw);
          const forwardZ = -Math.cos(nav.yaw);
          const rightX = Math.cos(nav.yaw);
          const rightZ = -Math.sin(nav.yaw);

          let vx = forwardX * forwardInput + rightX * strafeInput;
          let vz = forwardZ * forwardInput + rightZ * strafeInput;
          const len = Math.hypot(vx, vz) || 1;
          vx = (vx / len) * maxSpeed;
          vz = (vz / len) * maxSpeed;

          nav.probeVel.x = THREE.MathUtils.lerp(
            nav.probeVel.x,
            vx,
            1 - Math.exp(-dt * 5.2)
          );
          nav.probeVel.z = THREE.MathUtils.lerp(
            nav.probeVel.z,
            vz,
            1 - Math.exp(-dt * 5.2)
          );
        } else if (nav.glideTarget) {
          const dx = nav.glideTarget.x - nav.probePos.x;
          const dz = nav.glideTarget.z - nav.probePos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.6) {
            nav.glideTarget = null;
          } else {
            const glideSpeed = clamp(dist * 1.45, 7, 36);
            nav.probeVel.x = THREE.MathUtils.lerp(
              nav.probeVel.x,
              (dx / dist) * glideSpeed,
              1 - Math.exp(-dt * 4.5)
            );
            nav.probeVel.z = THREE.MathUtils.lerp(
              nav.probeVel.z,
              (dz / dist) * glideSpeed,
              1 - Math.exp(-dt * 4.5)
            );
          }
        } else {
          const drag = Math.exp(-dt * 3.8);
          nav.probeVel.x *= drag;
          nav.probeVel.z *= drag;
        }

        nav.probePos.x = clamp(
          nav.probePos.x + nav.probeVel.x * dt,
          -WORLD_BOUNDS,
          WORLD_BOUNDS
        );
        nav.probePos.z = clamp(
          nav.probePos.z + nav.probeVel.z * dt,
          -WORLD_BOUNDS,
          WORLD_BOUNDS
        );

        const floorY = getTerrainHeight(nav.probePos.x, nav.probePos.z);
        const desiredY = floorY + nav.targetAltitudeOffset;
        nav.probePos.y = THREE.MathUtils.lerp(
          nav.probePos.y,
          desiredY,
          1 - Math.exp(-dt * 5.0)
        );

        const speed = Math.hypot(nav.probeVel.x, nav.probeVel.z);
        if (!reduced) {
          const targetFov = 50 + clamp((speed - 12) / 30, 0, 1) * 9.5;
          if (Math.abs(camera.fov - targetFov) > 0.05) {
            camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, dt * 4.5);
            camera.updateProjectionMatrix();
          }
        }

        const damp = 1 - Math.exp(-dt * 5.8);
        nav.yaw = lerpAngle(nav.yaw, nav.targetYaw, damp);
        nav.pitch = THREE.MathUtils.lerp(nav.pitch, nav.targetPitch, damp);
        nav.distance = THREE.MathUtils.lerp(
          nav.distance,
          nav.targetDistance,
          damp
        );
        nav.customLookOffset.lerp(nav.targetLookOffset, damp);

        const horiz = Math.cos(nav.pitch) * nav.distance;
        const desiredCamX = nav.probePos.x + Math.sin(nav.yaw) * horiz;
        const desiredCamZ = nav.probePos.z + Math.cos(nav.yaw) * horiz;
        const camTerrainFloor = getTerrainHeight(desiredCamX, desiredCamZ) + 2.4;
        const desiredCamY = Math.max(
          camTerrainFloor,
          nav.probePos.y + Math.sin(nav.pitch) * nav.distance
        );

        nav.camPos.lerp(
          tmpVecA.set(desiredCamX, desiredCamY, desiredCamZ),
          1 - Math.exp(-dt * 6.8)
        );
        camera.position.copy(nav.camPos);

        tmpVecB.copy(nav.probePos).add(nav.customLookOffset);
        nav.lookTarget.lerp(tmpVecB, 1 - Math.exp(-dt * 7.8));
        camera.lookAt(nav.lookTarget);

        const distFromOrig = Math.hypot(nav.probePos.x, nav.probePos.z);
        ambientAudio.modulateMotion(
          speed / 28,
          distFromOrig > UNCHARTED_RADIUS
        );

        // Proximity discovery for sanctuaries & hidden memory shards
        let closestLm: LandmarkId | null = null;
        let closestLmDist = Infinity;
        for (const lm of WORLD_LANDMARKS) {
          const d = Math.hypot(
            nav.probePos.x - lm.position[0],
            nav.probePos.z - lm.position[2]
          );
          if (d < 16.5 && d < closestLmDist) {
            closestLm = lm.id;
            closestLmDist = d;
          }
        }
        if (closestLm !== nav.nearbyLandmark) {
          nav.nearbyLandmark = closestLm;
          callbacksRef.current.onApproachLandmark(closestLm);
          if (
            closestLm &&
            !stateRef.current.discoveredLandmarks.has(closestLm)
          ) {
            stateRef.current.discoveredLandmarks.add(closestLm);
            callbacksRef.current.onDiscoverLandmark(closestLm);
          }
        }

        let nearestUndiscoveredShard: number | null = null;
        for (const shard of MEMORY_SHARDS) {
          const d = Math.hypot(
            nav.probePos.x - shard.position[0],
            nav.probePos.z - shard.position[2]
          );
          const alreadyFound = stateRef.current.discoveredShards.has(shard.id);
          if (!alreadyFound) {
            if (
              nearestUndiscoveredShard === null ||
              d < nearestUndiscoveredShard
            ) {
              nearestUndiscoveredShard = d;
            }
            if (d < 9.5) {
              stateRef.current.discoveredShards.add(shard.id);
              callbacksRef.current.onDiscoverShard(shard.id);
              spawnRipple(
                shard.position[0],
                shard.position[2],
                shard.accentHex
              );
            }
          }
        }

        telemetryTimer += dt;
        if (telemetryTimer >= 0.08) {
          telemetryTimer = 0;
          const altitude = Math.max(0, nav.probePos.y - floorY);
          const isUncharted = distFromOrig > UNCHARTED_RADIUS;
          const shardBucket =
            nearestUndiscoveredShard === null
              ? "none"
              : nearestUndiscoveredShard < 28
                ? "near"
                : "far";
          const sig = `${Math.round(nav.probePos.x * 2)}:${Math.round(
            nav.probePos.z * 2
          )}:${Math.round(nav.yaw * 25)}:${Math.round(altitude * 2)}:${
            isUncharted ? 1 : 0
          }:${shardBucket}`;
          if (sig !== lastTelemetrySig) {
            lastTelemetrySig = sig;
            callbacksRef.current.onTelemetry({
              x: nav.probePos.x,
              y: nav.probePos.y,
              z: nav.probePos.z,
              yaw: nav.yaw,
              altitude,
              distanceFromOrigin: distFromOrig,
              isUncharted,
              speed,
              nearestShardDist: nearestUndiscoveredShard,
            });
          }
        }
      }

      skyDome.position.copy(camera.position);

      // Terrain probe denoising halo & Resonance Ping sonar wave
      terrainMat.uniforms.uProbePos.value.copy(nav.probePos);
      if (nav.pingActive) {
        nav.pingAge += dt;
        const pingDuration = 4.2;
        if (nav.pingAge >= pingDuration) {
          nav.pingActive = false;
          terrainMat.uniforms.uPingStrength.value = 0;
        } else {
          const p = nav.pingAge / pingDuration;
          terrainMat.uniforms.uPingOrigin.value.copy(nav.pingOrigin);
          terrainMat.uniforms.uPingRadius.value = p * 235;
          terrainMat.uniforms.uPingStrength.value =
            Math.sin(p * Math.PI) * (1 - p * 0.35);
        }
      }

      // Guiding Silk Thread after Ping ('F')
      if (nav.guideAge < 7.0) {
        nav.guideAge += dt;
        const fadeIn = clamp(nav.guideAge / 0.5, 0, 1);
        const fadeOut = clamp((7.0 - nav.guideAge) / 1.8, 0, 1);
        guideMat.opacity = fadeIn * fadeOut * 0.85;

        const start = nav.probePos;
        const end = nav.guideTarget;
        const mid = tmpVecC.copy(start).lerp(end, 0.5);
        mid.y =
          Math.max(start.y, end.y) +
          Math.min(24, start.distanceTo(end) * 0.22);

        const attr = guideGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i <= guideSegments; i++) {
          const t = i / guideSegments;
          const inv = 1 - t;
          const bx = inv * inv * start.x + 2 * inv * t * mid.x + t * t * end.x;
          const by = inv * inv * start.y + 2 * inv * t * mid.y + t * t * end.y;
          const bz = inv * inv * start.z + 2 * inv * t * mid.z + t * t * end.z;
          const wave = reduced
            ? 0
            : Math.sin(t * 10 - elapsed * 4.0) * 0.55 * Math.sin(t * Math.PI);
          attr.setXYZ(i, bx + wave, by + wave * 0.5, bz);
        }
        attr.needsUpdate = true;
      } else {
        guideMat.opacity = 0;
      }

      // 4. Animate Explorer Vessel + Fixed Banking + 3D Ribbon Wake
      const speed = Math.hypot(nav.probeVel.x, nav.probeVel.z);
      if (speed > 0.6) {
        const desiredHeading = Math.atan2(nav.probeVel.x, nav.probeVel.z);
        const turnDelta = wrapAngleDelta(desiredHeading - nav.probeHeading);
        nav.probeHeading = lerpAngle(nav.probeHeading, desiredHeading, dt * 7);
        nav.probeBank = THREE.MathUtils.lerp(
          nav.probeBank,
          reduced ? 0 : clamp(-turnDelta * 1.4, -0.55, 0.55),
          dt * 6
        );
        nav.probeTilt = THREE.MathUtils.lerp(
          nav.probeTilt,
          reduced ? 0 : clamp(speed * 0.012, 0, 0.34),
          dt * 5
        );
      } else {
        nav.probeBank = THREE.MathUtils.lerp(nav.probeBank, 0, dt * 4);
        nav.probeTilt = THREE.MathUtils.lerp(nav.probeTilt, 0, dt * 4);
      }

      probeGroup.position.set(
        nav.probePos.x,
        nav.probePos.y + (reduced ? 0 : Math.sin(elapsed * 2.2) * 0.2),
        nav.probePos.z
      );
      probeGroup.rotation.y = nav.probeHeading;
      probeGroup.rotation.x = nav.probeTilt;
      probeGroup.rotation.z = nav.probeBank;

      probeCore.rotation.y += dt * (reduced ? 0.2 : 0.85);
      probeRingOuter.rotation.z -= dt * (reduced ? 0.15 : 0.65 + speed * 0.04);
      probeRingInner.rotation.x += dt * (reduced ? 0.2 : 1.1);
      probeRingInner.rotation.y += dt * (reduced ? 0.15 : 0.8);

      for (let i = TRAIL_LEN - 1; i > 0; i--) {
        trailHistory[i].lerp(trailHistory[i - 1], clamp(dt * 28, 0.15, 0.92));
      }
      trailHistory[0].copy(probeGroup.position);

      const tv = trailGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < TRAIL_LEN; i++) {
        const p = trailHistory[i];
        const next = trailHistory[Math.max(0, i - 1)];
        const prev = trailHistory[Math.min(TRAIL_LEN - 1, i + 1)];
        tmpVecA.subVectors(next, prev);
        if (tmpVecA.lengthSq() < 0.0001) {
          tmpVecA.set(0, 0, 1);
        } else {
          tmpVecA.normalize();
        }
        tmpVecC.crossVectors(tmpVecA, upAxis).normalize();
        const taper =
          (1 - i / (TRAIL_LEN - 1)) * (0.28 + clamp(speed / 60, 0, 0.25));
        tv.setXYZ(
          i * 2,
          p.x + tmpVecC.x * taper,
          p.y + tmpVecC.y * taper,
          p.z + tmpVecC.z * taper
        );
        tv.setXYZ(
          i * 2 + 1,
          p.x - tmpVecC.x * taper,
          p.y - tmpVecC.y * taper,
          p.z - tmpVecC.z * taper
        );
      }
      tv.needsUpdate = true;
      trailMat.uniforms.uOpacity.value = clamp(
        0.18 + speed * 0.028,
        0.16,
        0.82
      );

      // 5. Animate Sanctuaries & distance-cull distant point lights
      WORLD_LANDMARKS.forEach((lm, idx) => {
        const d = Math.hypot(
          nav.probePos.x - lm.position[0],
          nav.probePos.z - lm.position[2]
        );
        const prox = clamp(1 - (d - 10) / 36, 0, 1);
        const isActive =
          stateRef.current.activeLandmarkId === lm.id ||
          nav.nearbyLandmark === lm.id ||
          nav.hoveredId === lm.id;
        landmarkAnimators[idx]?.(elapsed, reduced ? dt * 0.25 : dt, isActive, prox);
      });

      for (const entry of sanctuaryLights) {
        entry.light.visible =
          camera.position.distanceTo(entry.basePos) < entry.maxDist;
      }

      // 5b. Animate Chessboard Prologue Pawn progression & promotion crown
      {
        const totalSteps = pawnWaypoints.length - 1;
        const stepDuration = 2.6;
        const cycleDuration = totalSteps * stepDuration + 3.2; // pause on promotion square
        const cyc = reduced ? 0 : elapsed % cycleDuration;
        let px = pawnWaypoints[0][0];
        let pz = pawnWaypoints[0][1];
        let hopY = 0;
        let promotionAmt = 0;
        let nextIdx = 1;

        if (cyc < totalSteps * stepDuration) {
          const seg = Math.min(totalSteps - 1, Math.floor(cyc / stepDuration));
          const local = (cyc - seg * stepDuration) / stepDuration;
          // Rest briefly on the square, then arc cleanly to the next waypoint
          const moveT = local < 0.42 ? 0 : clamp((local - 0.42) / 0.58, 0, 1);
          const eased = moveT * moveT * (3 - 2 * moveT);
          const from = pawnWaypoints[seg];
          const to = pawnWaypoints[seg + 1];
          px = THREE.MathUtils.lerp(from[0], to[0], eased);
          pz = THREE.MathUtils.lerp(from[1], to[1], eased);
          hopY = Math.sin(moveT * Math.PI) * 1.15;
          nextIdx = seg + 1;
          promotionAmt = (seg + eased) / totalSteps;
        } else {
          const holdT = (cyc - totalSteps * stepDuration) / 3.2;
          const last = pawnWaypoints[totalSteps];
          px = last[0];
          pz = last[1];
          hopY = Math.sin(holdT * Math.PI) * 0.95;
          promotionAmt = 1.0;
          nextIdx = 0;
        }

        const growthScale = 1 + promotionAmt * 0.24;
        pawn.position.set(px, 0.05 + hopY, pz);
        pawn.scale.setScalar(growthScale);
        pawnHaloMat.opacity =
          0.26 + promotionAmt * 0.45 + (reduced ? 0 : Math.sin(elapsed * 2.4) * 0.08);
        pawnHalo.scale.setScalar(1 + (reduced ? 0 : Math.sin(elapsed * 1.8) * 0.06));

        const promoGlow = clamp((promotionAmt - 0.72) / 0.28, 0, 1);
        promotionRingMat.opacity = promoGlow * 0.85;
        promotionRing.rotation.x = Math.PI * 0.42 + Math.sin(elapsed * 1.2) * 0.14;
        promotionRing.rotation.y = elapsed * 1.1;
        promotionRing.position.y = 3.25 + (reduced ? 0 : Math.sin(elapsed * 2.2) * 0.12);

        const nextWp = pawnWaypoints[nextIdx];
        nextSquareRing.position.set(nextWp[0], 0.075, nextWp[1]);
        const ringPulse = reduced ? 1 : 0.92 + Math.sin(elapsed * 3.0) * 0.12;
        nextSquareRing.scale.setScalar(ringPulse);
        nextSquareMat.opacity = 0.25 + (1 - promoGlow) * 0.28;

        pawnLight.visible = camera.position.distanceTo(pawn.position) < 75;
        if (pawnLight.visible) {
          pawnLight.intensity = 2.2 + promoGlow * 2.8;
        }
      }

      // 6. Animate Levitating Wilderness Relics
      for (const relic of floatingRelics) {
        relic.mesh.position.y =
          relic.baseY +
          (reduced ? 0 : Math.sin(elapsed * 0.85 + relic.phase) * 0.65);
        relic.mesh.rotation.y += dt * (reduced ? 0.03 : 0.14);
        relic.mesh.rotation.x += dt * (reduced ? 0.01 : 0.06);
      }

      // 7. Animate Autonomous Ribbon Spirits
      const spiritDt = reduced ? dt * 0.25 : dt;
      for (const sp of spirits) {
        const targetAngle = sp.homeAngle + elapsed * (0.045 + (sp.seed % 0.03));
        const wanderR =
          sp.homeRadius + Math.sin(elapsed * 0.22 + sp.seed) * 24;
        const tx = Math.cos(targetAngle) * wanderR;
        const tz = Math.sin(targetAngle) * wanderR;
        const ty =
          getTerrainHeight(sp.pos.x, sp.pos.z) +
          sp.heightOffset +
          Math.sin(elapsed * 0.9 + sp.seed) * 2.4;

        tmpVecA.set(tx - sp.pos.x, ty - sp.pos.y, tz - sp.pos.z);
        if (tmpVecA.lengthSq() > 1) tmpVecA.normalize().multiplyScalar(8.5);
        sp.vel.lerp(tmpVecA, spiritDt * 1.1);

        const distProbe = sp.pos.distanceTo(nav.probePos);
        if (distProbe < 22) {
          tmpVecB
            .subVectors(sp.pos, nav.probePos)
            .cross(upAxis)
            .normalize()
            .multiplyScalar(6.5);
          sp.vel.lerp(tmpVecB, spiritDt * 1.8);
        }

        sp.pos.addScaledVector(sp.vel, spiritDt);
        sp.head.position.copy(sp.pos);
        sp.head.rotation.y += spiritDt * 2.0;

        const arr = sp.trailPositions;
        const spiritTrailLerp = clamp(1 - Math.exp(-spiritDt * 38), 0.08, 0.85);
        for (let k = spiritTrailLength - 1; k > 0; k--) {
          arr[k * 3] = THREE.MathUtils.lerp(
            arr[k * 3],
            arr[(k - 1) * 3],
            spiritTrailLerp
          );
          arr[k * 3 + 1] = THREE.MathUtils.lerp(
            arr[k * 3 + 1],
            arr[(k - 1) * 3 + 1],
            spiritTrailLerp
          );
          arr[k * 3 + 2] = THREE.MathUtils.lerp(
            arr[k * 3 + 2],
            arr[(k - 1) * 3 + 2],
            spiritTrailLerp
          );
        }
        arr[0] = sp.pos.x;
        arr[1] = sp.pos.y;
        arr[2] = sp.pos.z;
        (
          sp.trailLine.geometry.attributes.position as THREE.BufferAttribute
        ).needsUpdate = true;
      }

      // 8. Animate Hidden Memory Shards + distance-cull shard point lights
      shardEntries.forEach((entry, idx) => {
        const found = stateRef.current.discoveredShards.has(entry.id);
        entry.crystal.rotation.y += dt * (found ? 1.6 : 0.85);
        entry.crystal.rotation.x += dt * 0.4;
        entry.halo.rotation.x = elapsed * 0.75 + idx;
        entry.halo.rotation.y = elapsed * 0.52;
        entry.group.position.y =
          entry.baseY +
          (found ? 0.6 : 0) +
          (reduced ? 0 : Math.sin(elapsed * 1.8 + idx) * 0.35);

        const distCam = camera.position.distanceTo(entry.group.position);
        entry.light.visible = distCam < 65;
        if (entry.light.visible) {
          entry.light.intensity = found
            ? 6.4
            : 3.2 + Math.sin(elapsed * 2.5 + idx) * 0.8;
        }
      });

      stars.rotation.y = elapsed * 0.003;

      // 9. Update click-to-glide ripples (shared geometry, only dispose material)
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.age += dt;
        const p = r.age / r.maxAge;
        if (p >= 1) {
          scene.remove(r.mesh);
          r.material.dispose();
          ripples.splice(i, 1);
        } else {
          const s = 1 + p * 9.5;
          r.mesh.scale.set(s, 1, s);
          r.material.opacity = (1 - p) * 0.75;
        }
      }

      // 10. Screen-space projected floating labels (reuses cached shard labelAnchor)
      const canvasW = renderer.domElement.clientWidth;
      const canvasH = renderer.domElement.clientHeight;
      const pingBoost = nav.pingActive ? 110 : 0;

      if (stateRef.current.entered && stateRef.current.showLabels) {
        for (const lm of WORLD_LANDMARKS) {
          const el = labelRefs.current[lm.id];
          if (!el) continue;
          projVec.copy(landmarkWorldAnchors[lm.id]).project(camera);
          const inFront = projVec.z < 1;
          const dist = camera.position.distanceTo(landmarkWorldAnchors[lm.id]);
          const maxVisibleDist = 118 + pingBoost;
          if (inFront && dist < maxVisibleDist) {
            const sx = (projVec.x * 0.5 + 0.5) * canvasW;
            const sy = (-projVec.y * 0.5 + 0.5) * canvasH;
            const fade = clamp(
              1 - (dist - 55) / (maxVisibleDist - 55),
              0.18,
              1
            );
            const interactive = fade > 0.25;
            el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
            el.style.opacity = `${fade}`;
            el.style.pointerEvents = interactive ? "auto" : "none";
            el.tabIndex = interactive ? 0 : -1;
            el.setAttribute("aria-hidden", interactive ? "false" : "true");
          } else {
            el.style.opacity = "0";
            el.style.pointerEvents = "none";
            el.tabIndex = -1;
            el.setAttribute("aria-hidden", "true");
          }
        }

        for (const entry of shardEntries) {
          const el = shardLabelRefs.current[entry.id];
          if (!el) continue;
          const distFromProbe = Math.hypot(
            nav.probePos.x - entry.labelAnchor.x,
            nav.probePos.z - entry.labelAnchor.z
          );
          const isDiscovered = stateRef.current.discoveredShards.has(entry.id);
          projVec.copy(entry.labelAnchor).project(camera);
          const revealDist = isDiscovered ? 95 : 28 + pingBoost * 0.45;
          if (projVec.z < 1 && distFromProbe < revealDist) {
            const sx = (projVec.x * 0.5 + 0.5) * canvasW;
            const sy = (-projVec.y * 0.5 + 0.5) * canvasH;
            const alpha = isDiscovered
              ? 0.92
              : clamp(1 - (distFromProbe - 8) / (revealDist - 8), 0, 0.9);
            const interactive = alpha > 0.22;
            el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
            el.style.opacity = `${alpha}`;
            el.style.pointerEvents = interactive ? "auto" : "none";
            el.tabIndex = interactive ? 0 : -1;
            el.setAttribute("aria-hidden", interactive ? "false" : "true");
          } else {
            el.style.opacity = "0";
            el.style.pointerEvents = "none";
            el.tabIndex = -1;
            el.setAttribute("aria-hidden", "true");
          }
        }
      } else {
        for (const lm of WORLD_LANDMARKS) {
          const el = labelRefs.current[lm.id];
          if (el) {
            el.style.opacity = "0";
            el.style.pointerEvents = "none";
            el.tabIndex = -1;
            el.setAttribute("aria-hidden", "true");
          }
        }
        for (const shard of MEMORY_SHARDS) {
          const el = shardLabelRefs.current[shard.id];
          if (el) {
            el.style.opacity = "0";
            el.style.pointerEvents = "none";
            el.tabIndex = -1;
            el.setAttribute("aria-hidden", "true");
          }
        }
      }

      composer.render();
    };

    const resumeLoop = () => {
      if (isDisposed || stateRef.current.paused || document.hidden) return;
      onResize();
      if (!isLoopRunning) {
        clock.getDelta();
        animate();
      }
    };
    resumeLoopRef.current = resumeLoop;

    const onVisibilityChange = () => {
      if (document.hidden) {
        clearInputs();
      } else {
        resumeLoop();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    if (!stateRef.current.paused) {
      animate();
    }

    return () => {
      isDisposed = true;
      resumeLoopRef.current = null;
      window.cancelAnimationFrame(animId);

      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      renderer.domElement.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearInputs);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);

      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if (
          obj instanceof THREE.Mesh ||
          obj instanceof THREE.Line ||
          obj instanceof THREE.Points
        ) {
          if (obj.geometry && !disposedGeos.has(obj.geometry)) {
            disposedGeos.add(obj.geometry);
            obj.geometry.dispose();
          }
          const mat = obj.material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => {
              if (m && !disposedMats.has(m)) {
                disposedMats.add(m);
                m.dispose();
              }
            });
          } else if (mat && !disposedMats.has(mat)) {
            disposedMats.add(mat);
            mat.dispose();
          }
        }
      });
      if (!disposedGeos.has(sharedRippleGeo)) {
        sharedRippleGeo.dispose();
      }

      bloomPass.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const isLight = WORLD_PALETTES[paletteId].uiTheme === "light";

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      <div
        ref={containerRef}
        className="h-full w-full touch-none cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D latent portfolio world"
      />

      {/* Editorial screen-space monument plaques */}
      {entered && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {WORLD_LANDMARKS.map((lm) => {
            const isVisited = discoveredLandmarks.includes(lm.id);
            const isActive = activeLandmarkId === lm.id;
            return (
              <button
                key={lm.id}
                ref={(el) => {
                  labelRefs.current[lm.id] = el;
                }}
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                onClick={() => {
                  flyToLandmarkInternal(lm.id);
                  onDiscoverLandmark(lm.id);
                  onSelectLandmark(lm.id);
                }}
                style={{ opacity: 0 }}
                className={`group absolute left-0 top-0 rounded-xl border px-3 py-1.5 text-left backdrop-blur-md transition-colors duration-200 ${
                  isLight
                    ? isActive
                      ? "border-[#2048d5]/60 bg-[#f7f2ea]/92 text-[#161314] shadow-lg"
                      : "border-[#161314]/15 bg-[#f7f2ea]/78 text-[#161314] hover:border-[#2048d5]/50"
                    : isActive
                      ? "border-[#e4b269]/75 bg-[#161013]/92 text-[#f4ede2] shadow-[0_0_24px_rgba(232,90,60,0.28)]"
                      : "border-[#f4ede2]/15 bg-[#140e11]/72 text-[#f4ede2] hover:border-[#e4b269]/55 hover:bg-[#1a1216]/90"
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 font-mono text-[9px] tracking-[0.16em] ${
                    isLight ? "text-[#5a5047]" : "text-[#b6a698]"
                  }`}
                >
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: lm.color }}
                  />
                  <span>{lm.chapter}</span>
                  {isVisited && <span style={{ color: lm.color }}>✦</span>}
                </div>
                <div className="font-editorial mt-0.5 whitespace-nowrap text-base font-medium tracking-wide">
                  {lm.title}
                </div>
              </button>
            );
          })}

          {MEMORY_SHARDS.map((shard) => {
            const found = discoveredShards.includes(shard.id);
            return (
              <button
                key={shard.id}
                ref={(el) => {
                  shardLabelRefs.current[shard.id] = el;
                }}
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                onClick={() => {
                  flyToShardInternal(shard.id);
                  onDiscoverShard(shard.id);
                  onSelectShard(shard.id);
                }}
                style={{ opacity: 0 }}
                className={`absolute left-0 top-0 rounded-full border px-3 py-1 font-mono text-[10px] backdrop-blur-md transition-colors ${
                  isLight
                    ? "border-[#161314]/20 bg-[#f7f2ea]/88 text-[#161314] hover:border-[#2048d5]"
                    : "border-[#f4ede2]/25 bg-[#150f12]/85 text-[#f4ede2] hover:border-[#e4b269]"
                }`}
              >
                <span
                  className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: shard.color }}
                />
                {found ? shard.title : "Uncharted Echo"}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
