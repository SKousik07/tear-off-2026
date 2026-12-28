// Calendar sheets drawn on a canvas in the browser.
// Layout, colours and fonts follow sheet-layout-reference.py (1560 x 2160, CSS px == sheet units).
// Every page can be drawn at a smaller scale (riffle thumbnails) with the same layout.
import '@fontsource/bowlby-one/400.css';
import '@fontsource/archivo/600.css';
import '@fontsource/archivo/700.css';
import '@fontsource/covered-by-your-grace/400.css';

export const SW = 1560, SH = 2160;
export const RED = '#c3202b', GREEN = '#1d5c40', PEN = '#2a44a6', PAPER = '#f3f1e8';
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const BOWLBY = "'Bowlby One'", ARCHIVO = "'Archivo'", HAND = "'Covered By Your Grace'";

let fontsReady;
export function loadFonts() {
  // The @font-face rules arrive with the stylesheets; until they do, fonts.load finds nothing and returns at once.
  // So try again until every font is really there (or give up after about 5 s and draw with what there is).
  const want = [[`400 540px ${BOWLBY}`, '0123456789'], [`600 88px ${ARCHIVO}`, 'January 2026'], [`700 88px ${ARCHIVO}`, 'January 2026'], [`400 128px ${HAND}`, 'Best sunset ever']];
  fontsReady ??= (async () => {
    for (let i = 0; i < 50; i++) {
      const got = await Promise.all(want.map(([f, t]) => document.fonts.load(f, t)));
      if (got.every(list => list.length)) return;
      await new Promise(r => setTimeout(r, 100));
    }
  })();
  return fontsReady;
}

// Per-character advances that keep the font's kerning (advance of c = width(rest) - width(rest without c)).
function advances(ctx, text) {
  const chars = [...text], out = [];
  for (let i = 0; i < chars.length; i++) {
    const rest = chars.slice(i).join(''), after = chars.slice(i + 1).join('');
    out.push(ctx.measureText(rest).width - (after ? ctx.measureText(after).width : 0));
  }
  return { chars, out };
}

// One line of text like an absolutely positioned CSS block: `top` is the top of the line box,
// letter-spacing is added after every character (as CSS does), align is 'left' or 'center' within `width`.
function cssText(ctx, text, { left, top, width = 0, align = 'left', font, size, lineHeight, spacing = 0, color }) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const m = ctx.measureText('Hg');
  const asc = m.fontBoundingBoxAscent ?? size * .9, desc = m.fontBoundingBoxDescent ?? size * .25;
  const base = top + (lineHeight - (asc + desc)) / 2 + asc;
  const { chars, out } = advances(ctx, text);
  const total = out.reduce((a, b) => a + b + spacing, 0);
  let x = align === 'center' ? left + (width - total) / 2 : left;
  for (let i = 0; i < chars.length; i++) { ctx.fillText(chars[i], x, base); x += out[i] + spacing; }
  return total;
}

// object-fit: cover (or an explicit crop rectangle in photo pixels)
function drawCover(ctx, img, x, y, w, h, crop) {
  const iw = img.width, ih = img.height;
  let sx, sy, sw, sh;
  if (crop) ({ sx, sy, sw, sh } = crop);
  else {
    const s = Math.max(w / iw, h / ih);
    sw = w / s; sh = h / s; sx = (iw - sw) / 2; sy = (ih - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

const CIRCLE = new Path2D('M210 1450 C470 1370 860 1390 940 1590 C1005 1790 800 1960 510 1968 C240 1974 70 1850 96 1660 C118 1510 330 1412 640 1424');

function rotateAbout(ctx, cx, cy, deg) { ctx.translate(cx, cy); ctx.rotate(deg * Math.PI / 180); ctx.translate(-cx, -cy); }

// Font size that makes the widest line fit
function fitSize(ctx, lines, font, size, maxWidth) {
  ctx.font = font(size);
  const w = Math.max(...lines.map(l => ctx.measureText(l).width));
  return w > maxWidth ? Math.floor(size * maxWidth / w) : size;
}

// Greedy word wrap into at most `max` lines
function wrap(ctx, text, maxWidth, max) {
  const words = text.trim().split(/\s+/), lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (line && ctx.measureText(t).width > maxWidth && lines.length < max - 1) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

function begin(canvas, scale) {
  canvas.width = Math.round(SW * scale); canvas.height = Math.round(SH * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, SW, SH);
  return ctx;
}

function dateBlock(ctx, { y, m, d }, col, { spacing = true, bothBold = false } = {}) {
  cssText(ctx, String(d), { left: 60, top: 1420, width: 930, align: 'center', font: `400 540px ${BOWLBY}`, size: 540, lineHeight: 500, spacing: spacing ? -16 : 0, color: col });
  cssText(ctx, MONTHS[m], { left: 1040, top: 1489, font: `700 88px ${ARCHIVO}`, size: 88, lineHeight: 112, spacing: spacing ? -2 : 0, color: col });
  cssText(ctx, String(y), { left: 1040, top: 1605, font: `${bothBold ? 700 : 600} 88px ${ARCHIVO}`, size: 88, lineHeight: 112, spacing: spacing ? -2 : 0, color: col });
  ctx.fillStyle = col; ctx.fillRect(1040, 1740, 460, 7);
  cssText(ctx, WEEKDAYS[new Date(y, m, d).getDay()], { left: 1040, top: 1771, font: `600 80px ${ARCHIVO}`, size: 80, lineHeight: 100, spacing: spacing ? -1 : 0, color: col });
}

export const dayColor = ({ y, m, d }) => new Date(y, m, d).getDay() === 0 ? RED : GREEN;

/**
 * A photo sheet.
 * @param {object} o
 * @param {CanvasImageSource} o.photo  the photo (ImageBitmap, image or canvas)
 * @param {{y:number,m:number,d:number}} o.date  m is 0-11
 * @param {string} [o.note]
 * @param {boolean} [o.circle=true]
 * @param {object} [o.crop]  {sx,sy,sw,sh} in photo pixels; default centre crop
 * @param {number} [scale=1]
 */
export function drawSheet(canvas, { photo, date, note = '', circle = true, crop }, scale = 1) {
  const ctx = begin(canvas, scale);
  if (photo) drawCover(ctx, photo, 60, 150, 1440, 1210, crop);
  else { ctx.fillStyle = '#dfe6dd'; ctx.fillRect(60, 150, 1440, 1210); }
  dateBlock(ctx, date, dayColor(date));
  if (circle) { ctx.save(); ctx.globalAlpha = .88; ctx.strokeStyle = PEN; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.stroke(CIRCLE); ctx.restore(); }
  if (note) {
    // CSS: left 150, top 1978, 128px/140px, rotate(-1.4deg) around the centre of its shrink-to-fit box. Long notes shrink.
    const size = fitSize(ctx, [note], s => `400 ${s}px ${HAND}`, 128, 1330);
    ctx.font = `400 ${size}px ${HAND}`;
    const w = ctx.measureText(note).width;
    ctx.save(); ctx.globalAlpha = .9; rotateAbout(ctx, 150 + w / 2, 1978 + 70, -1.4);
    cssText(ctx, note, { left: 150, top: 1978, font: `400 ${size}px ${HAND}`, size, lineHeight: 140, color: PEN });
    ctx.restore();
  }
  printLook(ctx, scale);
  return canvas;
}

/** First page: big "20 / 26" and a handwritten line. */
export function drawCoverPage(canvas, { year = 2026, text = 'My year in 12 photos' } = {}, scale = 1) {
  const ctx = begin(canvas, scale);
  const yy = String(year);
  cssText(ctx, yy.slice(0, 2), { left: 0, top: 215, width: SW, align: 'center', font: `400 830px ${BOWLBY}`, size: 830, lineHeight: 745, spacing: -26, color: RED });
  cssText(ctx, yy.slice(2), { left: 0, top: 960, width: SW, align: 'center', font: `400 830px ${BOWLBY}`, size: 830, lineHeight: 745, spacing: -26, color: RED });
  if (text) {
    const size = fitSize(ctx, [text], s => `400 ${s}px ${HAND}`, 190, 1420);
    ctx.save(); rotateAbout(ctx, SW / 2, 1940, -2);
    cssText(ctx, text, { left: 0, top: 1840, width: SW, align: 'center', font: `400 ${size}px ${HAND}`, size, lineHeight: 200, color: PEN });
    ctx.restore();
  }
  printLook(ctx, scale);
  return canvas;
}

/** Last page: 1 January of the next year, with a handwritten question in the photo box. */
export function drawEndPage(canvas, { year = 2026, text = 'What’s next for me?' } = {}, scale = 1) {
  const ctx = begin(canvas, scale);
  ctx.strokeStyle = RED; ctx.lineWidth = 5; ctx.strokeRect(62.5, 152.5, 1435, 1205);
  if (text) {
    ctx.font = `400 288px ${HAND}`;
    // the default text breaks like the reference ("What's next / for me?")
    let lines = text === 'What’s next for me?' || text === "What's next for me?" ? [text.slice(0, 11), text.slice(12)] : wrap(ctx, text, 1250, 3);
    const size = fitSize(ctx, lines, s => `400 ${s}px ${HAND}`, 288, 1300), lh = size * 270 / 288;
    const top = 670 - lines.length * lh / 2;
    ctx.save(); rotateAbout(ctx, SW / 2, 670, -4);
    lines.forEach((l, i) => cssText(ctx, l, { left: 0, top: top + i * lh, width: SW, align: 'center', font: `400 ${size}px ${HAND}`, size, lineHeight: lh, color: PEN }));
    ctx.restore();
  }
  const d = { y: year + 1, m: 0, d: 1 };
  cssText(ctx, '1', { left: 60, top: 1420, width: 930, align: 'center', font: `400 540px ${BOWLBY}`, size: 540, lineHeight: 500, color: RED });
  cssText(ctx, 'January', { left: 1040, top: 1490, font: `700 88px ${ARCHIVO}`, size: 88, lineHeight: 112, color: RED });
  cssText(ctx, String(d.y), { left: 1040, top: 1602, font: `700 88px ${ARCHIVO}`, size: 88, lineHeight: 112, color: RED });
  ctx.fillStyle = RED; ctx.fillRect(1040, 1740, 460, 7);
  cssText(ctx, WEEKDAYS[new Date(d.y, 0, 1).getDay()], { left: 1040, top: 1772, font: `600 80px ${ARCHIVO}`, size: 80, lineHeight: 100, color: RED });
  printLook(ctx, scale);
  return canvas;
}

// --- print look: uneven ink + paper fibre + slight softening (same recipe as the reference script) ---
/** Cardboard backing of the pad: seen only while every page is flipped up during the riffle. */
export function drawBacking(canvas, { text = 'Memories' } = {}, scale = 1) {
  const ctx = begin(canvas, scale), rand = rng(11);
  ctx.fillStyle = '#b39a74'; ctx.fillRect(0, 0, SW, SH);
  // kraft fibres and specks
  for (let i = 0; i < 2600; i++) {
    const x = rand() * SW, y = rand() * SH, l = 6 + rand() * 30, a = rand() * Math.PI, dark = rand() < .6;
    ctx.strokeStyle = dark ? `rgba(90,68,40,${.10 + .2 * rand()})` : `rgba(235,220,190,${.10 + .2 * rand()})`;
    ctx.lineWidth = 1.5 + rand() * 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
  }
  const size = fitSize(ctx, [text], s => `400 ${s}px ${BOWLBY}`, 300, 1300);
  ctx.save(); rotateAbout(ctx, SW / 2, 1080, -4);
  ctx.globalAlpha = .9;   // ink soaks into the card a little
  cssText(ctx, text, { left: 0, top: 1080 - size * .6, width: SW, align: 'center', font: `400 ${size}px ${BOWLBY}`, size, lineHeight: size * 1.1, spacing: -size * .02, color: RED });
  ctx.restore();
  printLook(ctx, scale);
  return canvas;
}

function gauss(rand) { let u = 0; while (!u) u = rand(); const v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * v); }
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// fractal noise, octave cell sizes in px, bilinear upsampling, normalised to unit std
function fbm(h, w, octs, seed) {
  const r = rng(seed), z = new Float32Array(w * h);
  let a = 1;
  for (const c of octs) {
    const gw = Math.max(2, Math.floor(w / c) + 1), gh = Math.max(2, Math.floor(h / c) + 1);
    const g = new Float32Array(gw * gh); for (let i = 0; i < g.length; i++) g[i] = gauss(r);
    const xi = new Int32Array(w), xf = new Float32Array(w);
    for (let x = 0; x < w; x++) { let s = (x + .5) * gw / w - .5; s = Math.min(gw - 1.001, Math.max(0, s)); xi[x] = s | 0; xf[x] = s - xi[x]; }
    for (let y = 0; y < h; y++) {
      let s = (y + .5) * gh / h - .5; s = Math.min(gh - 1.001, Math.max(0, s));
      const y0 = s | 0, fy = s - y0, r0 = y0 * gw, r1 = r0 + gw, o = y * w;
      for (let x = 0; x < w; x++) {
        const i = xi[x], fx = xf[x];
        const top = g[r0 + i] + (g[r0 + i + 1] - g[r0 + i]) * fx, bot = g[r1 + i] + (g[r1 + i + 1] - g[r1 + i]) * fx;
        z[o + x] += a * (top + (bot - top) * fy);
      }
    }
    a *= .62;
  }
  let s2 = 0; for (let i = 0; i < z.length; i++) s2 += z[i] * z[i];
  const k = 1 / Math.sqrt(s2 / z.length); for (let i = 0; i < z.length; i++) z[i] *= k;
  return z;
}
const noiseCache = new Map();
function printLook(ctx, scale = 1) {
  const w = ctx.canvas.width, h = ctx.canvas.height, key = w + 'x' + h;
  if (!noiseCache.has(key)) noiseCache.set(key, { f: fbm(h, w, [90, 30, 10].map(c => Math.max(1.5, c * scale)), 5), fi: fbm(h, w, [3, 2].map(c => Math.max(1.5, c * scale)), 6) });
  const { f, fi } = noiseCache.get(key);
  const img = ctx.getImageData(0, 0, w, h), D = img.data;
  const blur = scale > .6;
  const A = blur ? new Float32Array(w * h * 3) : null;
  for (let p = 0, q = 0, n = 0; n < w * h; n++, p += 4, q += 3) {
    const r = D[p], g = D[p + 1], b = D[p + 2];
    const ink = 1 - Math.min(r, g, b) / 255, k = 1 + .012 * f[n] + .012 * fi[n];
    const add = Math.min(1, Math.max(0, fi[n] - 1.7)) * ink * 26;
    if (blur) { A[q] = r * k + add; A[q + 1] = g * k + add; A[q + 2] = b * k + add; }
    else { D[p] = r * k + add; D[p + 1] = g * k + add; D[p + 2] = b * k + add; }
  }
  if (blur) {
    // gaussian blur, sigma 0.7 px at full size (separable 5 taps)
    const K = [.0097, .2054, .5698, .2054, .0097], T = new Float32Array(A.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
      let s = 0; for (let k = -2; k <= 2; k++) { const xx = Math.min(w - 1, Math.max(0, x + k)); s += K[k + 2] * A[(y * w + xx) * 3 + c]; } T[(y * w + x) * 3 + c] = s;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
      let s = 0; for (let k = -2; k <= 2; k++) { const yy = Math.min(h - 1, Math.max(0, y + k)); s += K[k + 2] * T[(yy * w + x) * 3 + c]; } D[(y * w + x) * 4 + c] = s;
    }
  }
  ctx.putImageData(img, 0, 0);
}
