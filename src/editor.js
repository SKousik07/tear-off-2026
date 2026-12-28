// Page 1 (your year: months, texts, length) and page 2 (one photo: crop, date, note, circle).
import { CONFIG } from './config.js';
import { drawSheet, loadFonts, SW, SH } from './sheets.js';
import { buildTimeline } from './timeline.js';
import { state, onChange, changed, saveSoon, restore, startOver, addFiles, addSamples, remove, setDate, inMonth, byId, coverText, cropRect, clampCrop, sheetsForVideo, END_TEXTS, MONTH_NAMES, BOX_W, BOX_H } from './store.js';
import { demoSheets } from './demo.js';

const $ = id => document.getElementById(id);
const SHORT = MONTH_NAMES.map(m => m.slice(0, 3));
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const videoLength = () => buildTimeline(sheetsForVideo().map((s, i, a) => ({ main: i === 0 || a[i - 1].date.m !== s.date.m }))).end;

// ---------------- page 1: your year ----------------
let pickMonth = null;
const file = $('files');

function renderYear() {
  const n = state.photos.length, max = CONFIG.photos.perMonthMax;
  $('months').innerHTML = MONTH_NAMES.map((name, m) => {
    const ps = inMonth(m);
    const thumbs = ps.map(p => `<button type="button" class="thumb" data-id="${p.id}" aria-label="Edit ${name} ${p.date.d} photo"><img src="${p.thumb}" alt=""><span>${p.date.d}</span></button>`).join('');
    const add = ps.length < max ? `<button type="button" class="add" data-month="${m}" aria-label="Add a photo for ${name}"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"><path d="M12 3 V21 M3 12 H21" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/></svg></button>` : '';
    return `<div class="month${ps.length ? ' has' : ''}"><div class="mname">${SHORT[m]}<small>${ps.length}/${max}</small></div><div class="slots">${thumbs}${add}</div></div>`;
  }).join('');
  $('count').textContent = n ? `${n} photo${n === 1 ? '' : 's'} · video ${videoLength().toFixed(1)} s` : 'No photos yet';
  $('toPreview').disabled = n === 0;
  $('samples').hidden = n > 0; $('startOver').hidden = n === 0;
  const ct = $('coverText'); if (document.activeElement !== ct) ct.value = coverText();
}

$('months').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.id) location.hash = '#photo/' + t.dataset.id;
  else { pickMonth = +t.dataset.month; file.click(); }
});
$('addAll').addEventListener('click', () => { pickMonth = null; file.click(); });
file.addEventListener('change', async () => {
  const files = [...file.files]; file.value = ''; if (!files.length) return;
  const msg = $('note1'); msg.textContent = `Reading ${files.length} photo${files.length === 1 ? '' : 's'}…`;
  const r = await addFiles(files, pickMonth);
  const parts = [];
  if (r.full.length) parts.push(`${files.length - r.added - r.failed} not added: ${[...new Set(r.full)].join(', ')} ${r.full.length === 1 && r.full[0] !== 'every month' && r.full[0] !== 'all 36 places' ? 'already has 3' : 'full'}.`);
  if (r.failed) parts.push(`${r.failed} could not be opened here. Try JPG or PNG.`);
  msg.textContent = parts.join(' ');
});
$('samples').addEventListener('click', () => addSamples(demoSheets(2)));
$('startOver').addEventListener('click', async () => {
  if (!confirm('Remove all photos and notes from this phone and start again?')) return;
  await startOver(); tp.value = String(CONFIG.sheets.main.total); showTp(); renderEnd(); $('note1').textContent = '';
});

$('coverText').addEventListener('input', e => { const v = e.target.value; state.coverText = v === CONFIG.photos.coverText(state.photos.length) ? null : v; saveSoon(); });
$('coverText').addEventListener('blur', e => { if (!e.target.value.trim()) { state.coverText = null; renderYear(); } });

// last page: pick one of the texts or write your own
const endIn = $('endText');
function renderEnd() {
  $('endChips').innerHTML = END_TEXTS.map(t => `<button type="button" class="chip" aria-pressed="${t === state.endText}">${esc(t)}</button>`).join('');
  if (document.activeElement !== endIn) endIn.value = state.endText;
}
$('endChips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) { state.endText = b.textContent; renderEnd(); saveSoon(); } });
endIn.addEventListener('input', () => { state.endText = endIn.value; renderEnd(); saveSoon(); });

// time per photo (every photo the same)
const tp = $('perPhoto'), tpv = $('perPhotoV');
const showTp = () => tpv.textContent = CONFIG.sheets.main.total.toFixed(1) + ' s';
tp.value = String(CONFIG.sheets.main.total); showTp();
tp.addEventListener('input', () => { CONFIG.sheets.main.total = CONFIG.sheets.extra.total = +tp.value; showTp(); renderYear(); saveSoon(); });

onChange(renderYear);
renderYear(); renderEnd();
/** Put back last visit's photos; resolves when done, so a link to one photo still works after a reload. */
export const restored = restore().then(n => { tp.value = String(CONFIG.sheets.main.total); showTp(); renderEnd(); renderYear(); return n; });

// ---------------- page 2: one photo ----------------
const live = $('live'), lctx = live.getContext('2d');
const LIVE_SCALE = .34;
let cur = null, drawQueued = false;
// the photo box on the live sheet, in CSS pixels of the canvas element
const box = () => { const r = live.getBoundingClientRect(), k = r.width / SW; return { x: r.left + 60 * k, y: r.top + 150 * k, w: BOX_W * k, h: BOX_H * k }; };

function drawLive() {
  drawQueued = false; if (!cur) return;
  drawSheet(live, { photo: cur.photo, date: cur.date, note: cur.note, circle: cur.circle, crop: cropRect(cur.photo, cur.crop) }, LIVE_SCALE);
}
const queueDraw = () => { if (!drawQueued) { drawQueued = true; requestAnimationFrame(drawLive); } };

const pad = n => String(n).padStart(2, '0');
export function openPhoto(id) {
  cur = byId(id);
  if (!cur) return false;
  const i = state.photos.indexOf(cur), n = state.photos.length;
  $('photoTitle').textContent = `Photo ${i + 1} of ${n}`;
  $('prev').disabled = i === 0; $('next').disabled = i === n - 1;
  $('date').value = `2026-${pad(cur.date.m + 1)}-${pad(cur.date.d)}`;
  $('note').value = cur.note; $('circle').checked = cur.circle; $('note2').textContent = '';
  loadFonts().then(drawLive);
  return true;
}

$('date').addEventListener('change', e => {
  const [, m, d] = e.target.value.split('-').map(Number);
  if (!m) return;
  if (!setDate(cur, m - 1, d)) {
    $('note2').textContent = `${MONTH_NAMES[m - 1]} already has 3 photos. Remove one there first.`;
    e.target.value = `2026-${pad(cur.date.m + 1)}-${pad(cur.date.d)}`; return;
  }
  $('note2').textContent = ''; openPhoto(cur.id);
});
$('note').addEventListener('input', e => { cur.note = e.target.value; queueDraw(); saveSoon(); });
$('note').addEventListener('change', changed);
$('circle').addEventListener('change', e => { cur.circle = e.target.checked; queueDraw(); saveSoon(); });
const step = d => { const i = state.photos.indexOf(cur) + d, p = state.photos[i]; if (p) location.replace('#photo/' + p.id); };
$('prev').addEventListener('click', () => step(-1));
$('next').addEventListener('click', () => step(1));
$('remove').addEventListener('click', () => {
  if (!confirm('Remove this photo from the calendar?')) return;
  const i = state.photos.indexOf(cur); remove(cur.id); cur = null;
  const p = state.photos[Math.min(i, state.photos.length - 1)];
  location.replace(p ? '#photo/' + p.id : '#');
});
$('done').addEventListener('click', () => { changed(); location.hash = '#'; });
$('reset').addEventListener('click', () => { cur.crop = { cx: .5, cy: .5, zoom: 1 }; queueDraw(); saveSoon(); });

// crop: drag to move, pinch (or wheel) to zoom
const pts = new Map(); let start = null;
const ZMAX = 4;
function begin() {
  const b = box(), [a, c] = [...pts.values()];
  start = { crop: { ...cur.crop }, b, a: { ...a }, dist: c ? Math.hypot(c.x - a.x, c.y - a.y) : 0, mid: c ? { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 } : { ...a } };
}
live.addEventListener('pointerdown', e => {
  if (!cur) return;
  const b = box(); if (e.clientY > b.y + b.h || e.clientY < b.y) return;     // only the photo part
  live.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); begin();
});
live.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId) || !start) return;
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const [a, c] = [...pts.values()], P = cur.photo;
  let zoom = start.crop.zoom, mid = a;
  if (c && start.dist) { zoom = Math.min(ZMAX, Math.max(1, start.crop.zoom * Math.hypot(c.x - a.x, c.y - a.y) / start.dist)); mid = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 }; }
  // photo pixels per screen pixel at the starting zoom
  const r0 = cropRect(P, start.crop), k = r0.sw / start.b.w;
  const cx = start.crop.cx - (mid.x - start.mid.x) * k / P.width, cy = start.crop.cy - (mid.y - start.mid.y) * k / P.height;
  cur.crop = clampCrop(P, { cx, cy, zoom });
  queueDraw();
});
const end = e => { pts.delete(e.pointerId); if (pts.size) begin(); else { start = null; saveSoon(); } };
live.addEventListener('pointerup', end); live.addEventListener('pointercancel', end);
live.addEventListener('wheel', e => {
  if (!cur) return; e.preventDefault();
  cur.crop = clampCrop(cur.photo, { ...cur.crop, zoom: Math.min(ZMAX, Math.max(1, cur.crop.zoom * Math.exp(-e.deltaY * .002))) }); queueDraw(); saveSoon();
}, { passive: false });

// keep the canvas element's size for layout before the first draw
live.width = Math.round(SW * LIVE_SCALE); live.height = Math.round(SH * LIVE_SCALE);
