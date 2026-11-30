// main.ts — hands the Topple Yard game in: copies game/ and screenshots/ into
// the output directory and writes the dossier buildDossier makes from them.
// Run as: MAKEFUN_OUTPUT_DIR=out node main.ts   (the grader uses /output)
import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const root = new URL('.', import.meta.url).pathname;

// Empty the output directory's contents, but never remove the directory
// itself: the grader mounts /output for us and its parent is read-only, so
// deleting it fails (EPERM) and the run exits 1. Removing only its entries
// works because /output itself is writable.
mkdirSync(out, { recursive: true });
for (const name of readdirSync(out)) {
  rmSync(join(out, name), { recursive: true, force: true });
}
for (const dir of ['game', 'screenshots']) {
  const from = join(root, dir);
  if (existsSync(from)) cpSync(from, join(out, dir), { recursive: true });
}
const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log('wrote ' + out + '/dossier.json (' + dossier.length + ' bytes)');
