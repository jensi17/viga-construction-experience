# VIGA Construction Group — immersive 3D scroll experience

An independent creative-development concept: a scroll-driven, real-time 3D website for a **fictional** construction company. VIGA is not a real client and nothing on the site is a real company claim — it exists to explore how a heavy-industry brand can be told as a short, cinematic story.

Designed & developed by **Jenshi Ghori**.

![Hero](docs/screenshots/01-hero.jpg)

## The story in four chapters

| # | Chapter | What happens |
|---|---------|--------------|
| 01 | **Engineering built to last** | Logo reveal → a tower crane lifts a steel I-beam out of the VIGA monument. Rope length interpolates with scroll, the hook swings (`sin(t·2)·0.03`), the camera follows the load. |
| 02 | **Heavy logistics & lifting** | A branded truck crosses the yard (wheel rotation = distance ÷ radius), a wheel loader works the stockyard, then the camera enters the container through its open rear doors. |
| 03 | **From foundation to landmark** | A 15-storey tower grows through five stages on a fixed camera. The day counter follows `day = round(1 + progress·639)` — an *illustrative* demonstration timeline. |
| 04 | **Explore the structure** | Hover any of the 15 floors (orange highlight + projected "LEVEL nn" label), click or tap to fly into it, explore the interior, exit with the button or `Esc`. |

| | |
|---|---|
| ![Crane](docs/screenshots/02-crane-beam.jpg) | ![Truck](docs/screenshots/03-truck.jpg) |
| ![Loader](docs/screenshots/04-wheel-loader.jpg) | ![Build](docs/screenshots/05-construction-timelapse.jpg) |
| ![Floors](docs/screenshots/06-floor-selector.jpg) | ![Interior](docs/screenshots/07-interior.jpg) |

## Tech stack

- **Next.js 16** (App Router) · **React 19** · **TypeScript** · **Tailwind CSS v4**
- **Three.js** via **React Three Fiber** and **drei** — every model is procedural geometry (no external 3D assets, no stock photos)
- **GSAP + ScrollTrigger** — scroll choreography; **Lenis** — smooth scrolling (synced to the GSAP ticker)
- **MongoDB** (official driver) and **Resend** — server-side only, in `src/app/api/contact` and `src/lib`
- **Motion** (`motion/react`) — UI animation only (nav, menus, form feedback)

Design rule: one library per property. GSAP/ScrollTrigger write scroll progress into a mutable store; the 3D scene and HUD read it every frame; Motion never touches 3D or scroll values.

## Architecture

```
src/
  lib/            store (scroll story state), content (all editable copy), floor flow, demo mode
  three/          World (single fixed Canvas), CameraRig, Crane, SiteStage, Truck,
                  LoaderStage, BuildingStage, Interior, materials, textures
  components/     Experience (orchestrator), Chrome (nav, intro, progress), Content (about, contact, footer),
                  hud/ (per-chapter overlays)
```

- One WebGL context behind the DOM; scenes are stages at different world origins and only the active one is visible.
- The navbar is mounted once, outside every scene, so pinning and transitions can never hide it.
- The intro is a short logo reveal. It leaves as soon as the 3D world has genuinely compiled — there is no fake percentage or timer. A hairline progress bar appears only if real loading takes more than ~2.5 s.
- WebGL unavailable → a static fallback. `prefers-reduced-motion` → smooth scrolling is disabled and entrance animations are completed immediately.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

Requires Node 20+.

## Contact form & backend

The form posts to `/api/contact` (Next.js route handler) which validates server-side, rate-limits (persistent, MongoDB-backed), stores the inquiry in **MongoDB Atlas** and notifies the owner through **Resend**. A retry of the same submission never creates a duplicate record or a second email. The email address shown on the page opens Gmail compose (with a `mailto:` fallback) and works independently of the backend.

Setup, environment variables, Atlas/Resend/Vercel instructions: [docs/BACKEND.md](docs/BACKEND.md). Copy `.env.example` to `.env.local` — never commit it.

## Customising

All copy, navigation targets, milestones and contact details live in [`src/lib/content.ts`](src/lib/content.ts). Colours are CSS variables in `src/app/globals.css`:
`#111214` charcoal · `#1C1E20` industrial · `#F2F0E9` concrete · `#FF6A00` safety orange.

## Deploying (Vercel)

The project is a standard Next.js app, so importing the repository into Vercel works with the default settings. No environment variables are required.

## Known limitations

- Mobile keeps the full 3D scene (camera is re-framed for portrait); a lighter mobile scene is future work.
- The truck → loader change is a short fade, not a continuous camera move.
- Not yet profiled on low-end GPUs.

## Licence

Source code © Jenshi Ghori. VIGA is a fictional brand; all names, projects and figures are placeholders.
