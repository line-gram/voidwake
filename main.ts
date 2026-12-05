import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

if (outputDir === path.resolve(root)) {
  console.error('VOIDWAKE: refusing to write into the repository root; set MAKEFUN_OUTPUT_DIR.');
  process.exit(1);
}

function countFiles(dir: string): number {
  let total = 0;
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    total += statSync(full).isDirectory() ? countFiles(full) : 1;
  }
  return total;
}

function freshCopy(source: string, destination: string): void {
  if (!existsSync(source)) throw new Error(`missing entry directory: ${source}`);
  rmSync(destination, { recursive: true, force: true });
  cpSync(source, destination, { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
freshCopy(path.join(root, 'game'), path.join(outputDir, 'game'));
freshCopy(path.join(root, 'screenshots'), path.join(outputDir, 'screenshots'));

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const dossier = buildDossier(outputDir, caps);
const dossierPath = path.join(outputDir, 'dossier.json');
writeFileSync(dossierPath, dossier);

const gameFiles = countFiles(path.join(outputDir, 'game'));
const shotFiles = countFiles(path.join(outputDir, 'screenshots'));
console.log(`VOIDWAKE copied ${gameFiles} game files and ${shotFiles} screenshots; dossier ${dossier.length} bytes -> ${dossierPath}`);
