// Sounds made in code (no files): a paper flick per riffled page, and a soft slap when the pad lands.
// The same samples are used for the live preview and, later, mixed into the exported MP4.
import { CONFIG } from './config.js';

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// RBJ biquad
function biquad(type, f, q, sr) {
  const w = 2 * Math.PI * f / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q);
  let b0, b1, b2; const a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; } else if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; } else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; }
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return x => { const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}

// add a filtered noise burst with attack/decay into out at time t
function burst(out, sr, t, { gain, attack, decay, filters, rand, len = decay * 6 }) {
  const i0 = Math.round(t * sr), n = Math.round(len * sr), fs = filters.map(f => biquad(f[0], f[1], f[2], sr));
  for (let i = 0; i < n && i0 + i < out.length; i++) {
    if (i0 + i < 0) continue;
    const tt = i / sr, env = Math.min(1, tt / attack) * Math.exp(-Math.max(0, tt - attack) / decay);
    let x = rand() * 2 - 1; for (const f of fs) x = f(x);
    out[i0 + i] += x * env * gain;
  }
}

/**
 * Riffle soundtrack, mono.
 * @param {{lift:number, drops:number[], lands:number[], coverLand:number}} ev  event times from the scene
 */
export function riffleSound(ev, sr = 48000, length = CONFIG.riffle.duration + .6) {
  const out = new Float32Array(Math.ceil(length * sr)), rand = rng(7), S = CONFIG.sound, land = ev.coverLand;
  // the bunch bends up: a soft papery swish
  burst(out, sr, ev.lift, { gain: S.flutter.gain * 1.4, attack: .05, decay: .09, filters: [['bp', 1500, .6], ['hp', 400, .7]], rand });
  burst(out, sr, ev.lift + .01, { gain: S.flutter.gain * 1.0, attack: .03, decay: .06, filters: [['lp', 700, .8]], rand });
  // each page peels off the bunch with a crisp flick and flaps down
  ev.drops.forEach(t => {
    const g = S.flutter.gain * (.65 + .5 * rand());
    burst(out, sr, t + .004 * rand(), { gain: g * 2.2, attack: .0015, decay: S.flutter.tickLength * .35, filters: [['bp', 2400 + 1800 * rand(), 1.1], ['hp', 900, .7]], rand });
    burst(out, sr, t + .02 + .01 * rand(), { gain: g * 1.1, attack: .006, decay: S.flutter.tickLength, filters: [['bp', 700 + 500 * rand(), .9]], rand });
  });
  // pages patter onto the pad (the cover gets the slap below)
  ev.lands.slice(1).forEach(t => burst(out, sr, t, { gain: S.flutter.gain * (.45 + .35 * rand()), attack: .002, decay: .018, filters: [['bp', 1100 + 900 * rand(), .9]], rand }));
  // the pad lands: soft papery slap with a little body, then the small bounce settles
  burst(out, sr, land - .012, { gain: S.slap.gain * 1.3, attack: .002, decay: .035, filters: [['lp', 1900, .8], ['hp', 120, .7]], rand });
  burst(out, sr, land, { gain: S.slap.gain * 2.4, attack: .003, decay: .05, filters: [['lp', 420, 1.2]], rand });
  burst(out, sr, land + CONFIG.riffle.bounce.duration * .9, { gain: S.slap.gain * .35, attack: .002, decay: .025, filters: [['lp', 1500, .8]], rand });
  // soft limiter
  let peak = 0; for (const v of out) peak = Math.max(peak, Math.abs(v));
  const k = peak > .9 ? .9 / peak : 1, lv = 10 ** (S.riffleLevel / 20);
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * k * 1.2) / Math.tanh(1.2) * lv;
  return { data: out, sampleRate: sr };
}

let actx;
/** Play a mono buffer now (needs a user gesture first). Returns a stop function. */
export function play({ data, sampleRate }, offset = 0) {
  actx ??= new AudioContext();
  if (actx.state === 'suspended') actx.resume();
  const b = actx.createBuffer(1, data.length, sampleRate); b.copyToChannel(data, 0);
  const src = actx.createBufferSource(); src.buffer = b; src.connect(actx.destination); src.start(0, Math.max(0, offset));
  return () => { try { src.stop(); } catch { } };
}
