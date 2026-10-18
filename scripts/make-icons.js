#!/usr/bin/env node
/**
 * Génère les icônes PWA sans dépendance : PNG RGBA écrit à la main (zlib + CRC32).
 * Motif : carré vert arrondi (#059669) + page blanche + lignes de texte.
 * Usage : node scripts/make-icons.js
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ACCENT = [5, 150, 105]; // #059669
const WHITE = [255, 255, 255];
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
function renderIcon(n, rounded) {
  const rgba = Buffer.alloc(n * n * 4);
  const bgRect = rounded
    ? { x0: 0, y0: 0, x1: n, y1: n, r: 0.22 * n }
    : { x0: 0, y0: 0, x1: n, y1: n, r: 0 };
  const page = { x0: 0.28 * n, y0: 0.2 * n, x1: 0.72 * n, y1: 0.8 * n, r: 0.05 * n };
  const bars = [
    { x0: 0.34 * n, y0: 0.29 * n, x1: 0.66 * n, y1: 0.345 * n },
    { x0: 0.34 * n, y0: 0.43 * n, x1: 0.6 * n, y1: 0.485 * n },
    { x0: 0.34 * n, y0: 0.56 * n, x1: 0.635 * n, y1: 0.615 * n },
    { x0: 0.34 * n, y0: 0.69 * n, x1: 0.51 * n, y1: 0.735 * n },
  ].map((bar) => ({ ...bar, r: (bar.y1 - bar.y0) / 2 }));

  const SUB = 3; // 3×3 sous-échantillons par pixel : bords lissés
  const step = 1 / SUB;

  for (let py = 0; py < n; py += 1) {
    for (let px = 0; px < n; px += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SUB; sy += 1) {
        for (let sx = 0; sx < SUB; sx += 1) {
          const x = px + (sx + 0.5) * step;
          const y = py + (sy + 0.5) * step;
          let color = null;
          for (const bar of bars) {
            if (insideRoundedRect(x, y, bar.x0, bar.y0, bar.x1, bar.y1, bar.r)) {
              color = ACCENT;
              break;
            }
          }
          if (!color && insideRoundedRect(x, y, page.x0, page.y0, page.x1, page.y1, page.r)) color = WHITE;
          if (!color && insideRoundedRect(x, y, bgRect.x0, bgRect.y0, bgRect.x1, bgRect.y1, bgRect.r)) color = ACCENT;
          if (color) {
            r += color[0];
            g += color[1];
            b += color[2];
            a += 255;
          }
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
