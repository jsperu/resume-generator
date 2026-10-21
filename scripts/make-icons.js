#!/usr/bin/env node
/**
 * Génère les icônes PWA sans dépendance : PNG RGBA écrit à la main (zlib + CRC32).
 * Icône Fil : encre #1C1B22, fil papier, point vermillon.
 * Géométrie calée sur design/fil/logo/app-icon.svg.
 * Usage : node scripts/make-icons.js
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ENCRE = [0x1c, 0x1b, 0x22];
const PAPIER = [0xf5, 0xf0, 0xe6];
const VERMILLON = [0xff, 0x4f, 0x2e];
const OUT_DIR = path.join(__dirname, '..', 'app', 'public');

// ---- PNG minimal ----

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 0);
  return Buffer.concat([head, data, tail]);
}

function png(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // profondeur 8 bits
  ihdr[9] = 6; // RGBA
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filtre « none »
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- Dessin ----

function insideRoundedRect(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.max(x0 + r, Math.min(x, x1 - r));
  const cy = Math.max(y0 + r, Math.min(y, y1 - r));
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

/**
 * Rend une icône N×N. `rounded` : coins du fond arrondis (sinon carré plein,
 * pour apple-touch-icon qui applique son propre masque).
 */
/** Distance au carré d'un point au segment, bouts inclus (terminaisons rondes). */
function dist2ToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const ab2 = abx * abx + aby * aby;
  const t = ab2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / ab2));
  const dx = px - (ax + abx * t);
  const dy = py - (ay + aby * t);
  return dx * dx + dy * dy;
}

/**
 * Fil de app-icon.svg : viewBox 1024, symbole translate(212,216) scale(12.5),
 * trait 4.4, point en (31, 40) rayon 3.
 */
const SYMBOL = [6, 8, 37, 8, 37, 16, 6, 16, 6, 24, 42, 24, 42, 32, 6, 32, 6, 40, 24, 40]
  .reduce((points, value, index, coords) => {
    if (index % 2 === 0) points.push([212 + value * 12.5, 216 + coords[index + 1] * 12.5]);
    return points;
  }, []);
const STROKE_R2 = (4.4 * 12.5 / 2) ** 2;
const DOT = { x: 212 + 31 * 12.5, y: 216 + 40 * 12.5, r2: (3 * 12.5) ** 2 };

function renderIcon(n, rounded) {
  const rgba = Buffer.alloc(n * n * 4);
  const corner = rounded ? 230 : 0;
  const toIcon = 1024 / n;
  const SUB = 3;
  const step = 1 / SUB;

  for (let py = 0; py < n; py += 1) {
    for (let px = 0; px < n; px += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SUB; sy += 1) {
        for (let sx = 0; sx < SUB; sx += 1) {
          const x = (px + (sx + 0.5) * step) * toIcon;
          const y = (py + (sy + 0.5) * step) * toIcon;
          if (!insideRoundedRect(x, y, 0, 0, 1024, 1024, corner)) continue;
          const dot = (x - DOT.x) ** 2 + (y - DOT.y) ** 2 <= DOT.r2;
          let onThread = false;
          if (!dot) {
            for (let i = 0; i < SYMBOL.length - 1; i += 1) {
              const [ax, ay] = SYMBOL[i];
              const [bx, by] = SYMBOL[i + 1];
              if (dist2ToSegment(x, y, ax, ay, bx, by) <= STROKE_R2) {
                onThread = true;
                break;
              }
            }
          }
          const color = dot ? VERMILLON : onThread ? PAPIER : ENCRE;
          r += color[0];
          g += color[1];
          b += color[2];
          a += 255;
        }
      }
      const samples = SUB * SUB;
      const alpha = a / samples;
      const i = (py * n + px) * 4;
      rgba[i] = a ? Math.round(r / (a / 255)) : 0;
      rgba[i + 1] = a ? Math.round(g / (a / 255)) : 0;
      rgba[i + 2] = a ? Math.round(b / (a / 255)) : 0;
      rgba[i + 3] = Math.round(alpha);
    }
  }
  return png(n, n, rgba);
}

const targets = [
  { file: 'icon-192.png', size: 192, rounded: true },
  { file: 'icon-512.png', size: 512, rounded: true },
  { file: 'apple-touch-icon.png', size: 180, rounded: false },
];

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const target of targets) {
  const out = path.join(OUT_DIR, target.file);
  const bytes = renderIcon(target.size, target.rounded);
  fs.writeFileSync(out, bytes);
  console.log(`${out}  ${target.size}×${target.size}  ${bytes.length} octets`);
}
