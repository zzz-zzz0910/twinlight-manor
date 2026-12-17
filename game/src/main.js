// Twinlight Manor — game state, input and the render loop.
//
// The two paintings are pre-rendered once per night onto offscreen
// canvases (scene.js does the painting); each animation frame then
// composites the painting, the shared rain layer, gold rings over
// found lies, and the hover magnifier. Timer, scoring and the
// night-to-night flow all live here.

import {
  NIGHTS, PANEL_W, PANEL_H, SCORE, rankFor,
  MOODS, TIMER_WARN_SECONDS, TIMER_LOW_SECONDS,
} from './config.js';
import { diffsForNight, variantSetFor } from './differences.js';
import { drawManorPainting, drawRainLayer } from './scene.js';
import { ManorAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const panels = [
  { canvas: $('panel-left'), frame: $('frame-left'), side: 'left' },
  { canvas: $('panel-right'), frame: $('frame-right'), side: 'right' },
];
for (const p of panels) {
  p.ctx = p.canvas.getContext('2d');
  p.painting = document.createElement('canvas');
  p.painting.width = PANEL_W;
  p.painting.height = PANEL_H;
}

const audio = new ManorAudio();
const shot = new URLSearchParams(location.search).get('shot');

// Combo flame, drawn rather than borrowed from the emoji set: a
// gold outer tongue with a paler heart, sized in ems so it sits
// on the serif baseline like a gilt initial.
const FLAME_SVG = '<svg class="combo-flame" viewBox="0 0 24 32" aria-hidden="true">'
  + '<path d="M12 1c1.2 5.4-4.6 7.8-4.6 13a4.9 4.9 0 0 0 9.8.6C17.2 11 15 8.6 13.6 6c1.9 1.2 3.4 3.3 4.2 5.8'
  + '2.4 7.3-1.9 14.2-7.4 14.2C5.6 26 2 21.9 2 16.6 2 9.9 8.7 6.4 12 1z" fill="#e8862a"/>'
  + '<path d="M12 12.5c.7 3-2.4 4.4-2.4 7a2.7 2.7 0 0 0 5.4.3c.1-2.4-1.4-4-3-7.3z" fill="#ffd98a"/>'
  + '</svg>';

const state = {
  mode: 'title', // title | playing | paused | clear | failed | win
  night: 0,
  diffs: [],
  found: new Map(), // id -> timestamp found (drives ring animation)
  score: 0,
  scoreAtNightStart: 0,
  combo: 0,
  bestCombo: 0,
  hintsLeft: SCORE.hintsPerNight,
  timeLeft: NIGHTS[0].seconds,
  nightSeconds: NIGHTS[0].seconds,
  hover: null, // { panel, x, y } in normalised coords
  wrongMarks: [], // { panel, x, y, at }
  hintMark: null, // { id, at }
  lastFind: null, // { id, at, points } — sparkle burst + floating score
  totalFound: 0,
};

let toastTimer = 0;
function toast(message, bad = false) {
  const el = $('toast');
  el.textContent = message;
  el.className = bad ? 'show bad' : 'show';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 2100);
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Paint both panels for the current night: the left canvas gets no
// variants (the honest painting), the right gets every lie.
function paintNight() {
  const night = NIGHTS[state.night];
  state.diffs = diffsForNight(night.diffs);
  const leftCtx = panels[0].painting.getContext('2d');
  const rightCtx = panels[1].painting.getContext('2d');
  drawManorPainting(leftCtx, PANEL_W, PANEL_H, new Set(), night.seed, night.mood);
  drawManorPainting(rightCtx, PANEL_W, PANEL_H, variantSetFor(night.diffs), night.seed, night.mood);
}

function updateHud() {
  const total = state.diffs.length || NIGHTS[state.night].diffs.length;
  const found = state.found.size;
  const remain = total - found;
  $('hud-night').textContent =
    `Night ${state.night + 1} of ${NIGHTS.length} — ${NIGHTS[state.night].name}`;
  $('hud-found').textContent = `${found} / ${total}`;
  $('hud-remain').textContent = remain === 1 ? '1 remains' : `${remain} remain`;
  // One pip per lie: hollow while it hides, gold once caught.
  const pips = $('hud-pips');
  if (pips.childElementCount !== total) {
    pips.replaceChildren(...Array.from({ length: total }, () => {
      const pip = document.createElement('span');
      pip.className = 'pip';
      return pip;
    }));
  }
  [...pips.children].forEach((pip, i) => pip.classList.toggle('caught', i < found));
  $('hud-time').textContent = formatTime(state.timeLeft);
  const frac = Math.max(0, Math.min(1, state.timeLeft / state.nightSeconds));
  const fill = $('timer-fill');
  fill.style.width = `${frac * 100}%`;
  // Amber under 45s, red under 20s — pressure you can see coming.
  const low = state.timeLeft <= TIMER_LOW_SECONDS && state.mode === 'playing';
  const warn = !low && state.timeLeft <= TIMER_WARN_SECONDS && state.mode === 'playing';
  fill.classList.toggle('low', low);
  fill.classList.toggle('warn', warn);
  $('hud-time').classList.toggle('low', low);
  $('hud-time').classList.toggle('warn', warn);
  $('hud-score').textContent = String(state.score);
  $('hud-combo').innerHTML = state.combo >= 2
    ? `×${state.combo}${FLAME_SVG}`
    : '—';
  $('hud-combo-wrap').classList.toggle('hot', state.combo >= 3);
  $('hud-hints').textContent = `×${state.hintsLeft}`;
  $('btn-hint').disabled = state.mode !== 'playing' || state.hintsLeft <= 0;
}

function showOverlay(id) {
  for (const oid of ['overlay-title', 'overlay-clear', 'overlay-fail', 'overlay-win', 'overlay-pause']) {
    $(oid).classList.toggle('hidden', oid !== id);
  }
}

// ---------------------------------------------------------------- flow

function startNight(index, keepScore) {
  state.night = index;
  state.found = new Map();
  state.combo = 0;
  state.hintsLeft = SCORE.hintsPerNight;
  state.nightSeconds = NIGHTS[index].seconds;
  state.timeLeft = state.nightSeconds;
  state.wrongMarks = [];
  state.hintMark = null;
  state.lastFind = null;
  if (!keepScore) state.score = 0;
  state.scoreAtNightStart = state.score;
  paintNight();
  state.mode = 'playing';
  showOverlay(null);
  updateHud();
}

function startGame() {
  audio.unlock();
  audio.startRain();
  state.totalFound = 0;
  state.bestCombo = 0;
  startNight(0, false);
  toast(`Night 1 — ${NIGHTS[0].name}. ${state.diffs.length} lies hide in the right painting.`);
}

function restartNight() {
  if (state.mode === 'title' || state.mode === 'win') return;
  audio.unlock();
  state.score = state.scoreAtNightStart;
  const index = state.night;
  startNight(index, true);
  state.scoreAtNightStart = state.score;
  updateHud();
  toast('The night begins again.');
}

function nightCleared() {
  const bonus = Math.ceil(state.timeLeft) * SCORE.clearPerSecond;
  state.score += bonus;
  if (state.night === NIGHTS.length - 1) {
    state.mode = 'win';
    $('win-rank').textContent = rankFor(state.score);
    $('win-score').textContent = String(state.score);
    $('win-detail').textContent =
      `${state.totalFound} lies caught · best combo ×${Math.max(1, state.bestCombo)}`;
    showOverlay('overlay-win');
    audio.winJingle();
  } else {
    state.mode = 'clear';
    $('clear-kicker').textContent = `Night ${state.night + 1} cleared`;
    $('clear-flavour').textContent = NIGHTS[state.night].flavour;
    $('clear-detail').textContent =
      `Time bonus +${bonus} · next: Night ${state.night + 2} — ${NIGHTS[state.night + 1].name}`;
    $('clear-score').textContent = String(state.score);
    showOverlay('overlay-clear');
    audio.clearJingle();
  }
  updateHud();
}

function timeUp() {
  state.mode = 'failed';
  state.timeLeft = 0;
  const remain = state.diffs.length - state.found.size;
  $('fail-kicker').textContent = `Night ${state.night + 1} — ${NIGHTS[state.night].name}`;
  $('fail-detail').textContent = remain === 1
    ? 'One difference stayed hidden. It is ringed in silver now.'
    : `${remain} differences stayed hidden. They are ringed in silver now.`;
  $('fail-score').textContent = String(state.score);
  showOverlay('overlay-fail');
  audio.failJingle();
  updateHud();
}

function togglePause(force) {
  if (state.mode === 'playing' && force !== false) {
    state.mode = 'paused';
    showOverlay('overlay-pause');
  } else if (state.mode === 'paused' && force !== true) {
    state.mode = 'playing';
    showOverlay(null);
  }
  updateHud();
}

function useHint() {
  if (state.mode !== 'playing' || state.hintsLeft <= 0) return;
  const unfound = state.diffs.filter((d) => !state.found.has(d.id));
  if (unfound.length === 0) return;
  audio.unlock();
  const pick = unfound[Math.floor(Math.random() * unfound.length)];
  state.hintsLeft -= 1;
  state.score = Math.max(state.scoreAtNightStart, state.score - SCORE.hintCost);
  state.hintMark = { id: pick.id, at: performance.now() };
  audio.hintTone();
  toast(`A hint, for ${SCORE.hintCost} points — watch for the silver pulse.`);
  updateHud();
}

function toggleMute() {
  audio.unlock();
  audio.setMuted(!audio.muted);
  $('btn-mute').classList.toggle('off', audio.muted);
  toast(audio.muted ? 'Sound off.' : 'Sound on.');
}

// ---------------------------------------------------------------- input

function panelPoint(panel, event) {
  const rect = panel.canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
  };
}

// Distance in panel-width units, so a click radius means the same
// thing horizontally and vertically despite the portrait canvas.
function distTo(point, diff) {
  const dx = point.x - diff.x;
  const dy = (point.y - diff.y) * (PANEL_H / PANEL_W);
  return Math.hypot(dx, dy);
}

function handleClick(panelIndex, point) {
  if (state.mode !== 'playing') return;
  audio.unlock();
  audio.startRain();

  // Nearest unfound lie first. Only if the click catches nothing
  // new do we forgive it for landing on an already-ringed lie —
  // checking forgiveness first would let a found ring swallow
  // clicks meant for a hiding neighbour whose centre happens to
  // fall inside the found ring's radius (night 5's shingle patch
  // sits inside the dormer's reach, and was unclickable).
  const hit = state.diffs
    .filter((d) => !state.found.has(d.id))
    .sort((a, b) => distTo(point, a) - distTo(point, b))[0];
  if (!hit || distTo(point, hit) > hit.r) {
    const alreadyRinged = state.diffs.some(
      (d) => state.found.has(d.id) && distTo(point, d) <= d.r,
    );
    if (alreadyRinged) return;
  }

  if (hit && distTo(point, hit) <= hit.r) {
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const points = SCORE.find + (state.combo - 1) * SCORE.comboStep;
    state.score += points;
    state.found.set(hit.id, performance.now());
    state.lastFind = { id: hit.id, at: performance.now(), points };
    state.totalFound += 1;
    if (state.hintMark && state.hintMark.id === hit.id) state.hintMark = null;
    audio.chime(state.combo);
    const remain = state.diffs.length - state.found.size;
    toast(remain > 0
      ? `Found — ${hit.label}. +${points}`
      : `Found — ${hit.label}. +${points}`);
    updateHud();
    if (remain === 0) setTimeout(nightCleared, 650);
  } else {
    state.combo = 0;
    state.timeLeft = Math.max(0, state.timeLeft - SCORE.wrongSeconds);
    state.wrongMarks.push({ panel: panelIndex, x: point.x, y: point.y, at: performance.now() });
    const frame = panels[panelIndex].frame;
    frame.classList.remove('shaking');
    void frame.offsetWidth; // restart the CSS animation
    frame.classList.add('shaking');
    audio.thud();
    toast(`Nothing differs there. −${SCORE.wrongSeconds} seconds.`, true);
    updateHud();
    if (state.timeLeft <= 0) timeUp();
  }
}

for (const [index, panel] of panels.entries()) {
  panel.canvas.addEventListener('click', (event) => {
    handleClick(index, panelPoint(panel, event));
  });
  panel.canvas.addEventListener('mousemove', (event) => {
    state.hover = { panel: index, ...panelPoint(panel, event) };
  });
  panel.canvas.addEventListener('mouseleave', () => {
    if (state.hover && state.hover.panel === index) state.hover = null;
  });
}

$('btn-start').addEventListener('click', startGame);
$('btn-next').addEventListener('click', () => {
  audio.unlock();
  startNight(state.night + 1, true);
});
$('btn-retry').addEventListener('click', restartNight);
$('btn-again').addEventListener('click', startGame);
$('btn-resume').addEventListener('click', () => togglePause(false));
$('btn-hint').addEventListener('click', useHint);
$('btn-pause').addEventListener('click', () => togglePause());
$('btn-mute').addEventListener('click', toggleMute);
$('btn-restart').addEventListener('click', restartNight);

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'enter') {
    if (state.mode === 'title' || state.mode === 'win') startGame();
    else if (state.mode === 'clear') { audio.unlock(); startNight(state.night + 1, true); }
    else if (state.mode === 'failed') restartNight();
    else if (state.mode === 'paused') togglePause(false);
  } else if (key === 'h') useHint();
  else if (key === 'p' || key === 'escape') togglePause();
  else if (key === 'r') restartNight();
  else if (key === 'm') toggleMute();
});

// ---------------------------------------------------------------- render

function drawRing(ctx, diff, now, style) {
  const cx = diff.x * PANEL_W;
  const cy = diff.y * PANEL_H;
  let radius = Math.max(24, diff.r * PANEL_W);
  let alpha = 1;

  if (style === 'found') {
    // Rings spring in with a slight overshoot, then breathe gently.
    const age = (now - state.found.get(diff.id)) / 1000;
    const spring = age >= 0.45 ? 1 : 1 - Math.pow(1 - age / 0.45, 3) * 1.0
      + Math.sin(Math.min(1, age / 0.45) * Math.PI) * 0.14;
    radius *= Math.max(0.2, spring);
    alpha = Math.min(1, age / 0.18 + 0.25);
  } else if (style === 'hint') {
    const age = (now - state.hintMark.at) / 1000;
    radius *= 1 + Math.sin(age * 7) * 0.1;
    alpha = Math.max(0, 1 - age / 2.4);
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  const gold = style === 'found';
  // A dark under-stroke first, so the ring keeps its edge over
  // lamplit windows and pale sky alike — and at thumbnail size.
  ctx.strokeStyle = 'rgba(8, 10, 18, 0.45)';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = gold ? 'rgba(255, 205, 92, 0.34)' : 'rgba(210, 220, 240, 0.34)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = gold ? '#f2c94c' : '#cfdaf2';
  ctx.lineWidth = 3.2;
  if (style !== 'found') ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = gold ? 'rgba(255, 240, 200, 0.9)' : 'rgba(240, 245, 255, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 4.5, 0, Math.PI * 2);
  ctx.stroke();
  if (gold) {
    // Small diamond studs at the cardinal points, like a brooch.
    ctx.fillStyle = '#ffe9a8';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 - Math.PI / 2;
      const dx = cx + Math.cos(a) * radius;
      const dy = cy + Math.sin(a) * radius;
      ctx.beginPath();
      ctx.moveTo(dx, dy - 5.5);
      ctx.lineTo(dx + 4, dy);
      ctx.lineTo(dx, dy + 5.5);
      ctx.lineTo(dx - 4, dy);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

// The moment a lie is caught: eight gold sparks fly off the ring
// while the points it paid float up and fade. Drawn on both
// panels, like the ring itself. In screenshot mode the burst is
// held at a fixed age so the pose is deterministic — it is still
// the real renderer drawing real state, just with time stopped.
function drawSparkle(ctx, diff, now) {
  if (!state.lastFind || state.lastFind.id !== diff.id) return;
  const age = shot ? 0.34 : (now - state.lastFind.at) / 1000;
  if (age < 0 || age > 1.15) return;
  const cx = diff.x * PANEL_W;
  const cy = diff.y * PANEL_H;
  const ringR = Math.max(24, diff.r * PANEL_W);
  ctx.save();
  // Sparks: out fast, then drifting and dimming.
  const travel = 1 - Math.pow(1 - Math.min(1, age / 0.55), 3);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.31;
    const dist = ringR * (0.85 + travel * 0.75) + (i % 3) * 5;
    const sx = cx + Math.cos(a) * dist;
    const sy = cy + Math.sin(a) * dist - age * 9;
    const r = (i % 2 ? 3.4 : 4.6) * (1 - age / 1.3);
    ctx.globalAlpha = Math.max(0, 1 - age / 1.05);
    ctx.fillStyle = i % 2 ? '#f2c94c' : '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(sx, sy - r * 1.7);
    ctx.quadraticCurveTo(sx, sy, sx + r * 1.7, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy + r * 1.7);
    ctx.quadraticCurveTo(sx, sy, sx - r * 1.7, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy - r * 1.7);
    ctx.fill();
  }
  // Floating points, serif gold with a dark halo for legibility.
  const rise = Math.min(1, age / 0.9);
  ctx.globalAlpha = Math.max(0, 1 - Math.max(0, age - 0.55) / 0.6);
  ctx.font = 'italic 600 25px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  const label = `+${state.lastFind.points}`;
  const ly = cy - ringR - 12 - rise * 26;
  ctx.strokeStyle = 'rgba(10,10,18,0.85)';
  ctx.lineWidth = 4.5;
  ctx.strokeText(label, cx, ly);
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(label, cx, ly);
  ctx.restore();
}

function drawWrongMark(ctx, mark, now) {
  const age = (now - mark.at) / 1000;
  if (age > 0.85) return;
  const cx = mark.x * PANEL_W;
  const cy = mark.y * PANEL_H;
  const r = 15;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - age / 0.85);
  ctx.strokeStyle = '#e06a5a';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
  ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
  ctx.stroke();
  ctx.restore();
}

function drawHover(ctx, panelIndex) {
  if (!state.hover || state.mode !== 'playing') return;
  const { x, y } = state.hover;
  const cx = x * PANEL_W;
  const cy = y * PANEL_H;
  const primary = state.hover.panel === panelIndex;
  ctx.save();
  ctx.strokeStyle = primary ? 'rgba(255, 233, 168, 0.95)' : 'rgba(255, 233, 168, 0.38)';
  ctx.lineWidth = primary ? 2 : 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.stroke();
  if (primary) {
    // Magnifier ticks + centre dot; the mirrored ring on the other
    // painting shows exactly where the eye should compare.
    ctx.beginPath();
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      ctx.moveTo(cx + dx * 34, cy + dy * 34);
      ctx.lineTo(cx + dx * 43, cy + dy * 43);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 233, 168, 0.95)';
    ctx.beginPath();
    ctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function render(now) {
  const phase = shot ? 0.35 : (now / 1000) * 0.5;
  for (const [index, panel] of panels.entries()) {
    const { ctx } = panel;
    ctx.drawImage(panel.painting, 0, 0);
    const mood = MOODS[NIGHTS[state.night].mood];
    drawRainLayer(ctx, PANEL_W, PANEL_H, phase, NIGHTS[state.night].seed, mood.rain, mood.slant);
    for (const diff of state.diffs) {
      if (state.found.has(diff.id)) {
        drawRing(ctx, diff, now, 'found');
        drawSparkle(ctx, diff, now);
      }
      else if (state.mode === 'failed') drawRing(ctx, diff, now, 'reveal');
    }
    if (state.hintMark && state.mode === 'playing') {
      const diff = state.diffs.find((d) => d.id === state.hintMark.id);
      if (diff && now - state.hintMark.at < 2400) drawRing(ctx, diff, now, 'hint');
    }
    for (const mark of state.wrongMarks) {
      if (mark.panel === index) drawWrongMark(ctx, mark, now);
    }
    drawHover(ctx, index);
  }
  state.wrongMarks = state.wrongMarks.filter((m) => now - m.at < 900);
}

let lastFrame = performance.now();
let lastHudSecond = -1;
function loop(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state.mode === 'playing' && !shot) {
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      timeUp();
    } else if (Math.ceil(state.timeLeft) !== lastHudSecond) {
      lastHudSecond = Math.ceil(state.timeLeft);
      updateHud();
    }
  }
  render(now);
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------- shots
// Deterministic poses for screenshots (?shot=cover|late|win|title).
// These set up real game state — a genuine night, genuinely found
// lies ringed by the normal renderer — with the clock held still.

function applyShot(name) {
  const longAgo = performance.now() - 5000;
  // Found sets are chosen by id, not by list order: every ring in
  // a screenshot must circle something a viewer can actually
  // verify differs at thumbnail size — clock hands, a figure in
  // the window, a statue's orb — never a patch of empty sky where
  // stars used to be.
  const pose = (night, foundIds, timeLeft, score, combo, hints, sparkleId, sparklePoints) => {
    state.night = night;
    paintNight();
    const foundCount = foundIds.length;
    state.found = new Map(foundIds.map((id) => [id, longAgo]));
    state.lastFind = sparkleId
      ? { id: sparkleId, at: performance.now(), points: sparklePoints }
      : null;
    state.nightSeconds = NIGHTS[night].seconds;
    state.timeLeft = timeLeft;
    state.score = score;
    state.scoreAtNightStart = score;
    state.combo = combo;
    state.bestCombo = combo;
    state.hintsLeft = hints;
    state.totalFound = foundCount;
  };
  if (name === 'cover') {
    // Night 2, indigo: the clock's hour up top, the figure at
    // the window mid-frame, and the moon caught in the puddle
    // below — three lies a stranger can verify in ten seconds,
    // each ring circling something plainly present in both
    // paintings and plainly different between them.
    pose(1, ['clock', 'window-figure', 'puddle'], 107, 1240, 3, 2, 'puddle', 140);
    state.mode = 'playing';
    showOverlay(null);
  } else if (name === 'late') {
    // Night 4, grey-plum dusk, clock amber at 0:44: weathervane,
    // tower curtains, overgrown ivy, moon-pale roses and the
    // two-flame path lantern — every ring full on both sides.
    pose(3, ['weathervane', 'tower-window-right', 'ivy', 'roses', 'path-lantern'],
      44, 2860, 4, 1, 'path-lantern', 160);
    state.mode = 'playing';
    showOverlay(null);
  } else if (name === 'win') {
    pose(4, NIGHTS[4].diffs, 38, 4680, 6, 1, null, 0);
    state.totalFound = 39;
    state.bestCombo = 7;
    state.mode = 'win';
    $('win-rank').textContent = rankFor(state.score);
    $('win-score').textContent = String(state.score);
    $('win-detail').textContent = '39 lies caught · best combo ×7';
    showOverlay('overlay-win');
  } else {
    state.mode = 'title';
    showOverlay('overlay-title');
  }
  updateHud();
}

// ---------------------------------------------------------------- init

paintNight();
if (shot) applyShot(shot);
else {
  showOverlay('overlay-title');
  updateHud();
}
requestAnimationFrame(loop);

// Debug/testing handle: lets automated checks read state and click
// in normalised coordinates without guessing pixel positions.
window.__twinlight = {
  state,
  diffs: () => state.diffs.map((d) => ({ ...d, found: state.found.has(d.id) })),
  click: (panel, x, y) => handleClick(panel, { x, y }),
  setTime: (seconds) => { state.timeLeft = seconds; updateHud(); },
  startGame,
  startNight: (index) => startNight(index, true),
  useHint,
};
