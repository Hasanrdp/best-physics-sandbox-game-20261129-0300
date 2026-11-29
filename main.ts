// Tumbleforge's hand-in program. It copies the game and its screenshots
// from this repository into the output directory and writes the dossier the
// judge reads, using the kit's library unchanged. Run it as:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function main() {
  const repo = resolve(import.meta.dirname ?? '.');
  const out = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  const gameDir = join(repo, 'game');
  const shotsDir = join(repo, 'screenshots');
  if (!existsSync(gameDir)) fail(`no game/ directory in ${repo}`);
  if (!existsSync(join(gameDir, 'index.html'))) fail('game/index.html is missing');
  if (!existsSync(shotsDir)) fail(`no screenshots/ directory in ${repo}`);
  // The gate wants 3 or 4 screenshots, each a JPEG or PNG under 256 KiB;
  // read what is actually there instead of assuming the names.
  const shotFiles = readdirSync(shotsDir)
    .filter((name) => /\.(?:jpg|jpeg|png)$/i.test(name) && !name.startsWith('.'))
    .sort();
  if (shotFiles.length < 3 || shotFiles.length > 4) {
    fail(`screenshots/ holds ${shotFiles.length} images, the gate wants 3 or 4`);
  }

  // Start from an empty output directory so a stale file can never leak in.
  // Never remove the directory itself: on the grader /output is a bind
  // mount, and rmSync on a mount point throws EBUSY (exit 1). Empty its
  // contents instead, keeping the directory.
  mkdirSync(out, { recursive: true });
  for (const name of readdirSync(out)) {
    rmSync(join(out, name), { recursive: true, force: true });
  }
  cpSync(gameDir, join(out, 'game'), { recursive: true });
  cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

  let dossier;
  try {
    dossier = buildDossier(out, caps);
  } catch (error) {
    fail(`dossier refused: ${error.message}`);
  }
  // The gate caps dossier.json at 1.5 MiB, tighter than the library's own
  // 4 MiB, so check the tighter one here rather than failing at the gate.
  if (dossier.length > 1536 * 1024) {
    fail(`dossier is ${dossier.length} bytes, over the gate's 1.5 MiB cap`);
  }
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${out}/dossier.json (${dossier.length} bytes)`);
}

main();
