// Twinlight Manor — procedural painting.
//
// drawManorPainting paints the whole rainy manor scene onto a
// canvas. Both panels call it with the same seed, so stars, rain
// and stonework land in identical places; the only differences
// are the variant keys in `variants` (empty for the left painting,
// the night's lies for the right one). Every variant branch below
// corresponds to one entry in differences.js, painted at the same
// normalised coordinates the catalogue advertises for clicking.
//
// Palette discipline: deep ink blues, wet slate, warm window gold.
// Variant states stay inside the same family — a curtain goes from
// burgundy to plum, never to neon — so a lie is fair to find but
// never shouts.

import { MOODS } from './config.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const INK = '#10141f';
const GOLD = '#e9c46a';

// The night's atmosphere (config.js MOODS), set per painting.
// Both panels of a night share it, so it can colour the sky, the
// lawn and the mist without ever becoming a difference itself.
let mood = MOODS.slate;
let moodName = 'slate';

export function drawManorPainting(ctx, w, h, variants, seed, nightMood = 'slate') {
  const X = (n) => n * w;
  const Y = (n) => n * h;
  const S = (n) => n * w; // sizes scale with width
  const has = (key) => variants.has(key);
  const rand = mulberry32(seed);
  moodName = MOODS[nightMood] ? nightMood : 'slate';
  mood = MOODS[moodName];

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  drawSky(ctx, w, h, X, Y, S, rand, has);
  drawManor(ctx, w, h, X, Y, S, rand, has);
  drawGarden(ctx, w, h, X, Y, S, rand, has);
  drawMist(ctx, X, Y, S);

  // Painterly finish: a soft vignette and a whisper of static rain
  // baked into the painting itself (the animated rain is layered
  // on top by main.js, identically over both panels).
  const vig = ctx.createRadialGradient(X(0.5), Y(0.46), S(0.34), X(0.5), Y(0.52), S(0.86));
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(4,6,14,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
  drawRainLayer(ctx, w, h, 0.35, seed, mood.rain * 0.8, mood.slant);

  ctx.restore();
}

// ---------------------------------------------------------------- sky

function drawSky(ctx, w, h, X, Y, S, rand, has) {
  const sky = ctx.createLinearGradient(0, 0, 0, Y(0.72));
  sky.addColorStop(0, mood.sky[0]);
  sky.addColorStop(0.45, mood.sky[1]);
  sky.addColorStop(0.78, mood.sky[2]);
  sky.addColorStop(1, mood.sky[3]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, Y(0.72));

  // Stars. The catalogue cluster sits upper-left; when the variant
  // is on, those particular stars simply never appear.
  for (let i = 0; i < 150; i++) {
    const sx = rand();
    const sy = rand() * 0.42;
    const tw = 0.25 + rand() * 0.75;
    const inCluster = sx > 0.09 && sx < 0.23 && sy > 0.04 && sy < 0.16;
    if (inCluster && has('stars')) continue;
    ctx.fillStyle = `rgba(226,232,255,${(0.28 + tw * 0.55).toFixed(3)})`;
    const r = S(0.0016 + rand() * 0.0022);
    ctx.beginPath();
    ctx.arc(X(sx), Y(sy), r, 0, Math.PI * 2);
    ctx.fill();
  }
  // A few brighter four-point sparkles, same in both paintings.
  ctx.strokeStyle = 'rgba(235,240,255,0.75)';
  ctx.lineWidth = Math.max(1, S(0.0016));
  for (const [sx, sy] of [[0.07, 0.2], [0.42, 0.07], [0.93, 0.3], [0.58, 0.12]]) {
    const r = S(0.009);
    ctx.beginPath();
    ctx.moveTo(X(sx) - r, Y(sy)); ctx.lineTo(X(sx) + r, Y(sy));
    ctx.moveTo(X(sx), Y(sy) - r); ctx.lineTo(X(sx), Y(sy) + r);
    ctx.stroke();
  }

  drawMoon(ctx, X, Y, S, has);
  drawClouds(ctx, X, Y, S, has);
  // The catalogue's star cluster is a proper little constellation
  // — seven bright points joined by hairlines, upper left — so
  // its absence in the lying painting is a shape gone missing,
  // not a few anonymous specks. Painted over the cloud layer so
  // it stays legible; fixed coordinates, no rand spent.
  if (!has('stars')) {
    const pts = [
      [0.102, 0.132], [0.128, 0.094], [0.154, 0.118], [0.176, 0.068],
      [0.202, 0.096], [0.216, 0.058], [0.144, 0.052],
    ];
    ctx.strokeStyle = 'rgba(220,228,255,0.34)';
    ctx.lineWidth = Math.max(1, S(0.0016));
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(X(px), Y(py));
      else ctx.lineTo(X(px), Y(py));
    });
    ctx.stroke();
    for (const [px, py] of pts) {
      const r = S(0.0075);
      ctx.strokeStyle = 'rgba(255,244,205,0.95)';
      ctx.lineWidth = Math.max(1.2, S(0.0024));
      ctx.beginPath();
      ctx.moveTo(X(px) - r, Y(py)); ctx.lineTo(X(px) + r, Y(py));
      ctx.moveTo(X(px), Y(py) - r); ctx.lineTo(X(px), Y(py) + r);
      ctx.stroke();
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath();
      ctx.arc(X(px), Y(py), S(0.0032), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (has('bat')) drawBat(ctx, X(0.305), Y(0.16), S(0.035));

  // Far hills first — two sleeping ridges and a neighbour's
  // roofline — then the nearer treeline over them, so the manor
  // sits in a valley instead of against a flat backdrop. Fixed
  // shapes, no rand: identical in both paintings by construction.
  ctx.fillStyle = mood.hill;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(0, Y(0.68));
  ctx.quadraticCurveTo(X(0.16), Y(0.52), X(0.38), Y(0.615));
  ctx.quadraticCurveTo(X(0.55), Y(0.545), X(0.74), Y(0.62));
  ctx.quadraticCurveTo(X(0.9), Y(0.555), w, Y(0.625));
  ctx.lineTo(w, Y(0.68));
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, Y(0.68));
  ctx.quadraticCurveTo(X(0.1), Y(0.575), X(0.3), Y(0.64));
  ctx.lineTo(X(0.845), Y(0.64));
  ctx.lineTo(X(0.875), Y(0.6));
  ctx.lineTo(X(0.905), Y(0.64));
  ctx.quadraticCurveTo(X(0.96), Y(0.6), w, Y(0.65));
  ctx.lineTo(w, Y(0.68));
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  // One lit window in that far roofline, same in both paintings.
  ctx.fillStyle = 'rgba(255,214,140,0.75)';
  ctx.fillRect(X(0.868), Y(0.622), X(0.012), Y(0.014));

  // Distant treeline silhouette behind the manor.
  ctx.fillStyle = mood.treeline;
  ctx.beginPath();
  ctx.moveTo(0, Y(0.68));
  for (let x = 0; x <= 1.001; x += 0.04) {
    const peak = 0.6 + Math.sin(x * 21 + 1.7) * 0.018 + rand() * 0.012;
    ctx.lineTo(X(x), Y(peak));
  }
  ctx.lineTo(w, Y(0.68));
  ctx.closePath();
  ctx.fill();
}

function drawMoon(ctx, X, Y, S, has) {
  const mx = X(0.815);
  const my = Y(0.125);
  const r = S(0.052);
  const halo = ctx.createRadialGradient(mx, my, r * 0.4, mx, my, r * 3.4);
  halo.addColorStop(0, 'rgba(240,238,210,0.34)');
  halo.addColorStop(1, 'rgba(240,238,210,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(mx, my, r * 3.4, 0, Math.PI * 2);
  ctx.fill();

  const face = ctx.createRadialGradient(mx - r * 0.35, my - r * 0.35, r * 0.2, mx, my, r);
  face.addColorStop(0, '#f7f2d8');
  face.addColorStop(1, '#d9d2ae');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(mx, my, r, 0, Math.PI * 2);
  ctx.fill();

  // Craters, identical either way.
  ctx.fillStyle = 'rgba(170,162,128,0.35)';
  for (const [dx, dy, cr] of [[-0.3, 0.15, 0.16], [0.25, -0.3, 0.12], [0.1, 0.42, 0.1]]) {
    ctx.beginPath();
    ctx.arc(mx + dx * r, my + dy * r, cr * r, 0, Math.PI * 2);
    ctx.fill();
  }

  // The lie: in the right painting the moon is a crescent — a
  // sky-coloured disc bites into it from the upper right.
  if (has('moon')) {
    ctx.fillStyle = mood.sky[1];
    ctx.beginPath();
    ctx.arc(mx + r * 0.52, my - r * 0.34, r * 0.86, 0, Math.PI * 2);
    ctx.fill();
  }
}

function cloudPuff(ctx, cx, cy, r, alpha) {
  const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
  g.addColorStop(0, `rgba(${mood.cloud},${alpha})`);
  g.addColorStop(1, `rgba(${mood.cloud},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.7, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawClouds(ctx, X, Y, S, has) {
  cloudPuff(ctx, X(0.18), Y(0.07), S(0.13), 0.85);
  cloudPuff(ctx, X(0.34), Y(0.045), S(0.11), 0.8);
  cloudPuff(ctx, X(0.9), Y(0.06), S(0.12), 0.85);
  cloudPuff(ctx, X(0.55), Y(0.09), S(0.09), 0.55);
  cloudPuff(ctx, X(0.08), Y(0.26), S(0.1), 0.5);
  cloudPuff(ctx, X(0.95), Y(0.24), S(0.09), 0.5);
  // Moonlit rims on the two big clouds.
  ctx.strokeStyle = 'rgba(210,218,240,0.28)';
  ctx.lineWidth = Math.max(1, S(0.002));
  for (const [cx, cy, r] of [[0.18, 0.07, 0.13], [0.9, 0.06, 0.12]]) {
    ctx.beginPath();
    ctx.ellipse(X(cx), Y(cy), S(r * 1.55), S(r * 0.55), 0, Math.PI * 1.08, Math.PI * 1.72);
    ctx.stroke();
  }
  // The lie: an extra wisp drifts across the moon's approach,
  // pale enough to catch the eye once you know to look.
  if (has('cloud-wisp')) {
    for (const [px, py, pr, pa] of [[0.665, 0.155, 0.075, 0.95], [0.715, 0.132, 0.05, 0.9], [0.62, 0.17, 0.045, 0.8]]) {
      const g = ctx.createRadialGradient(X(px), Y(py), S(0.008), X(px), Y(py), S(pr));
      g.addColorStop(0, `rgba(96,112,150,${pa})`);
      g.addColorStop(1, 'rgba(96,112,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(X(px), Y(py), S(pr * 1.7), S(pr * 0.62), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBat(ctx, cx, cy, s) {
  ctx.fillStyle = '#0a0e1a';
  ctx.beginPath();
  ctx.moveTo(cx - s, cy - s * 0.25);
  ctx.quadraticCurveTo(cx - s * 0.55, cy + s * 0.28, cx - s * 0.28, cy + s * 0.05);
  ctx.quadraticCurveTo(cx - s * 0.12, cy + s * 0.4, cx, cy + s * 0.12);
  ctx.quadraticCurveTo(cx + s * 0.12, cy + s * 0.4, cx + s * 0.28, cy + s * 0.05);
  ctx.quadraticCurveTo(cx + s * 0.55, cy + s * 0.28, cx + s, cy - s * 0.25);
  ctx.quadraticCurveTo(cx + s * 0.4, cy - s * 0.42, cx + s * 0.1, cy - s * 0.3);
  ctx.lineTo(cx + s * 0.05, cy - s * 0.52);
  ctx.lineTo(cx - s * 0.05, cy - s * 0.52);
  ctx.lineTo(cx - s * 0.1, cy - s * 0.3);
  ctx.quadraticCurveTo(cx - s * 0.4, cy - s * 0.42, cx - s, cy - s * 0.25);
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------- manor

function wallGradient(ctx, X, Y, x0, x1, base, dark) {
  const g = ctx.createLinearGradient(X(x0), 0, X(x1), 0);
  g.addColorStop(0, dark);
  g.addColorStop(0.5, base);
  g.addColorStop(1, dark);
  return g;
}

function drawWindow(ctx, X, Y, S, cx, cy, ww, wh, opts = {}) {
  const x = X(cx - ww / 2);
  const y = Y(cy - wh / 2);
  const wpx = X(ww);
  const hpx = Y(wh);
  // Stone surround + sill.
  ctx.fillStyle = '#4a4f63';
  ctx.fillRect(x - S(0.006), y - S(0.006), wpx + S(0.012), hpx + S(0.01));
  ctx.fillStyle = '#5a5f74';
  ctx.fillRect(x - S(0.009), y + hpx + S(0.004), wpx + S(0.018), S(0.007));

  if (opts.lit === false) {
    const g = ctx.createLinearGradient(x, y, x + wpx, y + hpx);
    g.addColorStop(0, '#1a2236');
    g.addColorStop(1, '#10182a');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, wpx, hpx);
    // Faint moon sheen on dark glass.
    ctx.fillStyle = 'rgba(190,205,240,0.13)';
    ctx.beginPath();
    ctx.moveTo(x + wpx * 0.12, y + hpx);
    ctx.lineTo(x + wpx * 0.55, y);
    ctx.lineTo(x + wpx * 0.78, y);
    ctx.lineTo(x + wpx * 0.35, y + hpx);
    ctx.closePath();
    ctx.fill();
  } else {
    const g = ctx.createRadialGradient(
      x + wpx / 2, y + hpx * 0.42, S(0.006),
      x + wpx / 2, y + hpx / 2, wpx * 0.95,
    );
    // The final night's lamps burn deeper orange against the
    // near-black sky; earlier nights keep a paler gold.
    const ember = moodName === 'ember';
    g.addColorStop(0, ember ? '#ffd98a' : '#ffe3a1');
    g.addColorStop(0.55, ember ? '#f09a3c' : '#f2bc5e');
    g.addColorStop(1, ember ? '#a85a1e' : '#c07f33');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, wpx, hpx);
    // Warm spill onto the wall below.
    const spill = ctx.createRadialGradient(x + wpx / 2, y + hpx, 2, x + wpx / 2, y + hpx, wpx * 1.5);
    spill.addColorStop(0, 'rgba(242,188,94,0.20)');
    spill.addColorStop(1, 'rgba(242,188,94,0)');
    ctx.fillStyle = spill;
    ctx.fillRect(x - wpx, y + hpx * 0.4, wpx * 3, hpx * 1.6);
  }

  // Curtains: gathered at both sides, colour is a variant axis.
  if (opts.curtain) {
    ctx.fillStyle = opts.curtain;
    for (const side of [0, 1]) {
      const cxp = side === 0 ? x : x + wpx;
      const dir = side === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(cxp, y);
      ctx.quadraticCurveTo(cxp + dir * wpx * 0.34, y + hpx * 0.3, cxp + dir * wpx * 0.2, y + hpx * 0.62);
      ctx.quadraticCurveTo(cxp + dir * wpx * 0.3, y + hpx * 0.85, cxp + dir * wpx * 0.24, y + hpx);
      ctx.lineTo(cxp, y + hpx);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillRect(x, y, wpx, hpx * 0.1); // pelmet
  }

  // A figure standing in the lamplight, back to the garden.
  if (opts.figure) {
    ctx.fillStyle = 'rgba(38,26,34,0.88)';
    const fx = x + wpx * 0.52;
    ctx.beginPath();
    ctx.arc(fx, y + hpx * 0.34, wpx * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(fx - wpx * 0.3, y + hpx);
    ctx.quadraticCurveTo(fx - wpx * 0.26, y + hpx * 0.52, fx, y + hpx * 0.5);
    ctx.quadraticCurveTo(fx + wpx * 0.26, y + hpx * 0.52, fx + wpx * 0.3, y + hpx);
    ctx.closePath();
    ctx.fill();
  }

  // Cross-frame mullions (one window can lose them).
  if (opts.mullion !== false) {
    ctx.fillStyle = 'rgba(24,20,28,0.85)';
    ctx.fillRect(x + wpx / 2 - S(0.0022), y, S(0.0044), hpx);
    ctx.fillRect(x, y + hpx / 2 - S(0.0022), wpx, S(0.0044));
  }
  ctx.strokeStyle = 'rgba(16,14,22,0.9)';
  ctx.lineWidth = Math.max(1, S(0.0024));
  ctx.strokeRect(x, y, wpx, hpx);

  // Shutters, open flat to the wall or swung shut over the glass.
  if (opts.shutters) {
    ctx.fillStyle = '#2c4438';
    if (opts.shutters === 'shut') {
      ctx.fillRect(x, y, wpx / 2 - 1, hpx);
      ctx.fillRect(x + wpx / 2 + 1, y, wpx / 2 - 1, hpx);
      ctx.strokeStyle = 'rgba(10,16,12,0.7)';
      for (let i = 1; i < 6; i++) {
        const ly = y + (hpx / 6) * i;
        ctx.beginPath(); ctx.moveTo(x + 2, ly); ctx.lineTo(x + wpx - 2, ly); ctx.stroke();
      }
    } else {
      ctx.fillRect(x - wpx * 0.52, y, wpx * 0.46, hpx);
      ctx.fillRect(x + wpx * 1.06, y, wpx * 0.46, hpx);
      ctx.strokeStyle = 'rgba(10,16,12,0.55)';
      for (let i = 1; i < 6; i++) {
        const ly = y + (hpx / 6) * i;
        ctx.beginPath();
        ctx.moveTo(x - wpx * 0.5, ly); ctx.lineTo(x - wpx * 0.08, ly);
        ctx.moveTo(x + wpx * 1.08, ly); ctx.lineTo(x + wpx * 1.5, ly);
        ctx.stroke();
      }
    }
  }

  // Window box with flowers; the bloom colour can change.
  if (opts.box) {
    ctx.fillStyle = '#3a2c22';
    ctx.fillRect(x - S(0.004), y + hpx + S(0.008), wpx + S(0.008), S(0.016));
    ctx.fillStyle = '#223d2a';
    ctx.beginPath();
    ctx.ellipse(x + wpx / 2, y + hpx + S(0.008), wpx * 0.55, S(0.011), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = opts.box;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(x + wpx * (0.08 + i * 0.14), y + hpx + S(0.004 + (i % 2) * 0.006), S(0.005), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSmoke(ctx, X, Y, S, cx, baseY, lean) {
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const px = X(cx + lean * t * t * 0.055 + Math.sin(t * 5.2) * 0.006);
    const py = Y(baseY - t * 0.085);
    const r = S(0.012 + t * 0.026);
    const g = ctx.createRadialGradient(px, py, r * 0.15, px, py, r);
    g.addColorStop(0, `rgba(196,204,222,${0.34 - t * 0.2})`);
    g.addColorStop(1, 'rgba(196,204,222,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawManor(ctx, w, h, X, Y, S, rand, has) {
  // --- towers (behind the main block) ---
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 0.165 : 0.695;
    const x1 = side === 0 ? 0.305 : 0.835;
    const cx = (x0 + x1) / 2;
    ctx.fillStyle = wallGradient(ctx, X, Y, x0, x1, '#39405a', '#232839');
    ctx.fillRect(X(x0), Y(0.285), X(x1 - x0), Y(0.4));
    // Conical roof with tile arcs.
    const roof = ctx.createLinearGradient(X(x0 - 0.02), 0, X(x1 + 0.02), 0);
    roof.addColorStop(0, '#1a2238');
    roof.addColorStop(0.5, '#323e5e');
    roof.addColorStop(1, '#161e32');
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(X(x0 - 0.022), Y(0.29));
    ctx.quadraticCurveTo(X(cx - 0.03), Y(0.225), X(cx), Y(0.192));
    ctx.quadraticCurveTo(X(cx + 0.03), Y(0.225), X(x1 + 0.022), Y(0.29));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,155,195,0.16)';
    ctx.lineWidth = Math.max(1, S(0.0018));
    for (let i = 1; i <= 3; i++) {
      const ty = 0.29 - i * 0.026;
      const spread = 0.085 - i * 0.02;
      ctx.beginPath();
      ctx.moveTo(X(cx - spread), Y(ty));
      ctx.quadraticCurveTo(X(cx), Y(ty + 0.012), X(cx + spread), Y(ty));
      ctx.stroke();
    }
    // Finial ball.
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(X(cx), Y(0.19), S(0.006), 0, Math.PI * 2);
    ctx.fill();
  }
  if (has('crow')) drawCrow(ctx, X(0.765), Y(0.178), S(0.03));

  // --- main block + roof ---
  ctx.fillStyle = wallGradient(ctx, X, Y, 0.28, 0.72, '#3d435e', '#272c40');
  ctx.fillRect(X(0.28), Y(0.415), X(0.44), Y(0.27));
  const roofG = ctx.createLinearGradient(0, Y(0.33), 0, Y(0.425));
  roofG.addColorStop(0, '#232c47');
  roofG.addColorStop(1, '#151b2e');
  ctx.fillStyle = roofG;
  ctx.beginPath();
  ctx.moveTo(X(0.265), Y(0.425));
  ctx.lineTo(X(0.36), Y(0.335));
  ctx.lineTo(X(0.64), Y(0.335));
  ctx.lineTo(X(0.735), Y(0.425));
  ctx.closePath();
  ctx.fill();
  // Shingle rows.
  ctx.strokeStyle = 'rgba(140,155,195,0.13)';
  for (let i = 1; i <= 4; i++) {
    const ty = 0.425 - i * 0.019;
    const inset = i * 0.02;
    ctx.beginPath();
    ctx.moveTo(X(0.265 + inset), Y(ty));
    ctx.lineTo(X(0.735 - inset), Y(ty));
    ctx.stroke();
  }
  // The lie: a pale patch where shingles have slipped away.
  if (has('shingle')) {
    ctx.fillStyle = 'rgba(122,110,92,0.85)';
    ctx.beginPath();
    ctx.moveTo(X(0.538), Y(0.378));
    ctx.lineTo(X(0.582), Y(0.378));
    ctx.lineTo(X(0.578), Y(0.352));
    ctx.lineTo(X(0.542), Y(0.352));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,52,40,0.8)';
    ctx.stroke();
  }
  // Cornice + plinth.
  ctx.fillStyle = '#565d78';
  ctx.fillRect(X(0.275), Y(0.415), X(0.45), Y(0.012));
  ctx.fillStyle = '#1d2233';
  ctx.fillRect(X(0.16), Y(0.672), X(0.68), Y(0.016));
  // Stone coursing, faint.
  ctx.strokeStyle = 'rgba(160,170,200,0.07)';
  for (let i = 1; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo(X(0.28), Y(0.415 + i * 0.038));
    ctx.lineTo(X(0.72), Y(0.415 + i * 0.038));
    ctx.stroke();
  }

  // --- chimneys + smoke ---
  for (const cx of [0.355, 0.645]) {
    ctx.fillStyle = '#4a3f42';
    ctx.fillRect(X(cx - 0.02), Y(0.278), X(0.04), Y(0.09));
    ctx.fillStyle = '#5d4f52';
    ctx.fillRect(X(cx - 0.026), Y(0.27), X(0.052), Y(0.012));
    ctx.fillStyle = '#2c2428';
    ctx.fillRect(X(cx - 0.013), Y(0.262), X(0.011), Y(0.01));
    ctx.fillRect(X(cx + 0.003), Y(0.262), X(0.011), Y(0.01));
  }
  // Left smoke normally leans with the wind (left); the lie leans
  // against it. Right smoke normally rises; the lie is its absence.
  drawSmoke(ctx, X, Y, S, 0.355, 0.26, has('smoke-left') ? 1 : -1);
  if (!has('smoke-right')) drawSmoke(ctx, X, Y, S, 0.645, 0.26, -1);

  // --- central clock gable ---
  ctx.fillStyle = wallGradient(ctx, X, Y, 0.44, 0.56, '#4d5574', '#303650');
  ctx.fillRect(X(0.44), Y(0.255), X(0.12), Y(0.175));
  ctx.strokeStyle = 'rgba(201,168,92,0.55)';
  ctx.lineWidth = Math.max(1, S(0.002));
  ctx.strokeRect(X(0.44), Y(0.255), X(0.12), Y(0.175));
  const spire = ctx.createLinearGradient(X(0.43), 0, X(0.57), 0);
  spire.addColorStop(0, '#1c2438');
  spire.addColorStop(0.5, '#33405f');
  spire.addColorStop(1, '#182034');
  ctx.fillStyle = spire;
  ctx.beginPath();
  ctx.moveTo(X(0.43), Y(0.258));
  ctx.lineTo(X(0.5), Y(0.158));
  ctx.lineTo(X(0.57), Y(0.258));
  ctx.closePath();
  ctx.fill();
  // Shingle arcs on the spire so it reads as a roof, not a kite.
  ctx.strokeStyle = 'rgba(150,168,210,0.22)';
  for (let i = 1; i <= 3; i++) {
    const ty = 0.258 - i * 0.026;
    const spread = 0.07 - i * 0.018;
    ctx.beginPath();
    ctx.moveTo(X(0.5 - spread), Y(ty));
    ctx.quadraticCurveTo(X(0.5), Y(ty + 0.01), X(0.5 + spread), Y(ty));
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(233,196,106,0.65)';
  ctx.lineWidth = Math.max(1.2, S(0.0026));
  ctx.beginPath();
  ctx.moveTo(X(0.43), Y(0.258)); ctx.lineTo(X(0.5), Y(0.158)); ctx.lineTo(X(0.57), Y(0.258));
  ctx.stroke();
  drawWeathervane(ctx, X, Y, S, has('weathervane') ? -1 : 1);
  drawClock(ctx, X, Y, S, has('clock'));
  drawWindow(ctx, X, Y, S, 0.5, 0.39, 0.034, 0.046, { lit: true });

  // --- dormers ---
  drawDormer(ctx, X, Y, S, 0.4, { lit: !has('dormer-left') });
  drawDormer(ctx, X, Y, S, 0.6, {
    lit: true,
    curtain: has('dormer-right') ? '#5e2f45' : null,
  });

  // --- windows: towers ---
  drawWindow(ctx, X, Y, S, 0.235, 0.4, 0.046, 0.064, {
    lit: !has('tower-window-left'),
    curtain: '#6e3040',
  });
  drawWindow(ctx, X, Y, S, 0.235, 0.5, 0.046, 0.064, { lit: true });
  drawWindow(ctx, X, Y, S, 0.235, 0.6, 0.046, 0.064, { lit: false });
  drawWindow(ctx, X, Y, S, 0.765, 0.4, 0.046, 0.064, {
    lit: true,
    curtain: has('tower-window-right') ? '#2f5a5e' : '#6e3040',
  });
  drawWindow(ctx, X, Y, S, 0.765, 0.5, 0.046, 0.064, { lit: false });
  drawWindow(ctx, X, Y, S, 0.765, 0.6, 0.046, 0.064, { lit: true, curtain: '#6e3040' });

  // --- windows: main block ---
  drawWindow(ctx, X, Y, S, 0.345, 0.505, 0.05, 0.07, {
    lit: true, mullion: !has('mullion'),
  });
  drawWindow(ctx, X, Y, S, 0.425, 0.505, 0.05, 0.07, {
    lit: true, figure: has('window-figure'),
  });
  drawWindow(ctx, X, Y, S, 0.575, 0.505, 0.05, 0.07, {
    lit: true, curtain: has('curtain') ? '#4a2f5e' : '#7a2e3a',
  });
  drawWindow(ctx, X, Y, S, 0.655, 0.505, 0.05, 0.07, { lit: false });
  drawWindow(ctx, X, Y, S, 0.345, 0.58, 0.05, 0.07, {
    lit: true, shutters: has('shutters') ? 'shut' : 'open',
  });
  drawWindow(ctx, X, Y, S, 0.425, 0.58, 0.05, 0.07, { lit: false });
  drawWindow(ctx, X, Y, S, 0.575, 0.58, 0.05, 0.07, { lit: true, curtain: '#7a2e3a' });
  drawWindow(ctx, X, Y, S, 0.655, 0.58, 0.05, 0.07, {
    lit: true, box: has('window-box') ? '#c9a0c8' : '#c85a6a',
  });

  drawDoor(ctx, X, Y, S, has);
  drawIvy(ctx, X, Y, S, rand, has('ivy'));
}

function drawWeathervane(ctx, X, Y, S, dir) {
  const cx = X(0.5);
  ctx.strokeStyle = '#c8b280';
  ctx.lineWidth = Math.max(1.2, S(0.0026));
  ctx.beginPath();
  ctx.moveTo(cx, Y(0.16));
  ctx.lineTo(cx, Y(0.118));
  ctx.stroke();
  // Arrow + tail fin; `dir` flips which way it points.
  ctx.fillStyle = '#c8b280';
  const ay = Y(0.128);
  ctx.beginPath();
  ctx.moveTo(cx + dir * S(0.034), ay);
  ctx.lineTo(cx + dir * S(0.016), ay - S(0.008));
  ctx.lineTo(cx + dir * S(0.016), ay + S(0.008));
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(Math.min(cx, cx - dir * S(0.03)), ay - S(0.0016), S(0.03), S(0.0032));
  ctx.beginPath();
  ctx.moveTo(cx - dir * S(0.03), ay - S(0.011));
  ctx.lineTo(cx - dir * S(0.016), ay);
  ctx.lineTo(cx - dir * S(0.03), ay + S(0.011));
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, Y(0.142), S(0.005), 0, Math.PI * 2);
  ctx.fill();
}

function drawClock(ctx, X, Y, S, lateHour) {
  const cx = X(0.5);
  const cy = Y(0.305);
  const r = S(0.037);
  const glow = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 2.1);
  glow.addColorStop(0, 'rgba(245,230,190,0.22)');
  glow.addColorStop(1, 'rgba(245,230,190,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#efe6c8';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6f3c';
  ctx.lineWidth = S(0.006);
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#3a3428';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.sin(a) * r * 0.8, cy - Math.cos(a) * r * 0.8, S(i % 3 === 0 ? 0.0034 : 0.002), 0, Math.PI * 2);
    ctx.fill();
  }
  // Left painting: ten to twelve. Right painting: twenty past.
  const hourA = (lateHour ? 0.36 : 11.83) / 12 * Math.PI * 2;
  const minA = (lateHour ? 20 : 50) / 60 * Math.PI * 2;
  ctx.strokeStyle = '#2c2620';
  ctx.lineCap = 'round';
  ctx.lineWidth = S(0.005);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(hourA) * r * 0.52, cy - Math.cos(hourA) * r * 0.52);
  ctx.stroke();
  ctx.lineWidth = S(0.0034);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(minA) * r * 0.76, cy - Math.cos(minA) * r * 0.76);
  ctx.stroke();
  ctx.fillStyle = '#8a6f3c';
  ctx.beginPath(); ctx.arc(cx, cy, S(0.004), 0, Math.PI * 2); ctx.fill();
}

function drawDormer(ctx, X, Y, S, cx, opts) {
  ctx.fillStyle = '#333a52';
  ctx.fillRect(X(cx - 0.028), Y(0.378), X(0.056), Y(0.048));
  ctx.fillStyle = '#1a2136';
  ctx.beginPath();
  ctx.moveTo(X(cx - 0.036), Y(0.38));
  ctx.lineTo(X(cx), Y(0.348));
  ctx.lineTo(X(cx + 0.036), Y(0.38));
  ctx.closePath();
  ctx.fill();
  drawWindow(ctx, X, Y, S, cx, 0.402, 0.034, 0.04, opts);
}

function drawCrow(ctx, cx, cy, s) {
  ctx.fillStyle = '#0b0e18';
  // Tail, body, head, beak — a perched silhouette.
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.2, cy + s * 0.25);
  ctx.lineTo(cx - s * 0.95, cy + s * 0.75);
  ctx.lineTo(cx - s * 0.62, cy + s * 0.82);
  ctx.lineTo(cx + s * 0.05, cy + s * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, cy, s * 0.52, s * 0.38, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + s * 0.42, cy - s * 0.42, s * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.66, cy - s * 0.46);
  ctx.lineTo(cx + s * 1.02, cy - s * 0.34);
  ctx.lineTo(cx + s * 0.64, cy - s * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0b0e18';
  ctx.lineWidth = Math.max(1, s * 0.07);
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.05, cy + s * 0.34); ctx.lineTo(cx - s * 0.05, cy + s * 0.62);
  ctx.moveTo(cx + s * 0.18, cy + s * 0.3); ctx.lineTo(cx + s * 0.18, cy + s * 0.62);
  ctx.stroke();
  ctx.fillStyle = '#e9c46a';
  ctx.beginPath();
  ctx.arc(cx + s * 0.5, cy - s * 0.48, Math.max(1, s * 0.055), 0, Math.PI * 2);
  ctx.fill();
}

function drawDoor(ctx, X, Y, S, has) {
  // Stone arch surround.
  ctx.fillStyle = '#565d78';
  ctx.beginPath();
  ctx.moveTo(X(0.458), Y(0.685));
  ctx.lineTo(X(0.458), Y(0.575));
  ctx.quadraticCurveTo(X(0.5), Y(0.532), X(0.542), Y(0.575));
  ctx.lineTo(X(0.542), Y(0.685));
  ctx.closePath();
  ctx.fill();
  // Door leaf with fanlight.
  const g = ctx.createLinearGradient(X(0.466), 0, X(0.534), 0);
  g.addColorStop(0, '#2e1f22');
  g.addColorStop(0.5, '#453038');
  g.addColorStop(1, '#2a1c20');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(X(0.466), Y(0.685));
  ctx.lineTo(X(0.466), Y(0.578));
  ctx.quadraticCurveTo(X(0.5), Y(0.54), X(0.534), Y(0.578));
  ctx.lineTo(X(0.534), Y(0.685));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,214,140,0.9)';
  ctx.beginPath();
  ctx.moveTo(X(0.472), Y(0.578));
  ctx.quadraticCurveTo(X(0.5), Y(0.548), X(0.528), Y(0.578));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,16,0.8)';
  ctx.lineWidth = Math.max(1, S(0.002));
  ctx.beginPath();
  ctx.moveTo(X(0.5), Y(0.685)); ctx.lineTo(X(0.5), Y(0.578));
  ctx.stroke();
  ctx.fillStyle = GOLD;
  for (const dx of [-0.006, 0.006]) {
    ctx.beginPath();
    ctx.arc(X(0.5 + dx), Y(0.632), S(0.0035), 0, Math.PI * 2);
    ctx.fill();
  }
  // The wreath — present in one painting, gone in the other.
  if (!has('wreath')) {
    ctx.strokeStyle = '#2c4a34';
    ctx.lineWidth = S(0.011);
    ctx.beginPath();
    ctx.arc(X(0.5), Y(0.605), S(0.02), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#c85a6a';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.arc(X(0.5) + Math.cos(a) * S(0.02), Y(0.605) + Math.sin(a) * S(0.02), S(0.0034), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#a83a4a';
    ctx.beginPath();
    ctx.moveTo(X(0.5), Y(0.628));
    ctx.lineTo(X(0.488), Y(0.642)); ctx.lineTo(X(0.497), Y(0.642));
    ctx.lineTo(X(0.5), Y(0.634)); ctx.lineTo(X(0.503), Y(0.642));
    ctx.lineTo(X(0.512), Y(0.642));
    ctx.closePath();
    ctx.fill();
  }
  // Porch lanterns flanking the door.
  drawLantern(ctx, X, Y, S, 0.448, 0.585, 1);
  drawLantern(ctx, X, Y, S, 0.552, 0.585, 1);
  // Steps.
  ctx.fillStyle = '#3c4157';
  ctx.fillRect(X(0.452), Y(0.685), X(0.096), Y(0.01));
  ctx.fillStyle = '#31364a';
  ctx.fillRect(X(0.44), Y(0.695), X(0.12), Y(0.01));
  // The lie: a parcel left on the step.
  if (has('parcel')) {
    ctx.fillStyle = '#8a6f4d';
    ctx.fillRect(X(0.434), Y(0.652), X(0.032), Y(0.026));
    ctx.fillStyle = '#755c3e';
    ctx.fillRect(X(0.434), Y(0.652), X(0.032), Y(0.007));
    ctx.strokeStyle = '#d9c9a3';
    ctx.lineWidth = Math.max(1, S(0.002));
    ctx.beginPath();
    ctx.moveTo(X(0.45), Y(0.652)); ctx.lineTo(X(0.45), Y(0.678));
    ctx.moveTo(X(0.434), Y(0.665)); ctx.lineTo(X(0.466), Y(0.665));
    ctx.stroke();
  }
}

function drawIvy(ctx, X, Y, S, rand, tall) {
  // Ivy climbing the left tower. Both paintings have a real,
  // leafy patch — the honest one stops below the shutter line,
  // the lying one keeps creeping up past it, brighter and
  // berry-dotted, so the difference is height and vigour rather
  // than presence versus bare wall. The leaf scatter is rolled
  // identically either way; only where it lands changes.
  const leaves = [];
  for (let i = 0; i < 150; i++) {
    leaves.push([rand(), rand(), rand()]);
  }
  // A woody stem under the leaves, reaching as high as they do.
  const top = tall ? 0.435 : 0.54;
  ctx.strokeStyle = 'rgba(30,42,30,0.9)';
  ctx.lineWidth = Math.max(1.5, S(0.004));
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(X(0.205), Y(0.69));
  ctx.quadraticCurveTo(X(0.196), Y((0.69 + top) / 2), X(0.208), Y(top + 0.015));
  ctx.stroke();
  for (const [u, v, s] of leaves) {
    const ly = 0.685 - v * (0.685 - top);
    const spread = 0.03 * (1 - v * 0.5);
    const lx = 0.205 + (u - 0.5) * 2 * spread;
    const lush = tall && v > 0.45;
    ctx.fillStyle = lush
      ? (s > 0.5 ? 'rgba(72,128,74,0.95)' : 'rgba(52,102,60,0.95)')
      : (s > 0.5 ? 'rgba(50,94,60,0.92)' : 'rgba(36,70,46,0.92)');
    ctx.beginPath();
    ctx.ellipse(
      X(lx), Y(ly),
      S(0.008 + s * 0.0065), S(0.0058 + s * 0.0045),
      u * 3, 0, Math.PI * 2,
    );
    ctx.fill();
    // Pale berries only on the overgrown upper reach — a second,
    // smaller tell for eyes that found the height first.
    if (lush && s > 0.78) {
      ctx.fillStyle = 'rgba(214,224,196,0.9)';
      ctx.beginPath();
      ctx.arc(X(lx + 0.006), Y(ly - 0.006), S(0.0034), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// A hanging lantern. `flames` is a variant axis: one flame is
// honest, two is a lie worth a gold ring.
function drawLantern(ctx, X, Y, S, cx, cy, flames) {
  const glow = ctx.createRadialGradient(X(cx), Y(cy), 2, X(cx), Y(cy), S(0.055));
  glow.addColorStop(0, 'rgba(255,196,96,0.4)');
  glow.addColorStop(1, 'rgba(255,196,96,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(X(cx), Y(cy), S(0.055), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#14161f';
  ctx.fillRect(X(cx - 0.013), Y(cy - 0.022), X(0.026), Y(0.004));
  ctx.fillRect(X(cx - 0.011), Y(cy + 0.018), X(0.022), Y(0.004));
  ctx.fillStyle = 'rgba(255,222,150,0.92)';
  ctx.fillRect(X(cx - 0.010), Y(cy - 0.018), X(0.02), Y(0.036));
  ctx.fillStyle = '#ff8a2a';
  const offsets = flames === 2 ? [-0.005, 0.005] : [0];
  for (const dx of offsets) {
    ctx.beginPath();
    ctx.ellipse(X(cx + dx), Y(cy + 0.002), S(0.0038), S(0.009), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(10,10,16,0.9)';
  ctx.lineWidth = Math.max(1, S(0.0018));
  ctx.strokeRect(X(cx - 0.010), Y(cy - 0.018), X(0.02), Y(0.036));
}

// ---------------------------------------------------------------- garden

function drawGarden(ctx, w, h, X, Y, S, rand, has) {
  // Lawn.
  const lawn = ctx.createLinearGradient(0, Y(0.68), 0, h);
  lawn.addColorStop(0, mood.lawn[0]);
  lawn.addColorStop(0.5, mood.lawn[1]);
  lawn.addColorStop(1, mood.lawn[2]);
  ctx.fillStyle = lawn;
  ctx.fillRect(0, Y(0.68), w, h - Y(0.68));
  // Wet-grass sparkle.
  for (let i = 0; i < 220; i++) {
    const gx = rand();
    const gy = 0.69 + rand() * 0.3;
    ctx.fillStyle = `rgba(170,210,180,${0.05 + rand() * 0.1})`;
    ctx.fillRect(X(gx), Y(gy), S(0.006), Math.max(1, S(0.0016)));
  }

  drawPath(ctx, X, Y, S, rand);
  drawPuddles(ctx, X, Y, S, has);
  drawFountain(ctx, X, Y, S, has('fountain'));
  drawStatue(ctx, X, Y, S, has('statue'));
  drawBushes(ctx, X, Y, S, rand, has);
  drawTree(ctx, X, Y, S, rand, 0.078, 1);
  drawTree(ctx, X, Y, S, rand, 0.922, -1);
  drawOwl(ctx, X, Y, S, has('owl'));
  if (has('tree-lantern')) {
    ctx.strokeStyle = 'rgba(12,12,18,0.9)';
    ctx.lineWidth = Math.max(1, S(0.002));
    ctx.beginPath();
    ctx.moveTo(X(0.885), Y(0.415));
    ctx.lineTo(X(0.885), Y(0.44));
    ctx.stroke();
    drawLantern(ctx, X, Y, S, 0.885, 0.46, 1);
  }
  drawFence(ctx, X, Y, S, has);
  drawCat(ctx, X, Y, S, has('cat'));
  drawPathLantern(ctx, X, Y, S, 0.345, 1);
  drawPathLantern(ctx, X, Y, S, 0.655, has('path-lantern') ? 2 : 1);
  drawFlowerbeds(ctx, X, Y, S, rand, has('flowers'));
}

function drawPath(ctx, X, Y, S, rand) {
  // Stone path from the door steps, through the gate, to the
  // viewer's feet. Perspective trapezoid with slab joints.
  const g = ctx.createLinearGradient(0, Y(0.7), 0, Y(1));
  g.addColorStop(0, '#4b4e5e');
  g.addColorStop(1, '#33363f');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(X(0.462), Y(0.702));
  ctx.lineTo(X(0.538), Y(0.702));
  ctx.lineTo(X(0.645), Y(1));
  ctx.lineTo(X(0.355), Y(1));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,18,26,0.55)';
  ctx.lineWidth = Math.max(1, S(0.0022));
  for (let i = 1; i < 7; i++) {
    const t = i / 7;
    const ty = 0.702 + t * 0.298;
    const half = 0.038 + t * 0.107;
    ctx.beginPath();
    ctx.moveTo(X(0.5 - half), Y(ty));
    ctx.lineTo(X(0.5 + half), Y(ty));
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(X(0.5), Y(0.702));
  ctx.lineTo(X(0.5), Y(1));
  ctx.stroke();
  // Wet sheen down the middle, catching the door light.
  const sheen = ctx.createLinearGradient(0, Y(0.7), 0, Y(1));
  sheen.addColorStop(0, 'rgba(255,205,120,0.20)');
  sheen.addColorStop(1, 'rgba(255,205,120,0.03)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.moveTo(X(0.482), Y(0.702));
  ctx.lineTo(X(0.518), Y(0.702));
  ctx.lineTo(X(0.56), Y(1));
  ctx.lineTo(X(0.44), Y(1));
  ctx.closePath();
  ctx.fill();
  void rand;
}

function puddleBase(ctx, X, Y, S, cx, cy, rx) {
  const g = ctx.createRadialGradient(X(cx), Y(cy), S(0.01), X(cx), Y(cy), S(rx));
  g.addColorStop(0, '#42597a');
  g.addColorStop(0.75, '#2c405c');
  g.addColorStop(1, 'rgba(30,46,68,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(cy), S(rx), S(rx * 0.34), 0, 0, Math.PI * 2);
  ctx.fill();
  // Bright rim where the water meets wet grass, and a soft sky
  // sheen across the top half — puddles are mirrors, not holes.
  ctx.strokeStyle = 'rgba(190,214,245,0.4)';
  ctx.lineWidth = Math.max(1, S(0.002));
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(cy), S(rx * 0.97), S(rx * 0.325), 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  const sheen = ctx.createLinearGradient(0, Y(cy - rx * 0.34), 0, Y(cy + rx * 0.1));
  sheen.addColorStop(0, 'rgba(200,220,250,0.20)');
  sheen.addColorStop(1, 'rgba(200,220,250,0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(cy - rx * 0.08), S(rx * 0.88), S(rx * 0.24), 0, 0, Math.PI * 2);
  ctx.fill();
  // Rain rings.
  ctx.strokeStyle = 'rgba(190,210,240,0.35)';
  ctx.lineWidth = Math.max(1, S(0.0016));
  for (const [dx, dy, rr] of [[-0.4, 0.1, 0.16], [0.25, -0.15, 0.12], [0.55, 0.2, 0.09]]) {
    ctx.beginPath();
    ctx.ellipse(X(cx + dx * rx), Y(cy + dy * rx * 0.34), S(rx * rr), S(rx * rr * 0.36), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPuddles(ctx, X, Y, S, has) {
  puddleBase(ctx, X, Y, S, 0.295, 0.9, 0.085);
  // Left puddle normally mirrors a warm window; the lie mirrors
  // the moon instead — a pale disc with a shimmering tail.
  // A lantern's reflection trembles at the puddle's near edge in
  // both paintings — the path lantern stands just uphill of it.
  const lanternShimmer = (cx, topY, strength) => {
    for (let i = 0; i < 5; i++) {
      const ww = (0.014 - i * 0.0016) * strength;
      ctx.fillStyle = `rgba(255,196,96,${0.5 - i * 0.08})`;
      ctx.fillRect(X(cx - ww / 2 + (i % 2 ? 0.0016 : -0.0016)), Y(topY + i * 0.0062), X(ww), Math.max(1, S(0.0024)));
    }
  };
  if (has('puddle')) {
    // The moon, mirrored: a bright disc with a broken silver
    // tail running down the water toward the viewer.
    const mg = ctx.createRadialGradient(X(0.295), Y(0.894), S(0.004), X(0.295), Y(0.894), S(0.045));
    mg.addColorStop(0, 'rgba(245,242,218,0.55)');
    mg.addColorStop(1, 'rgba(245,242,218,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.ellipse(X(0.295), Y(0.898), S(0.045), S(0.02), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(248,245,224,0.95)';
    ctx.beginPath();
    ctx.ellipse(X(0.295), Y(0.894), S(0.023), S(0.008), 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const ww = 0.02 - i * 0.0032;
      ctx.fillStyle = `rgba(240,238,210,${0.55 - i * 0.09})`;
      ctx.fillRect(X(0.295 - ww / 2 + (i % 2 ? 0.002 : -0.002)), Y(0.903 + i * 0.006), X(ww), Math.max(1, S(0.0024)));
    }
  } else {
    // Honest water mirrors the warm windows instead: a taller,
    // richer column of gold, unmistakably not moonlight.
    for (let i = 0; i < 6; i++) {
      const ww = 0.026 - i * 0.0034;
      ctx.fillStyle = `rgba(242,188,94,${0.62 - i * 0.08})`;
      ctx.fillRect(X(0.295 - ww / 2 + (i % 2 ? 0.0022 : -0.0022)), Y(0.886 + i * 0.0068), X(ww), Math.max(1, S(0.003)));
    }
    lanternShimmer(0.345, 0.9, 0.8);
  }

  puddleBase(ctx, X, Y, S, 0.705, 0.915, 0.075);
  lanternShimmer(0.668, 0.902, 1);
  // Right puddle is plain water — unless a window glitters in it,
  // a second, brighter column beside the lantern's own.
  if (has('puddle-right')) {
    const wg = ctx.createRadialGradient(X(0.718), Y(0.912), S(0.004), X(0.718), Y(0.912), S(0.04));
    wg.addColorStop(0, 'rgba(255,214,140,0.5)');
    wg.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.ellipse(X(0.718), Y(0.914), S(0.04), S(0.017), 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      const ww = 0.024 - Math.abs(i - 2) * 0.0032;
      ctx.fillStyle = `rgba(255,210,128,${0.85 - i * 0.1})`;
      ctx.fillRect(X(0.718 - ww / 2 + (i % 2 ? 0.002 : -0.002)), Y(0.898 + i * 0.0068), X(ww), Math.max(1, S(0.003)));
    }
  }
}

function drawFountain(ctx, X, Y, S, silent) {
  const cx = 0.155;
  // Basin.
  ctx.fillStyle = '#3d4356';
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(0.878), S(0.082), S(0.024), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b3044';
  ctx.fillRect(X(cx - 0.082), Y(0.878), X(0.164), Y(0.02));
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(0.898), S(0.082), S(0.02), 0, 0, Math.PI);
  ctx.fill();
  // Water surface.
  ctx.fillStyle = silent ? '#1c2a3e' : '#2e4a66';
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(0.876), S(0.072), S(0.019), 0, 0, Math.PI * 2);
  ctx.fill();
  // Central column + upper tier.
  ctx.fillStyle = '#454c64';
  ctx.fillRect(X(cx - 0.009), Y(0.8), X(0.018), Y(0.078));
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(0.8), S(0.04), S(0.012), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(X(cx - 0.005), Y(0.768), X(0.01), Y(0.034));
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(X(cx), Y(0.762), S(0.007), 0, Math.PI * 2);
  ctx.fill();
  if (!silent) {
    // Arcing jets, pale against the dark lawn.
    ctx.strokeStyle = 'rgba(196,224,248,0.75)';
    ctx.lineWidth = Math.max(1.2, S(0.0028));
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(X(cx), Y(0.766));
      ctx.quadraticCurveTo(X(cx + dir * 0.045), Y(0.782), X(cx + dir * 0.062), Y(0.87));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(X(cx + dir * 0.036), Y(0.802));
      ctx.quadraticCurveTo(X(cx + dir * 0.07), Y(0.822), X(cx + dir * 0.074), Y(0.872));
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(220,238,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(X(cx), Y(0.762));
    ctx.quadraticCurveTo(X(cx + 0.004), Y(0.728), X(cx + 0.001), Y(0.796));
    ctx.stroke();
    // Splash sparkle.
    ctx.fillStyle = 'rgba(220,238,255,0.8)';
    for (const dx of [-0.062, -0.03, 0.03, 0.062]) {
      ctx.beginPath();
      ctx.arc(X(cx + dx), Y(0.87), S(0.003), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStatue(ctx, X, Y, S, orb) {
  const cx = 0.85;
  // Pedestal.
  ctx.fillStyle = '#3a4054';
  ctx.fillRect(X(cx - 0.042), Y(0.862), X(0.084), Y(0.014));
  ctx.fillStyle = '#2f3448';
  ctx.fillRect(X(cx - 0.032), Y(0.876), X(0.064), Y(0.038));
  ctx.fillStyle = '#454c64';
  ctx.fillRect(X(cx - 0.042), Y(0.914), X(0.084), Y(0.012));
  // A worn inscription panel on the pedestal face.
  ctx.strokeStyle = 'rgba(180,190,218,0.35)';
  ctx.lineWidth = Math.max(1, S(0.0018));
  ctx.strokeRect(X(cx - 0.022), Y(0.884), X(0.044), Y(0.024));
  ctx.strokeStyle = 'rgba(180,190,218,0.22)';
  for (const ly of [0.891, 0.897, 0.903]) {
    ctx.beginPath();
    ctx.moveTo(X(cx - 0.016), Y(ly));
    ctx.lineTo(X(cx + 0.016), Y(ly));
    ctx.stroke();
  }
  // Robed figure, stone-grey with a moonlit edge. The silhouette
  // is built in pieces — skirt, waist, chest, shoulders — so she
  // reads as a carved woman rather than a traffic cone in a cloak.
  const g = ctx.createLinearGradient(X(cx - 0.04), 0, X(cx + 0.04), 0);
  g.addColorStop(0, '#4c546e');
  g.addColorStop(0.55, '#6a7290');
  g.addColorStop(1, '#3a4058');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(X(cx - 0.037), Y(0.864));
  ctx.quadraticCurveTo(X(cx - 0.034), Y(0.815), X(cx - 0.02), Y(0.79));
  ctx.quadraticCurveTo(X(cx - 0.023), Y(0.772), X(cx - 0.017), Y(0.758));
  ctx.quadraticCurveTo(X(cx), Y(0.748), X(cx + 0.017), Y(0.758));
  ctx.quadraticCurveTo(X(cx + 0.023), Y(0.772), X(cx + 0.02), Y(0.79));
  ctx.quadraticCurveTo(X(cx + 0.034), Y(0.815), X(cx + 0.037), Y(0.864));
  ctx.closePath();
  ctx.fill();
  // A diagonal sash of drapery across the chest, and a knotted
  // belt at the waist — two carved details that break the cone.
  ctx.strokeStyle = 'rgba(28,32,48,0.55)';
  ctx.lineWidth = S(0.009);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(X(cx - 0.018), Y(0.764));
  ctx.quadraticCurveTo(X(cx + 0.002), Y(0.784), X(cx + 0.02), Y(0.8));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(196,206,232,0.4)';
  ctx.lineWidth = Math.max(1, S(0.0022));
  ctx.beginPath();
  ctx.moveTo(X(cx - 0.018), Y(0.76));
  ctx.quadraticCurveTo(X(cx + 0.002), Y(0.78), X(cx + 0.02), Y(0.796));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(24,28,42,0.65)';
  ctx.lineWidth = S(0.005);
  ctx.beginPath();
  ctx.moveTo(X(cx - 0.021), Y(0.794));
  ctx.quadraticCurveTo(X(cx), Y(0.8), X(cx + 0.021), Y(0.794));
  ctx.stroke();
  ctx.fillStyle = '#7c86a4';
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(0.798), S(0.006), S(0.0075), 0, 0, Math.PI * 2);
  ctx.fill();
  // Drapery folds, alternating shadow and moonlit ridge so the
  // skirt looks gathered rather than poured.
  for (const dx of [-0.02, -0.009, 0.003, 0.014, 0.024]) {
    ctx.strokeStyle = 'rgba(24,28,42,0.5)';
    ctx.lineWidth = Math.max(1, S(0.002));
    ctx.beginPath();
    ctx.moveTo(X(cx + dx * 0.55), Y(0.802));
    ctx.quadraticCurveTo(X(cx + dx), Y(0.832), X(cx + dx * 1.3), Y(0.862));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(205,214,238,0.28)';
    ctx.beginPath();
    ctx.moveTo(X(cx + dx * 0.55 + 0.0035), Y(0.804));
    ctx.quadraticCurveTo(X(cx + dx + 0.0035), Y(0.834), X(cx + dx * 1.3 + 0.0035), Y(0.862));
    ctx.stroke();
  }
  // Hem shadow where the robe meets the plinth.
  ctx.fillStyle = 'rgba(16,19,30,0.45)';
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(0.862), S(0.037), S(0.006), 0, 0, Math.PI * 2);
  ctx.fill();
  // Neck, then shoulders sloping away from it.
  ctx.fillStyle = '#6d7694';
  ctx.fillRect(X(cx - 0.0075), Y(0.742), X(0.015), Y(0.018));
  ctx.fillStyle = '#5d6684';
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(0.762), S(0.028), S(0.0135), 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, generously carved so she reads as a person at thumbnail
  // size, bowed a little toward the path; hair swept into a bun
  // with a carved wave, face in shadow except one moonlit cheek.
  ctx.fillStyle = '#8a94b4';
  ctx.beginPath();
  ctx.ellipse(X(cx - 0.002), Y(0.73), S(0.0205), S(0.0235), 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#565f7c';
  ctx.beginPath();
  ctx.arc(X(cx - 0.002), Y(0.716), S(0.02), Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(X(cx - 0.002), Y(0.726), X(cx - 0.022), Y(0.721));
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(X(cx + 0.016), Y(0.711), S(0.0115), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226,234,252,0.55)';
  ctx.lineWidth = Math.max(1, S(0.0024));
  ctx.beginPath();
  ctx.arc(X(cx - 0.002), Y(0.73), S(0.0205), Math.PI * 1.05, Math.PI * 1.7);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30,34,52,0.55)';
  ctx.beginPath();
  ctx.arc(X(cx - 0.009), Y(0.738), S(0.0085), Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
  // Far arm folded across the waist, gathering the robe.
  ctx.strokeStyle = '#646e8c';
  ctx.lineWidth = S(0.0105);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(X(cx + 0.02), Y(0.77));
  ctx.quadraticCurveTo(X(cx + 0.028), Y(0.79), X(cx + 0.012), Y(0.8));
  ctx.stroke();
  // Outstretched arm, toward the path where it can be seen, with
  // a small open hand. Empty normally; holding light in the lie.
  ctx.strokeStyle = '#767f9c';
  ctx.lineWidth = S(0.011);
  ctx.beginPath();
  ctx.moveTo(X(cx - 0.016), Y(0.766));
  ctx.quadraticCurveTo(X(cx - 0.038), Y(0.776), X(cx - 0.046), Y(0.794));
  ctx.stroke();
  ctx.fillStyle = '#8b95b2';
  ctx.beginPath();
  ctx.ellipse(X(cx - 0.048), Y(0.797), S(0.0075), S(0.0045), -0.5, 0, Math.PI * 2);
  ctx.fill();
  if (orb) {
    // A proper little moon in her hand: wide halo, bright core,
    // so the lie survives being shrunk to a contact-sheet cell.
    const glow = ctx.createRadialGradient(X(cx - 0.048), Y(0.786), 1, X(cx - 0.048), Y(0.786), S(0.08));
    glow.addColorStop(0, 'rgba(255,224,158,0.95)');
    glow.addColorStop(0.4, 'rgba(255,205,120,0.45)');
    glow.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(X(cx - 0.048), Y(0.786), S(0.08), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.arc(X(cx - 0.048), Y(0.786), S(0.0195), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(X(cx - 0.054), Y(0.78), S(0.006), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBushes(ctx, X, Y, S, rand, has) {
  const bush = (cx, cy, r, roses) => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const bx = cx + Math.cos(a) * r * 0.55;
      const by = cy + Math.sin(a) * r * 0.3;
      const g = ctx.createRadialGradient(X(bx), Y(by - r * 0.12), S(0.008), X(bx), Y(by), S(r * 0.62));
      g.addColorStop(0, '#2a4a34');
      g.addColorStop(1, '#16281c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(X(bx), Y(by), S(r * 0.62), S(r * 0.44), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Bloom positions are rolled whether or not they are drawn,
    // so the shared rand sequence never diverges between panels.
    // `roses` is a colour, or false for a plain green bush: the
    // lying bush keeps every bloom but they have drained pale,
    // which reads at a glance far better than blooms vanishing.
    const blooms = [];
    for (let i = 0; i < 13; i++) blooms.push([rand() * Math.PI * 2, rand() * 0.82]);
    if (roses) {
      for (const [a, rr] of blooms) {
        const bx = X(cx + Math.cos(a) * r * rr);
        const by = Y(cy + Math.sin(a) * r * 0.42 * rr);
        ctx.fillStyle = roses;
        ctx.beginPath();
        ctx.arc(bx, by, S(0.0072), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,240,220,0.75)';
        ctx.beginPath();
        ctx.arc(bx - S(0.002), by - S(0.002), S(0.0026), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };
  bush(0.27, 0.662, 0.055, '#c85a6a');
  // The lie: the right-hand roses have turned moon-pale.
  bush(0.73, 0.66, 0.058, has('roses') ? '#e6ddf0' : '#c85a6a');
  bush(0.375, 0.672, 0.04, false);
  bush(0.625, 0.672, 0.04, false);
}

function drawTree(ctx, X, Y, S, rand, cx, dir) {
  // Trunk + branches.
  ctx.strokeStyle = '#1c1712';
  ctx.lineCap = 'round';
  ctx.lineWidth = S(0.026);
  ctx.beginPath();
  ctx.moveTo(X(cx), Y(0.7));
  ctx.quadraticCurveTo(X(cx + dir * 0.012), Y(0.56), X(cx + dir * 0.02), Y(0.46));
  ctx.stroke();
  ctx.lineWidth = S(0.013);
  for (const [ex, ey] of [[0.075, 0.38], [-0.06, 0.4], [0.045, 0.33], [-0.04, 0.32]]) {
    ctx.beginPath();
    ctx.moveTo(X(cx + dir * 0.018), Y(0.48));
    ctx.quadraticCurveTo(X(cx + dir * ex * 0.6), Y((0.48 + ey) / 2), X(cx + dir * ex), Y(ey));
    ctx.stroke();
  }
  // Canopy: layered dark puffs with a moonlit top edge. Kept
  // clear of the tower windows so those lies stay visible.
  for (let i = 0; i < 30; i++) {
    const a = rand() * Math.PI * 2;
    const rr = Math.sqrt(rand());
    const bx = cx + Math.cos(a) * rr * 0.072;
    const by = 0.35 + Math.sin(a) * rr * 0.08;
    const rad = 0.026 + rand() * 0.026;
    const g = ctx.createRadialGradient(X(bx), Y(by - rad * 0.3), S(0.006), X(bx), Y(by), S(rad));
    g.addColorStop(0, '#24402e');
    g.addColorStop(1, 'rgba(14,28,19,0.92)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(X(bx), Y(by), S(rad), S(rad * 0.82), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Leaf-cluster texture over the puffs: darker pockets low in
  // the canopy, moonlit flecks high in it, so the crown reads as
  // thousands of wet leaves instead of one green cloud. Rolled
  // from the shared rand, so both paintings grow the same tree.
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2;
    const rr = Math.sqrt(rand());
    const lx = cx + Math.cos(a) * rr * 0.078;
    const ly = 0.35 + Math.sin(a) * rr * 0.086;
    const lit = ly < 0.35 && rand() > 0.35;
    ctx.fillStyle = lit
      ? `rgba(126,176,138,${0.16 + rand() * 0.22})`
      : `rgba(8,20,12,${0.18 + rand() * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(X(lx), Y(ly), S(0.006 + rand() * 0.009), S(0.004 + rand() * 0.006), a, 0, Math.PI * 2);
    ctx.fill();
  }
  // A few brighter leaf arcs catching the moon along the crown.
  ctx.strokeStyle = 'rgba(170,214,178,0.35)';
  ctx.lineWidth = Math.max(1, S(0.0018));
  for (let i = 0; i < 14; i++) {
    const a = Math.PI * (1.05 + rand() * 0.85);
    const rr = 0.055 + rand() * 0.03;
    const lx = cx + Math.cos(a) * rr;
    const ly = 0.35 + Math.sin(a) * rr * 1.05;
    ctx.beginPath();
    ctx.arc(X(lx), Y(ly), S(0.008 + rand() * 0.007), Math.PI * 1.1, Math.PI * 1.8);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(190,215,200,0.22)';
  ctx.lineWidth = Math.max(1, S(0.0022));
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(0.35), S(0.086), S(0.084), 0, Math.PI * 1.05, Math.PI * 1.75);
  ctx.stroke();
}

function drawOwl(ctx, X, Y, S, eyesShut) {
  const cx = 0.125;
  const cy = 0.43;
  // Branch it sits on.
  ctx.strokeStyle = '#1c1712';
  ctx.lineWidth = S(0.009);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(X(0.085), Y(0.462));
  ctx.quadraticCurveTo(X(cx), Y(0.452), X(0.17), Y(0.44));
  ctx.stroke();
  // Body + ear tufts.
  const g = ctx.createLinearGradient(X(cx - 0.025), 0, X(cx + 0.025), 0);
  g.addColorStop(0, '#4a3a2c');
  g.addColorStop(0.5, '#6b5540');
  g.addColorStop(1, '#3e3026');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(cy + 0.012), S(0.024), S(0.034), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(X(cx - 0.02), Y(cy - 0.026));
  ctx.lineTo(X(cx - 0.026), Y(cy - 0.046));
  ctx.lineTo(X(cx - 0.008), Y(cy - 0.034));
  ctx.moveTo(X(cx + 0.02), Y(cy - 0.026));
  ctx.lineTo(X(cx + 0.026), Y(cy - 0.046));
  ctx.lineTo(X(cx + 0.008), Y(cy - 0.034));
  ctx.fill();
  // Pale face discs.
  ctx.fillStyle = '#cbb693';
  for (const dx of [-0.011, 0.011]) {
    ctx.beginPath();
    ctx.arc(X(cx + dx), Y(cy - 0.016), S(0.0105), 0, Math.PI * 2);
    ctx.fill();
  }
  if (eyesShut) {
    // The lie: two contented curves instead of amber eyes.
    ctx.strokeStyle = '#2c2118';
    ctx.lineWidth = Math.max(1.2, S(0.0026));
    for (const dx of [-0.011, 0.011]) {
      ctx.beginPath();
      ctx.arc(X(cx + dx), Y(cy - 0.019), S(0.006), Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  } else {
    for (const dx of [-0.011, 0.011]) {
      ctx.fillStyle = '#f2a93c';
      ctx.beginPath();
      ctx.arc(X(cx + dx), Y(cy - 0.016), S(0.006), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#14100c';
      ctx.beginPath();
      ctx.arc(X(cx + dx), Y(cy - 0.016), S(0.0028), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Beak + belly speckles.
  ctx.fillStyle = '#d9a84e';
  ctx.beginPath();
  ctx.moveTo(X(cx - 0.004), Y(cy - 0.008));
  ctx.lineTo(X(cx + 0.004), Y(cy - 0.008));
  ctx.lineTo(X(cx), Y(cy - 0.001));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(220,200,165,0.5)';
  for (const [dx, dy] of [[-0.01, 0.014], [0.008, 0.02], [0, 0.03], [-0.014, 0.028]]) {
    ctx.beginPath();
    ctx.ellipse(X(cx + dx), Y(cy + dy), S(0.0035), S(0.005), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFence(ctx, X, Y, S, has) {
  const top = 0.722;
  const bottom = 0.792;
  ctx.strokeStyle = '#0d1017';
  ctx.lineWidth = S(0.004);
  for (const ry of [0.738, 0.776]) {
    ctx.beginPath();
    ctx.moveTo(X(0.012), Y(ry));
    ctx.lineTo(X(0.44), Y(ry));
    ctx.moveTo(X(0.56), Y(ry));
    ctx.lineTo(X(0.988), Y(ry));
    ctx.stroke();
  }
  // Bars with spearhead finials. One finial can go missing.
  for (let x = 0.02; x < 0.99; x += 0.019) {
    if (x > 0.435 && x < 0.565) continue;
    const missing = has('finial') && Math.abs(x - 0.345) < 0.01;
    ctx.strokeStyle = '#11141d';
    ctx.lineWidth = S(0.0034);
    ctx.beginPath();
    ctx.moveTo(X(x), Y(missing ? top + 0.016 : top));
    ctx.lineTo(X(x), Y(bottom));
    ctx.stroke();
    if (!missing) {
      ctx.fillStyle = '#1a1f2c';
      ctx.beginPath();
      ctx.moveTo(X(x - 0.005), Y(top + 0.004));
      ctx.lineTo(X(x), Y(top - 0.012));
      ctx.lineTo(X(x + 0.005), Y(top + 0.004));
      ctx.closePath();
      ctx.fill();
    }
  }
  // Gate pillars with lanterns.
  for (const px of [0.425, 0.575]) {
    ctx.fillStyle = '#333950';
    ctx.fillRect(X(px - 0.016), Y(0.71), X(0.032), Y(0.09));
    ctx.fillStyle = '#454c64';
    ctx.fillRect(X(px - 0.021), Y(0.702), X(0.042), Y(0.01));
    ctx.fillRect(X(px - 0.021), Y(0.792), X(0.042), Y(0.01));
  }
  // The lie: the left gate lantern burns with two flames.
  drawLantern(ctx, X, Y, S, 0.425, 0.688, has('gate-lantern') ? 2 : 1);
  drawLantern(ctx, X, Y, S, 0.575, 0.688, 1);

  // The gate itself: two barred leaves. Normally they meet in the
  // middle; in the lie the right leaf stands ajar, swung inward.
  const gateLeaf = (x0, x1, skew) => {
    ctx.strokeStyle = '#11141d';
    ctx.lineWidth = S(0.004);
    ctx.strokeRect(X(Math.min(x0, x1)), Y(0.726), X(Math.abs(x1 - x0)), Y(0.062));
    ctx.lineWidth = S(0.003);
    const n = 5;
    for (let i = 1; i < n; i++) {
      const bx = x0 + ((x1 - x0) / n) * i;
      ctx.beginPath();
      ctx.moveTo(X(bx), Y(0.726 + skew * (i / n)));
      ctx.lineTo(X(bx), Y(0.788 + skew * (i / n)));
      ctx.stroke();
    }
    // Gold ring handle.
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = Math.max(1.2, S(0.0026));
    ctx.beginPath();
    ctx.arc(X(x1 - Math.sign(x1 - x0) * 0.012), Y(0.756), S(0.007), 0, Math.PI * 2);
    ctx.stroke();
  };
  gateLeaf(0.444, 0.498, 0);
  if (has('gate-ajar')) {
    // Swung inward: narrower, lifted, with darkness behind it.
    ctx.fillStyle = 'rgba(6,10,8,0.55)';
    ctx.fillRect(X(0.502), Y(0.722), X(0.052), Y(0.07));
    gateLeaf(0.502, 0.536, -0.014);
  } else {
    gateLeaf(0.556, 0.502, 0);
  }
}

function drawCat(ctx, X, Y, S, tailRight) {
  const cx = 0.6;
  const cy = 0.795;
  // A pale wet patch under the cat — moonlight on soaked grass —
  // so the near-black silhouette, tail included, has something
  // lighter to be read against whichever way the tail curls.
  const patch = ctx.createRadialGradient(X(cx), Y(cy + 0.03), S(0.01), X(cx), Y(cy + 0.03), S(0.085));
  patch.addColorStop(0, 'rgba(150,175,205,0.11)');
  patch.addColorStop(1, 'rgba(150,175,205,0)');
  ctx.fillStyle = patch;
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(cy + 0.03), S(0.085), S(0.038), 0, 0, Math.PI * 2);
  ctx.fill();
  // Tail first, curling high to one side or the other — that is
  // the lie, so it is drawn thick, lifted clear of the body, and
  // finished with a pale tip the eye can track across panels.
  const dir = tailRight ? 1 : -1;
  ctx.strokeStyle = '#2b3249';
  ctx.lineWidth = S(0.0145);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(X(cx + dir * 0.014), Y(cy + 0.03));
  ctx.quadraticCurveTo(
    X(cx + dir * 0.058), Y(cy + 0.038),
    X(cx + dir * 0.056), Y(cy - 0.026),
  );
  ctx.stroke();
  ctx.strokeStyle = 'rgba(190,205,240,0.45)';
  ctx.lineWidth = Math.max(1, S(0.0026));
  ctx.beginPath();
  ctx.moveTo(X(cx + dir * 0.05), Y(cy + 0.03));
  ctx.quadraticCurveTo(X(cx + dir * 0.062), Y(cy + 0.002), X(cx + dir * 0.058), Y(cy - 0.024));
  ctx.stroke();
  ctx.fillStyle = '#93a3c4';
  ctx.beginPath();
  ctx.ellipse(X(cx + dir * 0.056), Y(cy - 0.03), S(0.006), S(0.008), dir * 0.3, 0, Math.PI * 2);
  ctx.fill();
  // Sitting body, haunch, chest — near-black, but with a moonlit
  // rim so the silhouette (and its tail) reads against the lawn.
  const fur = ctx.createLinearGradient(X(cx - 0.03), 0, X(cx + 0.03), 0);
  fur.addColorStop(0, '#1a1f2e');
  fur.addColorStop(0.55, '#262d42');
  fur.addColorStop(1, '#141926');
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(cy + 0.012), S(0.028), S(0.034), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(190,205,240,0.55)';
  ctx.lineWidth = Math.max(1.2, S(0.0028));
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(cy + 0.012), S(0.028), S(0.034), 0, Math.PI * 1.02, Math.PI * 1.85);
  ctx.stroke();
  // Pale chest bib, so the front of the cat separates from the
  // dark lawn even where the tail is not.
  ctx.fillStyle = 'rgba(160,175,205,0.5)';
  ctx.beginPath();
  ctx.ellipse(X(cx + 0.014), Y(cy + 0.014), S(0.0065), S(0.012), 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.ellipse(X(cx - 0.02), Y(cy + 0.032), S(0.02), S(0.014), 0, 0, Math.PI * 2);
  ctx.fill();
  // Front legs + paws.
  ctx.fillRect(X(cx + 0.008), Y(cy + 0.012), X(0.008), Y(0.03));
  ctx.fillRect(X(cx + 0.02), Y(cy + 0.012), X(0.008), Y(0.03));
  ctx.beginPath();
  ctx.ellipse(X(cx + 0.016), Y(cy + 0.044), S(0.016), S(0.006), 0, 0, Math.PI * 2);
  ctx.fill();
  // Head + ears, turned toward the viewer.
  ctx.beginPath();
  ctx.arc(X(cx + 0.006), Y(cy - 0.028), S(0.019), 0, Math.PI * 2);
  ctx.fill();
  for (const dx of [-0.012, 0.02]) {
    ctx.beginPath();
    ctx.moveTo(X(cx + dx - 0.007), Y(cy - 0.04));
    ctx.lineTo(X(cx + dx), Y(cy - 0.06));
    ctx.lineTo(X(cx + dx + 0.009), Y(cy - 0.038));
    ctx.closePath();
    ctx.fill();
  }
  // Gold collar + bell, green eyes.
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = S(0.004);
  ctx.beginPath();
  ctx.arc(X(cx + 0.006), Y(cy - 0.016), S(0.016), Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(X(cx + 0.006), Y(cy - 0.001), S(0.004), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b8e8c0';
  for (const dx of [-0.001, 0.013]) {
    ctx.beginPath();
    ctx.ellipse(X(cx + dx), Y(cy - 0.03), S(0.0042), S(0.006), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPathLantern(ctx, X, Y, S, cx, flames) {
  ctx.fillStyle = '#14161f';
  ctx.fillRect(X(cx - 0.0035), Y(0.862), X(0.007), Y(0.052));
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(0.916), S(0.016), S(0.005), 0, 0, Math.PI * 2);
  ctx.fill();
  drawLantern(ctx, X, Y, S, cx, 0.845, flames);
}

function drawFlowerbeds(ctx, X, Y, S, rand, violet) {
  const bed = (x0, x1, colours) => {
    ctx.fillStyle = '#12241a';
    ctx.beginPath();
    ctx.ellipse(X((x0 + x1) / 2), Y(0.972), X((x1 - x0) / 2), Y(0.034), 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 46; i++) {
      const fx = x0 + rand() * (x1 - x0);
      const fy = 0.942 + rand() * 0.05;
      ctx.strokeStyle = 'rgba(46,92,58,0.8)';
      ctx.lineWidth = Math.max(1, S(0.0018));
      ctx.beginPath();
      ctx.moveTo(X(fx), Y(fy + 0.016));
      ctx.lineTo(X(fx), Y(fy));
      ctx.stroke();
      ctx.fillStyle = colours[i % colours.length];
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(X(fx) + Math.cos(a) * S(0.004), Y(fy) + Math.sin(a) * S(0.004), S(0.0036), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f2d38a';
      ctx.beginPath();
      ctx.arc(X(fx), Y(fy), S(0.0024), 0, Math.PI * 2);
      ctx.fill();
    }
  };
  // Left bed: crimson and gold, or violet and white in the lie.
  // The same scatter positions are consumed either way because the
  // rand sequence does not depend on the colour choice.
  bed(0.06, 0.39, violet ? ['#9a7fc8', '#e6e2f2', '#7a62b8'] : ['#c85a6a', '#e9a13c', '#a83a4a']);
  bed(0.61, 0.94, ['#c85a6a', '#e6e2f2', '#e9a13c']);
}

// Low mist lying over the garden in soft horizontal bands: one
// at the manor's feet, one drifting across the fence line, one
// pooling over the flowerbeds. Painted over the garden but under
// the vignette; identical in both panels. Present enough to read
// as weather at thumbnail size, sheer enough that no lie can
// hide inside it.
function drawMist(ctx, X, Y, S) {
  const band = (cy, rx, ry, alpha) => {
    const g = ctx.createRadialGradient(X(0.5), Y(cy), S(0.05), X(0.5), Y(cy), S(rx));
    g.addColorStop(0, `rgba(${mood.mist},${alpha})`);
    g.addColorStop(0.55, `rgba(${mood.mist},${alpha * 0.55})`);
    g.addColorStop(1, `rgba(${mood.mist},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(X(0.5), Y(cy), S(rx), S(ry), 0, 0, Math.PI * 2);
    ctx.fill();
  };
  band(0.685, 0.64, 0.052, 0.3);
  band(0.745, 0.6, 0.04, 0.2);
  band(0.815, 0.58, 0.038, 0.17);
  band(0.93, 0.68, 0.045, 0.13);
}

// ---------------------------------------------------------------- rain

// One layer of slanted rain streaks. `phase` advances with time in
// main.js; both panels receive the same phase and seed, so the
// rain is pixel-identical over the two paintings and can never be
// mistaken for a difference.
export function drawRainLayer(ctx, w, h, phase, seed, alpha, slantFrac = 0.012) {
  const rand = mulberry32(seed * 7919 + 13);
  ctx.save();
  ctx.strokeStyle = `rgba(190,208,238,${alpha})`;
  ctx.lineWidth = Math.max(1, w * 0.0016);
  ctx.lineCap = 'round';
  const slant = w * slantFrac;
  const len = h * 0.028;
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const bx = rand();
    const speed = 0.55 + rand() * 0.5;
    const by = (rand() + phase * speed) % 1.08 - 0.04;
    const x = bx * w;
    const y = by * h;
    ctx.moveTo(x, y);
    ctx.lineTo(x - slant, y + len);
  }
  ctx.stroke();
  ctx.restore();
}

export { INK, GOLD };
