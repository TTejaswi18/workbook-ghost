// scripts/contrast-check.mjs
// Prints the WCAG contrast ratio of every text/background pair used by
// shared/story-ui/theme.css, for the light and dark theme. Run: node scripts/contrast-check.mjs
// Colors are read from the theme file, so the table cannot drift from the CSS.
// Exit code 1 if any pair fails.

import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../shared/story-ui/theme.css', import.meta.url), 'utf8');

// Returns { name: value } for every custom property in one CSS block body.
function readVars(block) {
  const vars = {};
  for (const m of block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) vars[m[1]] = m[2].trim();
  return vars;
}

// Returns the text between the braces of the first block that starts with `start`.
function blockAfter(start) {
  const from = css.indexOf(start);
  const open = css.indexOf('{', from);
  return css.slice(open + 1, css.indexOf('\n}', open));
}

const light = readVars(blockAfter(':root {'));
const dark = { ...light, ...readVars(blockAfter(':root[data-theme="dark"]')) };

// Resolves var(--x) chains and returns [r, g, b].
function rgb(value, vars) {
  const ref = /^var\(--([a-z0-9-]+)\)$/.exec(value);
  if (ref) return rgb(vars[ref[1]], vars);
  const n = parseInt(value.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// WCAG relative luminance of an [r, g, b] color.
function luminance([r, g, b]) {
  const f = c => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

// Composites a color with alpha over an opaque background.
function over(fg, alpha, bg) {
  return fg.map((c, i) => Math.round(c * alpha + bg[i] * (1 - alpha)));
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [use, fg var, bg var, minimum ratio]. A var of the form "a@0.3/b" is color a at
// alpha 0.3 over color b (for semi-transparent surfaces).
const PAIRS = [
  ['Body text on card (.page, .top, panels)', 'ink', 'card', 4.5],
  ['Body text on near-white/navy base (.sum, textarea)', 'ink', 'bg', 4.5],
  ['Muted text on card', 'muted', 'card', 4.5],
  ['Muted text on base (.sum, tray cards)', 'muted', 'bg', 4.5],
  ['Accent text (.chap, .num, outline buttons) on card', 'accent-orange', 'card', 4.5],
  ['Steel blue accent text on card', 'blue-text', 'card', 4.5],
  ['Magenta text on card', 'magenta-text', 'card', 4.5],
  ['Mint text on card', 'mint-text', 'card', 4.5],
  ['Accent text on base (.tc-kind)', 'accent-orange', 'bg', 4.5],
  ['Steel blue accent text on base', 'blue-text', 'bg', 4.5],
  ['Weekly Log main button / tab selected (pale amber)', 'on-amber', 'pale-amber', 4.5],
  ['Handover Pack main button / tab selected (pale blue)', 'on-blue', 'pale-blue', 4.5],
  ['Flip card back, Weekly Log', 'on-amber', 'pale-amber', 4.5],
  ['Flip card back, Handover Pack', 'on-blue', 'pale-blue', 4.5],
  ['Spot Resolve button (pale amber)', 'on-amber', 'pale-amber', 4.5],
  ['Status card Missing; sealed gate panel; summary Missing; Vowkeeper panel', 'on-magenta', 'pale-magenta', 4.5],
  ['Status card Pending/Waiting/Blocked/...; ajar gate panel', 'on-amber', 'pale-amber', 4.5],
  ['Status card Done/Documented; open gate panel; summary Documented', 'on-mint', 'pale-mint', 4.5],
  ['Status card Unverified/Vow open/More; summary Unverified', 'on-blue', 'pale-blue', 4.5],
  ['Vowkeeper main button (pale magenta on navy)', 'pale-magenta', 'navy', 4.5],
  ['Vowkeeper outline buttons and note (navy on pale magenta)', 'navy', 'pale-magenta', 4.5],
  ['Selected tab / main button border (accent text) on card', 'accent-orange', 'card', 3],
  ['Handover Pack accent border on card', 'blue-text', 'card', 3],
  ['Mark text on amber highlight', 'ink', 'mark-amber', 4.5],
  ['Mark text on magenta highlight', 'ink', 'mark-magenta', 4.5],
  ['Mascot eyes/mouth on body', 'navy', 'ghost-body', 4.5],
  ['UI border: textarea/tab/tray border on base', 'edge', 'bg', 3],
  ['UI border: tab/card border on card', 'edge', 'card', 3],
  ['Page border (magenta tint) on card', 'magenta-text', 'card', 3],
  ['Page border (steel blue tint) on card', 'blue-text', 'card', 3],
  ['Page border (mint tint) on card', 'mint-text', 'card', 3],
  ['Page border (amber tint) on card', 'accent-orange', 'card', 3],
  ['Gate border navy on pale magenta panel', 'navy', 'pale-magenta', 3],
  ['Gate border navy on pale amber panel', 'navy', 'pale-amber', 3],
  ['Gate border navy on pale mint panel', 'navy', 'pale-mint', 3],
  ['Door edge navy on pale door (sealed)', 'navy', 'pale-magenta', 3],
  ['Spot Resolve button border (amber text) on card', 'amber-text', 'card', 3]
];

let failed = 0;
const rows = [];
for (const [themeName, vars] of [['light', light], ['dark', dark]]) {
  const all = { ...vars, white: '#ffffff', 'accent-orange': vars['amber-text'] };
  for (const [use, fg, bg, min] of PAIRS) {
    const f = rgb(`var(--${fg})`, all);
    const b = rgb(`var(--${bg})`, all);
    const r = ratio(f, b);
    const ok = r >= min;
    if (!ok) failed += 1;
    rows.push([themeName, use, '--' + fg, '--' + bg, r.toFixed(2), '>= ' + min, ok ? 'pass' : 'FAIL']);
  }
}
// Text that must sit on a wash would be composited here. None does: every
// text surface is opaque. Sample a composited check for the record: the
// strongest dark wash (magenta at 0.18) under the Vowkeeper-free page base.
const sample = over(rgb('var(--magenta)', dark), 0.18, rgb('var(--bg)', dark));
rows.push(['dark', 'Info: strongest wash composited on base (not a text surface)', '--ink', 'wash', ratio(rgb('var(--ink)', dark), sample).toFixed(2), 'info', 'info']);

// Villa silhouette (alpha = --villa-opacity) composited over the base, vs body and muted text.
// Blur only softens it, so the unblurred silhouette is the worst case.
for (const [themeName, vars] of [['light', light], ['dark', dark]]) {
  const alpha = parseFloat(vars['villa-opacity']);
  const villa = over(rgb('var(--villa)', vars), alpha, rgb('var(--bg)', vars));
  for (const name of ['ink', 'muted']) {
    const r = ratio(rgb(`var(--${name})`, vars), villa);
    const ok = r >= 4.5;
    if (!ok) failed += 1;
    rows.push([themeName, 'Text on villa silhouette over base (if text overlaps it)', '--' + name, 'villa', r.toFixed(2), '>= 4.5', ok ? 'pass' : 'FAIL']);
  }
}

for (const row of rows) console.log(row.join(' | '));
console.log(failed === 0 ? 'ALL PASS' : failed + ' FAIL');
process.exit(failed === 0 ? 0 : 1);
