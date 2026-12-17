// Twinlight Manor — tuning constants.
// Everything a future polish pass might want to nudge lives here:
// how long each night lasts, which lies it contains, and what
// finding (or missing) one is worth.

export const GAME_TITLE = 'Twinlight Manor';
export const TAGLINE = 'Two paintings of the same rainy manor. Only one of them is lying.';

// Internal canvas resolution for each painting. The CSS scales the
// framed canvases to fit the window; all game maths is done in
// normalised panel coordinates (0..1 on both axes), so this size
// only affects crispness, never gameplay.
export const PANEL_W = 600;
export const PANEL_H = 680;

// Five nights. `diffs` lists catalogue ids from differences.js;
// the count per night is 6, 7, 8, 9, 9 and the later nights lean
// on smaller, quieter details while the clock gets less generous.
export const NIGHTS = [
  {
    name: 'First Rain',
    seconds: 150,
    seed: 1103,
    mood: 'slate',
    flavour: 'The rain has only just begun to practise its lies.',
    diffs: ['moon', 'owl', 'wreath', 'fountain', 'crow', 'gate-lantern'],
  },
  {
    name: 'The Clock Room',
    seconds: 140,
    seed: 2207,
    mood: 'indigo',
    flavour: 'Somewhere above the hall, a clock disagrees with itself.',
    diffs: ['stars', 'clock', 'window-figure', 'cat', 'statue', 'puddle', 'smoke-left'],
  },
  {
    name: 'Ajar',
    seconds: 130,
    seed: 3313,
    mood: 'teal',
    flavour: 'Nothing in this house stays quite shut after midnight.',
    diffs: [
      'bat', 'tower-window-left', 'curtain', 'shutters',
      'gate-ajar', 'flowers', 'tree-lantern', 'dormer-left',
    ],
  },
  {
    name: 'What the Garden Keeps',
    seconds: 120,
    seed: 4421,
    mood: 'violet',
    flavour: 'The garden keeps what the house would rather forget.',
    diffs: [
      'cloud-wisp', 'weathervane', 'tower-window-right', 'path-lantern',
      'roses', 'ivy', 'parcel', 'finial', 'puddle-right',
    ],
  },
  {
    name: 'The Lying Painting',
    seconds: 110,
    seed: 5531,
    mood: 'ember',
    flavour: 'On the last night, even the lamplight takes sides.',
    diffs: [
      'smoke-right', 'dormer-right', 'window-box', 'mullion', 'shingle',
      'clock', 'cat', 'curtain', 'stars',
    ],
  },
];

// Per-night atmosphere. Each night repaints the same manor under a
// different sky, so progression is visible at a glance: slate-blue
// first rain, indigo clock-room depth, teal-green garden damp,
// violet dusk, and a near-black final night where the lamplight
// burns warmer against the dark. Both panels of a night always
// share one mood — the palette is never itself a difference.
// `sky`/`lawn` are gradient stops top-to-bottom; `cloud` and `mist`
// are rgb triplets; `rain` scales the animated rain's opacity and
// `slant` its lean, so later nights feel like worse weather.
export const MOODS = {
  slate: {
    sky: ['#0d1428', '#1a2745', '#30415f', '#42536e'],
    cloud: '58,72,102', hill: '#141e30', treeline: '#121b2b',
    lawn: ['#1e3527', '#16281c', '#0d1b12'],
    mist: '168,182,208', rain: 0.16, slant: 0.010,
  },
  indigo: {
    sky: ['#070b26', '#131c46', '#26336b', '#39477c'],
    cloud: '46,56,104', hill: '#0e1430', treeline: '#0d1330',
    lawn: ['#1b3226', '#13251a', '#0a1810'],
    mist: '150,164,220', rain: 0.20, slant: 0.012,
  },
  teal: {
    sky: ['#04161c', '#0a2a30', '#14424a', '#1f565c'],
    cloud: '30,74,80', hill: '#08222a', treeline: '#07202a',
    lawn: ['#173a2a', '#102a1e', '#081c12'],
    mist: '140,200,196', rain: 0.23, slant: 0.014,
  },
  // Violet dusk, kept grey-plum rather than grape: the hue says
  // "fourth night" without fighting the window gold for attention.
  violet: {
    sky: ['#100d24', '#1f1a3a', '#302852', '#40365c'],
    cloud: '60,52,92', hill: '#181230', treeline: '#150f2c',
    lawn: ['#1c2f26', '#13231b', '#0a1710'],
    mist: '178,166,208', rain: 0.26, slant: 0.016,
  },
  ember: {
    sky: ['#05060e', '#0c0e1c', '#181a2c', '#262238'],
    cloud: '34,36,58', hill: '#090a16', treeline: '#080914',
    lawn: ['#14261b', '#0e1d13', '#060f09'],
    mist: '150,140,170', rain: 0.30, slant: 0.019,
  },
};

// The clock starts warning well before it starts panicking:
// amber under 45 seconds, red under 20.
export const TIMER_WARN_SECONDS = 45;
export const TIMER_LOW_SECONDS = 20;

// Scoring. A find pays a flat amount plus a streak bonus that
// grows with the current combo; a wrong click costs time rather
// than points, which hurts exactly when it should.
export const SCORE = {
  find: 100,          // base points per difference found
  comboStep: 20,      // extra points per combo level above the first
  hintCost: 50,       // points charged for a hint
  wrongSeconds: 5,    // seconds docked for a wrong click
  clearPerSecond: 5,  // bonus per second left when a night is cleared
  hintsPerNight: 3,
};

// Rank titles for the victory screen, best first. `min` is the
// total score needed across all five nights.
export const RANKS = [
  { min: 5200, title: 'Master of the Manor' },
  { min: 4400, title: 'Keeper of Twin Lights' },
  { min: 3600, title: 'Night Watchman' },
  { min: 2800, title: 'Gallery Guest' },
  { min: 0,    title: 'Rain-Soaked Visitor' },
];

export function rankFor(score) {
  for (const rank of RANKS) {
    if (score >= rank.min) return rank.title;
  }
  return RANKS[RANKS.length - 1].title;
}
