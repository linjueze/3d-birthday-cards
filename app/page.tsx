import Gallery from "@/components/Gallery";
import { COVER_MANIFEST } from "@/lib/art";

// A static export can paint well before React is ready on a slow connection.
// Keep one early action per control. Ordinary links retain native navigation.
const earlyActions = `
(() => {
  const actions = new Map();
  function remember(event) {
    const gallery = event.target.closest?.(".gallery-shell:not([data-interactive])");
    if (!gallery) return;
    const link = event.target.closest(".dock-create");
    const selected = actions.get("cover");
    if (link && selected && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      const url = new URL(link.href);
      url.searchParams.set("template", selected.dataset.template);
      event.preventDefault();
      event.stopPropagation();
      location.assign(url);
      return;
    }
    let button = event.target.closest("button, [role=button]");
    if (!button) return;
    event.stopPropagation();
    if (button.matches("[role=button]")) {
      const slug = event.target.closest("[data-scene-card]")?.dataset.sceneCard;
      button = !slug || slug === gallery.dataset.theme ? gallery.querySelector(".dock-open")
        : Array.from(gallery.querySelectorAll(".swatch")).find(el => el.dataset.template === slug);
    } else if (button.matches(".gallery-arrow")) {
      const cards = Array.from(gallery.querySelectorAll(".swatch"));
      const index = selected ? cards.indexOf(selected) : 0;
      button = cards[(index + Number(button.dataset.step) + cards.length) % cards.length];
    }
    if (!button) return;
    const action = button.matches(".swatch") ? "cover" : button;
    actions.set(action, button);
    button.focus({preventScroll: true});
  }
  document.addEventListener("click", remember, true);
  document.addEventListener("gallery:ready", () => {
    document.removeEventListener("click", remember, true);
    const cover = actions.get("cover");
    if (cover?.isConnected) cover.click();
    // Let React commit the chosen design before a queued demo reads it.
    queueMicrotask(() => {
      for (const button of actions.values()) if (button !== cover && button.isConnected) button.click();
    });
  }, {once:true});
})();`;

export default function Home() {
  return (
    <>
      <link rel="preload" as="image" href={COVER_MANIFEST["candlelight-cake"].maps?.base} crossOrigin="anonymous" fetchPriority="high" />
      <script dangerouslySetInnerHTML={{ __html: earlyActions }} />
      <Gallery />
    </>
  );
}
