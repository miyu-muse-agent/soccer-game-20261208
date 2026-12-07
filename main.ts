// Harbor Cup Soccer — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into the output directory
// (MAKEFUN_OUTPUT_DIR, or /output in the grader) and writes dossier.json there
// with the vendored make.fun library, so the judge can read the entry.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own limits, so a local run refuses exactly what the scorer refuses.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
const INDEX_HTML_MAX_BYTES = 1024 * 1024;
const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, CAPS));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first refusal it meets; walk the output again
  // here and print every refusal, so one run shows the whole list of fixes.
  const problems = findProblems(outDir);
  if (problems.length === 0) problems.push(err.message);
  console.error(`main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length} reason${problems.length === 1 ? '' : 's'}):`);
  for (const problem of problems) console.error(`  ${problem}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}

/**
 * Every way the copied output breaks the gate's limits, one line each:
 * the game tree (entries, bytes, path lengths, plain files only, index.html),
 * and the screenshots (count, names, sizes, PNG or JPEG magic bytes).
 */
function findProblems(dir: string): string[] {
  const problems: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');

  // Walk game/ once, counting entries and bytes and noting anything unusual.
  const gameDir = join(dir, 'game');
  let entries = 0;
  let totalBytes = 0;
  let indexBytes = -1;
  const walk = (rel: string): void => {
    let names: string[];
    try {
      names = readdirSync(rel === '' ? gameDir : join(gameDir, rel));
    } catch {
      problems.push(`dossier: game/${rel === '' ? '' : `${rel}/`} cannot be read`);
      return;
    }
    for (const name of names) {
      const relPath = rel === '' ? name : `${rel}/${name}`;
      if (Buffer.byteLength(relPath, 'utf8') > (CAPS.game_path_max_bytes ?? 1000)) {
        problems.push(`dossier cap: game/${relPath} is a path of ${fmt(Buffer.byteLength(relPath, 'utf8'))} bytes (max ${fmt(CAPS.game_path_max_bytes ?? 1000)})`);
      }
      entries += 1;
      let st;
      try {
        st = statSync(join(gameDir, relPath));
      } catch {
        problems.push(`dossier: game/${relPath} cannot be read`);
        continue;
      }
      if (st.isDirectory()) walk(relPath);
      else if (st.isFile()) {
        totalBytes += st.size;
        if (relPath === 'index.html') indexBytes = st.size;
      } else {
        problems.push(`dossier: game/${relPath} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
  };
  try {
    if (!statSync(gameDir).isDirectory()) throw new Error('not a directory');
    walk('');
  } catch {
    problems.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  }
  if (entries > (CAPS.game_max_files ?? 993)) {
    problems.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(CAPS.game_max_files ?? 993)})`);
  }
  if (totalBytes > (CAPS.game_max_bytes ?? 50331648)) {
    problems.push(`dossier cap: game/'s files come to ${fmt(totalBytes)} bytes (max ${fmt(CAPS.game_max_bytes ?? 50331648)})`);
  }
  if (indexBytes === -1) problems.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  else if (indexBytes > INDEX_HTML_MAX_BYTES) {
    problems.push(`dossier cap: game/index.html is ${fmt(indexBytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }

  // The screenshots, in name order, as buildDossier reads them.
  const shotsDir = join(dir, 'screenshots');
  let shots: string[] = [];
  try {
    if (!statSync(shotsDir).isDirectory()) throw new Error('not a directory');
    shots = readdirSync(shotsDir)
      .filter((name) => !name.startsWith('.') && statSync(join(shotsDir, name)).isFile())
      .sort();
  } catch {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  }
  if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > (CAPS.screenshots?.max ?? 4)) {
    problems.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(CAPS.screenshots?.max ?? 4)}): ${shots.join(', ')}`);
  }
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!SHOT_NAME.test(name)) {
      problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const size = statSync(path).size;
    if (size > (CAPS.screenshots?.max_bytes ?? 262144)) {
      problems.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(CAPS.screenshots?.max_bytes ?? 262144)})`);
    }
    const head = readFileSync(path).subarray(0, 8);
    const isPng = head.equals(PNG_MAGIC);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
  return problems;
}
