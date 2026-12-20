// Aurora Courier — hand-in entrypoint.
// Copies the static game and its screenshots to the output directory and
// writes the dossier the judge reads, using the kit's own builder so the
// bytes match what the gate rebuilds from the same files.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Preflight: fail loudly here rather than hand in a broken entry — the
// gate wants game/index.html present and 3–4 screenshots, cover first.
if (!existsSync(join(repoRoot, 'game', 'index.html'))) {
  throw new Error('game/index.html missing — nothing playable to hand in');
}
const shots = readdirSync(join(repoRoot, 'screenshots'))
  .filter((name) => /\.(png|jpe?g)$/i.test(name))
  .sort();
if (shots.length < 3 || shots.length > 4) {
  throw new Error(`expected 3-4 screenshots, found ${shots.length}: ${shots.join(', ')}`);
}

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), {
  recursive: true,
});

const dossier = buildDossier(repoRoot, {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1_000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`Aurora Courier handed in: dossier ${dossier.length} bytes -> ${outputDir}`);
