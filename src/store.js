// The photos and texts the person is putting together. Lives only in this tab: nothing is uploaded or saved anywhere.
import { CONFIG } from './config.js';
import { photoDate } from './exif.js';
import * as saved from './saved.js';

const WORK_SIZE = 1600;     // long side of the copy used for editing and the preview (the original file is kept for the export)
const THUMB_SIZE = 360;     // long side of the small picture in the month boxes

export const END_TEXTS = ['What’s next for me?', 'Here’s to 2027.', 'To be continued…', 'Thank you, 2026.', 'Same time next year?', 'That was my year.'];

export const state = {
  photos: [],               // [{id, file, photo: ImageBitmap|canvas, thumb: string (blob url), date: {y,m,d}, note, circle, crop: {cx,cy,zoom}}]
  coverText: null,          // null: follows the photo count
  endText: END_TEXTS[0],
};

const listeners = new Set();
export const onChange = fn => (listeners.add(fn), () => listeners.delete(fn));
export const changed = () => { listeners.forEach(fn => fn()); saveSoon(); };

// ---- remembered on this phone between visits (see saved.js) ----
let saveTimer = 0;
/** Save the edits a moment after the last change. */
export function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saved.putDetails(state.photos.map(p => ({ id: p.id, date: p.date, note: p.note, circle: p.circle, crop: p.crop }))).catch(() => { });
    saved.putMeta({ coverText: state.coverText, endText: state.endText, perPhoto: CONFIG.sheets.main.total }).catch(() => { });
  }, 400);
}
async function blobOf(src) {
  const c = new OffscreenCanvas(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0);
  return c.convertToBlob({ type: 'image/jpeg', quality: .92 });
}
let asked = false;
async function remember(p) {
  if (!asked) { asked = true; saved.keep(); }
  try { await saved.putPhoto({ id: p.id, blob: await blobOf(p.photo), date: p.date, note: p.note, circle: p.circle, crop: p.crop }); } catch { }
}

/** Put back what was saved on this phone last time. */
export async function restore() {
  let got;
  try { got = await saved.load(); } catch { return 0; }
  for (const r of got.photos.sort((a, b) => a.id - b.id)) {
    if (byId(r.id)) continue;      // already here
    try {
      const photo = await createImageBitmap(r.blob);
      state.photos.push({ id: r.id, file: null, photo, thumb: await thumbOf(photo), date: r.date, note: r.note, circle: r.circle, crop: r.crop });
      nextId = Math.max(nextId, r.id + 1);
    } catch { }
  }
  if (got.meta) {
    state.coverText = got.meta.coverText ?? null;
    state.endText = got.meta.endText ?? state.endText;
    if (got.meta.perPhoto) CONFIG.sheets.main.total = CONFIG.sheets.extra.total = got.meta.perPhoto;
  }
  sortPhotos(); listeners.forEach(fn => fn());
  return state.photos.length;
}

/** Remove every photo and edit, here and in the phone's storage. */
export async function startOver() {
  for (const p of state.photos) { URL.revokeObjectURL(p.thumb); p.photo.close?.(); }
  state.photos = []; state.coverText = null; state.endText = END_TEXTS[0];
  try { await saved.clearAll(); } catch { }
  listeners.forEach(fn => fn());
}

let nextId = 1;
export const byId = id => state.photos.find(p => p.id === id);
export const inMonth = m => state.photos.filter(p => p.date.m === m);
export const coverText = () => state.coverText ?? CONFIG.photos.coverText(state.photos.length);
export function sortPhotos() { state.photos.sort((a, b) => (a.date.m - b.date.m) || (a.date.d - b.date.d) || (a.id - b.id)); }

const daysIn = m => new Date(2026, m + 1, 0).getDate();
const fit = (w, h, max) => { const s = Math.min(1, max / Math.max(w, h)); return [Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))]; };

async function thumbOf(src) {
  const [w, h] = fit(src.width, src.height, THUMB_SIZE), c = new OffscreenCanvas(w, h);
  c.getContext('2d').drawImage(src, 0, 0, w, h);
  return URL.createObjectURL(await c.convertToBlob({ type: 'image/jpeg', quality: .8 }));
}

/**
 * Add photo files. Each goes to the month it was taken in (any year counts as 2026); a photo without a date goes to
 * `month` if given, otherwise to the first month with room. A month takes at most perMonthMax photos.
 * @returns {Promise<{added:number, full:string[], failed:number}>}
 */
export async function addFiles(files, month = null) {
  const res = { added: 0, full: [], failed: 0 };
  for (const file of files) {
    if (state.photos.length >= CONFIG.photos.totalMax) { res.full.push('all 36 places'); break; }
    let photo;
    try {
      const big = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const [w, h] = fit(big.width, big.height, WORK_SIZE);
      if (w === big.width) photo = big;
      else {
        // draw it smaller (works in every browser; some older Safari versions ignore createImageBitmap's resize options)
        const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(big, 0, 0, w, h);
        photo = c.transferToImageBitmap(); big.close();
      }
    } catch { res.failed++; continue; }
    const taken = await photoDate(file);
    let m = taken ? taken.m : month;
    let d = taken ? Math.min(taken.d, daysIn(taken.m)) : 15;
    if (m == null) { m = [...Array(12).keys()].find(k => inMonth(k).length < CONFIG.photos.perMonthMax); d = 15; }
    if (m == null || inMonth(m).length >= CONFIG.photos.perMonthMax) {
      res.full.push(m == null ? 'every month' : MONTH_NAMES[m]); photo.close?.(); continue;
    }
    const p = { id: nextId++, file, photo, thumb: await thumbOf(photo), date: { y: 2026, m, d }, note: '', circle: true, crop: { cx: .5, cy: .5, zoom: 1 } };
    state.photos.push(p); await remember(p);
    res.added++;
    sortPhotos(); changed();
  }
  return res;
}

/** Sample photos, to try everything before choosing your own. */
export async function addSamples(list) {
  for (const s of list) {
    const p = { id: nextId++, file: null, photo: s.photo, thumb: await thumbOf(s.photo), date: s.date, note: s.note, circle: true, crop: { cx: .5, cy: .5, zoom: 1 } };
    state.photos.push(p); await remember(p);
  }
  sortPhotos(); changed();
}

export function remove(id) {
  const i = state.photos.findIndex(p => p.id === id); if (i < 0) return;
  const [p] = state.photos.splice(i, 1); URL.revokeObjectURL(p.thumb); p.photo.close?.(); saved.deletePhoto(id).catch(() => { }); changed();
}

/** Move a photo to another day. Refused when that month already has its photos. */
export function setDate(p, m, d) {
  if (m !== p.date.m && inMonth(m).length >= CONFIG.photos.perMonthMax) return false;
  p.date = { y: 2026, m, d: Math.min(d, daysIn(m)) }; sortPhotos(); changed(); return true;
}

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// The photo box on a sheet is 1440 x 1210. crop: centre of the visible part (0..1 of the photo) and zoom (1 = just covers the box).
export const BOX_W = 1440, BOX_H = 1210;
export function cropRect(photo, { cx, cy, zoom }) {
  const iw = photo.width, ih = photo.height, s = Math.max(BOX_W / iw, BOX_H / ih) * zoom;
  const sw = BOX_W / s, sh = BOX_H / s;
  const sx = Math.min(iw - sw, Math.max(0, cx * iw - sw / 2)), sy = Math.min(ih - sh, Math.max(0, cy * ih - sh / 2));
  return { sx, sy, sw, sh };
}
/** Keep the crop inside the photo. */
export function clampCrop(photo, c) {
  const r = cropRect(photo, c);
  return { cx: (r.sx + r.sw / 2) / photo.width, cy: (r.sy + r.sh / 2) / photo.height, zoom: c.zoom };
}

/** What a sheet needs to be drawn (drawSheet), in date order. */
export function sheetsForVideo() {
  sortPhotos();
  return state.photos.map(p => ({ photo: p.photo, date: p.date, note: p.note, circle: p.circle, crop: cropRect(p.photo, p.crop) }));
}
