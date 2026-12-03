# Requirements Document

## Introduction

This feature turns Weekly Log and Handover Pack into a page-by-page haunted story and adds the Vowkeeper. Exactly one page is visible at a time, and pages slide in one after another: (1) sealed gate, (2) Chapter 1, (3) Chapter 2, (4) Chapter 3 with haunted spots and the Vowkeeper, (5) Chapter 4 with glossary flip cards, (6) gate test. The visual and behavioral reference is `.kiro/design-reference/story-preview.html`. The steering files refer to it as `design-reference/story-preview.html`, but the file lives at `.kiro/design-reference/story-preview.html`.

A vow is a sentence in answers 1 to 3 in which the person promises a future action. Promises are the knowledge most easily lost when someone leaves, so the next person must inherit them. Vow detection is plain keyword matching, with no AI, and it can miss or misflag promises. The UI and the write-up must say so.

The feature extends the existing engine and apps. It adds three pure core modules (`core/vows.js`, `core/gateStatus.js`, `core/ghostScore.js`), each with unit tests and property-based tests, and four shared UI files in `core/ui/` (`story.js`, `theme.css`, `effects.js`, `mascot.js`). Each app supplies only its question configuration and accent color: pumpkin orange for Weekly Log, ghostly purple for Handover Pack.

Assumptions and reconciliation:

- **Reconciliation with halloween-ui.** The `halloween-ui` spec (requirements only, not yet implemented) also defines `core/ui/theme.css` and `core/ui/effects.js` (atmosphere, mascot, candles, typewriter, puff, bat celebration, glossary flip cards, haunted spots, reduced motion, accessibility). This spec does not create a second copy. There is one `core/ui/theme.css` and one `core/ui/effects.js`, shared by both specs. Where the two overlap, the halloween-ui requirements for the shared effect behavior apply, and this spec adds the story pages, the Vowkeeper, the gate, and the mascot speech bubble. If halloween-ui is implemented first, this feature extends those files. If this feature is implemented first, halloween-ui builds on them. The visual direction follows the story-preview, and requirements that conflict with the preview are to be resolved by the user before implementation. Candidate conflicts: halloween-ui requires a dark background and a Sound_Setting, while the preview supports light and dark themes and has no sound.
- **Existing question configs.** Weekly Log and Handover Pack each already define four questions in `questions.js`. The story pages map to those four questions in order: question 1 on Chapter 1, question 2 on Chapter 2, question 3 on Chapter 3, question 4 on Chapter 4. Vow detection covers answers 1 to 3 only. Existing question texts are kept.
- **Ghost Score formula.** The Ghost Score uses 7 checks: the four answers are filled, at least one glossary term exists, no unresolved Haunted_Spots, no unresolved vows. Score = round(missing checks / 7 * 100). An empty session scores 100 and a complete session scores 0. The checks for Haunted_Spots and vows count as met only when at least one answer is filled. This replaces the preview formula, which could not exceed 33.
- **Haunted spots.** A haunted spot is a sentence in answers 1 to 4 that matches the existing gap keywords (not done, pending, todo, to do, follow up, waiting on, blocked, tbd). The existing `gapDetector.js` and `store.js` resolved-gap storage are reused where they fit.
- **Storage.** Resolved vows use a new key `wbg_{appId}_{sessionId}_vows`. The existing keys and the existing `getAllSessionIds` behavior are unchanged.
- **Not covered.** Detection of vows in other languages, negations ("I will not"), and past-tense statements is out of scope. Those cases are the known misses and misflags.

## Glossary

- **Story_Flow**: The six-page sequence shown by each app.
- **Story_Controller**: The page controller in `core/ui/story.js`.
- **Page**: One of the six screens of the Story_Flow. The Pages are Sealed_Gate, Chapter_1, Chapter_2, Chapter_3, Chapter_4 and Gate_Test.
- **Sealed_Gate**: Page 1, the opening page with the sealed gate and the knock control.
- **Chapter_1**, **Chapter_2**, **Chapter_3**, **Chapter_4**: Pages 2 to 5. Each shows the question with the same number and one answer input.
- **Gate_Test**: Page 6, which shows whether the gate opens.
- **Answer**: The text stored for one question. Answers are numbered 1 to 4.
- **Vow**: A sentence in answers 1 to 3 that matches the Vow_Rules.
- **Vow_Rules**: The keyword rules. A sentence is a Vow if it contains, case-insensitively, any of "I will", "I'll", "we will", "promise", "promised", "vow", "vowed", or the word "by" followed by a weekday name (Monday to Sunday) or "tomorrow".
- **Sentence**: A run of text between the delimiters `.`, `!`, `?` and line breaks, trimmed, and non-empty.
- **Resolved_Set**: The collection of Sentences already marked kept or released (the Resolved_Vows).
- **Resolved_Vow**: A Vow that the user marked kept or released.
- **Vow_Resolution**: The recorded choice for a Resolved_Vow, either `kept` or `released`.
- **Unresolved_Vow**: A Vow with no Vow_Resolution.
- **Vows_Module**: `core/vows.js`.
- **Gate_Status_Module**: `core/gateStatus.js`.
- **Ghost_Score_Module**: `core/ghostScore.js`.
- **Ghost_Score**: A whole number from 0 to 100 that shows how much knowledge could still vanish.
- **Haunted_Spot**: An unresolved gap sentence shown in Chapter 3 with a flicker.
- **Vowkeeper**: The ghost holding a scroll that peeks down from the top of the page and asks the user to keep or release a Vow.
- **Vowkeeper_Panel**: The dialog the Vowkeeper shows, with a "Keep my vow" control and a "Release it" control.
- **Gate**: The gate graphic. It is shut (cobwebs and guard ghosts) or open.
- **Gate_Result**: The object `{ open, reasons }` returned by the Gate_Status_Module.
- **Mascot**: The cute SVG ghost in `core/ui/mascot.js` whose eyes follow the pointer.
- **Speech_Bubble**: The text bubble next to the Mascot.
- **Theme_Stylesheet**: `core/ui/theme.css`.
- **Effects_Module**: `core/ui/effects.js`.
- **Core_Index**: `core/index.js`, the only module the apps import from.
- **App**: Weekly_Log or Handover_Pack.
- **Weekly_Log**: The app in `apps/weekly-log/`, with the pumpkin orange accent.
- **Handover_Pack**: The app in `apps/handover-pack/`, with the ghostly purple accent.
- **Reduced_Motion_Preference**: The user setting `prefers-reduced-motion: reduce`.
- **Flip_Card**: A glossary entry shown as a card that turns between the term and the meaning.
- **Existing_Tests**: Every unit test, property-based test (P1 to P14) and app test in the repository before this feature.
- **Honesty_Note**: The visible statement that Vow detection is keyword-based and can miss or misflag promises.

## Requirements

### Requirement 1: Page-by-page story flow

**User Story:** As a user, I want the app to walk me through one page at a time, so that I can focus on one question and finish the handover without feeling overwhelmed.

#### Acceptance Criteria

1. THE Story_Controller SHALL present exactly six Pages in this order: Sealed_Gate, Chapter_1, Chapter_2, Chapter_3, Chapter_4, Gate_Test.
2. THE Story_Controller SHALL display exactly one Page at a time and SHALL hide the other five Pages from sighted users and from assistive technology.
3. WHEN the user moves to a different Page, THE Story_Controller SHALL slide the new Page in over a duration of 600 ms or less, from the right when moving forward and from the left when moving back.
4. WHERE the user's system has the prefers-reduced-motion setting enabled, THE Story_Controller SHALL show the new Page without any sliding animation, so that the new Page is visible within 100 ms of the user's action.
5. WHEN the user activates the knock control on the Sealed_Gate, THE Story_Controller SHALL show Chapter_1.
6. WHEN the user activates the next control on Chapter_1, Chapter_2, Chapter_3 or Chapter_4, THE Story_Controller SHALL show the following Page in the order defined in criterion 1.
7. WHEN the user activates the back control on Chapter_1, Chapter_2, Chapter_3 or Chapter_4, THE Story_Controller SHALL show the preceding Page and SHALL keep every entered Answer unchanged.
8. WHEN a chapter Page is shown, THE Story_Controller SHALL move keyboard focus to the answer input of that Page within 1000 ms.
9. WHEN a Page is shown, THE Story_Controller SHALL replace the text of the Speech_Bubble with the caption defined for that Page.
10. THE Story_Controller SHALL show exactly four progress candles, one per Answer, and SHALL light a candle if and only if its Answer contains at least one non-whitespace character.
11. WHEN the Answer in an answer input changes, THE Story_Controller SHALL save that Answer through the existing core submit function, using the App's existing session and storage keys, within 500 ms of the change.
12. IF a session has at least one stored Answer when the App loads, THEN THE Story_Controller SHALL show the Sealed_Gate first and SHALL fill each answer input with its stored Answer.
13. IF saving an Answer through the core submit function fails, THEN THE Story_Controller SHALL keep the typed text in the answer input and SHALL show a visible message on the current Page stating that the Answer was not saved.

### Requirement 2: Per-app configuration and shared look

**User Story:** As a developer, I want each app to supply only its questions and accent color, so that both apps share one story engine and look.

#### Acceptance Criteria

1. THE Weekly_Log SHALL supply to the Story_Controller exactly three Story_Flow inputs: its appId, its question configuration (exactly 4 questions, each with `id`, `text` and `required`), and the pumpkin orange accent, and SHALL contain no other Story_Flow logic (no page navigation, vow detection, gate evaluation, scoring or effects code).
2. THE Handover_Pack SHALL supply to the Story_Controller exactly three Story_Flow inputs: its appId, its question configuration (exactly 4 questions, each with `id`, `text` and `required`), and the ghostly purple accent, and SHALL contain no other Story_Flow logic (no page navigation, vow detection, gate evaluation, scoring or effects code).
3. THE Theme_Stylesheet SHALL contain all shared Story_Flow styling (page layout, page slide transitions, ghosts, cobwebs, flip cards, Vowkeeper), and each App's `style.css` SHALL set only accent CSS variables and App-specific layout rules, with zero rules duplicating a selector defined in the Theme_Stylesheet.
4. THE Core_Index SHALL re-export every public function of the Vows_Module, the Gate_Status_Module, the Ghost_Score_Module, the Story_Controller, the Effects_Module and the Mascot module, so that each of those functions is importable from `core/index.js` by name.
5. THE App SHALL import only from `../../core/index.js` and its own files, using relative paths, with zero bare specifiers, zero absolute paths, and zero imports of individual core modules or of the other App's folder.
6. THE Theme_Stylesheet, the Effects_Module, the Mascot module and the Story_Controller SHALL contain zero appId string literals (such as `'weekly-log'` or `'handover-pack'`) and zero `localStorage` references.
7. THE Theme_Stylesheet SHALL be linked from each App's `index.html` through a relative `<link rel="stylesheet">` element, and the page SHALL load it with no failed request when served by a static server.
8. THE Story_Flow SHALL use plain CSS and vanilla JavaScript ES modules, with no build step, no external library, no external font, and zero network requests to any origin other than the one serving the App.
9. WHEN the App's `index.html` is served by a static server, THE App SHALL load and complete the Story_Flow with the other App's folder absent, and with zero failed module or stylesheet requests.
10. WHERE a user opts in on the Sealed_Gate, THE Story_Controller SHALL fill all 4 answer inputs with the sample story defined for that App.
11. IF the user does not opt in on the Sealed_Gate, THEN THE Story_Controller SHALL leave all 4 answer inputs empty, and the opt-in control SHALL be unchecked by default.
12. IF the App supplies an appId that is missing or an empty string, or a question configuration that is not exactly 4 questions, THEN THE Story_Controller SHALL refuse to start the Story_Flow, display an error message identifying the invalid input, and write nothing to `localStorage`.

### Requirement 3: Vow detection

**User Story:** As a person handing over work, I want promises in my answers found automatically, so that the next person inherits them.

#### Acceptance Criteria

1. WHEN the Vows_Module receives a list of answers, THE Vows_Module SHALL split answers 1 to 3 into Sentences and SHALL return an array containing each Sentence that matches the Vow_Rules, ordered by answer number (1 to 3) and then by position within the answer, with each Sentence text appearing at most once (exact string comparison after trimming, so the first occurrence is kept).
2. THE Vows_Module SHALL ignore the text of answer 4 and of any answer after the third, so that a Sentence matching the Vow_Rules in those answers is never returned.
3. THE Vows_Module SHALL match the Vow_Rules keywords case-insensitively and on word boundaries, so that "I WILL" and "i will" match, while "willing", "provow" and "promises" do not match as keywords. The keywords "promise", "promised", "vow" and "vowed" are matched as whole words, each listed form separately.
4. THE Vows_Module SHALL treat "I promised Meena the totals by Friday." and "I will send the handover notes by Monday." as Vows.
5. THE Vows_Module SHALL treat "Bank file upload is pending." and "Sent the totals yesterday." as not Vows.
6. THE Vows_Module SHALL match "I'll" written with either the straight apostrophe (U+0027) or the curly apostrophe (U+2019).
7. IF an answer is an empty string, a whitespace-only string, undefined, null, or any value that is not a string, THEN THE Vows_Module SHALL treat that answer as containing zero Sentences, SHALL continue processing the remaining answers, and SHALL NOT throw an error.
8. IF the list of answers is itself missing, not an array, or has fewer than three entries, THEN THE Vows_Module SHALL process only the entries that exist and SHALL return an empty array when none of them contain a Vow, without throwing an error.
9. WHEN the Vows_Module detects Vows twice from the same answers and the same resolved set, THE Vows_Module SHALL return deeply equal results both times (detection is idempotent) and SHALL NOT modify the answers or the resolved set passed in.
10. THE Vows_Module SHALL perform detection as a pure function of its inputs, with no DOM access and no `localStorage` access.

Weekday names in the Vow_Rules are full names only, Monday to Sunday.

### Requirement 4: Vow resolution and storage

**User Story:** As a person handing over work, I want to keep or release each promise explicitly, so that nothing is dropped by accident.

#### Acceptance Criteria

1. WHEN the user chooses "Keep my vow" for a Vow, THE Vows_Module SHALL record that Vow as a Resolved_Vow with Vow_Resolution `kept` and SHALL include it in the list of Resolved_Vows returned by the next read, within the same synchronous call sequence.
2. WHEN the user chooses "Release it" for a Vow, THE Vows_Module SHALL record that Vow as a Resolved_Vow with Vow_Resolution `released`, as an explicit choice by the user.
3. WHILE a Vow has no recorded user choice, THE Vows_Module SHALL keep that Vow unresolved and SHALL NOT assign it any Vow_Resolution, including on timeout, on page leave, or on session load.
4. THE Vows_Module SHALL exclude every Resolved_Vow from the list of unresolved Vows it returns, so that a Resolved_Vow is never listed again, whether the Resolved_Vow was resolved as `kept` or as `released`.
5. WHEN a Resolved_Vow is recorded, THE Vows_Module SHALL save the full list of Resolved_Vows in `localStorage` under the key `wbg_{appId}_{sessionId}_vows`, where appId and sessionId are passed in by the caller and neither is hardcoded in `core/`.
6. WHEN a session is loaded, THE Vows_Module SHALL read the saved Resolved_Vows for that appId and sessionId and SHALL exclude every Vow whose text matches a saved Resolved_Vow from the unresolved list.
7. FOR ALL lists of Resolved_Vows, writing them to storage and then reading them back SHALL produce a list with the same records, the same Vow text and Vow_Resolution values, and the same order (round-trip property).
8. IF the stored value under the vows key is missing, is not valid JSON, or is not a list of records that each have Vow text and a Vow_Resolution of `kept` or `released`, THEN THE Vows_Module SHALL return an empty list of Resolved_Vows, SHALL NOT throw an error, and SHALL NOT delete or overwrite the stored value until the next Resolved_Vow is recorded.
9. THE Vows_Module SHALL read and write only the vows key built from the caller's own appId, so that Weekly_Log and Handover_Pack never read or overwrite each other's vows.
10. THE Vows_Module SHALL NOT rename, remove, or change the value format of any `localStorage` key that existed before the Vowkeeper feature was added.
11. WHEN a Vow whose text matches an existing Resolved_Vow (after trimming leading and trailing whitespace) is resolved again, THE Vows_Module SHALL keep exactly one record for that text, with the most recent Vow_Resolution.
12. WHEN the user edits a Resolved_Vow Sentence so that its trimmed text differs from every Resolved_Vow text, THE Vows_Module SHALL treat the edited Sentence as a new, unresolved Vow and SHALL keep the original Resolved_Vow record unchanged.
13. IF writing to `localStorage` fails (for example, storage is full or unavailable), THEN THE Vows_Module SHALL keep the Resolved_Vow in memory for the current page session, SHALL NOT throw an error, and SHALL report the failure to the caller so the UI can tell the user the choice was not saved.

### Requirement 5: The Vowkeeper peeks while typing

**User Story:** As a user typing an answer, I want the Vowkeeper to notice a new promise as I write it, so that I decide on it right away.

#### Acceptance Criteria

1. WHEN a new Unresolved_Vow is detected while the user types in the answer input of Chapter_1, Chapter_2 or Chapter_3, THE Vowkeeper SHALL peek down from the top of the page and show the Vowkeeper_Panel with the Vow text, a "Keep my vow" control and a "Release it" control within 500 milliseconds of the keystroke that completed the Vow sentence.
2. IF the typing detects no new Unresolved_Vow, THEN THE Vowkeeper SHALL keep the Vowkeeper_Panel hidden and SHALL NOT change the visibility of a Vowkeeper_Panel that is already shown.
3. WHILE the Vowkeeper_Panel was shown by typing and the user has not chosen "Keep my vow" or "Release it", THE Vowkeeper SHALL hide the Vowkeeper_Panel after 5 seconds measured from the moment it was shown, and SHALL leave the Vow unresolved.
4. THE Vowkeeper_Panel SHALL be a dialog with the accessible name "The Vowkeeper", and the "Keep my vow" and "Release it" controls SHALL be reachable with the Tab key and operable with the Enter key and the Space key.
5. WHEN the Vowkeeper_Panel is shown, THE Story_Controller SHALL place the Vow text and the prompt to keep or release it into a region with `aria-live="polite"` within 500 milliseconds of the Vowkeeper_Panel being shown.
6. WHILE the Vowkeeper_Panel is shown by typing, THE Vowkeeper_Panel SHALL leave keyboard focus on the answer input, and the text typed by the user SHALL continue to be entered in the answer input without loss of characters.
7. WHILE the Vowkeeper_Panel is shown, THE Vowkeeper_Panel SHALL display the Honesty_Note stating that Vow detection is keyword-based and can miss or misflag promises.
8. WHEN the user activates "Keep my vow" or "Release it" on the Vowkeeper_Panel, THE Vowkeeper SHALL hide the Vowkeeper_Panel within 500 milliseconds, SHALL cancel the 5-second hide timer, and SHALL mark the Vow as kept or released respectively.
9. IF the Vowkeeper_Panel is shown by typing and a further new Unresolved_Vow is detected before the user has chosen, THEN THE Vowkeeper SHALL show the text of the most recently detected Vow, SHALL restart the 5-second hide timer, and SHALL leave all earlier Unresolved_Vows unresolved.

### Requirement 6: Leaving Chapter 3 is blocked while a vow is unresolved

**User Story:** As a person handing over work, I want to be stopped from leaving Chapter 3 with an open promise, so that the promise is not forgotten.

#### Acceptance Criteria

1. IF the user activates the next control on Chapter_3 while at least one Unresolved_Vow exists in answers 1 to 3, THEN THE Story_Controller SHALL keep Chapter_3 displayed, SHALL NOT change the current page, and THE Vowkeeper SHALL peek again within 500 ms showing the first Unresolved_Vow, where "first" means the earliest in answer order (answer 1, then 2, then 3) and, within one answer, the earliest in sentence order.
2. IF the user activates the next control on Chapter_3 while at least one Unresolved_Vow exists, THEN THE Story_Controller SHALL update the Speech_Bubble within 500 ms to text telling the user to choose "Keep my vow" or "Release it" before leaving.
3. WHEN the user chooses "Keep my vow" or "Release it" in a Vowkeeper_Panel opened by the block, THE Vowkeeper SHALL mark that vow as resolved with the chosen outcome and, within 500 ms, show the next Unresolved_Vow in the same order as criterion 1.
4. WHEN the user chooses "Keep my vow" or "Release it" in a Vowkeeper_Panel opened by the block and no Unresolved_Vow remains, THE Vowkeeper SHALL hide the Vowkeeper_Panel within 500 ms.
5. WHEN the last Unresolved_Vow is resolved, THE Story_Controller SHALL enable the next control on Chapter_3 so that activating it moves the user to Chapter_4.
6. WHILE the Vowkeeper_Panel was opened by the block, THE Vowkeeper SHALL keep the Vowkeeper_Panel shown until the user chooses "Keep my vow" or "Release it", and SHALL NOT hide it on a timer, including when the user has prefers-reduced-motion enabled.
7. WHEN the Vowkeeper_Panel is opened by the block, THE Story_Controller SHALL move keyboard focus to the first interactive control inside the Vowkeeper_Panel within 500 ms.
8. WHEN the user activates the back control on Chapter_3, THE Story_Controller SHALL display Chapter_2 even when an Unresolved_Vow exists, SHALL hide any open Vowkeeper_Panel, and SHALL keep every Unresolved_Vow unresolved.
9. WHEN the user chooses "Keep my vow" or "Release it", THE Story_Controller SHALL, within 500 ms, update the Speech_Bubble and refresh the Haunted_Spot list, the progress candles, and the gate display.
10. IF the user edits answers 1 to 3 while the Vowkeeper_Panel opened by the block is shown, THEN THE Vowkeeper SHALL keep the Vowkeeper_Panel shown until the user chooses, and SHALL update it to show the first Unresolved_Vow, or hide it if none remain after the edit.

### Requirement 7: Gate status

**User Story:** As a user, I want one clear answer on whether the gate can open, so that I know exactly what is left to do.

#### Acceptance Criteria

1. WHEN the Gate_Status_Module receives an array of answers (indexed 0 to 3 for chapters 1 to 4) and an array of Unresolved_Vows, THE Gate_Status_Module SHALL return a Gate_Result `{ open, reasons }` where `open` is a boolean and `reasons` is an array of strings.
2. THE Gate_Status_Module SHALL set `open` to true if and only if all four answers are non-empty after trimming whitespace and the Unresolved_Vows array contains 0 entries.
3. IF `open` is false, THEN THE Gate_Status_Module SHALL return exactly one reason per empty answer, containing that answer's chapter number (1 to 4), and exactly one reason per Unresolved_Vow, containing that Vow's full text. The reasons for empty answers SHALL come first, in chapter order, followed by the reasons for Unresolved_Vows in the order received.
4. WHEN `open` is true, THE Gate_Status_Module SHALL return an empty `reasons` array (length 0).
5. WHEN the same inputs are passed twice, THE Gate_Status_Module SHALL return deeply equal Gate_Results. THE Gate_Status_Module SHALL NOT modify its input arrays, access the DOM, or access `localStorage`.
6. IF an answer is missing, `null`, `undefined`, or not a string, THEN THE Gate_Status_Module SHALL treat it as an empty answer and SHALL NOT throw an error.
7. IF fewer than four answers are passed, THEN THE Gate_Status_Module SHALL treat each absent answer as an empty answer. IF more than four answers are passed, THEN THE Gate_Status_Module SHALL ignore every answer after the fourth.
8. IF the list of Unresolved_Vows is missing, `null`, `undefined`, or not an array, THEN THE Gate_Status_Module SHALL treat it as an empty list and SHALL NOT throw an error.
9. THE Gate_Status_Module SHALL NOT use Haunted_Spots or the Ghost_Score to decide whether `open` is true.

### Requirement 8: Gate test page

**User Story:** As a user, I want a final test where the gate either opens or stays shut, so that I see whether my handover is complete.

#### Acceptance Criteria

1. WHEN the Gate_Test is shown, THE Story_Controller SHALL call the Gate_Status_Module with the current answers (answers 1 to 4) and the current Unresolved_Vows and SHALL display the returned Gate_Result within 100 ms of the Gate_Test becoming visible.
2. WHILE `open` is false, THE Gate SHALL stay shut, with cobwebs on the doors and the guard ghosts in place.
3. WHILE `open` is false, THE Gate_Test SHALL list every reason returned in the Gate_Result, one list item per reason, with no reason omitted and no reason repeated.
4. WHILE `open` is false, THE Gate_Test SHALL show, for each reason about an empty answer, a control that takes the user back to the chapter containing that answer, and WHEN the user activates the control, THE Story_Controller SHALL display that chapter with the user's existing answers and resolved vows unchanged.
5. WHILE `open` is false and at least one Unresolved_Vow exists, THE Vowkeeper SHALL peek on the Gate_Test with the first Unresolved_Vow, where "first" means the earliest in the order the vows appear in answers 1 to 3.
6. WHEN `open` becomes true, THE Gate SHALL open, the cobwebs SHALL be removed, the guard ghosts SHALL leave, and THE Story_Controller SHALL reveal the final result, which includes the summary listing each vow as kept or released.
7. WHEN the user resolves the last Unresolved_Vow while the Gate_Test is displayed, THE Story_Controller SHALL recompute the Gate_Result without a page reload and SHALL update the Gate, the list of reasons and the Vowkeeper within 100 ms.
8. WHEN the Gate changes from shut to open, THE Story_Controller SHALL show the celebration (bats and ghost burst) exactly once for that change.
9. WHILE the Gate stays open, THE Story_Controller SHALL NOT repeat the celebration.
10. WHERE the user has set prefers-reduced-motion, THE Story_Controller SHALL show the Gate state changes and the celebration as a static end state with no motion.
11. THE Gate_Test SHALL expose the Gate_Result to assistive technology as text (the headline and the list of reasons), independent of the Gate graphic, and SHALL announce a change in the Gate_Result through a live region.

### Requirement 9: Ghost Score

**User Story:** As a user, I want a score of how much knowledge could still vanish, so that I can see how complete my handover is.

#### Acceptance Criteria

1. WHEN the Ghost_Score_Module receives the four answers, the number of glossary terms, the number of unresolved Haunted_Spots and the number of unresolved vows, THE Ghost_Score_Module SHALL return a Ghost_Score as an integer.
2. THE Ghost_Score_Module SHALL return a Ghost_Score from 0 to 100 inclusive for every input.
3. THE Ghost_Score_Module SHALL count the checks that are not met out of 7: each of answers 1 to 4 that is empty, no glossary term, an unresolved Haunted_Spot or no answer filled, and an unresolved vow or no answer filled. THE Ghost_Score_Module SHALL compute the Ghost_Score as `round(missing checks / 7 * 100)`.
4. WHEN no answer is filled, THE Ghost_Score_Module SHALL return 100. WHEN all four answers are filled, at least one glossary term exists, and there are no unresolved Haunted_Spots and no unresolved vows, THE Ghost_Score_Module SHALL return 0.
5. IF a count is negative, not a number, `NaN`, `undefined`, `null` or infinite, THEN THE Ghost_Score_Module SHALL treat that count as 0. IF an answer is not a string or is whitespace-only, THEN THE Ghost_Score_Module SHALL treat it as empty. IF the whole input is missing or not an object, THEN THE Ghost_Score_Module SHALL treat it as an empty session. In every such case THE Ghost_Score_Module SHALL return a Ghost_Score, and SHALL NOT throw an error.
6. WHEN the same inputs are passed twice, THE Ghost_Score_Module SHALL return the same Ghost_Score. THE Ghost_Score_Module SHALL have no DOM access and no `localStorage` access.
7. WHEN the gate is open, THE Story_Controller SHALL display the Ghost_Score as a number together with one level text on the Gate_Test page. THE Story_Controller SHALL use one fixed level text for each band: 0 to 20, 21 to 60, and 61 to 100.
8. WHILE the gate is shut, THE Story_Controller SHALL NOT display the Ghost_Score or its level text.
9. WHEN the Gate_Test is shown with the gate open and the user has not chosen reduced motion, THE Story_Controller SHALL count the displayed number down from 100 to the Ghost_Score in 2 seconds or less, and SHALL show the final Ghost_Score and level text when the count ends.
10. WHEN the Gate_Test is shown with the gate open and the user has chosen reduced motion, THE Story_Controller SHALL display the final Ghost_Score and level text immediately, without a count-down.

### Requirement 10: Haunted spots in Chapter 3

**User Story:** As a user, I want unfinished items listed as haunted spots that I can clear, so that open work is visible to the next person.

#### Acceptance Criteria

1. WHILE Chapter_3 is displayed, THE Story_Controller SHALL list each unresolved gap Sentence as a Haunted_Spot, using the existing gap keywords, with a flicker animation that repeats for as long as the Haunted_Spot is listed.
2. WHEN the user activates the "Resolve" control of a Haunted_Spot, THE Story_Controller SHALL mark that Haunted_Spot resolved, play a puff animation over it for 600 milliseconds or less, and remove it from the list when the puff animation ends.
3. WHILE the list contains zero Haunted_Spots, THE Story_Controller SHALL show the text "No haunted spots right now."
4. WHEN a session is loaded, THE Story_Controller SHALL omit from the list every Haunted_Spot that was stored as resolved.
5. WHERE the user has enabled the prefers-reduced-motion setting, THE Story_Controller SHALL show no flicker animation and no puff animation, and SHALL remove a resolved Haunted_Spot from the list immediately upon activation of its "Resolve" control.
6. THE Story_Controller SHALL give the "Resolve" control of each Haunted_Spot an accessible name that includes the full text of that Haunted_Spot, and SHALL make the control operable with the Enter key and the Space key.
7. WHEN a Haunted_Spot is marked resolved, THE Story_Controller SHALL save it through the existing core resolved-gap storage, with no change to its localStorage key or stored format.
8. IF saving a resolved Haunted_Spot to storage fails, THEN THE Story_Controller SHALL keep the Haunted_Spot removed from the list for the current page view and SHALL show a message indicating that the resolution was not saved.
9. THE Story_Controller SHALL keep Vows and Haunted_Spots as two separate lists, and resolving a Haunted_Spot SHALL leave the status of every Vow unchanged.

### Requirement 11: Chapter 4 glossary flip cards

**User Story:** As a user, I want my secret terms shown as flip cards, so that I can check that each term has a meaning.

#### Acceptance Criteria

1. WHILE Chapter_4 is displayed, THE Story_Controller SHALL show exactly one Flip_Card for each glossary entry found in answer 4, using the existing core glossary functions. A glossary entry is a single line of the form `term = meaning`, where both the term and the meaning contain at least 1 non-whitespace character after trimming.
2. THE Flip_Card SHALL show the term on its front face and the meaning on its back face. A Flip_Card SHALL show only one face at a time, and SHALL start with the front face shown.
3. WHEN the user clicks a Flip_Card, THE Flip_Card SHALL turn to the other face, and the turn animation SHALL complete in 700 ms or less.
4. WHERE the user has enabled prefers-reduced-motion, THE Flip_Card SHALL switch to the other face with no animation, within 100 ms of the click or key press.
5. WHEN a Flip_Card has keyboard focus and the user presses Enter or Space, THE Flip_Card SHALL turn to the other face, and the page SHALL NOT scroll when Space is pressed.
6. THE Flip_Card SHALL be a focusable control with `aria-pressed` set to "true" while the back face is shown and "false" while the front face is shown. Its accessible name SHALL include both the term and the meaning.
7. WHEN a new glossary entry appears while the user types in Chapter_4, THE Story_Controller SHALL animate the new Flip_Card into the list. THE Story_Controller SHALL NOT replay that animation for entries already shown, and SHALL NOT reset the face of any Flip_Card already shown, unless that entry's term or meaning text changed.
8. WHILE answer 4 contains no glossary entries, THE Story_Controller SHALL show the hint "Add terms as “term = meaning”." and SHALL show zero Flip_Cards.
9. WHEN the Story_Controller evaluates the glossary for the session, THE Story_Controller SHALL pass the number of glossary entries to the Ghost_Score_Module as the glossary count.

### Requirement 12: Final page, summary and exports

**User Story:** As a user, I want a final summary that includes my vows and keeps the exports I already have, so that the next person gets everything in one place.

#### Acceptance Criteria

1. WHEN the gate opens, THE Gate_Test SHALL display the summary within 500 ms, containing every question with its Answer (an unanswered optional question shows an empty-answer marker), the list of Haunted_Spots still open, and the Ghost_Score.
2. THE summary SHALL list each Vow on its own line, showing the full Vow text and its Vow_Resolution as exactly "kept" or "released", in the order the Vows were detected.
3. IF the session has zero Vows, THEN THE summary SHALL show a vows section containing a statement that no vows were found, and SHALL NOT show an empty list.
4. THE summary SHALL display the Honesty_Note, stating that Vow detection is keyword-based and can miss or misflag promises, whenever the summary is displayed, whether or not Vows exist.
5. WHERE the App is Weekly_Log, THE Gate_Test SHALL keep the existing ISO-week log and the existing JSON export with their current localStorage keys and existing fields unchanged, and THE JSON export SHALL add each Vow with its text and Vow_Resolution.
6. WHERE the App is Handover_Pack, THE Gate_Test SHALL keep the existing text export with its current content unchanged, and THE text export SHALL add each Vow with its Vow_Resolution, and the Honesty_Note, or the no-vows statement when the session has zero Vows.
7. WHEN the user activates the copy control, THE Gate_Test SHALL write the full summary text, including the Vows and the Honesty_Note, to the clipboard and SHALL show a confirmation that the copy succeeded.
8. IF writing to the clipboard fails or the clipboard is unavailable, THEN THE Gate_Test SHALL show a message telling the user to select the text and copy it manually, SHALL keep the summary text selectable and unchanged, and SHALL NOT clear any session data.
9. WHEN the user activates "Start over", THE Story_Controller SHALL remove the answers and resolved Vows stored under the current App and current session localStorage keys only, SHALL leave the keys of any other session or App unchanged, and SHALL display the Sealed_Gate as the only visible page.
10. THE summary SHALL render every user-supplied string (Answers and Vow text) through `textContent` and SHALL NOT interpret any of it as HTML, so that input such as `<b>x</b>` appears as literal characters.

### Requirement 13: Mascot with speech bubble

**User Story:** As a user, I want a friendly ghost that reacts and talks, so that the process feels guided and not tedious.

#### Acceptance Criteria

1. THE Mascot SHALL be an inline SVG ghost drawn with no external image file and no network request for its artwork.
2. WHEN the pointer moves over the page, THE Mascot SHALL move its eyes toward the pointer position, limited to a shift of at most 3 SVG units from the resting position on each axis, and SHALL update the eye position within 100 milliseconds of the pointer event.
3. WHEN a Page change, typing, a Haunted_Spot resolved, a Vow kept, a Vow released, the gate shut or the gate open event occurs, THE Mascot SHALL replace the Speech_Bubble text with a non-empty message of at most 120 characters that is specific to that Page or event.
4. THE Speech_Bubble SHALL be inside an `aria-live="polite"` region.
5. THE Mascot graphic SHALL be hidden from assistive technology with `aria-hidden="true"`, and THE Speech_Bubble text SHALL stay available to assistive technology.
6. THE Mascot SHALL ignore pointer events so that clicks and taps on controls under it reach those controls.
7. WHEN the user types, THE Mascot SHALL change the Speech_Bubble text no more than once every 1.5 seconds, and typing events inside that interval SHALL leave the current text unchanged.
8. IF the pointer position is unavailable or the Mascot has zero width or zero height, THEN THE Mascot SHALL keep its eyes at the resting position, SHALL NOT throw an error, and SHALL continue to update the Speech_Bubble text.
9. WHERE the Reduced_Motion_Preference is active, THE Mascot SHALL stop the float, blink, jump and shake animations and SHALL keep the eye-following behavior and the Speech_Bubble updates.
10. WHEN a non-typing event occurs within 1.5 seconds of the previous Speech_Bubble change, THE Mascot SHALL still update the Speech_Bubble text immediately, so that Page, Haunted_Spot, Vow and gate messages are never suppressed by the typing limit.

### Requirement 14: Effects

**User Story:** As a user, I want light spooky effects, so that the app feels like a story, without getting in the way.

#### Acceptance Criteria

1. THE Effects_Module SHALL provide one helper for each of the following seven effects: drifting fog, floating background creatures, click pop, gliding ghost between Pages, bat celebration, typewriter reveal, and number count-down.
2. THE Effects_Module SHALL set `pointer-events: none` and `aria-hidden="true"` on every decorative element it creates.
3. IF an Effects_Module helper receives a target element that is `null`, `undefined`, or not attached to the document, THEN THE helper SHALL return without throwing an error, without adding or removing any DOM node, and without changing any attribute or text of existing nodes.
4. WHEN the Effects_Module is imported in an environment where `document` is undefined, THE Effects_Module SHALL complete the import without throwing an error.
5. IF an Effects_Module helper is called in an environment where `document` is undefined, THEN THE helper SHALL return without throwing an error.
6. WHEN an Effects_Module helper creates a temporary element, THE Effects_Module SHALL remove that element from the DOM no later than 6 seconds after creating it.
7. WHILE the viewport width is between 320 CSS pixels and 2560 CSS pixels inclusive, THE Effects_Module SHALL keep the document's horizontal scroll width less than or equal to its client width, so no horizontal scrollbar appears because of decorative elements.
8. WHERE the user's system has `prefers-reduced-motion: reduce` set, THE Effects_Module SHALL skip movement-based animation for every effect. The typewriter reveal and number count-down SHALL show their final text immediately, and the other effects SHALL show no motion.

### Requirement 15: Reduced motion

**User Story:** As a user sensitive to motion, I want every animation to have a calm fallback, so that the story stays comfortable.

#### Acceptance Criteria

1. WHERE the Reduced_Motion_Preference is active, THE Theme_Stylesheet SHALL set the animation duration and transition duration of every element to 0 s through a `@media (prefers-reduced-motion: reduce)` rule.
2. WHEN a new Page is shown AND the Reduced_Motion_Preference is active, THE Story_Controller SHALL make the new Page visible and the previous Page hidden within 100 ms, with no sliding movement.
3. WHERE the Reduced_Motion_Preference is active, THE Effects_Module SHALL skip the fog drift, the click pop, the gliding ghost, the bat celebration and the typewriter reveal, and SHALL display the final text and final numbers within 100 ms of the triggering event.
4. WHEN the Vowkeeper appears or disappears AND the Reduced_Motion_Preference is active, THE Vowkeeper SHALL change its visibility within 100 ms with no slide animation, and while visible SHALL display the Vowkeeper_Panel with both the "Keep my vow" and "Release it" controls.
5. WHEN the Gate changes between its open state and its shut state AND the Reduced_Motion_Preference is active, THE Gate SHALL display the new state within 100 ms with no door animation.
6. WHEN a Haunted_Spot is resolved AND the Reduced_Motion_Preference is active, THE Haunted_Spot SHALL be removed from view within 100 ms with no puff animation.
7. WHEN the Reduced_Motion_Preference changes while the page is open, THE Effects_Module SHALL apply the new setting within 500 ms without a page reload, and SHALL leave every entered answer unchanged.
8. THE Theme_Stylesheet SHALL define, for every animation it declares, a fallback inside the `@media (prefers-reduced-motion: reduce)` rule that sets that animation's duration to 0 s.

### Requirement 16: Accessibility and responsive layout

**User Story:** As a keyboard, screen-reader or phone user, I want the story to be usable without a mouse and on a small screen, so that everyone can finish the handover.

#### Acceptance Criteria

1. THE App SHALL make every interactive element (knock, next, back, Resolve, Keep my vow, Release it, Flip_Card, copy, export, start over) reachable with the Tab key and Shift+Tab key, and operable with the Enter key or the Space key, with no keyboard trap. A keyboard trap means focus cannot leave an element using Tab, Shift+Tab or Escape.
2. WHILE an interactive element has keyboard focus, THE Theme_Stylesheet SHALL show a focus indicator at least 2 CSS pixels thick in the accent color of the running app, with a contrast ratio of at least 3:1 against the adjacent background in both the light and the dark color scheme.
3. THE Theme_Stylesheet SHALL provide a contrast ratio of at least 4.5:1 for body text against its background, in both the light and the dark color scheme, for both the Weekly_Log accent and the Handover_Pack accent. This applies to every text and background pair that uses the accent color.
4. THE Theme_Stylesheet SHALL size every button and Flip_Card with a touch target of at least 44 CSS pixels wide and at least 44 CSS pixels tall.
5. THE Theme_Stylesheet SHALL render the Story_Flow with no horizontal scrolling at viewport widths from 320 to 480 CSS pixels inclusive, so that the page scroll width does not exceed the viewport width.
6. THE Story_Controller SHALL give each chapter answer input an accessible label whose text is identical to the question text of that input.
7. WHEN the Gate changes between open and shut, or a progress candle changes between lit and unlit, THE Story_Controller SHALL show the new state as visible text (for example "open", "shut", "lit", "unlit") and expose the same text to assistive technology, and SHALL NOT rely on color alone.
8. WHERE the user's system color scheme is dark, THE Theme_Stylesheet SHALL use the dark palette defined in `.kiro/design-reference/story-preview.html`.
9. IF the user's system requests reduced motion, THEN THE Theme_Stylesheet SHALL replace each page slide and each other animation with a change that has no movement, so every function stays available.
10. WHEN a page slide completes and a new page becomes visible, THE Story_Controller SHALL move keyboard focus to the heading of the new page, so that keyboard and screen-reader users start at the top of the new page. Exception: for chapter pages, criterion 8 of Requirement 1 applies instead, and focus goes to the answer input within 1000 ms.

### Requirement 17: Honesty about keyword detection

**User Story:** As a user, I want to be told that vow detection is approximate, so that I do not rely on it blindly.

#### Acceptance Criteria

1. WHILE Chapter_3 is the visible page, THE Story_Flow SHALL display the Honesty_Note as visible text within the Chapter_3 page, stating that Vow detection is keyword-based and can miss or misflag promises.
2. WHEN a Vowkeeper_Panel is displayed, whether from typing detection or from an attempt to leave Chapter_3, THE Story_Flow SHALL display the Honesty_Note as visible text inside that Vowkeeper_Panel without requiring scrolling or any user action to reveal it.
3. WHEN the final summary is displayed, THE Story_Flow SHALL include the Honesty_Note as visible text in the final summary, regardless of whether zero or more Vows exist.
4. WHEN the user exports the final summary in either export format, THE Story_Flow SHALL include the full Honesty_Note text in the exported content, regardless of whether zero or more Vows exist.
5. THE write-up for this feature (the project README or equivalent documentation) SHALL state that Vow detection is keyword-based and can miss or misflag promises, SHALL list at least one example of a miss (a promise sentence that is not detected as a Vow), and SHALL list at least one example of a misflag (a non-promise sentence that is detected as a Vow).
6. WHEN the user chooses "Release it" on a Vowkeeper_Panel for a Vow, THE Story_Flow SHALL record that Vow's status as `released`, mark the Vow as resolved, and not list that Vow again on Chapter_3 or in any later Vowkeeper_Panel.
7. IF the user has chosen "Release it" for a Vow, THEN THE Story_Flow SHALL show that Vow as `released` in the final summary and in both exports, and SHALL NOT treat it as `kept`.
8. WHERE the Vowkeeper_Panel displays a Vow, THE Story_Flow SHALL present "Release it" as an available choice, so that a misflagged Vow can be dismissed by that single choice without editing the answer text.

### Requirement 18: Tests and preservation of existing behavior

**User Story:** As a maintainer, I want new modules fully tested and the old tests untouched, so that I can trust the data and the code.

#### Acceptance Criteria

1. THE Vows_Module, THE Gate_Status_Module and THE Ghost_Score_Module SHALL each have one unit test file and one property-based test file in `core/tests/`, for a total of six new test files.
2. THE property-based tests for the Vows_Module SHALL include three properties, each run for at least 100 iterations with randomly generated inputs: (a) after a Vow is marked kept or released, it is absent from the list of unresolved Vows returned for any later input, (b) running detection twice on the same text returns identical results, and (c) saving resolved Vows to localStorage and loading them back returns an equal set of Resolved_Vows.
3. THE property-based tests for the Gate_Status_Module SHALL include the property "`open` is true if and only if all four answers are non-empty and no Vow is unresolved", run for at least 100 iterations over randomly generated answer sets and Vow states, with an answer counted as empty when it is an empty string or contains only whitespace.
4. THE property-based tests for the Ghost_Score_Module SHALL include the property "the Ghost_Score is an integer from 0 to 100 inclusive", run for at least 100 iterations over arbitrary inputs that include negative numbers, values above 100, `NaN`, `Infinity`, `null`, `undefined`, strings and objects.
5. THE unit tests for the Vows_Module SHALL include these cases: (a) the two example Vows and the two example non-Vows from Requirement 3, (b) one passing case for each keyword rule ("I will", "I'll", "we will", "promise", "promised", "vow", "vowed"), (c) "by" followed by each weekday (Monday to Sunday), (d) "by tomorrow", and (e) one failing case where "by" is followed by a word that is neither a weekday nor "tomorrow".
6. WHEN any file in `core/` changes, THE maintainer SHALL run all unit tests and property-based tests, and THE test run SHALL finish with zero failing tests, including properties P1 to P14.
7. THE feature SHALL pass every Existing_Test with zero edits to the expected values or assertions in those tests.
8. THE feature SHALL leave the content of `store.js`, `questionFlow.js`, `glossary.js`, `gapDetector.js` and `summaryAssembler.js` in `core/` byte-for-byte unchanged, and SHALL change `core/index.js` only by adding re-export and wrapper lines, with zero existing lines modified or removed.
9. THE `core/` folder SHALL contain no DOM access (`document`, `window`, element APIs) in any file outside `core/ui/`.
10. IF any Existing_Test, new unit test or new property-based test fails, THEN THE maintainer SHALL treat the change as incomplete and SHALL fix the cause in the new code without editing the failing Existing_Test.


