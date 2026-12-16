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
    diffs: ['moon', 'owl', 'wreath', 'fountain', 'crow', 'gate-lantern'],
  },
  {
    name: 'The Clock Room',
    seconds: 140,
    seed: 2207,
    diffs: ['stars', 'clock', 'window-figure', 'cat', 'statue', 'puddle', 'smoke-left'],
  },
  {
    name: 'Ajar',
    seconds: 130,
    seed: 3313,
    diffs: [
      'bat', 'tower-window-left', 'curtain', 'shutters',
      'gate-ajar', 'flowers', 'tree-lantern', 'dormer-left',
    ],
  },
  {
    name: 'What the Garden Keeps',
    seconds: 120,
    seed: 4421,
    diffs: [
      'cloud-wisp', 'weathervane', 'tower-window-right', 'path-lantern',
      'roses', 'ivy', 'parcel', 'finial', 'puddle-right',
    ],
  },
  {
    name: 'The Lying Painting',
    seconds: 110,
    seed: 5531,
    diffs: [
      'smoke-right', 'dormer-right', 'window-box', 'mullion', 'shingle',
      'clock', 'cat', 'curtain', 'stars',
    ],
  },
];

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
