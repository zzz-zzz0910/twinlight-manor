// Twinlight Manor — packaging entry point.
//
// Copies the static game and its screenshots from beside this file
// into the output directory, then writes dossier.json describing
// exactly what was copied. Running it twice produces byte-identical
// output: the copy is a plain recursive file copy with no
// timestamps or ordering randomness baked into the dossier.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps this competition scores against.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const source = join(here, name);
  const target = join(outputDir, name);
  // Start clean so a stale file from an earlier run can never
  // sneak into the dossier.
  rmSync(target, { recursive: true, force: true });
  if (existsSync(source)) {
    cpSync(source, target, { recursive: true });
  } else {
    // Tolerate a missing screenshots folder; the dossier builder
    // still gets the directory shape it expects.
    mkdirSync(target, { recursive: true });
  }
}

mkdirSync(outputDir, { recursive: true });
copyTree('game');
copyTree('screenshots');

const dossier = buildDossier(outputDir, CAPS);
writeFileSync(join(outputDir, 'dossier.json'), dossier);
