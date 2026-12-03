# Implementation Plan: Workbook Ghost

## Overview

Implement the Workbook Ghost tool as a zero-dependency, browser-only ES-module application. The work is organised into five phases: project scaffold, core engine modules, unit and property-based tests for the core, the two app shells (weekly-log and handover-pack), and final integration wiring. No build step is required; every file is a standard ES module loaded directly by the browser.

---

## Tasks

- [x] 1. Scaffold project structure and shared base styles
  - Create the top-level directory layout: `core/`, `apps/weekly-log/`, `apps/handover-pack/`
  - Add `core/index.js` as an empty re-export barrel (filled in later tasks)
  - Add `base.css` at the workspace root with CSS custom properties for colour, spacing, and typography shared by both apps
  - _Requirements: 8.1, 8.2, 8.5_

- [x] 2. Implement `core/store.js` — localStorage persistence layer
  - [x] 2.1 Implement `store.js` with all exported functions: `writeResponse`, `readResponse`, `markComplete`, `isComplete`, `readAllResponses`, `writeGlossary`, `readGlossary`, `writeResolvedGaps`, `readResolvedGaps`, `getAllSessionIds`, `removeAllEntries`, `storageAvailable`
    - Key format: `wbg_{appId}_{sessionId}_{questionIndex}` for responses; `wbg_{appId}_{sessionId}_complete`; `wbg_{appId}_{sessionId}_resolved`; `wbg_{appId}_glossary`
    - When `localStorage` is unavailable, fall back to an in-memory `Map`; `storageAvailable()` returns `false`
    - `removeAllEntries(appId)` removes only keys prefixed `wbg_{appId}_`; returns `{ removed: number, failed: boolean }`
    - All stored values are JSON strings
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 9.3, 9.6_
  - [x] 2.2 Write unit tests for `store.js` in `core/tests/store.test.js`
    - Test key formatting for responses, completion flag, resolved-gaps, and glossary keys
    - Stub `localStorage` to verify in-memory fallback activates when storage is unavailable
    - Test `removeAllEntries` filters by prefix and returns correct counts
    - Test corrupt JSON values are treated as absent (return `null`)
    - _Requirements: 2.2, 2.4, 2.5, 9.3, 9.6_
  - [x] 2.3 Write property test — Property 2: Response persistence round-trip
    - **Property 2: For any session and any valid response text at any question index, `writeResponse` → `readResponse` returns the original string and the localStorage value is parseable JSON**
    - **Validates: Requirements 2.1, 2.2, 2.5**
  - [x] 2.4 Write property test — Property 9: Clear all data removes every application-owned entry
    - **Property 9: For any localStorage state with `n` entries prefixed `wbg_`, calling `removeAllEntries` and then enumerating keys yields zero keys beginning with `wbg_`**
    - **Validates: Requirements 9.3**
  - [x] 2.5 Write property test — Property 14: Per-app localStorage isolation
    - **Property 14: For any two distinct `appId` values A and B, entries written under appId A use keys prefixed `wbg_A_`; reading or clearing under appId B does not return or remove those entries**
    - **Validates: Requirements 2.2, 9.3**

- [x] 3. Implement `core/questionFlow.js` — question index management
  - [x] 3.1 Implement `questionFlow.js` with `validateConfig`, `getQuestion`, `isLastQuestion`, and `getProgress`
    - `validateConfig` throws a descriptive `Error` naming the first malformed entry if any entry is missing `id`, `text`, or `required`
    - `getProgress` returns `{ current: number, total: number }` (1-based current)
    - _Requirements: 1.1, 1.5, 8.1, 8.3, 8.4_
  - [x] 3.2 Write unit tests for `questionFlow.js` in `core/tests/questionFlow.test.js`
    - Test progress counter at index 0, mid-session, and last question
    - Test `isLastQuestion` at every boundary
    - Test `validateConfig` throws for each of the three missing fields (`id`, `text`, `required`) individually and in combination
    - Test `validateConfig` returns config unchanged when all fields are present
    - _Requirements: 1.1, 1.5, 8.3, 8.4_
  - [x] 3.3 Write property test — Property 8: Config validation rejects malformed entries
    - **Property 8: For any Question Configuration array containing at least one entry missing `id`, `text`, or `required`, `validateConfig` throws an `Error` whose message names the malformed entry**
    - **Validates: Requirements 8.4**

- [x] 4. Implement `core/glossary.js` — glossary extraction and management
  - [x] 4.1 Implement `glossary.js` with `extractEntries`, `mergeEntries`, and `sortEntries`
    - Extraction regex: `TERM` is 1–20 uppercase letters/digits; definition is 1–280 characters
    - `mergeEntries` applies upsert semantics: incoming term wins unless incoming definition is empty
    - `sortEntries` returns entries sorted alphabetically by term
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.7_
  - [x] 4.2 Write unit tests for `glossary.js` in `core/tests/glossary.test.js`
    - Test `extractEntries` with valid patterns, boundary lengths (1-char term, 20-char term, 1-char definition, 280-char definition), and non-matching strings
    - Test `mergeEntries` upsert: new term added, existing term overwritten, empty-definition incoming does NOT overwrite
    - Test `sortEntries` on unsorted, already-sorted, and single-entry arrays
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.7_
  - [x] 4.3 Write property test — Property 4: Glossary upsert preserves all terms
    - **Property 4: For any glossary state and any incoming batch of extracted entries, after `mergeEntries` the result contains every term from both sets; overlapping terms carry the incoming definition unless the incoming definition is empty**
    - **Validates: Requirements 4.1, 4.3, 4.5, 4.7**
  - [x] 4.4 Write property test — Property 10: Glossary extraction pattern
    - **Property 10: For any text string, every substring matching `TERM: definition` (1–20 uppercase letters/digits, colon, 1–280 character definition) appears in `extractEntries` output; no entry outside those bounds is included**
    - **Validates: Requirements 4.2**
  - [x] 4.5 Write property test — Property 11: Glossary is always sorted alphabetically
    - **Property 11: For any array of `GlossaryEntry` objects in any order, `sortEntries` returns an array where every entry appears exactly once and terms are in ascending alphabetical order**
    - **Validates: Requirements 4.4**

- [x] 5. Implement `core/gapDetector.js` — gap detection
  - [x] 5.1 Implement `gapDetector.js` with `detectGaps` and `extractTextUnit`
    - Signal phrases (case-insensitive): "not done", "pending", "todo", "follow up", "waiting on", "blocked", "tbd"
    - `extractTextUnit` returns the full sentence (if sentence boundaries exist) or the full line/bullet
    - `detectGaps` deduplicates by exact text unit and caps at 50 items; sets `gapLimitReached: true` when cap is reached
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.7_
  - [x] 5.2 Write unit tests for `gapDetector.js` in `core/tests/gapDetector.test.js`
    - Test each of the seven signal phrases individually
    - Test case-insensitive matching (all-caps, mixed-case)
    - Test deduplication: same text unit appearing twice yields one gap item
    - Test cap: input yielding 51 distinct units returns exactly 50 and sets `gapLimitReached: true`
    - Test sentence extraction vs. line/bullet extraction
    - _Requirements: 5.1, 5.2, 5.4, 5.7_
  - [x] 5.3 Write property test — Property 5: Gap detection deduplication
    - **Property 5: For any set of responses containing repeated occurrences of the same extracted text unit, `detectGaps` includes that text unit exactly once in the returned Gap List**
    - **Validates: Requirements 5.2**
  - [x] 5.4 Write property test — Property 6: Gap list cap
    - **Property 6: For any set of responses that would yield more than 50 distinct gap text units, `detectGaps` returns exactly 50 items and sets `gapLimitReached` to `true`**
    - **Validates: Requirements 5.7**
  - [x] 5.5 Write property test — Property 12: Gap signal detection is case-insensitive
    - **Property 12: For any response string containing one of the seven gap-signal phrases in any combination of upper and lower case characters, `detectGaps` detects and extracts that phrase as a gap item**
    - **Validates: Requirements 5.1**

- [x] 6. Implement `core/summaryAssembler.js` — summary assembly
  - [x] 6.1 Implement `summaryAssembler.js` with `assemble(config, responses, sessionDateRange, resolvedGaps)`
    - Returns a `Summary` with `dateRange`, `qa`, `unanswered`, `gaps`, and `gapLimitReached`
    - `unanswered` lists question texts for which the response is empty or absent
    - Calls `detectGaps` and merges resolved-gap state from `resolvedGaps`
    - `dateRange`, `qa`, `unanswered`, and `gaps` are always defined (never `undefined` or `null`)
    - _Requirements: 3.1, 3.2, 3.6, 5.1, 5.2, 5.3, 5.4, 5.7_
  - [x] 6.2 Write unit tests for `summaryAssembler.js` in `core/tests/summaryAssembler.test.js`
    - Test empty-session case: all fields defined, `qa` empty, all questions in `unanswered`
    - Test fully answered session: `unanswered` is empty, `qa` has correct pairs
    - Test partial session: partially filled `qa` and correct `unanswered` list
    - Test session with glossary-triggering and gap-triggering responses combined
    - _Requirements: 3.1, 3.2, 3.6, 5.3, 5.4_
  - [x] 6.3 Write property test — Property 7: Summary sections are always present
    - **Property 7: For any completed session, `assemble` returns a `Summary` whose `dateRange`, `qa`, `unanswered`, and `gaps` fields are all defined (never `undefined` or `null`), even when the session contains zero responses**
    - **Validates: Requirements 3.2, 3.6**

- [x] 7. Implement `core/index.js` — public API barrel
  - Wire up `initSession`, `submitResponse`, `loadSession`, `assembleSummary`, `getGlossary`, `upsertGlossaryEntry`, `deleteGlossaryEntry`, `resolveGapItem`, `getAllSessionIds`, `clearAllData`, `isStorageAvailable` by composing `questionFlow.js`, `store.js`, `summaryAssembler.js`, `glossary.js`, and `gapDetector.js`
  - `initSession(appId, config, sessionId?)`: validates config, loads existing responses if `sessionId` supplied, returns `SessionHandle`
  - `submitResponse(handle, questionIndex, text)`: validates emptiness for required questions, writes to store, extracts and merges glossary entries, returns `SubmitResult`
  - Write property tests for the two cross-cutting properties exercised at the API level:
  - [x] 7.1 Implement `core/index.js` with all exported functions
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6, 2.1, 4.1, 4.2, 4.3, 4.6, 4.7, 8.1, 8.2, 8.4, 8.5, 9.3_
  - [x] 7.2 Write property test — Property 1: Whitespace responses are rejected
    - **Property 1: For any required question and any response string composed entirely of whitespace characters, `submitResponse` returns `{ ok: false, error: 'EMPTY_RESPONSE' }` and writes nothing to the Store**
    - **Validates: Requirements 1.4**
  - [x] 7.3 Write property test — Property 3: Session resume restores all responses
    - **Property 3: For any partially completed session with `k` submitted responses, calling `initSession` with the same `sessionId` returns a `SessionHandle` whose `responses` array contains those same `k` strings at their original indices and whose `currentIndex` equals `k`**
    - **Validates: Requirements 1.6, 2.1**

- [x] 8. Checkpoint — Core engine complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Implement `apps/weekly-log/` app shell
  - [x] 9.1 Create `apps/weekly-log/weekUtils.js` with ISO week date-range helpers
    - `getISOWeekRange(date)` returns `{ start: string, end: string }` where `start` is the Monday and `end` the Sunday of the ISO calendar week containing `date`
    - _Requirements: 6.1_
  - [x] 9.2 Write unit tests for `weekUtils.js` in `apps/weekly-log/tests/weekUtils.test.js`
    - Test a Monday input: start and end map to the same week
    - Test a Sunday input: end is that Sunday; start is the preceding Monday
    - Test a mid-week date
    - Test a date at a year boundary (e.g. 2024-12-30, which falls in ISO week 1 of 2025)
    - _Requirements: 6.1_
  - [x] 9.3 Write property test — Property 13: ISO week date range assignment
    - **Property 13: For any calendar date, the computed `DateRange` has a `start` that is the Monday of the ISO calendar week containing that date and an `end` that is the Sunday of the same week**
    - **Validates: Requirements 6.1**
  - [x] 9.4 Create `apps/weekly-log/questions.js` exporting the weekly-log `QuestionConfig[]`
    - Include questions covering weekly accomplishments, blockers, upcoming priorities, and notable events
    - Each entry has `id`, `text`, and `required: true`
    - _Requirements: 8.1, 8.3_
  - [x] 9.5 Create `apps/weekly-log/ui.js` — DOM logic and session management
    - On load: call `getAllSessionIds`, filter completed sessions, render history list ordered most-recent-first
    - New-session init: call `getISOWeekRange(today)`, check if a session for the current ISO week already exists; if so, render continue/new-blank prompt (Requirement 6.2)
    - Question flow: render question text, progress indicator ("N of M"), and response textarea; on submit call `submitResponse`; on empty-required show inline validation message
    - On session complete: call `assembleSummary`, render three named sections ("Date Range", "Questions & Answers", "Unanswered Questions") plus "Gaps" section with resolved-toggle controls
    - Copy-to-clipboard control: places full summary as plain text on clipboard; shows confirmation message for ≥ 2 seconds then auto-dismisses
    - Export control: collects all completed sessions, assembles JSON, triggers download with filename `worklog-YYYY-MM-DD.json`
    - On reload mid-session: call `initSession` with existing `sessionId` to restore progress
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 3.2, 3.3, 3.4, 3.5, 5.3, 5.5, 5.6, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_
  - [x] 9.6 Create `apps/weekly-log/index.html` and `apps/weekly-log/style.css`
    - `index.html` loads `ui.js` as `<script type="module">`
    - `style.css` imports `base.css` and adds weekly-log-specific layout and colour overrides
    - Settings screen includes "Clear all data" control (visible without navigating to a sub-menu)
    - _Requirements: 9.1_

- [x] 10. Implement `apps/handover-pack/` app shell
  - [x] 10.1 Create `apps/handover-pack/questions.js` exporting the handover-pack `QuestionConfig[]`
    - Cover: role responsibilities, ongoing projects, key contacts, recurring tasks, access credentials locations, and known gaps
    - Each entry has `id`, `text`, and `required` set appropriately
    - _Requirements: 7.1, 8.1, 8.3_
  - [x] 10.2 Create `apps/handover-pack/ui.js` — DOM logic and session management
    - Always use a fixed `sessionId` of `wbg_hp_session` so only one Handover Pack session exists
    - Restart flow: if a completed session exists, show restart button; on click, show confirmation dialog; on confirm, call `clearAllData('handover-pack')` and re-init; on cancel, dismiss and preserve data
    - On session complete: call `assembleSummary`, render summary including the full Glossary appended after the Q&A sections
    - Export control: generates a plain-text `.txt` file (structured answers + Glossary + Gap List); triggers download with filename `handover-YYYY-MM-DD.txt`
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_
  - [x] 10.3 Create `apps/handover-pack/index.html` and `apps/handover-pack/style.css`
    - `index.html` loads `ui.js` as `<script type="module">`
    - `style.css` imports `base.css` and adds handover-pack-specific layout
    - Settings screen includes "Clear all data" control visible without sub-menu navigation
    - _Requirements: 9.1_

- [x] 11. Implement data-reset flow in both apps
  - [x] 11.1 Add settings screen and "Clear all data" control to `apps/weekly-log/ui.js`
    - Confirmation dialog states the total number of stored entries that will be deleted
    - On confirm: call `clearAllData('weekly-log')`, navigate to home screen on success; on failure, show error message and do not partially remove entries
    - On cancel: dismiss dialog, no data modified
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_
  - [x] 11.2 Add settings screen and "Clear all data" control to `apps/handover-pack/ui.js`
    - Same confirmation dialog behaviour as 11.1, scoped to `'handover-pack'` appId
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_

- [ ] 12. Checkpoint — App shells complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 13. Playwright end-to-end integration tests
  - [x] 13.1 Write end-to-end test: complete weekly-log session and verify summary renders all three sections
    - Open `apps/weekly-log/index.html` via static server, complete all questions, assert "Date Range", "Questions & Answers", "Unanswered Questions", and "Gaps" sections are present in the DOM
    - _Requirements: 1.1, 1.2, 1.3, 3.2, 3.3_
  - [x] 13.2 Write end-to-end test: weekly-log JSON export filename and content
    - Trigger the export control, intercept the download, verify filename matches `worklog-YYYY-MM-DD.json` and the JSON contains all completed sessions
    - _Requirements: 6.5, 6.6_
  - [x] 13.3 Write end-to-end test: handover-pack restart confirmation dialog
    - Complete a session, activate restart, confirm the dialog, verify all HP-scoped localStorage entries are removed and the form resets
    - _Requirements: 7.5, 7.6_
  - [x] 13.4 Write end-to-end test: localStorage unavailable warning banner
    - Stub `localStorage` to throw, reload page, verify the persistent warning banner is visible and that the session proceeds in memory
    - _Requirements: 2.4_

- [x] 14. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks 13.1–13.4 are optional (marked with `*`); skip them for a faster MVP. All other tasks — including every unit test and every property test — are required.
- Each property test uses [fast-check](https://github.com/dubzzz/fast-check) (importable as an ES module from a CDN or npm) and runs a minimum of 100 iterations.
- Property tests are co-located with their core module under `core/tests/`.
- ES modules require a static file server (e.g. `npx serve .` or `python -m http.server 8080`) — opening `index.html` from `file://` will not work.
- All imports use relative paths (e.g. `../../core/index.js`) so the apps work on any static host, including GitHub Pages, without base-URL configuration.
- Each task references specific requirements for traceability; the design document is the authoritative source for all data models and API signatures.

---

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["2.1", "3.1", "4.1", "5.1", "6.1"] },
    { "id": 1, "tasks": ["2.2", "2.3", "2.4", "2.5", "3.2", "3.3", "4.2", "4.3", "4.4", "4.5", "5.2", "5.3", "5.4", "5.5", "6.2", "6.3"] },
    { "id": 2, "tasks": ["7.1"] },
    { "id": 3, "tasks": ["7.2", "7.3"] },
    { "id": 4, "tasks": ["9.1", "9.4", "10.1"] },
    { "id": 5, "tasks": ["9.2", "9.3", "9.5", "9.6", "10.2", "10.3"] },
    { "id": 6, "tasks": ["11.1", "11.2"] },
    { "id": 7, "tasks": ["13.1", "13.2", "13.3", "13.4"] }
  ]
}
```
