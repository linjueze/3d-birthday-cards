"use client";

import { useCallback, useEffect, useState } from "react";
import { loadCoverArt } from "@/lib/art";
import { INITIAL_FAN } from "@/lib/cards";
import { BrandMark } from "./Shared";
import styles from "./Entrance.module.css";

export function useEntrance() {
  const [busy, setBusy] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const onSceneReady = useCallback(() => setSceneReady(true), []);
  const enter = useCallback(() => setBusy(false), []);
  return { busy, leaving, setLeaving, sceneReady, onSceneReady, enter };
}

type EntranceProps = ReturnType<typeof useEntrance> & { letter?: boolean; loaded?: boolean };

export function Entrance({ letter, loaded = true, sceneReady, leaving, setLeaving, enter }: EntranceProps) {
  const [mounted, setMounted] = useState(false);
  const [covers, setCovers] = useState(0);
  const [slow, setSlow] = useState(false);
  const total = letter ? 3 : INITIAL_FAN.length + 2;
  const done = Number(mounted) + Number(sceneReady) + (letter ? Number(loaded) : covers);

  useEffect(() => {
    setMounted(true);
    let active = true;
    const complete = () => { if (active) setCovers((count) => count + 1); };
    // These are the same cached promises the 3D books use. Missing maps have
    // a procedural replacement, so an unsuccessful request must also settle.
    if (!letter) INITIAL_FAN.forEach(({ slug }, i) => {
      void loadCoverArt(slug, i === 0 ? "high" : "low").then(complete, complete);
    });
    const skip = window.setTimeout(() => setSlow(true), 3200);
    const limit = window.setTimeout(() => setLeaving(true), 8000);
    return () => {
      active = false;
      clearTimeout(skip);
      clearTimeout(limit);
    };
  }, [letter, setLeaving]);

  useEffect(() => {
    if (done < total || leaving) return;
    // Let texture uploads and the first shader compilation finish before
    // revealing the buttons. Restart the count after a blocked frame.
    let previous = 0, smoothFrames = 0;
    let frame = requestAnimationFrame(check);
    function check(time: number) {
      smoothFrames = previous && time - previous < 85 ? smoothFrames + 1 : 0;
      previous = time;
      if (smoothFrames >= 2) setLeaving(true);
      else frame = requestAnimationFrame(check);
    }
    return () => cancelAnimationFrame(frame);
  }, [done, total, leaving, setLeaving]);

  useEffect(() => {
    if (!leaving) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return enter();
    const timer = window.setTimeout(enter, 440);
    return () => clearTimeout(timer);
  }, [leaving, enter]);

  return (
    <div className={styles.screen} data-leaving={leaving} onTransitionEnd={(event) => {
      if (leaving && event.target === event.currentTarget) enter();
    }}>
      <div className={styles.content}>
        <div className={styles.seal}><BrandMark waxOnly /></div>
        <div className={styles.name} lang="en">Birthday Cards</div>
        <p role="status">{letter ? "一封生日信正在抵达…" : "正在为你准备一封生日信…"}</p>
        <div className={styles.track} role="progressbar" aria-label="准备进度"
          aria-valuemax={total} aria-valuenow={done}>
          <span style={{ transform: `scaleX(${done / total})` }} />
        </div>
        <div className={styles.actions}>
          {slow && loaded && !leaving && <button type="button" onClick={enter}>先进入</button>}
          {!mounted && <a href="">加载时间较长，重新加载</a>}
        </div>
      </div>
    </div>
  );
}
