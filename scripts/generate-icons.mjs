// Generates RailSetu Live PWA icons from the track-dot favicon mark.
// No image dependency: a tiny PNG encoder (zlib + CRC32) and a supersampled rasterizer.
// Usage: node scripts/generate-icons.mjs
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = join(ROOT, "public", "icons");

const MAROON = [0x7b, 0x1e, 0x2b];
const WHITE = [0xff, 0xff, 0xff];
const AMBER = [0xe8, 0xa0, 0x20];

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function inRoundedSquare(x, y, radius) {
  const dx = Math.max(radius - x, 0, x - (1 - radius));
  const dy = Math.max(radius - y, 0, y - (1 - radius));
  return dx * dx + dy * dy <= radius * radius;
}

/** Returns [r,g,b,a] (0–255 each) for one sample in normalized [0,1] coordinates. */
function sample(x, y, fullBleed, markScale) {
  if (!fullBleed && !inRoundedSquare(x, y, 0.22)) return [0, 0, 0, 0];

  let colour = MAROON;
  const mx = (x - 0.5) / markScale + 0.5;
  const my = (y - 0.5) / markScale + 0.5;
  const inMark = mx >= 0.1 && mx <= 0.9 && my >= 0.2 && my <= 0.9;

  if (inMark) {
    // Horizontal track line.
    if (mx >= 0.18 && mx <= 0.82 && my >= 0.53 && my <= 0.6) colour = WHITE;

    const dx = mx - 0.33;
    const dy = my - 0.565;
    if (dx * dx + dy * dy <= 0.095 * 0.095) colour = WHITE;

    const rx = mx - 0.67;
    const ry = my - 0.565;
    const rDist = Math.sqrt(rx * rx + ry * ry);
    if (rDist <= 0.09 && rDist >= 0.045) colour = WHITE;
    // Ring centre is the maroon ground, covering the track line like the favicon mark.
    if (rDist < 0.045) colour = MAROON;

    // Amber dashed vertical line on top, like the favicon mark.
    if (Math.abs(mx - 0.5) <= 0.018 && my >= 0.28 && my <= 0.84) {
      const position = (my - 0.28) % 0.125;
      if (position <= 0.068) colour = AMBER;
    }
  }

  return [colour[0], colour[1], colour[2], 255];
}

function renderIcon(size, { fullBleed = false, markScale = 1 } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = 3; // 3×3 supersampling for smooth edges
  const total = samples * samples;

  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const x = (px + (sx + 0.5) / samples) / size;
          const y = (py + (sy + 0.5) / samples) / size;
          const [sr, sg, sb, sa] = sample(x, y, fullBleed, markScale);
          const alpha = sa / 255;
          r += sr * alpha;
          g += sg * alpha;
          b += sb * alpha;
          a += sa;
        }
      }
      const alphaSum = a / 255;
      const offset = (py * size + px) * 4;
      if (alphaSum > 0) {
        rgba[offset] = Math.round(r / alphaSum);
        rgba[offset + 1] = Math.round(g / alphaSum);
        rgba[offset + 2] = Math.round(b / alphaSum);
      }
      rgba[offset + 3] = Math.round(a / total);
    }
  }
  return encodePng(size, size, rgba);
}

mkdirSync(OUT_DIR, { recursive: true });
const targets = [
  ["icon-192.png", 192, { fullBleed: false, markScale: 1 }],
  ["icon-512.png", 512, { fullBleed: false, markScale: 1 }],
  ["icon-maskable-192.png", 192, { fullBleed: true, markScale: 0.78 }],
  ["icon-maskable-512.png", 512, { fullBleed: true, markScale: 0.78 }],
  ["apple-touch-icon.png", 180, { fullBleed: true, markScale: 0.82 }],
];

for (const [name, size, options] of targets) {
  const png = renderIcon(size, options);
  writeFileSync(join(OUT_DIR, name), png);
  console.log(`wrote public/icons/${name} (${size}x${size}, ${png.length} bytes)`);
}
