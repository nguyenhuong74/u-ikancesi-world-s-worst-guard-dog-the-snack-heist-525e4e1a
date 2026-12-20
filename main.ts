// World's Worst Guard Dog: The Snack Heist
//
// One original, wordless comedic image, drawn from scratch by this program:
// a dopey, proud guard dog (cap, badge, flashlight, thumbs-up) cheerfully
// helps a tiny raccoon raid the cookie jar on the kitchen counter -- the
// raccoon is literally standing on the dog's head.
//
// Node 22 standard library only, no dependencies, no network. The scene is
// a list of hand-authored vector shapes rendered into a supersampled
// raster, box-downsampled to 1024x1024 and PNG-encoded here (zlib + CRC32).
// Writes $MAKEFUN_OUTPUT_DIR/entry.png (default /output/entry.png).

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const H = 1024;
const SS = 2; // supersampling factor for smooth edges
const SW = W * SS;
const SH = H * SS;

type RGB = [number, number, number];
type Pt = [number, number];

const hex = (s: string): RGB => [
  parseInt(s.slice(1, 3), 16),
  parseInt(s.slice(3, 5), 16),
  parseInt(s.slice(5, 7), 16),
];

// ------------------------------------------------------------- raster core
class Painter {
  buf = new Uint8Array(SW * SH * 3);

  private blend(x: number, y: number, c: RGB, a: number): void {
    if (x < 0 || y < 0 || x >= SW || y >= SH) return;
    const i = (y * SW + x) * 3;
    if (a >= 1) {
      this.buf[i] = c[0];
      this.buf[i + 1] = c[1];
      this.buf[i + 2] = c[2];
    } else {
      this.buf[i] += (c[0] - this.buf[i]) * a;
      this.buf[i + 1] += (c[1] - this.buf[i + 1]) * a;
      this.buf[i + 2] += (c[2] - this.buf[i + 2]) * a;
    }
  }

  /** Scanline-fill a polygon given in 1024-space coordinates. */
  fill(pts: Pt[], c: RGB, alpha = 1): void {
    const p = pts.map(([x, y]): Pt => [x * SS, y * SS]);
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [, y] of p) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const y0 = Math.max(0, Math.floor(minY));
    const y1 = Math.min(SH - 1, Math.ceil(maxY));
    const xs: number[] = [];
    for (let y = y0; y <= y1; y++) {
      const yc = y + 0.5;
      xs.length = 0;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const [xi, yi] = p[i];
        const [xj, yj] = p[j];
        if (yi > yc !== yj > yc) {
          xs.push(xi + ((yc - yi) / (yj - yi)) * (xj - xi));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.max(0, Math.round(xs[k]));
        const xb = Math.min(SW - 1, Math.round(xs[k + 1]));
        for (let x = xa; x <= xb; x++) this.blend(x, y, c, alpha);
      }
    }
  }

  /** Thick polyline: stamps filled discs along the path. */
  stroke(pts: Pt[], width: number, c: RGB, alpha = 1, closed = false): void {
    const r = (width * SS) / 2;
    const step = Math.max(1, r / 2.5);
    const seg = (a: Pt, b: Pt): void => {
      const ax = a[0] * SS;
      const ay = a[1] * SS;
      const bx = b[0] * SS;
      const by = b[1] * SS;
      const len = Math.hypot(bx - ax, by - ay);
      const n = Math.max(1, Math.ceil(len / step));
      for (let i = 0; i <= n; i++) {
        const cx = ax + ((bx - ax) * i) / n;
        const cy = ay + ((by - ay) * i) / n;
        const yLo = Math.max(0, Math.floor(cy - r));
        const yHi = Math.min(SH - 1, Math.ceil(cy + r));
        for (let y = yLo; y <= yHi; y++) {
          const dy = y + 0.5 - cy;
          const dx = Math.sqrt(Math.max(0, r * r - dy * dy));
          const xa = Math.max(0, Math.round(cx - dx));
          const xb = Math.min(SW - 1, Math.round(cx + dx));
          for (let x = xa; x <= xb; x++) this.blend(x, y, c, alpha);
        }
      }
    };
    for (let i = 0; i + 1 < pts.length; i++) seg(pts[i], pts[i + 1]);
    if (closed && pts.length > 2) seg(pts[pts.length - 1], pts[0]);
  }

  /** Fill + optional dark outline, the cartoon workhorse. */
  shape(pts: Pt[], c: RGB, outline = 0, alpha = 1): void {
    this.fill(pts, c, alpha);
    if (outline > 0) this.stroke(pts, outline, OUTLINE, 1, true);
  }

  /** Box-downsample the supersampled buffer to 1024x1024 RGB. */
  downsample(): Uint8Array {
    const out = new Uint8Array(W * H * 3);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 3;
        for (let ch = 0; ch < 3; ch++) {
          let sum = 0;
          for (let dy = 0; dy < SS; dy++) {
            for (let dx = 0; dx < SS; dx++) {
              sum += this.buf[((y * SS + dy) * SW + x * SS + dx) * 3 + ch];
            }
          }
          out[o + ch] = Math.round(sum / (SS * SS));
        }
      }
    }
    return out;
  }
}

// ---------------------------------------------------------- shape builders
const OUTLINE = hex("#3a2a20");

function ellipsePts(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotDeg = 0,
  a0 = 0,
  a1 = Math.PI * 2,
): Pt[] {
  const rot = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const n = Math.max(24, Math.floor(Math.max(rx, ry) * 1.2));
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = a0 + ((a1 - a0) * i) / n;
    const ex = Math.cos(t) * rx;
    const ey = Math.sin(t) * ry;
    pts.push([cx + ex * cos - ey * sin, cy + ex * sin + ey * cos]);
  }
  return pts;
}

function rrectPts(x: number, y: number, w: number, h: number, r: number): Pt[] {
  const pts: Pt[] = [];
  const corners: Array<[number, number, number]> = [
    [x + w - r, y + r, -Math.PI / 2],
    [x + w - r, y + h - r, 0],
    [x + r, y + h - r, Math.PI / 2],
    [x + r, y + r, Math.PI],
  ];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= 8; i++) {
      const t = start + (i / 8) * (Math.PI / 2);
      pts.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]);
    }
  }
  return pts;
}

/** Cubic bezier flattened to points. */
function bez(p0: Pt, p1: Pt, p2: Pt, p3: Pt, n = 28): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    pts.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return pts;
}

/** Join point runs into one outline, dropping duplicate joints. */
function cat(...runs: Pt[][]): Pt[] {
  const out: Pt[] = [];
  for (const run of runs) {
    for (const p of run) {
      const last = out[out.length - 1];
      if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.5) out.push(p);
    }
  }
  return out;
}

/** Four-point sparkle star. */
function sparklePts(cx: number, cy: number, r: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.32;
    pts.push([cx + Math.cos(t) * rad, cy + Math.sin(t) * rad]);
  }
  return pts;
}

/** Five-point star (badge). */
function starPts(cx: number, cy: number, r: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const t = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    pts.push([cx + Math.cos(t) * rad, cy + Math.sin(t) * rad]);
  }
  return pts;
}

/** A limb/tail: dark outline pass underneath, colour pass on top. */
function limb(p: Painter, pts: Pt[], width: number, c: RGB): void {
  p.stroke(pts, width + 11, OUTLINE);
  p.stroke(pts, width, c);
}

/** A cookie: disc with chocolate chips. */
function cookie(p: Painter, cx: number, cy: number, r: number, rot = 0): void {
  p.shape(ellipsePts(cx, cy, r, r * 0.92, rot), hex("#c98a4b"), 5);
  const chips: Array<[number, number]> = [
    [-0.4, -0.3],
    [0.25, -0.45],
    [0.45, 0.2],
    [-0.15, 0.35],
    [-0.55, 0.25],
    [0.05, -0.05],
  ];
  for (const [dx, dy] of chips) {
    p.fill(ellipsePts(cx + dx * r, cy + dy * r, r * 0.13, r * 0.11, rot + dx * 40), hex("#5a3a22"));
  }
}

// ------------------------------------------------------------------- scene
function drawScene(p: Painter): void {
  const wall = hex("#f6dfba");
  const wallLow = hex("#eecfa3");
  const fur = hex("#e8a34e");
  const furDark = hex("#cf8438");
  const cream = hex("#fff3dd");
  const navy = hex("#2b3a67");
  const navyDark = hex("#1f2c4f");
  const gold = hex("#f4c542");
  const red = hex("#d64545");
  const pink = hex("#ef7d9b");

  // Wall + floor ------------------------------------------------------------
  p.fill([[0, 0], [W, 0], [W, H], [0, H]], wall);
  p.fill([[0, 640], [W, 640], [W, 905], [0, 905]], wallLow);
  p.stroke([[0, 640], [W, 640]], 5, hex("#dcb47e"));
  // Checker floor, two perspective rows.
  p.fill([[0, 905], [W, 905], [W, H], [0, H]], hex("#f2e7d0"));
  const tileA = hex("#7fb5ad");
  for (let i = 0; i < 8; i++) {
    if (i % 2 === 0) p.fill(rrectPts(i * 128, 905, 128, 52, 0), tileA);
    if (i % 2 === 1) p.fill(rrectPts(i * 128 - 40, 957, 150, 67, 0), tileA);
  }
  p.stroke([[0, 905], [W, 905]], 6, OUTLINE);

  // Window with moon (night heist), top-left.
  p.shape(rrectPts(52, 62, 222, 262, 18), hex("#fff8ec"), 7);
  p.fill(rrectPts(72, 82, 182, 222, 12), hex("#22355e"));
  p.fill(ellipsePts(205, 140, 34, 34), hex("#f7e8b0"));
  p.fill(ellipsePts(224, 128, 30, 30), hex("#22355e"));
  for (const [sx, sy, sr] of [[105, 120, 5], [140, 185, 4], [95, 240, 5], [180, 255, 4], [235, 215, 4]] as const) {
    p.fill(sparklePts(sx, sy, sr * 2.2), hex("#ffe9a8"));
  }
  p.stroke([[163, 82], [163, 304]], 8, hex("#fff8ec"));
  p.stroke([[72, 193], [254, 193]], 8, hex("#fff8ec"));
  p.shape(rrectPts(40, 318, 246, 20, 8), hex("#b5793f"), 6);

  // Framed bone picture, top-right (wordless wall art).
  p.shape(rrectPts(852, 72, 132, 132, 10), hex("#b5793f"), 7);
  p.fill(rrectPts(868, 88, 100, 100, 6), hex("#fff8ec"));
  const boneC: Pt = [918, 138];
  p.stroke([[boneC[0] - 30, boneC[1] + 18], [boneC[0] + 30, boneC[1] - 18]], 20, hex("#e6c98f"));
  for (const [bx, by] of [[-38, 10], [-30, 28], [30, -28], [38, -10]] as const) {
    p.fill(ellipsePts(boneC[0] + bx, boneC[1] + by, 13, 13), hex("#e6c98f"));
  }

  // Counter + cabinets (right side) ----------------------------------------
  p.shape(rrectPts(618, 500, 406, 408, 6), hex("#2e7d74"), 7);
  for (const dx of [648, 800]) {
    p.stroke(rrectPts(dx, 545, 128, 300, 10), 6, hex("#25665e"), 1, true);
  }
  p.fill(ellipsePts(762, 695, 11, 11), gold);
  p.stroke(ellipsePts(762, 695, 11, 11), 4, OUTLINE, 1, true);
  p.fill(ellipsePts(814, 695, 11, 11), gold);
  p.stroke(ellipsePts(814, 695, 11, 11), 4, OUTLINE, 1, true);
  // Drawer line + a striped towel hanging on the right door.
  p.stroke(rrectPts(648, 522, 352, 58, 8), 6, hex("#25665e"), 1, true);
  p.shape(rrectPts(884, 606, 62, 128, 9), hex("#fff8ec"), 6);
  p.fill(rrectPts(884, 640, 62, 14, 0), red, 0.85);
  p.fill(rrectPts(884, 690, 62, 14, 0), red, 0.85);
  p.stroke([[905, 612], [903, 728]], 4, hex("#d8c9a8"));
  p.stroke([[926, 612], [928, 728]], 4, hex("#d8c9a8"));
  for (const fx of [892, 906, 920, 934]) {
    p.stroke([[fx, 734], [fx, 748]], 4, hex("#d8c9a8"));
  }
  p.fill(ellipsePts(915, 606, 10, 10), gold);
  p.stroke(ellipsePts(915, 606, 10, 10), 4, OUTLINE, 1, true);
  // Countertop slab.
  p.shape(rrectPts(596, 468, 428, 40, 10), hex("#b5793f"), 7);
  p.stroke([[610, 486], [1010, 486]], 4, hex("#9c6530"));

  // Cookies inside the jar (glass overlay comes later, over raccoon paw).
  cookie(p, 748, 428, 40, 12);
  cookie(p, 828, 434, 42, -8);
  cookie(p, 788, 382, 38, 30);
  cookie(p, 845, 378, 30, 55);

  // Muffin stand at the far end of the counter.
  p.stroke([[952, 468], [952, 448]], 10, hex("#8a5a2b"));
  p.shape(ellipsePts(952, 446, 66, 14), hex("#fff8ec"), 6);
  for (const [mx, my] of [[918, 424], [955, 412], [988, 426]] as const) {
    p.shape(ellipsePts(mx, my, 27, 22), hex("#a86a35"), 5);
    p.fill(ellipsePts(mx - 8, my - 8, 5, 4), hex("#5a3a22"));
    p.fill(ellipsePts(mx + 9, my - 4, 5, 4), hex("#5a3a22"));
    p.fill(ellipsePts(mx + 1, my + 6, 5, 4), hex("#5a3a22"));
  }

  // Dog: tail first (behind body), wagging hard.
  limb(p, bez([255, 835], [150, 830], [105, 745], [130, 655]), 52, furDark);
  p.fill(ellipsePts(132, 648, 30, 34, -20), cream);
  p.stroke(ellipsePts(132, 648, 30, 34, -20), 6, OUTLINE, 1, true);
  // Wag motion arcs.
  for (const [r, a] of [[86, 0.9], [118, 0.65], [150, 0.45]] as const) {
    p.stroke(ellipsePts(150, 720, r, r * 1.05, 0, Math.PI * 0.95, Math.PI * 1.45), 8, hex("#c98a4b"), a);
  }

  // Dog body, belly, hind feet.
  p.shape(ellipsePts(402, 725, 188, 218), fur, 8);
  p.shape(ellipsePts(408, 772, 122, 158), cream, 0);
  for (const fx of [288, 522]) {
    p.shape(ellipsePts(fx, 938, 98, 44), fur, 8);
    for (const toe of [-38, 0, 38]) {
      p.stroke([[fx + toe, 912], [fx + toe, 938]], 6, OUTLINE);
    }
  }

  // Left arm: big thumbs-up to the viewer ("all good here!").
  limb(p, bez([268, 660], [192, 632], [154, 598], [148, 564]), 56, fur);
  p.shape(ellipsePts(148, 554, 42, 40), fur, 7);
  // Thumb capsule pointing up out of the fist, clear of the ear.
  limb(p, [[162, 548], [166, 484]], 38, fur);
  p.shape(ellipsePts(167, 478, 21, 24), fur, 6);
  p.stroke([[152, 540], [155, 494]], 6, OUTLINE);
  for (const fy of [528, 552, 576]) {
    p.stroke(ellipsePts(128, fy, 20, 13, -15, Math.PI * 0.4, Math.PI * 1.5), 6, OUTLINE);
  }

  // Right arm reaching out with a flashlight, aimed at the jar.
  limb(p, bez([540, 660], [600, 640], [628, 618], [648, 592]), 56, fur);
  p.shape(ellipsePts(652, 588, 40, 38), fur, 7);

  // Collar with round gold tag (no lettering).
  p.stroke(ellipsePts(402, 592, 128, 52, 0, Math.PI * 0.08, Math.PI * 0.92), 30, red);
  p.shape(ellipsePts(402, 648, 24, 24), gold, 6);
  p.fill(starPts(402, 648, 13), hex("#c9930a"));

  // Head: ears, face, muzzle.
  p.shape(ellipsePts(238, 452, 56, 118, 16), furDark, 8);
  p.fill(ellipsePts(246, 462, 30, 82, 16), hex("#d99a8a"));
  p.shape(ellipsePts(566, 452, 56, 118, -16), furDark, 8);
  p.fill(ellipsePts(558, 462, 30, 82, -16), hex("#d99a8a"));
  p.shape(ellipsePts(402, 448, 178, 158), fur, 8);
  // Forehead spot.
  p.fill(ellipsePts(470, 352, 46, 34, -18), furDark, 0.55);
  // Blush.
  p.fill(ellipsePts(278, 512, 34, 20, -10), pink, 0.45);
  p.fill(ellipsePts(528, 512, 34, 20, 10), pink, 0.45);

  // Eyes looking up at the raccoon, raised dopey brows.
  for (const ex of [332, 474]) {
    p.shape(ellipsePts(ex, 428, 31, 38), hex("#ffffff"), 6);
    p.fill(ellipsePts(ex + 9, 414, 15, 17), hex("#2b2320"));
    p.fill(ellipsePts(ex + 14, 407, 5, 6), hex("#ffffff"));
    p.stroke(bez([ex - 34, 372], [ex - 10, 352], [ex + 22, 350], [ex + 38, 366]), 11, OUTLINE);
  }

  // Muzzle, nose, huge open grin, tongue lolling out.
  p.shape(ellipsePts(402, 528, 108, 78), cream, 7);
  const mouth = cat(
    bez([322, 540], [345, 612], [460, 612], [484, 540]),
    bez([484, 540], [440, 566], [365, 566], [322, 540]),
  );
  p.shape(mouth, hex("#7a2e35"), 6);
  p.shape(ellipsePts(402, 592, 40, 50, 6), pink, 6);
  p.stroke([[402, 556], [400, 622]], 5, hex("#d65f82"));
  // Two goofy front teeth.
  p.shape(rrectPts(372, 548, 26, 30, 7), hex("#ffffff"), 5);
  p.shape(rrectPts(402, 548, 26, 30, 7), hex("#ffffff"), 5);
  p.shape(ellipsePts(402, 486, 44, 31), hex("#33302e"), 6);
  p.fill(ellipsePts(386, 475, 13, 8, -20), hex("#ffffff"), 0.75);
  p.stroke([[402, 514], [402, 540]], 6, OUTLINE);

  // Guard cap (no letters): dome, brim, gold star badge.
  const capDome = cat(
    bez([282, 356], [292, 252], [512, 252], [522, 356]),
    [[282, 356]],
  );
  p.shape(capDome, navy, 8);
  p.fill(ellipsePts(402, 252, 17, 13), navyDark);
  p.stroke(ellipsePts(402, 252, 17, 13), 5, OUTLINE, 1, true);
  p.shape(ellipsePts(402, 360, 152, 30), navyDark, 7);
  p.shape(ellipsePts(402, 306, 27, 27), gold, 6);
  p.fill(starPts(402, 306, 16), hex("#c9930a"));

  // Raccoon: standing ON the guard cap, stretched toward the jar. ----------
  const rac = hex("#8d99ae");
  const racDark = hex("#5d6b82");
  const racCream = hex("#e8ecf2");
  const mask = hex("#3c4657");

  // Big striped tail curling out behind, tip wrapped round a stolen cookie.
  const tailPath = bez([512, 228], [420, 150], [318, 128], [272, 205]);
  limb(p, tailPath, 58, rac);
  for (const t of [0.18, 0.42, 0.66, 0.88]) {
    const i = Math.floor(t * (tailPath.length - 1));
    const [tx, ty] = tailPath[i];
    p.stroke([[tx - 6, ty - 26], [tx + 8, ty + 26]], 15, racDark, 0.75);
  }
  p.fill(ellipsePts(272, 208, 27, 27), racDark);
  cookie(p, 262, 246, 27, -18);

  // Legs down to feet planted on the cap dome, toes gripping.
  limb(p, bez([512, 238], [478, 258], [460, 266], [452, 272]), 36, rac);
  limb(p, bez([482, 254], [428, 280], [388, 284], [362, 280]), 36, rac);
  for (const [fx, fy] of [[452, 278], [358, 284]] as const) {
    p.shape(ellipsePts(fx, fy, 30, 15, -6), racDark, 6);
    for (const toe of [-16, 0, 16]) {
      p.stroke([[fx + toe, fy + 8], [fx + toe, fy + 16]], 5, OUTLINE);
    }
  }

  // Body leaning right, belly patch.
  p.shape(ellipsePts(548, 220, 86, 66, -24), rac, 8);
  p.fill(ellipsePts(562, 240, 52, 40, -24), racCream);

  // Long arm over the rim, plunged into the cookie jar, gripping a cookie.
  limb(p, bez([614, 224], [692, 238], [754, 284], [780, 350]), 36, rac);
  cookie(p, 806, 384, 27, 15);
  p.shape(ellipsePts(778, 356, 23, 20), racDark, 6);
  for (const toe of [-12, 2, 15]) {
    p.stroke([[778 + toe, 368], [776 + toe, 382]], 5, OUTLINE);
  }

  // Other arm hugging two cookies to its chest.
  cookie(p, 588, 292, 34, 20);
  cookie(p, 626, 272, 30, -25);
  limb(p, bez([578, 238], [560, 272], [566, 296], [592, 306]), 32, rac);
  p.shape(ellipsePts(596, 308, 20, 17), racDark, 6);

  // Head: ears, bandit mask, stuffed cheeks, cookie in mouth, sly grin.
  p.shape(ellipsePts(598, 104, 26, 30, -18), racDark, 7);
  p.fill(ellipsePts(600, 108, 13, 16, -18), pink, 0.7);
  p.shape(ellipsePts(694, 100, 26, 30, 18), racDark, 7);
  p.fill(ellipsePts(692, 104, 13, 16, 18), pink, 0.7);
  p.shape(ellipsePts(646, 158, 70, 60), rac, 8);
  p.fill(ellipsePts(646, 186, 46, 34), racCream);
  // Cheeks bulging with snacks.
  p.shape(ellipsePts(596, 192, 27, 24), racCream, 5);
  p.shape(ellipsePts(698, 192, 27, 24), racCream, 5);
  // Mask band across the eyes.
  p.shape(
    cat(
      bez([582, 142], [610, 122], [684, 122], [712, 142]),
      bez([712, 142], [688, 166], [606, 166], [582, 142]),
    ),
    mask,
    5,
  );
  for (const ex of [620, 674]) {
    p.fill(ellipsePts(ex, 144, 13, 15), hex("#ffffff"));
    p.fill(ellipsePts(ex + 4, 148, 7, 8), hex("#1d2129"));
    p.fill(ellipsePts(ex + 6, 144, 2.6, 3), hex("#ffffff"));
  }
  // Smug raised brow + nose + grin with a cookie sticking out.
  p.stroke(bez([600, 118], [618, 108], [638, 108], [650, 116]), 7, OUTLINE);
  p.shape(ellipsePts(647, 180, 13, 10), hex("#2b2320"), 4);
  p.stroke(bez([618, 198], [640, 214], [668, 212], [682, 196]), 7, OUTLINE);
  cookie(p, 700, 214, 24, 35);
  p.fill(ellipsePts(604, 176, 15, 10, -12), pink, 0.5);

  // Jar glass over cookies + raccoon paw, rim, and the lid tossed aside.
  p.shape(rrectPts(700, 318, 190, 152, 26), hex("#bfe0ea"), 7, 0.42);
  p.stroke([[724, 348], [718, 428]], 13, hex("#ffffff"), 0.55);
  p.shape(ellipsePts(795, 318, 99, 25), hex("#dff2f8"), 7, 0.65);
  p.fill(ellipsePts(795, 318, 76, 16), hex("#8fb8c4"), 0.8);
  p.shape(ellipsePts(660, 458, 46, 15, -18), hex("#d64545"), 6);
  p.shape(ellipsePts(660, 446, 14, 11, -18), hex("#a83232"), 5);

  // Flashlight in the dog's paw + its beam helpfully lighting the jar.
  const beam: Pt[] = [[700, 532], [706, 296], [902, 322], [726, 562]];
  p.fill(beam, hex("#ffe98a"), 0.30);
  p.shape(
    cat(
      bez([636, 606], [660, 576], [682, 552], [700, 534]),
      bez([700, 534], [716, 548], [726, 556], [728, 566]),
      bez([728, 566], [700, 592], [672, 612], [656, 622]),
      bez([656, 622], [644, 618], [638, 614], [636, 606]),
    ),
    hex("#46536b"),
    6,
  );
  p.shape(ellipsePts(712, 549, 20, 15, -48), hex("#ffe98a"), 6);
  p.fill(ellipsePts(712, 549, 10, 7, -48), hex("#fff6c8"));

  // Proud sparkles, a heart, falling crumbs.
  p.fill(sparklePts(196, 318, 30), gold);
  p.fill(sparklePts(612, 392, 22), gold);
  p.fill(sparklePts(880, 238, 20), gold);
  const heart = cat(
    bez([632, 66], [612, 42], [634, 20], [647, 38]),
    bez([647, 38], [660, 20], [682, 42], [662, 66]),
    bez([662, 66], [654, 74], [640, 74], [632, 66]),
  );
  p.shape(heart, pink, 5);
  for (const [cx, cy, cr] of [[742, 512, 7], [806, 548, 6], [700, 588, 5], [858, 520, 6], [655, 330, 6], [712, 262, 5]] as const) {
    p.fill(ellipsePts(cx, cy, cr, cr * 0.85), hex("#a86a35"));
  }

  // Empty dog bowl + paw-print trail on the floor (the guard left his post).
  p.shape(
    cat([[92, 948], [212, 948]], bez([212, 948], [204, 992], [100, 992], [92, 948])),
    red,
    7,
  );
  p.shape(ellipsePts(152, 948, 60, 15), hex("#a83232"), 6);
  p.fill(ellipsePts(152, 948, 44, 9), hex("#7e2424"));
  for (const [px, py, pr] of [[58, 972, -18], [584, 980, 12]] as const) {
    p.fill(ellipsePts(px, py, 17, 13, pr), hex("#b5793f"), 0.55);
    for (const toe of [-15, 0, 15]) {
      p.fill(ellipsePts(px + toe, py - 17, 6, 8, pr), hex("#b5793f"), 0.55);
    }
  }
}

// -------------------------------------------------------------- PNG encode
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function encodePng(rgb: Uint8Array): Uint8Array {
  const raw = new Uint8Array(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(rgb.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, W);
  view.setUint32(4, H);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: truecolor RGB
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", new Uint8Array(0)),
  ];
  const total = parts.reduce((n, part) => n + part.length, 0);
  const png = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    png.set(part, offset);
    offset += part.length;
  }
  return png;
}

// -------------------------------------------------------------------- main
function main(): void {
  const painter = new Painter();
  drawScene(painter);
  const png = encodePng(painter.downsample());

  // Gate self-check: PNG signature, IHDR dimensions, size cap.
  if (png[0] !== 137 || png[1] !== 80 || png[2] !== 78 || png[3] !== 71) {
    throw new Error("not a PNG");
  }
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (width !== 1024 || height !== 1024) {
    throw new Error(`bad dimensions ${width}x${height}`);
  }
  if (png.length > 1024 * 1024) {
    throw new Error(`image too large: ${png.length} bytes`);
  }

  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.png");
  writeFileSync(outPath, png);
  console.log(`wrote ${outPath}: ${width}x${height} PNG, ${png.length} bytes`);
}

main();
