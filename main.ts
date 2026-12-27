// Moon Ramen — a shopfront drawn by a program, 600 x 800 portrait.
//
// The shop is a giant ramen bowl standing on a pavement at night: noodles
// mound over the rim, chopsticks lift a tangle of strands, steam curls up
// past a crescent moon, and the bowl itself is the building — sign across
// its belly, round glowing windows, an arched door with the number 27.
// One look tells you what is sold here.
//
// No dependencies and no network: a tiny rasteriser (rects, ellipses,
// polygons, thick lines, a 5x7 bitmap font) paints an RGB buffer, and a
// hand-rolled PNG encoder (zlib from Node's standard library) writes it
// to the output directory the grader provides.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const W = 600;
const H = 800;
const px = new Uint8Array(W * H * 3);

type RGB = [number, number, number];

function set(x: number, y: number, c: RGB, alpha = 1): void {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = Math.round(px[i] * (1 - alpha) + c[0] * alpha);
  px[i + 1] = Math.round(px[i + 1] * (1 - alpha) + c[1] * alpha);
  px[i + 2] = Math.round(px[i + 2] * (1 - alpha) + c[2] * alpha);
}

function rect(x: number, y: number, w: number, h: number, c: RGB, alpha = 1): void {
  for (let j = Math.round(y); j < Math.round(y + h); j++)
    for (let i = Math.round(x); i < Math.round(x + w); i++) set(i, j, c, alpha);
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, alpha = 1): void {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) set(x, y, c, alpha);
    }
}

function ring(cx: number, cy: number, rx: number, ry: number, thick: number, c: RGB, alpha = 1): void {
  for (let y = Math.floor(cy - ry - thick); y <= cy + ry + thick; y++)
    for (let x = Math.floor(cx - rx - thick); x <= cx + rx + thick; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (Math.abs(d - 1) * Math.min(rx, ry) <= thick / 2) set(x, y, c, alpha);
    }
}

function polygon(points: Array<[number, number]>, c: RGB, alpha = 1): void {
  const ys = points.map((p) => p[1]);
  const y0 = Math.floor(Math.min(...ys));
  const y1 = Math.ceil(Math.max(...ys));
  for (let y = y0; y <= y1; y++) {
    const hits: number[] = [];
    for (let k = 0; k < points.length; k++) {
      const [x1, yy1] = points[k];
      const [x2, yy2] = points[(k + 1) % points.length];
      if ((yy1 <= y && yy2 > y) || (yy2 <= y && yy1 > y))
        hits.push(x1 + ((y - yy1) / (yy2 - yy1)) * (x2 - x1));
    }
    hits.sort((a, b) => a - b);
    for (let k = 0; k + 1 < hits.length; k += 2)
      for (let x = Math.round(hits[k]); x <= hits[k + 1]; x++) set(x, y, c, alpha);
  }
}

function line(x1: number, y1: number, x2: number, y2: number, thick: number, c: RGB, alpha = 1): void {
  const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1)) * 2;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    ellipse(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, thick / 2, thick / 2, c, alpha);
  }
}

function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, thick: number, c: RGB, alpha = 1): void {
  const steps = 90;
  for (let s = 0; s <= steps; s++) {
    const a = a0 + ((a1 - a0) * s) / steps;
    ellipse(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, thick / 2, thick / 2, c, alpha);
  }
}

// 5x7 bitmap font, only the glyphs the sign and door need.
const FONT: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function text(s: string, cx: number, y: number, scale: number, c: RGB): void {
  let x = cx - textWidth(s, scale) / 2;
  for (const ch of s) {
    const glyph = FONT[ch] ?? FONT[' '];
    for (let row = 0; row < 7; row++)
      for (let col = 0; col < 5; col++)
        if (glyph[row][col] === '1') rect(x + col * scale, y + row * scale, scale, scale, c);
    x += 6 * scale;
  }
}

// Deterministic pseudo-random for stars, so every run paints the same sky.
let seed = 27;
function rand(): number {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}

const NAVY: RGB = [16, 24, 64];
const TEAL: RGB = [18, 92, 102];
const CREAM: RGB = [255, 243, 214];
const RED: RGB = [196, 44, 44];
const DARKRED: RGB = [146, 28, 36];
const GOLD: RGB = [255, 196, 64];
const NOODLE: RGB = [250, 214, 120];
const BROTH: RGB = [240, 166, 66];

// --- sky -------------------------------------------------------------------
for (let y = 0; y < 660; y++) {
  const t = y / 660;
  const c: RGB = [
    Math.round(NAVY[0] + (TEAL[0] - NAVY[0]) * t),
    Math.round(NAVY[1] + (TEAL[1] - NAVY[1]) * t),
    Math.round(NAVY[2] + (TEAL[2] - NAVY[2]) * t),
  ];
  rect(0, y, W, 1, c);
}
for (let i = 0; i < 130; i++) {
  const x = rand() * W;
  const y = rand() * 430;
  const r = rand() < 0.12 ? 2.2 : 1.2;
  ellipse(x, y, r, r, [255, 250, 220], 0.55 + rand() * 0.45);
}
// crescent moon, top left
ellipse(78, 84, 40, 40, [255, 236, 170]);
ellipse(98, 72, 36, 36, [20, 34, 78]);

// distant rooftops either side, kept low so the bowl owns the frame
polygon([[0, 660], [0, 520], [52, 520], [52, 478], [96, 478], [96, 660]], [13, 30, 58]);
polygon([[600, 660], [600, 505], [548, 505], [548, 462], [502, 462], [502, 660]], [13, 30, 58]);
for (const [x, y] of [[22, 545], [64, 505], [24, 600], [560, 535], [522, 490], [564, 592]] as const)
  rect(x, y, 14, 18, [255, 205, 110], 0.9);

// --- pavement ---------------------------------------------------------------
rect(0, 656, W, 144, [74, 78, 92]);
rect(0, 656, W, 10, [104, 110, 126]);
for (let x = 0; x <= W; x += 100) line(x, 668, x - 26, 800, 3, [56, 60, 74]);
line(0, 716, W, 716, 3, [56, 60, 74]);
rect(0, 768, W, 32, [44, 47, 60]);
for (let x = 18; x < W; x += 84) rect(x, 780, 42, 7, [240, 220, 150], 0.85);
// warm pool of light spilling from the shop
ellipse(300, 672, 252, 30, [255, 196, 96], 0.28);

// --- chopsticks lifting noodles --------------------------------------------
line(402, 196, 548, 34, 11, [122, 72, 38]);
line(430, 214, 572, 66, 11, [146, 88, 44]);
for (let i = 0; i < 7; i++) {
  const x = 392 + i * 9;
  const sway = Math.sin(i * 1.7) * 10;
  arc(x + sway, 252, 16, 58, Math.PI * 0.95, Math.PI * 2.05, 5, NOODLE);
  line(x, 196, x + sway - 14, 258, 5, NOODLE);
}

// --- steam ------------------------------------------------------------------
for (const [cx, cy, s] of [[196, 196, 1], [286, 168, 1.25], [366, 204, 0.9]] as const) {
  arc(cx, cy, 20 * s, 34 * s, Math.PI * 0.15, Math.PI * 1.25, 9, [255, 255, 255], 0.34);
  arc(cx + 6, cy - 44 * s, 15 * s, 26 * s, Math.PI * 1.1, Math.PI * 2.2, 8, [255, 255, 255], 0.26);
}

// --- the bowl building -------------------------------------------------------
// foot
polygon([[228, 652], [372, 652], [358, 618], [242, 618]], DARKRED);
rect(222, 648, 156, 12, [110, 20, 28]);
// belly: a wide bowl curve from rim to foot
const belly: Array<[number, number]> = [];
// left wall curving down to the foot, across the bottom, up the right wall
for (let i = 0; i <= 20; i++) {
  const t = i / 20;
  const x = (1 - t) * (1 - t) * 66 + 2 * (1 - t) * t * 96 + t * t * 196;
  const y = (1 - t) * (1 - t) * 330 + 2 * (1 - t) * t * 560 + t * t * 630;
  belly.push([x, y]);
}
belly.push([404, 630]);
for (let i = 20; i >= 0; i--) {
  const t = i / 20;
  const x = (1 - t) * (1 - t) * 534 + 2 * (1 - t) * t * 504 + t * t * 404;
  const y = (1 - t) * (1 - t) * 330 + 2 * (1 - t) * t * 560 + t * t * 630;
  belly.push([x, y]);
}
polygon(belly, RED);
// belly shading, kept inside the bowl curve, + wave pattern
ellipse(300, 500, 168, 128, DARKRED, 0.3);
for (let row = 0; row < 3; row++)
  for (let i = 0; i < 9; i++) {
    const x = 112 + i * 47 + (row % 2) * 22;
    const y = 452 + row * 52;
    if (Math.abs(x - 300) < 78 && y > 470) continue; // keep the door clear
    arc(x, y, 19, 13, Math.PI, Math.PI * 2, 4, CREAM, 0.5);
  }
// rim and broth
ellipse(300, 318, 242, 54, CREAM);
ellipse(300, 314, 224, 46, BROTH);
ring(300, 318, 242, 54, 7, DARKRED);
// noodle mound
ellipse(300, 292, 196, 52, NOODLE);
for (let i = 0; i < 26; i++) {
  const x = 138 + rand() * 324;
  const y = 262 + rand() * 52;
  arc(x, y, 17 + rand() * 15, 8 + rand() * 6, Math.PI, Math.PI * 2, 4, [232, 184, 84]);
}
// toppings: narutomaki, egg halves, spring onion, nori
for (const [x, y] of [[196, 282], [404, 276]] as const) {
  ellipse(x, y, 27, 19, [255, 252, 246]);
  arc(x, y, 15, 10, 0, Math.PI * 1.7, 6, [244, 120, 160]);
  ellipse(x, y, 5, 4, [244, 120, 160]);
}
for (const [x, y] of [[262, 262], [348, 296]] as const) {
  ellipse(x, y, 25, 17, [255, 250, 238]);
  ellipse(x, y, 12, 9, [255, 170, 40]);
}
for (let i = 0; i < 34; i++)
  ellipse(150 + rand() * 300, 256 + rand() * 58, 4.5, 3.2, [74, 178, 92]);
polygon([[128, 300], [168, 236], [196, 246], [162, 306]], [24, 52, 44]);
polygon([[452, 302], [428, 240], [456, 232], [478, 296]], [24, 52, 44]);

// --- sign across the belly ---------------------------------------------------
rect(104, 344, 392, 86, [18, 30, 66]);
rect(104, 344, 392, 6, GOLD);
rect(104, 424, 392, 6, GOLD);
ellipse(104, 387, 10, 43, [18, 30, 66]);
ellipse(496, 387, 10, 43, [18, 30, 66]);
text('MOON RAMEN', 300, 354, 6, CREAM);
text('NOODLE BAR', 300, 406, 2, GOLD);

// --- lanterns -----------------------------------------------------------------
for (const [x, c] of [[86, [240, 84, 60]], [514, [255, 150, 56]]] as const) {
  line(x, 392, x, 428, 4, [40, 30, 30]);
  ellipse(x, 472, 34, 44, c, 0.22);
  ellipse(x, 472, 25, 36, c);
  arc(x, 472, 25, 36, 0, Math.PI * 2, 3, [120, 30, 26], 0.65);
  line(x - 13, 440, x - 13, 504, 3, [120, 30, 26], 0.5);
  line(x + 13, 440, x + 13, 504, 3, [120, 30, 26], 0.5);
  rect(x - 11, 432, 22, 8, GOLD);
  rect(x - 11, 504, 22, 8, GOLD);
}

// --- round windows with a steaming bowl inside --------------------------------
for (const cx of [172, 428]) {
  ellipse(cx, 512, 47, 47, [255, 214, 130], 0.25);
  ellipse(cx, 512, 40, 40, [255, 226, 156]);
  ring(cx, 512, 40, 40, 7, [90, 24, 30]);
  line(cx - 40, 512, cx + 40, 512, 5, [90, 24, 30]);
  line(cx, 472, cx, 552, 5, [90, 24, 30]);
  polygon([[cx - 20, 528], [cx + 20, 528], [cx + 12, 544], [cx - 12, 544]], RED);
  arc(cx - 8, 516, 7, 11, Math.PI * 0.2, Math.PI * 1.3, 4, [255, 255, 255], 0.85);
  arc(cx + 9, 516, 7, 11, Math.PI * 0.2, Math.PI * 1.3, 4, [255, 255, 255], 0.85);
}

// --- arched door, number 27 ----------------------------------------------------
polygon([[248, 656], [248, 520], [264, 486], [300, 472], [336, 486], [352, 520], [352, 656]], [16, 74, 84]);
polygon([[260, 656], [260, 526], [272, 500], [300, 488], [328, 500], [340, 526], [340, 656]], [24, 108, 118]);
line(300, 492, 300, 656, 5, [14, 60, 70]);
ellipse(284, 580, 6, 6, GOLD);
ellipse(316, 580, 6, 6, GOLD);
// number plaque over the door
ellipse(300, 462, 44, 30, CREAM);
ring(300, 462, 44, 30, 6, GOLD);
text('27', 300, 448, 4, DARKRED);
// OPEN sign hanging in the glass
rect(272, 532, 56, 26, [18, 30, 66]);
text('OPEN', 300, 537, 2, [140, 255, 190]);

// --- pavement props: menu board, plants, cat -----------------------------------
polygon([[58, 700], [116, 700], [108, 640], [66, 640]], [38, 44, 66]);
rect(66, 648, 42, 34, CREAM);
text('27', 87, 654, 2, DARKRED);
line(58, 700, 50, 724, 6, [38, 44, 66]);
line(116, 700, 124, 724, 6, [38, 44, 66]);
for (const cx of [150, 452]) {
  polygon([[cx - 22, 700], [cx + 22, 700], [cx + 16, 664], [cx - 16, 664]], [176, 92, 52]);
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.42;
    line(cx, 666, cx + Math.cos(a) * 34, 666 + Math.sin(a) * 38, 6, [62, 158, 84]);
  }
}
// a cat sitting by the door, tail curled
ellipse(404, 676, 24, 20, [26, 28, 44]);
ellipse(404, 648, 16, 15, [26, 28, 44]);
polygon([[392, 640], [396, 624], [404, 638]], [26, 28, 44]);
polygon([[416, 640], [412, 624], [404, 638]], [26, 28, 44]);
arc(428, 682, 20, 12, Math.PI * 0.9, Math.PI * 1.9, 7, [26, 28, 44]);
ellipse(398, 646, 2.6, 3.4, GOLD);
ellipse(410, 646, 2.6, 3.4, GOLD);

// --- PNG encoder -----------------------------------------------------------------
const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePng(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolour
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = encodePng();
writeFileSync(join(outDir, 'shopfront.png'), png);
console.log(`Moon Ramen shopfront drawn: 600x800, ${png.length} bytes.`);
