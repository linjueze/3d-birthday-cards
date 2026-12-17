import { drawingCanvas } from "./drawing-canvas";
import * as THREE from "three";
import type { TemplateSlug } from "./cards";

type SculptedCover = "teddy-birthday" | "sakura-mail" | "atelier-tea";

// Use the same contour for the balloon's paper emboss and its gold leaf.
const heartBalloon = "M520 425 C497 397 474 369 474 340 C474 290 528 276 555 321 C602 295 639 346 599 388 Q571 414 520 425Z";

export function balloonFoil(foil: HTMLCanvasElement, base: HTMLCanvasElement) {
  const layer = drawingCanvas();
  layer.width = foil.width;
  layer.height = foil.height;
  const ctx = layer.getContext("2d")!;
  ctx.drawImage(foil, 0, 0);
  ctx.scale(layer.width / 768, layer.height / 1024);
  ctx.clip(new Path2D(heartBalloon));
  ctx.globalAlpha = .54;
  ctx.drawImage(base, 0, 0, 768, 1024);
  return layer;
}

// Paint broad volumes in the original 768 × 1024 artwork coordinates. Unlike
// luminance, these heights keep dark details (eyes, wax and berries) raised.
function paintVolumes(ctx: CanvasRenderingContext2D, slug: SculptedCover) {
  const gray = (value: number) => `rgb(${value}, ${value}, ${value})`;
  const cutout = (path: string, value: number) => {
    ctx.fillStyle = gray(value);
    ctx.fill(new Path2D(path));
  };
  function dome(x: number, y: number, rx: number, ry: number, top: number, foot: number, rotation = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(rx, ry);
    const field = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    field.addColorStop(0, gray(top));
    field.addColorStop(.62, gray(top * .8 + foot * .2));
    field.addColorStop(1, gray(foot));
    ctx.fillStyle = field;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalCompositeOperation = "lighten";
  if (slug === "teddy-birthday") {
    // Party hat, ears, muzzle and feet have different centres of curvature.
    cutout("M263 416 L284 307 L380 376 Z", 78);
    dome(282, 298, 32, 29, 124, 56);
    dome(246, 454, 53, 51, 102, 36);
    dome(421, 402, 47, 44, 102, 34);
    dome(358, 479, 115, 91, 172, 53, -.26);
    dome(379, 478, 50, 37, 209, 134, -.26);
    dome(379, 461, 17, 12, 234, 194);
    dome(375, 657, 129, 127, 134, 36);
    dome(260, 742, 69, 66, 174, 57, .48);
    dome(502, 734, 78, 57, 169, 55, -.9);
    dome(319, 645, 71, 50, 185, 64, .65);
    dome(474, 644, 52, 72, 177, 54, .51);
    // Satin bow, both loops and the knot.
    cutout("M275 553 Q199 578 146 648 L180 696 L215 645 L193 734 L291 574 Z", 48);
    dome(257, 558, 51, 33, 170, 86, -.19);
    dome(342, 579, 36, 34, 173, 100, .42);
    dome(309, 559, 21, 19, 207, 135);
    // The cake and wick sit in front of the chin.
    cutout("M359 614 L453 613 L436 678 Q406 692 372 678 Z", 163);
    dome(403, 610, 56, 34, 228, 129);
    dome(396, 582, 25, 24, 249, 183);
    cutout("M412 594 L416 521 L430 521 L428 594 Z", 217);
    dome(423, 528, 20, 46, 201, 122);
    // Keep the balloon smooth at the join of the two lobes.
    cutout(heartBalloon, 43);
    dome(520, 353, 45, 61, 113, 31, -.36);
    dome(565, 359, 53, 41, 111, 32, -.48);
  } else if (slug === "sakura-mail") {
    // Folded envelope, flap, cord and a domed heart seal.
    cutout("M185 514 L525 468 L560 684 L215 727 Z", 75);
    cutout("M185 514 L525 468 L537 522 L379 618 L193 566 Z", 103);
    cutout("M203 628 L546 583 L550 600 L202 644 Z M362 490 L377 487 L389 704 L373 707 Z", 128);
    dome(377, 609, 26, 23, 240, 151);
    dome(327, 590, 45, 21, 153, 85, .52);
    dome(428, 585, 45, 20, 156, 86, -.37);
    // Recess the branches behind the letter and lift individual blossoms.
    for (const [x, y, r, z] of [
      [176, 377, 44, 118], [284, 360, 42, 115], [302, 497, 32, 132],
      [193, 509, 55, 183], [233, 464, 49, 155], [590, 548, 42, 129],
      [345, 764, 43, 133], [458, 719, 60, 196], [550, 677, 61, 181],
      [590, 710, 41, 167], [503, 758, 34, 141],
    ]) dome(x, y, r, r * .9, z, z * .31);
    for (const [x, y, size] of [[423, 399, 1], [546, 342, 1.32]]) {
      dome(x - 15 * size, y - 7 * size, 22 * size, 12 * size, 144, 32, .78);
      dome(x + 13 * size, y - 8 * size, 22 * size, 12 * size, 149, 33, -.84);
    }
  } else {
    // Tea service: two levels of porcelain, a fluted stand and pastries.
    dome(249, 723, 133, 47, 82, 35);
    cutout("M162 612 Q186 736 249 735 Q312 731 339 611 Z", 98);
    dome(251, 665, 75, 68, 180, 72);
    dome(251, 617, 88, 20, 132, 89);
    cutout("M325 649 Q383 591 381 647 Q376 683 311 689 L317 679 Q371 675 368 642 Q365 622 329 659 Z", 92);
    dome(469, 705, 59, 20, 99, 34);
    dome(469, 647, 23, 61, 95, 46);
    dome(472, 578, 146, 32, 127, 51);
    dome(532, 540, 69, 43, 172, 94);
    dome(548, 498, 29, 27, 216, 93);
    dome(501, 523, 36, 20, 208, 136);
    dome(423, 505, 41, 30, 144, 68, -.41);
    dome(382, 543, 37, 29, 183, 86);
    dome(447, 553, 40, 30, 215, 105, .18);
    dome(419, 730, 32, 26, 149, 49);
    dome(366, 745, 35, 30, 173, 59);
  }
}

// All printed layers share a single surface. Lifting only the translucent
// ink would reveal a second, flat copy of the illustration when tilted.
export function sculptCover(slug: SculptedCover, source: HTMLCanvasElement, width: number, height: number, lift: number) {
  const cols = 144, rows = 192, stride = cols + 1;
  const geometry = new THREE.PlaneGeometry(width, height, cols, rows);
  const position = geometry.getAttribute("position");
  const field = drawingCanvas();
  field.width = stride;
  field.height = rows + 1;
  const ctx = field.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, stride, rows + 1);
  const detail = ctx.getImageData(0, 0, stride, rows + 1).data;
  ctx.clearRect(0, 0, stride, rows + 1);
  ctx.setTransform(cols / 768, 0, 0, rows / 1024, .5, .5);
  paintVolumes(ctx, slug);
  const mask = ctx.getImageData(0, 0, stride, rows + 1).data;
  const heights = new Float32Array(position.count);
  const [radius, top, bottom] = slug === "teddy-birthday" ? [301, 75, 911]
    : slug === "sakura-mail" ? [302, 88, 916] : [292, 99, 895];
  for (let i = 0; i < heights.length; i++) {
    const x = (i % stride) * 768 / cols, y = Math.floor(i / stride) * 1024 / rows;
    const u = Math.abs(x - 384);
    const arch = Math.max(Math.hypot(u, Math.max(0, top + radius - y)) - radius, y - bottom);
    const frame = THREE.MathUtils.smoothstep(arch, -4, 6) *
      THREE.MathUtils.smoothstep(Math.min(x, 768 - x, y, 1024 - y), 0, 20);
    const mass = mask[i * 4] * mask[i * 4 + 3] / 65025;
    // Match the classic covers' shallow emboss. The broad shapes fill holes
    // in the height print (white porcelain, pale envelopes and the wick).
    const ink = detail[i * 4] / 255;
    heights[i] = lift * (.22 * frame + .83 * mass + .34 * ink);
  }
  // Round paper edges before computing normals so glancing light doesn't
  // turn fine ink strokes into jagged peaks.
  const scratch = new Float32Array(heights.length);
  for (let pass = 0; pass < 3; pass++) {
    for (const offset of [1, stride]) {
      for (let row = 1; row < rows; row++) {
        const end = row * stride + cols;
        for (let i = row * stride + 1; i < end; i++) {
          scratch[i] = .5 * heights[i] + .25 * (heights[i - offset] + heights[i + offset]);
        }
      }
      heights.set(scratch);
    }
  }
  const color = new THREE.BufferAttribute(new Float32Array(heights.length * 3), 3);
  for (let i = 0; i < heights.length; i++) {
    const z = heights[i];
    position.setZ(i, z);
    // A short, soft shadow under raised edges, directed away from the key light.
    const col = i % stride;
    const near = col >= 1 ? heights[i - 1 - stride] ?? z : z;
    const far = col >= 2 ? heights[i - 2 - stride * 3] ?? z : z;
    const shade = Math.min(.14, Math.max(0, near - z) * 3.2 + Math.max(0, far - z) * 2.3);
    color.setXYZ(i, 1 - shade, 1 - shade * 1.1, 1 - shade * 1.22);
  }
  geometry.setAttribute("color", color);
  // Preserve the shared silhouette, but soften the slope for the foil.
  // A continuous highlight should travel across the gold like the classic
  // covers, with just enough curvature to retain the engraved details.
  geometry.computeVertexNormals();
  const foilGeometry = geometry.clone();
  const normal = foilGeometry.getAttribute("normal");
  const gold = foilGeometry.getAttribute("color");
  for (let i = 0; i < normal.count; i++) {
    normal.setXYZ(i, normal.getX(i) * .32, normal.getY(i) * .32, normal.getZ(i));
    // Only the gold leaf catches this extra light. Leave its alpha and the
    // underlying watercolour intact so the wing veins stay visible.
    const x = (i % stride) * 768 / cols, y = Math.floor(i / stride) * 1024 / rows;
    const balloon = slug === "teddy-birthday" && x > 464 && x < 628 && y > 282 && y < 432;
    const wings = slug === "sakura-mail" && (
      (x > 484 && x < 622 && y > 279 && y < 393) ||
      (x > 374 && x < 462 && y > 352 && y < 432)
    );
    if (balloon || wings) {
      const gain = balloon ? 1.75 : 1.52;
      gold.setXYZ(i, gold.getX(i) * gain, gold.getY(i) * gain, gold.getZ(i) * gain);
    }
  }
  foilGeometry.normalizeNormals();
  function depth(x: number, y: number) {
    return heights[Math.round((.5 - y / height) * rows) * stride + Math.round((.5 + x / width) * cols)];
  }
  return { geometry, foilGeometry, depth };
}
