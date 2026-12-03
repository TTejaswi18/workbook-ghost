// Builds dist/ (the public demo folder) and dist.zip from the project root.
// Uses only Node built-ins. Run with: npm run build:dist
import { cpSync, rmSync, mkdirSync, copyFileSync, existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const zip = join(root, 'dist.zip');

// Returns true if a path should be left out of dist (tests, template, dotfiles).
function isExcluded(sourcePath) {
  const parts = sourcePath.split(sep);
  if (parts.includes('tests')) return true;
  if (parts.includes('_template')) return true;
  return parts.some((part) => part === '.gitkeep');
}

// Copies one folder into dist, keeping its structure and skipping excluded paths.
function copyFolder(relative) {
  cpSync(join(root, relative), join(dist, relative), {
    recursive: true,
    filter: (source) => !isExcluded(source.slice(root.length)),
  });
}

// Creates dist.zip whose top level is the dist contents. Windows only for now.
function makeZip() {
  if (existsSync(zip)) rmSync(zip);
  if (process.platform !== 'win32') {
    console.log('dist/ is ready. Automatic zipping is only supported on Windows; zip the contents of dist/ manually.');
    return;
  }
  // Windows PowerShell 5.1 Compress-Archive writes backslash entry names, which
  // break on many hosts. This script writes entries with forward slashes instead.
  const script = [
    'Add-Type -AssemblyName System.IO.Compression',
    'Add-Type -AssemblyName System.IO.Compression.FileSystem',
    '$src = $env:WBG_DIST',
    '$archive = [System.IO.Compression.ZipFile]::Open($env:WBG_ZIP, "Create")',
    'Get-ChildItem -LiteralPath $src -Recurse -File | ForEach-Object {',
    '  $name = $_.FullName.Substring($src.Length).TrimStart("\\", "/").Replace("\\", "/")',
    '  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $_.FullName, $name) | Out-Null',
    '}',
    '$archive.Dispose()',
  ].join('\n');
  const result = spawnSync('powershell.exe', ['-NoProfile', '-Command', script], {
    stdio: 'inherit',
    env: { ...process.env, WBG_DIST: dist, WBG_ZIP: zip },
  });
  if (result.status !== 0) {
    console.error('Compress-Archive failed. dist/ is ready; zip its contents manually.');
    process.exitCode = 1;
  }
}

function main() {
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });
  copyFileSync(join(root, 'index.html'), join(dist, 'index.html'));
  copyFolder('core');
  copyFolder(join('apps', 'weekly-log'));
  copyFolder(join('apps', 'handover-pack'));
  makeZip();
  if (existsSync(zip)) console.log(`Created dist/ and dist.zip (${statSync(zip).size} bytes)`);
}

main();
