import { STICKER_BASE_SIZE } from "./art";
import { createPrints } from "./scene-prints";
import type { PageProjection, SceneCommand, SceneEvent, SceneHit, SceneInit, SceneProps, SceneState } from "./scene-layout";
import type { createRenderer } from "./scene-renderer";

function drawingState(props: SceneProps): SceneState {
  const { mode, open, envelope, sealProgress, selectedSticker, draggingSticker, impulse, focusMessage } = props;
  const { template, paper, wax, stickers } = props.draft;
  const draft = { template, paper, wax, stickers };
  return { mode, draft, open, envelope, sealProgress, selectedSticker, draggingSticker, impulse, focusMessage };
}

function onPaper(page: PageProjection, x: number, y: number) {
  const { ux, uy, vx, vy } = page;
  const determinant = ux * vy - uy * vx;
  if (Math.abs(determinant) < .001) return;
  const dx = x - page.x, dy = y - page.y;
  const u = (dx * vy - dy * vx) / determinant;
  const v = (dy * ux - dx * uy) / determinant;
  return { x: .5 + u, y: .5 + v, z: page.z + page.uz * u + page.vz * v };
}

export function createStage(
  host: HTMLDivElement,
  read: () => SceneProps,
  available: (available: boolean) => void,
  onZoomChange: (zoom: number) => void,
  onWaxAnchor: (xPct: number, yPct: number) => void,
) {
  let disposed = false;
  let ready = false;
  let inViewport = true;
  let baseBeta: number | null = null;
  let worker: Worker | undefined;
  let local: ReturnType<typeof createRenderer> | undefined;
  let prints: ReturnType<typeof createPrints> | undefined;
  let pages: PageProjection[] = [];
  let waxAnchor: { x: number; y: number } | undefined;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = () => {
    const el = document.createElement("canvas");
    el.style.cssText = "display:block;width:100%;height:100%;pointer-events:none;visibility:hidden";
    el.setAttribute("aria-hidden", "true");
    host.replaceChildren(el);
    return el;
  };
  let surface = canvas();

  function send(command: SceneCommand) {
    if (disposed) return;
    if (worker) worker.postMessage(command);
    else local?.receive(command);
  }

  function setViewport() {
    const { width, height } = host.getBoundingClientRect();
    send({ type: "viewport", width: Math.floor(width), height: Math.floor(height),
      ratio: Math.min(window.devicePixelRatio || 1, 2), visible: inViewport && !document.hidden, reduced: reduced.matches });
  }

  const resize = new ResizeObserver(setViewport);
  resize.observe(host);
  const intersection = new IntersectionObserver(([entry]) => {
    if (inViewport === entry.isIntersecting) return;
    inViewport = entry.isIntersecting;
    setViewport();
  });
  intersection.observe(host);
  document.addEventListener("visibilitychange", setViewport);
  reduced.addEventListener("change", setViewport);

  function orientation(event: DeviceOrientationEvent) {
    if (reduced.matches || !inViewport || document.hidden || event.beta === null || event.gamma === null) return;
    const phase = read().envelope;
    if (phase && phase !== "none" && phase !== "opened") return;
    baseBeta ??= Math.max(15, Math.min(75, event.beta));
    const clamp = (value: number) => Math.max(-1, Math.min(1, value));
    send({ type: "gyro", x: clamp(event.gamma / 36) * .15, y: clamp((event.beta - baseBeta) / 36) * .11 });
  }
  window.addEventListener("deviceorientation", orientation, { passive: true });

  function receive(event: SceneEvent) {
    if (disposed) return;
    const props = read();
    switch (event.type) {
      case "frame":
        pages = event.pages;
        if (ready || event.slug !== props.draft.template || event.open !== !!props.open || event.envelope !== props.envelope) break;
        // A CSS extraction already in flight must finish once, without a second animation.
        if (props.envelope === "packing" || props.envelope === "breaking") break;
        ready = true;
        surface.style.visibility = "visible";
        surface.dataset.engine = worker ? "three-worker" : "three";
        if (waxAnchor) onWaxAnchor(waxAnchor.x, waxAnchor.y);
        available(true);
        break;
      case "complete":
        if (ready && props.envelope === event.phase) props.onReady?.();
        break;
      case "zoom": onZoomChange(event.value); break;
      case "wax":
        waxAnchor = event;
        if (ready) onWaxAnchor(event.x, event.y);
        break;
      case "failed": fallback(); break;
    }
  }

  let last = read();
  function sync() {
    const props = read();
    if (props.mode !== last.mode || props.envelope !== last.envelope ||
      props.open !== last.open || props.sealProgress !== last.sealProgress ||
      props.focusMessage !== last.focusMessage || props.impulse !== last.impulse ||
      props.selectedSticker !== last.selectedSticker || props.draggingSticker !== last.draggingSticker ||
      props.draft.template !== last.draft.template || props.draft.paper !== last.draft.paper ||
      props.draft.wax !== last.draft.wax || props.draft.stickers !== last.draft.stickers) {
      send({ type: "state", props: drawingState(props) });
    }
    if (props.draft !== last.draft || props.open !== last.open) prints?.sync();
    last = props;
  }

  function connect() {
    const target = worker;
    const revisions = new Map<string, number>();
    prints = createPrints(read, (slug, layer, sheets) => {
      if (!target) {
        send({ type: "print", slug, layer, images: sheets });
        return;
      }
      const key = slug + layer;
      const version = (revisions.get(key) ?? 0) + 1;
      revisions.set(key, version);
      void Promise.all(sheets.map((sheet) => createImageBitmap(sheet))).then((images) => {
        if (disposed || target !== worker || version !== revisions.get(key)) {
          images.forEach((image) => image.close());
          return;
        }
        target.postMessage({ type: "print", slug, layer, images } satisfies SceneCommand, images);
      }).catch(() => { if (worker === target) fallback(); });
    });
    setViewport();
    prints.sync();
  }

  function stopRenderer() {
    prints?.destroy();
    prints = undefined;
    worker?.terminate();
    worker = undefined;
    local?.destroy();
    local = undefined;
    surface.remove();
  }

  function fallback() {
    if (disposed) return;
    const retryOnPage = Boolean(worker);
    stopRenderer();
    ready = false;
    available(false);
    if (retryOnPage) {
      surface = canvas();
      void startOnPage();
    }
  }

  async function startOnPage() {
    try {
      const { createRenderer } = await import("./scene-renderer");
      if (disposed) return;
      local = createRenderer(surface, drawingState(read()), receive);
      // Give pending taps a turn between WebGL context setup and texture work.
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      if (disposed || !local) return;
      connect();
    } catch {
      if (!disposed) fallback();
    }
  }

  if (typeof Worker !== "undefined" && typeof createImageBitmap === "function" && surface.transferControlToOffscreen) {
    try {
      const target = new Worker(new URL("./scene-worker.ts", import.meta.url));
      worker = target;
      target.onmessage = ({ data }: MessageEvent<SceneEvent>) => {
        if (worker === target) receive(data);
      };
      target.onerror = (event) => {
        event.preventDefault();
        if (worker === target) fallback();
      };
      target.onmessageerror = () => { if (worker === target) fallback(); };
      const offscreen = surface.transferControlToOffscreen();
      target.postMessage({ type: "init", canvas: offscreen, props: drawingState(read()) } satisfies SceneInit, [offscreen]);
      connect();
    } catch {
      if (worker) fallback();
      else void startOnPage();
    }
  } else void startOnPage();

  function paperPoint(clientX: number, clientY: number) {
    const plane = pages.find((p) => p.slug === read().draft.template && p.side === "right");
    if (!plane) return;
    const bounds = host.getBoundingClientRect();
    return onPaper(plane, clientX - bounds.left, clientY - bounds.top);
  }

  function hit(clientX: number, clientY: number): SceneHit {
    const props = read();
    if (props.envelope && props.envelope !== "none" && props.envelope !== "opened") return {};
    const { left, top } = host.getBoundingClientRect();
    let front = -Infinity;
    let result: SceneHit = {};
    for (const page of pages) {
      const point = onPaper(page, clientX - left, clientY - top);
      if (!point || point.z <= front || point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) continue;
      front = point.z;
      result = { slug: page.slug, area: page.side };
      if (page.side === "right" && props.open && props.mode === "editor") {
        const sticker = [...props.draft.stickers].reverse().find((item) => {
          const radius = STICKER_BASE_SIZE / 2 * item.scale;
          return Math.abs(item.x - point.x) <= radius && Math.abs(item.y - point.y) <= radius * .75;
        });
        if (sticker) result = { ...result, sticker: sticker.id, x: point.x - sticker.x, y: point.y - sticker.y };
      }
    }
    return result;
  }

  function destroy() {
    disposed = true;
    resize.disconnect();
    intersection.disconnect();
    document.removeEventListener("visibilitychange", setViewport);
    reduced.removeEventListener("change", setViewport);
    window.removeEventListener("deviceorientation", orientation);
    stopRenderer();
  }

  return {
    sync, destroy, hit, paperPoint,
    rotate: (x: number, y: number) => send({ type: "rotate", x, y }),
    fling: (x: number, y: number) => send({ type: "fling", x, y }),
    pan: (x: number, y: number) => send({ type: "pan", x, y }),
    zoomTo: (value: number) => send({ type: "zoomTo", value }),
    zoomBy: (value: number) => send({ type: "zoomBy", value }),
    resetView: () => send({ type: "reset" }),
  };
}

export type SceneStage = ReturnType<typeof createStage>;
