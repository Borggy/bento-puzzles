// Zero-dependency crisp PNG icon generator for iOS Apple Touch Icon & PWA Manifest
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUT_DIR = path.resolve('icons');
fs.mkdirSync(OUT_DIR, { recursive: true });

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let k = 0; k < 8; k++) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter None
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function sdRoundedRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax, pay = py - ay;
  const bax = bx - ax, bay = by - ay;
  const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function sdTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
  const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
  const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  const hasNeg = (d1 < 0) || (d2 < 0) || (d3 < 0);
  const hasPos = (d1 > 0) || (d2 > 0) || (d3 > 0);
  const inside = !(hasNeg && hasPos);
  const dist = Math.min(
    sdSegment(px, py, ax, ay, bx, by),
    sdSegment(px, py, bx, by, cx, cy),
    sdSegment(px, py, cx, cy, ax, ay)
  );
  return inside ? -dist : dist;
}

function blend(dst, r, g, b, a) {
  const aa = clamp(a, 0, 1);
  dst[0] = dst[0] * (1 - aa) + r * aa;
  dst[1] = dst[1] * (1 - aa) + g * aa;
  dst[2] = dst[2] * (1 - aa) + b * aa;
}

function renderIcon(size, roundedBg) {
  const rgba = Buffer.alloc(size * size * 4);
  const aa = 1.6 / size;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Normalized coords in [0, 1]
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;

      // Rich indigo gradient backdrop
      const t = clamp(u * 0.55 + v * 0.55, 0, 1);
      const col = [
        99 * (1 - t) + 49 * t,
        102 * (1 - t) + 46 * t,
        241 * (1 - t) + 129 * t,
      ];

      // Subtle top-left radial glow
      const glow = Math.exp(-((u - 0.25) ** 2 + (v - 0.2) ** 2) * 5.0) * 0.22;
      blend(col, 165, 180, 252, glow);

      // 4 Bento grid tiles
      const tileHalf = 0.172;
      const tileR = 0.072;
      const tiles = [
        { cx: 0.295, cy: 0.295, rgb: [255, 255, 255], a: 0.17, border: true },
        { cx: 0.705, cy: 0.295, rgb: [249, 115, 22], a: 0.96, border: false },
        { cx: 0.295, cy: 0.705, rgb: [16, 185, 129], a: 0.94, border: false },
        { cx: 0.705, cy: 0.705, rgb: [255, 255, 255], a: 0.17, border: true },
      ];

      for (const tile of tiles) {
        const d = sdRoundedRect(u, v, tile.cx, tile.cy, tileHalf, tileHalf, tileR);
        const fillAlpha = (1 - smoothstep(-aa, aa, d)) * tile.a;
        blend(col, tile.rgb[0], tile.rgb[1], tile.rgb[2], fillAlpha);
        if (tile.border) {
          const bd = Math.abs(d) - 0.004;
          const borderAlpha = (1 - smoothstep(-aa, aa, bd)) * 0.30;
          blend(col, 255, 255, 255, borderAlpha);
        }
      }

      // Crown icon inside top-right tile (0.705, 0.295)
      const cBase = sdRoundedRect(u, v, 0.705, 0.368, 0.095, 0.015, 0.012);
      const cBody = sdRoundedRect(u, v, 0.705, 0.320, 0.088, 0.025, 0.008);
      const tL = sdTriangle(u, v, 0.618, 0.335, 0.630, 0.242, 0.680, 0.325);
      const tM = sdTriangle(u, v, 0.665, 0.335, 0.705, 0.222, 0.745, 0.335);
      const tR = sdTriangle(u, v, 0.730, 0.325, 0.780, 0.242, 0.792, 0.335);
      const crownD = Math.min(cBase, cBody, tL, tM, tR);
      const crownA = 1 - smoothstep(-aa, aa, crownD);
      blend(col, 255, 255, 255, crownA);

      // Zip ribbon from (0.295, 0.295) -> (0.295, 0.705) -> (0.705, 0.705)
      const seg1 = sdSegment(u, v, 0.295, 0.295, 0.295, 0.705);
      const seg2 = sdSegment(u, v, 0.295, 0.705, 0.705, 0.705);
      const pathD = Math.min(seg1, seg2) - 0.046;
      const pathA = 1 - smoothstep(-aa, aa, pathD);
      if (pathA > 0) {
        const pt = clamp((u + v - 0.59) / 0.82, 0, 1);
        const pr = 253 * (1 - pt) + 251 * pt;
        const pg = 224 * (1 - pt) + 146 * pt;
        const pb = 71 * (1 - pt) + 60 * pt;
        blend(col, pr, pg, pb, pathA);
      }

      // Checkpoint circles at start & end
      const c1 = Math.hypot(u - 0.295, v - 0.295) - 0.060;
      const c2 = Math.hypot(u - 0.705, v - 0.705) - 0.060;
      const c1A = 1 - smoothstep(-aa, aa, c1);
      const c2A = 1 - smoothstep(-aa, aa, c2);
      blend(col, 255, 255, 255, c1A);
      blend(col, 255, 255, 255, c2A);

      // Inner jewel dots in checkpoint circles
      const d1 = Math.hypot(u - 0.295, v - 0.295) - 0.025;
      const d2 = Math.hypot(u - 0.705, v - 0.705) - 0.025;
      blend(col, 79, 70, 229, 1 - smoothstep(-aa, aa, d1));
      blend(col, 234, 88, 12, 1 - smoothstep(-aa, aa, d2));

      let outAlpha = 255;
      if (roundedBg) {
        const bgD = sdRoundedRect(u, v, 0.5, 0.5, 0.5, 0.5, 0.22);
        outAlpha = Math.round((1 - smoothstep(-aa, aa, bgD)) * 255);
      }

      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(clamp(col[0], 0, 255));
      rgba[idx + 1] = Math.round(clamp(col[1], 0, 255));
      rgba[idx + 2] = Math.round(clamp(col[2], 0, 255));
      rgba[idx + 3] = outAlpha;
    }
  }

  return encodePNG(size, size, rgba);
}

// Apple touch icon MUST have opaque square background (iOS masks corners itself)
fs.writeFileSync(path.join(OUT_DIR, 'apple-touch-icon.png'), renderIcon(180, false));
fs.writeFileSync(path.join(OUT_DIR, 'icon-192.png'), renderIcon(192, false));
fs.writeFileSync(path.join(OUT_DIR, 'icon-512.png'), renderIcon(512, false));
console.log('Generated icons/apple-touch-icon.png, icon-192.png, icon-512.png');
