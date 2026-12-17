import { TEMPLATES, type CardDraft, type TemplateSlug } from "./cards";

export type SceneImpulse = { id: number; kind: "paper" | "cover" | "inspire" };

export type SceneProps = {
  draft: CardDraft;
  mode: "gallery" | "editor" | "pack" | "letter";
  open?: boolean;
  onToggle?: () => void;
  onPageClick?: (side: "left" | "right") => void;
  onTemplateSelect?: (slug: TemplateSlug) => void;
  envelope?: "none" | "packing" | "unsealed" | "sealed" | "breaking" | "opened";
  sealProgress?: number;
  onReady?: () => void;
  onStickerSelect?: (id: string) => void;
  onStickerMove?: (id: string, x: number, y: number) => void;
  onStickerCommit?: () => void;
  selectedSticker?: string | null;
  draggingSticker?: string | null;
  impulse?: SceneImpulse | null;
  focusMessage?: boolean;
  onViewReset?: () => void;
  className?: string;
};

export const FALLBACK_TIMINGS = { packing: 2600, breaking: 2400 } as const;
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 2.4;

type Slot = { x: number; z: number; y: number; pitch: number; yaw: number; roll: number; scale: number };

// Orthographic Z separation guarantees the active card never clips rear cards even at max yaw, mid-flip, or during template switches.
// 7-template symmetrical 5-card fan (indices 3 & 4 tuck invisibly behind the center stack and glide smoothly into view on scroll).
export const GALLERY_SLOTS: readonly Slot[] = [
  { x: .04, z: 2.8, y: .04, pitch: .057, yaw: -.078, roll: -.025, scale: 1 },
  { x: 1.68, z: -1.6, y: .045, pitch: .052, yaw: -.31, roll: -.15, scale: .84 },
  { x: 2.68, z: -3.9, y: -.135, pitch: .08, yaw: -.52, roll: -.28, scale: .72 },
  { x: .95, z: -5.8, y: -.24, pitch: .085, yaw: -.22, roll: -.12, scale: .60 },
  { x: -.95, z: -5.8, y: -.24, pitch: .085, yaw: .22, roll: .12, scale: .60 },
  { x: -2.68, z: -3.9, y: -.135, pitch: .08, yaw: .52, roll: .28, scale: .72 },
  { x: -1.65, z: -1.6, y: .055, pitch: .052, yaw: .31, roll: .164, scale: .83 },
];

export function isGallerySlotHidden(offset: number) {
  return offset === 3 || offset === 4;
}

export function galleryOffset(slug: TemplateSlug, selected: TemplateSlug) {
  const active = TEMPLATES.findIndex((item) => item.slug === selected);
  const current = TEMPLATES.findIndex((item) => item.slug === slug);
  return (current - active + TEMPLATES.length) % TEMPLATES.length;
}

export type SceneHit = { slug?: TemplateSlug; sticker?: string; area?: "left" | "right" | "cover"; x?: number; y?: number };

// Only send drawing state to the renderer. DOM callbacks, audio and the
// user's external music URL all stay on the page.
export type ModelDraft = Pick<CardDraft, "template" | "paper" | "wax" | "stickers">;
export type SceneState = Pick<SceneProps, "mode" | "open" | "envelope" | "sealProgress" | "selectedSticker" | "draggingSticker" | "impulse" | "focusMessage"> & { draft: ModelDraft };
export type PrintLayer = "preview" | "base" | "relief" | "left" | "right";
export type SceneCommand =
  | { type: "state"; props: SceneState }
  | { type: "viewport"; width: number; height: number; ratio: number; visible: boolean; reduced: boolean }
  | { type: "print"; slug: TemplateSlug; layer: PrintLayer; images: (ImageBitmap | HTMLCanvasElement)[] }
  | { type: "rotate" | "fling" | "pan" | "gyro"; x: number; y: number }
  | { type: "zoomTo" | "zoomBy"; value: number }
  | { type: "reset" };

// Orthographic projection is affine. Three screen-space vectors are enough
// to hit-test a page without waiting for a render or raycasting its relief.
export type PageProjection = {
  slug: TemplateSlug;
  side: "cover" | "left" | "right";
  x: number; y: number; z: number;
  ux: number; uy: number; uz: number;
  vx: number; vy: number; vz: number;
};

export type SceneEvent =
  | { type: "frame"; pages: PageProjection[]; slug: TemplateSlug; open: boolean; envelope: SceneProps["envelope"] }
  | { type: "zoom"; value: number }
  | { type: "wax"; x: number; y: number }
  | { type: "complete"; phase: "packing" | "breaking" }
  | { type: "failed" };

export type SceneInit = { type: "init"; canvas: OffscreenCanvas; props: SceneState };
