# Design Document

## Overview

Story Flow turns the existing Weekly Log and Handover Pack question-and-answer apps into a six-page haunted story, and adds the Vowkeeper — a promise tracker that catches sentences in answers 1–3 that sound like a commitment ("I will...", "I promised...", "...by Friday") and makes the user explicitly keep or release each one before the gate can open.

The feature is additive. It does not touch the behavior of the five existing pure `core/` modules (`questionFlow.js`, `store.js`, `summaryAssembler.js`, `glossary.js`, `gapDetector.js`); those files stay byte-for-byte unchanged. It adds three new pure modules (`core/vows.js`, `core/gateStatus.js`, `core/ghostScore.js`), a `core/ui/` folder holding the one shared DOM layer (`story.js`, `theme.css`, `effects.js`, `mascot.js`), and it changes each app's `index.html`, `ui.js`, and `style.css` to drive the new page-by-page flow instead of the current one-question-per-screen flow. `core/index.js` gains re-export and wrapper lines only — no existing line in it is modified or removed.

This design shares `core/ui/theme.css` and `core/ui/effects.js` with the (not yet implemented) `halloween-ui` spec, per the reconciliation note in requirements.md. Where the two specs overlap (atmosphere, mascot brightness/eyes, candles, typewriter, puff, bat celebration, flip cards, reduced motion), this design follows the story-preview's concrete behavior and treats halloween-ui's requirements as the source for shared effect *mechanics* it must remain compatible with. Three concrete conflicts between halloween-ui and the preview/this spec are **not resolved by this design** and are called out in [Open Decisions](#open-decisions) for the user to decide before implementation:

1. Ghost Score formula (the preview formula caps the score at 33). Decided: 7 checks, see Recorded Answers.
2. Dark-only background + Sound_Setting (halloween-ui) vs. light/dark theme + no sound (preview, this spec).
3. The `exports change` — whether Weekly Log's JSON export and Handover Pack's text export schemas may add a `vows` field (this spec requires it; halloween-ui's requirement 16.1 says stored formats are unchanged — exports are not storage, but the user should confirm the distinction).

## Research

**Source consulted:** `.kiro/design-reference/story-preview.html` (read in full). It is a single-file prototype covering both apps' story flow, the Vowkeeper panel, haunted spots, glossary flip cards, the gate, the mascot, and all seven effects. Its vow/gap regexes, its Ghost Score formula, its `go()`/`next()`/`live()`/`judge()` control flow, and its CSS custom-property theming (`--orange` / `--purple` per `body[data-app]`) are the direct behavioral reference for this design. Concrete constants taken from it (hide-timer 5s, slide ~950ms using CSS transition of .45s×2, countdown 2s, cobweb/guard classes, `.vk` panel markup) are reused below.

**Source consulted:** existing `core/store.js`, `core/index.js`, `core/summaryAssembler.js`, `core/gapDetector.js`, `core/glossary.js`, `core/questionFlow.js`, and both apps' `ui.js`/`questions.js`/`index.html`. Confirms: the `wbg_{appId}_{sessionId}_{suffix}` key pattern, the `initSession`/`submitResponse`/`assembleSummary`/`resolveGapItem`/`getGlossary` public API, and that `core/index.js` keeps an "active app context" (`activeAppId`/`activeConfig`) set by the last `initSession` call — the new Vows_Module wrapper functions in `core/index.js` follow the same pattern used by `resolveGapItem`/`getGlossary` (take appId/sessionId implicitly or explicitly as the existing functions already do) rather than inventing a new convention.

**Source consulted:** `.kiro/specs/halloween-ui/requirements.md` (requirements 1–17). Confirms the shared-file split (`core/ui/theme.css`, `core/ui/effects.js`, re-exported through `core/index.js`), the brightness/candle/typewriter pure-function testing requirement, and the three conflicts logged above.

## Architecture

Two additive layers sit alongside the existing engine:

```mermaid
graph TD
    subgraph core [core/ - pure, zero DOM except core/ui/]
        QF[questionFlow.js]
        ST[store.js]
        SA[summaryAssembler.js]
        GL[glossary.js]
        GD[gapDetector.js]
        VW[vows.js - NEW]
        GS[gateStatus.js - NEW]
        GH[ghostScore.js - NEW]
        API[index.js - re-exports everything]
        subgraph ui [core/ui/ - the only DOM code in core/]
            SC[story.js - NEW]
            TH[theme.css - NEW]
            EF[effects.js - NEW]
            MA[mascot.js - NEW]
        end
    end

    subgraph wl [apps/weekly-log/]
        WLQ[questions.js]
        WLS[style.css]
        WLH[index.html]
    end

    subgraph hp [apps/handover-pack/]
        HPQ[questions.js]
        HPS[style.css]
        HPH[index.html]
    end

    API --> QF
    API --> ST
    API --> SA
    API --> GL
    API --> GD
    API --> VW
    API --> GS
    API --> GH
    API --> SC
    API --> EF
    API --> MA
    SC --> VW
    SC --> GS
    SC --> GH
    SC --> EF
    SC --> MA
    WLH -.relative link.-> TH
    HPH -.relative link.-> TH
    WLQ -->|imports only ../../core/index.js| API
    HPQ -->|imports only ../../core/index.js| API
```

**Why `story.js` lives in `core/ui/` and not in each app:** requirement 2.1/2.2 forbid apps from containing page-navigation, vow-detection, gate-evaluation, scoring, or effects code — an app may supply only appId, question config, and accent. All of that logic must therefore live in one shared controller. `core/ui/` is already the sanctioned DOM exception inside `core/` (per the `workbook-ghost` steering file and halloween-ui 17.4), so `story.js` extends that same exception rather than creating a second one.

**Why `vows.js`, `gateStatus.js`, `ghostScore.js` are separate from `story.js`:** they must be pure (no DOM, no appId literals) so they are unit- and property-testable in Node without a DOM shim, matching the pattern already used by `gapDetector.js`/`glossary.js`. `story.js` is the only module allowed to call `document`.

### Page-by-page control flow

`story.js` exports `createStoryController(container, { appId, questions, accent, sampleAnswers })` which renders all six pages into `container` (mirrors the preview's `build()`), wires `go(n)`/`next(n)`/`back(n)` navigation, and keeps one `StoryState` object in memory (see Data Models). On every answer edit it calls the existing `submitResponse` (debounced to the 500 ms budget in requirement 1.11), recomputes vows/gaps/gate/score, and re-renders the affected regions only (candles, haunted-spot list, Vowkeeper, gate, summary) — never a full `build()` after the first render, matching the "WHEN X changes THE Story_Controller SHALL update Y within Z ms" acceptance criteria throughout requirements 5, 6, 8, 10, 11.

## Components and Interfaces

### `core/vows.js` (pure, no DOM, no localStorage)

```js
// Returns unresolved Vow sentences (strings) from answers[0..2], in document
// order, deduplicated by trimmed exact text, excluding any text present in
// resolvedVows.
export function detectVows(answers, resolvedVows)

// Splits one answer string into trimmed, non-empty Sentences on . ! ? and
// line breaks. Exported so story.js and tests share one definition of
// "sentence".
export function splitSentences(text)

// Returns true if `sentence` matches the Vow_Rules keywords (case-
// insensitive, word-boundary; "by <weekday|tomorrow>" is one of the rules).
export function isVow(sentence)

// Returns a new Resolved_Vows array: `vows` merged into `resolved` with
// outcome ('kept'|'released'); re-resolving an existing (trimmed) text
// replaces that record in place (keeps array order of first appearance).
export function resolveVow(resolved, vowText, outcome)

// Reads core/store.js-style JSON from localStorage key
// wbg_{appId}_{sessionId}_vows. Returns [] on missing/corrupt data; never
// throws, never deletes the bad value.
export function readResolvedVows(appId, sessionId)

// Writes the Resolved_Vows array to the same key. Returns {ok:true} or
// {ok:false, error} — never throws — so the UI can report storage failures
// per requirement 4.13.
export function writeResolvedVows(appId, sessionId, resolved)
```

`detectVows` is the single function `story.js` calls on every keystroke and on load; it is pure so the "idempotent," "no mutation of inputs," and "round trip" properties (Requirement 3.9, 3.10, 4.7) are directly testable without a DOM.

### `core/gateStatus.js` (pure, no DOM, no localStorage)

```js
// answers: string[] (chapters 1-4, index 0-3). unresolvedVows: string[].
// Returns { open: boolean, reasons: string[] }. Never throws; tolerates
// missing/short/long arrays and non-string entries per 7.6-7.8.
export function getGateStatus(answers, unresolvedVows)
```

### `core/ghostScore.js` (pure, no DOM, no localStorage)

```js
// input = { answers, glossaryCount, unresolvedSpots, unresolvedVows }
//   answers:         array; only indices 0-3 count. An answer is filled when it is
//                    a string with non-whitespace content; anything else is empty.
//   glossaryCount:   number of glossary terms saved (non-finite/negative/non-number = 0).
//   unresolvedSpots: number of unresolved haunted spots (same normalization).
//   unresolvedVows:  number of unresolved vows (same normalization).
// A missing or non-object input is treated as an empty session.
// Returns an integer 0-100. Never throws.
export function getGhostScore(input)

// Returns one of the three fixed level-text strings for a 0-100 score.
export function getGhostScoreLevel(score)
```

The score uses 7 checks: (1-4) each of the four answers is filled, (5) at least one glossary term, (6) no unresolved haunted spots, (7) no unresolved vows. `score = round(missingChecks / 7 * 100)`, where `missingChecks` is the number of unmet checks. A complete session scores 0 and an empty session scores 100.

Checks 6 and 7 are met only when at least one answer is filled. Without that rule an empty session (nothing to resolve) would meet both and score 71 instead of 100.

Gate interaction: the score is shown only when the gate is open, which already needs all four answers filled and no unresolved vows. So the displayed score can only be 0, 14 or 29. The 61 to 100 level text is reachable by the function but never displayed.

### `core/ui/story.js` (DOM; the page controller)

```js
// Renders the six-page shell into `container`, restores any stored session
// for (appId, sessionId), and wires all navigation/typing/resolve handlers.
// `onSaveError` is called if submitResponse's underlying write fails so the
// app can show its own banner (apps supply no logic, but the controller
// still needs an app-agnostic failure hook — it calls a caller-supplied
// callback rather than assuming a DOM element id).
// Returns a small handle: { goToPage(n), getState(), destroy() } for tests
// and for Playwright-style inspection; apps never call these directly.
export function createStoryController(container, options)
```

`options`: `{ appId, sessionId, questions /* QuestionConfig[4] */, accent /* 'orange'|'purple' */, sampleAnswers /* string[4], optional */ }`.

Internally `story.js` composes `vows.js`, `gateStatus.js`, `ghostScore.js`, `effects.js`, `mascot.js`, and the existing `core/index.js` functions (`initSession`, `submitResponse`, `resolveGapItem`, `assembleSummary`, `getGlossary`, `getAllSessionIds`, `clearAllData`) — all reached through `core/index.js`'s already-existing "active app context," so `story.js` never hardcodes an appId.

### `core/ui/effects.js` (DOM; shared with halloween-ui)

Seven helpers per requirement 14.1: `driftFog(container)`, `floatCreatures(container)`, `clickPop(x, y)`, `glideGhost(container)`, `batCelebration(container)`, `typewriter(el, text, opts)`, `countdown(el, from, to, opts)`. Each is a no-op (no throw, no DOM mutation) when its target is missing/detached or when `document` is undefined, per 14.3–14.5. Each respects `prefers-reduced-motion` by showing the end state immediately (14.8).

### `core/ui/mascot.js` (DOM; shared with halloween-ui)

`createMascot(container)` returns `{ setSpeech(text), followPointer(evt), react(mood) }`, mirroring the preview's `say()`/`mood()`/pointer handler. Speech updates respect the 1.5 s typing throttle (13.7) but event-triggered messages always win (13.10).

### App-side changes (`apps/weekly-log/`, `apps/handover-pack/`)

Each app's `index.html` adds `<link rel="stylesheet" href="../../core/ui/theme.css">` before its own `style.css` link. Each `ui.js` shrinks to:

```js
import { createStoryController } from '../../core/index.js';
import { questions } from './questions.js';

createStoryController(document.getElementById('app'), {
  appId: 'weekly-log',           // or 'handover-pack'
  sessionId: 'wbg_wl_story',     // fixed id, one story session per app (mirrors HP's existing fixed-id pattern)
  questions,                      // existing 4-question config, unchanged text
  accent: 'orange',               // or 'purple'
  sampleAnswers: [...],           // the four sample sentences from requirements.md / story-preview
});
```

This satisfies 2.1/2.2 (exactly three inputs plus appId) and 2.5 (only `../../core/index.js` imported). `questions.js` in each app is unchanged (still exports the existing 4-question array with existing text, per the "Existing question configs" assumption).

**Open point:** Weekly Log currently supports multiple sessions (one per ISO week) with history and JSON export of *all* completed sessions; Handover Pack uses one fixed session. Requirement 2 describes a single story-flow per app load. This design keeps Weekly Log's existing multi-session/export machinery in `ui.js` reachable from the Gate_Test "Start over"/export actions (satisfying 12.5, 12.9) by having the app's thin wrapper still own the export button's click handler (calling `assembleSummary`/`getAllSessionIds` directly, not through `story.js`), while `story.js` owns only the six-page navigation and Vowkeeper/gate/score UI. This keeps `story.js` app-agnostic while not deleting Weekly Log's existing history feature.

## Data Models

```text
StoryState (in-memory, held by story.js per controller instance; not persisted directly)
  appId: string
  sessionId: string
  answers: string[4]            // mirrors handle.responses; chapters 1-4
  resolvedVows: ResolvedVow[]   // loaded from storage, appended to as the user resolves
  currentPage: 0-5              // Sealed_Gate..Gate_Test
  vowkeeper: { visible: bool, vowText: string|null, mode: 'typing'|'block', hideTimer: number|null }
  celebrated: boolean           // true once the open-gate celebration has played, for 8.9

ResolvedVow (persisted; the array is the full stored value)
  { text: string, resolution: 'kept' | 'released' }

GateResult (returned by getGateStatus; not persisted)
  { open: boolean, reasons: string[] }

GhostScore
  integer, 0-100 inclusive
```

**Storage keys (new):**

- `wbg_{appId}_{sessionId}_vows` — JSON array of `ResolvedVow`. This is the *only* new key the feature introduces. No existing key (`_{questionIndex}`, `_complete`, `_resolved`, `_glossary`) changes name or format.

**Why vows are stored separately from answers/resolved-gaps:** requirement 10.9 requires haunted spots and vows to be two independent lists — resolving one must not change the other's status. Reusing `_resolved` (which already stores resolved gap *indices*, not text) for vow text would conflate two different identity schemes (index-based vs. text-based) and risk collisions; a dedicated key keeps `readResolvedGaps`/`writeResolvedGaps` in `store.js` completely untouched, satisfying requirement 18.8.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Properties below cover the three new pure modules (`vows.js`, `gateStatus.js`, `ghostScore.js`), which are the parts of this feature suited to property-based testing (pure functions, large input space, clear invariants). The DOM-facing controller (`story.js`) and the visual effects (`effects.js`, `mascot.js`) are covered by unit and Playwright-style example tests instead (see Testing Strategy) because their correctness is about timing, DOM state, and visual behavior, not a "for all inputs" relationship.

### Property 1: Vow detection scope, order, and dedup

For all arrays of four answer strings, the Sentences returned by `detectVows` are exactly those Sentences in answers[0..2] (never answer[3] or beyond) that match the Vow_Rules and are not already in `resolvedVows` (by trimmed exact text), ordered first by answer index (0, then 1, then 2) and then by position within the answer, with no Sentence text appearing twice.

**Validates: Requirements 3.1, 3.2**

### Property 2: Vow keyword matching is case-insensitive and word-bounded

For all casings of the keyword set ("I will", "I'll"/"I’ll", "we will", "promise", "promised", "vow", "vowed", "by <weekday>", "by tomorrow") embedded in a randomly generated surrounding sentence, `isVow` returns true; for all sentences built only from near-miss words that merely contain a keyword as a substring ("willing", "provow", "promises", "unvowed") with no actual keyword present, `isVow` returns false.

**Validates: Requirements 3.3, 3.6**

### Property 3: Vow detection never throws and tolerates malformed input

For any value used in place of the answers array (undefined, a non-array, an array shorter than 3 entries) and for any array of four answer slots where some slots are replaced with empty string, whitespace-only string, `null`, `undefined`, or a non-string value, `detectVows` does not throw, treats every malformed/empty slot as contributing zero Sentences, and returns an array containing only Sentences from the remaining valid slots.

**Validates: Requirements 3.7, 3.8**

### Property 4: Vow detection is idempotent and does not mutate its inputs

For any answers array and any resolvedVows array, calling `detectVows(answers, resolvedVows)` twice in a row returns deeply equal arrays both times, and the `answers` and `resolvedVows` arguments are structurally unchanged after both calls.

**Validates: Requirements 3.9**

### Property 5: Resolving a vow removes it from every later unresolved read

For any answers array, any Sentence `v` that `detectVows` would otherwise return as unresolved, and either resolution outcome (`kept` or `released`), calling `resolveVow` to record `v` with that outcome and then calling `detectVows` again with the updated resolved list never includes `v`'s text in the result, regardless of which outcome was chosen.

**Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.6**

### Property 6: Resolved-vows storage round-trips

For any array of valid `ResolvedVow` records (`{ text, resolution }` with `resolution` in `{'kept','released'}`) and any appId/sessionId pair, calling `writeResolvedVows(appId, sessionId, records)` and then `readResolvedVows(appId, sessionId)` returns an array deeply equal to `records`, including the same text values, the same resolution values, and the same order.

**Validates: Requirements 4.5, 4.7**

### Property 7: Corrupt or missing stored vows never throw and are not silently erased

For any string placed directly at the `wbg_{appId}_{sessionId}_vows` storage key that is not valid JSON, or is valid JSON but not an array of well-formed `ResolvedVow` records, calling `readResolvedVows(appId, sessionId)` returns an empty array without throwing, and the raw stored value at that key is unchanged immediately after the read.

**Validates: Requirements 4.8**

### Property 8: Resolved vows are isolated per appId

For any two distinct appIds A and B and the same sessionId, writing a non-empty `ResolvedVow` list under A and then reading under B returns an array that contains none of the records written under A.

**Validates: Requirements 4.9**

### Property 9: Re-resolving a vow keeps exactly one record with the latest outcome

For any resolved-vows array and any vow text (after trimming) resolved twice in sequence with `resolveVow`, regardless of whether the two outcomes are the same or different, the resulting array contains exactly one record for that trimmed text, and that record's resolution equals the second call's outcome.

**Validates: Requirements 4.11**

### Property 10: Storage write failures are reported, not thrown

For any `ResolvedVow` array and any storage backend that throws when written to, `writeResolvedVows` does not throw, returns a result indicating failure, and the caller-supplied array of records remains usable in memory for the rest of the page session.

**Validates: Requirements 4.13**

### Property 11: Gate opens if and only if all four answers are filled and no vow is unresolved

For all arrays of up to six answer values (including missing, `null`, `undefined`, non-string, empty, and whitespace-only entries, where only indices 0–3 are considered and a missing index counts as empty) and all values standing in for the unresolved-vows list (including missing, `null`, `undefined`, a non-array, or an array of strings), `getGateStatus(answers, unresolvedVows).open` is `true` if and only if every one of answers[0..3] is non-empty after trimming and the unresolved-vows list (treated as empty when malformed) has zero entries.

**Validates: Requirements 7.2, 7.6, 7.7, 7.8**

### Property 12: Gate reasons exactly reflect what is missing, in the required order

For all answers and unresolvedVows inputs as in Property 11, when `open` is `false`, `reasons.length` equals the number of empty answers (0–3) plus the number of unresolved vows; the first segment of `reasons` lists the empty answers' chapter numbers (1–4) in ascending order with no omissions or repeats, followed by one reason per unresolved vow containing that vow's full text in the order given; when `open` is `true`, `reasons` is an empty array.

**Validates: Requirements 7.1, 7.3, 7.4**

### Property 13: Gate status is deterministic and does not mutate its inputs

For any answers array and unresolvedVows array, calling `getGateStatus` twice with the same arguments returns deeply equal results both times, and neither input array is mutated by either call.

**Validates: Requirements 7.5**

### Property 14: Ghost Score is always a valid integer in range

For all values supplied for the answers, glossary count, unresolved-spots count and unresolved-vows count, and for a missing or non-object input — including negative numbers, non-integer numbers, `NaN`, `Infinity`, `-Infinity`, `null`, `undefined`, strings, and plain objects — `getGhostScore` returns an integer between 0 and 100 inclusive and never throws.

**Validates: Requirements 9.1, 9.2, 9.5**

### Property 15: Ghost Score follows the 7-check formula

For all well-formed inputs (`answers` an array, the three counts non-negative finite integers), `getGhostScore` equals `round(missingChecks / 7 * 100)`. `missingChecks` counts: each of answers 1 to 4 that is empty, plus 1 if `glossaryCount` is 0, plus 1 if `unresolvedSpots` > 0 or no answer is filled, plus 1 if `unresolvedVows` > 0 or no answer is filled. An empty session scores 100 and a complete session scores 0.

**Validates: Requirements 9.3**

### Property 16: Ghost Score is deterministic

For any input, calling `getGhostScore` twice with the same argument returns the same integer both times.

**Validates: Requirements 9.6**

## Error Handling

- **Storage failures (vows, answers, resolved gaps).** `vows.js`'s `writeResolvedVows` never throws; it catches the underlying `localStorage.setItem` error and returns `{ ok: false, error }`. `story.js` surfaces this through the same visible-message pattern the apps already use for `submitResponse` failures (requirement 1.13) and `resolveGapItem` failures (requirement 10.8) — a short text message on the current page, with the in-memory state left intact so the user's choice is not silently lost (requirement 4.13).
- **Corrupt stored vows.** `readResolvedVows` treats any JSON-parse failure or shape mismatch as "no resolved vows" and returns `[]` without deleting the bad value, mirroring the existing `readResolvedGaps`/`readGlossary` pattern in `store.js`.
- **Malformed inputs to pure modules.** `detectVows`, `getGateStatus`, and `getGhostScore` all normalize bad input (wrong type, missing, out-of-range) to a safe default (empty/zero) rather than throwing, so a bug in the caller degrades to "nothing detected / gate stays shut / score 100" instead of crashing the page — consistent with `gapDetector.js`'s existing defensive style.
- **Invalid app configuration.** If an app passes a missing/empty `appId` or a question config that is not exactly 4 entries, `createStoryController` surfaces the existing `initSession`/`validateConfig` thrown error as a visible error message and does not call any storage-writing function first (requirement 2.12) — it validates config before ever touching `localStorage`.
- **Effects helpers with no DOM or a detached target.** Every `effects.js` helper checks its target argument and the presence of `document` before doing anything, returning silently otherwise (requirement 14.3–14.5), so `story.js` never needs to guard calls into `effects.js`.

## Testing Strategy

**Unit tests** (`core/tests/vows.test.js`, `core/tests/gateStatus.test.js`, `core/tests/ghostScore.test.js`) cover the concrete examples and edge cases that are not naturally "for all" statements:
- The two example Vows and two example non-Vows from requirement 3.4/3.5 and the steering file.
- One passing case per keyword rule ("I will", "I'll", "we will", "promise", "promised", "vow", "vowed"), "by" + each weekday, "by tomorrow", and one failing "by <non-weekday, non-tomorrow word>" case (requirement 18.5).
- The straight-vs-curly apostrophe variants of "I'll" (requirement 3.6).
- `getGhostScore` examples: empty session = 100, complete session = 0, one answer filled and nothing else = 57, four answers and no glossary = 14, four answers with glossary and one unresolved vow = 14, junk or missing input = 100.
- `getGhostScoreLevel` boundary examples: 0, 20, 21, 60, 61, 100.
- `getGateStatus` with exactly 4 well-formed answers and zero vows (open, empty reasons) as a smoke example.

**Property-based tests** (`core/tests/vows.property.test.js`, `core/tests/gateStatus.property.test.js`, `core/tests/ghostScore.property.test.js`) implement Properties 1–16 above using **fast-check** (already a project devDependency), each configured for a minimum of 100 iterations (`{ numRuns: 100 }`, matching the existing `index.p1.test.js` pattern), each tagged in a comment as:

```js
// Feature: story-flow, Property 5: Resolving a vow removes it from every later unresolved read
```

Property 6 and Property 10 reuse the existing `makeLocalStorageStub()` Proxy pattern from `core/tests/store.property.test.js` / `core/tests/index.p1.test.js` so they run under the `jest-environment-node` config without a real browser.

**App-level and end-to-end tests** (Playwright, extending `e2e/workbook-ghost.spec.js` or a new `e2e/story-flow.spec.js`) cover what the pure-module properties above cannot: page-by-page navigation and slide timing (requirement 1), the Vowkeeper panel appearing/disappearing and blocking chapter-3 exit (requirements 5, 6), haunted-spot flicker/puff and glossary flip cards (requirements 10, 11), the gate's shut-to-open transition and celebration-plays-once behavior (requirement 8), reduced-motion fallbacks (requirement 15), and the summary/export content including vows and the Honesty_Note (requirement 12, 17). These are example-based by nature (specific DOM states, specific timings) rather than property-based, consistent with the existing Playwright suite's style.

**Regression guard.** Per requirement 18.6/18.7, every change to a file in `core/` must be followed by a full run of `node --experimental-vm-modules node_modules/.bin/jest core/tests/ --no-coverage` (the existing `npm test` script), and all 14 existing properties (P1–P14) plus the 16 new properties above must stay green with zero edits to existing assertions.

## Open Decisions

The following points are left for the user to decide before implementation begins. Each is called out explicitly in requirements.md as unresolved; this design does not pick a default.

1. **Ghost Score formula.** The preview formula `round(((missing>0?1:0)+(unresolved spots>0?1:0))/6*100)` cannot exceed 33. Decided in Recorded Answers below.
2. **halloween-ui conflicts with the preview/this spec.** halloween-ui requirement 3.1 requires a page background with relative luminance ≤ 0.10 on every page (effectively dark-only), and requirement 15 requires a Sound_Setting toggle with Web-Audio-generated effect sounds. The story-preview and this spec's `theme.css` instead support both a light and a dark palette (via `prefers-color-scheme` and a `data-theme` override) and have no sound at all. **Decision needed:** whichever spec implements first should get the tie-breaker, or the user should amend one of the two specs so `core/ui/theme.css` doesn't have to satisfy two incompatible background/sound requirements at once. This design follows the preview (light+dark, no sound) and does not implement Sound_Setting or a forced dark palette.
3. **The exports change.** Requirement 12.5/12.6 require Weekly Log's JSON export and Handover Pack's text export to each gain a `vows` section (text + resolution) while leaving their *existing* fields unchanged. halloween-ui requirement 16.1 says every existing `localStorage` key and stored value format must stay unchanged — which this design satisfies, since the export file is not a storage key. **Decision needed:** confirm that "exports" (download-time serialization) are understood to be outside the scope of halloween-ui 16.1's storage-format freeze, so adding a `vows` array/section to the JSON/text export is accepted as compatible with both specs.

### Recorded Answers

Answers given by the user in task 1.1.

1. **Ghost Score formula: 7 checks.** Ghost Score uses 7 checks (four answers filled, at least one glossary term, no unresolved haunted spots, no unresolved vows), score = round(missing checks / 7 * 100), empty session = 100, complete session = 0. To make an empty session score 100, the haunted-spot and vow checks count as met only when at least one answer is filled. Inputs: `getGhostScore({ answers, glossaryCount, unresolvedSpots, unresolvedVows })`. Requirement 9, Properties 14 to 16 and tasks 4.1 to 4.5, 9.3 and 9.4 follow this formula.
2. **halloween-ui conflicts: light and dark theme with no sound** (the preview and this design). No Sound_Setting and no forced dark-only palette. Gates tasks 7.1, 8.1 and 8.2.
3. **Exports change: confirmed.** Adding a `vows` field to the Weekly Log JSON export and a vows section to the Handover Pack text export is outside the halloween-ui 16.1 storage-format freeze. Gates tasks 11.1 and 12.1.
