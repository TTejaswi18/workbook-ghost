# Workbook Ghost — Project Rules

## Code style

- Write plain JavaScript. No TypeScript, no JSX, no build step, no bundler.
- Every file must run as a native ES module (`type="module"`). Use `import`/`export` syntax throughout.
- Use relative paths for all imports (e.g. `../../shared/index.js`). Never use bare specifiers or absolute paths.
- Keep functions short and single-purpose. If a function needs a long comment to explain what it does, it should probably be two functions.
- Write clear comments above every exported function explaining what it takes, what it returns, and any side effects. A beginner should be able to understand the code without reading the whole file.
- Prefer `const` over `let`. Never use `var`.
- Avoid clever one-liners. Readable beats terse.

## Folder rules

```
shared/             ← shared engine; zero app logic; DOM only inside shared/story-ui/
weekly-log/         ← self-contained app; imports from ../shared/index.js (scripts import '../../shared/index.js')
handover-pack/      ← self-contained app; imports from ../shared/index.js (scripts import '../../shared/index.js')
templates/app-template/ ← starting point for a new app
```

Inside `shared/`:

```
shared/index.js             ← the public entry; the only file apps import
shared/knowledge-engine/    ← gate, Ghost Score, summary, entry status, question flow (pure)
shared/glossary/            ← glossary parsing and merging (pure)
shared/open-item-detection/ ← gapDetector.js (haunted spots) and vows.js (Vowkeeper)
shared/storage/             ← store.js and sessionData.js (localStorage)
shared/story-ui/            ← the only DOM area in shared/
shared/tests/               ← unit and property-based tests for shared/
```

- **`shared/story-ui/` is the one DOM exception.** The "zero DOM" rule applies to everything in `shared/` except `shared/story-ui/`. Its files are `story.js`, `fragments.js`, `assembly.js`, `panel.js`, `effects.js`, `mascot.js` and `theme.css`. Those are the only place in `shared/` allowed to touch the DOM. All other `shared/` modules stay DOM-free.
- **Never put app-specific logic in `shared/`.** The shared engine must stay ignorant of which app is running.
- **Never reach into shared internals from an app.** Apps import only from `shared/index.js` (written `'../../shared/index.js'` from `weekly-log/scripts/` and `handover-pack/scripts/`), never from individual shared modules like `shared/storage/store.js` directly.
- **Each app folder is independent.** An app must work by opening its `index.html` through a static server, with no dependency on the other app folder.
- If you find yourself writing something in `shared/` that only makes sense for one app, move it into that app's folder.

### App folder shape

Each app folder has:

```
<app>/index.html
<app>/scripts/   ← ui.js (shell), questions.js, plus app-only helpers
<app>/styles/style.css
<app>/tests/     ← Jest tests for the app-only helpers
```

## localStorage keys

All keys must follow the pattern `wbg_{appId}_{sessionId}_{suffix}`.

- `appId` is passed by the app shell to `initSession` (e.g. `'weekly-log'`, `'handover-pack'`).
- Never hardcode an appId inside `shared/`.
- The two apps must never read or overwrite each other's data.
- Suffixes in use: `0` to `3` (answers), `complete`, `resolved` (resolved haunted spots), `vows` and `closed`. The glossary key is `wbg_{appId}_glossary` (no session id).
- The Vowkeeper adds `_vows`, giving `wbg_{appId}_{sessionId}_vows`. It stores the resolved vows and is per-app.
- Closing an entry writes `wbg_{appId}_{sessionId}_closed`. Nothing is deleted when an entry is closed.
- Existing keys and suffixes are unchanged. Never rename them.

## Pure modules added by story-flow and the Vowkeeper

- `shared/open-item-detection/vows.js`, `shared/knowledge-engine/gateStatus.js`, `shared/knowledge-engine/gateProgress.js`, `shared/knowledge-engine/ghostScore.js`, `shared/knowledge-engine/summarySections.js` and `shared/knowledge-engine/entryStatus.js` are pure modules.
- They use no DOM and no appId literals (appId is always passed in).
- They use no localStorage, except the vows read/write helpers in `shared/open-item-detection/vows.js` (`readResolvedVows`, `writeResolvedVows`).
- All of them are re-exported through `shared/index.js`, and apps import them only from there.

## Adding a new app

1. Copy `templates/app-template/` to a new folder `<name>/` at the project root. It has `index.html`, `scripts/questions.js`, `scripts/ui.js` and `styles/style.css`.
2. Write a `scripts/questions.js` that exports a `QuestionConfig[]` array — `id`, `text`, `required` on every entry.
3. Import from `../../shared/index.js`. Do not modify anything in `shared/`.
4. Choose a unique `APP_ID`. Test by opening `http://localhost:<port>/<name>/` through a static server.

## Tests

- **Run the unit tests and property-based tests after every change to any file in `shared/`.** Do not skip this.
- Unit tests for the engine live in `shared/tests/`. App tests live in `weekly-log/tests/` and `handover-pack/tests/`.
- npm scripts (all use `node --experimental-vm-modules` with Jest):
  - `npm test` — `shared/tests/` only.
  - `npm run test:weekly-log` — `shared/tests/` and `weekly-log/tests/`.
  - `npm run test:handover-pack` — `shared/tests/` and `handover-pack/tests/`.
  - `npm run test:all` — `shared/tests/`, `weekly-log/tests/` and `handover-pack/tests/`. Use this as the full command.
- Property-based tests use [fast-check](https://github.com/dubzzz/fast-check). Each property must run a minimum of 100 iterations.
- All 14 correctness properties (P1–P14) must stay green.
- The new story-flow and Vowkeeper properties 1–16 must stay green alongside P1–P14.
- End-to-end tests live in `tests/e2e/` and run with `npm run test:e2e` (Playwright). They are optional and do not need to run on every save. At the last run 5 of 13 passed. The 8 failures pre-date the restructure (14.5, 14.6 and 14.8 expect "The gate is open" but the gate shows "ajar" without a glossary term; 13.1–13.4 target the old question screen). Do not change test assertions to make them pass without asking.

## Running locally

ES modules do not load from `file://` URLs. Always use a static server:

```bash
npx serve .
# or
python -m http.server 8080
```

Then open `http://localhost:3000/weekly-log/` or `http://localhost:3000/handover-pack/` (port 8080 for Python). The landing page is at `/`.

## Build and deploy

- `npm run build:dist` creates `dist/` and `dist.zip` (landing page, `shared/`, `weekly-log/`, `handover-pack/`, without test folders). Both are git-ignored.
- `npm run build:pages` runs the dist build, then refreshes the generated files in `docs/` for GitHub Pages. It keeps `docs/PROJECT_STATUS.md` and `docs/.nojekyll`.
- GitHub Pages serves `docs/` on `main` at https://ttejaswi18.github.io/workbook-ghost/. Run `npm run build:pages` and push to update it.

## Design preservation

- The layouts, colours, typography, spacing, ghosts, animations, interactions and behaviour of both apps must not change unless the user asks for it.
- Refactors, moves and renames must be verified with the tests and with screenshot comparison of the apps before and after.
