# Workbook Ghost — Project Rules

## Code style

- Write plain JavaScript. No TypeScript, no JSX, no build step, no bundler.
- Every file must run as a native ES module (`type="module"`). Use `import`/`export` syntax throughout.
- Use relative paths for all imports (e.g. `../../core/index.js`). Never use bare specifiers or absolute paths.
- Keep functions short and single-purpose. If a function needs a long comment to explain what it does, it should probably be two functions.
- Write clear comments above every exported function explaining what it takes, what it returns, and any side effects. A beginner should be able to understand the code without reading the whole file.
- Prefer `const` over `let`. Never use `var`.
- Avoid clever one-liners. Readable beats terse.

## Folder rules

```
core/               ← shared engine only; zero DOM, zero app logic
apps/weekly-log/    ← self-contained; imports from ../../core/index.js
apps/handover-pack/ ← self-contained; imports from ../../core/index.js
```

- **`core/ui/` is the one DOM exception.** The "zero DOM" rule above applies to everything in `core/` except `core/ui/` (`story.js`, `theme.css`, `effects.js`, `mascot.js`). Those four files are the only place in `core/` allowed to touch the DOM. All other `core/` modules stay DOM-free.
- **Never put app-specific logic in `core/`.** The core must stay ignorant of which app is running.
- **Never reach into core internals from an app.** Apps import only from `core/index.js` — never from individual core modules like `core/store.js` directly.
- **Each app folder is independent.** An app must work by opening its `index.html` through a static server, with no dependency on the other app folder.
- If you find yourself writing something in `core/` that only makes sense for one app, move it into that app's folder.

## localStorage keys

All keys must follow the pattern `wbg_{appId}_{sessionId}_{suffix}`.

- `appId` is passed by the app shell to `initSession` (e.g. `'weekly-log'`, `'handover-pack'`).
- Never hardcode an appId inside `core/`.
- The two apps must never read or overwrite each other's data.
- The Vowkeeper adds one suffix: `_vows`, giving `wbg_{appId}_{sessionId}_vows`. It stores the resolved vows and is per-app. Existing keys and suffixes are unchanged.

## Pure modules added by story-flow and the Vowkeeper

- `core/vows.js`, `core/gateStatus.js` and `core/ghostScore.js` are pure modules.
- They use no DOM and no appId literals (appId is always passed in).
- They use no localStorage, except the vows read/write helpers in `core/vows.js` (`readResolvedVows`, `writeResolvedVows`).
- All three are re-exported through `core/index.js`, and apps import them only from there.

## Adding a new app

1. Create `apps/<name>/` with `index.html`, `questions.js`, `ui.js`, and `style.css`.
2. Write a `questions.js` that exports a `QuestionConfig[]` array — `id`, `text`, `required` on every entry.
3. Import from `../../core/index.js`. Do not modify anything in `core/`.
4. Test by opening `http://localhost:<port>/apps/<name>/` through a static server.

## Tests

- **Run the unit tests and property-based tests after every change to any file in `core/`.** Do not skip this.
- Unit tests live in `core/tests/`. Run them with: `node --experimental-vm-modules node_modules/.bin/jest core/tests/`
  or whatever test runner is configured for the project.
- Property-based tests use [fast-check](https://github.com/dubzzz/fast-check). Each property must run a minimum of 100 iterations.
- All 14 correctness properties (P1–P14) must stay green.
- The new story-flow and Vowkeeper properties 1–16 must stay green alongside P1–P14.
- Full test command (core and app tests): `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/`
  Add `apps/handover-pack/tests/` to the command if that folder exists. It does not exist at the moment.
- Playwright end-to-end tests are optional and do not need to run on every save.

## Running locally

ES modules do not load from `file://` URLs. Always use a static server:

```bash
npx serve .
# or
python -m http.server 8080
```

Then open `http://localhost:3000/apps/weekly-log/` (or port 8080 for Python).
