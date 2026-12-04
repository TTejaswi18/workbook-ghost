// Refreshes docs/ for GitHub Pages from a fresh dist/ build.
// Uses only Node built-ins. Run with: npm run build:pages
//
// Steps:
//   1. Run scripts/build-dist.mjs (creates dist/ and dist.zip).
//   2. Remove the generated paths in docs/ (and nothing else).
//   3. Copy everything from dist/ into docs/.
//   4. Make sure docs/.nojekyll exists. docs/PROJECT_STATUS.md is never touched.
import { cpSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const docs = join(root, 'docs');

// Paths inside docs/ that are generated copies. Old layouts (apps, core) are included.
const GENERATED_PATHS = ['apps', 'core', 'index.html', 'shared', 'weekly-log', 'handover-pack'];

// Runs the dist build. Stops the script if it fails.
function runDistBuild() {
  const script = join(root, 'scripts', 'build-dist.mjs');
  const result = spawnSync(process.execPath, [script], { stdio: 'inherit' });
  if (result.status !== 0 || !existsSync(join(dist, 'index.html'))) {
    console.error('The dist build failed, so docs/ was not changed.');
    process.exit(1);
  }
}

// Deletes the generated paths from docs/.
function removeGeneratedPaths() {
  GENERATED_PATHS.forEach((name) => rmSync(join(docs, name), { recursive: true, force: true }));
}

// Copies the contents of dist/ into docs/.
function copyDistToDocs() {
  cpSync(dist, docs, { recursive: true });
}

// Creates docs/.nojekyll when it is missing, so GitHub Pages serves files as they are.
function ensureNoJekyll() {
  const marker = join(docs, '.nojekyll');
  if (!existsSync(marker)) writeFileSync(marker, '');
}

function main() {
  runDistBuild();
  removeGeneratedPaths();
  copyDistToDocs();
  ensureNoJekyll();
  console.log('Refreshed docs/ from dist/.');
}

main();
