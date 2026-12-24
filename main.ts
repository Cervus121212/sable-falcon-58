// Velmora — Roads of the Glass Coast (make.fun best-open-world-game entry).
// Hands the game in: copies game/ and screenshots/ beside this file into
// /output (MAKEFUN_OUTPUT_DIR outside the grader) and writes dossier.json
// with the vendored make.fun library. Node standard library only.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const bytes = Buffer.byteLength(dossier, 'utf8');
  console.log(`velmora: dossier.json written (${bytes} bytes, game + screenshots copied to ${out})`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`velmora: dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
