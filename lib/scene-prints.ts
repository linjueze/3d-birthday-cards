import { getInsideImage, insideArt, loadCoverArt, loadCoverBase, loadCoverPreview, loadInsideArt, loadInsidePreview, pageTextKey } from "./art";
import { TEMPLATES, type TemplateSlug } from "./cards";
import { galleryOffset, isGallerySlotHidden, type PrintLayer, type SceneProps } from "./scene-layout";

export function createPrints(
  read: () => SceneProps,
  deliver: (slug: TemplateSlug, layer: PrintLayer, sheets: HTMLCanvasElement[]) => void,
) {
  const previews = new Set<TemplateSlug>();
  const details = new Set<TemplateSlug>();
  let active = true;
  let lastTemplate: TemplateSlug | undefined;
  let lastOpen: boolean | undefined;
  let sideTimer: number | undefined;
  let pageFrame: number | undefined;
  let leftKey = "", rightKey = "";
  let lastVignette: HTMLCanvasElement | undefined;

  function preview(slug: TemplateSlug) {
    if (previews.has(slug)) return;
    previews.add(slug);
    void loadCoverPreview(slug).then((image) => {
      if (active && image) deliver(slug, "preview", [image]);
    });
  }

  function detail(slug: TemplateSlug, priority: "high" | "low") {
    if (details.has(slug)) return;
    details.add(slug);
    let baseSent = false;
    void loadCoverBase(slug, priority).then((base) => {
      if (active && base) {
        baseSent = true;
        deliver(slug, "base", [base]);
      }
    });
    void loadCoverArt(slug, priority).then(({ base, illustration, foil, height }) => {
      if (!active) return;
      if (!baseSent) deliver(slug, "base", [base]);
      if (slug === "teddy-birthday") deliver(slug, "relief", [illustration, foil, height, base]);
      else deliver(slug, "relief", [illustration, foil, height]);
    });
  }

  // Keep the full-quality center print ahead of decorative layers on the sides.
  function scheduleSides() {
    window.clearTimeout(sideTimer);
    const { mode, draft, open } = read();
    if (mode !== "gallery" || open || document.hidden) return;
    const nearby = TEMPLATES.filter(({ slug }) => {
      const offset = galleryOffset(slug, draft.template);
      return offset && !isGallerySlotHidden(offset);
    });
    for (const { slug } of nearby) preview(slug);
    const offsets = [1, 6, 2, 5];
    const advance = () => {
      if (!active || document.hidden || read().open) return;
      const offset = offsets.shift();
      const side = nearby.find(({ slug }) => galleryOffset(slug, draft.template) === offset);
      if (side) detail(side.slug, "low");
      if (offsets.length) sideTimer = window.setTimeout(advance, 650);
    };
    sideTimer = window.setTimeout(advance, 950);
  }

  // Canvas text runs here so both renderers use precisely the document's fonts.
  // Never repaint on sticker drag, camera motion, or edits to the other page.
  function paintPages() {
    pageFrame = undefined;
    const { draft, open } = read();
    if (!active || !open) return;
    const { template } = draft;
    const vignette = getInsideImage(template);
    const left = pageTextKey(draft, "left");
    if (left !== leftKey || vignette !== lastVignette) {
      leftKey = left;
      lastVignette = vignette;
      deliver(template, "left", [insideArt(draft, "left", false, false)]);
    }
    const right = pageTextKey(draft, "right");
    if (right !== rightKey) {
      rightKey = right;
      deliver(template, "right", [insideArt(draft, "right", false)]);
    }
  }

  function queuePaint() {
    if (active && read().open && pageFrame === undefined) pageFrame = requestAnimationFrame(paintPages);
  }

  function refreshText() {
    leftKey = rightKey = "";
    queuePaint();
  }

  document.fonts?.addEventListener("loadingdone", refreshText);
  document.addEventListener("visibilitychange", scheduleSides);

  function sync() {
    const { draft, open } = read();
    const slug = draft.template;
    if (lastTemplate !== slug) {
      preview(slug);
      detail(slug, "high");
      void loadInsidePreview(slug).then(queuePaint);
      void loadInsideArt(slug).then(queuePaint);
    }
    if (lastTemplate !== slug || lastOpen !== open) scheduleSides();
    lastOpen = open;
    lastTemplate = slug;
    queuePaint();
  }

  function destroy() {
    active = false;
    window.clearTimeout(sideTimer);
    if (pageFrame !== undefined) cancelAnimationFrame(pageFrame);
    document.fonts?.removeEventListener("loadingdone", refreshText);
    document.removeEventListener("visibilitychange", scheduleSides);
  }
  return { sync, destroy };
}
