// Twinlight Manor — the catalogue of lies.
//
// Each entry is one detail that may differ between the two
// paintings. Positions are in normalised panel coordinates
// (x: 0 left .. 1 right, y: 0 top .. 1 bottom) and must match
// where scene.js actually paints the detail. `r` is the click
// radius as a fraction of panel width — generous enough to feel
// fair, tight enough that neighbouring details stay distinct.
// `key` is the variant flag scene.js checks: the left painting is
// always drawn with no variants, the right painting with the
// night's variant keys switched on. `subtle` runs 1 (plain to a
// careful eye) to 3 (you will squint, and that is the point).

export const DIFFERENCES = {
  // ---- sky ------------------------------------------------------
  moon:          { x: 0.815, y: 0.125, r: 0.075, key: 'moon',          subtle: 1, label: 'the moon has changed its face' },
  stars:         { x: 0.155, y: 0.095, r: 0.065, key: 'stars',         subtle: 2, label: 'a cluster of stars is missing' },
  bat:           { x: 0.305, y: 0.160, r: 0.055, key: 'bat',           subtle: 2, label: 'something is flying that was not' },
  'cloud-wisp':  { x: 0.665, y: 0.155, r: 0.070, key: 'cloud-wisp',    subtle: 3, label: 'a wisp of cloud has drifted in' },
  weathervane:   { x: 0.500, y: 0.145, r: 0.055, key: 'weathervane',   subtle: 3, label: 'the weathervane points the other way' },
  'smoke-left':  { x: 0.355, y: 0.205, r: 0.065, key: 'smoke-left',    subtle: 2, label: 'the chimney smoke curls differently' },
  'smoke-right': { x: 0.645, y: 0.205, r: 0.065, key: 'smoke-right',   subtle: 3, label: 'one chimney has stopped smoking' },
  crow:          { x: 0.765, y: 0.178, r: 0.055, key: 'crow',          subtle: 1, label: 'a crow has claimed the tower roof' },

  // ---- the manor itself -----------------------------------------
  clock:               { x: 0.500, y: 0.305, r: 0.060, key: 'clock',               subtle: 2, label: 'the clock tells a different hour' },
  'dormer-left':       { x: 0.400, y: 0.390, r: 0.050, key: 'dormer-left',         subtle: 2, label: 'a dormer window has gone dark' },
  'dormer-right':      { x: 0.600, y: 0.390, r: 0.050, key: 'dormer-right',        subtle: 3, label: 'a dormer curtain has been drawn' },
  shingle:             { x: 0.560, y: 0.365, r: 0.045, key: 'shingle',             subtle: 3, label: 'a patch of roof tiles is missing' },
  'tower-window-left': { x: 0.235, y: 0.400, r: 0.050, key: 'tower-window-left',   subtle: 2, label: 'a tower window has gone out' },
  'tower-window-right':{ x: 0.765, y: 0.400, r: 0.050, key: 'tower-window-right',  subtle: 3, label: 'the tower curtains changed colour' },
  'window-figure':     { x: 0.425, y: 0.505, r: 0.050, key: 'window-figure',       subtle: 2, label: 'someone is standing at the window' },
  curtain:             { x: 0.575, y: 0.505, r: 0.050, key: 'curtain',             subtle: 3, label: 'a curtain changed colour' },
  mullion:             { x: 0.345, y: 0.505, r: 0.045, key: 'mullion',             subtle: 3, label: 'a window lost its cross-frame' },
  shutters:            { x: 0.345, y: 0.580, r: 0.055, key: 'shutters',            subtle: 2, label: 'the shutters have swung shut' },
  'window-box':        { x: 0.655, y: 0.580, r: 0.055, key: 'window-box',          subtle: 3, label: 'the window-box flowers changed' },
  ivy:                 { x: 0.205, y: 0.575, r: 0.055, key: 'ivy',                 subtle: 3, label: 'the ivy has crept further up' },
  wreath:              { x: 0.500, y: 0.605, r: 0.055, key: 'wreath',              subtle: 1, label: 'the door wreath is gone' },
  parcel:              { x: 0.450, y: 0.665, r: 0.045, key: 'parcel',              subtle: 3, label: 'a parcel waits by the door' },
  roses:               { x: 0.730, y: 0.660, r: 0.055, key: 'roses',               subtle: 3, label: 'the roses have turned pale' },

  // ---- garden, fence and path -----------------------------------
  owl:            { x: 0.125, y: 0.430, r: 0.055, key: 'owl',            subtle: 1, label: 'the owl has closed its eyes' },
  'tree-lantern': { x: 0.885, y: 0.460, r: 0.050, key: 'tree-lantern',   subtle: 2, label: 'a lantern hangs in the tree' },
  'gate-lantern': { x: 0.425, y: 0.695, r: 0.055, key: 'gate-lantern',   subtle: 1, label: 'the gate lantern burns twice as bright' },
  finial:         { x: 0.345, y: 0.725, r: 0.045, key: 'finial',         subtle: 3, label: 'a fence spearhead is missing' },
  'gate-ajar':    { x: 0.500, y: 0.750, r: 0.060, key: 'gate-ajar',      subtle: 2, label: 'the gate stands ajar' },
  cat:            { x: 0.605, y: 0.795, r: 0.055, key: 'cat',            subtle: 2, label: 'the cat flicks its tail the other way' },
  fountain:       { x: 0.155, y: 0.825, r: 0.065, key: 'fountain',       subtle: 1, label: 'the fountain has fallen silent' },
  // Centred between the outstretched hand and the robe, low
  // enough that the found-ring never slices through her head.
  statue:         { x: 0.830, y: 0.805, r: 0.062, key: 'statue',         subtle: 2, label: 'the statue holds a glowing orb' },
  'path-lantern': { x: 0.655, y: 0.845, r: 0.050, key: 'path-lantern',   subtle: 3, label: 'a path lantern has two flames' },
  puddle:         { x: 0.295, y: 0.900, r: 0.060, key: 'puddle',         subtle: 2, label: 'the puddle reflects the moon' },
  'puddle-right': { x: 0.705, y: 0.915, r: 0.055, key: 'puddle-right',   subtle: 3, label: 'a window glitters in the puddle' },
  flowers:        { x: 0.225, y: 0.955, r: 0.060, key: 'flowers',        subtle: 2, label: 'the flowerbed changed colour' },
};

// Resolve a night's id list into full catalogue entries, keeping
// the id attached so the game state can track what is found.
export function diffsForNight(ids) {
  return ids.map((id) => {
    const entry = DIFFERENCES[id];
    if (!entry) throw new Error(`unknown difference id: ${id}`);
    return { id, ...entry };
  });
}

// The variant-key set handed to scene.js for the right-hand
// painting: every lie in the night, switched on at once.
export function variantSetFor(ids) {
  return new Set(ids.map((id) => DIFFERENCES[id].key));
}
