// Page 3: the whole video in 3D, from the riffle to the last page. Started the first time the page is opened.
import { build, sheetTexture } from './scene.js';
import { drawSheet, drawCoverPage, drawEndPage, drawBacking, loadFonts } from './sheets.js';
import { riffleSound, play } from './audio.js';
import { encodeVideo, canExport } from './export.js';
import { buildTimeline, stateAt as tlState, closeUpAt, shakeAt } from './timeline.js';
import { CONFIG } from './config.js';

const $ = id => document.getElementById(id);
const canvas = $('c'), status = $('status'), stats = $('stats'), slider = $('t'), tv = $('tv');
const RC = CONFIG.riffle, CAM = CONFIG.camera, Q = CONFIG.quality;

function previewSize() {
  const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.min(1080, Math.round(r.width * dpr));
  return [w, Math.round(w * 16 / 9)];
}

let S = null;

// ---- pages: cover, photo sheets (sorted by date), end page ----
// Each page has a small image for the riffle, and a sharper one made only while it is near the front.
let sheets = [], texts = { cover: '', end: '' };
let pages = [];          // [{draw, thumb: Texture, tex: Texture|null}]
let TL = null, sound = null, events = null, END = 1;

const makeTex = (draw, scale) => sheetTexture(draw(document.createElement('canvas'), scale));
let sheetScale = Q.previewSheetScale;   // 1 while saving the video
function tex(k) {
  const p = pages[k];
  if (!p.tex) { p.tex = makeTex(p.draw, sheetScale); if (k === 0) S.setPage(0, p.tex); }
  return p.tex;
}
/** Keep sharp images only from two pages behind the front (still falling) to two ahead; free the rest. */
function prune(front) {
  pages.forEach((p, k) => { if (p.tex && k !== 0 && (k < front - 2 || k > front + Q.fullSizeAhead)) { p.tex.dispose(); p.tex = null; } });
}

function buildPages() {
  for (const p of pages) { p.thumb.dispose(); p.tex?.dispose(); }
  // every photo gets the same time now; the first of each month still counts as "main" for the sway
  sheets.forEach((s, i) => s.main = i === 0 || sheets[i - 1].date.m !== s.date.m);
  const n = sheets.length;
  const draws = [
    (c, k) => drawCoverPage(c, { year: 2026, text: texts.cover }, k),
    ...sheets.map(sh => (c, k) => drawSheet(c, sh, k)),
    (c, k) => drawEndPage(c, { year: 2026, text: texts.end }, k),
  ];
  pages = draws.map(draw => ({ draw, thumb: makeTex(draw, RC.thumbScale), tex: null }));
  S.setPages(pages.map(p => p.thumb));
  tex(0);
  events = S.riffleEvents();
  sound = riffleSound(events);
  TL = buildTimeline(sheets);
  END = TL.end; slider.max = String(END);
  status.textContent = `${n} photo${n === 1 ? '' : 's'} · video ${END.toFixed(1)} s`;
}

// ---- camera ----
const easeIO = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
function cameraAt(g) {
  const k = easeIO(Math.min(1, Math.max(0, g / CAM.settle)));
  let pos = mix(CAM.start.pos, CAM.rest.pos, k), look = mix(CAM.start.look, CAM.rest.look, k);
  const cu = easeIO(closeUpAt(TL, g)), CU = CAM.closeUps;      // move in on a main photo (off when count is 0)
  if (cu > 0) { pos = mix(pos, CU.look, CU.push * cu); look = mix(look, CU.look, cu); }
  // handheld: slow wander + small hand wobble (smooth sums of sines, the same on every play and in the export)
  const HH = CAM.handheld, D = HH.drift, Wb = HH.wobble, on = easeIO(Math.min(1, Math.max(0, (g - HH.fadeIn[0]) / (HH.fadeIn[1] - HH.fadeIn[0]))));
  if (on > 0) {
    const dr = 1;
    const wave = (p, ph) => .65 * Math.sin(2 * Math.PI * g / p + ph) + .35 * Math.sin(2 * Math.PI * g / (p * .47) + ph * 2.3);
    const dx = D.x * wave(D.periods[0], .4), dy = D.y * wave(D.periods[1], 1.9), dz = -D.z * (.5 + .5 * wave(D.periods[2], 3.1));   // dz <= 0: only moves closer, never further than rest
    const f = 2 * Math.PI * Wb.hz, n = (a, b, c) => Math.sin(g * f * a + b) * .6 + Math.sin(g * f * c * 1.7 + b * 3) * .4;
    pos = [pos[0] + on * (dr * dx + Wb.pos * n(1, .3, 1.3)), pos[1] + on * (dr * dy + Wb.pos * n(.83, 2.1, 1.1)), pos[2] + on * (dr * dz + Wb.pos * n(.7, 4.2, .9))];
    look = [look[0] + on * (dr * dx * HH.lead + Wb.look * n(1.21, 5.3, .8)), look[1] + on * (dr * dy * HH.lead + Wb.look * n(.97, 1.4, 1.4)), look[2]];
  }
  return { pos, look, shake: shakeAt(TL, g) };
}

// ---- the calendar swings on its nail: sum of damped kicks ----
function swayAt(g) {
  const W = CONFIG.sway, w = 2 * Math.PI * W.freq, z = W.damping, wd = w * Math.sqrt(1 - z * z);
  const kicks = [[events.lift, W.lift], ...events.lands.slice(1).map((t, i) => [t, W.drop * (i % 2 ? 1 : -.6)]), [events.coverLand, W.land]];
  for (const tr of TL.tears) { const a = tr.main ? 1 : .7; kicks.push([tr.start + .05 / tr.speed, W.tearPull * a], [tr.start + CONFIG.tear.ripDone / tr.speed, -W.tearRelease * a]); }
  let rz = 0, rx = 0;
  for (const [t, a] of kicks) { const e = g - t; if (e > 0 && e < 8) { const d = Math.exp(-z * w * e); rz += a * d * Math.sin(wd * e); rx += Math.abs(a) * d * Math.sin(wd * e * 1.3 + .4); } }
  const q = v => Math.round(v * 2e4) / 2e4;   // so a settled calendar counts as still
  return [q(rz), q(-Math.abs(rx) * W.tilt)];
}

const APPROVED_LIGHT = { sunPos: [-9.5, 8.2, 15.5], sunColor: 0xffe3bd, sunI: 1080, skyColor: 0xf0f0fa, skyI: 400, env: 1, lampI: 0 };

let curMode = null;
function apply(g) {
  const st = tlState(TL, g), c = cameraAt(g);
  if (st.mode !== curMode) { S.setMode(st.mode); curMode = st.mode; }
  S.view.pos = c.pos; S.view.look = c.look; [S.view.shakeX, S.view.shakeY] = c.shake;
  S.setSway(...swayAt(g));
  S.setLight(APPROVED_LIGHT);
  if (st.mode === 'tear') {
    prune(st.front);
    S.setTear({ sheets: st.sheets.map(e => ({ ...e, map: e.rest ? pages[e.k].thumb : tex(e.k) })), under: tex(st.under), stub: st.stub });
  }
  return st;
}

// ---- sound: riffle track + per tear a rip and its slow fade as the page falls ----
// (small pitch changes, the same on every play; faster tears play a little faster)
let ripBuf = null, fadeBuf = null, actx = null;
const loadSound = url => fetch(url).then(r => r.arrayBuffer()).then(b => new OfflineAudioContext(1, 1, 48000).decodeAudioData(b));
loadSound(new URL('../sounds/rip.wav', import.meta.url)).then(b => ripBuf = b).catch(() => { });
loadSound(new URL('../sounds/rip-fade.wav', import.meta.url)).then(b => fadeBuf = b).catch(() => { });
/** Put every tear's sounds into an audio context: video time fromG plays at context time at0. */
function scheduleTears(ctx, at0, fromG, out = []) {
  const R = CONFIG.sound.rip;
  TL.tears.forEach((tr, i) => {
    const rate = (1 + (tr.speed - 1) * R.speedFollow) * (1 + Math.sin(i * 12.9898) * R.pitchJitter);
    for (const [buf, t, off] of [[ripBuf, tr.start, CONFIG.tear.ripSoundAt], [fadeBuf, tr.start + CONFIG.sound.fade.at / tr.speed, 0]]) {
      if (!buf) continue;
      const at = t - fromG; if (at < -.05) continue;
      const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
      src.connect(ctx.destination); src.start(at0 + Math.max(0, at), off + Math.max(0, -at) * rate); out.push(src);
    }
  });
  return out;
}
function playRips(fromG) {
  if (!ripBuf) return () => { };
  actx ??= new AudioContext(); if (actx.state === 'suspended') actx.resume();
  const srcs = scheduleTears(actx, actx.currentTime, fromG);
  return () => srcs.forEach(s => { try { s.stop(); } catch { } });
}

/** The whole soundtrack (riffle + every rip), as in the preview, for the saved video. */
async function soundtrack() {
  const sr = 48000, oc = new OfflineAudioContext(1, Math.ceil(END * sr), sr);
  const rb = oc.createBuffer(1, sound.data.length, sound.sampleRate); rb.copyToChannel(sound.data, 0);
  const s0 = oc.createBufferSource(); s0.buffer = rb; s0.connect(oc.destination); s0.start(0);
  scheduleTears(oc, 0, 0);
  const out = await oc.startRendering(), d = out.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * 1.1) / Math.tanh(1.1);   // same soft limit as the review videos
  return out;
}

let exporting = false;
/** Make the MP4. Sheets are drawn at full size; the canvas is set to 1080 x 1920 while it runs (the page shows it working). */
export async function saveVideo({ onProgress, signal } = {}) {
  if (!canExport()) throw new Error('This browser cannot make videos. Try the latest Chrome or Safari.');
  stop(0); exporting = true;
  const E = CONFIG.export, phone = matchMedia('(pointer: coarse)').matches, n = phone ? E.samples.phone : E.samples.desktop;
  const t0 = performance.now();
  sheetScale = 1; pages.forEach(p => { if (p.tex) { p.tex.dispose(); p.tex = null; } }); tex(0);
  S.resize(E.width, E.height);
  try {
    const sound = await soundtrack();
    const r = await encodeVideo({
      canvas, duration: END, sound, onProgress, signal,
      drawFrame: (f, g) => { const st = apply(g); S.render(st.t ?? 0, n); },
    });
    return { ...r, seconds: (performance.now() - t0) / 1000, length: END, samples: n };
  } finally {
    exporting = false; sheetScale = Q.previewSheetScale;
    pages.forEach(p => { if (p.tex) { p.tex.dispose(); p.tex = null; } }); tex(0);
    const [w, h] = previewSize(); S.resize(w, h); stop(0);
  }
}
export const isExporting = () => exporting;

// ---- playback ----
let g = 0, playing = false, t0 = 0, raf = 0, frames = 0, fpsT = performance.now(), fps = 0, stopSound = null;
function setG(x) { g = x; slider.value = String(x); tv.textContent = x.toFixed(2) + ' s'; }
function stop(at = g) { playing = false; stopSound?.(); stopSound = null; setG(at); $('play').textContent = 'Play'; requestDraw(); }
$('play').addEventListener('click', () => {
  if (playing) return stop();
  const from = g >= END - .05 ? 0 : g;
  playing = true; t0 = performance.now() / 1000 - from; setG(from); $('play').textContent = 'Stop';
  const a = sound && from < RC.duration + .6 ? play(sound, from) : null, b = playRips(from);
  stopSound = () => { a?.(); b(); };
  requestDraw();
});
slider.addEventListener('input', () => { if (playing) stop(); setG(+slider.value); requestDraw(); });

const STILL_MAX = 48;
function frame() {
  raf = 0; if (!S || exporting) return;
  if (playing) {
    const e = performance.now() / 1000 - t0;
    setG(Math.min(END, e));
    if (e > END) { playing = false; stopSound = null; $('play').textContent = 'Play'; }
  }
  const st = apply(g);
  const done = S.render(st.t ?? 0, playing ? Q.stillSamples[0] : Q.stillSamples[1], { keep: !playing });
  frames++;
  const now = performance.now();
  if (now - fpsT > 500) { fps = frames * 1000 / (now - fpsT); frames = 0; fpsT = now; }
  stats.textContent = `Preview ${S.size[0]}×${S.size[1]} · ${playing ? fps.toFixed(0) + ' fps' : done + ' samples'}`;
  if (playing || done < STILL_MAX) requestDraw();
}
function requestDraw() { if (!raf) raf = requestAnimationFrame(frame); }

let rz;
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!S || exporting || !canvas.offsetWidth) return; /* phones resize the window when the address bar hides: never touch the canvas while a video is being made */ const [w, h] = previewSize(); if (w !== S.size[0]) { S.resize(w, h); requestDraw(); } }, 200); });

let starting = null;
/** Show these sheets (date order) with these texts. Builds the 3D scene the first time. */
export async function showPreview(newSheets, newTexts) {
  starting ??= (async () => {
    const [W, H] = previewSize();
    S = await build(canvas, W, H, { shadowSize: matchMedia('(pointer: coarse)').matches ? Q.shadowMap.phone : Q.shadowMap.desktop });
    S.setPile(false);
    await loadFonts();
    S.setBacking(makeTex((c, k) => drawBacking(c, { text: RC.backing }, k), .5));
    $('loading').remove();
  })();
  await starting;
  sheets = newSheets.map(s => ({ ...s })); texts = newTexts;
  stop(0); buildPages(); setG(0); requestDraw();
}
/** Leaving the page: stop the sound and the drawing. */
export function leavePreview() { if (S && playing) stop(); }

// Hooks used to check frames (not part of the UI).
window.__cal = {
  get S() { return S; }, apply, cameraAt, swayAt, CAM, get TL() { return TL; }, get END() { return END; }, get events() { return events; }, get pages() { return pages; },
  stateAt: g => tlState(TL, g), setG: x => stop(x), soundtrack,
};
