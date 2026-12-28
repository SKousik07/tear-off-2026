// Tear-off calendar: real 3D scene. render(t) draws the tear at time t (seconds, 0 = still, ~1.5 = sheet gone).
// Geometry, materials, lights, camera and tear motion are the approved ones from ../scene.js, unchanged.
// What changed: textures are bundled by Vite, sheets can be any texture (canvas), and the soft film look
// (many jittered renders averaged, then vignette + grain) is done on the GPU in a float render target.
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { OutputShader } from 'three/addons/shaders/OutputShader.js';
import { CONFIG } from './config.js';

const URLS = {
  wall: new URL('../textures/wall.jpg', import.meta.url).href,
  wall_n: new URL('../textures/wall_n.jpg', import.meta.url).href,
  paper_n: new URL('../textures/paper_n.jpg', import.meta.url).href,
  card: new URL('../textures/card.jpg', import.meta.url).href,
  metal: new URL('../textures/metal.jpg', import.meta.url).href,
  gobo: new URL('../textures/gobo.jpg', import.meta.url).href,
  dec: new URL('../textures/dec.jpg', import.meta.url).href,
  nov: new URL('../textures/nov.jpg', import.meta.url).href,
  cover: new URL('../textures/cover.jpg', import.meta.url).href,
  end: new URL('../textures/end.jpg', import.meta.url).href,
};

const L = new T.TextureLoader(), tex = async (f, srgb = true) => { const t = await L.loadAsync(f); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const PW = 3.9, PH = 5.4, TOP = 2.72, CUT = .13, Z = .235;                // pad size, pad top, tear line below the strip, front sheet depth
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }, vn = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; };
const jag = (u, s = 0) => (vn(u * 7 + s) - .5) * .10 + (vn(u * 31 + s * 3) - .5) * .045 + (vn(u * 97 + s) - .5) * .02;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const hal = (i, b) => { let f = 1, o = 0; while (i > 0) { f /= b; o += f * (i % b); i = Math.floor(i / b); } return o; };

/** Texture from a canvas sheet (see sheets.js). */
export function sheetTexture(canvas) {
  const t = new T.CanvasTexture(canvas); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

export async function build(canvas, W, H, { shadowSize = 4096, msaa = 4 } = {}) {
  const r = new T.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, alpha: false });
  r.setPixelRatio(1); r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = .56;
  const s = new T.Scene(); s.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), .05).texture; s.environmentIntensity = .34;
  const cam = new T.PerspectiveCamera(25, W / H, .1, 100);
  const [wall, wn, pn, card, metal, gobo, dec, nov, cover, end] = await Promise.all([tex(URLS.wall), tex(URLS.wall_n, false), tex(URLS.paper_n, false), tex(URLS.card), tex(URLS.metal, false), tex(URLS.gobo), tex(URLS.dec), tex(URLS.nov), tex(URLS.cover), tex(URLS.end)]);
  const samples = { dec, nov, cover, end };
  const sun = new T.SpotLight(0xffe3bd, 1080, 60, .30, .25, 1.6); sun.position.set(-9.5, 8.2, 15.5); sun.target.position.set(-.1, .1, 0); sun.map = gobo; sun.castShadow = true; sun.shadow.mapSize.set(shadowSize, shadowSize); sun.shadow.camera.near = 8; sun.shadow.camera.far = 32; sun.shadow.bias = -.00012; sun.shadow.normalBias = .008; s.add(sun, sun.target);
  const sky = new T.SpotLight(0xf0f0fa, 400, 60, .5, 1, 1.5); sky.position.set(-5, 9, 11); sky.castShadow = true; sky.shadow.mapSize.set(2048, 2048); sky.shadow.radius = 9; sky.shadow.bias = -.0003; sky.shadow.normalBias = .01; s.add(sky, sky.target);
  // warm lamp off to the right: off by day, it lights the calendar at night (morning-to-night light)
  const lamp = new T.SpotLight(0xffb36b, 0, 40, .42, .75, 1.6); lamp.position.set(4.2, 3.4, 7.8); lamp.target.position.set(-.2, .3, 0);
  lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.radius = 4; lamp.shadow.bias = -.0003; lamp.shadow.normalBias = .01; s.add(lamp, lamp.target);
  const add = (g, m, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; s.add(o); return o; };
  const wallM = add(new T.PlaneGeometry(13, 13), new T.MeshStandardMaterial({ map: wall, normalMap: wn, normalScale: new T.Vector2(.36, .36), roughness: .9 }), 0, .2, 0);
  // printed board: slight gloss
  const side = new T.MeshStandardMaterial({ color: 0x9c7a45, roughness: .9 }), face = new T.MeshPhysicalMaterial({ map: card, roughness: .42, clearcoat: .35, clearcoatRoughness: .3, normalMap: pn, normalScale: new T.Vector2(.12, .12) });
  add(new T.BoxGeometry(4.4, 6.6, .06), [side, side, side, side, face, side], 0, .12, .07);
  // pad: many slightly shifted sheets
  const pm = new T.MeshStandardMaterial({ color: 0xe9e5d8, roughness: .95 });
  for (let i = 0; i < 16; i++) { const w = PW + (hash(i) - .5) * .022, h = PH + (hash(i + 40) - .5) * .03; const o = add(new T.BoxGeometry(w, h, .0062), pm, (hash(i + 9) - .5) * .018, TOP - PH / 2 + (hash(i + 70) - .5) * .012, .105 + i * .0076); o.rotation.z = (hash(i + 5) - .5) * .0028; }
  const NX = 170, NY = 150;
  const paper = m => new T.MeshPhysicalMaterial({ map: m, normalMap: pn, normalScale: new T.Vector2(.32, .32), roughness: .86, sheen: .15, side: T.FrontSide });
  const back = new T.MeshStandardMaterial({ color: 0xc9c5b8, normalMap: pn, normalScale: new T.Vector2(.3, .3), roughness: .92, side: T.BackSide });
  const sheetGeo = () => { const g = new T.PlaneGeometry(1, 1, NX, NY); const u = g.attributes.uv; for (let j = 0; j <= NY; j++)for (let i = 0; i <= NX; i++) { const k = j * (NX + 1) + i, a = i / NX, y0 = CUT + jag(a), y = y0 + (PH - y0) * j / NY; u.setXY(k, a, 1 - y / PH); } g.userData.uv0 = u; return g; };
  const under = new T.PlaneGeometry(PW, PH, 60, 80); { const p = under.attributes.position; for (let i = 0; i < p.count; i++) { const v = .5 - p.getY(i) / PH, u = p.getX(i) / PW + .5; p.setZ(i, .028 * Math.pow(v, 5) * (0.6 + u) + .004 * Math.sin(u * 5 + v * 4) * v); } under.computeVertexNormals(); }
  const U = add(under, paper(dec), 0, TOP - PH / 2, Z - .006);
  // remains left under the strip (also from earlier months)
  for (let q = 0; q < 5; q++) { const g = new T.PlaneGeometry(PW, .3, NX, 1), p = g.attributes.position; for (let i = 0; i <= NX; i++) { const a = i / NX, d = CUT + (q ? -.012 * q : 0) + jag(a, q * 13.7); p.setXYZ(i, (a - .5) * PW, 0, 0); p.setXYZ(NX + 1 + i, (a - .5) * PW, -d, .004 + .012 * hash(i * .13 + q) + .003 * q); } g.computeVertexNormals(); const o = add(g, new T.MeshStandardMaterial({ color: q ? 0xeeeadf : 0xf4f1e6, roughness: .95, side: T.DoubleSide }), 0, TOP, Z - .002 + q * .0016); o.userData.stub = q; if (!q) s.userData.stub0 = o; }
  // a few tearing sheets: the front page plus pages still falling from earlier tears
  const mkSheet = () => {
    const g = sheetGeo(), F = add(g, paper(nov), 0, 0, 0), B = new T.Mesh(g, back); B.castShadow = true; B.receiveShadow = false; s.add(B); F.frustumCulled = B.frustumCulled = false;
    return { g, F, B, pos: g.attributes.position, posedAt: null };
  };
  const tearPool = Array.from({ length: 4 }, mkSheet);
  // with the pile on, every torn page keeps its own sheet (it stays on the shelf)
  const pileSheets = [], allSheets = new Set(tearPool);
  const sheetFor = k => { if (!pileOn) return tearPool[k % tearPool.length]; if (!pileSheets[k]) { pileSheets[k] = mkSheet(); allSheets.add(pileSheets[k]); } return pileSheets[k]; };
  let pileOn = false;
  // shelf under the calendar that catches the torn pages
  const PL = CONFIG.pile;
  const shelf = new T.Mesh(new T.BoxGeometry(14, .3, PL.shelf.depth), new T.MeshStandardMaterial({ color: PL.shelf.color, roughness: .55, normalMap: pn, normalScale: new T.Vector2(.15, .15) }));
  shelf.position.set(0, PL.shelf.y - .15, PL.shelf.depth / 2); shelf.castShadow = shelf.receiveShadow = true; shelf.visible = false; s.add(shelf);
  const { F, B } = tearPool[0]; for (const p of tearPool.slice(1)) p.F.visible = p.B.visible = false;
  // metal strip with rolled edges, two rivets
  const mt = new T.MeshStandardMaterial({ color: 0xc9cccb, metalness: 1, roughness: .42, roughnessMap: metal, envMapIntensity: 2.6 });
  add(new RoundedBoxGeometry(4.02, .24, .085, 5, .035), mt, 0, TOP + .03, Z + .022);
  for (const x of [-1.35, 1.35]) { const v = add(new T.SphereGeometry(.062, 32, 20, 0, 6.3, 0, 1.57), mt, x, TOP + .03, Z + .058); v.rotation.x = 1.57; v.scale.y = .55; }
  // nail and thread
  const n1 = add(new T.CylinderGeometry(.03, .03, .3, 20), mt, 0, 4.18, .15); n1.rotation.x = 1.45; const n2 = add(new T.CylinderGeometry(.085, .075, .035, 28), new T.MeshStandardMaterial({ color: 0x6d706f, metalness: .85, roughness: .5 }), 0, 4.198, .30); n2.rotation.x = 1.45;
  const th = new T.MeshStandardMaterial({ color: 0xd9cfb4, roughness: 1 }); for (const q of [-1, 1]) { const c = new T.CatmullRomCurve3([new T.Vector3(q * 1.35, 3.36, .10), new T.Vector3(q * .7, 3.77, .14), new T.Vector3(0, 4.215, .2)]); add(new T.TubeGeometry(c, 40, .016, 8), th, 0, 0, 0); add(new T.TorusGeometry(.055, .02, 12, 30), mt, q * 1.35, 3.33, .105); }
  // everything that hangs from the nail sits in `cal`, which can swing round the nail point
  const swing = new T.Group(), cal = new T.Group(); swing.position.set(0, 4.215, .2); cal.position.set(0, -4.215, -.2); swing.add(cal);
  for (const o of [...s.children]) if (o.isMesh && o !== wallM && o !== n1 && o !== n2) cal.add(o);
  s.add(swing);
  const v = new T.Vector3();
  const GRIP = CONFIG.tear.grip;
  function pose(sh, t, seed = -1, floor = null) { // t<0.12 rest, 0.12-0.62 pull & rip from right to left, then it flutters down
    const lift = ss(.05, .62, t), rip = ss(.22, .64, t) * 1.12, f = Math.max(0, t - .60);
    const { pos, g, F, B } = sh;
    // each page falls a little differently (seed -1: the original fall)
    const h1 = seed < 0 ? .5 : hash(seed * 3.7 + 1), h2 = seed < 0 ? .5 : hash(seed * 5.1 + 2), h3 = seed < 0 ? 0 : hash(seed * 7.3 + 3) * 6;
    const pg = t > GRIP.on[0] ? ss(GRIP.on[0], GRIP.on[1], t) * (1 - ss(GRIP.off[0], GRIP.off[1], t)) : 0;   // how hard the corner is pinched
    for (let j = 0; j <= NY; j++)for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i, u = i / NX, d0 = CUT + jag(u), V = j / NY, d = d0 + (PH - d0) * V;
      let x = (u - .5) * PW, y = TOP - d, z = Z + .004 + .03 * Math.pow(V, 5) * (.4 + u), dzP = 0;
      if (pg > 0) {
        // fingers pinch the corner: paper gathers toward the grip and creases into small radial folds
        const gx = (GRIP.u - .5) * PW, gy = TOP - PH * GRIP.v, dx = x - gx, dy = y - gy, dd = Math.hypot(dx, dy), e = Math.exp(-((dd / GRIP.reach) ** 2));
        const pull = pg * GRIP.gather * e / (dd + .06); x -= dx * pull; y -= dy * pull;
        dzP = pg * (GRIP.cup * Math.exp(-((dd / (GRIP.reach * .45)) ** 2)) + GRIP.wrinkle * ss(.02, .14, dd) * Math.exp(-dd / GRIP.reach) * (.5 + .5 * Math.sin(Math.atan2(dy, dx) * GRIP.folds + 1.3 + 9 * dd)));  // ridges only rise (never dip into the page below)
      }
      if (t > 0) {
        // attached part: curls away from the pad, more on the pulled (right) side
        const pull = lift * (.18 + .95 * u) * V, ang = pull * 1.35; const R = d; const a = ang * .5; const bx = x - lift * .30 * V * V * u, by = TOP - (ang > 1e-4 ? R * Math.sin(ang) / ang : R) * Math.cos(a * .15), bz = z + (ang > 1e-4 ? R * (1 - Math.cos(ang)) / ang : 0);
        // freed part swings round the tip of the rip
        const tip = 1 - rip, w = ss(-.03, .72, (u - tip)) * (1 - .0 * V);
        const piv = v.set((tip - .5) * PW, TOP - CUT, Z); const an = -.62 * rip - (.9 * f + .5 * f * f) * (.75 + .5 * h2);
        const lx = x - piv.x, ly = y - piv.y, cz = .55 * Math.sin((u * .9 + V * .8) * 2.2 + f * 5 + h3) * (.35 + f);
        const ca = Math.cos(an), sa = Math.sin(an);
        const fx = piv.x + lx * ca - ly * sa + .35 * rip + f * 1.1 * (.5 + h1) * (seed < 0 ? 1 : 1.4) - (seed < 0 ? 0 : f * .9), fy = piv.y + lx * sa + ly * ca - .12 * rip - 9.5 * f * f * .62, fz = Z + .32 * rip + cz * rip + .75 * V * V * u * rip + f * 1.3 * (1 - V) + .25 * rip * u;
        const W = t > .60 ? Math.max(w, ss(0, .10, f)) : w; x = bx + (fx - bx) * W; y = by + (fy - by) * W; z = Math.max(bz + (fz - bz) * W, Z + .004) + dzP;
      } else z += dzP;
      // landing on the shelf: below it the paper folds forward; then the page flops down and lies (face up) on the pile
      if (floor !== null) {
        if (y < floor) { const ex = floor - y; y = floor + .003; z += ex * .92; }
        const lb = ss(PL.land, PL.rest, t);
        if (lb > 0) {
          const yaw = (h3 / 6 - .5) * 1.3, cy = Math.cos(yaw), sy = Math.sin(yaw), px = (h1 - .5) * 2.6, pz = PL.pz[0] + h2 * (PL.pz[1] - PL.pz[0]);
          const ux = (u - .5) * PW, vz = (V - .5) * PH, edge = Math.max(Math.abs(u - .5) * 2, Math.abs(V - .5) * 2);
          const lx = px + ux * cy - vz * sy, lz = pz + ux * sy + vz * cy, ly = floor + .05 * edge ** 3 + .02 * Math.sin(u * 4 + h3) * Math.sin(V * 3);
          x += (lx - x) * lb; y += (ly - y) * lb; z += (lz - z) * lb;
        }
      }
      pos.setXYZ(k, x, y, z);
    }
    pos.needsUpdate = true; g.computeVertexNormals(); F.visible = B.visible = t < CONFIG.tear.gone;
  }

  // ---- riffle: every page of the pad as its own bendable sheet, hinged just under the strip ----
  // A page bends up from its bottom edge. Its shape: tangent angle phi(s) along the page from the hinge,
  // phi = theta * g(x), g blends a clamped-cantilever bend (near the hinge) and a tip curl (near the bottom edge).
  const RC = CONFIG.riffle, RX = 26, RY = 54, SH0 = CUT;       // hinge sits on the tear line under the strip
  const rPages = [];                                           // {F, B, g, k}
  // underside of a lifted page: same paper as `back`, plus light shining through it (it faces away from the lamp)
  const rBack = () => { const m = back.clone(); m.color.set(0xd8d4c7); m.emissive = new T.Color(0xe9e5d8); m.emissiveIntensity = RC.flick.backGlow; return m; };
  const riffleState = { n: 0, tex: [] };
  // cardboard backing of the pad, on top of the remaining thickness; only drawn in the riffle
  const backing = new T.Mesh(new T.PlaneGeometry(PW, PH), new T.MeshStandardMaterial({ color: 0xffffff, normalMap: pn, normalScale: new T.Vector2(.4, .4), roughness: .95 }));
  backing.position.set(0, TOP - PH / 2, .2232); backing.receiveShadow = true; backing.visible = false; cal.add(backing);
  function riffleMesh() {
    const g = new T.PlaneGeometry(1, 1, RX, RY), uv = g.attributes.uv;
    for (let j = 0; j <= RY; j++) for (let i = 0; i <= RX; i++) uv.setXY(j * (RX + 1) + i, i / RX, 1 - j / RY);
    const Fm = new T.Mesh(g, paper(null)), Bm = new T.Mesh(g, rBack());
    Fm.castShadow = Fm.receiveShadow = true; Bm.castShadow = true; Bm.receiveShadow = false;
    Fm.frustumCulled = Bm.frustumCulled = false; Fm.visible = Bm.visible = false;
    cal.add(Fm, Bm);
    return { F: Fm, B: Bm, g };
  }
  // Shape of a riffled page. phi(s) is the page's tangent angle along its length from the hinge:
  //  - a fold of radius R at the hinge (the page wraps round the strip's lower edge as it flips up and over),
  //    loose while the page is still low (radius grows by `open` as theta -> 0), tight once it stands up;
  //  - plus a curl near the bottom edge (a) that leads while the page leaves the thumb;
  //  - plus a small travelling ripple.
  function shapePage(p, theta, a, R, zh, rip, ph, tw, lag = 0) {
    const P = p.g.attributes.position, ds = PH / RY, L = PH - SH0, Reff = R + RC.fold.open * (1 - Math.min(1, theta / Math.PI));
    for (let i = 0; i <= RX; i++) {
      const u = i / RX, th = theta * (1 + tw * (u - .5));
      let y = TOP, z = zh, sPrev = 0;
      for (let j = 0; j <= RY; j++) {
        const sj = j * ds;
        if (j > 0 && sj > SH0) {
          const s0 = Math.max(sPrev, SH0), step = sj - s0, sm = (s0 + sj) / 2 - SH0, xm = sm / L;
          const fold = Math.min(th, sm / Reff);
          const phi = Math.min(Math.PI - .02, (1 - a) * fold + a * th * xm * xm * xm + lag * xm * xm + rip * xm * Math.sin(xm * 7 - ph + u * 2.4));
          y -= (s0 - sPrev); // flat part before the hinge inside this step
          y -= Math.cos(phi) * step; z += Math.sin(phi) * step;
        } else if (j > 0) y -= ds;
        sPrev = sj;
        const V = sj / PH;
        P.setXYZ(j * (RX + 1) + i, (u - .5) * PW, y, z + .03 * Math.pow(V, 5) * (.4 + u));
      }
    }
    P.needsUpdate = true; p.g.computeVertexNormals();
  }
  const invSS = y => .5 - Math.sin(Math.asin(1 - 2 * y) / 3);   // inverse of smoothstep: slow -> fast -> slow
  function spring(t, w, z) {                                     // damped spring from 0 to 1
    if (t <= 0) return 0;
    if (z >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
    const wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + z * w / wd * Math.sin(wd * t));
  }
  // Timeline of the riffle (opening time tau):
  //  cover holds -> the whole bunch bends up from the bottom edge and flips over the strip together ->
  //  pages come back down one at a time, outermost first (slow -> fast -> slow) -> the cover lands last and sticks.
  function liftStart(k) { return RC.coverHold + RC.lift.fan * k; }
  function dropStart(k, n) {
    const c = n - RC.keepDown, D = RC.drop;
    // with every page up, the end page falls together with the last photo (just ahead of it, so it is never seen)
    const pair = RC.keepDown === 0 && c > 2, M = pair ? c - 1 : c;
    if (pair && k === c - 1) return D.first - D.pair;
    if (M <= 1) return D.last;
    return D.first + (D.last - D.first) * invSS((M - 1 - k) / (M - 1));
  }
  /** Event times for sound and for the calendar's sway. */
  function riffleEvents(n = riffleState.n) {
    const c = Math.max(0, n - RC.keepDown), drops = [], lands = [];
    for (let k = 0; k < c; k++) { drops.push(dropStart(k, n)); lands.push(dropStart(k, n) + RC.drop.fall); }
    return { lift: RC.coverHold, drops, lands, coverLand: c ? lands[0] : RC.coverHold };
  }
  function riffle(tau) {
    const n = riffleState.n, c = Math.max(0, n - RC.keepDown), fl = RC.flick, D = RC.drop, PI = Math.PI;
    // pad stack: pages not in the air; its top two are drawn
    let top = -1, second = -1;
    const st = [];
    for (let k = 0; k < n; k++) {
      const flips = k < c, age = tau - liftStart(k), d0 = flips ? dropStart(k, n) : Infinity, land = d0 + D.fall;
      const inAir = flips && age > 0 && tau < land;
      st.push({ flips, age, d0, land, inAir });
      if (!inAir) { if (top < 0) top = k; else if (second < 0) second = k; }
    }
    let prev = Infinity;
    for (let k = 0; k < n; k++) {
      const p = rPages[k], S = st[k], zFinal = k === 0 ? Z + .004 : Z - .002 - .0006 * (k - (top < 0 ? n : top));
      let theta = 0, a = fl.restCurl, rip = 0, lag = 0;
      if (S.flips && S.age > 0) {
        if (tau < S.land) {
          const lean = RC.stand.newest + (RC.stand.oldest - RC.stand.newest) * (1 - Math.exp(-S.age / RC.stand.settle));
          theta = (PI - lean) * spring(S.age, RC.lift.omega, RC.lift.damping);
          a = fl.restCurl + (RC.lift.curl - fl.restCurl) * Math.exp(-S.age / fl.tipLead);
          rip = fl.ripple * Math.exp(-S.age / .14);
          theta = Math.min(theta, prev - .006); prev = theta;
          // coming down: the hinge side leads, the bottom edge trails through the air
          const fp = cl((tau - S.d0) / D.fall);
          if (fp > 0) { theta *= 1 - fp * fp; lag = D.lag * Math.sin(PI * fp) * (1 - .3 * fp); a = fl.restCurl * (1 - fp); }
        } else {
          // landed: a small bounce while it is the top page, bigger for the cover (it lands on the whole pad)
          const q = (tau - S.land) / RC.bounce.duration;
          if (q < 1 && k === top) theta = RC.bounce.height * (k === 0 ? 1 : .45) * Math.sin(PI * q) * (1 - q * .4);
        }
      }
      const show = S.inAir || k === top || k === second || (S.flips && S.age > 0 && tau < S.land + RC.bounce.duration);
      p.F.visible = p.B.visible = show;
      if (show) shapePage(p, theta * (1 + (hash(k * 3.1) - .5) * .03), Math.min(1, a + (hash(k * 7.7) - .5) * .12),
        RC.fold.radius + RC.fold.step * k, zFinal, rip, S.age > 0 ? S.age * 34 : 0,
        fl.twist * (1 + (hash(k * 5.3) - .5) * .5) * (1 - .7 * Math.min(1, theta / PI)), lag);
    }
    for (let k = n; k < rPages.length; k++) rPages[k].F.visible = rPages[k].B.visible = false;
  }
  function setRiffleVisible(on) {
    if (!on) for (const p of rPages) p.F.visible = p.B.visible = false;
    for (const p of allSheets) p.F.visible = p.B.visible = false;
    F.visible = B.visible = U.visible = !on; backing.visible = on; if (on) s.userData.stub0.visible = false;
  }

  // ---- GPU film pipeline ----
  // 1) scene -> linear HDR target (MSAA)  2) tone map + sRGB (as the canvas would) -> added into a float accumulator
  // 3) accumulator / N, vignette, grain -> canvas.
  let sceneRT, accRT;
  const quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadGeo = new T.PlaneGeometry(2, 2);
  const outMat = new T.RawShaderMaterial({ ...OutputShader, uniforms: T.UniformsUtils.clone(OutputShader.uniforms), defines: { NEUTRAL_TONE_MAPPING: '', SRGB_TRANSFER: '' }, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false });
  outMat.uniforms.toneMappingExposure.value = r.toneMappingExposure;
  const finMat = new T.ShaderMaterial({
    uniforms: { tAcc: { value: null }, uN: { value: 1 }, uSeed: { value: 0 }, uRes: { value: new T.Vector2(W, H) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tAcc; uniform float uN, uSeed; uniform vec2 uRes;
      float h(vec2 p){ p = fract(p * vec2(443.897, 441.423) + uSeed); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
      void main(){ vec3 c = texture2D(tAcc, vUv).rgb / uN; vec2 q = (floor(vUv * uRes) + .5) / uRes - .5;
        float vg = 1. - .55 * dot(q, q); float gr = (h(gl_FragCoord.xy) - .5) * 7. / 255.;
        gl_FragColor = vec4(clamp(c * vg + gr, 0., 1.), 1.); }`,
    depthTest: false, depthWrite: false,
  });
  const outQuad = new T.Mesh(quadGeo, outMat), finQuad = new T.Mesh(quadGeo, finMat);
  const outScene = new T.Scene(), finScene = new T.Scene(); outScene.add(outQuad); finScene.add(finQuad);
  function targets(w, h) {
    sceneRT?.dispose(); accRT?.dispose();
    sceneRT = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: msaa, depthBuffer: true });
    accRT = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
    outMat.uniforms.tDiffuse.value = sceneRT.texture; finMat.uniforms.tAcc.value = accRT.texture; finMat.uniforms.uRes.value.set(w, h);
  }
  targets(W, H);

  let accN = 0, accKey = null, mode = 'tear', tearState = null;
  // light: the approved look by default; the seasons change it through the year
  const light = { sunPos: [-9.5, 8.2, 15.5], sunColor: 0xffe3bd, sunI: 1080, skyColor: 0xf0f0fa, skyI: 400, env: 1, lampI: 0, key: '' };
  // camera: a base position/target (set per frame by the timeline) plus offsets for shake/push
  const REST = CONFIG.camera.rest;
  const view = { pos: [...REST.pos], look: [...REST.look], shakeX: 0, shakeY: 0 };
  /**
   * Draw time t of the current mode ('tear': the front sheet's tear time, 'riffle': opening time).
   * Adds `n` samples. With keep=true and nothing changed since the last call, samples keep accumulating
   * (a still frame gets smoother each call); otherwise the accumulator restarts.
   */
  function render(t, n = 8, { shutter = mode === 'riffle' ? RC.shutter : CONFIG.tear.shutter, keep = false } = {}) {
    const key = `${mode}|${t}|${tearState?.key}|${light.key}|${view.pos}|${view.look}|${view.shakeX}|${view.shakeY}|${swing.rotation.z}|${swing.rotation.x}`;
    if (!keep || key !== accKey) { r.setRenderTarget(accRT); r.setClearColor(0x000000, 0); r.clear(true, false, false); accN = 0; accKey = key; }
    const [px, py, pz] = view.pos, [lx, ly, lz] = view.look;
    for (let i = 0; i < n; i++) {
      r.autoClear = true; r.setRenderTarget(sceneRT); // scene pass clears its own target
      const i0 = accN + i;
      const a = 6.283 * hal(i0 + 1, 2), m = Math.sqrt(hal(i0 + 1, 3)), hh = hal(i0 + 1, 5);
      if (mode === 'riffle') riffle(Math.max(0, t + (hh - .5) * shutter));
      else if (tearState) {
        const used = new Set();
        for (const e of tearState.sheets) {
          const sh = sheetFor(e.k); used.add(sh);
          if (sh.F.material.map !== e.map) { sh.F.material.map = e.map; sh.F.material.needsUpdate = true; }
          // a page still on the pad or in the air moves with the calendar; one lying on the shelf does not
          const parent = e.rest ? s : cal; if (sh.F.parent !== parent) parent.add(sh.F, sh.B);
          if (e.rest) { if (sh.posedAt !== e.t) { pose(sh, e.t, e.k, PL.shelf.y + .004 + e.k * PL.step); sh.posedAt = e.t; } sh.F.visible = sh.B.visible = true; continue; }
          sh.posedAt = null;
          pose(sh, e.t < GRIP.on[0] ? -1 : e.t <= 0 ? e.t : Math.max(1e-3, e.t + (hh - .5) * shutter * (e.speed || 1)), pileOn ? e.k : -1, pileOn ? PL.shelf.y + .004 + e.k * PL.step : null);
          if (pileOn) sh.F.visible = sh.B.visible = true;
        }
        for (const sh of allSheets) if (!used.has(sh)) sh.F.visible = sh.B.visible = false;
        s.userData.stub0.visible = tearState.stub;
      } else { pose(tearPool[0], t < GRIP.on[0] ? -1 : t <= 0 ? t : Math.max(1e-3, t + (hh - .5) * shutter)); s.userData.stub0.visible = t > 0; }
      const [sx, sy, sz] = light.sunPos; sun.position.set(sx + .30 * m * Math.cos(a), sy + .30 * m * Math.sin(a), sz); sky.position.set(-5 + 2.4 * m * Math.cos(a), 9 + 2.4 * m * Math.sin(a), 11);
      cam.position.set(px + view.shakeX + .045 * m * Math.cos(a), py + view.shakeY + .045 * m * Math.sin(a), pz); cam.lookAt(lx + view.shakeX, ly + view.shakeY, lz); cam.setViewOffset(W, H, hal(i0 + 1, 7) - .5, hal(i0 + 1, 2) - .5, W, H);
      r.render(s, cam);
      r.autoClear = false; r.setRenderTarget(accRT); r.render(outScene, quadCam);
    }
    accN += n;
    r.autoClear = true; r.setRenderTarget(null);
    finMat.uniforms.uN.value = accN; finMat.uniforms.uSeed.value = Math.random();
    r.render(finScene, quadCam);
    return accN;
  }
  const asTex = m => typeof m === 'string' ? samples[m] : m;
  return {
    renderer: r, scene: s, view, samples,
    get size() { return [W, H]; },
    get samplesSoFar() { return accN; },
    render,
    resize(w, h) { W = w; H = h; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); targets(w, h); accKey = null; },
    setMode(m) { mode = m; setRiffleVisible(m === 'riffle'); accKey = null; },
    setFront(m) { F.material.map = asTex(m); F.material.needsUpdate = true; accKey = null; },
    /** Pages on screen in tear mode: sheets [{k, t, speed, map}] (front page and falling ones), under: page below, stub: torn edge left under the strip. */
    setTear({ sheets, under, stub }) {
      tearState = { sheets, stub, key: sheets.map(e => `${e.k}:${e.t.toFixed(5)}`).join(',') + '|' + stub };
      if (under && U.material.map !== under) { U.material.map = under; U.material.needsUpdate = true; tearState.key += '|' + under.id; }
      else tearState.key += '|' + U.material.map?.id;
    },
    /** Light for this frame: {sunPos, sunColor, sunI, skyColor, skyI} (any subset). */
    setLight(L) {
      Object.assign(light, L);
      sun.color.set(light.sunColor); sun.intensity = light.sunI; sky.color.set(light.skyColor); sky.intensity = light.skyI;
      s.environmentIntensity = .34 * light.env; lamp.intensity = light.lampI; lamp.visible = light.lampI > 0;
      light.key = [light.sunPos.map(v => v.toFixed(3)), light.sunColor, light.sunI.toFixed(1), light.skyColor, light.skyI.toFixed(1), light.env.toFixed(3), light.lampI.toFixed(1)].join(',');
    },
    /** Torn pages stay on a shelf under the calendar. */
    setPile(on) { pileOn = on; shelf.visible = on; for (const sh of pileSheets) if (sh) sh.F.visible = sh.B.visible = false; accKey = null; },
    setUnder(m) { U.material.map = asTex(m); U.material.needsUpdate = true; accKey = null; },
    /** Pad pages for the riffle, front to back (cover ... end page). Each is a texture. */
    setPages(list) {
      while (rPages.length < list.length) rPages.push(riffleMesh());
      list.forEach((tx, k) => { const m = rPages[k].F.material, b = rPages[k].B.material; if (m.map !== tx) { m.map = tx; m.needsUpdate = true; } });
      riffleState.n = list.length; accKey = null;
    },
    setPage(k, tx) { const m = rPages[k].F.material; m.map = tx; m.needsUpdate = true; accKey = null; },
    riffleEvents,
    setBacking(tx) { backing.material.map = tx; backing.material.needsUpdate = true; accKey = null; },
    /** Calendar swings on its nail: rz in the wall plane, rx bottom away from the wall (<= 0). */
    setSway(rz, rx) { if (swing.rotation.z !== rz || swing.rotation.x !== rx) { swing.rotation.z = rz; swing.rotation.x = rx; accKey = null; } },
  };
}
