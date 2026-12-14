"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { portfolioData } from "@/data/portfolio";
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
  createAuroraCurtainMaterial,
  createDiffusionPortalMaterial,
  createLatentMorphMaterial,
  createSkyDomeMaterial,
  createStrataMonolithMaterial,
  createTerrainShaderMaterial,
} from "./worldShaders";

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

interface ClusterCanvasProps {
  entered: boolean;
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
}

interface ClickableMeta {
  kind: "landmark" | "project" | "shard";
  id: string;
  landmarkId?: LandmarkId;
  projectId?: string;
}

interface RippleEffect {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
}

interface WanderingSpirit {
  head: THREE.Mesh;
  trailLine: THREE.Line;
  trailPositions: Float32Array;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  homeAngle: number;
  homeRadius: number;
  heightOffset: number;
  seed: number;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function lerpAngle(a: number, b: number, t: number) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export const ClusterCanvas = forwardRef<ClusterWorldHandle, ClusterCanvasProps>(
  function ClusterCanvas(
    {
      entered,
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
    },
    ref
  ) {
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
      };
    }, [
      onSelectLandmark,
      onDiscoverLandmark,
      onApproachLandmark,
      onDiscoverShard,
      onSelectShard,
      onTelemetry,
      onUserSteer,
    ]);

    const stateRef = useRef({
      entered,
      paletteId,
      activeLandmarkId,
      showLabels,
      discoveredLandmarks: new Set<LandmarkId>(discoveredLandmarks),
      discoveredShards: new Set<string>(discoveredShards),
    });

    useEffect(() => {
      stateRef.current.entered = entered;
      stateRef.current.paletteId = paletteId;
      stateRef.current.activeLandmarkId = activeLandmarkId;
      stateRef.current.showLabels = showLabels;
      stateRef.current.discoveredLandmarks = new Set(discoveredLandmarks);
      stateRef.current.discoveredShards = new Set(discoveredShards);
    }, [
      entered,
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

      // Pick poetic guiding silk thread destination:
      // If far out in uncharted space, guide gently back toward Origin or nearest sanctuary
      const distOrigin = Math.hypot(nav.probePos.x, nav.probePos.z);
      const chosen = new THREE.Vector3(0, getTerrainHeight(0, 0) + 5.0, 0);

      if (distOrigin < UNCHARTED_RADIUS + 20) {
        // Prefer nearest undiscovered sanctuary, otherwise nearest sanctuary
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
      // Pick a scenic distant uncharted frontier coordinate so the user truly gets lost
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

    useImperativeHandle(ref, () => ({
      flyToLandmark: flyToLandmarkInternal,
      flyToShard: flyToShardInternal,
      flyToPoint: flyToPointInternal,
      resetOverview: resetOverviewInternal,
      triggerPing: triggerPingInternal,
      driftIntoUnknown: driftIntoUnknownInternal,
    }));

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const initialPal = WORLD_PALETTES[stateRef.current.paletteId];

      // ---------- SCENE, CAMERA, RENDERER & BLOOM COMPOSER ----------
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(initialPal.bgColor);
      scene.fog = new THREE.FogExp2(initialPal.fogColor, initialPal.fogDensity);

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const camera = new THREE.PerspectiveCamera(50, width / height, 0.2, 480);
      camera.position.set(0, 18, 62);

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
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
      const skyDome = new THREE.Mesh(
        new THREE.SphereGeometry(410, 48, 32),
        skyMat
      );
      skyDome.frustumCulled = false;
      scene.add(skyDome);

      // ---------- HIGH-ALTITUDE CELESTIAL STARFIELD & DRIFTING LATENT SPORES ----------
      const starCount = 1600;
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
        opacity: 0.65,
        sizeAttenuation: true,
        depthWrite: false,
      });
      const stars = new THREE.Points(starGeo, starMat);
      scene.add(stars);

      // Drifting ambient latent dust / spores spanning the vast wilderness
      const moteCount = 900;
      const motePositions = new Float32Array(moteCount * 3);
      const motePhases = new Float32Array(moteCount);
      for (let i = 0; i < moteCount; i++) {
        const mx = (Math.random() - 0.5) * 340;
        const mz = (Math.random() - 0.5) * 340;
        motePositions[i * 3] = mx;
        motePositions[i * 3 + 1] =
          getTerrainHeight(mx, mz) + 1.5 + Math.random() * 24;
        motePositions[i * 3 + 2] = mz;
        motePhases[i] = Math.random() * Math.PI * 2;
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute(
        "position",
        new THREE.BufferAttribute(motePositions, 3)
      );
      const moteMat = new THREE.PointsMaterial({
        color: initialPal.moteTint,
        size: 0.36,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const moteField = new THREE.Points(moteGeo, moteMat);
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
      const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
      scene.add(terrainMesh);

      // Track all custom shader materials that need uTime updated
      const timeShaderMaterials: THREE.ShaderMaterial[] = [skyMat, terrainMat];

      // ---------- HIGH-ALTITUDE SKY ATTENTION RIBBONS (CONNECTING SANCTUARIES) ----------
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

        // Subtle sculptural lateral swoop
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

      // ---------- GUIDING SILK FILAMENT (SPAWNED BY RESONANCE PING 'F') ----------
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
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const guideLine = new THREE.Line(guideGeo, guideMat);
      guideLine.frustumCulled = false;
      scene.add(guideLine);

      // ---------- ARTISANAL EXPLORER VESSEL + SILKY 3D RIBBON WAKE ----------
      const probeGroup = new THREE.Group();
      probeGroup.position.copy(navRef.current.probePos);

      // Inner luminous porcelain-vermilion diffusion seed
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

      // Sleek sculptural brass astrolabe wing-rings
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

      // Dynamic 48-segment tapered ribbon wake flowing behind the vessel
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
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColorHead: { value: new THREE.Color(0xf6c98e) },
          uColorTail: { value: new THREE.Color(0xe85a3c) },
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

      // ---------- MONUMENTAL ARCHITECTURAL SANCTUARIES ----------
      const clickableObjects: THREE.Object3D[] = [];
      const landmarkAnimators: ((
        t: number,
        dt: number,
        active: boolean,
        proximity: number
      ) => void)[] = [];

      const landmarkWorldAnchors: Record<LandmarkId, THREE.Vector3> = {
        core: new THREE.Vector3(),
        forge: new THREE.Vector3(),
        constellation: new THREE.Vector3(),
        chronicle: new THREE.Vector3(),
        obelisk: new THREE.Vector3(),
        beacon: new THREE.Vector3(),
      };

      const tagClickable = (obj: THREE.Object3D, meta: ClickableMeta) => {
        obj.userData.clickable = meta;
        clickableObjects.push(obj);
      };

      const stoneMaterialDark = new THREE.MeshStandardMaterial({
        color: 0x1b1619,
        roughness: 0.72,
        metalness: 0.28,
      });

      const brassMaterial = new THREE.MeshStandardMaterial({
        color: 0xe6c387,
        emissive: 0x8a5b28,
        emissiveIntensity: 0.35,
        roughness: 0.28,
        metalness: 0.85,
      });

      const createArchitecturalDais = (accentHex: number, radius = 5.4) => {
        const g = new THREE.Group();
        const step1 = new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 0.94, radius, 0.45, 48),
          stoneMaterialDark
        );
        step1.position.y = 0.22;
        g.add(step1);

        const step2 = new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 0.74, radius * 0.8, 0.36, 48),
          stoneMaterialDark
        );
        step2.position.y = 0.62;
        g.add(step2);

        const inlayRing = new THREE.Mesh(
          new THREE.TorusGeometry(radius * 0.86, 0.045, 10, 64).rotateX(
            Math.PI / 2
          ),
          new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.78,
          })
        );
        inlayRing.position.y = 0.46;
        g.add(inlayRing);

        const outerHalo = new THREE.Mesh(
          new THREE.RingGeometry(radius * 1.18, radius * 1.24, 64).rotateX(
            -Math.PI / 2
          ),
          new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.28,
            side: THREE.DoubleSide,
          })
        );
        outerHalo.position.y = 0.08;
        g.add(outerHalo);

        return g;
      };

      // 1. THE LATENT CORE (Chapter I — Living Curl-Noise Diffusion Sculpture + Denoising Swarm)
      {
        const lm = WORLD_LANDMARKS.find((l) => l.id === "core")!;
        const gy = getTerrainHeight(lm.position[0], lm.position[2]);
        const group = new THREE.Group();
        group.position.set(lm.position[0], gy, lm.position[2]);
        group.add(createArchitecturalDais(lm.accentHex, 6.2));

        const morphMat = createLatentMorphMaterial(
          lm.accentHex,
          lm.secondaryHex,
          0x1b1218
        );
        morphMat.uniforms.uDisplacement.value = 0.42;
        timeShaderMaterials.push(morphMat);

        const fluidCore = new THREE.Mesh(
          new THREE.IcosahedronGeometry(2.25, 5),
          morphMat
        );
        fluidCore.position.y = 4.6;
        group.add(fluidCore);

        // Counter-precessing sculptural astrolabe rings
        const ringA = new THREE.Mesh(
          new THREE.TorusGeometry(3.85, 0.055, 14, 96),
          brassMaterial
        );
        ringA.position.y = 4.6;
        group.add(ringA);

        const ringB = new THREE.Mesh(
          new THREE.TorusGeometry(4.65, 0.036, 12, 96),
          new THREE.MeshBasicMaterial({
            color: lm.accentHex,
            transparent: true,
            opacity: 0.65,
          })
        );
        ringB.position.y = 4.6;
        group.add(ringB);

        const ringC = new THREE.Mesh(
          new THREE.TorusGeometry(5.35, 0.024, 10, 96),
          new THREE.MeshBasicMaterial({
            color: 0xf4ede2,
            transparent: true,
            opacity: 0.35,
          })
        );
        ringC.position.y = 4.6;
        group.add(ringC);

        // 260-particle Denoising Swarm: breathes between Gaussian cloud & crystalline torus!
        const swarmCount = 260;
        const swarmBase = new Float32Array(swarmCount * 3);
        const swarmNoise = new Float32Array(swarmCount * 3);
        const swarmCurrent = new Float32Array(swarmCount * 3);
        for (let i = 0; i < swarmCount; i++) {
          const u = (i / swarmCount) * Math.PI * 2;
          const v = ((i * 7.3) % 1) * Math.PI * 2;
          const R = 3.9;
          const r = 0.65;
          swarmBase[i * 3] = (R + r * Math.cos(v)) * Math.cos(u);
          swarmBase[i * 3 + 1] = r * Math.sin(v);
          swarmBase[i * 3 + 2] = (R + r * Math.cos(v)) * Math.sin(u);

          swarmNoise[i * 3] = (Math.random() - 0.5) * 11;
          swarmNoise[i * 3 + 1] = (Math.random() - 0.5) * 7.5;
          swarmNoise[i * 3 + 2] = (Math.random() - 0.5) * 11;
        }
        const swarmGeo = new THREE.BufferGeometry();
        swarmGeo.setAttribute(
          "position",
          new THREE.BufferAttribute(swarmCurrent, 3)
        );
        const swarmPoints = new THREE.Points(
          swarmGeo,
          new THREE.PointsMaterial({
            color: 0xf6c98e,
            size: 0.16,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        swarmPoints.position.y = 4.6;
        group.add(swarmPoints);

        const coreLight = new THREE.PointLight(lm.accentHex, 9.0, 38, 1.4);
        coreLight.position.set(0, 5.2, 0);
        group.add(coreLight);

        const hitbox = new THREE.Mesh(
          new THREE.SphereGeometry(5.5, 12, 12),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitbox.position.y = 4.6;
        tagClickable(hitbox, {
          kind: "landmark",
          id: "core",
          landmarkId: "core",
        });
        group.add(hitbox);

        scene.add(group);
        landmarkWorldAnchors.core.set(lm.position[0], gy + 10.6, lm.position[2]);

        landmarkAnimators.push((t, dt, active, prox) => {
          const boost = active ? 1.0 : prox;
          morphMat.uniforms.uActivity.value = THREE.MathUtils.lerp(
            morphMat.uniforms.uActivity.value,
            0.25 + boost * 0.9,
            dt * 3
          );
          fluidCore.rotation.y += dt * (0.28 + boost * 0.35);
          fluidCore.position.y = 4.6 + Math.sin(t * 1.1) * 0.32;

          ringA.rotation.x = t * 0.24 + 0.5;
          ringA.rotation.y = t * 0.18;
          ringB.rotation.y = -t * 0.32;
          ringB.rotation.z = t * 0.22 + 0.9;
          ringC.rotation.x = -t * 0.16 + 1.1;
          ringC.rotation.z = -t * 0.14;

          // Denoising convergence: closer probe = sharper structure, farther = dreamy Gaussian cloud
          const denoise = clamp(
            0.35 + Math.sin(t * 0.45) * 0.3 + boost * 0.55,
            0.05,
            0.98
          );
          const attr = swarmGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < swarmCount; i++) {
            const ix = i * 3;
            attr.array[ix] = THREE.MathUtils.lerp(
              swarmNoise[ix],
              swarmBase[ix],
              denoise
            );
            attr.array[ix + 1] = THREE.MathUtils.lerp(
              swarmNoise[ix + 1],
              swarmBase[ix + 1],
              denoise
            );
            attr.array[ix + 2] = THREE.MathUtils.lerp(
              swarmNoise[ix + 2],
              swarmBase[ix + 2],
              denoise
            );
          }
          attr.needsUpdate = true;
          swarmPoints.rotation.y = t * 0.25;
          swarmPoints.rotation.z = Math.sin(t * 0.3) * 0.22;

          coreLight.intensity = 7.5 + boost * 4.5 + Math.sin(t * 1.8) * 0.9;
        });
      }

      // 2. THE ATTENTION CATHEDRAL (Chapter II — 4 Bespoke Kinetic Systems Sculptures + Attention Arches)
      {
        const lm = WORLD_LANDMARKS.find((l) => l.id === "forge")!;
        const gy = getTerrainHeight(lm.position[0], lm.position[2]);
        const group = new THREE.Group();
        group.position.set(lm.position[0], gy, lm.position[2]);
        group.add(createArchitecturalDais(lm.accentHex, 7.6));

        // 6 towering architectural cathedral ribs of flowing Attention
        for (let r = 0; r < 6; r++) {
          const angle = (r / 6) * Math.PI * 2;
          const p0 = new THREE.Vector3(
            Math.cos(angle) * 7.2,
            0.5,
            Math.sin(angle) * 7.2
          );
          const p1 = new THREE.Vector3(
            Math.cos(angle + 0.25) * 6.0,
            7.8,
            Math.sin(angle + 0.25) * 6.0
          );
          const p2 = new THREE.Vector3(
            Math.cos(angle + 0.7) * 1.6,
            12.2,
            Math.sin(angle + 0.7) * 1.6
          );
          const p3 = new THREE.Vector3(
            Math.cos(angle + Math.PI) * 7.2,
            0.5,
            Math.sin(angle + Math.PI) * 7.2
          );
          const archCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
          const archMat = createAttentionRibbonMaterial(
            lm.accentHex,
            lm.secondaryHex,
            0.22 + r * 0.03,
            r * 0.2
          );
          timeShaderMaterials.push(archMat);
          group.add(
            new THREE.Mesh(
              new THREE.TubeGeometry(archCurve, 48, 0.075, 6, false),
              archMat
            )
          );
        }

        // Central floating morphing crucible
        const crucibleMat = createLatentMorphMaterial(
          0xe4b269,
          0xe85a3c,
          0x1f1416
        );
        crucibleMat.uniforms.uDisplacement.value = 0.28;
        timeShaderMaterials.push(crucibleMat);
        const crucible = new THREE.Mesh(
          new THREE.IcosahedronGeometry(1.45, 4),
          crucibleMat
        );
        crucible.position.y = 4.2;
        group.add(crucible);

        const projectSpecs = [
          {
            id: portfolioData.projects[0]?.id ?? "cortexmesh",
            color: 0xe85a3c,
            angle: 0.3,
          },
          {
            id: portfolioData.projects[1]?.id ?? "pulsequeue",
            color: 0x4b7cf5,
            angle: 0.3 + Math.PI * 0.5,
          },
          {
            id: portfolioData.projects[2]?.id ?? "syntheval",
            color: 0xe4b269,
            angle: 0.3 + Math.PI,
          },
          {
            id: portfolioData.projects[3]?.id ?? "vaultedge",
            color: 0x67b7a4,
            angle: 0.3 + Math.PI * 1.5,
          },
        ];

        const constructGroups: THREE.Group[] = [];
        projectSpecs.forEach((spec, idx) => {
          const rad = 5.1;
          const x = Math.cos(spec.angle) * rad;
          const z = Math.sin(spec.angle) * rad;
          const sub = new THREE.Group();
          sub.position.set(x, 3.8 + (idx % 2) * 0.7, z);

          let mainMesh: THREE.Mesh;
          if (idx === 0) {
            const m = createLatentMorphMaterial(spec.color, 0xf6c98e, 0x1a1114);
            m.uniforms.uDisplacement.value = 0.22;
            timeShaderMaterials.push(m);
            mainMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 4), m);
          } else if (idx === 1) {
            mainMesh = new THREE.Mesh(
              new THREE.TorusKnotGeometry(0.72, 0.17, 64, 10),
              new THREE.MeshStandardMaterial({
                color: 0x161b2a,
                emissive: spec.color,
                emissiveIntensity: 0.95,
                roughness: 0.2,
                metalness: 0.8,
              })
            );
          } else if (idx === 2) {
            mainMesh = new THREE.Mesh(
              new THREE.OctahedronGeometry(1.0, 0),
              new THREE.MeshStandardMaterial({
                color: 0x201812,
                emissive: spec.color,
                emissiveIntensity: 0.85,
                roughness: 0.18,
                metalness: 0.85,
              })
            );
            const outerPrism = new THREE.Mesh(
              new THREE.OctahedronGeometry(1.32, 0),
              new THREE.MeshBasicMaterial({
                color: spec.color,
                wireframe: true,
                transparent: true,
                opacity: 0.55,
              })
            );
            sub.add(outerPrism);
          } else {
            mainMesh = new THREE.Mesh(
              new THREE.CylinderGeometry(0.78, 0.78, 1.55, 6),
              new THREE.MeshStandardMaterial({
                color: 0x121c1a,
                emissive: spec.color,
                emissiveIntensity: 0.85,
                roughness: 0.24,
                metalness: 0.82,
              })
            );
          }

          tagClickable(mainMesh, {
            kind: "project",
            id: `project-${spec.id}`,
            landmarkId: "forge",
            projectId: spec.id,
          });
          sub.add(mainMesh);

          const halo = new THREE.Mesh(
            new THREE.TorusGeometry(1.38, 0.025, 10, 48).rotateX(Math.PI / 2),
            new THREE.MeshBasicMaterial({
              color: spec.color,
              transparent: true,
              opacity: 0.65,
            })
          );
          sub.add(halo);

          group.add(sub);
          constructGroups.push(sub);

          // Attention filament linking construct to central crucible
          const linkCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 4.2, 0),
            new THREE.Vector3(x * 0.5, 5.8, z * 0.5),
            sub.position.clone(),
          ]);
          const linkMat = createAttentionRibbonMaterial(
            spec.color,
            0xf4ede2,
            0.38,
            idx * 0.25
          );
          timeShaderMaterials.push(linkMat);
          group.add(
            new THREE.Mesh(
              new THREE.TubeGeometry(linkCurve, 24, 0.04, 6, false),
              linkMat
            )
          );
        });

        const forgeLight = new THREE.PointLight(lm.accentHex, 8.5, 42, 1.4);
        forgeLight.position.set(0, 6.2, 0);
        group.add(forgeLight);

        const forgeHitbox = new THREE.Mesh(
          new THREE.CylinderGeometry(3.4, 3.4, 7.5, 10),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        forgeHitbox.position.y = 4.2;
        tagClickable(forgeHitbox, {
          kind: "landmark",
          id: "forge",
          landmarkId: "forge",
        });
        group.add(forgeHitbox);

        scene.add(group);
        landmarkWorldAnchors.forge.set(
          lm.position[0],
          gy + 13.4,
          lm.position[2]
        );

        landmarkAnimators.push((t, dt, active, prox) => {
          const mult = 1 + (active ? 0.9 : prox * 0.55);
          crucible.rotation.y += dt * 0.45 * mult;
          crucible.position.y = 4.2 + Math.sin(t * 1.3) * 0.25;
          constructGroups.forEach((sub, idx) => {
            sub.rotation.y += dt * (0.48 + idx * 0.1) * mult;
            sub.position.y =
              3.8 + (idx % 2) * 0.7 + Math.sin(t * 1.45 + idx * 1.3) * 0.34;
          });
          forgeLight.intensity = 7.5 + (active ? 4.5 : prox * 2.5);
        });
      }

      // 3. THE EMBEDDING ARCHIPELAGO (Chapter III — Kinetic Vector Astrolabe)
      {
        const lm = WORLD_LANDMARKS.find((l) => l.id === "constellation")!;
        const gy = getTerrainHeight(lm.position[0], lm.position[2]);
        const group = new THREE.Group();
        group.position.set(lm.position[0], gy, lm.position[2]);
        group.add(createArchitecturalDais(lm.accentHex, 6.4));

        const tiers: THREE.Group[] = [];
        const tierColors = [0x4b7cf5, 0x67b7a4, 0xe4b269, 0xe85a3c, 0xf4ede2];
        const tierRadii = [5.1, 4.25, 3.4, 2.55, 1.7];

        tierRadii.forEach((r, idx) => {
          const tier = new THREE.Group();
          tier.position.y = 2.4 + idx * 1.45;
          tier.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.18;

          const orbitRing = new THREE.Mesh(
            new THREE.TorusGeometry(r, 0.04, 12, 72).rotateX(Math.PI / 2),
            new THREE.MeshBasicMaterial({
              color: tierColors[idx],
              transparent: true,
              opacity: 0.72,
            })
          );
          tier.add(orbitRing);

          const nodeCount = 5 + idx;
          for (let n = 0; n < nodeCount; n++) {
            const a = (n / nodeCount) * Math.PI * 2;
            const node = new THREE.Mesh(
              new THREE.OctahedronGeometry(0.26, 0),
              new THREE.MeshStandardMaterial({
                color: 0xf4ede2,
                emissive: tierColors[idx],
                emissiveIntensity: 1.2,
                roughness: 0.2,
                metalness: 0.7,
              })
            );
            node.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
            tier.add(node);
          }

          group.add(tier);
          tiers.push(tier);
        });

        // Vertical sculptural spire axis
        const spire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.16, 10.2, 12),
          brassMaterial
        );
        spire.position.y = 5.4;
        group.add(spire);

        const light = new THREE.PointLight(lm.accentHex, 8.2, 38, 1.4);
        light.position.set(0, 6.0, 0);
        group.add(light);

        const hitbox = new THREE.Mesh(
          new THREE.CylinderGeometry(5.0, 5.0, 10.5, 10),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitbox.position.y = 5.4;
        tagClickable(hitbox, {
          kind: "landmark",
          id: "constellation",
          landmarkId: "constellation",
        });
        group.add(hitbox);

        scene.add(group);
        landmarkWorldAnchors.constellation.set(
          lm.position[0],
          gy + 11.8,
          lm.position[2]
        );

        landmarkAnimators.push((t, dt, active, prox) => {
          const mult = 1 + (active ? 1.1 : prox * 0.6);
          tiers.forEach((tier, idx) => {
            tier.rotation.y +=
              dt * (0.24 + idx * 0.09) * (idx % 2 === 0 ? 1 : -1) * mult;
            tier.rotation.x = Math.sin(t * 0.4 + idx) * 0.12;
          });
          light.intensity = 7.2 + (active ? 4.2 : prox * 2.4);
        });
      }

      // 4. THE LATENT STRATA (Chapter IV — Brutalist Shader-Etched Monoliths)
      {
        const lm = WORLD_LANDMARKS.find((l) => l.id === "chronicle")!;
        const gy = getTerrainHeight(lm.position[0], lm.position[2]);
        const group = new THREE.Group();
        group.position.set(lm.position[0], gy, lm.position[2]);
        group.add(createArchitecturalDais(lm.accentHex, 6.4));

        const strataMat = createStrataMonolithMaterial(0x211b1e, lm.accentHex);
        timeShaderMaterials.push(strataMat);

        const pillars = [
          { x: -2.8, z: 1.8, w: 1.5, h: 4.8, d: 1.3, rot: 0.2 },
          { x: -1.1, z: -2.1, w: 1.7, h: 7.4, d: 1.4, rot: -0.15 },
          { x: 1.5, z: -0.6, w: 1.9, h: 10.4, d: 1.6, rot: 0.1 },
          { x: 3.1, z: 2.2, w: 1.3, h: 5.8, d: 1.2, rot: -0.28 },
          { x: -0.2, z: 2.7, w: 1.2, h: 3.6, d: 1.1, rot: 0.35 },
        ];

        const crowns: THREE.Mesh[] = [];
        pillars.forEach((cfg) => {
          const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d),
            strataMat
          );
          mesh.position.set(cfg.x, cfg.h / 2 + 0.45, cfg.z);
          mesh.rotation.y = cfg.rot;
          group.add(mesh);

          const crown = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.4, 0),
            new THREE.MeshStandardMaterial({
              color: 0xf4ede2,
              emissive: lm.accentHex,
              emissiveIntensity: 1.35,
            })
          );
          crown.position.set(cfg.x, cfg.h + 1.45, cfg.z);
          group.add(crown);
          crowns.push(crown);
        });

        const light = new THREE.PointLight(lm.accentHex, 7.8, 36, 1.4);
        light.position.set(0, 6.8, 0);
        group.add(light);

        const hitbox = new THREE.Mesh(
          new THREE.CylinderGeometry(5.2, 5.2, 11.5, 10),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitbox.position.y = 5.6;
        tagClickable(hitbox, {
          kind: "landmark",
          id: "chronicle",
          landmarkId: "chronicle",
        });
        group.add(hitbox);

        scene.add(group);
        landmarkWorldAnchors.chronicle.set(
          lm.position[0],
          gy + 12.6,
          lm.position[2]
        );

        landmarkAnimators.push((t, dt, active, prox) => {
          const boost = active ? 1.0 : prox;
          strataMat.uniforms.uActivity.value = THREE.MathUtils.lerp(
            strataMat.uniforms.uActivity.value,
            0.2 + boost * 0.9,
            dt * 3
          );
          crowns.forEach((c, idx) => {
            c.rotation.y += dt * (0.65 + boost * 0.8);
            c.position.y =
              pillars[idx].h + 1.45 + Math.sin(t * 1.7 + idx * 1.2) * 0.24;
          });
          light.intensity = 7.0 + boost * 4.0;
        });
      }

      // 5. THE PROMPT APERTURE (Chapter V — Split Monolith + Living GLSL Diffusion Portal)
      {
        const lm = WORLD_LANDMARKS.find((l) => l.id === "obelisk")!;
        const gy = getTerrainHeight(lm.position[0], lm.position[2]);
        const group = new THREE.Group();
        group.position.set(lm.position[0], gy, lm.position[2]);
        group.add(createArchitecturalDais(lm.accentHex, 5.8));

        const portalHolder = new THREE.Group();
        portalHolder.rotation.y = -0.58;

        // Split architectural monolith pillars
        const leftPillar = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 8.6, 1.15),
          stoneMaterialDark
        );
        leftPillar.position.set(-2.35, 4.7, 0);
        portalHolder.add(leftPillar);

        const rightPillar = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 8.6, 1.15),
          stoneMaterialDark
        );
        rightPillar.position.set(2.35, 4.7, 0);
        portalHolder.add(rightPillar);

        const lintel = new THREE.Mesh(
          new THREE.BoxGeometry(6.0, 0.85, 1.3),
          stoneMaterialDark
        );
        lintel.position.set(0, 9.2, 0);
        portalHolder.add(lintel);

        // Living GLSL Diffusion Latent Tensor Portal inside the split arch
        const portalMat = createDiffusionPortalMaterial(
          lm.accentHex,
          lm.secondaryHex
        );
        timeShaderMaterials.push(portalMat);
        const portalPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(3.7, 7.6, 1, 1),
          portalMat
        );
        portalPlane.position.set(0, 4.85, 0);
        portalHolder.add(portalPlane);

        const frameHalo = new THREE.Mesh(
          new THREE.TorusGeometry(4.4, 0.035, 10, 64),
          new THREE.MeshBasicMaterial({
            color: lm.accentHex,
            transparent: true,
            opacity: 0.55,
          })
        );
        frameHalo.position.set(0, 4.9, 0);
        portalHolder.add(frameHalo);

        group.add(portalHolder);

        const light = new THREE.PointLight(lm.accentHex, 7.8, 36, 1.4);
        light.position.set(0, 5.0, 0);
        group.add(light);

        const hitbox = new THREE.Mesh(
          new THREE.BoxGeometry(6.2, 9.6, 3.0),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitbox.position.y = 4.9;
        hitbox.rotation.y = portalHolder.rotation.y;
        tagClickable(hitbox, {
          kind: "landmark",
          id: "obelisk",
          landmarkId: "obelisk",
        });
        group.add(hitbox);

        scene.add(group);
        landmarkWorldAnchors.obelisk.set(
          lm.position[0],
          gy + 11.4,
          lm.position[2]
        );

        landmarkAnimators.push((t, dt, active, prox) => {
          const boost = active ? 1.0 : prox;
          portalMat.uniforms.uFocus.value = THREE.MathUtils.lerp(
            portalMat.uniforms.uFocus.value,
            0.2 + boost * 0.85,
            dt * 3
          );
          frameHalo.rotation.z += dt * (0.25 + boost * 0.45);
          light.intensity = 6.8 + boost * 4.2 + Math.sin(t * 2.0) * 0.6;
        });
      }

      // 6. THE ECLIPSE GATE (Chapter VI — Monumental Turrell Arch + Volumetric Aurora)
      {
        const lm = WORLD_LANDMARKS.find((l) => l.id === "beacon")!;
        const gy = getTerrainHeight(lm.position[0], lm.position[2]);
        const group = new THREE.Group();
        group.position.set(lm.position[0], gy, lm.position[2]);
        group.add(createArchitecturalDais(lm.accentHex, 8.8));

        // Monumental vertical sculptural eclipse arch
        const outerArch = new THREE.Mesh(
          new THREE.TorusGeometry(6.8, 0.32, 18, 96),
          stoneMaterialDark
        );
        outerArch.position.y = 7.4;
        group.add(outerArch);

        const innerGoldArch = new THREE.Mesh(
          new THREE.TorusGeometry(6.15, 0.08, 12, 96),
          new THREE.MeshBasicMaterial({
            color: lm.accentHex,
            transparent: true,
            opacity: 0.9,
          })
        );
        innerGoldArch.position.y = 7.4;
        group.add(innerGoldArch);

        // Floating eclipsed orb at center of the gate
        const eclipseOrb = new THREE.Mesh(
          new THREE.SphereGeometry(1.7, 32, 32),
          new THREE.MeshStandardMaterial({
            color: 0x0d090b,
            emissive: lm.secondaryHex,
            emissiveIntensity: 0.45,
            roughness: 0.15,
            metalness: 0.9,
          })
        );
        eclipseOrb.position.y = 7.4;
        group.add(eclipseOrb);

        const orbCorona = new THREE.Mesh(
          new THREE.TorusGeometry(2.35, 0.055, 12, 64),
          new THREE.MeshBasicMaterial({
            color: 0xfff3de,
            transparent: true,
            opacity: 0.85,
          })
        );
        orbCorona.position.y = 7.4;
        group.add(orbCorona);

        // Tall luminous beacon column piercing toward the eclipsed sky
        const skyBeam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.85, 86, 20, 1, true),
          new THREE.MeshBasicMaterial({
            color: lm.accentHex,
            transparent: true,
            opacity: 0.18,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        skyBeam.position.y = 43.4;
        group.add(skyBeam);

        // Curved Volumetric Aurora Curtains flanking the gate
        const auroraMat = createAuroraCurtainMaterial(
          lm.accentHex,
          lm.secondaryHex
        );
        timeShaderMaterials.push(auroraMat);
        for (let a = 0; a < 2; a++) {
          const curtainGeo = new THREE.CylinderGeometry(
            10.5 + a * 2.2,
            10.5 + a * 2.2,
            18,
            32,
            12,
            true,
            Math.PI * 0.72 + a * 0.25,
            Math.PI * 0.56
          );
          const curtain = new THREE.Mesh(curtainGeo, auroraMat);
          curtain.position.y = 10.5;
          group.add(curtain);
        }

        const light = new THREE.PointLight(lm.accentHex, 11.0, 56, 1.3);
        light.position.set(0, 8.2, 0);
        group.add(light);

        const hitbox = new THREE.Mesh(
          new THREE.CylinderGeometry(7.2, 7.2, 14.5, 12),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitbox.position.y = 7.4;
        tagClickable(hitbox, {
          kind: "landmark",
          id: "beacon",
          landmarkId: "beacon",
        });
        group.add(hitbox);

        scene.add(group);
        landmarkWorldAnchors.beacon.set(
          lm.position[0],
          gy + 16.2,
          lm.position[2]
        );

        landmarkAnimators.push((t, dt, active, prox) => {
          const boost = active ? 1.0 : prox;
          eclipseOrb.position.y = 7.4 + Math.sin(t * 0.9) * 0.35;
          orbCorona.position.y = eclipseOrb.position.y;
          orbCorona.rotation.x = t * 0.35;
          orbCorona.rotation.y = t * 0.48;
          auroraMat.uniforms.uIntensity.value = 0.42 + boost * 0.42;
          light.intensity = 9.5 + boost * 5.0 + Math.sin(t * 1.4) * 1.2;
        });
      }

      // ---------- 30 PROCEDURAL SURREALIST WILDERNESS RUINS & RELICS ----------
      // Populates the vast outer dunes & uncharted wilderness so getting lost is full of wonder!
      const rng = seededRand(20261214);
      const floatingRelics: { mesh: THREE.Object3D; baseY: number; phase: number }[] =
        [];

      const ruinMat = new THREE.MeshStandardMaterial({
        color: 0x1e181b,
        roughness: 0.78,
        metalness: 0.22,
      });

      const ruinCount = 32;
      for (let i = 0; i < ruinCount; i++) {
        const angle = (i / ruinCount) * Math.PI * 2 + (rng() - 0.5) * 0.25;
        const radius = 48 + rng() * 155;
        const rx = Math.cos(angle) * radius;
        const rz = Math.sin(angle) * radius;

        // Avoid crowding main sanctuaries
        const tooClose = WORLD_LANDMARKS.some(
          (lm) => Math.hypot(rx - lm.position[0], rz - lm.position[2]) < 24
        );
        if (tooClose) continue;

        const ry = getTerrainHeight(rx, rz);
        const kind = i % 4;
        const relic = new THREE.Group();
        relic.position.set(rx, ry, rz);
        relic.rotation.y = rng() * Math.PI * 2;

        if (kind === 0) {
          // Half-buried monumental broken ring-arch
          const arch = new THREE.Mesh(
            new THREE.TorusGeometry(4.5 + rng() * 4.5, 0.38, 10, 48, Math.PI * 1.25),
            ruinMat
          );
          arch.rotation.z = (rng() - 0.5) * 0.45;
          arch.position.y = 1.8;
          relic.add(arch);
        } else if (kind === 1) {
          // Solitary tall basalt needle with warm gold collar
          const h = 8 + rng() * 11;
          const needle = new THREE.Mesh(
            new THREE.ConeGeometry(0.95, h, 5),
            ruinMat
          );
          needle.position.y = h * 0.44;
          needle.rotation.z = (rng() - 0.5) * 0.14;
          relic.add(needle);

          const collar = new THREE.Mesh(
            new THREE.TorusGeometry(0.85, 0.04, 8, 32).rotateX(Math.PI / 2),
            brassMaterial
          );
          collar.position.y = h * 0.52;
          relic.add(collar);
        } else if (kind === 2) {
          // Levitating sculptural monolith cluster
          const stone = new THREE.Mesh(
            new THREE.DodecahedronGeometry(1.4 + rng() * 1.2, 0),
            ruinMat
          );
          const floatY = 4.5 + rng() * 4.0;
          stone.position.y = floatY;
          relic.add(stone);
          floatingRelics.push({
            mesh: stone,
            baseY: floatY,
            phase: rng() * Math.PI * 2,
          });

          const baseRing = new THREE.Mesh(
            new THREE.RingGeometry(2.2, 2.42, 36).rotateX(-Math.PI / 2),
            new THREE.MeshBasicMaterial({
              color: 0xe4b269,
              transparent: true,
              opacity: 0.25,
              side: THREE.DoubleSide,
            })
          );
          baseRing.position.y = 0.25;
          relic.add(baseRing);
        } else {
          // Twin weathered gateway slabs
          const h = 6 + rng() * 6;
          for (const side of [-2.4, 2.4]) {
            const slab = new THREE.Mesh(
              new THREE.BoxGeometry(0.85, h, 1.8),
              ruinMat
            );
            slab.position.set(side, h * 0.45, 0);
            slab.rotation.z = side < 0 ? 0.08 : -0.09;
            relic.add(slab);
          }
        }

        scene.add(relic);
      }

      // ---------- 14 AUTONOMOUS "LATENT THOUGHT" RIBBON SPIRITS ----------
      const spirits: WanderingSpirit[] = [];
      const SPIRIT_TRAIL = 24;
      const spiritColors = [0xf4c88c, 0xe85a3c, 0x67b7a4, 0x7ba6f7, 0xf4ede2];

      for (let i = 0; i < 14; i++) {
        const homeAngle = (i / 14) * Math.PI * 2;
        const homeRadius = 26 + (i % 5) * 32;
        const sx = Math.cos(homeAngle) * homeRadius;
        const sz = Math.sin(homeAngle) * homeRadius;
        const sy = getTerrainHeight(sx, sz) + 6 + (i % 4) * 3.5;

        const col = spiritColors[i % spiritColors.length];
        const head = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.24, 0),
          new THREE.MeshBasicMaterial({ color: col })
        );
        head.position.set(sx, sy, sz);
        scene.add(head);

        const tPosArr = new Float32Array(SPIRIT_TRAIL * 3);
        for (let k = 0; k < SPIRIT_TRAIL; k++) {
          tPosArr[k * 3] = sx;
          tPosArr[k * 3 + 1] = sy;
          tPosArr[k * 3 + 2] = sz;
        }
        const tGeo = new THREE.BufferGeometry();
        tGeo.setAttribute("position", new THREE.BufferAttribute(tPosArr, 3));
        const tLine = new THREE.Line(
          tGeo,
          new THREE.LineBasicMaterial({
            color: col,
            transparent: true,
            opacity: 0.58,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        tLine.frustumCulled = false;
        scene.add(tLine);

        spirits.push({
          head,
          trailLine: tLine,
          trailPositions: tPosArr,
          pos: new THREE.Vector3(sx, sy, sz),
          vel: new THREE.Vector3(
            Math.cos(homeAngle + 1.5) * 4.5,
            0,
            Math.sin(homeAngle + 1.5) * 4.5
          ),
          homeAngle,
          homeRadius,
          heightOffset: 5.5 + (i % 4) * 3.2,
          seed: i * 1.91,
        });
      }

      // ---------- 8 HIDDEN MEMORY SHARDS / LATENT ANOMALIES ----------
      const shardEntries: {
        id: string;
        group: THREE.Group;
        crystal: THREE.Mesh;
        halo: THREE.Mesh;
        light: THREE.PointLight;
        baseY: number;
      }[] = [];

      MEMORY_SHARDS.forEach((shard) => {
        const gy = getTerrainHeight(shard.position[0], shard.position[2]);
        const baseY = gy + 3.4;
        const group = new THREE.Group();
        group.position.set(shard.position[0], baseY, shard.position[2]);

        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.78, 0),
          new THREE.MeshStandardMaterial({
            color: 0x1a1418,
            emissive: shard.accentHex,
            emissiveIntensity: 1.25,
            roughness: 0.14,
            metalness: 0.8,
          })
        );
        group.add(crystal);

        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(1.45, 0.03, 10, 48),
          new THREE.MeshBasicMaterial({
            color: shard.accentHex,
            transparent: true,
            opacity: 0.65,
          })
        );
        group.add(halo);

        // Tall faint ethereal filament above the shard so observant wanderers spot it from a ridge
        const spireBeam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.09, 14, 8, 1, true),
          new THREE.MeshBasicMaterial({
            color: shard.accentHex,
            transparent: true,
            opacity: 0.2,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        spireBeam.position.y = 7.0;
        group.add(spireBeam);

        const light = new THREE.PointLight(shard.accentHex, 4.2, 20, 1.4);
        group.add(light);

        const hitbox = new THREE.Mesh(
          new THREE.SphereGeometry(2.1, 10, 10),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        tagClickable(hitbox, { kind: "shard", id: shard.id });
        group.add(hitbox);

        scene.add(group);
        shardEntries.push({
          id: shard.id,
          group,
          crystal,
          halo,
          light,
          baseY,
        });
      });

      // ---------- RIPPLE EFFECTS ON CLICK-TO-GLIDE ----------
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
        const mesh = new THREE.Mesh(
          new THREE.RingGeometry(0.45, 0.68, 44).rotateX(-Math.PI / 2),
          mat
        );
        mesh.position.set(x, gy + 0.25, z);
        scene.add(mesh);
        ripples.push({ mesh, material: mat, age: 0, maxAge: 1.25 });
      };
      spawnRippleRef.current = spawnRipple;

      // ---------- POINTER & KEYBOARD INTERACTION ----------
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      let isPointerDown = false;
      let pointerDownX = 0;
      let pointerDownY = 0;
      let lastPointerX = 0;
      let lastPointerY = 0;
      let dragged = false;

      const updateNdc = (clientX: number, clientY: number) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (e: PointerEvent) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        isPointerDown = true;
        dragged = false;
        pointerDownX = e.clientX;
        pointerDownY = e.clientY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
      };

      const onPointerMove = (e: PointerEvent) => {
        updateNdc(e.clientX, e.clientY);

        if (isPointerDown) {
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
          return;
        }

        if (!stateRef.current.entered) return;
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
        if (!isPointerDown) return;
        isPointerDown = false;
        if (dragged || !stateRef.current.entered) return;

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

        // Click anywhere on the sculpted terrain to glide smoothly there!
        const floorHits = raycaster.intersectObject(terrainMesh, false);
        if (floorHits.length > 0) {
          const pt = floorHits[0].point;
          flyToPointInternal(pt.x, pt.z);
          callbacksRef.current.onUserSteer?.();
        }
      };

      const onWheel = (e: WheelEvent) => {
        if (!stateRef.current.entered) return;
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
        if (!stateRef.current.entered) return;
        if (isTypingTarget(e.target)) return;
        const key = e.key.toLowerCase();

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
          if (key === " ") e.preventDefault();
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

      const onResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        composer.setSize(w, h);
        bloomPass.setSize(w, h);
      };

      renderer.domElement.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      renderer.domElement.addEventListener("wheel", onWheel, {
        passive: false,
      });
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("keyup", onKeyUp);
      window.addEventListener("resize", onResize);

      // ---------- ANIMATION LOOP ----------
      const clock = new THREE.Clock();
      let animId = 0;
      let telemetryTimer = 0;
      const projVec = new THREE.Vector3();
      const tmpVecA = new THREE.Vector3();
      const tmpVecB = new THREE.Vector3();
      const tmpVecC = new THREE.Vector3();
      const upAxis = new THREE.Vector3(0, 1, 0);

      // Reusable palette target colors for silky crossfades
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

      const animate = () => {
        animId = window.requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.getElapsedTime();
        const nav = navRef.current;

        // 1. Update all custom GLSL shader clocks
        for (const mat of timeShaderMaterials) {
          mat.uniforms.uTime.value = elapsed;
        }

        // 2. Smoothly morph entire world atmosphere between curated artistic palettes
        const pal = WORLD_PALETTES[stateRef.current.paletteId];
        const lerpRate = 1 - Math.exp(-dt * 2.4);
        const lightModeTarget = pal.uiTheme === "light" ? 1.0 : 0.0;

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
          scene.background.lerp(cBg, lerpRate);
        }
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.lerp(cFog, lerpRate);
          // Slightly thicken poetic haze when wandering deep in the Uncharted Frontier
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

        skyMat.uniforms.uZenith.value.lerp(cZenith, lerpRate);
        skyMat.uniforms.uMid.value.lerp(cMid, lerpRate);
        skyMat.uniforms.uHorizon.value.lerp(cHorizon, lerpRate);
        skyMat.uniforms.uSunColor.value.lerp(cSun, lerpRate);
        skyMat.uniforms.uIsLightMode.value = THREE.MathUtils.lerp(
          skyMat.uniforms.uIsLightMode.value,
          lightModeTarget,
          lerpRate
        );

        terrainMat.uniforms.uGroundLow.value.lerp(cGroundLow, lerpRate);
        terrainMat.uniforms.uGroundHigh.value.lerp(cGroundHigh, lerpRate);
        terrainMat.uniforms.uContourColor.value.lerp(cContour, lerpRate);
        terrainMat.uniforms.uDenoiseAccent.value.lerp(cDenoise, lerpRate);
        terrainMat.uniforms.uPulseColor.value.lerp(cPulse, lerpRate);
        terrainMat.uniforms.uFogColor.value.lerp(cFog, lerpRate);
        terrainMat.uniforms.uIsLightMode.value = THREE.MathUtils.lerp(
          terrainMat.uniforms.uIsLightMode.value,
          lightModeTarget,
          lerpRate
        );

        starMat.color.lerp(cStar, lerpRate);
        starMat.opacity = THREE.MathUtils.lerp(
          starMat.opacity,
          pal.uiTheme === "light" ? 0.16 : 0.68,
          lerpRate
        );
        moteMat.color.lerp(cMote, lerpRate);
        hemiLight.color.lerp(cHemiSky, lerpRate);
        hemiLight.groundColor.lerp(cHemiGnd, lerpRate);
        ambientLight.color.lerp(cAmb, lerpRate);
        dirLight.color.lerp(cSunL, lerpRate);

        bloomPass.strength = THREE.MathUtils.lerp(
          bloomPass.strength,
          pal.bloomStrength,
          lerpRate
        );
        bloomPass.threshold = THREE.MathUtils.lerp(
          bloomPass.threshold,
          pal.bloomThreshold,
          lerpRate
        );

        guideMat.color.lerp(cPulse, lerpRate);

        // 3. Camera & Free-Roam 3D Flight
        if (!stateRef.current.entered) {
          // Sweeping cinematic arrival pan over the Latent Atelier
          const introAngle = elapsed * 0.055;
          camera.position.set(
            Math.sin(introAngle) * 52,
            19.5 + Math.sin(elapsed * 0.2) * 3.2,
            Math.cos(introAngle) * 52
          );
          camera.lookAt(0, 4.2, -16);
        } else {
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

          // Graceful terrain-following altitude with 3D vertical flight freedom
          const floorY = getTerrainHeight(nav.probePos.x, nav.probePos.z);
          const desiredY = floorY + nav.targetAltitudeOffset;
          nav.probePos.y = THREE.MathUtils.lerp(
            nav.probePos.y,
            desiredY,
            1 - Math.exp(-dt * 5.0)
          );

          // Dynamic FOV rush when surging at high velocity
          const speed = Math.hypot(nav.probeVel.x, nav.probeVel.z);
          const targetFov = 50 + clamp((speed - 12) / 30, 0, 1) * 9.5;
          if (Math.abs(camera.fov - targetFov) > 0.05) {
            camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, dt * 4.5);
            camera.updateProjectionMatrix();
          }

          // Smooth spherical camera rig with terrain-clearance safety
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
          const camTerrainFloor =
            getTerrainHeight(desiredCamX, desiredCamZ) + 2.4;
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

          // Audio filter shimmer responds gently to velocity & uncharted depth
          const distFromOrig = Math.hypot(nav.probePos.x, nav.probePos.z);
          ambientAudio.modulateMotion(
            speed / 28,
            distFromOrig > UNCHARTED_RADIUS
          );

          // Proximity discovery for sanctuaries & hidden latent anomalies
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
                callbacksRef.current.onDiscoverShard(shard.id);
                spawnRipple(
                  shard.position[0],
                  shard.position[2],
                  shard.accentHex
                );
              }
            }
          }

          // Throttled telemetry snapshot (~12Hz)
          telemetryTimer += dt;
          if (telemetryTimer >= 0.08) {
            telemetryTimer = 0;
            callbacksRef.current.onTelemetry({
              x: nav.probePos.x,
              y: nav.probePos.y,
              z: nav.probePos.z,
              yaw: nav.yaw,
              altitude: Math.max(0, nav.probePos.y - floorY),
              distanceFromOrigin: distFromOrig,
              isUncharted: distFromOrig > UNCHARTED_RADIUS,
              speed,
              nearestShardDist: nearestUndiscoveredShard,
            });
          }
        }

        // Keep sky dome centered around the camera for infinite horizon
        skyDome.position.copy(camera.position);

        // Update terrain probe denoising halo & Resonance Ping sonar wave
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

        // Update Guiding Silk Thread after Ping ('F')
        if (nav.guideAge < 7.0) {
          nav.guideAge += dt;
          const fadeIn = clamp(nav.guideAge / 0.5, 0, 1);
          const fadeOut = clamp((7.0 - nav.guideAge) / 1.8, 0, 1);
          guideMat.opacity = fadeIn * fadeOut * 0.85;

          const start = nav.probePos;
          const end = nav.guideTarget;
          const mid = start.clone().lerp(end, 0.5);
          mid.y =
            Math.max(start.y, end.y) +
            Math.min(24, start.distanceTo(end) * 0.22);

          const attr = guideGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i <= guideSegments; i++) {
            const t = i / guideSegments;
            // Quadratic Bezier interpolation + gentle wind wave
            const inv = 1 - t;
            const bx =
              inv * inv * start.x + 2 * inv * t * mid.x + t * t * end.x;
            const by =
              inv * inv * start.y + 2 * inv * t * mid.y + t * t * end.y;
            const bz =
              inv * inv * start.z + 2 * inv * t * mid.z + t * t * end.z;
            const wave = Math.sin(t * 10 - elapsed * 4.0) * 0.55 * Math.sin(t * Math.PI);
            attr.setXYZ(i, bx + wave, by + wave * 0.5, bz);
          }
          attr.needsUpdate = true;
        } else {
          guideMat.opacity = 0;
        }

        // 4. Animate Artisanal Explorer Vessel + Banking + Silky 3D Ribbon Wake
        const speed = Math.hypot(nav.probeVel.x, nav.probeVel.z);
        if (speed > 0.6) {
          const desiredHeading = Math.atan2(nav.probeVel.x, nav.probeVel.z);
          const turnDelta =
            ((desiredHeading - nav.probeHeading + Math.PI) % (Math.PI * 2)) -
            Math.PI;
          nav.probeHeading = lerpAngle(nav.probeHeading, desiredHeading, dt * 7);
          nav.probeBank = THREE.MathUtils.lerp(
            nav.probeBank,
            clamp(-turnDelta * 1.4, -0.55, 0.55),
            dt * 6
          );
          nav.probeTilt = THREE.MathUtils.lerp(
            nav.probeTilt,
            clamp(speed * 0.012, 0, 0.34),
            dt * 5
          );
        } else {
          nav.probeBank = THREE.MathUtils.lerp(nav.probeBank, 0, dt * 4);
          nav.probeTilt = THREE.MathUtils.lerp(nav.probeTilt, 0, dt * 4);
        }

        probeGroup.position.set(
          nav.probePos.x,
          nav.probePos.y + Math.sin(elapsed * 2.2) * 0.2,
          nav.probePos.z
        );
        probeGroup.rotation.y = nav.probeHeading;
        probeGroup.rotation.x = nav.probeTilt;
        probeGroup.rotation.z = nav.probeBank;

        probeCore.rotation.y += dt * 0.85;
        probeRingOuter.rotation.z -= dt * (0.65 + speed * 0.04);
        probeRingInner.rotation.x += dt * 1.1;
        probeRingInner.rotation.y += dt * 0.8;

        // Shift trail history and rebuild dynamic tapered 3D ribbon wake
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
          const taper = (1 - i / (TRAIL_LEN - 1)) * (0.28 + clamp(speed / 60, 0, 0.25));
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
        trailMat.uniforms.uOpacity.value = clamp(0.18 + speed * 0.028, 0.16, 0.82);

        // 5. Animate Sanctuaries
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
          landmarkAnimators[idx]?.(elapsed, dt, isActive, prox);
        });

        // 6. Animate Levitating Wilderness Relics
        for (const relic of floatingRelics) {
          relic.mesh.position.y =
            relic.baseY + Math.sin(elapsed * 0.85 + relic.phase) * 0.65;
          relic.mesh.rotation.y += dt * 0.14;
          relic.mesh.rotation.x += dt * 0.06;
        }

        // 7. Animate Autonomous "Latent Thought" Ribbon Spirits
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

          // Gently steer toward wandering orbit (and playfully swirl if near probe!)
          tmpVecA.set(tx - sp.pos.x, ty - sp.pos.y, tz - sp.pos.z);
          if (tmpVecA.lengthSq() > 1) tmpVecA.normalize().multiplyScalar(8.5);
          sp.vel.lerp(tmpVecA, dt * 1.1);

          const distProbe = sp.pos.distanceTo(nav.probePos);
          if (distProbe < 22) {
            tmpVecB
              .subVectors(sp.pos, nav.probePos)
              .cross(upAxis)
              .normalize()
              .multiplyScalar(6.5);
            sp.vel.lerp(tmpVecB, dt * 1.8);
          }

          sp.pos.addScaledVector(sp.vel, dt);
          sp.head.position.copy(sp.pos);
          sp.head.rotation.y += dt * 2.0;

          // Shift spirit ribbon trail
          const arr = sp.trailPositions;
          for (let k = SPIRIT_TRAIL - 1; k > 0; k--) {
            arr[k * 3] = THREE.MathUtils.lerp(arr[k * 3], arr[(k - 1) * 3], 0.48);
            arr[k * 3 + 1] = THREE.MathUtils.lerp(
              arr[k * 3 + 1],
              arr[(k - 1) * 3 + 1],
              0.48
            );
            arr[k * 3 + 2] = THREE.MathUtils.lerp(
              arr[k * 3 + 2],
              arr[(k - 1) * 3 + 2],
              0.48
            );
          }
          arr[0] = sp.pos.x;
          arr[1] = sp.pos.y;
          arr[2] = sp.pos.z;
          (
            sp.trailLine.geometry.attributes.position as THREE.BufferAttribute
          ).needsUpdate = true;
        }

        // 8. Animate Hidden Memory Shards
        shardEntries.forEach((entry, idx) => {
          const found = stateRef.current.discoveredShards.has(entry.id);
          entry.crystal.rotation.y += dt * (found ? 1.6 : 0.85);
          entry.crystal.rotation.x += dt * 0.4;
          entry.halo.rotation.x = elapsed * 0.75 + idx;
          entry.halo.rotation.y = elapsed * 0.52;
          entry.group.position.y =
            entry.baseY +
            (found ? 0.6 : 0) +
            Math.sin(elapsed * 1.8 + idx) * 0.35;
          entry.light.intensity = found
            ? 6.4
            : 3.2 + Math.sin(elapsed * 2.5 + idx) * 0.8;
        });

        // 9. Drift ambient latent spores softly upward
        const mPos = moteGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < moteCount; i++) {
          const curY = mPos.getY(i) + dt * 0.35;
          const x = mPos.getX(i) + Math.sin(elapsed * 0.4 + motePhases[i]) * dt * 0.35;
          const z = mPos.getZ(i);
          const floor = getTerrainHeight(x, z);
          mPos.setX(i, x);
          mPos.setY(i, curY > floor + 28 ? floor + 1.0 : curY);
        }
        mPos.needsUpdate = true;
        stars.rotation.y = elapsed * 0.003;

        // 10. Update click-to-glide ripples
        for (let i = ripples.length - 1; i >= 0; i--) {
          const r = ripples[i];
          r.age += dt;
          const p = r.age / r.maxAge;
          if (p >= 1) {
            scene.remove(r.mesh);
            r.mesh.geometry.dispose();
            r.material.dispose();
            ripples.splice(i, 1);
          } else {
            const s = 1 + p * 9.5;
            r.mesh.scale.set(s, s, 1);
            r.material.opacity = (1 - p) * 0.75;
          }
        }

        // 11. Screen-space projected floating labels (respects Zen HUD toggle & Ping reveal!)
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
              el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
              el.style.opacity = `${fade}`;
              el.style.pointerEvents = fade > 0.25 ? "auto" : "none";
            } else {
              el.style.opacity = "0";
              el.style.pointerEvents = "none";
            }
          }

          for (const shard of MEMORY_SHARDS) {
            const el = shardLabelRefs.current[shard.id];
            if (!el) continue;
            const gy = getTerrainHeight(shard.position[0], shard.position[2]);
            tmpVecA.set(shard.position[0], gy + 5.6, shard.position[2]);
            const distFromProbe = Math.hypot(
              nav.probePos.x - shard.position[0],
              nav.probePos.z - shard.position[2]
            );
            const isDiscovered = stateRef.current.discoveredShards.has(shard.id);
            projVec.copy(tmpVecA).project(camera);
            const revealDist = isDiscovered ? 95 : 28 + pingBoost * 0.45;
            if (projVec.z < 1 && distFromProbe < revealDist) {
              const sx = (projVec.x * 0.5 + 0.5) * canvasW;
              const sy = (-projVec.y * 0.5 + 0.5) * canvasH;
              const alpha = isDiscovered
                ? 0.92
                : clamp(1 - (distFromProbe - 8) / (revealDist - 8), 0, 0.9);
              el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
              el.style.opacity = `${alpha}`;
              el.style.pointerEvents = alpha > 0.22 ? "auto" : "none";
            } else {
              el.style.opacity = "0";
              el.style.pointerEvents = "none";
            }
          }
        } else {
          for (const lm of WORLD_LANDMARKS) {
            const el = labelRefs.current[lm.id];
            if (el) {
              el.style.opacity = "0";
              el.style.pointerEvents = "none";
            }
          }
          for (const shard of MEMORY_SHARDS) {
            const el = shardLabelRefs.current[shard.id];
            if (el) {
              el.style.opacity = "0";
              el.style.pointerEvents = "none";
            }
          }
        }

        composer.render();
      };

      animate();

      return () => {
        window.cancelAnimationFrame(animId);
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        renderer.domElement.removeEventListener("wheel", onWheel);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
        window.removeEventListener("resize", onResize);

        scene.traverse((obj) => {
          if (
            obj instanceof THREE.Mesh ||
            obj instanceof THREE.Line ||
            obj instanceof THREE.Points
          ) {
            obj.geometry?.dispose();
            const mat = obj.material;
            if (Array.isArray(mat)) {
              mat.forEach((m) => m.dispose());
            } else {
              mat?.dispose();
            }
          }
        });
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
          className="h-full w-full cursor-grab active:cursor-grabbing"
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
);
