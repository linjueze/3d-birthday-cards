import { drawingCanvas } from "./drawing-canvas";
import * as THREE from "three";
import type { TemplateSlug } from "./cards";

function makeCanvas(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void) {
  const canvas = drawingCanvas();
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function glowSprite() {
  return makeCanvas(128, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, "rgba(255, 245, 210, 1)");
    g.addColorStop(.28, "rgba(255, 212, 128, .72)");
    g.addColorStop(.62, "rgba(255, 178, 86, .22)");
    g.addColorStop(1, "rgba(255, 170, 70, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

function candleFlicker(t: number, phase: number) {
  return Math.sin(t * 7.2 + phase) * .5 + Math.sin(t * 13.4 + phase * 1.9) * .3 + Math.cos(t * 4.3 + phase) * .2;
}

function flameSprite() {
  return makeCanvas(128, (ctx, s) => {
    ctx.translate(s / 2, s * .72);
    const outer = ctx.createRadialGradient(0, -14, 2, 0, -14, 38);
    outer.addColorStop(0, "rgba(255, 250, 224, .95)");
    outer.addColorStop(.42, "rgba(255, 205, 108, .75)");
    outer.addColorStop(.82, "rgba(245, 148, 52, .25)");
    outer.addColorStop(1, "rgba(240, 120, 40, 0)");
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.bezierCurveTo(-22, 6, -16, -26, 0, -52);
    ctx.bezierCurveTo(16, -26, 22, 6, 0, 12);
    ctx.fill();

    const core = ctx.createRadialGradient(0, -8, 1, 0, -8, 18);
    core.addColorStop(0, "rgba(255, 255, 248, 1)");
    core.addColorStop(.65, "rgba(255, 232, 165, .85)");
    core.addColorStop(1, "rgba(255, 195, 95, 0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(-10, 2, -8, -14, 0, -28);
    ctx.bezierCurveTo(8, -14, 10, 2, 0, 6);
    ctx.fill();
  });
}

function starSprite() {
  return makeCanvas(128, (ctx, s) => {
    const c = s / 2;
    const halo = ctx.createRadialGradient(c, c, 0, c, c, c * .78);
    halo.addColorStop(0, "rgba(255, 246, 214, .95)");
    halo.addColorStop(.35, "rgba(246, 214, 138, .42)");
    halo.addColorStop(1, "rgba(246, 214, 138, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, s, s);

    ctx.fillStyle = "#fff6db";
    ctx.beginPath();
    const outer = s * .42;
    const inner = s * .075;
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / 4;
      const x = c + Math.cos(a) * r;
      const y = c + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  });
}

function cometSprite() {
  const canvas = drawingCanvas();
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createLinearGradient(8, 32, 246, 32);
  grad.addColorStop(0, "rgba(255, 232, 170, 0)");
  grad.addColorStop(.52, "rgba(255, 224, 148, .35)");
  grad.addColorStop(.86, "rgba(255, 244, 206, .88)");
  grad.addColorStop(1, "rgba(255, 252, 238, 1)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(8, 32);
  ctx.quadraticCurveTo(145, 25, 244, 28);
  ctx.lineTo(244, 36);
  ctx.quadraticCurveTo(145, 39, 8, 32);
  ctx.fill();

  const head = ctx.createRadialGradient(240, 32, 1, 240, 32, 18);
  head.addColorStop(0, "rgba(255, 255, 245, 1)");
  head.addColorStop(.45, "rgba(255, 228, 152, .7)");
  head.addColorStop(1, "rgba(255, 220, 140, 0)");
  ctx.fillStyle = head;
  ctx.fillRect(216, 8, 40, 48);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function petalSprite() {
  return makeCanvas(128, (ctx, s) => {
    ctx.translate(s / 2, s / 2);
    ctx.rotate(-.25);
    const g = ctx.createRadialGradient(-8, -10, 4, 0, 0, 48);
    g.addColorStop(0, "rgba(255, 235, 233, .96)");
    g.addColorStop(.55, "rgba(240, 186, 186, .9)");
    g.addColorStop(1, "rgba(210, 138, 142, .8)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.bezierCurveTo(32, -32, 36, 18, 0, 42);
    ctx.bezierCurveTo(-34, 22, -30, -30, 0, -40);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 244, 240, .45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.quadraticCurveTo(4, 0, -2, 30);
    ctx.stroke();
  });
}

function confettiSprite() {
  return makeCanvas(64, (ctx, s) => {
    const g = ctx.createLinearGradient(12, 8, 52, 56);
    g.addColorStop(0, "#fff4cf");
    g.addColorStop(.45, "#e6c077");
    g.addColorStop(.8, "#fff0bd");
    g.addColorStop(1, "#c49448");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(14, 18, 36, 24, 6);
    ctx.fill();
  });
}

export interface FoilSheen {
  mesh: THREE.Mesh;
  setMap: (texture: THREE.Texture) => void;
  setHeightMap: (texture: THREE.Texture | null, scale: number) => void;
  update: (elapsed: number, yaw: number, pitch: number, open: number, reduced: boolean) => void;
}

/**
 * Flowing diagonal 24K gold-foil sheen + interactive micro-crystal metallic sparkle,
 * masked strictly by foil.webp's alpha and displaced in lockstep with height.webp relief.
 */
export function createFoilSheen(width: number, height: number, foilMap: THREE.Texture, darkTheme: boolean): FoilSheen {
  const blankHeight = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blankHeight.needsUpdate = true;
  const baseSheenOpacity = darkTheme ? .62 : .26;
  const uniforms = {
    uMap: { value: foilMap },
    uHeight: { value: blankHeight as THREE.Texture },
    uDispScale: { value: 0 },
    uSweep: { value: 0 },
    uTilt: { value: new THREE.Vector2(0, 0) },
    uOpacity: { value: baseSheenOpacity },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform sampler2D uHeight;
      uniform float uDispScale;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float h = texture2D(uHeight, uv).r;
        vec3 displaced = position + normal * (h * uDispScale);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uSweep;
      uniform vec2 uTilt;
      uniform float uOpacity;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.04) discard;
        float diag = vUv.x * 0.78 + (1.0 - vUv.y) * 0.62;
        // Restrained, narrow specular breath only along metallic strokes
        float band1 = exp(-pow((diag - uSweep) * 8.2, 2.0));
        // Interactive tilt sheen: zero when resting flat, emerges gracefully ONLY while tilting
        float tiltAmt = clamp(length(uTilt) * 2.4, 0.0, 1.0);
        float tiltCenter = 0.64 + uTilt.x * 0.78 - uTilt.y * 0.54;
        float band2 = exp(-pow((diag - tiltCenter) * 6.0, 2.0)) * 0.52 * tiltAmt;

        // Whisper-subtle 24K micro-foil glints ONLY during active rotation
        vec2 cell = floor(vUv * vec2(300.0, 400.0));
        float seed = hash21(cell);
        float sparkle = pow(max(0.0, sin(seed * 6.2831 + uTilt.x * 14.0 + uTilt.y * 11.0)), 22.0);
        float microGlint = sparkle * tiltAmt * band2 * 0.65;

        float glint = (band1 * 0.45 + band2 + microGlint) * tex.a * uOpacity;
        vec3 warmGold = mix(vec3(0.96, 0.80, 0.46), vec3(1.0, 0.94, 0.78), clamp(band1 + microGlint, 0.0, 1.0));
        gl_FragColor = vec4(warmGold * glint, glint);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height, 64, 84), material);
  mesh.renderOrder = 4;

  return {
    mesh,
    setMap(texture: THREE.Texture) {
      uniforms.uMap.value = texture;
    },
    setHeightMap(texture: THREE.Texture | null, scale: number) {
      uniforms.uHeight.value = texture ?? blankHeight;
      uniforms.uDispScale.value = texture ? scale : 0;
    },
    update(elapsed: number, yaw: number, pitch: number, open: number, reduced: boolean) {
      const vis = Math.max(0, 1 - open * 3.2);
      mesh.visible = vis > .01;
      if (!mesh.visible) return;
      const cycle = (elapsed % 7.2) / 2.6;
      const sweep = reduced ? -2.0 : (cycle <= 1 ? -0.35 + cycle * 2.15 : 2.2);
      uniforms.uSweep.value = sweep;
      uniforms.uTilt.value.set(yaw, pitch);
      uniforms.uOpacity.value = baseSheenOpacity * vis;
    },
  };
}

export interface CoverLivingFX {
  group: THREE.Group;
  update: (elapsed: number, open: number, reduced: boolean) => void;
}

/**
 * Theme-specific 3D living micro-animations anchored cleanly onto the front cover plane.
 * All layers stay inside the card face and fade away gracefully as the cover opens.
 */
export function createCoverLivingFX(slug: TemplateSlug, surfaceZ: (x: number, y: number) => number): CoverLivingFX {
  const group = new THREE.Group();
  const updaters: ((elapsed: number, vis: number, reduced: boolean) => void)[] = [];

  if (slug === "candlelight-cake") {
    const flameTex = flameSprite();
    const glowTex = glowSprite();
    const starTex = starSprite();

    // Calibrated exact wick positions on candlelight-cake/base.webp
    const candles = [
      { x: -.199, y: .333, phase: .0, scale: .92 },
      { x: .004, y: .367, phase: 1.7, scale: 1.04 },
      { x: .201, y: .322, phase: 3.1, scale: .92 },
    ];
    for (const c of candles) {
      const haloMat = new THREE.MeshBasicMaterial({
        map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .48,
      });
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(.46 * c.scale, .46 * c.scale), haloMat);
      halo.position.set(c.x, c.y + .02, .002);
      halo.renderOrder = 5;

      const flameMat = new THREE.MeshBasicMaterial({
        map: flameTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .78,
      });
      const flame = new THREE.Mesh(new THREE.PlaneGeometry(.15 * c.scale, .23 * c.scale), flameMat);
      flame.position.set(c.x, c.y + .035, .005);
      flame.renderOrder = 6;
      group.add(halo, flame);

      updaters.push((t, vis, reduced) => {
        const flick = reduced ? 0 : candleFlicker(t, c.phase);
        const sway = reduced ? 0 : Math.sin(t * 3.7 + c.phase) * .055;
        flame.scale.set(1 - flick * .06, 1 + flick * .12, 1);
        flame.rotation.z = sway;
        flameMat.opacity = (.74 + flick * .14) * vis;
        const haloPulse = 1 + flick * .09;
        halo.scale.setScalar(haloPulse);
        haloMat.opacity = (.42 + flick * .1) * vis;
      });
    }

    // 10 rising golden wish embers / micro-sparkles above the candles
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: starTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
      });
      const size = .055 + (i % 3) * .022;
      const spark = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      spark.renderOrder = 6;
      group.add(spark);
      const baseX = (i % 3 - 1) * .21 + Math.sin(i * 2.1) * .09;
      const speed = .14 + (i % 4) * .03;
      const offset = i * .37;
      const depthZ = .025 + (i % 4) * .022;
      updaters.push((t, vis, reduced) => {
        if (reduced) { mat.opacity = 0; return; }
        const p = (t * speed + offset) % 1;
        spark.position.set(baseX + Math.sin(p * Math.PI * 2 + i) * .06, .34 + p * .58, depthZ + p * .035);
        const fade = Math.sin(p * Math.PI);
        const twinkle = .65 + .35 * Math.sin(t * 6.5 + i * 2.3);
        mat.opacity = fade * twinkle * .72 * vis;
        spark.scale.setScalar(.7 + fade * .45);
      });
    }
  } else if (slug === "starry-wish") {
    const starTex = starSprite();
    const cometTex = cometSprite();

    // 12 twinkling stars inside the midnight-indigo arch
    const stars = [
      [-.62, .62, .11], [-.34, .34, .08], [.42, .48, .12], [.62, .18, .09],
      [-.54, -.04, .08], [.54, -.36, .11], [-.44, -.72, .09], [.18, -.92, .1],
      [.64, -.82, .08], [-.06, .14, .07], [.34, -.12, .08], [-.66, .26, .09],
    ] as const;
    stars.forEach(([sx, sy, sz], i) => {
      const mat = new THREE.MeshBasicMaterial({
        map: starTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .6,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), mat);
      mesh.position.set(sx, sy, .005);
      mesh.renderOrder = 5;
      group.add(mesh);
      updaters.push((t, vis, reduced) => {
        const tw = reduced ? .55 : .25 + .75 * (.5 + .5 * Math.sin(t * (2.2 + (i % 4) * .55) + i * 1.4));
        mat.opacity = tw * .82 * vis;
        mesh.scale.setScalar(.72 + tw * .42);
      });
    });

    // 3 hanging gold star glints swaying softly like a delicate wind chime
    const pendants = [
      { ax: -.70, ay: .65, len: .62, phase: .2 },
      { ax: .02, ay: -.35, len: .56, phase: 1.8 },
      { ax: .38, ay: -.30, len: .42, phase: 3.1 },
    ];
    for (const p of pendants) {
      const mat = new THREE.MeshBasicMaterial({
        map: starTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .7,
      });
      const glint = new THREE.Mesh(new THREE.PlaneGeometry(.15, .15), mat);
      glint.renderOrder = 6;
      group.add(glint);
      updaters.push((t, vis, reduced) => {
        const angle = reduced ? 0 : Math.sin(t * 1.35 + p.phase) * .065;
        glint.position.set(p.ax + Math.sin(angle) * p.len, p.ay - Math.cos(angle) * p.len, .007);
        const pulse = reduced ? .6 : .55 + .45 * Math.sin(t * 3.2 + p.phase);
        mat.opacity = pulse * .85 * vis;
      });
    }

    // Periodic golden shooting-star comet streaking gracefully across the upper-right indigo sky
    const cometMat = new THREE.MeshBasicMaterial({
      map: cometTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
    });
    const comet = new THREE.Mesh(new THREE.PlaneGeometry(.82, .20), cometMat);
    comet.rotation.z = -.48;
    comet.renderOrder = 6;
    group.add(comet);
    updaters.push((t, vis, reduced) => {
      if (reduced) { cometMat.opacity = 0; return; }
      const cycle = t % 4.8;
      if (cycle > 1.25) { cometMat.opacity = 0; return; }
      const p = cycle / 1.25;
      const ease = 1 - Math.pow(1 - p, 2);
      comet.position.set(.05 + ease * .72, .56 - ease * .38, .008);
      cometMat.opacity = Math.sin(p * Math.PI) * .92 * vis;
    });
  } else if (slug === "bloom-garden") {
    const petalTex = petalSprite();
    const glowTex = glowSprite();

    // 6 translucent hand-painted blush rose petals gently drifting & rotating across the botanical arch
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: petalTex, transparent: true, depthWrite: false, opacity: 0,
      });
      const size = .15 + (i % 3) * .035;
      const petal = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      petal.renderOrder = 6;
      group.add(petal);
      const startX = -.68 + (i / 5) * 1.1;
      const speed = .072 + (i % 3) * .018;
      const offset = i * .19;
      const depthZ = .035 + (i % 3) * .032;
      updaters.push((t, vis, reduced) => {
        if (reduced) { mat.opacity = 0; return; }
        const p = (t * speed + offset) % 1;
        const x = startX + p * .42 + Math.sin(p * Math.PI * 2.4 + i) * .12;
        const y = .74 - p * 1.56;
        petal.position.set(x, y, depthZ + Math.sin(p * Math.PI) * .025);
        petal.rotation.z = t * (.45 + (i % 3) * .18) + i;
        petal.rotation.x = Math.sin(t * 1.4 + i) * .5;
        const fade = Math.sin(p * Math.PI);
        mat.opacity = Math.min(1, fade * 1.35) * .84 * vis;
      });
    }

    // 8 warm golden pollen motes drifting softly near the wreath & mini wax-sealed envelope
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
      });
      const size = .075 + (i % 3) * .025;
      const mote = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      mote.renderOrder = 5;
      group.add(mote);
      const ang = (i / 8) * Math.PI * 2;
      const rad = .42 + (i % 3) * .16;
      const moteZ = .022 + (i % 4) * .018;
      updaters.push((t, vis, reduced) => {
        const a = ang + (reduced ? 0 : t * .18);
        mote.position.set(Math.cos(a) * rad, -.18 + Math.sin(a) * rad * 1.05 + (reduced ? 0 : Math.sin(t * 1.1 + i) * .04), moteZ);
        const pulse = reduced ? .45 : .3 + .7 * (.5 + .5 * Math.sin(t * 2.1 + i * 1.7));
        mat.opacity = pulse * .55 * vis;
      });
    }
  } else if (slug === "confetti-atelier") {
    const confTex = confettiSprite();
    const starTex = starSprite();
    const glowTex = glowSprite();

    // 12 champagne-gold foil confetti ribbons & stars drifting down and tumbling with metallic glints
    for (let i = 0; i < 12; i++) {
      const isStar = i % 3 === 0;
      const mat = new THREE.MeshBasicMaterial({
        map: isStar ? starTex : confTex,
        transparent: true,
        depthWrite: false,
        blending: isStar ? THREE.AdditiveBlending : THREE.NormalBlending,
        opacity: 0,
      });
      const w = isStar ? .11 : .085;
      const h = isStar ? .11 : .055;
      const piece = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      piece.renderOrder = 6;
      group.add(piece);
      const baseX = -.74 + ((i * 37) % 100) / 100 * 1.48;
      const speed = .095 + (i % 4) * .022;
      const offset = i * .13;
      const confZ = .03 + (i % 4) * .026;
      updaters.push((t, vis, reduced) => {
        if (reduced) { mat.opacity = 0; return; }
        const p = (t * speed + offset) % 1;
        const x = baseX + Math.sin(p * Math.PI * 2.6 + i) * .1;
        const y = .76 - p * 1.66;
        piece.position.set(x, y, confZ + Math.sin(p * Math.PI) * .02);
        piece.rotation.z = t * (1.2 + (i % 3) * .4) + i;
        // Simulate 3D foil ribbon flip shimmer
        const flip = Math.cos(t * (2.6 + (i % 3) * .7) + i);
        piece.scale.set(1, isStar ? .8 + Math.abs(flip) * .35 : .25 + Math.abs(flip) * .75, 1);
        const fade = Math.sin(p * Math.PI);
        mat.opacity = Math.min(1, fade * 1.4) * (isStar ? .85 : .88) * vis;
      });
    }

    // 4 gentle buoyant specular gleams breathing softly over the balloon cluster
    const gleams = [[-.26, .08], [.28, .04], [.01, .26], [.02, -.14]] as const;
    gleams.forEach(([gx, gy], i) => {
      const mat = new THREE.MeshBasicMaterial({
        map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .35,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(.34, .34), mat);
      mesh.position.set(gx, gy, .004);
      mesh.renderOrder = 5;
      group.add(mesh);
      updaters.push((t, vis, reduced) => {
        const floatY = reduced ? 0 : Math.sin(t * 1.7 + i * 1.4) * .03;
        mesh.position.y = gy + floatY;
        const pulse = reduced ? .32 : .24 + .22 * (.5 + .5 * Math.sin(t * 2.2 + i * 1.8));
        mat.opacity = pulse * vis;
      });
    });
  } else if (slug === "sakura-mail") {
    const petalTex = petalSprite();
    const glowTex = glowSprite();
    const starTex = starSprite();

    // Sparse petals leave the pale ink and envelope folds readable.
    const petalCount = 7;
    for (let i = 0; i < petalCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: petalTex, transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide,
      });
      const size = .12 + (i % 4) * .026;
      const petal = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      petal.renderOrder = 6;
      group.add(petal);
      const startX = -.86 + (i / (petalCount - 1)) * 1.48;
      const speed = .058 + (i % 4) * .016;
      const offset = i * .13;
      const petalZ = .028 + (i % 4) * .021;
      updaters.push((t, vis, reduced) => {
        if (reduced) { mat.opacity = 0; return; }
        const p = (t * speed + offset) % 1;
        const x = startX + p * .52 + Math.sin(p * Math.PI * 2.4 + i) * .15;
        const y = 1.02 - p * 2.04;
        petal.position.set(x, y, petalZ + Math.sin(p * Math.PI) * .035);
        petal.rotation.z = t * (.42 + (i % 3) * .18) + i * .9;
        petal.rotation.x = Math.sin(t * 1.65 + i) * .72;
        petal.rotation.y = Math.cos(t * 1.25 + i * 1.3) * .62;
        const fade = Math.sin(p * Math.PI);
        mat.opacity = Math.min(1, fade * 1.4) * .88 * vis;
      });
    }

    // Elevated 3D wing-shimmer halos & crisp star glints hovering over the two embossed gold butterflies
    const butterflies = [
      { x: .156, y: .458, size: .29, phase: .2 },
      { x: .655, y: .707, size: .34, phase: 2.1 },
    ];
    for (const b of butterflies) {
      const haloMat = new THREE.MeshBasicMaterial({
        map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .38,
      });
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(b.size, b.size), haloMat);
      halo.renderOrder = 5;

      const glintMat = new THREE.MeshBasicMaterial({
        map: starTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .62,
      });
      const glint = new THREE.Mesh(new THREE.PlaneGeometry(.115, .115), glintMat);
      glint.renderOrder = 6;
      group.add(halo, glint);

      updaters.push((t, vis, reduced) => {
        const flutter = reduced ? .5 : .32 + .68 * (.5 + .5 * Math.sin(t * 3.4 + b.phase));
        const bob = reduced ? 0 : Math.sin(t * 1.9 + b.phase) * .026;
        const z = surfaceZ(b.x, b.y);
        halo.position.set(b.x, b.y + bob, z + .015);
        glint.position.set(b.x, b.y + bob, z + .022);
        glint.rotation.z = reduced ? 0 : Math.sin(t * 1.4 + b.phase) * .25;
        haloMat.opacity = (.06 + flutter * .15) * vis;
        glintMat.opacity = (.17 + flutter * .37) * vis;
        glint.scale.setScalar(.74 + flutter * .42);
      });
    }

    // Glossy 3D ruby-heart wax seal breathing specular highlight at envelope center
    const sealGlintMat = new THREE.MeshBasicMaterial({
      map: starTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .48,
    });
    const sealGlint = new THREE.Mesh(new THREE.PlaneGeometry(.15, .15), sealGlintMat);
    sealGlint.position.set(-.025, -.385, .042);
    sealGlint.renderOrder = 6;
    group.add(sealGlint);
    updaters.push((t, vis, reduced) => {
      const pulse = reduced ? .45 : .32 + .42 * (.5 + .5 * Math.sin(t * 2.4));
      sealGlint.position.z = surfaceZ(sealGlint.position.x, sealGlint.position.y) + .022;
      sealGlintMat.opacity = pulse * vis;
      sealGlint.scale.setScalar(.78 + pulse * .34);
    });

    // 9 multi-Z rising golden stardust motes floating near the ribbon-tied love letter
    for (let i = 0; i < 9; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: starTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
      });
      const size = .052 + (i % 3) * .022;
      const mote = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      mote.renderOrder = 6;
      group.add(mote);
      const baseX = -.64 + (i / 8) * 1.28;
      const speed = .095 + (i % 3) * .024;
      const offset = i * .23;
      const moteZ = .024 + (i % 3) * .038;
      updaters.push((t, vis, reduced) => {
        if (reduced) { mat.opacity = 0; return; }
        const p = (t * speed + offset) % 1;
        mote.position.set(baseX + Math.sin(p * Math.PI * 2 + i) * .09, -.74 + p * 1.38, moteZ);
        const fade = Math.sin(p * Math.PI);
        mat.opacity = fade * (.58 + .35 * Math.sin(t * 5.2 + i * 2.1)) * .70 * vis;
      });
    }
  } else if (slug === "teddy-birthday") {
    const starTex = starSprite();
    // Wick tip is pixel (423, 527) on the 768 × 1024 print. Place the pivot
    // at the base of the flame so flicker never separates it from the wick.
    const wickX = .15844, wickY = -.06094;
    // Reuse the cake's translucent flame and glow. Pivot at the bottom of
    // the Bézier flame, keeping the halo on the candle side of the cheek.
    const haloMat = new THREE.MeshBasicMaterial({
      map: glowSprite(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(.37, .37), haloMat);
    halo.renderOrder = 5;
    const flameMat = new THREE.MeshBasicMaterial({
      map: flameSprite(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const height = .34;
    const shape = new THREE.PlaneGeometry(.27, height);
    shape.translate(0, height * (.72 + 12 / 128 - .5), 0);
    const flame = new THREE.Mesh(shape, flameMat);
    flame.renderOrder = 6;
    group.add(halo, flame);

    updaters.push((t, vis, reduced) => {
      const flick = reduced ? 0 : candleFlicker(t, 0);
      const z = surfaceZ(wickX, wickY);
      flame.position.set(wickX, wickY, z + .012);
      flame.scale.set(1 - flick * .06, 1 + flick * .12, 1);
      flame.rotation.z = -.055 + (reduced ? 0 : Math.sin(t * 3.7) * .055);
      flameMat.opacity = (.62 + flick * .12) * vis;
      halo.position.set(wickX + .01, wickY + .068, z + .009);
      halo.scale.setScalar(1 + flick * .09);
      haloMat.opacity = (.22 + flick * .06) * vis;
    });

    // Delicate warm star glint on the upper-left highlight of the golden heart balloon
    const balloonGlintMat = new THREE.MeshBasicMaterial({
      map: starTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .52,
    });
    const balloonGlint = new THREE.Mesh(new THREE.PlaneGeometry(.15, .15), balloonGlintMat);
    balloonGlint.position.set(.56, .76, .062);
    balloonGlint.renderOrder = 6;
    group.add(balloonGlint);

    updaters.push((t, vis, reduced) => {
      const floatY = reduced ? 0 : Math.sin(t * 1.6) * .022;
      const floatX = reduced ? 0 : Math.cos(t * 1.2) * .014;
      balloonGlint.position.set(.56 + floatX * .7, .76 + floatY, surfaceZ(.56, .76) + .022);
      const pulse = reduced ? .35 : .28 + .32 * (.5 + .5 * Math.sin(t * 2.3));
      balloonGlintMat.opacity = pulse * vis;
      balloonGlint.scale.setScalar(.78 + pulse * .45);
      balloonGlint.rotation.z = reduced ? 0 : t * .25;
    });

    // 10 multi-Z warm golden wish embers & buoyant party sparkles drifting in 3D space in front of teddy & cupcake
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: starTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
      });
      const size = .052 + (i % 3) * .024;
      const ember = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      ember.renderOrder = 6;
      group.add(ember);
      // Keep the eyes, muzzle and the space above the wick clear.
      const baseX = i % 2 === 0 ? -.68 - (i % 5) * .082 : .46 + (i % 5) * .107;
      const speed = .10 + (i % 4) * .025;
      const offset = i * .21;
      const emberZ = .028 + (i % 4) * .040;
      updaters.push((t, vis, reduced) => {
        if (reduced) { mat.opacity = 0; return; }
        const p = (t * speed + offset) % 1;
        const startY = i < 6 ? wickY - .19 : -.65;
        ember.position.set(baseX + Math.sin(p * Math.PI * 2 + i) * .046, startY + p * (i < 6 ? .82 : 1.38), emberZ);
        const fade = Math.sin(p * Math.PI);
        const twinkle = .62 + .38 * Math.sin(t * 6.0 + i * 2.1);
        mat.opacity = fade * twinkle * .78 * vis;
        ember.scale.setScalar(.74 + fade * .48);
      });
    }
  } else if (slug === "atelier-tea") {
    const starTex = starSprite();
    const glowTex = glowSprite();

    // Calibrated exact berry-tart golden sparkler burst tip on atelier-tea/base.webp (elevated in 3D Z!)
    const spX = .593;
    const spY = .433;
    const spHaloMat = new THREE.MeshBasicMaterial({
      map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .60,
    });
    const spHalo = new THREE.Mesh(new THREE.PlaneGeometry(.46, .46), spHaloMat);
    spHalo.position.set(spX, spY, .042);
    spHalo.renderOrder = 5;

    const spCoreMat = new THREE.MeshBasicMaterial({
      map: starTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .94,
    });
    const spCore = new THREE.Mesh(new THREE.PlaneGeometry(.28, .28), spCoreMat);
    spCore.position.set(spX, spY, .062);
    spCore.renderOrder = 6;
    group.add(spHalo, spCore);

    updaters.push((t, vis, reduced) => {
      const crackle = reduced ? 0 : Math.sin(t * 11.5) * .4 + Math.sin(t * 19.3 + 1.1) * .35 + Math.cos(t * 7.2) * .25;
      spCore.position.z = surfaceZ(spX, spY) + .024;
      spHalo.position.z = spCore.position.z - .006;
      spCore.scale.setScalar(.88 + crackle * .26);
      spCore.rotation.z = reduced ? 0 : t * .62;
      spCoreMat.opacity = (.82 + crackle * .18) * vis;
      spHalo.scale.setScalar(.96 + crackle * .16);
      spHaloMat.opacity = (.31 + crackle * .1) * vis;
    });

    // 14 multi-Z 3D arching golden sparks bursting outward in real 3D trajectories around the sparkler tip!
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: starTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
      });
      const size = .044 + (i % 3) * .020;
      const spark = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      spark.renderOrder = 6;
      group.add(spark);
      const angle = (i / 14) * Math.PI * 2 + .22;
      const speed = .50 + (i % 4) * .14;
      const offset = i * .17;
      const zArc = .012 + (i % 4) * .018;
      updaters.push((t, vis, reduced) => {
        if (reduced) { mat.opacity = 0; return; }
        const p = (t * speed + offset) % 1;
        const r = .03 + p * .31;
        spark.position.set(
          spX + Math.cos(angle) * r,
          spY + Math.sin(angle) * r - p * p * .11,
          spCore.position.z + p * zArc + Math.sin(p * Math.PI) * .035,
        );
        const fade = Math.sin(p * Math.PI);
        mat.opacity = fade * .90 * vis;
        spark.scale.setScalar(.55 + (1 - p) * .68);
      });
    }

    // 10 multi-Z silky curling warm tea-steam wisps & rising golden stars floating out of the rose porcelain teacup
    for (let i = 0; i < 10; i++) {
      const isStar = i % 2 === 0;
      const mat = new THREE.MeshBasicMaterial({
        map: isStar ? starTex : glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
      });
      const size = isStar ? .068 + (i % 3) * .018 : .18 + (i % 3) * .04;
      const wisp = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      wisp.renderOrder = isStar ? 6 : 5;
      group.add(wisp);
      const speed = .095 + (i % 4) * .022;
      const offset = i * .19;
      const wispZ = .026 + (i % 4) * .036;
      updaters.push((t, vis, reduced) => {
        if (reduced) { mat.opacity = 0; return; }
        const p = (t * speed + offset) % 1;
        const x = -.499 + Math.sin(p * Math.PI * 2.3 + i) * .16 + (i % 2 ? .04 : -.04);
        const y = -.18 + p * 1.02;
        wisp.position.set(x, y, wispZ + p * .03);
        const fade = Math.sin(p * Math.PI);
        mat.opacity = fade * (isStar ? .58 : .21) * vis;
        wisp.scale.setScalar(isStar ? (.72 + fade * .42) : (.75 + p * .72));
      });
    }

    // Subtle gilded brass cake-stand & porcelain teacup rim shimmer glints
    const glints = [
      { x: .36, y: -.22, z: .044, phase: .4 },
      { x: -.32, y: -.52, z: .040, phase: 2.3 },
    ];
    for (const g of glints) {
      const mat = new THREE.MeshBasicMaterial({
        map: starTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .45,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(.14, .14), mat);
      mesh.position.set(g.x, g.y, g.z);
      mesh.renderOrder = 6;
      group.add(mesh);
      updaters.push((t, vis, reduced) => {
        const pulse = reduced ? .4 : .25 + .55 * (.5 + .5 * Math.sin(t * 2.6 + g.phase));
        mesh.position.z = surfaceZ(g.x, g.y) + .024;
        mat.opacity = pulse * vis;
        mesh.scale.setScalar(.72 + pulse * .45);
      });
    }
  }

  return {
    group,
    update(elapsed: number, open: number, reduced: boolean) {
      const vis = Math.max(0, 1 - open * 3.0);
      group.visible = vis > .01;
      if (!group.visible) return;
      for (const fn of updaters) fn(elapsed, vis, reduced);
    },
  };
}
