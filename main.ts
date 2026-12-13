// Lantern Tide — hand-in program for make.fun's best fishing game bounty.
// Copies the playable game/ and its screenshots/ into the output directory
// and writes dossier.json with the kit's own buildDossier, byte for byte
// the way the gate rebuilds it. Runs on Node 22, standard library only,
// and writes the same bytes on every run.

import { cpSync, mkdirSync, writeFileSync, chmodSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function ensureDir(dir: string): void {
  mkdirSync(dir, { recursive: true, mode: 0o755 });
}

function chmodTree(dir: string): void {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      chmodSync(path, 0o755);
      chmodTree(path);
    } else {
      chmodSync(path, 0o644);
    }
  }
}

ensureDir(out);
for (const part of ["game", "screenshots"]) {
  const dest = join(out, part);
  ensureDir(dest);
  cpSync(join(root, part), dest, { recursive: true });
  chmodTree(dest);
}

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
const dossierPath = join(out, "dossier.json");
writeFileSync(dossierPath, dossier);
chmodSync(dossierPath, 0o644);
console.log(`Lantern Tide handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${out}`);
