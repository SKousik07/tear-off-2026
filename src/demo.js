// Placeholder photos for previewing before anyone has added their own (painted in code, no files).
const PALETTES = [
  ['#9cc3e6', '#e9eef2', '#e8e2d0', '#b9a98a'], // Jan: pale winter
  ['#c9d6e8', '#f2e6e9', '#d9c7c8', '#8f7f86'],
  ['#8fc1d9', '#e4f0e4', '#9cc48a', '#5f8f4f'], // spring
  ['#7ab3e0', '#f1ecd2', '#d5e3a1', '#6f9a3c'],
  ['#5fa6dd', '#fde6b8', '#f2c79a', '#c98c5a'],
  ['#3f8fd6', '#cfe9f7', '#5ec2c9', '#1f7a8c'], // summer sea
  ['#2f86d0', '#fff1c4', '#ffd27a', '#e0a13a'],
  ['#4a90c8', '#ffe2b0', '#7cc7b8', '#2b8a8a'],
  ['#8fb0d0', '#f6d9b2', '#d9a066', '#9a5b2e'], // autumn
  ['#a3a9c8', '#f5c9a7', '#d47a4a', '#7c3b22'],
  ['#6aa7cf', '#e1eef4', '#4e9ab3', '#1d5f7a'],
  ['#7b6fae', '#f7b38b', '#f08a5d', '#5b3a5e'], // Dec: sunset
];

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** A simple landscape "photo": sky, sun, hills or sea. */
export function demoPhoto(month, variant, w = 720, h = 605) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), r = rng(month * 13 + variant * 101 + 3), [sky, glow, mid, low] = PALETTES[month];
  const hz = h * (.45 + .2 * r());
  let g = x.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, sky); g.addColorStop(1, glow);
  x.fillStyle = g; x.fillRect(0, 0, w, hz + 2);
  // sun
  const sx = w * (.2 + .6 * r()), sy = hz * (.35 + .5 * r()), sr = h * (.05 + .05 * r());
  g = x.createRadialGradient(sx, sy, 0, sx, sy, sr * 4); g.addColorStop(0, 'rgba(255,250,225,.95)'); g.addColorStop(.25, 'rgba(255,240,200,.6)'); g.addColorStop(1, 'rgba(255,240,200,0)');
  x.fillStyle = g; x.fillRect(0, 0, w, hz);
  // clouds
  x.fillStyle = 'rgba(255,255,255,.35)';
  for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(w * r(), hz * .5 * r(), w * (.1 + .15 * r()), h * (.015 + .02 * r()), 0, 0, 7); x.fill(); }
  // land / sea bands
  const sea = variant % 2 === 1 || month === 5 || month === 10;
  for (let b = 0; b < 3; b++) {
    const y0 = hz + (h - hz) * b / 3;
    x.fillStyle = b === 0 ? mid : low; x.globalAlpha = 1 - b * .15;
    x.beginPath(); x.moveTo(0, h);
    for (let i = 0; i <= 24; i++) { const xx = w * i / 24; x.lineTo(xx, y0 - (sea ? 2 : h * .06) * Math.sin(i * .7 + r() * 2 + b) - (sea ? 0 : h * .05 * r())); }
    x.lineTo(w, h); x.closePath(); x.fill();
  }
  x.globalAlpha = 1;
  if (sea) { x.strokeStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 40; i++) { const yy = hz + (h - hz) * r(); x.lineWidth = 1 + 2 * (yy - hz) / (h - hz); x.beginPath(); x.moveTo(w * r(), yy); x.lineTo(w * r() * .2 + w * .8 * r(), yy); x.stroke(); } }
  return c;
}

const NOTES = ['New year walk', 'Snow day!', 'Spring is here', 'Picnic', 'Best weekend', 'First swim', 'Road trip', 'Ice cream again', 'Back to school', 'Leaf piles', 'First beach day!', 'Best sunset ever'];

/** 24 placeholder photos: two per month, the first is the month's main one. */
export function demoSheets(perMonth = 2) {
  const out = [];
  for (let m = 0; m < 12; m++) for (let v = 0; v < perMonth; v++) {
    out.push({ photo: demoPhoto(m, v), date: { y: 2026, m, d: [7, 18, 26][v] }, note: v === 0 ? NOTES[m] : '', main: v === 0 });
  }
  return out;
}
