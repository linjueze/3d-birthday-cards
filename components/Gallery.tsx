"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowRight, BookOpen, ChevronLeft, ChevronRight, Mouse, Send, Sparkles, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import CardScene from "@/components/CardScene";
import { Brand, playPaperOpenSound, useToast } from "@/components/Shared";
import { CardThumb } from "@/components/Thumbnails";
import { loadCoverArt } from "@/lib/art";
import { defaultDraft, TEMPLATES, type TemplateSlug } from "@/lib/cards";
import { isSfxMuted, playCardSwitchSound, playUiTickSound, setSfxMuted } from "@/lib/sfx";

export default function Gallery() {
  const [slug, setSlug] = useState<TemplateSlug>(TEMPLATES[0].slug);
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [sfxMuted, setSfxMutedState] = useState(false);
  const { notify, toast } = useToast();

  useEffect(() => {
    setSfxMutedState(isSfxMuted());
    for (const item of TEMPLATES) void loadCoverArt(item.slug, item.slug === TEMPLATES[0].slug ? "high" : "low");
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
  const draft = useMemo(() => ({
    ...defaultDraft(slug), recipient: "亲爱的你", message: "生日快乐！\n愿你新的一岁被温柔与惊喜环绕。", sender: "惦记你的人",
  }), [slug]);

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

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && target.closest("input, textarea, select, [contenteditable]")) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        move(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        move(-1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [move]);

  const indexLabel = `${String(selected + 1).padStart(2, "0")} / ${String(TEMPLATES.length).padStart(2, "0")}`;

  return <main className="gallery-shell" data-theme={slug}>
    <header className="site-header gallery-header">
      <Brand />
      <div className="gallery-header-actions">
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
        <Link className="pill pill-outline top-outbox" href="/outbox"><Send size={15} />寄件箱</Link>
      </div>
    </header>
    <section className="gallery-main" aria-labelledby="gallery-title">
      <div className="hero-copy">
        <div className="hero-tag studio-enter" style={{ "--stagger": "0ms" } as React.CSSProperties}><Sparkles size={14} strokeWidth={1.6} /><span>3D 生日贺卡工作室</span></div>
        <h1 id="gallery-title" className="studio-enter" style={{ "--stagger": "70ms" } as React.CSSProperties}>把生日，<br /><em>写成一封信。</em></h1>
        <p className="studio-enter" style={{ "--stagger": "140ms" } as React.CSSProperties}>挑一张立体纸艺贺卡，写下想说的话，<br className="desktop-break" /> 盖上火漆，把心意寄给重要的人。</p>
        <div className="hero-hint studio-enter" style={{ "--stagger": "210ms" } as React.CSSProperties}><Mouse size={16} strokeWidth={1.65} /> 拖动旋转 · 双击放大细节 · ← → 切卡 <ArrowDownRight size={14} /></div>
      </div>
      <div className={`gallery-display ${open ? "gallery-display-open" : ""}`}>
        <div className="gallery-glow" aria-hidden="true" />
        <span className="gallery-spark spark-a" aria-hidden="true">✦</span>
        <span className="gallery-spark spark-b" aria-hidden="true">✧</span>
        <span className="gallery-spark spark-c" aria-hidden="true">✦</span>
        <div className="gallery-scene scene-wrap">
          <CardScene
            draft={draft}
            mode="gallery"
            open={open}
            onToggle={() => {
              const next = !open;
              playPaperOpenSound(next);
              setOpen(next);
            }}
            onTemplateSelect={(next) => {
              const nextIdx = TEMPLATES.findIndex((t) => t.slug === next);
              choose(next, nextIdx >= selected ? 1 : -1);
            }}
          />
        </div>
        <div className="gallery-caption" aria-live="polite">
          <button className="icon-btn gallery-arrow" type="button" aria-label="上一张模板" onClick={() => move(-1)}><ChevronLeft size={19} /></button>
          <div key={template.slug} className={`gallery-caption-copy ${direction > 0 ? "swap-next" : "swap-prev"}`}>
            <div className="gallery-caption-title">
              <strong>{template.name}</strong>
              <span className="gallery-counter">{indexLabel}</span>
            </div>
            <span className="gallery-caption-en">{template.english}</span>
          </div>
          <button className="icon-btn gallery-arrow" type="button" aria-label="下一张模板" onClick={() => move(1)}><ChevronRight size={19} /></button>
        </div>
      </div>
    </section>
    <nav className="gallery-dock glass studio-enter" style={{ "--stagger": "240ms" } as React.CSSProperties} aria-label="贺卡模板与操作">
      <div className="dock-templates" aria-label="选择封面">
        {TEMPLATES.map((theme, idx) => <button
          key={theme.slug}
          type="button"
          className={`swatch ${slug === theme.slug ? "swatch-current" : ""}`}
          data-tooltip={theme.name}
          aria-pressed={slug === theme.slug}
          aria-label={theme.name}
          onClick={() => choose(theme.slug, idx >= selected ? 1 : -1)}
        >
          <CardThumb slug={theme.slug} />
        </button>)}
      </div>
      <span className="dock-divider" aria-hidden="true" />
      <button type="button" className="pill pill-quiet dock-open" onClick={() => {
        const next = !open;
        playPaperOpenSound(next);
        setOpen(next);
      }}><BookOpen size={17} />{open ? "合上贺卡" : "翻开贺卡"}</button>
      <Link className="pill pill-primary dock-create" href={`/editor?template=${slug}`}>制作贺卡<ArrowRight size={17} className="pill-arrow" /></Link>
    </nav>
    <footer className="gallery-footer"><span>Birthday Cards</span><span>纸艺贺卡 · 私密链接分享</span></footer>
    {toast}
  </main>;
}
