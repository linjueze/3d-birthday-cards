"use client";

import { useEffect, useRef } from "react";
import { COVER_PREVIEW_DATA_URI, stickerArt } from "@/lib/art";
import type { StickerId, TemplateSlug, WaxId } from "@/lib/cards";

// Keep the seal artwork independent of system fonts and emoji substitution.
const waxPaths: Record<WaxId, string> = {
  rose: "M12 1a4 4 0 0 1 4 5 4 4 0 0 1 2.6 7.8 4 4 0 0 1-6.6 4.8 4 4 0 0 1-6.6-4.8A4 4 0 0 1 8 6a4 4 0 0 1 4-5ZM12 8.8a3 3 0 1 0 0 6 3 3 0 1 0 0-6Z",
  gold: "M12 1 15 9 23 12 15 15 12 23 9 15 1 12 9 9Z",
  sage: "M12 1C3 6 3 17 12 23 21 17 21 6 12 1Z",
  cream: "M12 22C8 19 2.8 15.3 2 10 1 3.5 8.5 1 12 7 15.5 1 23 3.5 22 10 21.2 15.3 16 19 12 22Z",
};

export function WaxIcon({ id }: { id: WaxId }) {
  return <svg className="wax-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
    <path d={waxPaths[id]} fillRule="evenodd" />
  </svg>;
}

export function CardThumb({ slug }: { slug: TemplateSlug }) {
  return (
    <img
      src={COVER_PREVIEW_DATA_URI[slug]}
      width={240}
      height={320}
      alt=""
      decoding="sync"
      className="card-thumb"
      aria-hidden="true"
    />
  );
}

export function StickerThumb({ type }: { type: StickerId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (canvas) canvas.getContext("2d")?.drawImage(stickerArt(type), 0, 0, canvas.width, canvas.height);
  }, [type]);
  return <canvas ref={ref} width={100} height={100} className="sticker-thumb" aria-hidden="true" />;
}
