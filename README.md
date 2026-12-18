# Estifanos — Latent Atelier & Systems Portfolio

Interactive 3D portfolio built with **Next.js (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Three.js** with custom GLSL shaders, paired with a full **Reader Mode** (`?mode=reader`) and a live Web Audio ambient soundscape.

## Features

- **3D Latent Drift World**: Six architectural sanctuaries (Origin, Attention Cathedral, Embedding Archipelago, Latent Strata, Prompt Aperture, Eclipse Gate), 32 procedural wilderness ruins, 14 autonomous ribbon spirits, and 8 hidden memory echoes.
- **Custom GLSL Shaders**: Painterly atmospheric sky dome, diffusion-denoising topographic terrain with resonance sonar waves, curl-noise morphing sculptures, GPU-animated dust spores & denoising swarm, and volumetric aurora curtains.
- **Reader Mode (`?mode=reader`)**: Accessible, theme-unified editorial portfolio view with interactive terminal, filterable architecture case studies, experience git log, and direct contact form — also acts as an automatic WebGL fallback.
- **Contact API (`/api/contact`)**: Validated POST handler with rate limiting, honeypot spam protection, and optional Resend email delivery.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (or [http://localhost:3000/?mode=reader](http://localhost:3000/?mode=reader) for Reader Mode).

## Customization

Edit [`src/data/portfolio.ts`](src/data/portfolio.ts) to update your identity, projects, tech stack, experience, and social links. The 3D world layout, palettes, and hidden memory echoes live in [`src/data/world.ts`](src/data/world.ts).

### Environment Variables (Optional)

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical site URL used for Open Graph, `robots.txt`, and `sitemap.xml` |
| `RESEND_API_KEY` | Resend API key for live email delivery via `POST /api/contact` |
| `CONTACT_TO_EMAIL` | Destination inbox for contact form messages |
| `CONTACT_FROM_EMAIL` | Verified sender address for Resend (defaults to `Portfolio <onboarding@resend.dev>`) |

## Scripts

- `npm run dev` — Start development server
- `npm run build` — Production build
- `npm run start` — Start production server
- `npm run lint` — Run ESLint
- `npx tsc --noEmit` — TypeScript type check
