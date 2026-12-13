import * as THREE from "three";
import {
  COVER_MANIFEST, coverArt, getInitialCoverBase, insideArt, insideEmblemArt, isFullCoverBaseCached,
  linerArt, loadCoverArt, loadCoverBase, loadCoverPreview, loadInsideArt, loadInsidePreview, paperMaps,
  placeholderCoverArt, STICKER_BASE_SIZE, stickerArt,
} from "./art";
import { TEMPLATES, WAX_OPTIONS, type CardDraft, type PaperId, type TemplateSlug, type WaxId } from "./cards";
import { createCoverLivingFX, createFoilSheen } from "./scene-fx";

export const CARD_WIDTH = 3.12;
export const CARD_HEIGHT = 4.16;
export const ENVELOPE_WIDTH = 4.70;
export const ENVELOPE_HEIGHT = 3.02;

const CARD_DEPTH = .046;
const HALF_CARD = CARD_WIDTH / 2;
const COVER_CENTER = CARD_DEPTH + .015;

export function imageTexture(canvas: HTMLCanvasElement, color = true, anisotropy = 8) {
  const texture = new THREE.CanvasTexture(canvas);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

/**
 * Replaces a material's map with a fresh CanvasTexture and disposes the old one.
 * Required in WebGL2 (Three.js r180+) whenever canvas dimensions change (e.g. 240x320
 * inline preview -> 900x1200 WebP), because texStorage2D allocates immutable texture sizes.
 */
function replaceMap(material: THREE.MeshPhysicalMaterial, canvas: HTMLCanvasElement) {
  const previous = material.map;
  if (previous && previous.image === canvas) return;
  material.map = imageTexture(canvas);
  material.needsUpdate = true;
  previous?.dispose();
}

function studioMaterial(options: THREE.MeshPhysicalMaterialParameters) {
  return new THREE.MeshPhysicalMaterial({
    roughness: .87,
    metalness: 0,
    ...options,
  });
}

function heightNormal(source: HTMLCanvasElement, strength: number, channel = 0) {
  const size = document.createElement("canvas");
  size.width = 512;
  size.height = 682;
  const context = size.getContext("2d")!;
  context.drawImage(source, 0, 0, size.width, size.height);
  const original = context.getImageData(0, 0, size.width, size.height).data;
  const output = context.createImageData(size.width, size.height);
  const w = size.width;
  const h = size.height;
  const sample = (r: number, c: number) => original[(r * w + c) * 4 + channel];
  for (let row = 0; row < h; row++) {
    const rM1 = Math.max(0, row - 1);
    const rP1 = Math.min(h - 1, row + 1);
    const rM2 = Math.max(0, row - 2);
    const rP2 = Math.min(h - 1, row + 2);
    for (let col = 0; col < w; col++) {
      const cM1 = Math.max(0, col - 1);
      const cP1 = Math.min(w - 1, col + 1);
      const cM2 = Math.max(0, col - 2);
      const cP2 = Math.min(w - 1, col + 2);
      // Blend sharp 1px letterpress edge bite with smooth 2px sculptural curvature
      const dx = ((sample(row, cP1) - sample(row, cM1)) * .7 + (sample(row, cP2) - sample(row, cM2)) * .3) * strength / 255;
      const dy = ((sample(rP1, col) - sample(rM1, col)) * .7 + (sample(rP2, col) - sample(rM2, col)) * .3) * strength / 255;
      const normalLength = Math.hypot(dx, dy, 1);
      const index = (row * w + col) * 4;
      output.data[index] = 128 - dx / normalLength * 127;
      output.data[index + 1] = 128 + dy / normalLength * 127;
      output.data[index + 2] = 128 + 127 / normalLength;
      output.data[index + 3] = 255;
    }
  }
  context.putImageData(output, 0, 0);
  return imageTexture(size, false);
}

/**
 * Generates a silky-smooth grayscale displacement texture + subtle drop-shadow AO map
 * from height.webp so subdivided cover relief curves smoothly in 3D with zero stair-stepping.
 */
function buildReliefDisplacement(source: HTMLCanvasElement, illustration: HTMLCanvasElement, slug: TemplateSlug) {
  const w = 256;
  const h = 342;
  const dispCanvas = document.createElement("canvas");
  dispCanvas.width = w;
  dispCanvas.height = h;
  const dCtx = dispCanvas.getContext("2d")!;
  dCtx.filter = "blur(2.4px)";
  dCtx.drawImage(source, 0, 0, w, h);
  dCtx.filter = "none";

  // Mask displacement & AO shadow strictly to the actual foreground illustration alpha (relief.webp)
  // so outer mat-board frames, arch walls, and borders can NEVER produce stray vertical shadow bars!
  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = w;
  maskCanvas.height = h;
  const mCtx = maskCanvas.getContext("2d")!;
  mCtx.filter = "blur(2px)";
  mCtx.drawImage(illustration, 0, 0, w, h);
  mCtx.filter = "none";
  const maskData = mCtx.getImageData(0, 0, w, h).data;

  const smooth = (e0: number, e1: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  const dispImg = dCtx.getImageData(0, 0, w, h);
  const dd = dispImg.data;
  for (let row = 0; row < h; row++) {
    const v = row / h;
    const maskY = smooth(0.28, 0.35, v) * (1 - smooth(0.84, 0.90, v));
    for (let col = 0; col < w; col++) {
      const idx = (row * w + col) * 4;
      const alphaMask = Math.min(1, (maskData[idx + 3] / 255) * 1.45);
      const m = alphaMask * maskY;
      const val = Math.round(dd[idx] * m);
      dd[idx] = dd[idx + 1] = dd[idx + 2] = val;
      dd[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dispImg, 0, 0);

  const isSculptedTrio = slug === "atelier-tea" || slug === "teddy-birthday" || slug === "sakura-mail";
  const aoCanvas = document.createElement("canvas");
  aoCanvas.width = w;
  aoCanvas.height = h;
  const aCtx = aoCanvas.getContext("2d")!;
  aCtx.filter = isSculptedTrio ? "blur(6px)" : "blur(5.5px)";
  aCtx.drawImage(dispCanvas, slug === "teddy-birthday" ? 2.5 : isSculptedTrio ? 3.5 : 3, slug === "teddy-birthday" ? 4.0 : isSculptedTrio ? 5.5 : 5, w, h);
  aCtx.filter = "none";
  const img = aCtx.getImageData(0, 0, w, h);
  const d = img.data;
  const sr = slug === "starry-wish" ? 12 : slug === "confetti-atelier" ? 56 : slug === "atelier-tea" ? 48 : slug === "sakura-mail" ? 68 : 66;
  const sg = slug === "starry-wish" ? 22 : slug === "confetti-atelier" ? 18 : slug === "atelier-tea" ? 44 : slug === "sakura-mail" ? 38 : 48;
  const sb = slug === "starry-wish" ? 46 : slug === "confetti-atelier" ? 28 : slug === "atelier-tea" ? 32 : slug === "sakura-mail" ? 42 : 34;
  const maxAo = slug === "starry-wish" ? 0.24 : slug === "confetti-atelier" ? 0.20 : slug === "teddy-birthday" ? 0.16 : isSculptedTrio ? 0.24 : 0.20;
  for (let row = 0; row < h; row++) {
    const v = row / h;
    for (let col = 0; col < w; col++) {
      const u = col / w;
      const i = (row * w + col) * 4;
      const lum = d[i] / 255;
      const floor = isSculptedTrio ? 0.20 : 0.22;
      // Keep teddy's floating helium heart balloon 100% spotless with ZERO dark shadow behind it!
      let balloonAtten = 1;
      if (slug === "teddy-birthday") {
        const bx = smooth(0.48, 0.56, u);
        const by = 1 - smooth(0.46, 0.56, v);
        balloonAtten = 1 - bx * by;
      }
      const alpha = Math.pow(Math.max(0, lum - floor) / (1 - floor), 1.4) * maxAo * balloonAtten;
      d[i] = sr;
      d[i + 1] = sg;
      d[i + 2] = sb;
      d[i + 3] = Math.round(alpha * 255);
    }
  }
  aCtx.putImageData(img, 0, 0);

  return {
    displacement: imageTexture(dispCanvas, false),
    aoShadow: imageTexture(aoCanvas, true),
  };
}

/** Vertical letterpress hinge score-line texture subtle along the spine edge of the front cover. */
function scoreLineTexture() {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 32, 0);
  g.addColorStop(0, "rgba(62,42,30,0)");
  g.addColorStop(.38, "rgba(62,42,30,.14)");
  g.addColorStop(.54, "rgba(255,252,246,.34)");
  g.addColorStop(1, "rgba(255,252,246,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 64);
  return imageTexture(c, true);
}

export function buildPaperMaps() {
  const cache = new Map<PaperId, { normal: THREE.CanvasTexture; roughness: THREE.CanvasTexture }>();
  return {
    get(id: PaperId) {
      let entry = cache.get(id);
      if (!entry) {
        const maps = paperMaps(id);
        entry = { normal: imageTexture(maps.normal, false), roughness: imageTexture(maps.roughness, false) };
        cache.set(id, entry);
      }
      return entry;
    },
    values() {
      return cache.values();
    },
  };
}

export type ScenePaperMaps = ReturnType<typeof buildPaperMaps>;

function cardPlane(material: THREE.Material, x: number, z: number, back = false, segX = 1, segY = 1) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CARD_WIDTH, CARD_HEIGHT, segX, segY), material);
  mesh.position.set(x, 0, z);
  if (back) mesh.rotation.y = Math.PI;
  return mesh;
}

const RELIEF_DISP_SCALE = .050;

export function buildBook(
  slug: TemplateSlug,
  draft: CardDraft,
  allMaps: ScenePaperMaps,
  onMaterialChange: () => void,
  isPriority = true,
  metalEnv?: THREE.Texture,
) {
  const template = TEMPLATES.find((item) => item.slug === slug)!;
  const hasExternalMaps = Object.keys(COVER_MANIFEST[slug].maps ?? {}).length > 0;
  const artwork = hasExternalMaps ? placeholderCoverArt(slug) : coverArt(slug);
  const root = new THREE.Group();
  const hinge = new THREE.Group();
  hinge.position.set(-HALF_CARD, 0, COVER_CENTER);
  root.add(hinge);

  const spineEdge = studioMaterial({ color: new THREE.Color(template.color).lerp(new THREE.Color("#c9ae88"), .34) });
  // Refined satin champagne-gold outer cardstock edges (envMap scoped strictly to metallic edge)
  const gildedEdge = studioMaterial({
    color: "#d9b97a",
    roughness: .36,
    metalness: .62,
    clearcoat: .38,
    clearcoatRoughness: .28,
    envMap: metalEnv ?? null,
    envMapIntensity: .78,
  });
  // BoxGeometry face order: [+x right, -x left, +y top, -y bottom, +z front, -z back]
  const backEdgeMaterials = [gildedEdge, spineEdge, gildedEdge, gildedEdge, spineEdge, spineEdge];
  const coverEdgeMaterials = [gildedEdge, spineEdge, gildedEdge, gildedEdge, spineEdge, spineEdge];
  const backBoard = new THREE.Mesh(new THREE.BoxGeometry(CARD_WIDTH, CARD_HEIGHT, CARD_DEPTH), backEdgeMaterials);
  const coverBoard = new THREE.Mesh(new THREE.BoxGeometry(CARD_WIDTH, CARD_HEIGHT, CARD_DEPTH), coverEdgeMaterials);
  coverBoard.position.x = HALF_CARD;
  root.add(backBoard);
  hinge.add(coverBoard);

  const spine = new THREE.Mesh(new THREE.CylinderGeometry(.037, .037, CARD_HEIGHT, 24), spineEdge);
  spine.position.set(-HALF_CARD + .017, 0, COVER_CENTER / 2);
  root.add(spine);

  const isDarkCover = slug === "starry-wish" || slug === "confetti-atelier";
  const isSculptedTrio = slug === "atelier-tea" || slug === "teddy-birthday" || slug === "sakura-mail";
  const cardDispScale = isSculptedTrio ? .086 : RELIEF_DISP_SCALE;
  const baseFoilEnv = isDarkCover ? 1.05 : isSculptedTrio ? .78 : .58;

  // Frame 0: Paint the inline 240x320 NEW illustrated cover (or cached full-res base.webp) immediately —
  // matte cotton paper stays free of envMap glare so light cream covers keep 100% rich illustration contrast!
  const initialBase = hasExternalMaps ? getInitialCoverBase(slug) : artwork.base;
  const exterior = studioMaterial({
    map: imageTexture(initialBase),
    roughness: .86,
  });
  let reliefNormal: THREE.CanvasTexture | null = hasExternalMaps ? null : heightNormal(artwork.height, .78);
  let reliefDispTex: THREE.CanvasTexture | null = null;
  const reliefShadowMat = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    opacity: 0,
  });
  const relief = studioMaterial({
    map: imageTexture(artwork.illustration), normalMap: reliefNormal, normalScale: new THREE.Vector2(isSculptedTrio ? .88 : .64, isSculptedTrio ? .88 : .64),
    transparent: true, depthWrite: false, alphaTest: .025,
    clearcoat: isSculptedTrio ? .28 : .16, clearcoatRoughness: isSculptedTrio ? .44 : .58, roughness: isSculptedTrio ? .66 : .75,
  });
  const foil = studioMaterial({
    map: imageTexture(artwork.foil), normalMap: reliefNormal, normalScale: new THREE.Vector2(.68, .68),
    transparent: true, depthWrite: false, alphaTest: .035,
    clearcoat: .68, clearcoatRoughness: .22,
    roughness: .30, metalness: .66,
    envMap: metalEnv ?? null, envMapIntensity: baseFoilEnv,
    emissive: new THREE.Color("#8a6226"), emissiveIntensity: isDarkCover ? .07 : .03,
  });
  const foilSheen = createFoilSheen(CARD_WIDTH, CARD_HEIGHT, foil.map!, isDarkCover);
  foilSheen.mesh.position.set(HALF_CARD, 0, CARD_DEPTH / 2 + .0145);
  const livingFX = createCoverLivingFX(slug);
  livingFX.group.position.set(HALF_CARD, 0, CARD_DEPTH / 2 + .068);

  // Subtle debossed vertical letterpress score-line crease 3mm from the spine
  const scoreMat = new THREE.MeshBasicMaterial({
    map: scoreLineTexture(),
    transparent: true,
    depthWrite: false,
    opacity: isDarkCover ? .28 : .52,
  });
  const scoreLine = new THREE.Mesh(new THREE.PlaneGeometry(.055, CARD_HEIGHT - .04), scoreMat);
  scoreLine.position.set(.082, 0, CARD_DEPTH / 2 + .0025);
  scoreLine.renderOrder = 1;

  let active = true;
  let fullBaseApplied = !hasExternalMaps || isFullCoverBaseCached(slug);
  if (hasExternalMaps) {
    const priority = isPriority ? "high" : "low";
    if (!fullBaseApplied) {
      void loadCoverPreview(slug).then((previewCanvas) => {
        if (!active || fullBaseApplied || !previewCanvas) return;
        replaceMap(exterior, previewCanvas);
        onMaterialChange();
      }).catch(() => undefined);
    }
    void loadCoverBase(slug, priority).then((baseCanvas) => {
      if (!active || !baseCanvas) return;
      fullBaseApplied = true;
      replaceMap(exterior, baseCanvas);
      onMaterialChange();
    }).catch(() => undefined);
    void loadCoverArt(slug, priority).then((replacement) => {
      if (!active) return;
      fullBaseApplied = true;
      replaceMap(exterior, replacement.base);
      replaceMap(relief, replacement.illustration);
      replaceMap(foil, replacement.foil);
      foilSheen.setMap(foil.map!);
      if (replacement.height !== artwork.height) {
        reliefNormal?.dispose();
        reliefDispTex?.dispose();
        reliefShadowMat.map?.dispose();

        reliefNormal = heightNormal(replacement.height, isSculptedTrio ? 1.28 : .92);
        const sculpted = buildReliefDisplacement(replacement.height, replacement.illustration, slug);
        reliefDispTex = sculpted.displacement;

        relief.normalMap = foil.normalMap = reliefNormal;
        relief.displacementMap = foil.displacementMap = reliefDispTex;
        relief.displacementScale = cardDispScale;
        relief.displacementBias = 0;
        foil.displacementScale = cardDispScale;
        foil.displacementBias = .0035;
        foilSheen.setHeightMap(reliefDispTex, cardDispScale);

        reliefShadowMat.map = sculpted.aoShadow;
        reliefShadowMat.opacity = 1;
        reliefShadowMat.needsUpdate = true;
        relief.needsUpdate = foil.needsUpdate = true;
      }
      onMaterialChange();
    }).catch(() => undefined);
  }
  const panel = cardPlane(exterior, HALF_CARD, CARD_DEPTH / 2 + .001);
  const reliefShadow = cardPlane(reliefShadowMat, HALF_CARD, CARD_DEPTH / 2 + .0035);
  const illustration = cardPlane(relief, HALF_CARD, CARD_DEPTH / 2 + .006, false, 64, 84);
  const gilding = cardPlane(foil, HALF_CARD, CARD_DEPTH / 2 + .010, false, 64, 84);
  reliefShadow.renderOrder = 1;
  illustration.renderOrder = 2;
  gilding.renderOrder = 3;
  hinge.add(panel, scoreLine, reliefShadow, illustration, gilding, foilSheen.mesh, livingFX.group);
  const backing = studioMaterial({ color: template.color, roughness: .8 });
  root.add(cardPlane(backing, 0, -CARD_DEPTH / 2 - .001, true));

  const themedDraft = { ...draft, template: slug };
  let currentSpotDim = 1;
  const basePaperTint = new THREE.Color("#ffffff");
  const recededTint = new THREE.Color("#faf4ec");

  function syncExteriorTint() {
    exterior.color.copy(basePaperTint);
    if (currentSpotDim < .999) {
      exterior.color.lerp(recededTint, (1 - currentSpotDim) * .28);
    }
    foil.envMapIntensity = baseFoilEnv * currentSpotDim;
  }

  function setSpotlight(dim: number) {
    if (Math.abs(dim - currentSpotDim) < .005) return;
    currentSpotDim = dim;
    syncExteriorTint();
  }
  const leftMaterial = studioMaterial({ map: imageTexture(insideArt({ ...draft, template: slug }, "left", false, false)) });
  const rightMaterial = studioMaterial({ map: imageTexture(insideArt({ ...draft, template: slug }, "right", false)) });
  const baseEmblem = insideEmblemArt({ ...draft, template: slug });
  const emblemMaterial = studioMaterial({
    map: imageTexture(baseEmblem), normalMap: heightNormal(baseEmblem, .7, 3), normalScale: new THREE.Vector2(.33, .33),
    transparent: true, alphaTest: .025, depthWrite: false, roughness: .71, clearcoat: .19,
  });
  const leftInner = cardPlane(leftMaterial, HALF_CARD, -CARD_DEPTH / 2 - .002, true);
  const leftEmblem = cardPlane(emblemMaterial, HALF_CARD, -CARD_DEPTH / 2 - .011, true);
  leftEmblem.renderOrder = 2;
  const rightInner = cardPlane(rightMaterial, 0, CARD_DEPTH / 2 + .002);
  hinge.add(leftInner, leftEmblem);
  root.add(rightInner);

  const stickerGroup = new THREE.Group();
  root.add(stickerGroup);
  const selection = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: selectionTexture(), transparent: true, opacity: .92, depthWrite: false,
    }),
  );
  selection.renderOrder = 6;
  selection.position.z = CARD_DEPTH / 2 + .031;
  selection.visible = false;
  stickerGroup.add(selection);
  const stickers = new Map<string, {
    type: CardDraft["stickers"][number]["type"];
    mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshPhysicalMaterial>;
    baseX: number;
    baseY: number;
    baseZ: number;
    baseScale: number;
    bornAt: number;
  }>();
  let stickersInitialized = false;

  function updateStickers(updated: CardDraft["stickers"], selected: string | null | undefined) {
    for (const [id, entry] of stickers) {
      if (updated.some((item) => item.id === id && item.type === entry.type)) continue;
      entry.mesh.removeFromParent();
      entry.mesh.geometry.dispose();
      entry.mesh.material.map?.dispose();
      entry.mesh.material.dispose();
      stickers.delete(id);
    }

    const now = performance.now();
    selection.visible = false;
    const geometrySize = STICKER_BASE_SIZE * CARD_WIDTH;
    updated.forEach((sticker, index) => {
      let entry = stickers.get(sticker.id);
      const x = (sticker.x - .5) * CARD_WIDTH;
      const y = (.5 - sticker.y) * CARD_HEIGHT;
      const z = CARD_DEPTH / 2 + .009 + index * .0005;
      if (!entry) {
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(geometrySize, geometrySize),
          studioMaterial({ map: imageTexture(stickerArt(sticker.type)), transparent: true, depthWrite: false, alphaTest: .035, roughness: .72 }),
        );
        entry = {
          type: sticker.type,
          mesh,
          baseX: x,
          baseY: y,
          baseZ: z,
          baseScale: sticker.scale,
          bornAt: stickersInitialized ? now : 0,
        };
        stickerGroup.add(mesh);
        stickers.set(sticker.id, entry);
      }
      const rotationZ = -((sticker.rotation ?? 0) * Math.PI) / 180;
      entry.baseX = x;
      entry.baseY = y;
      entry.baseZ = z;
      entry.baseScale = sticker.scale;
      entry.mesh.position.set(x, y, z);
      entry.mesh.scale.setScalar(sticker.scale);
      entry.mesh.rotation.z = rotationZ;
      entry.mesh.renderOrder = 4 + index * .01;
      if (sticker.id === selected) {
        selection.visible = true;
        selection.position.x = x;
        selection.position.y = y;
        selection.scale.setScalar(geometrySize * sticker.scale * 1.15);
        selection.rotation.z = rotationZ;
      }
    });
    stickersInitialized = true;
  }

  let paper: PaperId;
  let latestDraft: CardDraft = themedDraft;
  let leftKey = JSON.stringify([themedDraft.paper, themedDraft.birthday, themedDraft.motto ?? ""]);
  let rightKey = JSON.stringify([themedDraft.paper, themedDraft.recipient, themedDraft.message, themedDraft.sender, themedDraft.font, themedDraft.ink ?? "sepia"]);
  let stickersKey = "";

  let fullInsideApplied = false;
  void loadInsidePreview(slug).then((previewImg) => {
    if (!active || fullInsideApplied || !previewImg) return;
    replaceMap(leftMaterial, insideArt({ ...latestDraft, template: slug }, "left", false, false));
    onMaterialChange();
  }).catch(() => undefined);

  void loadInsideArt(slug).then((img) => {
    if (!active || !img) return;
    fullInsideApplied = true;
    replaceMap(leftMaterial, insideArt({ ...latestDraft, template: slug }, "left", false, false));
    onMaterialChange();
  }).catch(() => undefined);

  function update(next: CardDraft, selected?: string | null) {
    latestDraft = { ...next, template: slug };
    if (paper !== next.paper) {
      if (paper !== undefined) {
        const emblem = insideEmblemArt(latestDraft);
        emblemMaterial.map!.image = emblem;
        emblemMaterial.map!.needsUpdate = true;
        emblemMaterial.normalMap!.dispose();
        emblemMaterial.normalMap = heightNormal(emblem, .7, 3);
      }
      paper = next.paper;
      const maps = allMaps.get(paper)!;
      for (const material of [exterior, backing, leftMaterial, rightMaterial]) {
        material.normalMap = maps.normal;
        material.roughnessMap = maps.roughness;
        const inside = material === leftMaterial || material === rightMaterial;
        const scale = (paper === "watercolor" ? .35 : .22) * (inside ? .45 : 1);
        material.normalScale.set(scale, scale);
        material.roughness = paper === "pearl" ? .60 : .94;
        material.clearcoat = paper === "pearl" ? .31 : .02;
        material.needsUpdate = true;
      }
      syncExteriorTint();
      backing.color.set(template.color).multiply(new THREE.Color(paper === "kraft" ? "#ecd6b6" : "#ffffff"));
    }
    const nextLeftKey = JSON.stringify([latestDraft.paper, latestDraft.birthday, latestDraft.motto ?? ""]);
    if (nextLeftKey !== leftKey) {
      leftKey = nextLeftKey;
      replaceMap(leftMaterial, insideArt(latestDraft, "left", false, false));
    }
    const nextRightKey = JSON.stringify([latestDraft.paper, latestDraft.recipient, latestDraft.message, latestDraft.sender, latestDraft.font, latestDraft.ink ?? "sepia"]);
    if (nextRightKey !== rightKey) {
      rightKey = nextRightKey;
      replaceMap(rightMaterial, insideArt(latestDraft, "right", false));
    }
    const nextStickersKey = JSON.stringify([latestDraft.stickers, selected]);
    if (nextStickersKey !== stickersKey) {
      stickersKey = nextStickersKey;
      updateStickers(latestDraft.stickers, selected);
    }
  }

  function refreshText(next: CardDraft) {
    // Face fonts can finish loading after the initial paint.
    leftKey = "";
    rightKey = "";
    update(next);
  }

  function animate(elapsed: number, yaw: number, pitch: number, openFraction: number, reduced: boolean, draggingStickerId?: string | null) {
    const disp = reliefDispTex ? cardDispScale * Math.max(0, 1 - openFraction * 2.2) : 0;
    if (relief.displacementScale !== disp) {
      relief.displacementScale = disp;
      foil.displacementScale = disp;
      foilSheen.setHeightMap(reliefDispTex, disp);
    }
    if (reliefShadowMat.map) {
      reliefShadowMat.opacity = Math.max(0, 1 - openFraction * 2.8);
    }
    foilSheen.update(elapsed, yaw, pitch, openFraction, reduced);
    livingFX.update(elapsed, openFraction, reduced);
    if (stickers.size) {
      const now = performance.now();
      for (const [id, entry] of stickers) {
        let liftZ = 0;
        let scaleMul = 1;
        if (!reduced && entry.bornAt > 0) {
          const age = (now - entry.bornAt) / 320;
          if (age < 1) {
            const inv = 1 - age;
            liftZ += inv * inv * .16;
            scaleMul *= 1 + Math.sin(age * Math.PI * 1.45) * inv * .26;
          } else {
            entry.bornAt = 0;
          }
        }
        if (id === draggingStickerId) {
          liftZ += .095;
          scaleMul *= 1.08;
        }
        entry.mesh.position.z = entry.baseZ + liftZ;
        entry.mesh.scale.setScalar(entry.baseScale * scaleMul);
      }
    }
  }

  update({ ...draft, template: slug });
  return { slug, root, hinge, stickerGroup, leftInner, rightInner, targets: [panel, leftInner, rightInner, backBoard], update, refreshText, animate, setSpotlight, deactivate: () => { active = false; } };
}

function selectionTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  context.strokeStyle = "#a58045";
  context.lineWidth = 2;
  context.setLineDash([7, 5]);
  context.strokeRect(5, 5, 118, 118);
  context.fillStyle = "#fffaf0";
  context.setLineDash([]);
  for (const x of [5, 123]) {
    for (const y of [5, 123]) {
      context.fillRect(x - 3, y - 3, 6, 6);
      context.strokeRect(x - 3, y - 3, 6, 6);
    }
  }
  return imageTexture(canvas);
}

export function createShadow(opacity = .23) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(64, 64, 6, 64, 64, 64);
  gradient.addColorStop(0, "rgba(65,43,29,.78)");
  gradient.addColorStop(.34, "rgba(65,43,29,.55)");
  gradient.addColorStop(.65, "rgba(65,43,29,.16)");
  gradient.addColorStop(1, "rgba(65,43,29,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: imageTexture(canvas), transparent: true, opacity, depthWrite: false,
    }),
  );
}

function envelopeShape(points: [number, number][]) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], index) => index ? shape.lineTo(x, y) : shape.moveTo(x, y));
  shape.closePath();
  return shape;
}

function matchingUVs(geometry: THREE.BufferGeometry, width: number, height: number, offsetY = 0) {
  const positions = geometry.getAttribute("position");
  const uv = new Float32Array(positions.count * 2);
  for (let index = 0; index < positions.count; index++) {
    uv[index * 2] = positions.getX(index) / width + .5;
    uv[index * 2 + 1] = (positions.getY(index) + offsetY) / height + .5;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geometry;
}

function seam(points: THREE.Vector3[], color: string, size: number) {
  const path = new THREE.CatmullRomCurve3(points);
  return new THREE.Mesh(
    new THREE.TubeGeometry(path, 24, size, 4, false),
    studioMaterial({ color, roughness: .72 }),
  );
}

function waxDiskHalf(side: 1 | -1) {
  const radius = .35;
  const outline: [number, number][] = [];
  for (let step = 0; step <= 28; step++) {
    const angle = Math.PI / 2 - side * (Math.PI * step / 28);
    outline.push([radius * Math.cos(angle), radius * Math.sin(angle)]);
  }
  outline.push([-.07, -.26], [.015, -.16], [-.010, -.066], [.066, .034], [-.056, .14], [.007, .25]);
  return envelopeShape(outline);
}

// Sweep a section from the recessed stamp bed over the lip to the pooled wax.
// Both halves sample identical heights at the fracture so the seal stays continuous.
function waxRim(side: 1 | -1) {
  const profile = [
    // Radius, height, edge variation, ambient shading
    [.247, .064, 0, .78], [.264, .071, 0, .72], [.292, .073, 0, .55],
    [.305, .079, .03, .62], [.318, .103, .08, .82], [.329, .126, .15, 1],
    [.344, .139, .26, 1.14], [.362, .142, .42, 1.2], [.385, .132, .7, 1.12],
    [.414, .107, .9, 1], [.431, .081, 1, .91], [.437, .052, 1, .84],
    [.431, .024, 1, .72], [.409, .003, .9, .57], [.339, -.006, 0, .52],
  ];
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const segments = 80;
  for (let i = 0; i <= segments; i++) {
    const a = Math.PI / 2 + side * Math.PI * (i / segments - 1);
    const edge = .024 * Math.sin(a * 5 + .7) + .014 * Math.sin(a * 9) + .008 * Math.cos(a * 14);
    const swell = .019 * Math.cos(a * 4 + .3) + .013 * Math.sin(a * 7);
    profile.forEach(([radius, z, variation, light], j) => {
      const r = radius + edge * variation;
      const h = z * (1 + swell * Math.min(1, variation * 3) / .14);
      positions.push(r * Math.cos(a), r * Math.sin(a), h);
      colors.push(light, light, light);
      if (!i || !j) return;
      const p = i * profile.length + j;
      const q = p - profile.length;
      if (side === 1) indices.push(q - 1, q, p, q - 1, p, p - 1);
      else indices.push(q - 1, p, q, q - 1, p - 1, p);
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function waxMotifShape(kind: WaxId, side: 1 | -1) {
  if (kind === "cream") {
    const s = new THREE.Shape();
    s.moveTo(0, .062);
    s.bezierCurveTo(side * .058, .165, side * .178, .125, side * .162, .018);
    s.bezierCurveTo(side * .148, -.068, side * .062, -.126, 0, -.166);
    s.closePath();
    return s;
  }
  if (kind === "sage") {
    const s = new THREE.Shape();
    s.moveTo(0, .172);
    s.bezierCurveTo(side * .11, .115, side * .142, -.025, side * .045, -.132);
    s.lineTo(0, -.165);
    s.closePath();
    return s;
  }
  if (kind === "rose") {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      const a = Math.PI / 2 - side * Math.PI * t;
      const r = .096 + .068 * Math.sqrt(.51 + .5 * Math.cos(t * Math.PI * 5));
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    // Half of the hollow flower centre.
    for (let i = 0; i <= 16; i++) {
      const a = -Math.PI / 2 + Math.PI * i / 16;
      pts.push([side * .05 * Math.cos(a), .05 * Math.sin(a)]);
    }
    return envelopeShape(pts);
  }
  // Classic 4-point celestial star ("gold")
  return envelopeShape([
    [0, .171], [side * .047, .044], [side * .163, 0], [side * .047, -.044], [0, -.171],
  ]);
}

function waxMark(side: 1 | -1, material: THREE.Material) {
  const ring = new THREE.Group();
  for (const radius of [.272, .227]) {
    const geometry = new THREE.TorusGeometry(radius, radius > .26 ? .015 : .008, 10, 60, Math.PI);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.z = side === 1 ? -Math.PI / 2 : Math.PI / 2;
    ring.add(mesh);
  }
  const motifs = new Map<WaxId, THREE.Mesh>();
  for (const option of WAX_OPTIONS) {
    const geometry = new THREE.ExtrudeGeometry(waxMotifShape(option.id, side), {
      depth: .024, bevelEnabled: true, bevelSize: .009, bevelThickness: .013, bevelSegments: 4,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = option.id === "rose";
    ring.add(mesh);
    motifs.set(option.id, mesh);
  }
  const bead = new THREE.SphereGeometry(.015, 10, 8);
  for (const y of [-.092, 0, .092]) {
    const dot = new THREE.Mesh(bead, material);
    dot.position.set(side * Math.sqrt(.195 ** 2 - y ** 2), y, .004);
    ring.add(dot);
  }
  ring.position.z = .074;
  return { ring, motifs };
}

function flapGeometry(width: number, height: number) {
  const vertices: number[] = [];
  const indices: number[] = [];
  const segments = 18;
  const rows = 18;
  for (let row = 0; row <= rows; row++) {
    const position = row / rows;
    const halfWidth = Math.max(.016, width / 2 * Math.pow(1 - position, .92));
    for (let column = 0; column <= segments; column++) {
      vertices.push((column / segments * 2 - 1) * halfWidth, -height * position, 0);
      if (row === rows || column === segments) continue;
      const first = row * (segments + 1) + column;
      const below = first + segments + 1;
      indices.push(first, below, first + 1, first + 1, below, below + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return matchingUVs(geometry, width, height * 1.4, height / 2);
}

export function buildEnvelope(paper: ScenePaperMaps, metalEnv?: THREE.Texture) {
  const root = new THREE.Group();
  const halfW = ENVELOPE_WIDTH / 2;
  const halfH = ENVELOPE_HEIGHT / 2;
  const face = studioMaterial({
    color: "#fff1da", normalMap: paper.get("watercolor")!.normal, roughnessMap: paper.get("watercolor")!.roughness,
    normalScale: new THREE.Vector2(.23, .23), roughness: .94,
  });
  const shade = face.clone();
  shade.color.set("#ebd7b9");
  const base = face.clone();
  base.color.set("#f3e0c4");
  const liner = studioMaterial({ map: imageTexture(linerArt()), roughness: .76, clearcoat: .12 });
  const linerReverse = liner.clone();
  linerReverse.side = THREE.BackSide;
  const box = new THREE.Mesh(new THREE.BoxGeometry(ENVELOPE_WIDTH, ENVELOPE_HEIGHT, .07), face);
  root.add(box);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(ENVELOPE_WIDTH - .115, ENVELOPE_HEIGHT - .115), liner);
  pad.position.z = .038;
  root.add(pad);

  const bottomPanel = new THREE.Mesh(matchingUVs(new THREE.ShapeGeometry(envelopeShape([
    [-halfW, -halfH], [halfW, -halfH], [halfW, halfH], [0, -.37], [-halfW, halfH],
  ])), ENVELOPE_WIDTH, ENVELOPE_HEIGHT), base);
  bottomPanel.position.z = .46;
  root.add(bottomPanel);
  const sidePanels = [
    [[-halfW, -halfH], [-halfW, halfH], [.32, -.39], [-.97, -1.10]],
    [[halfW, halfH], [halfW, -halfH], [.97, -1.10], [-.32, -.39]],
  ] as [number, number][][];
  for (const points of sidePanels) {
    const side = new THREE.Mesh(matchingUVs(new THREE.ShapeGeometry(envelopeShape(points)), ENVELOPE_WIDTH, ENVELOPE_HEIGHT), shade);
    side.position.z = .475;
    root.add(side);
  }
  // The overlapping lower pocket hides the side-panel cuts and occludes the inserted card cleanly.
  const lowerFace = new THREE.Mesh(matchingUVs(new THREE.ShapeGeometry(envelopeShape([
    [-halfW, -halfH], [halfW, -halfH], [halfW - .18, -1.27], [0, -.26], [-halfW + .18, -1.27],
  ])), ENVELOPE_WIDTH, ENVELOPE_HEIGHT), face);
  lowerFace.position.z = .49;
  root.add(lowerFace);
  root.add(seam([
    new THREE.Vector3(-halfW + .025, -halfH + .02, .50),
    new THREE.Vector3(-1.24, -.84, .50),
    new THREE.Vector3(0, -.29, .50),
    new THREE.Vector3(1.24, -.84, .50),
    new THREE.Vector3(halfW - .025, -halfH + .02, .50),
  ], "#d4bb96", .009));

  const flapHeight = halfH + .24;
  const flap = new THREE.Group();
  flap.position.set(0, halfH, .504);
  const geometry = flapGeometry(ENVELOPE_WIDTH, flapHeight);
  flap.add(new THREE.Mesh(geometry, face), new THREE.Mesh(geometry, linerReverse));
  const waxSpot = new THREE.Group();
  waxSpot.position.set(0, -flapHeight + .01, .035);
  flap.add(waxSpot);
  const contact = createShadow();
  contact.position.set(.032, -.072, -.022);
  waxSpot.add(contact);
  const waxMaterial = studioMaterial({ color: "#9f354d", roughness: .34, clearcoat: .94, clearcoatRoughness: .24, metalness: .08, envMap: metalEnv ?? null, envMapIntensity: .70 });
  const crackedWax = waxMaterial.clone();
  const lip = waxMaterial.clone();
  lip.vertexColors = true;
  const crackedStamp = studioMaterial({ color: "#c67185", emissive: "#5e1629", emissiveIntensity: .08, roughness: .32, clearcoat: .8, clearcoatRoughness: .23, envMap: metalEnv ?? null, envMapIntensity: .52 });
  crackedWax.transparent = crackedStamp.transparent = lip.transparent = true;
  const motifMaps: Map<WaxId, THREE.Mesh>[] = [];
  const fragments = ([-1, 1] as const).map((side) => {
    const fragment = new THREE.Group();
    const shape = new THREE.ExtrudeGeometry(waxDiskHalf(side), {
      depth: .064, bevelSegments: 3, bevelSize: .005, bevelThickness: .005, steps: 1,
    });
    const mark = waxMark(side, crackedStamp);
    motifMaps.push(mark.motifs);
    fragment.add(new THREE.Mesh(shape, crackedWax), new THREE.Mesh(waxRim(side), lip), mark.ring);
    waxSpot.add(fragment);
    return fragment;
  });
  const molten = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), waxMaterial);
  waxSpot.add(molten);
  root.add(flap);

  let currentWax: WaxId = "rose";
  let waxDropAt = 0;
  function setWax(waxId: WaxId) {
    if (currentWax === waxId) return;
    currentWax = waxId;
    waxDropAt = performance.now();
    const preset = WAX_OPTIONS.find((item) => item.id === waxId) ?? WAX_OPTIONS[0];
    waxMaterial.color.set(preset.color);
    crackedWax.color.set(preset.color);
    lip.color.set(preset.color);
    crackedStamp.color.set(preset.stamp);
    crackedStamp.emissive.set(preset.emissive);
    for (const map of motifMaps) {
      for (const [id, mesh] of map) mesh.visible = id === preset.id;
    }
  }

  let lastBend = Number.NEGATIVE_INFINITY;

  function update(flapAngle: number, waxProgress: number, sealed: number, fracture: number) {
    flap.rotation.x = flapAngle;
    // Keep the open flap seated cleanly behind the pocket plane so the card never clips it.
    flap.position.z = THREE.MathUtils.lerp(.504, .012, THREE.MathUtils.smoothstep(flapAngle, 0, 1.15));
    const bend = Math.sin(flapAngle) * .18;
    if (Math.abs(bend - lastBend) > .001) {
      const position = geometry.getAttribute("position");
      for (let index = 0; index < position.count; index++) {
        const fraction = -position.getY(index) / flapHeight;
        position.setZ(index, Math.sin(Math.PI * fraction) * bend);
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
      lastBend = bend;
    }
    molten.visible = waxProgress > 0 && sealed === 0;
    const dropAge = waxDropAt ? Math.min(1, (performance.now() - waxDropAt) / 360) : 1;
    const dropBounce = dropAge < 1 ? 1 + Math.sin(dropAge * Math.PI * 1.5) * (1 - dropAge) * .28 : 1;
    const waxRadius = (.095 + .305 * waxProgress) * dropBounce;
    molten.scale.set(waxRadius * (1 + waxProgress * .13), waxRadius, .025 + .065 * waxProgress);
    molten.position.z = -.006 + .073 * waxProgress;
    contact.visible = (molten.visible || sealed > 0) && fracture < .6;
    contact.scale.setScalar(sealed > 0 ? 1.32 : waxRadius * 2.9);
    contact.material.opacity = .94 * (1 - THREE.MathUtils.smoothstep(fracture, 0, .6));
    crackedWax.opacity = crackedStamp.opacity = lip.opacity = 1 - THREE.MathUtils.smoothstep(fracture, .50, 1);
    fragments.forEach((fragment, index) => {
      const direction = index === 0 ? -1 : 1;
      fragment.visible = sealed > 0 && fracture < 1;
      const bounce = (1 - sealed) * Math.sin(sealed * Math.PI * 2.8);
      const scale = (.82 + .18 * sealed + bounce * .22) * (1 - fracture * .19);
      fragment.scale.setScalar(scale);
      fragment.position.set(direction * fracture * .75, -fracture * fracture * (index ? .74 : .56), fracture * .42);
      fragment.rotation.set(fracture * direction * .43, -fracture * direction * .54, direction * fracture * 1.38);
    });
  }

  update(0, 0, 0, 0);
  return { root, waxSpot, setWax, update };
}

export function disposeScene(root: THREE.Object3D, paper: ScenePaperMaps) {
  const resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    resources.add(object.geometry);
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      resources.add(material);
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) resources.add(value);
      }
      if (material instanceof THREE.ShaderMaterial) {
        for (const uniform of Object.values(material.uniforms)) {
          if (uniform?.value instanceof THREE.Texture) resources.add(uniform.value);
        }
      }
    }
  });
  for (const { normal, roughness } of paper.values()) {
    resources.add(normal);
    resources.add(roughness);
  }
  for (const resource of resources) resource.dispose();
}
