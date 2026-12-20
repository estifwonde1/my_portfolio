import * as THREE from "three";

/**
 * Shared compact GLSL 3D value/simplex-style noise & fBM utilities.
 */
const GLSL_NOISE_CHUNK = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(hash13(i + vec3(0,0,0)), hash13(i + vec3(1,0,0)), u.x),
      mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), u.x),
      u.y
    ),
    mix(
      mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), u.x),
      mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), u.x),
      u.y
    ),
    u.z
  );
}

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise2(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise3(p);
    p = p * 2.02 + vec3(11.3, 27.1, 19.7);
    a *= 0.5;
  }
  return v;
}
`;

/**
 * 1. PAINTERLY ATMOSPHERIC SKY DOME
 * Renders a living gradient atmosphere, drifting volumetric latent-diffusion
 * cloud wisps, and a Turrell-inspired eclipsed celestial ring in the northern sky.
 */
export function createSkyDomeMaterial(
  zenith: THREE.Color,
  mid: THREE.Color,
  horizon: THREE.Color,
  sunColor: THREE.Color
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: zenith.clone() },
      uMid: { value: mid.clone() },
      uHorizon: { value: horizon.clone() },
      uSunColor: { value: sunColor.clone() },
      uSunDir: { value: new THREE.Vector3(0.0, 0.24, -0.97).normalize() },
      uIsLightMode: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uIsLightMode;

      varying vec3 vWorldDir;
      ${GLSL_NOISE_CHUNK}

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.2, 1.0);

        // Multi-band painterly sky gradient
        float t1 = smoothstep(-0.08, 0.26, h);
        float t2 = smoothstep(0.18, 0.85, h);
        vec3 col = mix(uHorizon, uMid, t1);
        col = mix(col, uZenith, t2);

        // Drifting latent diffusion nebula / cloud strata
        vec2 skyUv = dir.xz / (abs(dir.y) + 0.34);
        float flow1 = fbm2(skyUv * 0.85 + vec2(uTime * 0.012, -uTime * 0.008));
        float flow2 = fbm2(skyUv * 1.9 - vec2(uTime * 0.018, uTime * 0.01) + flow1 * 1.15);
        float cloudMask = smoothstep(0.42, 0.82, flow2) * smoothstep(0.02, 0.32, h) * smoothstep(0.92, 0.25, h);
        vec3 cloudTint = mix(uSunColor, uHorizon, 0.45);
        col = mix(col, cloudTint, cloudMask * mix(0.28, 0.34, uIsLightMode));

        // Eclipsed Latent Sun / Celestial Aperture on the northern horizon
        float sunDot = dot(dir, normalize(uSunDir));
        float halo = pow(max(sunDot, 0.0), 14.0) * 0.45 + pow(max(sunDot, 0.0), 90.0) * 0.85;
        col += uSunColor * halo * mix(0.95, 0.55, uIsLightMode);

        // Crisp eclipse disc & luminous corona ring
        float angle = acos(clamp(sunDot, -1.0, 1.0));
        float discRadius = 0.068;
        float coronaRing = smoothstep(discRadius + 0.016, discRadius + 0.002, angle)
                         * smoothstep(discRadius - 0.003, discRadius + 0.002, angle);
        float innerEclipse = smoothstep(discRadius + 0.002, discRadius - 0.005, angle);

        vec3 eclipseCore = mix(uZenith * 0.55, uHorizon * 1.08, uIsLightMode);
        col = mix(col, eclipseCore, innerEclipse * mix(0.88, 0.5, uIsLightMode));
        col += uSunColor * coronaRing * mix(1.45, 0.9, uIsLightMode);

        // Subtle fine analog film grain to avoid banding
        float grain = (hash12(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.018;
        col += grain;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 2. DIFFUSION DENOISING TOPOGRAPHIC TERRAIN SHADER
 * Combines sculpted mineral slopes, illuminated topographic contour isolines,
 * stochastic diffusion noise that visibly denoises near the explorer probe,
 * and an expanding Resonance Ping wave across the entire landscape!
 */
export function createTerrainShaderMaterial(params: {
  groundLow: THREE.Color;
  groundHigh: THREE.Color;
  contourColor: THREE.Color;
  denoiseAccent: THREE.Color;
  pulseColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProbePos: { value: new THREE.Vector3(0, 2, 38) },
      uGroundLow: { value: params.groundLow.clone() },
      uGroundHigh: { value: params.groundHigh.clone() },
      uContourColor: { value: params.contourColor.clone() },
      uDenoiseAccent: { value: params.denoiseAccent.clone() },
      uPulseColor: { value: params.pulseColor.clone() },
      uFogColor: { value: params.fogColor.clone() },
      uFogDensity: { value: params.fogDensity },
      uPingOrigin: { value: new THREE.Vector3(0, 0, 0) },
      uPingRadius: { value: -50.0 },
      uPingStrength: { value: 0.0 },
      uIsLightMode: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uProbePos;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vElevation;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        // Subtle living latent breathing far out in the uncharted frontier
        float distOrigin = length(worldPos.xz);
        float distProbe = length(worldPos.xz - uProbePos.xz);
        float outerBreath = smoothstep(82.0, 175.0, distOrigin) * smoothstep(18.0, 48.0, distProbe);
        worldPos.y += sin(worldPos.x * 0.06 + uTime * 0.65) * cos(worldPos.z * 0.055 - uTime * 0.5) * 0.85 * outerBreath;

        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vElevation = worldPos.y;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uProbePos;
      uniform vec3 uGroundLow;
      uniform vec3 uGroundHigh;
      uniform vec3 uContourColor;
      uniform vec3 uDenoiseAccent;
      uniform vec3 uPulseColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uPingOrigin;
      uniform float uPingRadius;
      uniform float uPingStrength;
      uniform float uIsLightMode;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vElevation;

      ${GLSL_NOISE_CHUNK}

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 lightDir = normalize(vec3(0.32, 0.72, -0.62));
        float ndl = max(dot(N, lightDir), 0.0);

        // Mineral elevation gradient + directional shading
        float elevT = clamp((vElevation + 7.5) / 20.0, 0.0, 1.0);
        vec3 baseCol = mix(uGroundLow, uGroundHigh, elevT);
        baseCol *= (0.76 + 0.42 * ndl);

        // Subtle procedural mineral stone texture
        float grainTex = fbm2(vWorldPos.xz * 0.14);
        baseCol = mix(baseCol, baseCol * (0.86 + grainTex * 0.28), 0.65);

        // Distance from explorer probe (Denoising Halo!)
        float distProbe = length(vWorldPos.xz - uProbePos.xz);
        float distOrigin = length(vWorldPos.xz);

        // Far outside the probe's attention radius, subtle stochastic diffusion grain shimmers
        float noiseCell = hash12(floor(vWorldPos.xz * 1.45) + floor(uTime * 3.5) * 0.07);
        float latentGrainMask = smoothstep(26.0, 88.0, distProbe) * smoothstep(42.0, 128.0, distOrigin);
        float spark = smoothstep(0.955, 0.995, noiseCell) * latentGrainMask;
        baseCol += uDenoiseAccent * spark * mix(0.28, 0.16, uIsLightMode);

        // Crisp illuminated topographic contour isolines (like architectural elevation maps)
        float contourStep = 1.65;
        float fracElev = abs(fract(vElevation / contourStep + 0.5) - 0.5);
        float deriv = max(fwidth(vElevation / contourStep), 0.002);
        float contourLine = 1.0 - smoothstep(0.0, deriv * 1.55, fracElev);

        // Major contour line every 5th step
        float majorStep = contourStep * 4.0;
        float fracMajor = abs(fract(vElevation / majorStep + 0.5) - 0.5);
        float derivMajor = max(fwidth(vElevation / majorStep), 0.002);
        float majorLine = 1.0 - smoothstep(0.0, derivMajor * 1.85, fracMajor);

        // Subtle radial coordinate arcs near the inner sanctuary basin
        float radialFrac = abs(fract(distOrigin / 34.0 + 0.5) - 0.5);
        float radialDeriv = max(fwidth(distOrigin / 34.0), 0.002);
        float radialRing = (1.0 - smoothstep(0.0, radialDeriv * 1.4, radialFrac))
                         * smoothstep(138.0, 95.0, distOrigin);

        // Probe denoising wave: clarifies nearby contour lines in warm pigment
        float probeHalo = smoothstep(32.0, 4.0, distProbe);
        float probeRingEdge = exp(-pow((distProbe - 16.0) * 0.28, 2.0)) * 0.4;

        // Resonance Ping Wave (F key): sweeps across the entire vast landscape!
        float distPing = length(vWorldPos.xz - uPingOrigin.xz);
        float pingBand = exp(-pow((distPing - uPingRadius) * 0.16, 2.0)) * uPingStrength;
        float pingTrail = smoothstep(uPingRadius, uPingRadius - 36.0, distPing)
                        * step(distPing, uPingRadius) * uPingStrength * 0.45;

        float contourVisibility = 0.14 + probeHalo * 0.34 + pingBand * 0.9 + pingTrail * 0.45;
        vec3 lineCol = mix(uContourColor, uDenoiseAccent, probeHalo * 0.45);
        lineCol = mix(lineCol, uPulseColor, clamp(pingBand + pingTrail, 0.0, 1.0));

        float combinedLine = clamp(contourLine * contourVisibility + majorLine * (contourVisibility + 0.18) + radialRing * 0.14, 0.0, 1.0);
        baseCol = mix(baseCol, lineCol, combinedLine * mix(0.82, 0.55, uIsLightMode));

        // Add luminous ring glow for the denoising rim & resonance sonar pulse
        baseCol += uDenoiseAccent * probeRingEdge * mix(0.28, 0.12, uIsLightMode);
        baseCol += uPulseColor * pingBand * (0.28 + contourLine * 0.85) * mix(1.0, 0.55, uIsLightMode);

        // Exponential distance fog matching Three.js FogExp2
        float camDist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(camDist * uFogDensity, 2.0));
        vec3 finalCol = mix(baseCol, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}

/**
 * 3. IRIDESCENT CURL-NOISE MORPHING LATENT SCULPTURE
 * A living, breathing mathematical sculpture whose surface continuously
 * ripples between stochastic noise and smooth pearlescent form (Refik Anadol aesthetic).
 */
export function createLatentMorphMaterial(
  primaryHex: number,
  secondaryHex: number,
  coreHex = 0x161116
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPrimary: { value: new THREE.Color(primaryHex) },
      uSecondary: { value: new THREE.Color(secondaryHex) },
      uCore: { value: new THREE.Color(coreHex) },
      uActivity: { value: 0.35 },
      uDisplacement: { value: 0.34 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uActivity;
      uniform float uDisplacement;

      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vNoise;

      ${GLSL_NOISE_CHUNK}

      void main() {
        vec3 p = position;
        float speed = 0.42 + uActivity * 0.48;
        float n1 = fbm3(normal * 1.85 + vec3(uTime * speed, -uTime * speed * 0.7, uTime * speed * 0.45));
        float n2 = fbm3(normal * 3.6 - vec3(uTime * speed * 0.6, uTime * speed * 0.8, 0.0));
        float disp = (n1 * 0.68 + n2 * 0.32 - 0.5) * 2.0 * uDisplacement * (1.0 + uActivity * 0.45);

        vec3 displaced = p + normal * disp;
        vNoise = n1;

        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vWorldPos = worldPos.xyz;
        vNormal = normalize(mat3(modelMatrix) * normalize(normal + vec3(n2 - 0.5) * 0.35));
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uCore;
      uniform float uActivity;

      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vNoise;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vNormal);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.35);

        // Spectral interference shift across folds
        float band = smoothstep(0.28, 0.78, vNoise);
        vec3 foldCol = mix(uCore, uPrimary, band * 0.72);
        vec3 rimCol = mix(uSecondary, vec3(0.98, 0.94, 0.88), fresnel * 0.55);

        // Subtle animated contour veins across the fluid surface
        float veins = smoothstep(0.92, 0.99, sin(vNoise * 26.0 - uTime * 1.8) * 0.5 + 0.5);

        vec3 col = foldCol + rimCol * fresnel * (1.15 + uActivity * 0.75) + uSecondary * veins * 0.45;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 4. GENERATIVE DIFFUSION-FIELD PORTAL SHADER
 * Shimmering generative latent tensor window inside the Prompt Aperture monolith.
 */
export function createDiffusionPortalMaterial(
  colorA: number,
  colorB: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uFocus: { value: 0.25 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uFocus;
      varying vec2 vUv;
      ${GLSL_NOISE_CHUNK}

      void main() {
        vec2 uv = vUv * 2.0 - 1.0;
        float t = uTime * 0.35;

        // Domain-warped fBM representing latent image synthesis
        vec2 q = vec2(
          fbm2(uv * 2.2 + vec2(t, -t * 0.6)),
          fbm2(uv * 2.2 + vec2(-t * 0.7, t * 0.9) + 4.3)
        );
        float f = fbm2(uv * 2.6 + q * 2.1 + vec2(0.0, t * 0.5));

        // Crisp concentric latent rings crystallizing when approached
        float r = length(uv);
        float ring = sin(r * 16.0 - uTime * 2.2 + f * 5.0) * 0.5 + 0.5;
        ring = smoothstep(0.62, 0.95, ring) * (0.35 + uFocus * 0.65);

        vec3 col = mix(vec3(0.05, 0.04, 0.06), uColorA, smoothstep(0.25, 0.78, f));
        col = mix(col, uColorB, smoothstep(0.55, 0.92, f + q.x * 0.3));
        col += vec3(0.98, 0.95, 0.89) * ring * 0.42;

        // Soft aperture vignette
        float edge = smoothstep(1.0, 0.68, max(abs(uv.x), abs(uv.y)));
        gl_FragColor = vec4(col, edge * 0.92);
      }
    `,
  });
}

/**
 * 5. FLOWING STRATA SEDIMENT SHADER
 * Architectural carved monoliths with ascending luminous telemetry strata.
 */
export function createStrataMonolithMaterial(
  stoneHex: number,
  veinHex: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uStone: { value: new THREE.Color(stoneHex) },
      uVein: { value: new THREE.Color(veinHex) },
      uActivity: { value: 0.25 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      void main() {
        vLocalPos = position;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uStone;
      uniform vec3 uVein;
      uniform float uActivity;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      ${GLSL_NOISE_CHUNK}

      void main() {
        vec3 N = normalize(vWorldNormal);
        float ndl = max(dot(N, normalize(vec3(0.4, 0.8, 0.3))), 0.0);

        float warp = fbm2(vec2(vLocalPos.x * 1.4, vLocalPos.z * 1.4)) * 0.45;
        float strata = sin((vLocalPos.y + warp) * 7.5) * 0.5 + 0.5;
        float pulse = sin(vLocalPos.y * 1.6 - uTime * (1.2 + uActivity * 1.4)) * 0.5 + 0.5;
        float veinLine = smoothstep(0.84, 0.98, strata) * (0.42 + pulse * 0.78);

        vec3 col = uStone * (0.65 + 0.45 * ndl);
        col += uVein * veinLine * (0.85 + uActivity * 0.8);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 6. ANIMATED ATTENTION RIBBON / SKY FILAMENT SHADER
 * Sends rhythmic synaptic light pulses along sweeping 3D curves.
 */
export function createAttentionRibbonMaterial(
  baseHex: number,
  pulseHex: number,
  speed = 0.28,
  phase = 0
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uBase: { value: new THREE.Color(baseHex) },
      uPulse: { value: new THREE.Color(pulseHex) },
      uSpeed: { value: speed },
      uPhase: { value: phase },
      uOpacity: { value: 0.72 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBase;
      uniform vec3 uPulse;
      uniform float uSpeed;
      uniform float uPhase;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        float flow1 = fract(vUv.x * 2.0 - uTime * uSpeed + uPhase);
        float packet1 = exp(-pow((flow1 - 0.5) * 9.5, 2.0));
        float flow2 = fract(vUv.x * 3.0 + uTime * uSpeed * 0.65 + uPhase * 1.7);
        float packet2 = exp(-pow((flow2 - 0.5) * 11.0, 2.0)) * 0.55;

        float endFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        vec3 col = mix(uBase, uPulse, clamp(packet1 + packet2, 0.0, 1.0));
        float alpha = (0.14 + packet1 * 0.86 + packet2 * 0.45) * endFade * uOpacity;

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * 7. VOLUMETRIC-STYLE AURORA CURTAIN SHADER (For the Eclipse Gate)
 */
export function createAuroraCurtainMaterial(
  colorA: number,
  colorB: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uIntensity: { value: 0.55 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float sway = sin(uv.x * 8.0 + uTime * 0.7) * 0.45 * uv.y;
        p.x += sway;
        p.z += cos(uv.x * 6.0 - uTime * 0.5) * 0.35 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uIntensity;
      varying vec2 vUv;
      ${GLSL_NOISE_CHUNK}

      void main() {
        float n = fbm2(vec2(vUv.x * 5.0 + uTime * 0.08, vUv.y * 1.4 - uTime * 0.14));
        float streaks = smoothstep(0.35, 0.85, n);
        float verticalFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        float sideFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        vec3 col = mix(uColorA, uColorB, vUv.y * 0.8 + n * 0.2);
        gl_FragColor = vec4(col, streaks * verticalFade * sideFade * uIntensity);
      }
    `,
  });
}

/**
 * 8. GPU-ANIMATED AMBIENT LATENT SPORES / MOTES SHADER
 * Moves all 900 drifting spores to the vertex shader — zero per-frame CPU terrain calls or buffer uploads.
 */
export function createMoteFieldMaterial(
  colorHex: number,
  pointSize = 18.0,
  pixelRatio = 1.0
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.58 },
      uSize: { value: pointSize },
      uPixelRatio: { value: pixelRatio },
      uReducedMotion: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aFloorY;
      attribute float aHeightOffset;

      uniform float uTime;
      uniform float uSize;
      uniform float uPixelRatio;
      uniform float uReducedMotion;

      varying float vAlpha;

      void main() {
        float motion = 1.0 - uReducedMotion * 0.85;
        float rise = mod(aHeightOffset + uTime * 0.42 * motion, 27.0);
        float sway = sin(uTime * 0.45 * motion + aPhase) * 1.15 * motion;

        vec3 displaced = vec3(
          position.x + sway,
          aFloorY + 1.0 + rise,
          position.z + cos(uTime * 0.35 * motion + aPhase * 1.3) * 0.85 * motion
        );

        vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp((uSize * uPixelRatio) / max(-mvPosition.z, 1.0), 1.5 * uPixelRatio, 9.0 * uPixelRatio);

        float edgeFade = smoothstep(0.0, 3.0, rise) * smoothstep(27.0, 22.0, rise);
        vAlpha = edgeFade;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float soft = smoothstep(0.5, 0.08, d);
        if (soft <= 0.01) discard;
        gl_FragColor = vec4(uColor, soft * vAlpha * uOpacity);
      }
    `,
  });
}

/**
 * 9. GPU-ANIMATED DENOISING SWARM SHADER (The Latent Core)
 * Interpolates 260 particles between Gaussian noise and crystalline torus entirely on the GPU.
 */
export function createDenoiseSwarmMaterial(
  colorHex: number,
  pointSize = 18.0,
  pixelRatio = 1.0
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uDenoise: { value: 0.5 },
      uColor: { value: new THREE.Color(colorHex) },
      uSize: { value: pointSize },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aNoisePos;
      uniform float uDenoise;
      uniform float uSize;
      uniform float uPixelRatio;

      void main() {
        vec3 pos = mix(aNoisePos, position, uDenoise);
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp((uSize * uPixelRatio) / max(-mvPosition.z, 1.0), 1.8 * uPixelRatio, 10.0 * uPixelRatio);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float soft = smoothstep(0.5, 0.06, d);
        if (soft <= 0.01) discard;
        gl_FragColor = vec4(uColor, soft * 0.85);
      }
    `,
  });
}
