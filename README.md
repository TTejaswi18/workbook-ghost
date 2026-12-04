# Workbook Ghost

Workbook Ghost is a small, haunted, page-by-page story that helps one person write down what the next person needs to know. It runs entirely in the browser. There is no server and no account, and nothing leaves your computer.

![Workbook Ghost landing page](media/screenshots/landing.png)

## Contents

1. [The real problem](#the-real-problem)
2. [Why knowledge gets lost in transitions](#why-knowledge-gets-lost-in-transitions)
3. [How Workbook Ghost helps](#how-workbook-ghost-helps)
4. [The two apps](#the-two-apps)
5. [How the two apps work together](#how-the-two-apps-work-together)
6. [Features](#features)
7. [Open-item detection](#open-item-detection)
8. [Glossary](#glossary)
9. [Tech stack](#tech-stack)
10. [Folder structure](#folder-structure)
11. [Prerequisites](#prerequisites)
12. [Installation](#installation)
13. [Running the apps](#running-the-apps)
14. [Running the tests](#running-the-tests)
15. [Building](#building)
16. [Screenshots](#screenshots)
17. [Demo](#demo)
18. [Project status](#project-status)
19. [Contributing](#contributing)
20. [License](#license)

## The real problem

When someone changes role, goes on leave or leaves a team, part of what they know goes with them. Written handover notes are often short, written in a hurry, or never written at all.

## Why knowledge gets lost in transitions

- **Promises live in people's heads.** "I told Meena she would have the totals by Friday" is rarely written down, so nobody else knows it exists.
- **Unfinished work looks finished.** Notes say what was done, but not what is still pending, blocked or waiting on someone.
- **Jargon is not explained.** Abbreviations and nicknames that are obvious to the author confuse the successor.
- **Nobody checks the notes.** A handover document can be empty in the places that matter and no one notices.

## How Workbook Ghost helps

Workbook Ghost turns the handover into a short story with four chapters. While you write, it points at the things that are most often lost:

- The **Vowkeeper** notices sentences that look like promises and asks you to keep or release each one.
- **Haunted spots** are sentences that mention unfinished work (for example "pending" or "blocked"). You mark each one resolved.
- **Glossary cards** collect the terms you explain in chapter 4.
- The **gate** at the end tells you whether the handover is complete, and a **Ghost Score** shows how much knowledge could still vanish.

Detection is based on simple keywords, not AI. It can miss things and flag things that are not problems. See [Open-item detection](#open-item-detection).

## The two apps

### Weekly Log

A short weekly check-in. Each ISO week gets its own entry (an "attempt"). The four chapters ask:

1. What did you accomplish this week?
2. What blockers or challenges did you run into?
3. What are your priorities for next week?
4. Were there any notable events, meetings, or decisions this week?

Its purpose is to keep a regular record of the week so that promises and loose ends are caught before they are forgotten. The panel at the bottom lists past weeks and can export everything as a JSON file.

### Handover Pack

A handover written when someone hands their work to a successor. The four chapters ask:

1. What are your main role responsibilities?
2. What projects are currently in progress, and what is the status of each?
3. Who are the key contacts (colleagues, clients, vendors) your successor should know, and what is each one for?
4. What recurring tasks do you perform (daily, weekly, monthly), and when are they due?

`handover-pack/scripts/questions.js` also defines two more questions (where access credentials are stored, and known gaps). The story uses only the first four, because every story has exactly four chapters. Whatever you write, describe where credentials are kept, never the passwords themselves.

Its purpose is to leave the next person a complete handover. The "Last handover" card at the top shows the previous handover to whoever opens the app next, and the export panel saves a text file.

## How the two apps work together

Both apps are thin shells around one shared engine in `shared/`. Each app only supplies its own questions, accent colour (orange for Weekly Log, purple for Handover Pack), sample answers and its own panel at the bottom of the page.

- The story, Vowkeeper, haunted spots, glossary cards, gate, Ghost Score and summary are the same code in both apps.
- The data is separate. Every key in the browser's `localStorage` starts with `wbg_{appId}_`, where `appId` is `weekly-log` or `handover-pack`, so one app never reads or overwrites the other's data.
- The apps do not import each other. Each one works on its own when served from a static server.
- The landing page (`index.html`) links to both.
- "Last handover" is shown only in Handover Pack. Weekly Log has no equivalent card. It lists past weeks in its bottom panel.

## Features

![Weekly Log sealed gate](media/screenshots/weekly-log-gate.jpg)

- **Story pages.** Only one page is visible at a time: sealed gate, chapters 1 to 4, then the gate test. Pages slide one after another.
- **Vowkeeper.** A ghost holding a scroll peeks in when you type a sentence that looks like a promise and asks "Keep my vow" or "Release it". Leaving chapter 3 with an unresolved vow is blocked until you choose. Each vow is shown as kept or released in the summary.
- **Haunted spots.** Chapter 3 lists sentences that mention unfinished work. Each has a Resolve button.
- **Glossary flip cards.** Terms written in chapter 4 appear as flip cards.
- **Three-state gate.** The gate is *sealed* while an answer is empty or a vow is unresolved. It is *ajar* when all four answers are filled and every vow is resolved, but a haunted spot is still open or there is no glossary term. It is *open* when all of that is done. Status cards explain what is holding the gate.
- **Ghost Score.** A number from 0 to 100 (lower is better). It is computed from seven checks: four answers, a glossary term, no open spots and no open vows. It is shown only when the gate is open, with a short sentence describing the level.
- **Summary sections.** When the gate is open the summary has three lists: Documented, Missing and Unverified (open vows and haunted spots). "Copy summary" copies the text.
- **Knowledge tray.** A strip at the top of the story collects small cards for answers, unresolved items, open vows and glossary terms. It highlights the words that caused a sentence to be flagged.
- **Past entries.** Each app lists its saved entries with a status line such as "2 of 4 chapters answered, 1 open vow, 0 open haunted spots, gate sealed". Each entry has Keep, Close and Reopen buttons. Close only sets a flag. Nothing is deleted.
- **Exports.** Weekly Log exports `worklog-YYYY-MM-DD.json` (completed entries, glossary, vows and the honesty note). Handover Pack exports `handover-YYYY-MM-DD.txt` (questions and answers, glossary, unanswered questions, gap list, vows and the honesty note).
- **Start over.** On the gate test page. It begins a new entry and keeps the old ones in the list.
- **Welcome back.** If saved answers exist, the sealed gate page says how many of the four chapters are saved.
- **Clear all data.** In the bottom panel, with a confirmation step. It deletes only that app's keys.
- **Sample story (optional).** A tick box on the first page can fill in sample answers so you can try the Vowkeeper.
- **Reduced motion.** Animations are turned off or simplified when the browser reports `prefers-reduced-motion: reduce`.
- **Light and dark themes.** The theme follows the system setting (`prefers-color-scheme`). There is no on-page switch. A page can force one with `data-theme="light"` or `"dark"` on the `html` element.
- **Storage warning.** If the browser's `localStorage` is not available, a banner says data is kept in memory only.

## Open-item detection

Detection is plain keyword matching, case-insensitive. **It can miss real promises and open items, and it can flag sentences that are not problems.** Treat it as a prompt, not a guarantee. The apps say this too.

**Vows** (answers 1 to 3 only). A sentence is a vow if it contains one of these as a whole word or phrase:

`I will`, `I'll`, `we will`, `promise`, `promised`, `vow`, `vowed`, or `by` followed by a weekday (`Monday` to `Sunday`) or `tomorrow`.

- Vow: "I promised Meena the totals by Friday." / "I will send the handover notes by Monday."
- Not a vow: "Bank file upload is pending." / "Sent the totals yesterday."

**Haunted spots** (all answers). A sentence (or line, if there is no sentence punctuation) is a haunted spot if it contains one of these:

`not done`, `pending`, `todo`, `follow up`, `waiting on`, `blocked`, `tbd`.

At most 50 spots are kept for one entry.

## Glossary

In chapter 4, write one term per line as:

```
TERM = meaning of the term
```

Each line with text on both sides of the `=` becomes a flip card. A repeated term keeps its first position and takes the latest meaning. The gate needs at least one term to be fully open.

The shared engine also still reads `TERM: definition` (an uppercase term of 1 to 20 letters or digits, then a colon) from every answer and saves it in the app's glossary. Those terms appear in the exports, but only `term = meaning` lines make flip cards and count toward the gate.

## Tech stack

- Plain JavaScript as native ES modules (`type="module"`), plain HTML and plain CSS.
- No framework, no bundler, no TypeScript and no external fonts or libraries at runtime.
- Data is saved in the browser's `localStorage`.
- Dev tools only: [Jest](https://jestjs.io/) for unit tests, [fast-check](https://github.com/dubzzz/fast-check) for property-based tests, [Playwright](https://playwright.dev/) for end-to-end tests, and [serve](https://github.com/vercel/serve) as a static server.
- Build scripts are Node scripts that use only Node built-ins.

## Folder structure

```
.
├── index.html                 Landing page with links to both apps
├── weekly-log/                Weekly Log app
│   ├── index.html
│   ├── scripts/               ui.js, questions.js, sessions.js, weekUtils.js, exportBuilder.js
│   ├── styles/style.css
│   └── tests/                 Jest tests for this app
├── handover-pack/             Handover Pack app
│   ├── index.html
│   ├── scripts/               ui.js, questions.js, sessions.js, exportText.js
│   ├── styles/style.css
│   └── tests/                 Jest tests for this app
├── shared/                    Engine used by both apps
│   ├── index.js               The only file apps import from
│   ├── knowledge-engine/      Gate, Ghost Score, summary and question-flow logic (pure)
│   ├── glossary/              Glossary parsing and merging (pure)
│   ├── open-item-detection/   Haunted-spot and vow detection
│   ├── storage/               localStorage layer (store.js, sessionData.js)
│   ├── story-ui/              The only folder in shared/ that touches the page:
│   │                          story.js, fragments.js, assembly.js, panel.js,
│   │                          effects.js, mascot.js, theme.css
│   └── tests/                 Jest and fast-check tests for the engine
├── templates/app-template/    Starting point for a new app
├── tests/e2e/                 Playwright end-to-end tests
├── scripts/                   build-dist.mjs, build-pages.mjs, contrast-check.mjs
├── media/                     workbook-ghost.srt (demo video subtitles) and screenshots/
├── docs/                      Copy of the built site for GitHub Pages, plus PROJECT_STATUS.md
├── .kiro/                     Kiro specs, steering rules, hooks and the design reference
├── package.json, package-lock.json, playwright.config.js
├── CONTRIBUTING.md
└── LICENSE
```

`dist/` and `dist.zip` are build output. They are created by `npm run build:dist` and are not tracked by git.

## Prerequisites

- A modern web browser.
- [Node.js](https://nodejs.org/) and npm, only to run the tests and the build. Using the apps does not need Node.
- Python 3 is an optional way to serve the files (`python -m http.server`).

## Installation

```bash
npm install
```

This installs the development dependencies (Jest, fast-check, Playwright and serve).

## Running the apps

The apps load JavaScript modules, which browsers block from `file://` addresses. Opening `index.html` by double-clicking will **not** work. Serve the project folder over HTTP from the project root:

```bash
npx serve .
# or
python -m http.server 8080
```

Then open:

| Server | Landing page | Weekly Log | Handover Pack |
| --- | --- | --- | --- |
| `npx serve .` | http://localhost:3000/ | http://localhost:3000/weekly-log/ | http://localhost:3000/handover-pack/ |
| `python -m http.server 8080` | http://localhost:8080/ | http://localhost:8080/weekly-log/ | http://localhost:8080/handover-pack/ |

(`serve` prints the port it uses. It is 3000 unless that port is busy.)

## Running the tests

| Command | What it runs |
| --- | --- |
| `npm test` | Shared engine tests only (`shared/tests/`) |
| `npm run test:weekly-log` | Shared tests plus `weekly-log/tests/` |
| `npm run test:handover-pack` | Shared tests plus `handover-pack/tests/` |
| `npm run test:all` | Shared tests plus both apps' tests |
| `npm run test:e2e` | Playwright end-to-end tests (needs a Chromium browser installed for Playwright) |

The unit and property-based tests are the main safety net. The last full run had 30 suites and 265 tests passing.

You can also check colour contrast of the theme with `node scripts/contrast-check.mjs`.

**End-to-end tests: known failures.** The last Playwright run had 13 tests, 5 passing and 8 failing. The failures were already there before the folder restructure and no one has fixed them yet:

- Tests 14.5, 14.6 and 14.8 expect the text "The gate is open", but the three-state gate now shows "ajar" when no glossary term exists.
- Tests 13.1 to 13.4 still target the old question screen (`.progress`, "Handover Pack Summary") that the story pages replaced.

Passing: 14.1, 14.2, 14.3, 14.4 and 14.7.

## Building

```bash
npm run build:dist
```

This creates `dist/` (the landing page, `shared/`, `weekly-log/` and `handover-pack/`, without test folders) and `dist.zip` with the same content. Zipping is automated on Windows only. On other systems, zip the contents of `dist/` yourself.

To refresh the `docs/` folder used for GitHub Pages:

```bash
npm run build:pages
```

This runs the dist build, deletes the generated paths in `docs/` and copies `dist/` into it. It keeps `docs/PROJECT_STATUS.md` and `docs/.nojekyll`.

## Screenshots

Taken from the running apps at 1280 x 800 with reduced motion.

| | |
| --- | --- |
| ![Landing page](media/screenshots/landing.png) Landing page | ![Weekly Log sealed gate start page](media/screenshots/weekly-log-gate.jpg) Weekly Log start page (sealed gate) |
| ![Weekly Log gate test](media/screenshots/weekly-log-gate-test.jpg) Weekly Log gate test | ![Handover Pack last handover card](media/screenshots/handover-pack-last-handover.jpg) Handover Pack with the Last handover card |

![Dark theme](media/screenshots/dark-theme.jpg)

Dark theme (follows the system setting).

## Demo

The demo is live on GitHub Pages, served from the `docs/` folder on `main`:

- Landing page: https://ttejaswi18.github.io/workbook-ghost/
- Weekly Log: https://ttejaswi18.github.io/workbook-ghost/weekly-log/
- Handover Pack: https://ttejaswi18.github.io/workbook-ghost/handover-pack/

Each visitor's answers stay in their own browser. Nothing is sent to a server.

To publish an update, or to set Pages up again:

1. Run `npm run build:pages` and commit the updated `docs/` folder to `main`.
2. On GitHub open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Pick the **main** branch and the **/docs** folder, then press **Save**.

GitHub republishes the site a few minutes after each push to `main`.

## Project status

See [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) for the verified status. In short:

- The source is complete for both apps and the shared engine.
- Unit and property tests pass (30 suites, 265 tests).
- 8 of 13 end-to-end tests fail for the reasons listed above.
- The demo is live on GitHub Pages at https://ttejaswi18.github.io/workbook-ghost/.
- Story-flow task 24 is not done yet.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Released under the MIT License. See [LICENSE](LICENSE).
