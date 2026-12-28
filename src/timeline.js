// The whole video as a schedule, worked out from the list of pages. Used by the preview and (later) the export.
//
// Pages: 0 = cover ("2026"), 1..N = photo sheets sorted by date, N+1 = end page ("What's next for me?").
// Opening riffle -> cover holds -> cover tears -> each sheet holds and tears -> end page holds.
// A sheet's time ("total") runs from when it is uncovered (the rip of the page in front is through)
// until its own rip is through. Main photos: 1.3 s, extra photos: 0.7 s with a faster tear.
import { CONFIG } from './config.js';

/**
 * @param {{main: boolean}[]} sheets  photo sheets in date order
 */
export function buildTimeline(sheets) {
  const C = CONFIG, RIP = C.tear.ripDone, N = sheets.length;
  const tears = [];   // one per torn page: { k, reveal, start, speed }
  let reveal = C.riffle.duration;
  // cover
  tears.push({ k: 0, reveal, start: reveal + C.cover.hold, speed: 1, main: true });
  reveal = tears[0].start + RIP;
  sheets.forEach((sh, i) => {
    const S = sh.main ? C.sheets.main : C.sheets.extra, speed = S.tearSpeed;
    const hold = Math.max(C.sheets.minHold, S.total - RIP / speed);
    const t = { k: i + 1, reveal, start: reveal + hold, speed, main: !!sh.main };
    tears.push(t); reveal = t.start + RIP / speed;
  });
  const endReveal = reveal, end = endReveal + C.end.hold;

  // close-ups: main photos spread evenly across the year
  const mains = tears.filter(t => t.k > 0 && t.main), CU = C.camera.closeUps, closeUps = [];
  const count = Math.min(CU.count, mains.length);
  for (let j = 0; j < count; j++) closeUps.push(mains[Math.round((j + 1) * mains.length / count) - 1]);   // 12 main photos, 3 close-ups: April, August, December
  return { tears, endReveal, end, closeUps, pages: N + 2 };
}

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * What is on screen at global time g.
 * @returns {{mode:'riffle', t:number} | {mode:'tear', front:number, under:number, sheets:{k:number,t:number}[], stub:boolean}}
 */
export function stateAt(TL, g) {
  if (g < CONFIG.riffle.duration) return { mode: 'riffle', t: g };
  const T = CONFIG.tear, sheets = [];
  let front = TL.pages - 1;
  for (const tr of TL.tears) {
    const t = (g - tr.start) * tr.speed;
    if (t < T.ripDone) { front = Math.min(front, tr.k); }
    if (CONFIG.style.pile && t >= CONFIG.pile.rest) sheets.push({ k: tr.k, t: CONFIG.pile.rest, speed: tr.speed, rest: true });   // lies on the shelf
    else if (t < T.gone) sheets.push({ k: tr.k, t, speed: tr.speed });
    if (tr.k > front + 1) break;
  }
  // draw: pages that are tearing or falling, and the front page (it is in `sheets` with t <= 0 while it holds)
  const drawn = sheets.filter(s => s.k <= front && (s.t > T.grip.on[0] || s.k === front));
  if (front === TL.pages - 1) drawn.push({ k: front, t: -1, speed: 1 });   // end page rests
  return { mode: 'tear', front, under: Math.min(TL.pages - 1, front + 1), sheets: drawn, stub: g >= TL.tears[0].start };
}

/** Camera close-up amount (0..1) at time g. */
export function closeUpAt(TL, g) {
  const CU = CONFIG.camera.closeUps; let a = 0;
  for (const t of TL.closeUps) {
    const inA = ss(t.reveal, t.reveal + CU.in, g), out = 1 - ss(t.start + .1, t.start + .1 + CU.out, g);
    a = Math.max(a, Math.min(inA, out));
  }
  return a;
}

/** Tiny camera shake after each rip: [x, y]. */
export function shakeAt(TL, g) {
  const A = CONFIG.camera.ripShake; let x = 0, y = 0;
  for (const t of TL.tears) {
    const e = g - (t.start + .25 / t.speed); if (e < 0 || e > .5) continue;
    const env = A * Math.exp(-e * 9) * Math.min(1, e * 40);
    x += env * Math.sin(e * 71 + t.k * 1.7); y += env * Math.sin(e * 53 + t.k * 2.9 + 1);
  }
  return [x, y];
}
