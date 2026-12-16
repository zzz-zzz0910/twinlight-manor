# Twinlight Manor

[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/zzz-zzz0910/twinlight-manor/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/zzz-zzz0910/twinlight-manor/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)

**Two paintings of the same rainy manor. Only one of them is lying.**

A spot-the-difference mystery in five nights. Two gilt-framed
paintings hang side by side in a dark gallery: a twin-towered
manor in the rain, lamplit windows, a cat on the path, an owl in
the tree. The right-hand painting quietly disagrees with the left
— a crescent moon, a clock telling another hour, a figure at a
window, a gate standing ajar. Find every lie before the clock
runs out.

## How to play

- **Click** a differing detail on *either* painting. A gold ring
  springs onto both canvases, marking the lie.
- A wrong click costs **5 seconds** and breaks your combo.
  Consecutive finds build a combo streak worth bonus points and
  a climbing chime.
- Five nights, **6 → 7 → 8 → 9 → 9** differences, each night
  subtler and shorter on time than the last. Later lies are small
  things: a curtain's colour, a missing fence spearhead, one
  chimney that stopped smoking.
- **3 hints per night** (button or `H`): a silver pulse circles
  an unfound lie, for 50 points.
- Keys: `Enter` start/advance · `H` hint · `P`/`Esc` pause ·
  `R` restart night · `M` mute.
- Clear all five nights for a final score and a rank, from
  *Rain-Soaked Visitor* to *Master of the Manor*. Run out of
  time and the missed lies are revealed in silver.

## Features

- **Fully procedural paintings** — sky, moon, clouds, twin towers,
  clock gable, chimneys and smoke, iron fence and gate, lanterns,
  fountain, statue, cat, owl and crow are all drawn in code on
  canvas. No image assets, no fonts, no network requests; the
  game runs completely offline.
- **Fair lies** — both paintings share the same seed, so stars,
  rain and stonework are pixel-identical; only the catalogued
  differences change, and they stay within the same colour family
  so nothing pops garishly.
- **Gallery presentation** — gilt frames and brass plaques on a
  dark wall, a hover magnifier mirrored across both paintings so
  your eye knows where to compare, gold brooch rings for finds,
  silver rings for hints and post-mortem reveals.
- **Synthesised sound** — WebAudio chimes that climb with your
  combo, a soft thud for wrong clicks, and a quiet rain bed.
  No audio files.
- **Deterministic screenshot poses** via `?shot=cover|late|win|title`,
  which set up real game states with the clock held still.

## Run it

Serve the `game/` folder with any static file server and open it
in a desktop browser:

```sh
cd game
python3 -m http.server 8000
# then visit http://localhost:8000
```

(ES modules require http(s); opening `index.html` via `file://`
will not load the scripts.)

## Layout

- `game/index.html` — page structure, HUD and overlays
- `game/style.css` — gallery wall, gilt frames, cards
- `game/src/config.js` — nights, timing, scoring, ranks
- `game/src/differences.js` — the catalogue of lies
- `game/src/scene.js` — the procedural manor painting
- `game/src/audio.js` — synthesised chimes, thud and rain
- `game/src/main.js` — state machine, input, timer, render loop
- `main.ts` — packaging entry point (copies `game/` and
  `screenshots/` to the output directory, writes `dossier.json`)

## Licence

MIT — see [LICENSE](LICENSE).
