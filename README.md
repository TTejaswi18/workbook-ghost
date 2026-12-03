# Workbook Ghost

A haunted, page-by-page handover story. Two apps share one engine:

- `apps/weekly-log/`
- `apps/handover-pack/`

Shared logic lives in `core/`. Each app folder supplies only its own questions and accent color.

## Who is this for

Small teams, volunteer groups and student teams who hand work over often and have no time for long documents. Four short chapters capture what the next person needs, and the Vowkeeper makes sure promises are not lost.

## Running locally

ES modules do not load from `file://` URLs, so serve the project with a static server from the project root:

```bash
npx serve .
# or
python -m http.server 8080
```

Then open:

- Weekly Log: http://localhost:3000/apps/weekly-log/ (port 8080 for Python)
- Handover Pack: http://localhost:3000/apps/handover-pack/ (port 8080 for Python)

## Tests

```bash
node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/
```

## Add your own app in 10 minutes

An app is a folder under `apps/` that follows a small skeleton contract. The shared engine in `core/` draws the story, saves answers and runs the Vowkeeper. You only supply questions and an accent color.

1. Copy `apps/_template/` to `apps/<your-app>/`.
2. Edit `questions.js`. It must export `questions`, a `QuestionConfig[]` of exactly four entries. Every entry needs `id` (string), `text` (string) and `required` (boolean).
3. Keep `index.html` as the entry point. It loads `../../core/ui/theme.css`, then `style.css`, then `ui.js` as `type="module"`.
4. In `ui.js`, set a unique `APP_ID` and a `SESSION_ID`, and pick the accent. `ui.js` calls `createStoryController` with `appId`, `sessionId`, `questions` and `accent`.
5. In `style.css`, add only your accent color and app-specific layout. The shared look stays in `core/ui/theme.css`. The accent is chosen with `<body data-accent="orange">` (or `purple`).
6. Import only from `../../core/index.js`, never from an individual core module, and never edit `core/`.
7. Serve the project through a static server (see above) and open `http://localhost:3000/apps/<your-app>/`.

Your `APP_ID` becomes part of every storage key (`wbg_{appId}_{sessionId}_{suffix}`). Pick one that is not `weekly-log` or `handover-pack`, so your data never mixes with theirs. The template uses `my-new-app`, which collides with neither.

## The Vowkeeper: how vow detection works, and where it fails

The Vowkeeper looks for promises in answers 1 to 3. Detection is **keyword-based. There is no AI.** It can miss real promises and can flag sentences that are not promises. Treat it as a helpful nudge, not a guarantee.

A sentence is treated as a vow if it contains (case-insensitive, whole words) one of: "I will", "I'll", "we will", "promise", "promised", "vow", "vowed", or "by" followed by a weekday or "tomorrow".

### Example of a miss

> Meena gets the totals next week.

This is a commitment, but it has no keyword, so it is **not detected**.

### Example of a misflag

> I will not be handling this.

This is a refusal, not a promise, but it contains "I will", so it **is detected**.

### Known out-of-scope cases

- **Other languages.** Only the English keywords above are recognised.
- **Negations.** "I will not...", "I never promised..." are still flagged because the keyword is present.
- **Past tense.** The detector does not understand tense. "Sent the totals yesterday." is not flagged, but a sentence with a keyword is flagged even if the action is already done (for example "I promised Meena the totals and sent them yesterday.").
