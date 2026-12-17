<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project Notes (`3d-birthday-cards`)

- **Static Export**: Built as a zero-backend static site (`output: "export"`) deployed to GitHub Pages under `/3d-birthday-cards`. Always pass `NEXT_PUBLIC_BASE_PATH=/3d-birthday-cards` when verifying production builds (`npm run build`).
- **7 Bespoke 3D Themes**: `candlelight-cake`, `starry-wish`, `bloom-garden`, `confetti-atelier`, `sakura-mail`, `teddy-birthday`, `atelier-tea`. Each theme provides PBR cover maps (`base.webp`, `relief.webp`, `foil.webp`, `height.webp`), transparent RGBA `inside.webp` (for cross-browser/WeChat compatibility without `multiply` blend mode), inline previews in `lib/cover-previews.ts`, and bespoke living FX in `lib/scene-fx.ts`.
- **Sculpted Relief & PBR Asset Hygiene**:
  - `lib/cover-relief.ts` builds procedural `144×192` sculpted cover meshes and volume domes for `sakura-mail`, `teddy-birthday`, and `atelier-tea` (plus `balloonFoil` gold-leaf compositing).
  - `lib/scene-model.ts` masks bas-relief displacement/AO strictly by `relief.webp` alpha, uses metal-scoped studio IBL for `foil.webp` & gilded edges, and isolates `paper: "kraft"` tinting to interior pages & card backing (never tinting the front cover).
  - Whenever any `public/assets/cards/<slug>/*.webp` changes, bump `COVER_BASE_VERSION` or `COVER_LAYER_VERSION` in `lib/art.ts` and resync `lib/cover-previews.ts` if `base.webp` changes. The homepage preloads the visible `INITIAL_FAN` covers directly from `COVER_MANIFEST` in `app/page.tsx`.
- **Studio Web Audio Engine (`lib/sfx.ts`)**: Singleton `AudioContext` with a soft-knee master `DynamicsCompressorNode`, procedural 340ms stereo room reverb, pre-generated white/pink noise buffers, Gilded Harp Gliss open/close foley, Magnetic Clasp switch foley, continuous wax-seal press acoustics, and built-in/custom music-box synthesis.
- **Brand Mark & Wax Seals**: Unified Wax Seal Flame SVG in `app/icon.svg` and `components/Shared.tsx`. Sculpted 3D wax seals (`rose`, `gold`, `sage`, `cream`) share unified vector motif icons across desktop/mobile (`components/Thumbnails.tsx` & `lib/scene-model.ts`).
- **Short Links & Local Preview (`lib/share-codec.ts`)**: Binary v3 (`4.`/`5.`) supports up to 16 templates while preserving full backward compatibility with legacy v2 (`2.`/`3.`) and v1 JSON (`z.`/`u.`) tokens. Scheduled letters saved in the browser's local outbox (`isLocalLetter`) support sender-only preview via `#preview=1` without altering the unlock time.
