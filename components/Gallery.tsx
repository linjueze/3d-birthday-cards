"use client";

import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownRight, ArrowRight, BookOpen, ChevronLeft, ChevronRight, MailOpen,
  Mouse, Send, Sparkles, Volume2, VolumeX,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import CardScene from "@/components/CardScene";
import { Brand, playPaperOpenSound, useToast } from "@/components/Shared";
import { COVER_PREVIEW_DATA_URI } from "@/lib/cover-previews";
import {
  defaultDraft, STUDIO_INSPIRATIONS, TEMPLATES,
  type CardDraft, type TemplateSlug,
} from "@/lib/cards";
import { isSfxMuted, playCardSwitchSound, playConfirmSound, playUiTickSound, setSfxMuted } from "@/lib/sfx";
import { encodeSharedLetter, loadLocalOutbox } from "@/lib/share-codec";

const DEMO_MUSIC_MAP: Record<TemplateSlug, CardDraft["music"]> = {
  "candlelight-cake": { kind: "music-box" },
  "starry-wish": { kind: "starry-lullaby" },
  "bloom-garden": { kind: "canon-breeze" },
  "confetti-atelier": { kind: "music-box" },
  "sakura-mail": { kind: "canon-breeze" },
  "teddy-birthday": { kind: "music-box" },
  "atelier-tea": { kind: "starry-lullaby" },
};

// Reuse each inline preview for both the first painted fan and its dock thumbnail.
const coverImages = Object.fromEntries(TEMPLATES.map(({ slug }) => [
  `--preview-${slug}`, `url("${COVER_PREVIEW_DATA_URI[slug]}")`,
])) as CSSProperties;

function CreateLabel() {
  const { pending } = useLinkStatus();
  return <>
    <span role="status" data-pending={pending}>{pending ? "进入中…" : "制作贺卡"}</span>
    {pending ? <span className="studio-spinner" aria-hidden="true" /> : <ArrowRight size={16} className="pill-arrow" />}
  </>;
}

export default function Gallery() {
  const router = useRouter();
  const [slug, setSlug] = useState<TemplateSlug>(TEMPLATES[0].slug);
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [sfxMuted, setSfxMutedState] = useState(false);
  const [outboxCount, setOutboxCount] = useState(0);
  const [demoBusy, setDemoBusy] = useState(false);
  const shellRef = useRef<HTMLElement>(null);
  const spotFrame = useRef<number | null>(null);
  const { notify, toast } = useToast();

  useLayoutEffect(() => {
    shellRef.current!.dataset.interactive = "true";
    document.dispatchEvent(new Event("gallery:ready"));
  }, []);

  useEffect(() => {
    setSfxMutedState(isSfxMuted());
    setOutboxCount(loadLocalOutbox().length);
    return () => {
      if (spotFrame.current !== null) cancelAnimationFrame(spotFrame.current);
    };
  }, []);

  const toggleSfx = () => {
    const next = !sfxMuted;
    setSfxMuted(next);
    setSfxMutedState(next);
    if (!next) playUiTickSound(1.1);
    notify(next ? "已静音手作轻音效" : "已开启手作轻音效");
  };

  const selected = TEMPLATES.findIndex((theme) => theme.slug === slug);
  const template = TEMPLATES[selected];

  const draft = useMemo<CardDraft>(() => {
    const preset = STUDIO_INSPIRATIONS.find((item) => item.template === slug);
    const base = defaultDraft(slug);
    if (!preset) {
      return {
        ...base,
        recipient: "亲爱的你",
        message: "生日快乐！\n愿你新的一岁被温柔与惊喜环绕。",
        sender: "惦记你的人",
      };
    }
    return {
      ...base,
      paper: preset.paper,
      font: preset.font,
      ink: preset.ink,
      wax: preset.wax,
      recipient: "最特别的你",
      motto: preset.motto,
      message: preset.message,
      sender: "惦记你的人",
      music: DEMO_MUSIC_MAP[slug],
      stickers: preset.stickers.map((item, idx) => ({
        id: `showcase-${slug}-${idx}`,
        ...item,
      })),
    };
  }, [slug]);

  const choose = useCallback((next: TemplateSlug, dir: 1 | -1 = 1) => {
    if (next === slug) return;
    const nextIdx = TEMPLATES.findIndex((theme) => theme.slug === next);
    playCardSwitchSound(dir, nextIdx < 0 ? 0 : nextIdx, TEMPLATES.length);
    setDirection(dir);
    setSlug(next);
    setOpen(false);
  }, [slug]);

  const move = useCallback((step: 1 | -1) => {
    const nextIdx = (selected + step + TEMPLATES.length) % TEMPLATES.length;
    choose(TEMPLATES[nextIdx].slug, step);
  }, [selected, choose]);

  const toggleOpen = useCallback(() => {
    setOpen(!open);
    playPaperOpenSound(!open);
  }, [open]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && target.closest("input, textarea, select, button, a, [contenteditable]")) {
        const onCurrentSwatch = event.key === " " && Boolean(target.closest(".swatch-current"));
        if (!onCurrentSwatch && event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        move(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        move(-1);
      } else if (event.key === " ") {
        event.preventDefault();
        toggleOpen();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [move, toggleOpen]);

  const handlePointerMove = useCallback((event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse") return;
    const el = shellRef.current;
    if (!el || spotFrame.current !== null) return;
    const clientX = event.clientX;
    const clientY = event.clientY;
    spotFrame.current = requestAnimationFrame(() => {
      spotFrame.current = null;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const xPct = Math.round(((clientX - rect.left) / rect.width) * 1000) / 10;
      const yPct = Math.round(((clientY - rect.top) / rect.height) * 1000) / 10;
      el.style.setProperty("--spot-x", `${xPct}%`);
      el.style.setProperty("--spot-y", `${yPct}%`);
    });
  }, []);

  const launchUnboxingDemo = useCallback(async () => {
    if (demoBusy) return;
    setDemoBusy(true);
    playConfirmSound();
    try {
      const token = await encodeSharedLetter(draft, null);
      router.push(`/l?c=${encodeURIComponent(token)}`);
    } catch {
      notify("暂时无法打开示例信件，请稍后再试");
      setDemoBusy(false);
    }
  }, [demoBusy, draft, notify, router]);

  const indexLabel = `${String(selected + 1).padStart(2, "0")} / ${String(TEMPLATES.length).padStart(2, "0")}`;

  return (
    <main
      ref={shellRef}
      className="gallery-shell"
      style={coverImages}
      data-theme={slug}
      onPointerMove={handlePointerMove}
    >
      <div className="atelier-backdrop" aria-hidden="true">
        <div className="atelier-sunbeam" />
        <div className="atelier-spotlight" />
      </div>

      <header className="site-header gallery-header">
        <Brand />
        <div className="gallery-header-actions">
          <button
            type="button"
            className="pill pill-outline gallery-demo-btn"
            disabled={demoBusy}
            title={`体验《${template.name}》收信拆火漆仪式`}
            onClick={() => { void launchUnboxingDemo(); }}
          >
            <MailOpen size={15} />
            <span className="gallery-demo-label">{demoBusy ? "封缄中…" : "体验收信拆封"}</span>
            <span className="gallery-demo-short">{demoBusy ? "封缄中" : "体验拆信"}</span>
          </button>
          <button
            type="button"
            className="icon-btn gallery-sfx-btn"
            aria-label={sfxMuted ? "开启手作音效" : "静音手作音效"}
            title={sfxMuted ? "开启手作音效" : "静音手作音效"}
            aria-pressed={!sfxMuted}
            onClick={toggleSfx}
          >
            {sfxMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <Link className="pill pill-outline top-outbox" href="/outbox">
            <Send size={14} />
            <span>寄件箱</span>
            {outboxCount > 0 && <span className="outbox-count-pill" aria-label={`已寄出 ${outboxCount} 封`}>{outboxCount}</span>}
          </Link>
        </div>
      </header>

      <section className="gallery-main" aria-labelledby="gallery-title">
        <div className="hero-copy">
          <div className="hero-tag studio-enter" style={{ "--stagger": "0ms" } as CSSProperties}>
            <Sparkles size={13.5} strokeWidth={1.65} />
            <span>3D 生日贺卡工作室</span>
          </div>

          <h1 id="gallery-title" className="studio-enter" style={{ "--stagger": "70ms" } as CSSProperties}>
            把生日，<br />
            <em>
              写成一封信。
              <svg className="hero-flourish" viewBox="0 0 240 14" fill="none" aria-hidden="true">
                <path d="M3 10.5C62 3.2 154 2.4 237 8.8" stroke="url(#hero-gold-stroke)" strokeWidth="2.1" strokeLinecap="round" />
                <defs>
                  <linearGradient id="hero-gold-stroke" x1="3" y1="7" x2="237" y2="7" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#c89448" stopOpacity="0.16" />
                    <stop offset="0.45" stopColor="#c89448" stopOpacity="0.78" />
                    <stop offset="1" stopColor="#793c4b" stopOpacity="0.24" />
                  </linearGradient>
                </defs>
              </svg>
            </em>
          </h1>

          <p className="hero-lead studio-enter" style={{ "--stagger": "140ms" } as CSSProperties}>
            挑一张立体纸艺贺卡，写下想说的话，<br className="desktop-break" />
            盖上火漆，把心意寄给重要的人。
          </p>

          <div className="hero-hint studio-enter" style={{ "--stagger": "210ms" } as CSSProperties}>
            <Mouse size={15} strokeWidth={1.65} />
            <span>拖动旋转 · 双击放大细节 · ← → 切卡</span>
            <ArrowDownRight size={14} />
          </div>
        </div>

        <div className={`gallery-display ${open ? "gallery-display-open" : ""}`}>
          <div className="gallery-glow" aria-hidden="true" />
          <div className="gallery-pedestal" aria-hidden="true" />
          <span className="gallery-spark spark-a" aria-hidden="true">✦</span>
          <span className="gallery-spark spark-b" aria-hidden="true">✧</span>
          <span className="gallery-spark spark-c" aria-hidden="true">✦</span>

          <div className="gallery-scene scene-wrap">
            <CardScene
              draft={draft}
              mode="gallery"
              open={open}
              onToggle={toggleOpen}
              onTemplateSelect={(next) => {
                const nextIdx = TEMPLATES.findIndex((t) => t.slug === next);
                choose(next, nextIdx >= selected ? 1 : -1);
              }}
            />
          </div>

          <div className="gallery-caption" aria-live="polite">
            <button className="icon-btn gallery-arrow" data-step="-1" type="button" aria-label="上一张模板" onClick={() => move(-1)}>
              <ChevronLeft size={18} />
            </button>
            <div key={template.slug} className={`gallery-caption-copy ${direction > 0 ? "swap-next" : "swap-prev"}`}>
              <div className="gallery-caption-title">
                <strong>{template.name}</strong>
                <span className="gallery-counter">{indexLabel}</span>
              </div>
              <span className="gallery-caption-en">{template.english}</span>
              <p className="gallery-caption-desc">{template.description}</p>
            </div>
            <button className="icon-btn gallery-arrow" data-step="1" type="button" aria-label="下一张模板" onClick={() => move(1)}>
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>

      <nav className="gallery-dock glass studio-enter" style={{ "--stagger": "240ms" } as CSSProperties} aria-label="贺卡模板与操作">
        <div className="dock-templates" role="radiogroup" aria-label="选择贺卡封面">
          {TEMPLATES.map((theme, idx) => {
            const active = slug === theme.slug;
            return (
              <button
                key={theme.slug}
                type="button"
                role="radio"
                data-template={theme.slug}
                aria-checked={active}
                className={`swatch ${active ? "swatch-current" : ""}`}
                data-tooltip={theme.name}
                aria-label={theme.name}
                onClick={() => choose(theme.slug, idx >= selected ? 1 : -1)}
              >
                <span className="card-thumb" style={{ backgroundImage: `var(--preview-${theme.slug})` }} aria-hidden="true" />
              </button>
            );
          })}
        </div>
        <span className="dock-divider" aria-hidden="true" />
        <button type="button" className="pill pill-quiet dock-open" aria-pressed={open} onClick={toggleOpen}>
          <BookOpen size={16} />
          <span>{open ? "合上贺卡" : "翻开贺卡"}</span>
        </button>
        <Link className="pill pill-primary dock-create" href={`/editor?template=${slug}`}>
          <CreateLabel />
        </Link>
      </nav>

      <footer className="gallery-footer">
        <span>Birthday Cards</span>
        <span>纸艺贺卡 · 私密链接分享</span>
      </footer>
      {toast}
    </main>
  );
}
