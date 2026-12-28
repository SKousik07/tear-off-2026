// Every timing and tuning value for the video lives here (seconds unless noted).
// Angles are radians. Positions are scene units (the pad is 3.9 x 5.4).
export const CONFIG = {
  video: { width: 1080, height: 1920, fps: 30, fallback: [720, 1280] },

  photos: {
    perMonthMax: 3,          // 1 to 3 photos per month, months may be empty
    totalMax: 36,
    // first-page text follows the count until the person edits it
    coverText: n => `My year in ${n} photo${n === 1 ? '' : 's'}`,
    endText: 'What’s next for me?',
  },

  // ---- opening: page riffle ----
  riffle: {
    duration: 2.2,           // from the first frame until the cover has landed and settled
    coverHold: 0.5,          // "2026" page sits still first
    lift: {                  // the whole bunch bends up from the bottom edge and flips over the strip together
      omega: 15, damping: 0.80,  // spring of the lift (smaller omega = slower)
      fan: 0.0015,           // each page starts this much after the one in front (tiny: the bunch moves as one block)
      curl: 0.75,            // bottom edge leads the bend at the start (0..1)
    },
    drop: {                  // then pages come back down one at a time, outermost first, the cover last
      first: 0.85,           // first page starts to fall
      last: 1.80,            // cover starts to fall; rate between is slow -> fast -> slow
      fall: 0.17,            // time for one page to fall flat
      lag: 0.9,              // bottom edge trails the fall (radians at most)
      pair: 0.015,           // the end page falls this much ahead of the last photo, which covers it at once
    },
    flick: {
      tipLead: 0.09,         // how long the bottom-edge bend leads
      restCurl: 0.30,        // bend near the bottom edge once the page is up
      backGlow: 0.22,        // light coming through the paper on the shaded underside
      twist: 0.22,           // right side lifts more than the left
      ripple: 0.10,          // travelling wave across a page while it moves
    },
    stand: { newest: 0.12, oldest: 0.03, settle: 0.25 },  // lean out from vertical while up (radians)
    fold: { radius: 0.07, step: 0.0025, open: 1.4 },     // fold round the strip: radius of the first page, + per page, looser while low
    bounce: { height: 0.06, duration: 0.20 },     // small lift after a page lands (the cover's is the biggest)
    shutter: 1 / 60,         // motion blur while pages move
    keepDown: 0,             // pages that stay down (0: all lift, only the pad's backing shows)
    backing: 'Memories',     // printed on the cardboard backing
    thumbScale: 0.25,        // riffle pages use 390 x 540 images
  },

  // the calendar hangs on a nail and swings a little when pages move or it is pulled
  sway: {
    freq: 1.15,              // Hz
    damping: 0.11,
    lift: 0.005,             // kicks (radians of swing): the bunch lifts
    drop: 0.0007,            // each page lands
    land: 0.009,             // the cover lands
    tearPull: 0.010,         // the tear pulls the corner to the right
    tearRelease: 0.008,      // and lets go when the rip is through
    tilt: 0.6,               // bottom moves off the wall by this part of the swing (bumps back against it)
  },

  camera: {
    // opening: slightly below and to the right, looking up at the pages, then eases round to the front view
    start: { pos: [5.8, -3.2, 17.5], look: [0.2, 0.45, 0.4] },   // low 3/4 view from the right, whole calendar in frame
    rest: { pos: [1.55, -0.55, 21.9], look: [0, 0.28, 0.2] },
    settle: 2.5,             // the move back ends here (eased in and out)
    // later in the video: move in close on 3 main photos spread across the year
    closeUps: { count: 0, push: 0.22, look: [0, 0.95, 0.25], in: 0.35, out: 0.45 },  // push: part of the way to the photo; look: photo centre
    ripShake: 0.012,         // tiny shake on each rip
    // handheld feel for the whole video after the opening move: a slow wander (a bit closer, a bit to the side, back again)
    // plus a light, constant wobble from the operator's hands. Units: scene units; the camera is about 22 away.
    handheld: {
      fadeIn: [1.6, 3.2],      // seconds: starts as the opening move settles
      drift: { x: 0.45, y: 0.14, z: 1.1, periods: [13, 19, 16] },   // slow wander: side, up/down, closer/further
      wobble: { pos: 0.018, look: 0.010, hz: 0.9 },                  // small hand movement
      lead: 0.35,              // the aim follows the drift by this much (a pan, not only a slide)
    },
  },

  // ---- styles tried and set aside: handheld camera, the approved light and no pile are the look ----
  style: {
    camera: 'handheld',      // 'handheld' or 'orbit'
    light: 'fixed',          // 'fixed' (approved look), 'seasons', or 'daynight' (bright morning in January -> night with a lamp in December)
    pile: false,             // torn pages pile up on a shelf under the calendar
  },
  orbit: {                   // slow arc round the calendar over the whole video (after the opening)
    degrees: -28,            // how far round it goes (negative: towards the left, into the window light)
    lift: 0.6,               // rises this much over the video
  },
  // light per month: sun colour, sun strength (x approved), sun height (window light moves on the wall), sky colour, sky strength
  seasons: {
    blend: 1.0,              // seconds to move to the new month's light
    months: [
      [0xdfe6ff, 0.80, 6.9, 0xdde6f7, 1.15],   // Jan: pale, cool, low sun
      [0xe9e8f8, 0.86, 7.3, 0xe3e8f6, 1.10],
      [0xfdf0de, 0.95, 7.8, 0xeeeff8, 1.05],
      [0xffefd2, 1.00, 8.3, 0xf0f0fa, 1.00],   // Apr: the approved look
      [0xffe6c0, 1.06, 8.8, 0xf3f0ec, 1.00],
      [0xffdcaa, 1.12, 9.3, 0xf6efe2, 0.95],   // Jun-Aug: warm, golden, high sun
      [0xffd59c, 1.16, 9.6, 0xf7ecdc, 0.95],
      [0xffcf92, 1.12, 9.3, 0xf6e9d8, 0.95],
      [0xffc486, 1.02, 8.6, 0xf3e4d2, 1.00],   // Sep-Oct: orange, lower
      [0xffb274, 0.95, 7.8, 0xefdccb, 1.00],
      [0xf6c3a4, 0.86, 7.2, 0xe4e1ea, 1.08],   // Nov-Dec: soft, cooling down
      [0xeed6cc, 0.80, 6.9, 0xdfe3f2, 1.12],
    ],
  },
  // morning to night over the year. Per month (and one more for the last page): sun colour, sun strength, sun height,
  // sky colour, sky strength, room light (environment), lamp (0..1 of lamp.max)
  daynight: {
    lampMax: 260,
    months: [
      [0xfff4e6, 1.05, 7.2, 0xe8eefa, 1.10, 1.00, 0],     // Jan: bright, fresh morning
      [0xfff1dc, 1.06, 7.8, 0xeef0f8, 1.05, 1.00, 0],
      [0xffefd5, 1.05, 8.3, 0xf0f0f9, 1.02, 1.00, 0],
      [0xffe9c8, 1.04, 8.8, 0xf0f0fa, 1.00, 1.00, 0],
      [0xffe5bf, 1.06, 9.3, 0xf2f1f4, 1.00, 1.00, 0],
      [0xffe2b8, 1.10, 9.7, 0xf4f2ec, 0.98, 1.00, 0],     // Jun: noon
      [0xffdcac, 1.10, 9.5, 0xf5eee2, 0.97, 1.00, 0],
      [0xffd39a, 1.05, 8.8, 0xf5ead8, 0.96, 0.95, 0],     // Aug: afternoon
      [0xffc07e, 0.98, 7.8, 0xf2dfc8, 0.94, 0.88, 0],     // Sep: golden
      [0xffa860, 0.85, 6.6, 0xe9cdb8, 0.82, 0.72, 0.08],  // Oct: golden hour
      [0xff8a5a, 0.32, 5.4, 0xa99ac0, 0.42, 0.36, 0.55],  // Nov: dusk, the lamp comes on
      [0x8fa3d6, 0.035, 8.0, 0x6f7fae, 0.07, 0.07, 1.00], // Dec: night, lit by the lamp
      [0x8fa3d6, 0.035, 8.0, 0x6f7fae, 0.07, 0.07, 1.00], // last page: still night
    ],
  },
  pile: {
    shelf: { y: -4.05, depth: 6.0, color: 0x6b4a33 },
    land: 1.00,              // tear time when a falling page starts to flop down on the shelf
    rest: 1.30,              // ... and lies still
    pz: [0.9, 2.0],          // how far out from the wall the pages land
    camera: { y: -0.45 },    // with the pile on, the camera aims this much lower so the shelf is in view
    step: 0.006,             // each page lies this much above the one before
  },

  cover: { hold: 0.8 },      // "2026" page holds after the pad lands (the calendar settles on its nail), then tears

  sheets: {
    main: { total: 2.0, tearSpeed: 1.0 },   // the month's starred photo: hold + its tear (seconds on screen)
    extra: { total: 2.0, tearSpeed: 1.0 },  // other photos in the month (now the same as main photos)
    minHold: 0.25,                          // a sheet always rests at least this long before its tear starts
  },

  tear: {
    ripDone: 0.64,           // in tear time: the rip has finished and the next page is free
    gone: 1.9,               // in tear time: the torn page has left the frame
    shutter: 1 / 130,
    ripSoundAt: 0,           // sounds/rip.wav position that plays at tear time 0 (the file starts 30 ms before the paper gives)
    // fingers hold the bottom-right corner while tearing (no hand is shown, only what it does to the paper)
    grip: { u: 0.955, v: 0.975, on: [-0.22, -0.02], off: [0.58, 0.72], reach: 0.6, gather: 0.08, cup: 0.07, wrinkle: 0.06, folds: 12 },  // on/off: tear time the pinch builds / lets go
  },

  end: { hold: 2.0 },        // "What's next for me?" page

  sound: {
    flutter: { gain: 0.55, tickLength: 0.028 },  // one paper flick per page
    slap: { gain: 0.9 },                         // pad landing
    rip: { pitchJitter: 0.06, speedFollow: 0.4 },  // speedFollow: faster tears play the rip this much faster (0..1)
    // the torn page's sound fading out slowly as it falls (sounds/rip-fade.wav, made from the rip itself), this long after the tear starts
    fade: { at: 0.45 },
    // the riffle at the start, in dB. Approved mix: riffle and rips both 10 dB under the first version, then everything 8 dB up
    // (the rip files carry their level: sounds/rip.wav and rip-fade.wav)
    riffleLevel: 0,
  },

  quality: {
    stillSamples: [2, 4],
    movingSamples: [6, 8],
    shadowMap: { desktop: 4096, phone: 2048 },
    fullSizeAhead: 2,        // full-size image for the current sheet and the next two
    previewSheetScale: 0.6,  // live preview draws sheets at this size (5 ms each instead of 120 ms); the export uses full size
  },

  // ---- the saved video ----
  export: {
    width: 1080, height: 1920, fps: 30,
    samples: { desktop: 8, phone: 5 },   // renders blended per frame (soft shadows, motion blur); fewer on phones to save time
    videoBitrate: 8e6,       // about 55 MB for a 54 s video; Instagram and WhatsApp compress it again anyway
  },
};
