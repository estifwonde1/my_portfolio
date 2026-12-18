import * as THREE from "three";
import {
  getTerrainHeight,
  MEMORY_SHARDS,
  WORLD_LANDMARKS,
} from "@/data/world";
import type { ClickableMeta } from "./sanctuaries";

export interface FloatingRelic {
  mesh: THREE.Object3D;
  baseY: number;
  phase: number;
}

export interface WanderingSpirit {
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

export interface ShardEntry {
  id: string;
  group: THREE.Group;
  crystal: THREE.Mesh;
  halo: THREE.Mesh;
  light: THREE.PointLight;
  baseY: number;
  labelAnchor: THREE.Vector3;
}

export interface WildernessBuildResult {
  floatingRelics: FloatingRelic[];
  spirits: WanderingSpirit[];
  shardEntries: ShardEntry[];
  spiritTrailLength: number;
}

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buildWilderness(
  scene: THREE.Scene,
  tagClickable: (obj: THREE.Object3D, meta: ClickableMeta) => void,
  brassMaterial: THREE.MeshStandardMaterial
): WildernessBuildResult {
  // ---------- 32 PROCEDURAL SURREALIST WILDERNESS RUINS & RELICS ----------
  const rng = seededRand(20261214);
  const floatingRelics: FloatingRelic[] = [];

  const ruinMat = new THREE.MeshStandardMaterial({
    color: 0x1e181b,
    roughness: 0.78,
    metalness: 0.22,
  });

  const sharedBaseRingGeo = new THREE.RingGeometry(2.2, 2.42, 36).rotateX(
    -Math.PI / 2
  );
  const sharedBaseRingMat = new THREE.MeshBasicMaterial({
    color: 0xe4b269,
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
  });

  const ruinCount = 32;
  for (let i = 0; i < ruinCount; i++) {
    const angle = (i / ruinCount) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    const radius = 48 + rng() * 155;
    const rx = Math.cos(angle) * radius;
    const rz = Math.sin(angle) * radius;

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
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(
          4.5 + rng() * 4.5,
          0.38,
          10,
          48,
          Math.PI * 1.25
        ),
        ruinMat
      );
      arch.rotation.z = (rng() - 0.5) * 0.45;
      arch.position.y = 1.8;
      relic.add(arch);
    } else if (kind === 1) {
      const h = 8 + rng() * 11;
      const needle = new THREE.Mesh(new THREE.ConeGeometry(0.95, h, 5), ruinMat);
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

      const baseRing = new THREE.Mesh(sharedBaseRingGeo, sharedBaseRingMat);
      baseRing.position.y = 0.25;
      relic.add(baseRing);
    } else {
      const h = 6 + rng() * 6;
      const slabGeo = new THREE.BoxGeometry(0.85, h, 1.8);
      for (const side of [-2.4, 2.4]) {
        const slab = new THREE.Mesh(slabGeo, ruinMat);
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
  const spiritHeadGeo = new THREE.OctahedronGeometry(0.24, 0);

  for (let i = 0; i < 14; i++) {
    const homeAngle = (i / 14) * Math.PI * 2;
    const homeRadius = 26 + (i % 5) * 32;
    const sx = Math.cos(homeAngle) * homeRadius;
    const sz = Math.sin(homeAngle) * homeRadius;
    const sy = getTerrainHeight(sx, sz) + 6 + (i % 4) * 3.5;

    const col = spiritColors[i % spiritColors.length];
    const head = new THREE.Mesh(
      spiritHeadGeo,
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
  const shardEntries: ShardEntry[] = [];
  const crystalGeo = new THREE.OctahedronGeometry(0.78, 0);
  const haloGeo = new THREE.TorusGeometry(1.45, 0.03, 10, 48);
  const spireBeamGeo = new THREE.CylinderGeometry(0.03, 0.09, 14, 8, 1, true);
  const shardHitboxGeo = new THREE.SphereGeometry(2.1, 10, 10);
  const invisibleHitboxMat = new THREE.MeshBasicMaterial({ visible: false });

  MEMORY_SHARDS.forEach((shard) => {
    const gy = getTerrainHeight(shard.position[0], shard.position[2]);
    const baseY = gy + 3.4;
    const group = new THREE.Group();
    group.position.set(shard.position[0], baseY, shard.position[2]);

    const crystal = new THREE.Mesh(
      crystalGeo,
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
      haloGeo,
      new THREE.MeshBasicMaterial({
        color: shard.accentHex,
        transparent: true,
        opacity: 0.65,
      })
    );
    group.add(halo);

    const spireBeam = new THREE.Mesh(
      spireBeamGeo,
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

    const hitbox = new THREE.Mesh(shardHitboxGeo, invisibleHitboxMat);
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
      labelAnchor: new THREE.Vector3(shard.position[0], gy + 5.6, shard.position[2]),
    });
  });

  return {
    floatingRelics,
    spirits,
    shardEntries,
    spiritTrailLength: SPIRIT_TRAIL,
  };
}
