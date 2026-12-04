# Project status

Last verified on 2026-12-04 against commit `ad9abf9` plus the uncommitted documentation changes of story-flow task 32.

## What is in the repository

- The full source of both apps and the shared engine is present.
- Layout:
  - `index.html`: landing page linking to both apps.
  - `weekly-log/` and `handover-pack/`: the two apps (`index.html`, `scripts/`, `styles/`, `tests/`).
  - `shared/`: the engine (`index.js` public entry, `knowledge-engine/`, `glossary/`, `open-item-detection/`, `storage/`, `story-ui/`, `tests/`).
  - `templates/app-template/`: starting point for a new app.
  - `tests/e2e/`: Playwright tests.
  - `scripts/`: `build-dist.mjs`, `build-pages.mjs`, `contrast-check.mjs`.
  - `media/`: demo video subtitles and README screenshots.
  - `docs/`: this file, `.nojekyll`, and a copy of the built site made by `npm run build:pages`.
- It is a static site with no backend. Data stays in each visitor's browser `localStorage` under keys `wbg_{appId}_{sessionId}_{suffix}`.

## Test results

| Check | Result |
| --- | --- |
| `npm run test:all` | 30 suites, 265 tests, all pass |
| `npm run test:weekly-log` | 28 suites, 252 tests, all pass |
| `npm run test:handover-pack` | 26 suites, 250 tests, all pass |
| `npx playwright test` | 13 tests: 5 pass, 8 fail (known, see below) |
| `node scripts/contrast-check.mjs` | All pairs pass |

### Known end-to-end failures

These eight failures existed before the folder restructure (tasks 30 and 31) and are unchanged by it:

- **14.5, 14.6, 14.8** expect the text "The gate is open". Since the three-state gate (story-flow task 20), the gate shows "ajar" when the answers have no glossary term, and these tests do not add one.
- **13.1, 13.2, 13.3 (two tests), 13.4** target the old question screen (`.progress`, "Handover Pack Summary"), which the story pages replaced.

Passing: 14.1, 14.2, 14.3, 14.4, 14.7.

## Deployment

- GitHub Pages is enabled for https://github.com/TTejaswi18/workbook-ghost and serves `docs/` on `main` at https://ttejaswi18.github.io/workbook-ghost/.
- `docs/` holds an up-to-date copy of the built site. Pages setting: Settings → Pages → Deploy from a branch → `main` → `/docs` → Save.

## Open items

- Story-flow task 24 (gate test layout: Start over near the top, no duplicate reason list) is not done.
- The eight end-to-end tests listed above need updating to the current UI.
- Automatic zipping in `build-dist.mjs` works on Windows only.
