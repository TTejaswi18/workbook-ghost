# Implementation Plan: Story Flow and the Vowkeeper

## Overview

The plan builds the feature from the inside out. The three pure core modules (`core/vows.js`, `core/gateStatus.js`, `core/ghostScore.js`) come first, each with unit tests and property-based tests. Then `core/index.js` gets re-export lines, then the shared DOM layer in `core/ui/` (`theme.css`, `effects.js`, `mascot.js`, `story.js`), then the two thin app shells, then the write-up and the steering update.

All code is plain JavaScript ES modules with relative imports, matching the design (which uses JavaScript signatures, so no language question applies). Property-based tests use fast-check with `{ numRuns: 100 }` or more and a comment tag of the form `// Feature: story-flow, Property N: <title>`.

Hard constraints that apply to every task:

- Do not modify `core/store.js`, `core/questionFlow.js`, `core/glossary.js`, `core/gapDetector.js`, or `core/summaryAssembler.js` (Requirement 18.8).
- Change `core/index.js` only by adding lines. Do not edit or remove any existing line (Requirement 18.8).
- Do not edit any existing test assertion (Requirement 18.7).
- No DOM access in `core/` outside `core/ui/` (Requirement 18.9).
- Full test command: `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/`

## Tasks

- [x] 1. Confirm open decisions before the affected implementation tasks
  - [x] 1.1 Get the user's answers to the three Open Decisions and record them in design.md
    - Ask the user (user_input) for each decision, then append the answers under the "Open Decisions" section of `.kiro/specs/story-flow/design.md`. Do not pick a default on the user's behalf.
    - Decision 1, Ghost Score formula: the user chose a new formula. Gates tasks 4.1 to 4.5, 9.3 and 9.4. Recorded as 7 checks (four answers filled, at least one glossary term, no unresolved haunted spots, no unresolved vows), score = round(missing checks / 7 * 100), empty session = 100, complete session = 0.
    - Decision 2, halloween-ui conflicts: light and dark theme with no sound (the preview and this design) versus dark-only plus a Sound_Setting. Gates tasks 7.1, 8.1 and 8.2.
    - Decision 3, exports change: confirm that adding a `vows` field to the Weekly Log JSON export and a vows section to the Handover Pack text export is outside the halloween-ui 16.1 storage-format freeze. Gates tasks 11.1 and 12.1.
    - If the user has not answered a decision, the gated tasks follow the design as written and the task report must say which decision was assumed.
    - _Requirements: 2 (Introduction, reconciliation note), 9.3, 12.5, 12.6_

- [x] 2. Implement `core/vows.js` (pure vow detection and storage)
  - [x] 2.1 Create `core/vows.js` with `splitSentences`, `isVow`, `detectVows`, `resolveVow`, `readResolvedVows`, `writeResolvedVows`
    - Follow the signatures in the design's Components section. Split on `.`, `!`, `?` and line breaks, trim, drop empties.
    - `isVow`: case-insensitive, word-boundary match for "I will", "I'll" (U+0027 and U+2019), "we will", "promise", "promised", "vow", "vowed", and "by" followed by a full weekday name or "tomorrow".
    - `detectVows(answers, resolvedVows)`: look at answers 1 to 3 only, keep answer order then sentence order, dedupe by trimmed text, exclude resolved texts, tolerate non-array and non-string input, never mutate arguments.
    - `resolveVow`: return a new array, replace an existing record for the same trimmed text in place.
    - `readResolvedVows` and `writeResolvedVows` use key `wbg_{appId}_{sessionId}_vows`. Reads return `[]` on missing or corrupt data and never delete the stored value. Writes return `{ ok: true }` or `{ ok: false, error }` and never throw. No appId literal in the file.
    - Add a beginner-friendly comment above every exported function (inputs, return value, side effects).
    - _Requirements: 3.1, 3.2, 3.3, 3.6, 3.7, 3.8, 3.9, 3.10, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.8, 4.9, 4.11, 4.12, 4.13_

  - [x] 2.2 Write unit tests in `core/tests/vows.test.js`
    - Cover the two example vows and two example non-vows, one passing case per keyword rule, "by" plus each weekday Monday to Sunday, "by tomorrow", and one failing "by <other word>" case.
    - Cover straight and curly apostrophe "I'll", and case variants such as "I WILL".
    - _Requirements: 3.3, 3.4, 3.5, 3.6, 18.1, 18.5_

  - [x] 2.3 Write property test for detection scope, order and dedup
    - **Property 1: Vow detection scope, order, and dedup**
    - File: `core/tests/vows.property.test.js`
    - **Validates: Requirements 3.1, 3.2**

  - [ ]* 2.4 Write property test for keyword matching
    - **Property 2: Vow keyword matching is case-insensitive and word-bounded**
    - **Validates: Requirements 3.3, 3.6**

  - [ ]* 2.5 Write property test for malformed input
    - **Property 3: Vow detection never throws and tolerates malformed input**
    - **Validates: Requirements 3.7, 3.8**

  - [x] 2.6 Write property test for idempotence and no mutation
    - **Property 4: Vow detection is idempotent and does not mutate its inputs**
    - **Validates: Requirements 3.9, 18.2**

  - [x] 2.7 Write property test for resolved vows disappearing
    - **Property 5: Resolving a vow removes it from every later unresolved read**
    - **Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.6, 18.2**

  - [x] 2.8 Write property test for storage round trip
    - **Property 6: Resolved-vows storage round-trips**
    - Use the `makeLocalStorageStub()` Proxy pattern from `core/tests/store.property.test.js` so the test runs in the node environment.
    - **Validates: Requirements 4.5, 4.7, 18.2**

  - [ ]* 2.9 Write property test for corrupt or missing stored vows
    - **Property 7: Corrupt or missing stored vows never throw and are not silently erased**
    - **Validates: Requirements 4.8**

  - [ ]* 2.10 Write property test for per-app isolation
    - **Property 8: Resolved vows are isolated per appId**
    - **Validates: Requirements 4.9**

  - [ ]* 2.11 Write property test for re-resolving a vow
    - **Property 9: Re-resolving a vow keeps exactly one record with the latest outcome**
    - **Validates: Requirements 4.11**

  - [ ]* 2.12 Write property test for write failures
    - **Property 10: Storage write failures are reported, not thrown**
    - Use a stub whose `setItem` throws.
    - **Validates: Requirements 4.13**

- [x] 3. Implement `core/gateStatus.js` (pure gate evaluation)
  - [x] 3.1 Create `core/gateStatus.js` with `getGateStatus(answers, unresolvedVows)`
    - Return `{ open, reasons }`. Only answers at indices 0 to 3 count; missing, null, non-string and whitespace-only answers are empty. A non-array vow list is treated as empty.
    - Reasons: one per empty answer (chapter number, ascending), then one per unresolved vow containing its full text, in the order received. `open` is true only when there are no reasons. Do not use haunted spots or the Ghost Score.
    - No DOM, no localStorage, no mutation of inputs.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9_

  - [ ]* 3.2 Write unit tests in `core/tests/gateStatus.test.js`
    - Four filled answers and zero vows (open, empty reasons), one empty answer, whitespace-only answer, unresolved vows, short and long answer arrays, malformed vow list.
    - _Requirements: 7.2, 7.3, 7.4, 7.6, 7.7, 7.8, 18.1_

  - [x] 3.3 Write property test for the open condition
    - **Property 11: Gate opens if and only if all four answers are filled and no vow is unresolved**
    - File: `core/tests/gateStatus.property.test.js`
    - **Validates: Requirements 7.2, 7.6, 7.7, 7.8, 18.3**

  - [ ]* 3.4 Write property test for reasons
    - **Property 12: Gate reasons exactly reflect what is missing, in the required order**
    - **Validates: Requirements 7.1, 7.3, 7.4**

  - [ ]* 3.5 Write property test for determinism and no mutation
    - **Property 13: Gate status is deterministic and does not mutate its inputs**
    - **Validates: Requirements 7.5**

- [x] 4. Implement `core/ghostScore.js` (pure scoring)
  - [x] 4.1 Create `core/ghostScore.js` with `getGhostScore` and `getGhostScoreLevel`
    - Signature: `getGhostScore({ answers, glossaryCount, unresolvedSpots, unresolvedVows })`. Formula (Decision 1): 7 checks, score = `round(missingChecks / 7 * 100)`. Checks 1 to 4: each of `answers[0..3]` is a non-whitespace string. Check 5: `glossaryCount > 0`. Check 6: `unresolvedSpots === 0` and at least one answer filled. Check 7: `unresolvedVows === 0` and at least one answer filled. Empty session = 100, complete session = 0.
    - Treat negative, non-finite, non-number, null and undefined counts as 0; treat non-string and whitespace-only answers as empty; treat a missing or non-object input as an empty session (score 100). Return an integer from 0 to 100. Never throw.
    - `getGhostScoreLevel` returns one fixed text per band: 0 to 20, 21 to 60, 61 to 100.
    - No DOM, no localStorage.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7_

  - [x] 4.2 Write unit tests in `core/tests/ghostScore.test.js`
    - Score for: empty session (100), complete session (0), one answer filled and nothing else (57), four answers and no glossary (14), four answers and glossary but one unresolved vow (14), four answers with glossary, one unresolved spot and one unresolved vow (29), junk and missing input (100); level boundary examples 0, 20, 21, 60, 61, 100.
    - _Requirements: 9.3, 9.4, 9.5, 9.7, 18.1_

  - [x] 4.3 Write property test for the valid range
    - **Property 14: Ghost Score is always a valid integer in range**
    - File: `core/tests/ghostScore.property.test.js`. Generate negatives, values above 100, NaN, Infinity, null, undefined, strings, objects for the counts and answers, and a missing or non-object input.
    - **Validates: Requirements 9.1, 9.2, 9.5, 18.4**

  - [x] 4.4 Write property test for the formula
    - **Property 15: Ghost Score follows the 7-check formula**
    - Generate answers (strings and empty or whitespace strings) and non-negative integer counts. Compare against an independent model of the 7 checks, including the rule that checks 6 and 7 need at least one filled answer. Also assert empty session = 100 and complete session = 0.
    - **Validates: Requirements 9.3**

  - [x] 4.5 Write property test for determinism
    - **Property 16: Ghost Score is deterministic**
    - **Validates: Requirements 9.6**

- [x] 5. Checkpoint - Pure core modules
  - Run `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/`. All existing tests (P1 to P14) and the new tests must pass. Ensure all tests pass, ask the user if questions arise.

- [x] 6. Re-export the new pure modules from `core/index.js`
  - [x] 6.1 Add re-export lines to `core/index.js`
    - Append `export { ... } from './vows.js'`, `'./gateStatus.js'` and `'./ghostScore.js'` for every public function: `splitSentences`, `isVow`, `detectVows`, `resolveVow`, `readResolvedVows`, `writeResolvedVows`, `getGateStatus`, `getGhostScore`, `getGhostScoreLevel`.
    - Only add lines. Do not edit or remove any existing line.
    - _Requirements: 2.4, 18.8_

  - [ ]* 6.2 Write a test that the new names are exported from `core/index.js`
    - File: `core/tests/index.storyflow.test.js`. Import each name from `../index.js` and assert it is a function. Do not touch existing index tests.
    - _Requirements: 2.4, 18.7_

- [x] 7. Create the shared stylesheet
  - [x] 7.1 Create `core/ui/theme.css`
    - Read `.kiro/design-reference/story-preview.html` first and reuse its palette, page layout, slide transitions, ghosts, cobwebs, flip cards, Vowkeeper panel, haunted-spot flicker and puff styles.
    - Follow Open Decision 2 as recorded. As written in the design: light and dark palettes through `prefers-color-scheme` and a `data-theme` override, no sound.
    - Accent through CSS variables set per app (`--orange`, `--purple` selected by `body[data-app]` or an accent attribute). No appId literal in the file.
    - Focus indicator at least 2px in the accent color, touch targets of at least 44px, no horizontal scroll from 320px.
    - Inside one `@media (prefers-reduced-motion: reduce)` block, set animation and transition durations to 0s for every animation declared.
    - No external fonts or URLs.
    - _Requirements: 2.3, 2.6, 2.8, 15.1, 15.8, 16.2, 16.3, 16.4, 16.5, 16.8, 16.9_

- [x] 8. Implement shared effects and mascot
  - [x] 8.1 Create `core/ui/effects.js`
    - Export `driftFog`, `floatCreatures`, `clickPop`, `glideGhost`, `batCelebration`, `typewriter`, `countdown`.
    - Every helper returns silently for a null, undefined or detached target, and when `document` is undefined. Importing the file in node must not throw.
    - Decorative nodes get `pointer-events: none` and `aria-hidden="true"` and are removed within 6 seconds.
    - With `prefers-reduced-motion: reduce`, show final text and numbers immediately and skip movement.
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.8, 15.3_

  - [x] 8.2 Create `core/ui/mascot.js`
    - Export `createMascot(container)` returning `{ setSpeech, followPointer, react }`. Inline SVG, `aria-hidden="true"` on the graphic, `pointer-events: none`, speech bubble in an `aria-live="polite"` region.
    - Eyes shift at most 3 SVG units per axis; resting position when the pointer or size is unavailable. Typing messages throttled to one per 1.5 s; event messages are never throttled.
    - Messages are non-empty and at most 120 characters.
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 13.8, 13.9, 13.10_

  - [ ]* 8.3 Write unit tests for `effects.js` and `mascot.js` in `core/tests/`
    - Files: `core/tests/effects.test.js`, `core/tests/mascot.test.js`. In the node environment, cover: import without `document`, helpers return without throwing for null and detached targets, the 120-character message limit, and the 1.5 s typing throttle with a fake clock.
    - _Requirements: 13.3, 13.7, 13.8, 14.3, 14.4, 14.5_

- [x] 9. Implement the story controller
  - [x] 9.1 Create `core/ui/story.js` with `createStoryController` (pages, navigation, saving)
    - Validate `appId` and `questions` (exactly 4) before any storage write; on invalid input show an error message and write nothing.
    - Render six pages, show one at a time, slide forward or back, move focus (answer input within 1000 ms on chapters, heading elsewhere), update the speech bubble per page, show four progress candles with "lit"/"unlit" text.
    - Load stored answers through the existing `initSession`, save through `submitResponse` debounced to 500 ms, keep typed text and show a message if the save fails. Show the sealed gate first on reload. Opt-in sample-story checkbox, unchecked by default.
    - Import existing engine functions from `../index.js` (design: active app context; this is a circular import that is safe because the functions are used only at call time). Never hardcode an appId and never reference `localStorage` directly.
    - Export a small shared `HONESTY_NOTE` string constant so Chapter 3, the Vowkeeper panel, the summary and both exports use one wording. This is a small addition to the design, flag it in the task report.
    - Return the handle `{ goToPage, getState, destroy }`.
    - _Requirements: 1.1 to 1.13, 2.5, 2.6, 2.10, 2.11, 2.12, 16.6, 16.7, 16.10_

  - [x] 9.2 Add the Vowkeeper to `core/ui/story.js`
    - Detect vows on every edit with `detectVows`; show the panel (dialog named "The Vowkeeper", Keep my vow and Release it controls, Honesty_Note, `aria-live="polite"` region) within 500 ms, leave focus on the input, auto-hide after 5 s when opened by typing, restart the timer on a newer vow.
    - Block "next" on Chapter 3 while any vow is unresolved: stay on the page, show the first unresolved vow, move focus into the panel, no timer, update the speech bubble. After each choice show the next vow, then hide and enable "next". Back from Chapter 3 hides the panel and leaves vows unresolved.
    - Save through `resolveVow` and `writeResolvedVows`; on write failure keep the choice in memory and show a "not saved" message. Show the Honesty_Note on Chapter 3.
    - _Requirements: 4.1 to 4.4, 4.6, 4.13, 5.1 to 5.9, 6.1 to 6.10, 17.1, 17.2, 17.6, 17.8_

  - [x] 9.3 Add haunted spots and glossary flip cards to `core/ui/story.js`
    - Chapter 3: list unresolved gaps using the existing gap functions, flicker, Resolve control with an accessible name containing the spot text, puff of 600 ms or less, "No haunted spots right now." when empty, save through existing `resolveGapItem`, message on save failure, vows and spots kept as separate lists.
    - Chapter 4: one flip card per `term = meaning` line using existing glossary functions, `aria-pressed`, Enter and Space, no scroll on Space, animate only new cards and do not reset existing faces, hint text when empty. Expose the glossary entry count so the Ghost Score can use it.
    - _Requirements: 10.1 to 10.9, 11.1 to 11.9_

  - [x] 9.4 Add the gate test page, Ghost Score and summary to `core/ui/story.js`
    - On the gate test page call `getGateStatus` with the answers and unresolved vows within 100 ms. When shut: cobwebs, guards, one list item per reason, "go back" controls for empty answers, Vowkeeper peeks on the first unresolved vow, no Ghost Score. When open: open gate, bat celebration exactly once per shut-to-open change, Ghost Score (computed with `getGhostScore({ answers, glossaryCount, unresolvedSpots, unresolvedVows })` using the current answers, glossary entry count, unresolved haunted spot count and unresolved vow count) with level text and a count-down of 2 s or less (immediate under reduced motion), summary within 500 ms.
    - Summary: every question with its answer, open haunted spots, each vow as "kept" or "released" (or a no-vows statement), the Honesty_Note, all through `textContent`. Copy control with a success message and a manual-copy fallback message. "Start over" removes only the current app and session keys, including `_vows`, and returns to the sealed gate.
    - Live region announces gate changes; gate state shown as text.
    - _Requirements: 7.9, 8.1 to 8.11, 9.7 to 9.10, 12.1, 12.2, 12.3, 12.4, 12.7, 12.8, 12.9, 12.10, 17.3_

  - [x] 9.5 Add the `core/ui` re-exports to `core/index.js`
    - Append lines re-exporting `createStoryController` and `HONESTY_NOTE` from `./ui/story.js`, the seven helpers from `./ui/effects.js`, and `createMascot` from `./ui/mascot.js`.
    - Only add lines. Do not edit or remove any existing line.
    - _Requirements: 2.4, 18.8_

- [x] 10. Checkpoint - Shared core and UI layer
  - Run `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/`. All tests must pass. Confirm by diff that the five existing core modules are unchanged and `core/index.js` only gained lines. Ensure all tests pass, ask the user if questions arise.

- [x] 11. Convert the Weekly Log app
  - [x] 11.1 Update `apps/weekly-log/index.html`, `style.css`, `ui.js`
    - `index.html`: add `<link rel="stylesheet" href="../../core/ui/theme.css">` before `style.css`, and a mount element for the story.
    - `style.css`: only accent variables (pumpkin orange) and app-specific layout. No selector that duplicates `theme.css`.
    - `ui.js`: import only from `../../core/index.js` and `./questions.js` (and `./weekUtils.js`). Call `createStoryController` with appId, questions, accent and sample answers. Keep the existing ISO-week log and history, and the existing JSON export with existing fields and keys unchanged. The export adds a `vows` array (text and resolution) and the Honesty_Note, built from `readResolvedVows` and `detectVows`. If Decision 3 is not confirmed, the export change follows Requirements 12.5 as written.
    - Do not change `questions.js` text or `weekUtils.js`.
    - _Requirements: 2.1, 2.3, 2.5, 2.7, 2.9, 12.5, 17.4, 17.7, 18.7_

  - [x] 11.2 Add export tests under `apps/weekly-log/tests/`
    - New test file only. Check that the JSON export keeps all existing fields and adds `vows` with "kept" and "released" values and the Honesty_Note. Existing tests in that folder stay unedited and passing.
    - _Requirements: 12.5, 17.4, 17.7, 18.7_

- [x] 12. Convert the Handover Pack app
  - [x] 12.1 Update `apps/handover-pack/index.html`, `style.css`, `ui.js`
    - Same structure as task 11.1 with the ghostly purple accent and appId `handover-pack`. Keep the existing text export content unchanged and add each vow with its resolution, plus the Honesty_Note or the no-vows statement. Work with the other app folder absent. Do not change `questions.js` text.
    - _Requirements: 2.2, 2.3, 2.5, 2.7, 2.9, 12.6, 17.4, 17.7_

  - [ ]* 12.2 Add text export tests under `apps/handover-pack/tests/`
    - New test file only. Check existing text content is unchanged and the vows section, Honesty_Note and no-vows statement appear. Note: the full test command lists only `apps/weekly-log/tests/`, so add `apps/handover-pack/tests/` to the command when these tests exist.
    - _Requirements: 12.6, 17.4, 17.7_

- [x] 13. End-to-end coverage
  - [x]* 13.1 Write Playwright tests in `e2e/story-flow.spec.js`
    - Cover: one page visible at a time, slide order, Vowkeeper peeks while typing, chapter 3 block, keep and release, gate shut with a vow and open after resolving, summary lists kept and released, reduced-motion behavior, no horizontal scroll at 320px. Optional; not required on every save.
    - _Requirements: 1.2, 5.1, 6.1, 8.2, 8.6, 12.2, 15.2, 16.5_

- [x] 14. Write-up and steering
  - [x] 14.1 Create `README.md` at the project root with the Vowkeeper note
    - No README exists yet. State that vow detection is keyword-based, with no AI, and can miss or misflag promises. Give at least one miss, for example "Meena gets the totals next week." (a commitment with no keyword, not detected), and at least one misflag, for example "I will not be handling this." (a negation, detected because it contains "I will"). Verify both examples against `isVow` before writing them. Also list the known out-of-scope cases: other languages, negations, past tense. Add the static-server run instructions from the steering file.
    - _Requirements: 17.5_

  - [x] 14.2 Update `.kiro/steering/workbook-ghost.md`
    - Document the `core/ui/` exception to "zero DOM in core/", the new key suffix `_vows`, the three new pure modules, and the updated test command. Do not remove existing rules.
    - _Requirements: 18.6, 18.9_

- [x] 15. Final checkpoint - Full suite
  - Run `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/`, plus `apps/handover-pack/tests/` if it exists. P1 to P14 and the new Properties 1 to 16 must be green with zero edits to existing assertions. Ensure all tests pass, ask the user if questions arise.

- [x] 16. Free-direction decorative motion in effects and story

  - Scope: `core/ui/effects.js`, and the calls in `core/ui/story.js` only. Do not touch core logic or storage.
  - The glide ghost, the bat celebration and the chapter runner each start from a random screen edge or point and travel to a random end point, in any direction (left, right, up, down or diagonal), along a gently curved path (sine wobble or bezier).
  - Each node rotates or flips to face the way it moves.
  - Click pops scatter in all directions. A few background ghosts drift in slow loops.
  - Plain JavaScript with CSS variables or the Web Animations API, no libraries.
  - Decorative nodes keep `pointer-events: none` and `aria-hidden="true"`, and are removed within 6 seconds.
  - Keep the `prefers-reduced-motion` fallback: no movement.
  - Do not edit existing test assertions. Finish by running `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/` and report the pass count.

- [x] 17. Playful microcopy and "Add your own app" docs

  - (a) Microcopy only, in `core/ui/story.js` and the mascot messages. Make blocked and empty states playful but still clear about what to do next. Examples: gate blocked by a vow: "Nice try. The ghosts want your vow first. Keep it or release it."; empty answer: "Chapter 2 is empty. The ghosts are not impressed. Go back and fill it."; no haunted spots: "No haunted spots. Suspiciously clean."; failed save: "The ghosts dropped your notes. Your text is still here, so try again." Every message stays under 120 characters. Do not change any existing test assertion. If a test asserts an exact string, keep that string or add the playful line next to it.
  - (b) README: add a section "Add your own app in 10 minutes" explaining the skeleton contract (a folder under `apps/` with a question configuration and an HTML entry point). Add a small `apps/_template` folder with a commented example configuration. Add a short "Who is this for" paragraph (small teams, volunteer groups, student teams). Keep the keyword-detection limitation note.
  - Do not touch core logic or storage. Finish by running `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/` and report the pass count.

- [x] 18. Fragments and ghost expressions

  - First inspect the existing project and show a 5-line plan before changing anything. Then work in `core/ui/` only (plain JavaScript, CSS and SVG, no libraries, no framework).
  - `mascot.js`: add expressions curious, thinking, discovering, concerned, happy and celebrating (SVG eyes, mouth and brow variants). Hover gives a small reaction, click gives a playful one. The expression changes in response to real events: typing, a haunted spot found, a vow detected, a glossary term found, a chapter completed.
  - Knowledge tray: a strip at the top of the story. When the user presses Next on a chapter, the answer text becomes a card that travels into the tray (Web Animations API or CSS transforms). On chapter 3, each detected haunted spot becomes its own card that travels into an "Unresolved" part of the tray, showing the source sentence and a clear reason ("flagged because it contains: pending"). On chapter 4, each term = meaning line becomes a glossary card in the tray. Clicking a tray card opens a focused detail view, and closing it returns it smoothly.
  - Highlight the exact words that triggered a flag inside the answer text.
  - Use a different animation for each kind of fragment (answer, open item, glossary term, vow), not the same one repeated.
  - Rules: do not change the gate rule, the vow logic, storage keys or any existing test assertion. Cap at 24 live fragments and remove decorative nodes after 6 seconds. Keep `pointer-events: none` and `aria-hidden` on decorative nodes, keyboard access to tray cards, and the `prefers-reduced-motion` fallback (cards appear in place with no travel).
  - Finish by running `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/` and report the pass count.

- [x] 19. Assembly and final reveal

  - On the gate test page, when the gate opens: the tray cards float to the centre, connect with thin SVG lines into a document shape, the ghost switches to celebrating, and the finished summary appears.
  - The summary must show three clearly separate sections: Documented (answered content), Missing (empty answers, no glossary term, no recipient named) and Unverified (unresolved vows and unresolved haunted spots), each with a count. Never invent missing information.
  - Keep every existing summary string and export field unchanged and add the three sections alongside. If a test asserts an exact string, keep that string.
  - Copy and export keep working, with a small animated confirmation. Reduced motion shows the final state immediately.
  - Work in `core/ui/`. Add a pure helper in `core/` only if needed, re-exported through `core/index.js`, with no DOM and no storage changes. Do not change the gate rule, vow logic, storage keys or any existing test assertion.
  - End with `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/` and report the pass count.

- [x] 20. Three-state gate (sealed, ajar, open)

  - Scope: do NOT change `core/gateStatus.js` or any existing test assertion, and keep Property 11 as it is.
  - New pure module `core/gateProgress.js` with `getGateProgress({ answers, unresolvedVows, unresolvedSpots, glossaryCount })` returning `{ state, reasons, cards }`. State is "sealed" when `getGateStatus` says not open (an answer is empty or a vow is unresolved); "ajar" when `getGateStatus` says open but `unresolvedSpots` has any entry or `glossaryCount` is 0; "open" otherwise.
  - Cards: one per issue, each `{ label, status, detail }`. Status is one word: "Missing" (empty chapter or no glossary term), "Vow open", or for a haunted spot the trigger word: "Pending", "Blocked", "Waiting", "Follow-up", "To do", "Unfinished". Detail is one line of at most 60 characters taken from the answer sentence (truncated), never invented. Add a "Done" card per completed chapter. Cap at 12 cards plus an "and N more" card.
  - The module is pure: no DOM, no storage, never throws on malformed input, does not mutate inputs, deterministic. Re-export from `core/index.js` by adding lines only.
  - Property-based tests (fast-check, numRuns 100) in `core/tests/gateProgress.property.test.js`: "sealed" iff `getGateStatus(...).open` is false; "ajar" iff open and (spots > 0 or glossaryCount is 0); "open" otherwise; every status is a single word; every detail is at most 60 characters; cards contain no text absent from the inputs except the fixed labels and statuses. Plus unit tests.
  - UI in `core/ui/story.js` and `theme.css`: sealed shows doors fully shut, thick cobwebs and guard ghosts; ajar shows doors open about 10% with a faint glow, thinner cobwebs and guards still there; open is as today.
  - In sealed and ajar, show pop-up cards one after another (about 400 ms apart, at most 5, then "and N more"), each a playful but clear sentence under 120 characters, dismissible with a close button or Escape, announced in an `aria-live="polite"` region. Then show the status cards in a grid: bold one-word status, one-line detail beneath, a text label (not color alone). Add "Go to chapter N" buttons for empty chapters, pending spots and a missing glossary term.
  - The Ghost Score, summary, copy and export controls and the bat celebration appear only when the state is "open".
  - Reduced motion: no stagger, no animation; pop-ups and cards appear immediately and the gate shows its state at once.
  - If an existing requirement says the summary appears whenever `getGateStatus` is open, this task supersedes it for the UI only; report which requirement. If an existing test fails, report which and why instead of editing it.
  - End with `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/` and report the pass count.

- [x] 21. Palette and contrast (color and background only)

  - Color and background only: no logic, storage, layout or test-assertion changes. This version replaces the earlier palette roles wherever they conflict. The only `story.js` edits allowed are presentational hooks (a data attribute or class naming the current page, gate state or card status) needed for items 3 and 5.
  - Palette: #101824 deep navy, #fe9c02 amber, #6794b3 steel blue, #a55f91 muted magenta, #97c8ab soft mint. Main goal: the palette is mostly on the backgrounds, not just on accents.
  - Dark page background: base #101824 with large soft gradient washes at about 30 to 40% alpha (steel blue top-left, magenta bottom-right, mint low-center, a small amber glow near the gate), and the drifting fog blobs recolored the same way. `.page` cards stay opaque and dark (navy mixed with about 8% white) with palette-tinted borders.
  - Light page background: pastel washes (mint and steel blue at about 35% over a near-white base, a hint of magenta and amber). Text #101824. Cards opaque white.
  - Chapter backgrounds: a fixed background layer cross-fades (about 600 ms, instant under reduced motion) to a dominant wash per page: sealed-gate page magenta, chapter 1 steel blue, chapter 2 mint, chapter 3 amber, chapter 4 magenta and blue, gate test by state (sealed magenta, ajar amber, open mint).
  - Gate scene panel solid fill by state: sealed magenta with white text, ajar amber with #101824 text, open mint with #101824 text. Doors, cobwebs and glow use matching tints.
  - Status cards filled: Missing magenta with white text; Pending/Waiting/Blocked amber with #101824 text; Done/Documented mint with #101824 text; Unverified/info steel blue with #101824 text. Each keeps its one-word status in text.
  - Buttons: Weekly Log accent amber fill with #101824 text; Handover Pack accent steel blue fill with #101824 text. Vowkeeper panel magenta fill with white text.
  - `mascot.js`: eyes and mouth #101824, cheeks a light tint of #a55f91, body white. Replace every hardcoded color in `effects.js`, `mascot.js`, `story.js` and each `style.css` with CSS variables.
  - Contrast: every text/background pair at least 4.5:1 (3:1 for large text and UI borders). Never white text on steel blue, amber or mint; never small palette-colored text on a background it fails against. Text over a gradient wash sits on an opaque or 90% opaque surface. Report each pair and its ratio.
  - Reduced motion: no cross-fade or drift; backgrounds change instantly. Do not edit any existing test assertion.
  - End with `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/` and report the pass count.

- [x] 22. Start over on the gate test page in every state

  - On the gate test page, show a "Start over" button in all three gate states (sealed, ajar and open) so the user can start fresh for another session.
  - Move the existing Start over button out of the open-only result block, or reuse the same handler, so it behaves exactly as today: it clears only this app's stored data for the current session (answers, completion flag, resolved spots, resolved vows), resets the page and returns to the sealed gate. If clearing fails, nothing is reset and the existing failure message shows.
  - There must be one Start over button visible on the page at a time, not two. Copy summary, the Ghost Score, the summary and the bat celebration stay open-only as task 20 set them.
  - Keep keyboard access and the existing button styling. Under reduced motion nothing animates.
  - Do not change logic, storage keys, `core/gateStatus.js`, `core/gateProgress.js` or any existing test assertion. If an existing test fails, report which and why instead of editing it.
  - End with `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/` and report the pass count.

- [x] 23. Pale palette and door-sealing guard ghosts

  - Scope: `core/ui/theme.css`, `core/ui/story.js` (presentational markup only) and the app `style.css` files. No logic, storage, gate-rule or test-assertion changes. Keep exactly one Start over button on the gate test page in every state (task 22).
  - Pale palette: soften task 21 so nothing looks bright or saturated. Keep the same five hues (#101824, #fe9c02, #6794b3, #a55f91, #97c8ab) but use pale tints of amber, steel blue, magenta and mint for washes, fills and cards. Lower the dark-theme washes to about 15 to 20% alpha and the light-theme washes to about 20 to 25%. Filled panels and status cards (gate scene, Missing, Pending, Done, Unverified, Vowkeeper, accent buttons) use pale tints with #101824 text, replacing white-on-magenta. Borders may use the full palette color.
  - Contrast stays at least 4.5:1 for text (3:1 for large text and UI borders) in both themes. Update `scripts/contrast-check.mjs` to the new values, run it, and report each pair and ratio.
  - Guard ghosts on the gate test page animate by state. Sealed: both guards float to the doors and push them shut, leaning in, with small pushes and a door shudder. Ajar: the guards strain against the crack, pushing it nearly shut and slipping back, so the gap flickers between about 4% and 10%. Open: the guards drift away and fade. Use CSS keyframes or the Web Animations API, plain JavaScript and CSS only.
  - Guards stay decorative: `aria-hidden` and `pointer-events: none`. The gate state stays written as text. Under `prefers-reduced-motion` the guards stand still beside the doors and the doors show their final position at once.
  - End with `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/` and report the pass count.

- [ ] 24. Gate test layout: Start over near the top, no duplicate reason list

  - Scope: `core/ui/story.js` (gate test page markup only) and `core/ui/theme.css` if spacing needs it. Applies to both apps through the shared story.
  - Move the Start over row (with its failure message) up so it sits directly under the gate scene panel, above the pop-ups and status cards, in every gate state. Keep exactly one Start over button and its existing behaviour.
  - Remove the older reason list (`ul.reasons` with "Chapter N has no answer yet." and "Go back to chapter N" buttons) from the gate test page, because the status cards and their "Go to chapter N" buttons show the same issues. Before removing it, confirm every reason it shows (empty chapters and unresolved vows) is also covered by a status card or pop-up, and that no unit, app or e2e test depends on it. If something depends on it, keep the list and report why.
  - Do not change logic, storage, `core/gateStatus.js`, `core/gateProgress.js`, the palette or any test assertion. Under reduced motion nothing animates.
  - Check both apps in a browser (sealed and ajar) and end with `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/` and report the pass count.

- [x] 25. Welcome-back message and export confirmation

  - Scope: `core/ui/story.js` (sealed gate page message only) and each app's `ui.js` (export feedback only), plus `core/ui/theme.css` if needed. No storage key, logic or test-assertion changes.
  - On the sealed gate page, when stored answers exist for this app and session, show "Welcome back. N of 4 chapters are saved." (N counts non-empty answers) so a refresh does not look like a fresh start. Show nothing extra when no answers are saved. Update it after Start over. Use `textContent` only.
  - After a successful export in Handover Pack (.txt) and Weekly Log (its existing export), show "Saved <filename> to your Downloads folder." in the existing status message, with the small confirmation animation (`popConfirmation` if it is reachable through `core/index.js`, otherwise a CSS-only animation). Keep the existing "There is nothing to export yet." message and every other existing message string. Apps import only from `core/index.js`.
  - Reduced motion: messages appear with no animation.
  - Check both apps in a browser (type, reload, see the welcome-back line; export, see the confirmation) and end with `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/` and report the pass count.

- [x] 26. Past handovers list in Handover Pack

  - Goal: Handover Pack keeps every handover, like Weekly Log keeps past weeks. Today it uses one fixed session id (`wbg_hp_story`) and Start over deletes it.
  - Handover Pack picks its story session at start: the most recently started handover that is stored, otherwise a new one. The existing `wbg_hp_story` session stays readable and is treated as the oldest handover, so no saved data is lost. New session ids include the start date (for example `hp-YYYY-MM-DD-<n>`) so they sort and display. Keys keep the pattern `wbg_handover-pack_{sessionId}_{suffix}`; no existing key or suffix changes.
  - Start over in Handover Pack begins a new handover with a new session id and keeps the previous one stored. Weekly Log's Start over behaviour is unchanged. If core needs a hook for this, add one generic optional option to `createStoryController` (for example a callback that returns the next session id), with no app-specific logic or appId literals in `core/`, and keep the default behaviour identical.
  - The "Export and settings" panel becomes "Past handovers, export and settings". It lists every stored handover except the current one, newest first, labelled with its date and "finished" or "unfinished". Clicking one shows its summary text (the existing `summaryToText` output). Show "No past handovers yet." when the list is empty. Refresh the list after Start over.
  - Export as .txt keeps exporting the current handover with the same text format. Clear all data still removes every Handover Pack entry after confirmation. All existing messages stay unchanged.
  - Plain JavaScript, `textContent` only, apps import only from `core/index.js`. Do not change any existing test assertion; add unit tests for any new pure helper (for example session-id creation and ordering) under `apps/handover-pack/tests/`, and add that folder to the test command.
  - Check in a browser: type, Start over, see the old handover listed; reload, the current handover reloads; click a past one, see its summary. End with `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/ apps/handover-pack/tests/` and report the pass count.

- [x] 27. Saved entries with status, Keep and Close, in both apps

  - Problem: Handover Pack stores every handover, but same-day entries all read "2026-12-03 (unfinished)", so they look like one. Weekly Log keeps one entry per week and its Start over deletes it.
  - Labels: every saved entry gets a distinct label, for example "Handover 3 · 2026-12-03 10:42" and "Week 2026-11-30 · attempt 2", plus the first words of chapter 1 (at most 40 characters, taken from the answer, never invented).
  - Status line per entry, from a new pure module `core/entryStatus.js` (re-exported from `core/index.js`, no DOM, no storage, no appId literals, never throws, deterministic): chapters answered "N of 4", open vows count, open haunted spots count, and the gate state from `getGateProgress` (sealed, ajar or open). Shown as text, not color alone.
  - Keep and Close: each listed entry has "Keep" and "Close" buttons. Close marks the entry closed and moves it to a "Closed" group, where it can be reopened with "Reopen". Keep leaves it in the open list. Nothing is deleted. Store the closed flag per session with a new suffix `_closed` (key `wbg_{appId}_{sessionId}_closed`); existing keys and suffixes stay unchanged. Make sure session listing, entry counts, Clear all data and per-session clearing handle the new suffix correctly.
  - Weekly Log keeps every attempt: Start over begins a new entry for the current week (id keeps the week-start prefix, no underscores, for example `2026-11-30-story-2`) instead of deleting, using the `nextSessionId` option from task 26. The Past weeks list shows every stored entry (not only completed ones) with its label, status line and Keep/Close. Weekly Log's JSON export format and its completed-session rule stay unchanged.
  - Handover Pack: show a "Last handover" summary card above the story when a previous handover exists: its label, status line, and each chapter's answer shortened to one line (at most 80 characters), plus open vows and haunted spots. This is the summary of the last employee's work. It is hidden when there is no previous handover. Its past list gains the same status line and Keep/Close.
  - Plain JavaScript, `textContent` only, apps import only from `core/index.js`. Do not change any existing test assertion. Add property tests (fast-check, 100 runs) for `core/entryStatus.js` and unit tests for any new app helper. All P1 to P14 and properties 1 to 16 must stay green.
  - Check both apps in a browser with three entries each. End with `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/ apps/handover-pack/tests/` and report the pass count.

- [x] 28. Blurred haunted house in the page background

  - Scope: `core/ui/` only (`story.js` presentational markup and `theme.css`), so both apps get it. No logic, storage or test-assertion changes.
  - Add a haunted villa scene to the fixed full-screen background layer behind everything: a silhouette of a crooked house with towers, a pointed roof, a few lit windows, bare trees, a fence and a moon. Draw it as inline SVG built in JavaScript (or a CSS data-URI SVG) using only palette CSS variables. No external images, fonts or libraries.
  - It sits behind the existing palette washes and fog, spans the bottom of the whole screen, and is heavily blurred (about 6 to 10px) and faded so it reads as atmosphere. It never appears inside cards, tiles, buttons or the gate panel, and every card stays opaque.
  - Both themes: dark theme uses a navy-tinted silhouette with faint amber windows; light theme uses a soft pale silhouette. Text contrast must not drop: rerun `scripts/contrast-check.mjs` and report the results.
  - Decorative only: `aria-hidden="true"` and `pointer-events: none`, no focusable parts. Windows may flicker gently; under `prefers-reduced-motion` nothing moves. It must not cause horizontal scrolling and must scale on narrow screens.
  - Check both apps in a browser in both themes and save screenshots. End with `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/ apps/handover-pack/tests/` and report the pass count.

- [x] 29. Front page and deploy folder for a public demo

  - Add a root `index.html`: a small front page titled "Workbook Ghost" with a one-line description and two large links, "Weekly Log" (`apps/weekly-log/`) and "Handover Pack" (`apps/handover-pack/`). It uses `core/ui/theme.css`, the pale palette and the blurred villa look where practical, plain HTML and CSS (and JavaScript only if needed), relative paths only, no external fonts or libraries. Include the keyword-detection honesty note in one short line. Contrast at least 4.5:1, keyboard accessible, works in both themes.
  - Add `scripts/build-dist.mjs` (Node, no new dependencies) and an npm script `build:dist` that recreates a `dist/` folder containing only what the site needs: `index.html`, `core/` without `core/tests/`, `apps/weekly-log/` and `apps/handover-pack/` without their `tests/` folders, and any root file those pages actually load (for example `base.css`, only if referenced). Exclude `node_modules`, `e2e`, `test-results`, `.kiro`, `scripts`, `apps/_template`, test and config files. Keep the folder structure so the existing relative imports work. Add `dist/` to `.gitignore` if one exists or create it.
  - Also produce `dist.zip` of the `dist/` contents for upload.
  - Do not change app or core behaviour, storage keys or any test assertion.
  - Verify by serving `dist/` with a static server and loading `/`, `/apps/weekly-log/` and `/apps/handover-pack/` in a browser with no errors and no 404 requests. End with `node --experimental-vm-modules node_modules/jest/bin/jest.js core/tests/ apps/weekly-log/tests/ apps/handover-pack/tests/` and report the pass count.

- [x] 30. Restructure into shared/ and per-app folders (move and fix paths only)

  - Record baseline results first: run all unit tests and the Playwright e2e suite on the current layout and note which tests pass and fail.
  - Move files with `git mv` so history is kept. `core/` becomes `shared/`: `index.js` stays the single public entry point at `shared/index.js`; engine modules go to `shared/knowledge-engine/`, `glossary.js` to `shared/glossary/`, `gapDetector.js` and `vows.js` to `shared/open-item-detection/`, `store.js` and `sessionData.js` to `shared/storage/`, `core/ui/*` to `shared/story-ui/`, `core/tests/` to `shared/tests/`.
  - `apps/weekly-log/` and `apps/handover-pack/` move to root `weekly-log/` and `handover-pack/`, each with `index.html`, `styles/`, `scripts/` and `tests/`. `apps/_template/` moves to `templates/app-template/` in the same shape. The e2e specs move to `tests/e2e/`.
  - Fix every path: HTML links, imports, tests, `playwright.config.js`, `package.json` scripts, `scripts/*.mjs` and the e2e URLs and import paths. No code, design, behaviour, storage key or test-assertion changes.
  - Check before removing anything. Create no empty folders.
  - Verify with all unit tests, the e2e suite compared against the baseline, and browser checks of both apps and the landing page.

- [-] 31. Consolidate duplicated app helpers into `shared/story-ui/panel.js`

  - Move only helpers that are genuinely duplicated in `weekly-log/scripts/ui.js` and `handover-pack/scripts/ui.js` into `shared/story-ui/panel.js`, re-exported through `shared/index.js`. Keep app-specific text, export formats and workflows in each app.
  - The DOM, text, classes, messages and behaviour stay identical. Verify with all tests and browser checks of both apps.

- [ ] 32. Documentation, Kiro configuration and build update

  - Rewrite `README.md` from the actual source. Update `.kiro/steering`, `.kiro/hooks`, `.kiro/README.md`, `CONTRIBUTING.md` and `docs/PROJECT_STATUS.md` for the new layout, keeping existing rules.
  - Update `scripts/build-dist.mjs`, rebuild `dist/` and `dist.zip`, refresh the GitHub Pages copy in `docs/`, check for committed secrets, and re-run all checks.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP. Core implementation tasks are not optional.
- Task 1.1 must be done before tasks 4.1, 7.1, 8.1, 8.2, 11.1 and 12.1. It is the only task that needs a user answer. Without an answer, follow the design as written and say so in the report.
- The README task 14.1 has example sentences that must be checked against the real `isVow` before they are written, so the write-up cannot claim a wrong miss or misflag.
- `core/ui/story.js` imports from `core/index.js`, and `core/index.js` re-exports `story.js`. This circular import is safe because the imported functions are only called after load. Keep it that way: no top-level calls to imported functions in `story.js`.
- Properties 6, 7, 8 and 10 use a localStorage stub so they run in the node jest environment.
- Property tests for one module share one file, so the dependency graph places them in separate waves.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1", "3.1", "4.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "3.2", "3.3", "4.2", "4.3", "6.1"] },
    { "id": 3, "tasks": ["2.4", "3.4", "4.4", "6.2", "7.1", "8.1", "8.2"] },
    { "id": 4, "tasks": ["2.5", "3.5", "4.5", "8.3", "9.1"] },
    { "id": 5, "tasks": ["2.6", "9.2", "9.5"] },
    { "id": 6, "tasks": ["2.7", "9.3"] },
    { "id": 7, "tasks": ["2.8", "9.4"] },
    { "id": 8, "tasks": ["2.9", "11.1", "12.1"] },
    { "id": 9, "tasks": ["2.10", "11.2", "12.2", "13.1", "14.1", "14.2"] },
    { "id": 10, "tasks": ["2.11"] },
    { "id": 11, "tasks": ["2.12"] }
  ]
}
```
