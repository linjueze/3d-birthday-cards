import type { StickerId } from "./cards";

const SFX_MUTE_KEY = "birthday-cards:sfx-muted";

let mutedCache: boolean | null = null;

export function isSfxMuted(): boolean {
  if (mutedCache !== null) return mutedCache;
  if (typeof window === "undefined") return false;
  try {
    mutedCache = localStorage.getItem(SFX_MUTE_KEY) === "1";
  } catch {
    mutedCache = false;
  }
  return mutedCache;
}

export function setSfxMuted(muted: boolean) {
  mutedCache = muted;
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SFX_MUTE_KEY, muted ? "1" : "0");
  } catch {
    // Ignore storage quota errors.
  }
}

export function haptic(pattern: number | number[]) {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Some mobile WebViews block vibrate silently.
  }
}

/**
 * Shared singleton Web Audio studio engine (userinterface.wiki / @web-kits/audio architecture):
 * - Single persistent AudioContext (zero spin-up latency, never hits browser 6-context cap).
 * - Soft-knee DynamicsCompressor master bus (overlapping sounds never clip).
 * - Subtle procedural 300ms warm paper-atelier stereo room reverb send.
 * - Pre-generated reusable white & warm pink noise buffers (zero GC churn per click).
 */
type AudioEngine = {
  ctx: AudioContext;
  dry: GainNode;
  wet: GainNode;
  whiteNoise: AudioBuffer;
  pinkNoise: AudioBuffer;
};

let engine: AudioEngine | null = null;

function createNoiseBuffers(ctx: AudioContext) {
  const len = Math.floor(ctx.sampleRate * 1.2);
  const white = ctx.createBuffer(1, len, ctx.sampleRate);
  const pink = ctx.createBuffer(1, len, ctx.sampleRate);
  const wData = white.getChannelData(0);
  const pData = pink.getChannelData(0);
  // Paul Kellet pink-noise filter normalized to full warm studio headroom (~-5.5 dBFS RMS).
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  let sumSq = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    wData[i] = w;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.96900 * b2 + w * 0.1538520;
    b3 = 0.86650 * b3 + w * 0.3104856;
    b4 = 0.55000 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.0168980;
    const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    pData[i] = sample;
    sumSq += sample * sample;
    b6 = w * 0.115926;
  }
  const rms = Math.sqrt(sumSq / len) || 1;
  const norm = 0.52 / rms;
  for (let i = 0; i < len; i++) {
    pData[i] = Math.max(-0.96, Math.min(0.96, pData[i] * norm));
  }
  return { whiteNoise: white, pinkNoise: pink };
}

function createStudioImpulse(ctx: AudioContext): AudioBuffer {
  const dur = 0.34;
  const len = Math.floor(ctx.sampleRate * dur);
  const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    let peak = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.pow(1 - t, 2.5);
      // Warm early reflections with progressive high-frequency air damping.
      const raw = (Math.random() * 2 - 1) * env;
      lp = lp * 0.54 + raw * 0.46;
      data[i] = lp * (ch === 0 ? 0.96 : 1);
      if (Math.abs(data[i]) > peak) peak = Math.abs(data[i]);
    }
    const scale = peak > 0 ? 0.85 / peak : 1;
    for (let i = 0; i < len; i++) data[i] *= scale;
  }
  return impulse;
}

export function getAudioEngine(): AudioEngine | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (engine && engine.ctx.state !== "closed") return engine;
  try {
    const ctx = new Ctx();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 14;
    compressor.ratio.value = 4.5;
    compressor.attack.value = 0.0025;
    compressor.release.value = 0.085;

    const master = ctx.createGain();
    master.gain.value = 0.98;

    const dry = ctx.createGain();
    dry.gain.value = 1;
    dry.connect(compressor);

    const wet = ctx.createGain();
    wet.gain.value = 0.42;
    const convolver = ctx.createConvolver();
    convolver.buffer = createStudioImpulse(ctx);
    wet.connect(convolver);
    convolver.connect(compressor);

    compressor.connect(master);
    master.connect(ctx.destination);

    const { whiteNoise, pinkNoise } = createNoiseBuffers(ctx);
    engine = { ctx, dry, wet, whiteNoise, pinkNoise };
    return engine;
  } catch {
    return null;
  }
}

/** Runs immediately (0ms latency) when unlocked; resumes gracefully if suspended. */
function withAudio(run: (eng: AudioEngine, now: number) => void, ignoreMute = false) {
  if (!ignoreMute && isSfxMuted()) return;
  const eng = getAudioEngine();
  if (!eng) return;
  const { ctx } = eng;
  if (ctx.state === "running") {
    try { run(eng, ctx.currentTime + 0.002); } catch { /* Ignore audio scheduling edge cases. */ }
    return;
  }
  void ctx.resume().then(() => {
    if (ctx.state === "running") {
      try { run(eng, ctx.currentTime + 0.004); } catch { /* Ignore. */ }
    }
  }).catch(() => {});
}

/** Organic micro-humanization so repeated physical cues never sound robotic. */
function jitter(base: number, amount = 0.04) {
  return base * (1 + (Math.random() * 2 - 1) * amount);
}

function connectOut(eng: AudioEngine, node: AudioNode, pan = 0, reverb = 0) {
  let target: AudioNode = node;
  if (pan !== 0 && typeof eng.ctx.createStereoPanner === "function") {
    const panner = eng.ctx.createStereoPanner();
    panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
    node.connect(panner);
    target = panner;
  }
  target.connect(eng.dry);
  if (reverb > 0) {
    const send = eng.ctx.createGain();
    send.gain.value = reverb;
    target.connect(send);
    send.connect(eng.wet);
  }
}

function tone(
  eng: AudioEngine,
  when: number,
  dur: number,
  freqStart: number,
  freqEnd: number,
  vol: number,
  type: OscillatorType = "sine",
  pan = 0,
  reverb = 0.25,
) {
  const { ctx } = eng;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freqStart), when);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), when + dur * 0.85);
  }
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), when + Math.min(0.01, dur * 0.18));
  gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(gain);
  connectOut(eng, gain, pan, reverb);
  osc.start(when);
  osc.stop(when + dur + 0.025);
}

function noiseBurst(
  eng: AudioEngine,
  when: number,
  dur: number,
  opts: {
    pink?: boolean;
    filterType?: BiquadFilterType;
    freqStart: number;
    freqMid?: number;
    freqEnd?: number;
    q?: number;
    vol: number;
    attack?: number;
    shape?: "swell" | "percussive";
    pan?: number;
    reverb?: number;
  },
) {
  const { ctx } = eng;
  const src = ctx.createBufferSource();
  src.buffer = opts.pink === false ? eng.whiteNoise : eng.pinkNoise;
  const maxOffset = Math.max(0, src.buffer.duration - dur - 0.05);
  const offset = Math.random() * maxOffset;

  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType ?? "bandpass";
  filter.frequency.setValueAtTime(Math.max(40, opts.freqStart), when);
  if (opts.freqMid !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqMid), when + dur * 0.5);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd ?? opts.freqStart), when + dur);
  } else if (opts.freqEnd !== undefined && opts.freqEnd !== opts.freqStart) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), when + dur * 0.88);
  }
  filter.Q.value = opts.q ?? 1.4;

  const gain = ctx.createGain();
  const peakVol = Math.max(0.0002, opts.vol);
  const attack = Math.min(opts.attack ?? Math.min(0.02, dur * 0.25), dur * 0.42);
  gain.gain.setValueAtTime(0.0001, when);
  if (opts.shape === "swell" && dur >= 0.05) {
    // Physical foley bell-swell curve: ear hears the entire bandpass filter glide across paper/silk.
    gain.gain.linearRampToValueAtTime(peakVol, when + Math.max(0.008, attack));
    gain.gain.linearRampToValueAtTime(peakVol * 0.72, when + dur * 0.58);
    gain.gain.exponentialRampToValueAtTime(0.0005, when + dur);
  } else {
    gain.gain.exponentialRampToValueAtTime(peakVol, when + Math.max(0.0015, attack));
    gain.gain.exponentialRampToValueAtTime(0.0004, when + dur);
  }

  src.connect(filter);
  filter.connect(gain);
  connectOut(eng, gain, opts.pan ?? 0, opts.reverb ?? 0.18);
  src.start(when, offset, dur + 0.025);
}

/**
 * Crisp organic percussive micro-detent click (userinterface.wiki rule:
 * filtered noise for percussion + soft wooden micro-body, calibrated to ~-20 dBFS peak).
 */
export function playUiTickSound(pitch = 1, pan = 0) {
  haptic(4);
  withAudio((eng, now) => {
    const p = jitter(pitch, 0.04);
    const v = jitter(1, 0.06);
    noiseBurst(eng, now, 0.016, {
      pink: false,
      filterType: "bandpass",
      freqStart: 2150 * p,
      freqEnd: 1350 * p,
      q: 2.0,
      vol: 0.24 * v,
      attack: 0.0018,
      shape: "percussive",
      pan,
      reverb: 0.14,
    });
    tone(eng, now, 0.022, 240 * p, 98 * p, 0.075 * v, "sine", pan, 0.08);
  });
}

/** Precision Magnetic Clasp Box (Preset D): crisp AirPods-style micro-mechanical pop / lock. */
function magneticClasp(
  eng: AudioEngine,
  now: number,
  { ascending = true, pitch = 1, pan = 0, vol = 1 }: { ascending?: boolean; pitch?: number; pan?: number; vol?: number } = {},
) {
  const p = jitter(pitch, 0.03);
  if (ascending) {
    noiseBurst(eng, now, 0.014, {
      pink: false,
      filterType: "bandpass",
      freqStart: 2400 * p,
      freqEnd: 3200 * p,
      q: 2.2,
      vol: 0.22 * vol,
      attack: 0.0015,
      shape: "percussive",
      pan,
      reverb: 0.14,
    });
    tone(eng, now, 0.036, 360 * p, 620 * p, 0.11 * vol, "sine", pan, 0.22);
    tone(eng, now + 0.022, 0.045, 760 * p, 1080 * p, 0.045 * vol, "triangle", pan, 0.25);
  } else {
    noiseBurst(eng, now, 0.012, {
      pink: false,
      filterType: "bandpass",
      freqStart: 1900 * p,
      freqEnd: 1100 * p,
      q: 2.0,
      vol: 0.24 * vol,
      attack: 0.0015,
      shape: "percussive",
      pan,
      reverb: 0.12,
    });
    tone(eng, now, 0.032, 480 * p, 175 * p, 0.13 * vol, "sine", pan, 0.16);
    tone(eng, now + 0.018, 0.048, 170 * p, 72 * p, 0.15 * vol, "triangle", pan, 0.14);
  }
}

/** Spatial magnetic clasp when cycling gallery covers (stereo-panned + directional). */
export function playCardSwitchSound(dir: 1 | -1, index: number, total: number) {
  haptic(6);
  const pan = total > 1 ? ((index / (total - 1)) - 0.5) * 0.65 : 0;
  withAudio((eng, now) => {
    magneticClasp(eng, now, { ascending: dir > 0, pitch: dir > 0 ? 1.04 : 0.96, pan, vol: 0.92 });
  });
}

/** Gilded Harp Gliss card open/close sound: airy paper lift + warm harp arpeggio vs. gentle 2-note resolution. */
export function playPaperOpenSound(opening = true) {
  haptic(opening ? 8 : 6);
  withAudio((eng, now) => {
    if (opening) {
      // Soft low-passed warm paper air lift + 4-note gilded harp glissando (C5 -> E5 -> G5 -> C6)
      noiseBurst(eng, now, 0.16, {
        pink: true,
        filterType: "lowpass",
        freqStart: 380,
        freqMid: 950,
        freqEnd: 480,
        q: 0.7,
        vol: 0.12,
        attack: 0.03,
        shape: "swell",
        reverb: 0.3,
      });
      const harp = [
        [523.25, 0, -0.18, 0.075],
        [659.25, 0.036, -0.06, 0.07],
        [783.99, 0.074, 0.08, 0.085],
        [1046.5, 0.115, 0.18, 0.048],
      ] as const;
      for (const [freq, offset, pan, vol] of harp) {
        tone(eng, now + offset, 0.42, freq, freq, vol, "sine", pan, 0.65);
        tone(eng, now + offset, 0.22, freq * 2, freq * 2, vol * 0.22, "triangle", pan, 0.55);
      }
    } else {
      // Gentle 2-note harp resolution (E5 -> C5) + cushioned cardstock settle
      tone(eng, now, 0.24, 659.25, 659.25, 0.06, "sine", 0.08, 0.5);
      tone(eng, now + 0.048, 0.3, 523.25, 523.25, 0.072, "sine", -0.08, 0.55);
      tone(eng, now + 0.065, 0.07, 155, 68, 0.095, "sine", 0, 0.18);
    }
  });
}

/** Crisp magnetic clasp click when switching covers or paper cardstock in Editor (Preset D). */
export function playPaperSwishSound(pitchScale = 1) {
  haptic(8);
  withAudio((eng, now) => {
    magneticClasp(eng, now, { ascending: pitchScale >= 1, pitch: pitchScale, vol: 0.95 });
  });
}

/** Velocity-mapped silk-air whoosh when flinging the 3D card (debounced so it never spams). */
let lastWhooshAt = 0;
export function playCardWhooshSound(velocityPxPerSec: number) {
  const speed = Math.abs(velocityPxPerSec);
  if (speed < 260) return;
  const tNow = performance.now();
  if (tNow - lastWhooshAt < 260) return;
  lastWhooshAt = tNow;
  const intensity = Math.min(1, (speed - 260) / 1200);
  const pan = Math.max(-0.48, Math.min(0.48, velocityPxPerSec / 1400));
  withAudio((eng, now) => {
    noiseBurst(eng, now, 0.15 + intensity * 0.1, {
      pink: true,
      filterType: "bandpass",
      freqStart: 420 + intensity * 280,
      freqMid: 1120 + intensity * 850,
      freqEnd: 360,
      q: 1.15,
      vol: 0.15 + intensity * 0.2,
      attack: 0.032,
      shape: "swell",
      pan,
      reverb: 0.36,
    });
  });
}

/** Crisp optical camera-lens micro-detent for zoom in / out / double-click zoom. */
export function playZoomDetentSound(zoomingIn: boolean) {
  haptic(4);
  withAudio((eng, now) => {
    const p = jitter(zoomingIn ? 1.14 : 0.86, 0.03);
    noiseBurst(eng, now, 0.015, {
      pink: false,
      filterType: "bandpass",
      freqStart: 2550 * p,
      q: 2.3,
      vol: 0.2,
      attack: 0.0015,
      shape: "percussive",
      reverb: 0.14,
    });
    tone(eng, now, 0.038, (zoomingIn ? 430 : 350) * p, (zoomingIn ? 560 : 250) * p, 0.058, "sine", 0, 0.2);
  });
}

/** Crisp magnetic clasp for opening/closing editor tool drawers (Preset D). */
export function playDrawerSound(opening: boolean) {
  haptic(5);
  withAudio((eng, now) => {
    magneticClasp(eng, now, { ascending: opening, pitch: opening ? 1.02 : 0.96, vol: 0.78 });
  });
}

/** Directional wooden tap for Undo (descending) & Redo (ascending). */
export function playUndoRedoSound(isRedo: boolean) {
  haptic(5);
  withAudio((eng, now) => {
    const p = jitter(1, 0.03);
    tone(eng, now, 0.052, (isRedo ? 350 : 430) * p, (isRedo ? 480 : 285) * p, 0.082, "sine", isRedo ? 0.16 : -0.16, 0.24);
    noiseBurst(eng, now, 0.014, {
      pink: false,
      filterType: "bandpass",
      freqStart: 2050 * p,
      q: 2.1,
      vol: 0.16,
      attack: 0.002,
      shape: "percussive",
      pan: isRedo ? 0.16 : -0.16,
      reverb: 0.12,
    });
  });
}

/** Warm muted double-knock nudge when a gentle validation reminder appears (never a harsh error beep). */
export function playSoftNudgeSound() {
  haptic([8, 40, 8]);
  withAudio((eng, now) => {
    tone(eng, now, 0.065, 255, 185, 0.11, "sine", 0, 0.22);
    tone(eng, now + 0.08, 0.075, 222, 160, 0.095, "sine", 0, 0.22);
  });
}

/** Delicate ascending 2-note celesta fifth for affirmative micro-completions (Copy Link / WeChat / Saved). */
export function playConfirmSound() {
  haptic(7);
  withAudio((eng, now) => {
    const p = jitter(1, 0.015);
    tone(eng, now, 0.2, 783.99 * p, 783.99 * p, 0.095, "sine", -0.1, 0.55);
    tone(eng, now + 0.058, 0.32, 1174.66 * p, 1174.66 * p, 0.115, "sine", 0.1, 0.65);
    tone(eng, now + 0.058, 0.18, 2349.32 * p, 2349.32 * p, 0.032, "triangle", 0.1, 0.55);
  });
}

/** Soft 2-stage linen sleeve tuck when stepping into the envelope packing desk. */
export function playEnvelopeSlideSound() {
  haptic(10);
  withAudio((eng, now) => {
    noiseBurst(eng, now, 0.26, {
      pink: true,
      filterType: "bandpass",
      freqStart: 620,
      freqMid: 1580,
      freqEnd: 740,
      q: 1.1,
      vol: 0.34,
      attack: 0.04,
      shape: "swell",
      reverb: 0.34,
    });
    tone(eng, now + 0.165, 0.09, 175, 88, 0.11, "sine", 0, 0.26);
  });
}

/** Celebratory sunlit 4-note bloom when a birthday letter link is generated and dispatched. */
export function playSendSuccessSound() {
  haptic([10, 32, 16]);
  withAudio((eng, now) => {
    const chord = [
      [523.25, 0, -0.2, 0.095, 0.4],
      [783.99, 0.068, 0, 0.105, 0.46],
      [1046.5, 0.136, 0.18, 0.115, 0.62],
      [1318.51, 0.195, 0.24, 0.088, 0.72],
    ] as const;
    for (const [freq, offset, pan, vol, dur] of chord) {
      tone(eng, now + offset, dur, freq, freq, vol, "sine", pan, 0.7);
      tone(eng, now + offset, dur * 0.55, freq * 2, freq * 2, vol * 0.25, "triangle", pan, 0.6);
    }
  });
}

/**
 * Swiss hand-wound wooden music-box tine bell (subtle metallic pluck + warm inharmonic overtones + room air).
 * Used both for melody playback and interactive piano-key note previews.
 */
export function playMusicBoxBell(
  ctx: AudioContext,
  destination: AudioNode,
  midiNote: number,
  when: number,
  volume: number,
  reverbSend?: AudioNode,
  pan = 0,
) {
  const fundamental = 440 * 2 ** ((midiNote - 69) / 12);
  let out: AudioNode = destination;
  if (pan !== 0 && typeof ctx.createStereoPanner === "function") {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-0.6, Math.min(0.6, pan));
    panner.connect(destination);
    if (reverbSend) panner.connect(reverbSend);
    out = panner;
  } else if (reverbSend) {
    const split = ctx.createGain();
    split.gain.value = 1;
    split.connect(destination);
    split.connect(reverbSend);
    out = split;
  }

  // Soft metallic tine harmonics
  for (const [multiple, amplitude, release] of [[1, 0.64, 1.32], [2.008, 0.21, 0.68], [3.98, 0.095, 0.34], [6.76, 0.028, 0.15]] as const) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = multiple === 1 ? "sine" : "triangle";
    osc.frequency.setValueAtTime(fundamental * multiple, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume * amplitude), when + 0.0055);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + release);
    osc.connect(gain);
    gain.connect(out);
    osc.start(when);
    osc.stop(when + release + 0.03);
  }
}

/** Plays a single interactive piano-key note through the shared studio engine (0ms latency). */
export function playPianoPreviewNote(midiNote: number) {
  haptic(5);
  withAudio((eng, now) => {
    const pan = Math.max(-0.45, Math.min(0.45, (midiNote - 66) / 22));
    playMusicBoxBell(eng.ctx, eng.dry, midiNote + 12, now, 0.15, eng.wet, pan);
  }, true);
}

/**
 * Continuous press-and-hold wax stamp sound controller:
 * - While holding (0 -> 1s): warm molten-wax resonance gently swells upward in pitch.
 * - cancel(): fades out smoothly in 75ms if user releases early.
 * - finish(): culminates in a weighty brass-stamp thud + warm antique golden chime bloom!
 */
export function startWaxHoldSound() {
  if (isSfxMuted()) {
    return { finish() {}, cancel() {} };
  }
  const eng = getAudioEngine();
  if (!eng) return { finish() {}, cancel() {} };

  let osc: OscillatorNode | null = null;
  let shimmer: OscillatorNode | null = null;
  let holdGain: GainNode | null = null;
  let ended = false;

  const begin = () => {
    if (ended || eng.ctx.state !== "running") return;
    const now = eng.ctx.currentTime + 0.004;
    osc = eng.ctx.createOscillator();
    shimmer = eng.ctx.createOscillator();
    holdGain = eng.ctx.createGain();
    const lp = eng.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(360, now);
    lp.frequency.exponentialRampToValueAtTime(1240, now + 1.05);

    osc.type = "sine";
    osc.frequency.setValueAtTime(148, now);
    osc.frequency.exponentialRampToValueAtTime(296, now + 1.05);

    shimmer.type = "triangle";
    shimmer.frequency.setValueAtTime(296, now);
    shimmer.frequency.exponentialRampToValueAtTime(592, now + 1.05);

    holdGain.gain.setValueAtTime(0.0001, now);
    holdGain.gain.exponentialRampToValueAtTime(0.068, now + 0.14);
    holdGain.gain.linearRampToValueAtTime(0.115, now + 1.0);

    osc.connect(lp);
    shimmer.connect(lp);
    lp.connect(holdGain);
    connectOut(eng, holdGain, 0, 0.45);
    osc.start(now);
    shimmer.start(now);
  };

  if (eng.ctx.state === "running") {
    begin();
  } else {
    void eng.ctx.resume().then(begin).catch(() => {});
  }

  const stopContinuous = (fadeSec: number) => {
    if (!holdGain || !osc || !shimmer) return;
    const now = eng.ctx.currentTime;
    try {
      holdGain.gain.cancelScheduledValues(now);
      holdGain.gain.setValueAtTime(Math.max(0.0002, holdGain.gain.value), now);
      holdGain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
      osc.stop(now + fadeSec + 0.02);
      shimmer.stop(now + fadeSec + 0.02);
    } catch { /* Already stopped. */ }
    osc = null;
    shimmer = null;
    holdGain = null;
  };

  return {
    cancel() {
      if (ended) return;
      ended = true;
      stopContinuous(0.075);
    },
    finish() {
      if (ended) return;
      ended = true;
      stopContinuous(0.045);
      withAudio((e, now) => {
        // 1. Heavy brass-stamp cushioned thud into soft warm wax
        tone(e, now, 0.15, 168, 54, 0.28, "sine", 0, 0.28);
        noiseBurst(e, now, 0.08, {
          pink: true,
          filterType: "lowpass",
          freqStart: 1050,
          freqEnd: 320,
          q: 0.9,
          vol: 0.24,
          attack: 0.005,
          shape: "percussive",
          reverb: 0.22,
        });
        // 2. Antique brass-bell seal resonance bloom
        playMusicBoxBell(e.ctx, e.dry, 53, now + 0.02, 0.16, e.wet, -0.12);
        playMusicBoxBell(e.ctx, e.dry, 65, now + 0.055, 0.105, e.wet, 0.08);
        playMusicBoxBell(e.ctx, e.dry, 77, now + 0.095, 0.085, e.wet, 0.18);
      });
    },
  };
}

/** 3-layer tactile wax-seal crack + micro-crumbles + celesta unveil bloom when recipient opens a sealed letter. */
export function playWaxCrackSound() {
  haptic([18, 28, 12]);
  withAudio((eng, now) => {
    // 1. Crisp brittle wax snap + low resin knock
    noiseBurst(eng, now, 0.072, {
      pink: false,
      filterType: "bandpass",
      freqStart: 2250,
      freqEnd: 1150,
      q: 1.7,
      vol: 0.44,
      attack: 0.0018,
      shape: "percussive",
      reverb: 0.34,
    });
    tone(eng, now, 0.068, 215, 80, 0.2, "triangle", 0, 0.2);

    // 2. Staggered wax micro-crumbles
    const crumbs = [
      [0.032, 3100, -0.2, 0.18],
      [0.064, 2480, 0.18, 0.15],
      [0.098, 2820, -0.08, 0.11],
    ] as const;
    for (const [offset, freq, pan, vol] of crumbs) {
      noiseBurst(eng, now + offset, 0.026, {
        pink: false,
        filterType: "bandpass",
        freqStart: freq,
        q: 2.3,
        vol,
        attack: 0.0015,
        shape: "percussive",
        pan,
        reverb: 0.24,
      });
    }

    // 3. Warm magical celesta unveil shimmer
    playMusicBoxBell(eng.ctx, eng.dry, 72, now + 0.045, 0.125, eng.wet, -0.2);
    playMusicBoxBell(eng.ctx, eng.dry, 79, now + 0.105, 0.11, eng.wet, 0.05);
    playMusicBoxBell(eng.ctx, eng.dry, 84, now + 0.17, 0.095, eng.wet, 0.22);
  });
}

/**
 * Bespoke Web Audio sound signature tailored to each of the 12 stickers
 * (shared zero-latency engine, gentle stationery volume, optional softer settle variant).
 */
export function playStickerStickSound(type?: StickerId, settle = false) {
  haptic(settle ? 8 : 14);
  const v = settle ? 0.9 : 1.65;
  withAudio((eng, now) => {
    const p = jitter(1, 0.025);
    switch (type) {
      case "cake": {
        tone(eng, now, 0.07, 240 * p, 140 * p, 0.065 * v, "sine", 0, 0.15);
        tone(eng, now + 0.02, 0.24, 1046.5 * p, 1046.5 * p, 0.042 * v, "triangle", -0.1, 0.45);
        tone(eng, now + 0.085, 0.24, 1174.66 * p, 1174.66 * p, 0.042 * v, "triangle", 0, 0.45);
        tone(eng, now + 0.15, 0.36, 1318.51 * p, 1318.51 * p, 0.048 * v, "sine", 0.1, 0.5);
        break;
      }
      case "candle": {
        noiseBurst(eng, now, 0.055, {
          pink: false,
          filterType: "highpass",
          freqStart: 2600 * p,
          q: 1,
          vol: 0.058 * v,
          attack: 0.002,
          reverb: 0.12,
        });
        noiseBurst(eng, now + 0.025, 0.22, {
          pink: true,
          filterType: "bandpass",
          freqStart: 420 * p,
          freqMid: 1120 * p,
          freqEnd: 520 * p,
          q: 1.6,
          vol: 0.088 * v,
          attack: 0.03,
          reverb: 0.24,
        });
        break;
      }
      case "balloon": {
        const osc = eng.ctx.createOscillator();
        const gain = eng.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(195 * p, now);
        osc.frequency.exponentialRampToValueAtTime(470 * p, now + 0.055);
        osc.frequency.exponentialRampToValueAtTime(320 * p, now + 0.12);
        osc.frequency.exponentialRampToValueAtTime(420 * p, now + 0.19);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.085 * v, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        osc.connect(gain);
        connectOut(eng, gain, 0, 0.28);
        osc.start(now);
        osc.stop(now + 0.24);
        break;
      }
      case "crown": {
        tone(eng, now, 0.42, 1318.51 * p, 1318.51 * p, 0.042 * v, "sine", -0.15, 0.55);
        tone(eng, now + 0.035, 0.42, 1661.22 * p, 1661.22 * p, 0.038 * v, "triangle", 0, 0.55);
        tone(eng, now + 0.07, 0.52, 1975.53 * p, 1975.53 * p, 0.044 * v, "sine", 0.15, 0.6);
        tone(eng, now + 0.07, 0.35, 3951.07 * p, 3951.07 * p, 0.014 * v, "sine", 0.15, 0.5);
        break;
      }
      case "gift": {
        tone(eng, now, 0.065, 290 * p, 145 * p, 0.075 * v, "triangle", 0, 0.18);
        noiseBurst(eng, now + 0.02, 0.13, {
          pink: true,
          filterType: "bandpass",
          freqStart: 1600 * p,
          freqEnd: 3100 * p,
          q: 1.4,
          vol: 0.048 * v,
          attack: 0.015,
          reverb: 0.2,
        });
        tone(eng, now + 0.06, 0.26, 880 * p, 1174.66 * p, 0.038 * v, "sine", 0.08, 0.4);
        break;
      }
      case "champagne": {
        tone(eng, now, 0.52, 2320 * p, 2310 * p, 0.052 * v, "sine", 0, 0.58);
        tone(eng, now, 0.44, 3465 * p, 3455 * p, 0.026 * v, "sine", 0.08, 0.52);
        tone(eng, now, 0.22, 5180 * p, 5160 * p, 0.012 * v, "sine", -0.08, 0.45);
        const bubbles = [
          [0.08, 1780, -0.14], [0.125, 2140, 0.12], [0.165, 1960, -0.08], [0.21, 2480, 0.15], [0.255, 2240, 0],
        ] as const;
        for (const [offset, freq, pan] of bubbles) {
          tone(eng, now + offset, 0.04, freq * p, freq * 1.18 * p, 0.018 * v, "sine", pan, 0.35);
        }
        break;
      }
      case "bow": {
        noiseBurst(eng, now, 0.24, {
          pink: true,
          filterType: "bandpass",
          freqStart: 2200 * p,
          freqMid: 4200 * p,
          freqEnd: 1900 * p,
          q: 2.3,
          vol: 0.065 * v,
          attack: 0.025,
          reverb: 0.24,
        });
        tone(eng, now + 0.08, 0.12, 680 * p, 920 * p, 0.022 * v, "sine", 0, 0.35);
        break;
      }
      case "star": {
        const notes = [1567.98, 2093.0, 2637.02, 3135.96];
        notes.forEach((freq, idx) => {
          tone(eng, now + idx * 0.038, 0.32, freq * p, freq * 1.01 * p, 0.036 * v, "sine", (idx - 1.5) * 0.12, 0.55);
        });
        break;
      }
      case "confetti": {
        tone(eng, now, 0.055, 420 * p, 95 * p, 0.095 * v, "triangle", 0, 0.18);
        noiseBurst(eng, now, 0.06, {
          pink: false,
          filterType: "bandpass",
          freqStart: 1500 * p,
          q: 1.3,
          vol: 0.088 * v,
          attack: 0.002,
          reverb: 0.22,
        });
        const flutters = [
          [0.05, 1950, -0.22], [0.085, 2450, 0.18], [0.115, 1720, -0.12],
          [0.15, 2800, 0.24], [0.185, 2150, -0.15], [0.22, 2600, 0.12],
        ] as const;
        for (const [offset, freq, pan] of flutters) {
          tone(eng, now + offset, 0.045, freq * p, freq * 0.88 * p, 0.02 * v, "triangle", pan, 0.32);
        }
        break;
      }
      case "bouquet": {
        noiseBurst(eng, now, 0.18, {
          pink: true,
          filterType: "bandpass",
          freqStart: 2500 * p,
          q: 1.1,
          vol: 0.045 * v,
          attack: 0.02,
          reverb: 0.22,
        });
        const harp = [392.0, 493.88, 587.33, 783.99];
        harp.forEach((freq, idx) => {
          tone(eng, now + 0.02 + idx * 0.036, 0.38, freq * p, freq * p, 0.036 * v, "triangle", (idx - 1.5) * 0.1, 0.48);
        });
        break;
      }
      case "bottle": {
        tone(eng, now, 0.095, 185 * p, 690 * p, 0.095 * v, "sine", 0, 0.28);
        tone(eng, now + 0.075, 0.42, 1396.91 * p, 1396.91 * p, 0.034 * v, "sine", -0.1, 0.58);
        tone(eng, now + 0.14, 0.46, 1760.0 * p, 1760.0 * p, 0.026 * v, "sine", 0.1, 0.58);
        break;
      }
      case "hat": {
        const osc = eng.ctx.createOscillator();
        const overtone = eng.ctx.createOscillator();
        const filter = eng.ctx.createBiquadFilter();
        const gain = eng.ctx.createGain();
        osc.type = "sawtooth";
        overtone.type = "triangle";
        osc.frequency.setValueAtTime(523.25 * p, now);
        osc.frequency.exponentialRampToValueAtTime(698.46 * p, now + 0.11);
        osc.frequency.setValueAtTime(783.99 * p, now + 0.12);
        overtone.frequency.setValueAtTime(1046.5 * p, now);
        overtone.frequency.exponentialRampToValueAtTime(1396.91 * p, now + 0.11);
        overtone.frequency.setValueAtTime(1567.98 * p, now + 0.12);
        filter.type = "bandpass";
        filter.frequency.value = 1450 * p;
        filter.Q.value = 1.9;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.068 * v, now + 0.018);
        gain.gain.setValueAtTime(0.058 * v, now + 0.18);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.27);
        osc.connect(filter);
        overtone.connect(filter);
        filter.connect(gain);
        connectOut(eng, gain, 0, 0.3);
        osc.start(now);
        overtone.start(now);
        osc.stop(now + 0.29);
        overtone.stop(now + 0.29);
        break;
      }
      default: {
        tone(eng, now, 0.075, 340 * p, 170 * p, 0.085 * v, "sine", 0, 0.2);
        tone(eng, now + 0.018, 0.12, 1320 * p, 1760 * p, 0.026 * v, "triangle", 0, 0.35);
      }
    }
  });
}

/** Delicate upward adhesive peel + paper whisper when removing a sticker. */
export function playStickerPeelSound() {
  haptic(10);
  withAudio((eng, now) => {
    const p = jitter(1, 0.04);
    noiseBurst(eng, now, 0.085, {
      pink: true,
      filterType: "bandpass",
      freqStart: 1200 * p,
      freqEnd: 2900 * p,
      q: 1.5,
      vol: 0.2,
      attack: 0.012,
      shape: "swell",
      reverb: 0.2,
    });
    tone(eng, now, 0.095, 260 * p, 580 * p, 0.1, "sine", 0, 0.24);
  });
}

/** Warm glossy bead drop plink when choosing a wax seal color. */
export function playWaxDropSound() {
  haptic(12);
  withAudio((eng, now) => {
    const p = jitter(1, 0.04);
    tone(eng, now, 0.11, 520 * p, 270 * p, 0.145, "sine", 0, 0.36);
    tone(eng, now + 0.022, 0.075, 1140 * p, 920 * p, 0.045, "triangle", 0, 0.38);
  });
}

/** Bright sparkle arpeggio when triggering Random Studio Inspiration. */
export function playInspireSound() {
  haptic([10, 35, 16]);
  withAudio((eng, now) => {
    const notes = [659.25, 783.99, 987.77, 1318.51];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.052;
      const pan = (idx - 1.5) * 0.16;
      tone(eng, t, 0.44, freq, freq, 0.1, "sine", pan, 0.65);
      tone(eng, t, 0.24, freq * 2, freq * 2, 0.032, "triangle", pan, 0.55);
    });
  });
}
