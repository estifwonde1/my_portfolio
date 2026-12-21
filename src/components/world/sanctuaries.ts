import * as THREE from "three";
import { portfolioData } from "@/data/portfolio";
import {
  getTerrainHeight,
  WORLD_LANDMARKS,
  type LandmarkId,
} from "@/data/world";
import {
  createAttentionRibbonMaterial,
  createAuroraCurtainMaterial,
  createDenoiseSwarmMaterial,
  createDiffusionPortalMaterial,
  createLatentMorphMaterial,
  createStrataMonolithMaterial,
} from "./worldShaders";

export interface ClickableMeta {
  kind: "landmark" | "project" | "shard";
  id: string;
  landmarkId?: LandmarkId;
  projectId?: string;
}

export type LandmarkAnimator = (
  t: number,
  dt: number,
  active: boolean,
  proximity: number
) => void;

export interface SanctuariesBuildResult {
  animators: LandmarkAnimator[];
  worldAnchors: Record<LandmarkId, THREE.Vector3>;
  lights: { light: THREE.PointLight; basePos: THREE.Vector3; maxDist: number }[];
  setPixelRatio: (dpr: number) => void;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

export function buildSanctuaries(
  scene: THREE.Scene,
  timeShaderMaterials: THREE.ShaderMaterial[],
  tagClickable: (obj: THREE.Object3D, meta: ClickableMeta) => void,
  brassMaterial: THREE.MeshStandardMaterial,
  pixelRatio = 1
): SanctuariesBuildResult {
  const animators: LandmarkAnimator[] = [];
  const pixelRatioMaterials: THREE.ShaderMaterial[] = [];
  const lights: {
    light: THREE.PointLight;
    basePos: THREE.Vector3;
    maxDist: number;
  }[] = [];

  const worldAnchors: Record<LandmarkId, THREE.Vector3> = {
    core: new THREE.Vector3(),
    forge: new THREE.Vector3(),
    constellation: new THREE.Vector3(),
    chronicle: new THREE.Vector3(),
    obelisk: new THREE.Vector3(),
    beacon: new THREE.Vector3(),
  };

  const stoneMaterialDark = new THREE.MeshStandardMaterial({
    color: 0x1b1619,
    roughness: 0.72,
    metalness: 0.28,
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

  // 1. THE LATENT CORE (Chapter I — Living Curl-Noise Sculpture + GPU Denoising Swarm)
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

    // 260-particle Denoising Swarm interpolated on GPU
    const swarmCount = 260;
    const swarmBase = new Float32Array(swarmCount * 3);
    const swarmNoise = new Float32Array(swarmCount * 3);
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
    swarmGeo.setAttribute("position", new THREE.BufferAttribute(swarmBase, 3));
    swarmGeo.setAttribute("aNoisePos", new THREE.BufferAttribute(swarmNoise, 3));
    const swarmMat = createDenoiseSwarmMaterial(0xf6c98e, 22.0, pixelRatio);
    pixelRatioMaterials.push(swarmMat);
    const swarmPoints = new THREE.Points(swarmGeo, swarmMat);
    swarmPoints.position.y = 4.6;
    group.add(swarmPoints);

    const coreLight = new THREE.PointLight(lm.accentHex, 9.0, 38, 1.4);
    coreLight.position.set(0, 5.2, 0);
    group.add(coreLight);
    lights.push({
      light: coreLight,
      basePos: new THREE.Vector3(lm.position[0], gy + 5.2, lm.position[2]),
      maxDist: 105,
    });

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
    worldAnchors.core.set(lm.position[0], gy + 10.6, lm.position[2]);

    animators.push((t, dt, active, prox) => {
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

      swarmMat.uniforms.uDenoise.value = clamp(
        0.35 + Math.sin(t * 0.45) * 0.3 + boost * 0.55,
        0.05,
        0.98
      );
      swarmPoints.rotation.y = t * 0.25;
      swarmPoints.rotation.z = Math.sin(t * 0.3) * 0.22;

      coreLight.intensity = 7.5 + boost * 4.5 + Math.sin(t * 1.8) * 0.9;
    });
  }

  // 2. THE ATTENTION CATHEDRAL (Chapter II — 4 Kinetic Systems Sculptures + Attention Arches)
  {
    const lm = WORLD_LANDMARKS.find((l) => l.id === "forge")!;
    const gy = getTerrainHeight(lm.position[0], lm.position[2]);
    const group = new THREE.Group();
    group.position.set(lm.position[0], gy, lm.position[2]);
    group.add(createArchitecturalDais(lm.accentHex, 7.6));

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
    lights.push({
      light: forgeLight,
      basePos: new THREE.Vector3(lm.position[0], gy + 6.2, lm.position[2]),
      maxDist: 105,
    });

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
    worldAnchors.forge.set(lm.position[0], gy + 13.4, lm.position[2]);

    animators.push((t, dt, active, prox) => {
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
    const sharedNodeGeo = new THREE.OctahedronGeometry(0.26, 0);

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

      const nodeMat = new THREE.MeshStandardMaterial({
        color: 0xf4ede2,
        emissive: tierColors[idx],
        emissiveIntensity: 1.2,
        roughness: 0.2,
        metalness: 0.7,
      });

      const nodeCount = 5 + idx;
      for (let n = 0; n < nodeCount; n++) {
        const a = (n / nodeCount) * Math.PI * 2;
        const node = new THREE.Mesh(sharedNodeGeo, nodeMat);
        node.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        tier.add(node);
      }

      group.add(tier);
      tiers.push(tier);
    });

    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.16, 10.2, 12),
      brassMaterial
    );
    spire.position.y = 5.4;
    group.add(spire);

    const light = new THREE.PointLight(lm.accentHex, 8.2, 38, 1.4);
    light.position.set(0, 6.0, 0);
    group.add(light);
    lights.push({
      light,
      basePos: new THREE.Vector3(lm.position[0], gy + 6.0, lm.position[2]),
      maxDist: 105,
    });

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
    worldAnchors.constellation.set(lm.position[0], gy + 11.8, lm.position[2]);

    animators.push((t, dt, active, prox) => {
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

    const crownGeo = new THREE.OctahedronGeometry(0.4, 0);
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xf4ede2,
      emissive: lm.accentHex,
      emissiveIntensity: 1.35,
    });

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

      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.position.set(cfg.x, cfg.h + 1.45, cfg.z);
      group.add(crown);
      crowns.push(crown);
    });

    const light = new THREE.PointLight(lm.accentHex, 7.8, 36, 1.4);
    light.position.set(0, 6.8, 0);
    group.add(light);
    lights.push({
      light,
      basePos: new THREE.Vector3(lm.position[0], gy + 6.8, lm.position[2]),
      maxDist: 105,
    });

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
    worldAnchors.chronicle.set(lm.position[0], gy + 12.6, lm.position[2]);

    animators.push((t, dt, active, prox) => {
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

    const pillarGeo = new THREE.BoxGeometry(1.1, 8.6, 1.15);
    const leftPillar = new THREE.Mesh(pillarGeo, stoneMaterialDark);
    leftPillar.position.set(-2.35, 4.7, 0);
    portalHolder.add(leftPillar);

    const rightPillar = new THREE.Mesh(pillarGeo, stoneMaterialDark);
    rightPillar.position.set(2.35, 4.7, 0);
    portalHolder.add(rightPillar);

    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(6.0, 0.85, 1.3),
      stoneMaterialDark
    );
    lintel.position.set(0, 9.2, 0);
    portalHolder.add(lintel);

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
    lights.push({
      light,
      basePos: new THREE.Vector3(lm.position[0], gy + 5.0, lm.position[2]),
      maxDist: 105,
    });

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
    worldAnchors.obelisk.set(lm.position[0], gy + 11.4, lm.position[2]);

    animators.push((t, dt, active, prox) => {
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
    lights.push({
      light,
      basePos: new THREE.Vector3(lm.position[0], gy + 8.2, lm.position[2]),
      maxDist: 130,
    });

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
    worldAnchors.beacon.set(lm.position[0], gy + 16.2, lm.position[2]);

    animators.push((t, _dt, active, prox) => {
      const boost = active ? 1.0 : prox;
      eclipseOrb.position.y = 7.4 + Math.sin(t * 0.9) * 0.35;
      orbCorona.position.y = eclipseOrb.position.y;
      orbCorona.rotation.x = t * 0.35;
      orbCorona.rotation.y = t * 0.48;
      auroraMat.uniforms.uIntensity.value = 0.42 + boost * 0.42;
      light.intensity = 9.5 + boost * 5.0 + Math.sin(t * 1.4) * 1.2;
    });
  }

  return {
    animators,
    worldAnchors,
    lights,
    setPixelRatio: (nextDpr: number) => {
      for (const mat of pixelRatioMaterials) {
        if (mat.uniforms.uPixelRatio) {
          mat.uniforms.uPixelRatio.value = nextDpr;
        }
      }
    },
  };
}
