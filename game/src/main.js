// Twinlight Manor — game state, input and the render loop.
//
// The two paintings are pre-rendered once per night onto offscreen
// canvases (scene.js does the painting); each animation frame then
// composites the painting, the shared rain layer, gold rings over
// found lies, and the hover magnifier. Timer, scoring and the
// night-to-night flow all live here.

import { NIGHTS, PANEL_W, PANEL_H, SCORE, rankFor } from './config.js';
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
  drawManorPainting(leftCtx, PANEL_W, PANEL_H, new Set(), night.seed);
  drawManorPainting(rightCtx, PANEL_W, PANEL_H, variantSetFor(night.diffs), night.seed);
}

function updateHud() {
  const total = state.diffs.length || NIGHTS[state.night].diffs.length;
  const found = state.found.size;
  const remain = total - found;
  $('hud-night').textContent =
    `Night ${state.night + 1} of ${NIGHTS.length} — ${NIGHTS[state.night].name}`;
  $('hud-found').textContent = `${found} / ${total}`;
  $('hud-remain').textContent = remain === 1 ? '1 remains' : `${remain} remain`;
  $('hud-time').textContent = formatTime(state.timeLeft);
  const frac = Math.max(0, Math.min(1, state.timeLeft / state.nightSeconds));
  const fill = $('timer-fill');
  fill.style.width = `${frac * 100}%`;
  const low = state.timeLeft <= 20 && state.mode === 'playing';
  fill.classList.toggle('low', low);
  $('hud-time').classList.toggle('low', low);
  $('hud-score').textContent = String(state.score);
  $('hud-combo').textContent = state.combo >= 2 ? `×${state.combo} 🔥` : '—';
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

  // Clicking an already-ringed lie is forgiven, not punished.
  for (const diff of state.diffs) {
    if (state.found.has(diff.id) && distTo(point, diff) <= diff.r) return;
  }
  const hit = state.diffs
    .filter((d) => !state.found.has(d.id))
    .sort((a, b) => distTo(point, a) - distTo(point, b))[0];

  if (hit && distTo(point, hit) <= hit.r) {
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const points = SCORE.find + (state.combo - 1) * SCORE.comboStep;
    state.score += points;
    state.found.set(hit.id, performance.now());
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
  ctx.strokeStyle = gold ? 'rgba(255, 205, 92, 0.28)' : 'rgba(210, 220, 240, 0.30)';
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
    drawRainLayer(ctx, PANEL_W, PANEL_H, phase, NIGHTS[state.night].seed, 0.2);
    for (const diff of state.diffs) {
      if (state.found.has(diff.id)) drawRing(ctx, diff, now, 'found');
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
  const pose = (night, foundCount, timeLeft, score, combo, hints) => {
    state.night = night;
    paintNight();
    state.found = new Map(state.diffs.slice(0, foundCount).map((d) => [d.id, longAgo]));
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
    pose(1, 3, 107, 1240, 3, 2);
    state.mode = 'playing';
    showOverlay(null);
  } else if (name === 'late') {
    pose(3, 5, 64, 2860, 4, 1);
    state.mode = 'playing';
    showOverlay(null);
  } else if (name === 'win') {
    pose(4, 9, 38, 4680, 6, 1);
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
