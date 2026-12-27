export type LandmarkId =
  | "core"
  | "forge"
  | "constellation"
  | "chronicle"
  | "obelisk"
  | "beacon";

export type WorldPaletteId = "terracotta" | "alabaster" | "indigo";

export interface WorldPaletteConfig {
  id: WorldPaletteId;
  name: string;
  shortName: string;
  subtitle: string;
  uiTheme: "dark" | "light";
  bgColor: number;
  fogColor: number;
  fogDensity: number;
  skyZenith: number;
  skyMid: number;
  skyHorizon: number;
  sunColor: number;
  groundLow: number;
  groundHigh: number;
  contourColor: number;
  denoiseAccent: number;
  pulseColor: number;
  ambientLight: number;
  sunLight: number;
  hemiSky: number;
  hemiGround: number;
  starTint: number;
  moteTint: number;
  bloomStrength: number;
  bloomThreshold: number;
  uiAccent: string;
  uiAccentSecondary: string;
}

export interface WorldLandmark {
  id: LandmarkId;
  chapter: string;
  chapterIndex: number;
  title: string;
  subtitle: string;
  position: [number, number, number];
  cameraOffset: [number, number, number];
  lookAtOffset: [number, number, number];
  color: string;
  accentHex: number;
  secondaryHex: number;
  whisper: string;
  loreQuote: string;
  actionLabel: string;
}

export interface MemoryShard {
  id: string;
  code: string;
  title: string;
  region: string;
  position: [number, number, number];
  color: string;
  accentHex: number;
  hint: string;
  body: string;
  unlocksPalette?: WorldPaletteId;
}

/** Expansive playable frontier radius — wander far enough to genuinely get lost */
export const WORLD_BOUNDS = 225;
/** Beyond this radius, signal decays into Uncharted Latent Wilderness */
export const UNCHARTED_RADIUS = 104;
/** Full procedural terrain plane span */
export const TERRAIN_SIZE = 560;

export const WORLD_PALETTES: Record<WorldPaletteId, WorldPaletteConfig> = {
  terracotta: {
    id: "terracotta",
    name: "Obsidian & Cinnabar",
    shortName: "Cinnabar",
    subtitle: "Volcanic basalt, warm ochre haze & vermilion latent light",
    uiTheme: "dark",
    bgColor: 0x130d10,
    fogColor: 0x241519,
    fogDensity: 0.0072,
    skyZenith: 0x0c0911,
    skyMid: 0x27161e,
    skyHorizon: 0x7b3e33,
    sunColor: 0xf4b678,
    groundLow: 0x100c0f,
    groundHigh: 0x2a1c1b,
    contourColor: 0xe49b62,
    denoiseAccent: 0xe85a3c,
    pulseColor: 0xf6c98e,
    ambientLight: 0x3b2626,
    sunLight: 0xffd1aa,
    hemiSky: 0xc97b63,
    hemiGround: 0x120b0d,
    starTint: 0xf7e4cf,
    moteTint: 0xf09369,
    bloomStrength: 0.56,
    bloomThreshold: 0.54,
    uiAccent: "#e85a3c",
    uiAccentSecondary: "#e4b269",
  },
  alabaster: {
    id: "alabaster",
    name: "Chalk & Klein",
    shortName: "Alabaster",
    subtitle: "Sunlit mineral limestone, raw ink & International Klein Blue",
    uiTheme: "light",
    bgColor: 0xe8e1d5,
    fogColor: 0xe7dfd2,
    fogDensity: 0.0068,
    skyZenith: 0x98b4d8,
    skyMid: 0xd4d0ca,
    skyHorizon: 0xf1e8da,
    sunColor: 0xfff3de,
    groundLow: 0xd9d0c2,
    groundHigh: 0xede7dc,
    contourColor: 0x264ad1,
    denoiseAccent: 0xc94923,
    pulseColor: 0x1f47d6,
    ambientLight: 0xece6dc,
    sunLight: 0xfff8ec,
    hemiSky: 0xdce7f7,
    hemiGround: 0xbcae9c,
    starTint: 0x264ad1,
    moteTint: 0xc94923,
    bloomStrength: 0.2,
    bloomThreshold: 0.88,
    uiAccent: "#2048d5",
    uiAccentSecondary: "#c94923",
  },
  indigo: {
    id: "indigo",
    name: "Nocturne & Ochre",
    shortName: "Nocturne",
    subtitle: "Prussian indigo twilight, antique gold & coral bioluminescence",
    uiTheme: "dark",
    bgColor: 0x0b1020,
    fogColor: 0x131b32,
    fogDensity: 0.007,
    skyZenith: 0x070a16,
    skyMid: 0x141d38,
    skyHorizon: 0x3b344d,
    sunColor: 0xf2a57c,
    groundLow: 0x0a0f1d,
    groundHigh: 0x1c253d,
    contourColor: 0xd9c066,
    denoiseAccent: 0xf27d63,
    pulseColor: 0x9bc9dd,
    ambientLight: 0x23304f,
    sunLight: 0xfce1c6,
    hemiSky: 0x6f8ec2,
    hemiGround: 0x090d18,
    starTint: 0xdcebf7,
    moteTint: 0xf27d63,
    bloomStrength: 0.54,
    bloomThreshold: 0.56,
    uiAccent: "#f27d63",
    uiAccentSecondary: "#d9c066",
  },
};

export const WORLD_LANDMARKS: WorldLandmark[] = [
  {
    id: "core",
    chapter: "I · ORIGIN",
    chapterIndex: 1,
    title: "The Latent Core",
    subtitle: "Identity · Denoising Philosophy",
    position: [0, 0, 0],
    cameraOffset: [0, 7.5, 17.5],
    lookAtOffset: [0, 3.8, 0],
    color: "#e85a3c",
    accentHex: 0xe85a3c,
    secondaryHex: 0xe4b269,
    whisper:
      "At the quiet center of the drift, raw noise settles into form — where systems rigor meets generative intuition.",
    loreQuote:
      "Every resilient system begins in the latent noise before the first commit — in the discipline to sculpt clarity out of chaos.",
    actionLabel: "Enter Origin & Philosophy",
  },
  {
    id: "forge",
    chapter: "II · ATTENTION",
    chapterIndex: 2,
    title: "The Attention Cathedral",
    subtitle: "Systems · RAG · Distributed Engines",
    position: [68, 0, -34],
    cameraOffset: [-15, 9.2, 16],
    lookAtOffset: [0, 4.2, 0],
    color: "#e4b269",
    accentHex: 0xe4b269,
    secondaryHex: 0xe85a3c,
    whisper:
      "Ribbons of multi-head attention arc above four kinetic engines — retrieval runtimes, lock-free queues, eval looms, and edge gateways.",
    loreQuote:
      "A notebook demo is only the first denoising step. Turning stochastic models into calm, measured production architecture is the art.",
    actionLabel: "Inspect Systems & Architectures",
  },
  {
    id: "constellation",
    chapter: "III · EMBEDDINGS",
    chapterIndex: 3,
    title: "The Embedding Archipelago",
    subtitle: "Languages · Storage · AI Tooling",
    position: [-72, 0, -28],
    cameraOffset: [15.5, 9.0, 15.5],
    lookAtOffset: [0, 4.4, 0],
    color: "#4b7cf5",
    accentHex: 0x4b7cf5,
    secondaryHex: 0x67b7a4,
    whisper:
      "A suspended astrolabe of vectors, databases, and runtimes — clustered by proximity, load physics, and craft.",
    loreQuote:
      "Choose battle-tested foundations until workload physics genuinely demand an exotic manifold.",
    actionLabel: "Explore Tech Archipelago",
  },
  {
    id: "chronicle",
    chapter: "IV · STRATA",
    chapterIndex: 4,
    title: "The Latent Strata",
    subtitle: "Experience · Production Git Log",
    position: [-58, 0, 56],
    cameraOffset: [14.5, 8.6, 13.5],
    lookAtOffset: [0, 4.5, 0],
    color: "#d99152",
    accentHex: 0xd99152,
    secondaryHex: 0xf4ede2,
    whisper:
      "Carved basalt monoliths striated with glowing sediment — years of latency wins, migrations, and systems kept breathing.",
    loreQuote:
      "The truest engineering stories don't live in slide decks; they are etched into production traces and git strata.",
    actionLabel: "Read Engineering Strata",
  },
  {
    id: "obelisk",
    chapter: "V · APERTURE",
    chapterIndex: 5,
    title: "The Prompt Aperture",
    subtitle: "Live Shell · Direct Forward Pass",
    position: [62, 0, 54],
    cameraOffset: [-14.5, 7.8, 13.5],
    lookAtOffset: [0, 3.8, 0],
    color: "#67b7a4",
    accentHex: 0x67b7a4,
    secondaryHex: 0xe4b269,
    whisper:
      "A split monolith framing a living diffusion field. Step through if you prefer speaking directly to the engine.",
    loreQuote:
      "A good interface gets out of the way — send a crisp prompt, receive an honest trace.",
    actionLabel: "Open Direct Shell",
  },
  {
    id: "beacon",
    chapter: "VI · HORIZON",
    chapterIndex: 6,
    title: "The Eclipse Gate",
    subtitle: "Contact · Open Signal",
    position: [0, 0, -112],
    cameraOffset: [0, 10.5, 22],
    lookAtOffset: [0, 6.2, 0],
    color: "#f4c88c",
    accentHex: 0xf4c88c,
    secondaryHex: 0xe85a3c,
    whisper:
      "Past the northern dunes stands a quiet Turrell-like aperture beneath an eclipsed sky. You wandered all the way here — send a signal back.",
    loreQuote:
      "Every unforgettable collaboration starts with a single resonance across the quiet.",
    actionLabel: "Transmit a Signal",
  },
];

export const MEMORY_SHARDS: MemoryShard[] = [
  {
    id: "shard-boring-tech",
    code: "LATENT_01",
    title: "On Boring Foundations",
    region: "Western Ridges",
    position: [-106, 0, 14],
    color: "#4b7cf5",
    accentHex: 0x4b7cf5,
    hint: "Drifting beyond the western ridge into the blue mist...",
    body: "You left the charted trails behind. Good instinct — that is where real engineering insight hides too. My favorite production stack still begins with PostgreSQL, Redis, and clean module boundaries. Cleverness belongs in the problem you solve, never in gratuitous complexity.",
  },
  {
    id: "shard-ai-rigor",
    code: "LATENT_02",
    title: "Denoising Stochastic Systems",
    region: "Eastern Noise Dunes",
    position: [112, 0, 10],
    color: "#e85a3c",
    accentHex: 0xe85a3c,
    hint: "Resonating softly inside the eastern noise dunes...",
    body: "Image models and LLMs start in pure Gaussian noise and converge toward meaning step by step. Production AI engineering is the same craft: hybrid retrieval, strict schemas, semantic caches, distributed traces, and CI-gated evals turning probability into reliability.",
  },
  {
    id: "shard-3am-rule",
    code: "LATENT_03",
    title: "The 3 AM Kindness",
    region: "Northwest Canyon",
    position: [-54, 0, -86],
    color: "#e4b269",
    accentHex: 0xe4b269,
    hint: "Echoing inside the silent northern gorge...",
    body: "Before shipping any distributed worker or gateway, I ask one question: if this wakes someone at 3 AM, can they read the story in ninety seconds? Idempotency keys, structured traces, and humane error messages are acts of craft.",
  },
  {
    id: "shard-craft",
    code: "LATENT_04",
    title: "Latency as Aesthetic",
    region: "Northeast Uplands",
    position: [56, 0, -88],
    color: "#67b7a4",
    accentHex: 0x67b7a4,
    hint: "Humming across the high dunes north of the Attention Cathedral...",
    body: "Speed is an aesthetic material. Whether it is a p99 Postgres query under 40ms or a streaming interface that answers on the very first frame, people feel the care you put into the unseen milliseconds.",
  },
  {
    id: "shard-backward",
    code: "LATENT_05",
    title: "The Southward Drift",
    region: "Uncharted Southern Void",
    position: [6, 0, 126],
    color: "#f27d63",
    accentHex: 0xf27d63,
    hint: "You turned away from every light and flew straight into the dark behind arrival.",
    body: "Almost everyone flies straight toward the brightest monument. You chose curiosity over direction and drifted deep into the quiet void behind spawn. Atmospheric resonance attuned — shift freely between volcanic Cinnabar, Chalk & Klein gallery daylight, and Nocturne indigo below or from the top bar.",
    unlocksPalette: "alabaster",
  },
  {
    id: "shard-hallucination",
    code: "LATENT_06",
    title: "Beautiful Hallucinations",
    region: "Far Northwest Abyss",
    position: [-144, 0, -108],
    color: "#d9c066",
    accentHex: 0xd9c066,
    hint: "Beyond radar range, where the landscape forgets its own contours...",
    body: "In generative models, temperature is the dial between obedience and invention. Too cold and everything is cliché; too hot and structure dissolves. Great engineering and great art both live right on that knife-edge.",
  },
  {
    id: "shard-attention",
    code: "LATENT_07",
    title: "What Attention Actually Means",
    region: "Far Eastern Frontier",
    position: [152, 0, -96],
    color: "#9bc9dd",
    accentHex: 0x9bc9dd,
    hint: "A solitary filament shivering at the far eastern edge of memory...",
    body: "Attention is simply deciding which distant fragments belong together. Most breakthroughs in software happen the same way — connecting a database primitive, a visual metaphor, and a human workflow nobody thought to pair.",
  },
  {
    id: "shard-eclipse",
    code: "LATENT_08",
    title: "Past the Eclipse",
    region: "Beyond the Northern Gate",
    position: [-12, 0, -172],
    color: "#f4ede2",
    accentHex: 0xf4ede2,
    hint: "You flew right past the final chapter into pure uncharted horizon...",
    body: "There are no more chapters out here — only wind, contour lines, and latent light. If you came this far just to see what lives past the edge of a portfolio, we would probably enjoy building something ambitious together.",
  },
];

export const STORY_SEQUENCE: LandmarkId[] = [
  "core",
  "forge",
  "constellation",
  "chronicle",
  "obelisk",
  "beacon",
];

/**
 * Deterministic procedural topography shared across terrain mesh,
 * monument grounding, wilderness ruins, and probe terrain-following.
 */
export function getTerrainHeight(x: number, z: number): number {
  // Multi-frequency sculptural dune & canyon synthesis
  const dune1 = Math.sin(x * 0.022 + 0.4) * Math.cos(z * 0.019 - 0.3) * 6.8;
  const dune2 = Math.sin((x * 0.7 + z * 0.6) * 0.036) * 3.6;
  const ridge = Math.abs(Math.sin(x * 0.014 - z * 0.017)) * 5.2 - 1.8;
  const ripple = Math.cos(x * 0.075 - z * 0.068) * 0.85;

  const dist = Math.hypot(x, z);
  // Sweeping grandeur rises as you travel further into the wilderness
  const wildernessAmp = 0.42 + Math.min(dist / 135, 1.55) * 0.95;
  let h = (dune1 + dune2 + ridge + ripple) * wildernessAmp;

  // Gently flatten calm amphitheater basins around each main sanctuary
  for (const lm of WORLD_LANDMARKS) {
    const d = Math.hypot(x - lm.position[0], z - lm.position[2]);
    // Give the central Latent Core a slightly wider flat plaza for the chessboard courtyard
    const inner = lm.id === "core" ? 19.6 : 8.5;
    const outer = lm.id === "core" ? 32 : 24;
    if (d < outer) {
      const t = Math.max(0, Math.min(1, (d - inner) / (outer - inner)));
      const smooth = t * t * (3 - 2 * t);
      h *= smooth;
    }
  }

  // Calm gentle runway around spawn arrival point (0, 38)
  const spawnDist = Math.hypot(x, z - 38);
  if (spawnDist < 18) {
    const t = Math.max(0, Math.min(1, (spawnDist - 6) / 12));
    const smooth = t * t * (3 - 2 * t);
    h = h * smooth + 0.5 * (1 - smooth);
  }

  return h;
}
