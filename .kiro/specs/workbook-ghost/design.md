# Design Document

## Overview

Workbook Ghost is a zero-dependency, browser-only note-taking tool that walks a knowledge worker through a fixed question set, persists their answers to `localStorage`, and assembles a human-readable summary with gap detection and a running glossary. It ships as two independent web apps — `apps/weekly-log/` and `apps/handover-pack/` — that share a common engine in `core/`. A developer can add a third (or fourth) app by creating a new folder under `apps/`, writing one question-configuration file, and writing one HTML entry point; no file inside `core/` is touched.

There is no build step. Every module is a standard ES module loaded with `<script type="module">`. Opening an HTML file in a modern browser (or serving the workspace root with any static file server) is sufficient to run either app.

---

## Running Locally

ES modules are blocked by browsers when loaded from `file://` URLs due to CORS restrictions. Serve the workspace root with any static file server before opening either app. Two one-line options:

```bash
# Node.js (no install needed if Node is present)
npx serve .

# Python 3 (no install needed)
python -m http.server 8080
```

Then open `http://localhost:3000/apps/weekly-log/` or `http://localhost:8080/apps/weekly-log/` (port depends on the server).

This same constraint applies when deploying to **GitHub Pages**: the site is served over HTTPS, so ES modules load correctly with no changes required.

---

## Architecture

The system has two layers:

1. **Core** — a pure-logic engine with no DOM dependency. It exports a public API (see _Components and Interfaces_). It knows nothing about which app is running.
2. **App shell** — a thin HTML + JS layer that supplies a Question Configuration, calls Core's API, and owns the DOM/UI for that app.

```mermaid
graph TD
    subgraph apps/weekly-log
        WL_HTML[index.html]
        WL_CFG[questions.js]
        WL_UI[ui.js]
    end

    subgraph apps/handover-pack
        HP_HTML[index.html]
        HP_CFG[questions.js]
        HP_UI[ui.js]
    end

    subgraph core
        QF[questionFlow.js]
        ST[store.js]
        SA[summaryAssembler.js]
        GL[glossary.js]
        GD[gapDetector.js]
        API[index.js  — public API]
    end

    WL_UI -->|imports| API
    HP_UI -->|imports| API
    API --> QF
    API --> ST
    API --> SA
    API --> GL
    API --> GD
    WL_UI -->|reads| WL_CFG
    HP_UI -->|reads| HP_CFG
    ST -->|read/write| LS[(localStorage)]
```

**Data flow for a Session:**

```mermaid
sequenceDiagram
    participant U as User
    participant App as App shell
    participant Core as Core API
    participant Store as Store

    U->>App: Open app / reload
    App->>Core: initSession(config, sessionId?)
    Core->>Store: loadSession(sessionId)
    Store-->>Core: persisted responses (or empty)
    Core-->>App: SessionHandle
    App->>U: Render current question

    loop per question
        U->>App: Submit response
        App->>Core: submitResponse(handle, questionIndex, text)
        Core->>Store: writeResponse(key, text)
        Core-->>App: { nextIndex | complete }
        App->>U: Render next question or summary
    end

    App->>Core: assembleSummary(handle)
    Core-->>App: Summary object
    App->>U: Render summary screen
```

### Design Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Module format | ES modules (`type="module"`) | Native in all modern browsers; no bundler required |
| Styling | Plain CSS (one file per app + one shared base) | Zero dependency; apps own their look |
| State management | In-memory object returned by `initSession`; flushed to `localStorage` on every write | Simple, predictable, no framework |
| Session identity | Caller-supplied or auto-generated `sessionId` (timestamp + random suffix) | Keeps Core stateless between page loads |
| `localStorage` isolation | All keys are prefixed `wbg_{appId}_` (e.g. `wbg_weekly-log_` and `wbg_handover-pack_`) where `appId` is passed to `initSession` by the app shell. This isolates each app's data in `localStorage` and satisfies Requirement 9.3. |
| Import paths | Relative paths only (e.g. `../../core/index.js`) | Works on any static host, including GitHub Pages, without base-URL configuration |

---

## Components and Interfaces

### `core/index.js` — Public API

This is the only file an App imports from Core. It re-exports a named set of functions; apps never import from internal Core modules directly.

```js
// All public symbols exported from core/index.js

export {
  // Session lifecycle
  initSession,       // (appId: string, config: QuestionConfig[], sessionId?: string) => SessionHandle
  submitResponse,    // (handle: SessionHandle, questionIndex: number, text: string) => SubmitResult
  loadSession,       // (sessionId: string) => SessionHandle | null

  // Summary
  assembleSummary,   // (handle: SessionHandle) => Summary

  // Glossary
  getGlossary,       // () => GlossaryEntry[]
  upsertGlossaryEntry, // (term: string, definition: string) => void
  deleteGlossaryEntry, // (term: string) => void

  // Gap List
  resolveGapItem,    // (sessionId: string, index: number) => void

  // Store utilities
  getAllSessionIds,   // () => string[]
  clearAllData,      // (appId: string) => ClearResult
  isStorageAvailable // () => boolean
}
```

**`initSession(appId, config, sessionId?)`**
- Validates the Question Configuration. Throws a descriptive `Error` if any entry is missing `id`, `text`, or `required` (Requirement 8.4).
- If `sessionId` is supplied, loads existing responses from `localStorage`.
- The `appId` string (e.g. `'weekly-log'`) is prepended to every `localStorage` key written by this session.
- Returns a `SessionHandle` (see _Data Models_).

**`submitResponse(handle, questionIndex, text)`**
- If `text.trim() === ''` and the question is `required`, returns `{ ok: false, error: 'EMPTY_RESPONSE' }` without writing.
- Otherwise writes to `localStorage`, extracts glossary entries from `text`, and returns `{ ok: true, nextIndex | complete: true }`.

**`assembleSummary(handle)`**
- Scans all responses for gap-signal phrases.
- Returns a `Summary` object (see _Data Models_).

---

### `core/questionFlow.js`

Manages the in-memory question index. Pure functions; no DOM, no I/O.

```js
export function validateConfig(config)        // throws or returns config
export function getQuestion(config, index)    // QuestionConfig | null
export function isLastQuestion(config, index) // boolean
export function getProgress(config, index)    // { current: number, total: number }
```

---

### `core/store.js`

All `localStorage` reads and writes. All keys are prefixed `wbg_`.

```js
export function writeResponse(sessionId, questionIndex, text) // void
export function readResponse(sessionId, questionIndex)        // string | null
export function markComplete(sessionId)                       // void
export function isComplete(sessionId)                         // boolean
export function readAllResponses(sessionId, total)            // string[]
export function writeGlossary(entries)                        // void
export function readGlossary()                                // GlossaryEntry[]
export function writeResolvedGaps(sessionId, resolved)        // void
export function readResolvedGaps(sessionId)                   // Set<number>
export function getAllSessionIds()                             // string[]
export function removeAllEntries()                            // { removed: number, failed: boolean }
export function storageAvailable()                            // boolean
```

Key format: `wbg_{appId}_{sessionId}_{questionIndex}` for responses, `wbg_{appId}_{sessionId}_complete` for the completion flag, `wbg_{appId}_{sessionId}_resolved` for resolved gap indices, `wbg_{appId}_glossary` for the glossary. The `appId` is provided by the app shell when calling `initSession`, so each app's data is fully isolated in `localStorage`.

When `localStorage` is unavailable, every write silently falls through to an in-memory Map; `storageAvailable()` returns `false` so the UI can show the warning banner (Requirement 2.4).

---

### `core/summaryAssembler.js`

```js
export function assemble(config, responses, sessionDateRange, resolvedGaps)
// Returns Summary
```

Produces the `Summary` data model from the config, the array of response strings, the date range, and the set of already-resolved gap indices.

---

### `core/glossary.js`

```js
const ENTRY_PATTERN = /\b([A-Z0-9]{1,20}):\s*(.{1,280}?)(?=[A-Z0-9]{1,20}:|$)/g

export function extractEntries(text)              // GlossaryEntry[]
export function mergeEntries(existing, incoming)  // GlossaryEntry[]  (upsert semantics)
export function sortEntries(entries)              // GlossaryEntry[]  (alphabetical by term)
```

The extraction regex matches 1–20 uppercase letters or digits, a colon, then 1–280 characters of definition (Requirement 4.2).

---

### `core/gapDetector.js`

```js
const GAP_SIGNALS = ['not done','pending','todo','follow up','waiting on','blocked','tbd']

export function detectGaps(responses)        // GapItem[]
export function extractTextUnit(text, match) // string  (sentence or line/bullet)
```

`detectGaps` applies case-insensitive search, deduplicates by exact text unit (Requirement 5.2), and caps the list at 50 (Requirement 5.7).

---

### App Shell Pattern

Each app contains:

```
apps/<name>/
  index.html          ← entry point; loads ui.js as a module
  questions.js        ← exports default QuestionConfig[]
  ui.js               ← DOM logic; imports from ../../core/index.js
  style.css           ← app-specific styles
```

`ui.js` is the only file that touches the DOM. It calls Core API functions and renders responses. The separation means Core is independently testable without a browser. All imports use relative paths (e.g. `../../core/index.js` from `apps/<name>/ui.js`). Relative paths resolve correctly regardless of the base URL, so the apps work on GitHub Pages without any path configuration.

---

### `apps/weekly-log/`

Additional responsibilities beyond the Core API:

- Calls `getAllSessionIds()` to build the Session history list (Requirement 6.3).
- On export, calls `readAllResponses` for each completed session, assembles a JSON structure, and triggers a download with filename `worklog-YYYY-MM-DD.json` (Requirement 6.6).
- On new-session init, checks whether a session for the current ISO week already exists and renders the continue/new-blank prompt (Requirement 6.2).

ISO week helper lives in `apps/weekly-log/weekUtils.js` (not in Core, as it is app-specific logic).

---

### `apps/handover-pack/`

Additional responsibilities:

- Always uses a fixed `sessionId` of `wbg_hp_session` so there is only ever one Handover Pack session (Requirement 7.5).
- On export, generates a plain-text `.txt` file (Requirement 7.3) with filename `handover-YYYY-MM-DD.txt` (Requirement 7.4).
- Restart flow: checks for a completed session before showing the restart button; on confirm, calls `clearAllData` scoped to the handover prefix, then re-inits (Requirement 7.6).

---

## Data Models

### `QuestionConfig`

```ts
interface QuestionConfig {
  id: string;        // unique identifier within the Question Set
  text: string;      // the question displayed to the user
  required: boolean; // if true, blank responses are rejected
}
```

### `SessionHandle`

```ts
interface SessionHandle {
  appId: string;
  sessionId: string;
  config: QuestionConfig[];
  responses: string[];          // indexed by questionIndex; empty string = not yet answered
  currentIndex: number;         // next unanswered question
  isComplete: boolean;
  dateRange: DateRange;
}
```

### `DateRange`

```ts
interface DateRange {
  start: string; // ISO 8601 date, e.g. "2025-07-14"
  end: string;   // ISO 8601 date, e.g. "2025-07-20"
}
```

### `SubmitResult`

```ts
type SubmitResult =
  | { ok: true;  nextIndex: number }
  | { ok: true;  complete: true }
  | { ok: false; error: 'EMPTY_RESPONSE' };
```

### `GlossaryEntry`

```ts
interface GlossaryEntry {
  term: string;        // 1–20 uppercase letters/digits
  definition: string;  // 1–280 characters
}
```

### `GapItem`

```ts
interface GapItem {
  text: string;      // extracted text unit (sentence, line, or bullet)
  resolved: boolean;
}
```

### `Summary`

```ts
interface Summary {
  dateRange: DateRange;
  qa: Array<{ question: string; response: string }>;
  unanswered: string[];   // question texts with no response
  gaps: GapItem[];
  gapLimitReached: boolean;
}
```

### `localStorage` Schema

| Key pattern | Value | Purpose |
|---|---|---|
| `wbg_{appId}_{sessionId}_{n}` | JSON string | Response for question at index `n` |
| `wbg_{appId}_{sessionId}_complete` | `"true"` | Session completion flag |
| `wbg_{appId}_{sessionId}_resolved` | JSON number array | Indices of resolved gap items |
| `wbg_{appId}_glossary` | JSON `GlossaryEntry[]` | Glossary scoped to this app |

All keys start with `wbg_{appId}_`, where `appId` matches the app folder name (e.g. `weekly-log`, `handover-pack`). This ensures each app reads and writes only its own data. During a data reset, the app shell passes its own `appId` to `clearAllData` so only that app's entries are removed.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Whitespace responses are rejected

*For any* required question and any response string composed entirely of whitespace characters, `submitResponse` SHALL return `{ ok: false, error: 'EMPTY_RESPONSE' }` and SHALL NOT write any new entry to the Store.

**Validates: Requirements 1.4**

---

### Property 2: Response persistence round-trip

*For any* session and any valid response text at any question index, writing the response via `submitResponse` and then reading it back via `readResponse` SHALL return a string equal to the original text, and the value stored in localStorage SHALL be a parseable JSON string.

**Validates: Requirements 2.1, 2.2, 2.5**

---

### Property 3: Session resume restores all responses

*For any* partially completed session with `k` submitted responses, calling `initSession` with the same `sessionId` SHALL return a `SessionHandle` whose `responses` array contains those same `k` strings at their original indices and whose `currentIndex` equals `k`.

**Validates: Requirements 1.6, 2.1**

---

### Property 4: Glossary upsert preserves all terms

*For any* glossary state and any incoming batch of extracted entries (which may include new terms and updates to existing terms), after `mergeEntries` the resulting glossary SHALL contain every term that was in either the original or the incoming batch, and any term present in both SHALL carry the definition from the incoming batch. Terms with an empty incoming definition SHALL NOT overwrite the existing definition.

**Validates: Requirements 4.1, 4.3, 4.5, 4.7**

---

### Property 5: Gap detection deduplication

*For any* set of responses that contain repeated occurrences of the same extracted text unit, `detectGaps` SHALL include that text unit exactly once in the returned Gap List.

**Validates: Requirements 5.2**

---

### Property 6: Gap list cap

*For any* set of responses that would yield more than 50 distinct gap text units, `detectGaps` SHALL return exactly 50 items and set `gapLimitReached` to `true`.

**Validates: Requirements 5.7**

---

### Property 7: Summary sections are always present

*For any* completed session, `assembleSummary` SHALL return a `Summary` whose `dateRange`, `qa`, `unanswered`, and `gaps` fields are all defined (never `undefined` or `null`), even when the session contains zero responses.

**Validates: Requirements 3.2, 3.6**

---

### Property 8: Config validation rejects malformed entries

*For any* Question Configuration array that contains at least one entry missing `id`, `text`, or `required`, `validateConfig` SHALL throw an `Error` whose message names the malformed entry before any question is presented to the user.

**Validates: Requirements 8.4**

---

### Property 9: Clear all data removes every application-owned entry

*For any* localStorage state containing `n` entries prefixed with `wbg_`, calling `clearAllData` and then enumerating localStorage keys SHALL yield zero keys that begin with `wbg_`.

**Validates: Requirements 9.3**

---

### Property 10: Glossary extraction pattern

*For any* text string, every substring that matches the pattern `TERM: definition` (1–20 uppercase letters/digits, colon, 1–280 character definition) SHALL appear as a `GlossaryEntry` in the result of `extractEntries`, and no entry whose term or definition length falls outside those bounds SHALL be included.

**Validates: Requirements 4.2**

---

### Property 11: Glossary is always sorted alphabetically

*For any* array of `GlossaryEntry` objects in any order, `sortEntries` SHALL return an array where every entry appears exactly once and the terms are in ascending alphabetical order.

**Validates: Requirements 4.4**

---

### Property 12: Gap signal detection is case-insensitive

*For any* response string containing one of the seven gap-signal phrases in any combination of upper and lower case characters, `detectGaps` SHALL detect and extract that phrase as a gap item.

**Validates: Requirements 5.1**

---

### Property 13: ISO week date range assignment

*For any* calendar date, the computed session `DateRange` SHALL have a `start` that is the Monday of the ISO calendar week containing that date and an `end` that is the Sunday of the same week.

**Validates: Requirements 6.1**

---

### Property 14: Per-app localStorage isolation

*For any* two app IDs `A` and `B` where `A ≠ B`, any entries written by an app initialised with `appId = A` SHALL use keys prefixed `wbg_A_`, and reading or clearing data with `appId = B` SHALL NOT return or remove any entry written by `appId = A`.

**Validates: Requirements 2.2, 9.3**

---

## Error Handling

| Condition | Behaviour |
|---|---|
| `localStorage` unavailable at startup | `store.js` falls back to an in-memory Map; `isStorageAvailable()` returns `false`; app shell renders a persistent warning banner (Req 2.4) |
| `localStorage` write fails mid-session | Same in-memory fallback for the current page session; warning banner remains visible |
| `localStorage` removal fails during clear-all | `removeAllEntries` returns `{ failed: true }`; app shell shows an error message and does not navigate away (Req 9.6) |
| Malformed Question Configuration | `validateConfig` throws synchronously at startup, before any question is rendered; app shell catches and renders a startup error page |
| Corrupt `localStorage` value (unparseable JSON) | `store.js` treats the value as absent and returns `null`; session resumes from last successfully read index |
| Gap list at capacity (50 items) | `detectGaps` stops appending and sets `gapLimitReached: true`; summary screen renders a notice (Req 5.7) |
| Glossary edit submitted with empty definition | `upsertGlossaryEntry` is not called; UI restores the previous definition (Req 4.5) |

---

## Testing Strategy

### Unit Tests

Each Core module is tested in isolation using plain JavaScript test assertions (no browser required). Focus areas:

- `questionFlow.js`: progress counter correctness, last-question detection, `validateConfig` error messages for all missing-field combinations.
- `store.js`: key formatting, in-memory fallback when `localStorage` is stubbed out, `removeAllEntries` prefix filtering.
- `glossary.js`: `extractEntries` with valid patterns, boundary lengths (1-char term, 20-char term, 1-char definition, 280-char definition), and strings that should not match; `mergeEntries` upsert semantics; `sortEntries` alphabetical ordering.
- `gapDetector.js`: each of the seven signal phrases, case-insensitive matching, deduplication, 50-item cap, sentence vs. line extraction.
- `summaryAssembler.js`: empty-session case, fully answered session, partial session, session with glossary and gaps combined.

### Property-Based Tests

Use [fast-check](https://github.com/dubzzz/fast-check) (importable as an ES module from a CDN or npm). Each property test runs a minimum of 100 iterations.

Each test is tagged with:
> **Feature: workbook-ghost, Property N: \<property text\>**

| Property | Generator strategy |
|---|---|
| **P1** Whitespace rejection | Arbitrary strings of whitespace characters (spaces, tabs, newlines) |
| **P2** Response round-trip | Arbitrary non-empty strings as response text; random session IDs |
| **P3** Session resume | Random sequences of 1–N responses submitted, then session reloaded |
| **P4** Glossary upsert | Random sets of `GlossaryEntry` objects with overlapping terms |
| **P5** Gap deduplication | Responses with the same gap phrase repeated 2–10 times |
| **P6** Gap cap | Responses containing 51–200 distinct gap text units |
| **P7** Summary completeness | Random response arrays (including fully empty) |
| **P8** Config validation | Question config arrays with 0–3 entries missing required fields |
| **P9** Clear all data | Random sets of `wbg_`-prefixed and unrelated keys |
| **P10** Glossary extraction | Strings with valid TERM:def patterns mixed with non-matching text |
| **P14** Per-app isolation | Two `initSession` calls with different `appId` values; verify no key overlap in localStorage |

### Integration Tests

Thin browser-based tests (using a headless browser or Playwright) covering:

- End-to-end session: open weekly-log, complete all questions, verify summary renders all three sections.
- Export: trigger JSON export, verify filename format and that the downloaded JSON contains all completed sessions.
- Handover pack restart: complete a session, restart, confirm dialog, verify all HP-scoped entries removed and form resets.
- `localStorage` warning banner: stub `localStorage` to throw, verify banner appears and session proceeds in memory.
