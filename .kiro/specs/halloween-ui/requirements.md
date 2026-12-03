# Requirements Document

## Introduction

This feature gives the Weekly Log app and the Handover Pack app an interactive, animated Halloween look and feel. The shared look lives in one place under `core/ui/` (a stylesheet and a vanilla JavaScript effects module). Each app supplies only its own accent colors: pumpkin orange for Weekly Log, ghostly purple and teal for Handover Pack. The feature uses plain CSS and vanilla JavaScript, needs no build step, no external libraries, fonts or CDNs, and works offline and on GitHub Pages.

The feature is presentation-only. It does not change the logic of the core engine modules (`questionFlow.js`, `store.js`, `summaryAssembler.js`, `glossary.js`, `gapDetector.js`, and the existing functions in `core/index.js`), the localStorage keys, or the existing tests.

Reconciling the "apps import only from `core/index.js`" rule: `core/ui/effects.js` holds the DOM effect helpers, and `core/index.js` re-exports them. Apps import the effects only through `core/index.js`. The stylesheet is not a JavaScript import, so each app references `core/ui/theme.css` from its `index.html` with a relative `<link>` and then loads its own `style.css` for accent variables. `core/ui/` contains no app-specific logic and no reference to any appId.

## Glossary

- **Weekly_Log**: The app in `apps/weekly-log/`.
- **Handover_Pack**: The app in `apps/handover-pack/`.
- **App**: Either Weekly_Log or Handover_Pack.
- **Core_Engine**: The existing logic modules in `core/` (everything except `core/ui/` and `core/tests/`).
- **Theme_Stylesheet**: The file `core/ui/theme.css`, the single location of all shared visual styling.
- **Effects_Module**: The file `core/ui/effects.js`, which exports the vanilla JavaScript helpers that create and drive the Halloween effects.
- **Core_Index**: The file `core/index.js`, the only module Apps import from.
- **Accent_Variables**: The CSS custom properties that an App's `style.css` sets to define its accent colors (for example `--accent`, `--accent-glow`, `--accent-contrast`).
- **Atmosphere**: The dark misty background, drifting fog layers, and floating ghosts and bats.
- **Mascot**: The friendly ghost character that floats on the page and reacts to progress.
- **Question_Card**: The visual card that shows one question and its answer input.
- **Candle_Progress**: The progress display made of one candle per question, where a lit candle represents an answered question.
- **Summary_View**: The screen that shows the assembled summary of questions and answers.
- **Typewriter_Effect**: Text revealed one character at a time.
- **Glossary_Card**: A glossary entry shown as a card that flips between the term and the definition.
- **Haunted_Spot**: A gap item from the summary, shown with a gentle flicker.
- **Puff**: A short smoke-puff animation played when a Haunted_Spot is resolved.
- **Bat_Celebration**: The animation of bats flying across the screen when every question is answered.
- **Reduced_Motion_Preference**: The user's `prefers-reduced-motion: reduce` setting.
- **Sound_Setting**: The user-controlled toggle that enables or disables sound effects.
- **Test_Suite**: The existing unit tests, property-based tests (P1–P14), App tests, and Playwright tests in the repository.
- **Phone_Viewport**: A viewport width of 360 px to 480 px.

## Requirements

### Requirement 1: Shared theme in one reusable place

**User Story:** As a developer, I want all shared Halloween styling and effects in one place, so that both Apps look consistent and a new App can reuse them.

#### Acceptance Criteria

1. THE Theme_Stylesheet SHALL contain all shared visual styling for the Atmosphere, Mascot, Question_Card, Candle_Progress, Summary_View, Glossary_Card, Haunted_Spot, Puff and Bat_Celebration, such that the `style.css` file of each App contains zero rule blocks that restyle those components.
2. THE Effects_Module SHALL export one JavaScript helper function for each of the Atmosphere, Mascot, Candle_Progress, Typewriter_Effect, Puff and Bat_Celebration, for a total of at least 6 exported helpers.
3. THE Core_Index SHALL re-export every helper that the Effects_Module exports, so that each helper name imported from `../../core/index.js` resolves to the same function as the one exported by the Effects_Module.
4. WHEN an App loads, THE App SHALL obtain the Theme_Stylesheet through a relative `<link rel="stylesheet">` element in its `index.html`, and the stylesheet SHALL load with no failed network request when the App is served by a static server.
5. THE App SHALL import effect helpers only from `../../core/index.js`, and no App source file SHALL import from an individual Effects_Module file or any other individual core module.
6. THE Theme_Stylesheet and the Effects_Module SHALL contain zero occurrences of the string `weekly-log`, the string `handover-pack`, any other App identifier, or any reference to an App-specific question, label or code path.
7. THE Core_Engine SHALL behave identically before and after this change, so that all 14 correctness properties (P1–P14) and all existing unit tests pass, with the only source change to Core_Engine files being added re-export lines in the Core_Index.
8. THE Effects_Module SHALL perform zero `localStorage` reads and zero `localStorage` writes, and SHALL contain no reference to the `wbg_` key prefix.
9. IF an Effects_Module helper is called with a missing or null target element, THEN THE Effects_Module SHALL return without throwing an exception and without modifying the DOM.

### Requirement 2: Per-app accent colors

**User Story:** As a user, I want each App to have its own color identity, so that I can tell the two Apps apart at a glance.

#### Acceptance Criteria

1. THE Theme_Stylesheet SHALL derive every accent-dependent color (including backgrounds, borders, buttons, links, focus outlines, and highlights that signal an App's identity) from the Accent_Variables, with no hard-coded accent color values outside the Accent_Variables definitions.
2. THE Weekly_Log `style.css` SHALL set the Accent_Variables to a pumpkin orange palette in which the primary accent color has a hue between 20 and 35 degrees (HSL) inclusive.
3. THE Handover_Pack `style.css` SHALL set the Accent_Variables to a ghostly purple and teal palette in which the primary accent color has a hue between 260 and 290 degrees (HSL) inclusive and the secondary accent color has a hue between 165 and 185 degrees (HSL) inclusive.
4. THE Weekly_Log `style.css` and the Handover_Pack `style.css` SHALL contain only Accent_Variable declarations and App-specific layout selectors, and SHALL contain zero declarations of selectors or properties that are already defined in the Theme_Stylesheet for shared theme rules.
5. THE Weekly_Log primary accent color and the Handover_Pack primary accent color SHALL differ in hue by at least 60 degrees, measured as the shortest angular distance on the 360-degree hue circle.
6. IF an App omits one or more Accent_Variables, THEN THE Theme_Stylesheet SHALL render every element that depends on an omitted Accent_Variable using the default value for that variable defined in the Theme_Stylesheet, with no unstyled or transparent accent-dependent element and no page load error.
7. IF an App sets an Accent_Variable to a value that is not a valid CSS color, THEN THE Theme_Stylesheet SHALL render the affected elements using the default value for that variable defined in the Theme_Stylesheet.

### Requirement 3: Misty Halloween atmosphere

**User Story:** As a user, I want a dark, misty background with drifting fog and floating creatures, so that the app feels like a Halloween scene.

#### Acceptance Criteria

1. THE Theme_Stylesheet SHALL render a page background whose color has a relative luminance of at most 0.10 (WCAG definition) on every page of an App.
2. WHEN an App page is displayed, THE Effects_Module SHALL add between 2 and 4 fog layers that drift horizontally using CSS animation, each with an animation cycle duration between 30 and 120 seconds, repeating indefinitely.
3. WHEN an App page is displayed, THE Effects_Module SHALL add between 3 and 6 floating ghost or bat elements, each animated with a CSS animation that repeats indefinitely and has a cycle duration between 6 and 30 seconds.
4. THE Atmosphere SHALL be drawn behind all App content using a stacking order below that of every content element, and THE Atmosphere SHALL ignore pointer events so that every click and tap on an App control reaches that control.
5. THE Atmosphere SHALL be hidden from assistive technology through `aria-hidden="true"` on the Atmosphere container element.
6. THE Atmosphere SHALL consist only of CSS and inline markup, and THE Atmosphere SHALL cause zero image, font or network requests when an App page is loaded.
7. IF the user's system has the reduced-motion preference enabled, THEN THE Theme_Stylesheet SHALL stop all fog and creature animations, and THE Atmosphere SHALL remain visible as a static scene.

### Requirement 4: Reactive ghost mascot

**User Story:** As a user, I want a friendly ghost that reacts as I answer questions, so that I feel encouraged to finish.

#### Acceptance Criteria

1. WHEN an App page is displayed, THE Effects_Module SHALL show the Mascot with a continuous floating animation that loops without stopping for as long as the page is displayed.
2. WHEN the count of answered questions changes, THE Mascot SHALL set its brightness to the value of minimum brightness plus (answered questions divided by total questions) multiplied by (maximum brightness minus minimum brightness), within 500 milliseconds of the change.
3. WHILE zero questions are answered, THE Mascot SHALL display at its minimum brightness level, defined as 30% of full brightness.
4. WHEN all questions are answered, THE Mascot SHALL display at its maximum brightness level, defined as 100% of full brightness.
5. WHEN the user submits an answer, THE Mascot SHALL play a reaction animation that starts within 100 milliseconds of the submission and lasts between 200 milliseconds and 1000 milliseconds.
6. THE Mascot SHALL expose a text alternative in the form "N of M questions answered", where N is the current count of answered questions and M is the total number of questions, and SHALL update this text within 500 milliseconds of any change to N.
7. THE Mascot SHALL ignore pointer events so that clicks, taps, and hovers over the Mascot's area reach the form controls beneath it.
8. IF the total number of questions is zero, THEN THE Mascot SHALL display at its minimum brightness level and expose the text alternative "0 of 0 questions answered" without raising an error.
9. WHERE the user's system is set to reduce motion, THE Mascot SHALL replace the floating animation and the reaction animation with a static display, and SHALL continue to update brightness and the text alternative.

### Requirement 5: Question cards

**User Story:** As a user, I want each question to appear as a card, so that I can focus on one question at a time.

#### Acceptance Criteria

1. WHILE a session is in progress, THE App SHALL display exactly one Question_Card in the visible question area and SHALL NOT display any other Question_Card.
2. WHEN a new question is displayed, THE Question_Card SHALL enter with a fade or slide animation lasting between 200 ms and 600 ms.
3. WHEN a new Question_Card appears, THE App SHALL move keyboard focus to the answer input of that card within 100 ms of the card being rendered.
4. IF the user submits an empty response for a question marked required, THEN THE App SHALL keep the current Question_Card displayed, SHALL NOT advance to the next question, and SHALL show an error indication that an answer is required.
5. IF the user submits an empty response for a question not marked required, THEN THE App SHALL accept the submission, record the answer as empty, and display the next Question_Card.
6. WHEN the user activates the existing submit control using the Enter or Space key while it has keyboard focus, THE App SHALL submit the answer with the same result as a pointer click on that control.

### Requirement 6: Candle progress

**User Story:** As a user, I want progress shown as candles, so that I can see how far I am through the questions.

#### Acceptance Criteria

1. THE Candle_Progress SHALL show exactly one candle for each question in the App's question list, in the same order as the question list.
2. WHEN a question is answered, THE Candle_Progress SHALL light the candle of that question and play a flame animation on that candle that starts within 100 ms of the answer being recorded.
3. WHEN a session is resumed, THE Candle_Progress SHALL show a lit candle for each question that already has a stored response and an unlit candle for each question that has no stored response, without playing the flame animation on the candles lit from stored responses.
4. THE Candle_Progress SHALL expose progress to assistive technology as `role="progressbar"` with `aria-valuemin` set to 0, `aria-valuemax` set to the total number of questions, and `aria-valuenow` set to the number of questions answered.
5. WHEN the number of answered questions changes, THE Candle_Progress SHALL update `aria-valuenow` to the new number of answered questions within 100 ms.
6. IF a previously answered question has its response cleared, THEN THE Candle_Progress SHALL return the candle of that question to the unlit state and decrease `aria-valuenow` by 1.
7. WHERE the viewport is a Phone_Viewport, THE Candle_Progress SHALL fit within the viewport width with no horizontal scrolling, wrapping candles onto additional rows when needed.

### Requirement 7: Typewriter summary

**User Story:** As a user, I want the summary to be typed out, so that the result feels like a revealed message.

#### Acceptance Criteria

1. WHEN the Summary_View is displayed, THE Effects_Module SHALL reveal the summary text with the Typewriter_Effect, completing the reveal within 3000 milliseconds of the Summary_View being displayed, regardless of text length.
2. WHEN the user presses any keyboard key or activates the "Skip" control during the Typewriter_Effect, THE Effects_Module SHALL stop the Typewriter_Effect and show the full summary text within 100 milliseconds.
3. THE Effects_Module SHALL keep the full summary text present in the DOM from the moment the Summary_View is displayed until the Typewriter_Effect ends, so that assistive technology and copy actions receive the complete text at any point during the effect.
4. WHEN the Typewriter_Effect finishes or is skipped, THE Summary_View text SHALL equal the text produced by the existing summary assembly, character for character, with no characters added, removed, or reordered.
5. IF the summary text is empty (0 characters), THEN THE Effects_Module SHALL complete the Typewriter_Effect immediately without throwing an error, leave the Summary_View text empty, and not display the "Skip" control.
6. IF the user presses a key or activates the "Skip" control after the Typewriter_Effect has finished or been skipped, THEN THE Effects_Module SHALL leave the Summary_View text unchanged and not throw an error.

### Requirement 8: Glossary flip cards

**User Story:** As a user, I want glossary terms as flip cards, so that I can reveal definitions on demand.

#### Acceptance Criteria

1. THE App SHALL show each glossary entry as a Glossary_Card with the term on the front face and the definition on the back face, and SHALL show the front face by default.
2. WHEN the user clicks a Glossary_Card, THE Glossary_Card SHALL toggle between its front and back faces using a CSS 3D transform animation lasting between 300 ms and 700 ms.
3. WHEN a Glossary_Card has keyboard focus and the user presses Enter or Space, THE Glossary_Card SHALL toggle between its front and back faces using the same animation as a click, and SHALL NOT scroll the page when Space is pressed.
4. THE Glossary_Card SHALL be reachable with the Tab key, and SHALL set `aria-pressed` to "true" while the back face is shown and to "false" while the front face is shown.
5. WHILE a Glossary_Card shows its back face, THE Glossary_Card SHALL expose the definition to assistive technology and SHALL hide the front face from assistive technology. WHILE a Glossary_Card shows its front face, THE Glossary_Card SHALL expose the term to assistive technology and SHALL hide the back face from assistive technology.
6. IF a glossary entry has a definition that is empty or contains only whitespace, THEN THE Glossary_Card SHALL show placeholder text on the back face stating that no definition exists, and SHALL still allow the card to be flipped.
7. THE Glossary_Card SHALL increase its height to fit the full definition text, for definitions of up to 2,000 characters, so that no definition text is clipped or hidden by overflow.
8. WHERE the user's system has the reduced-motion preference enabled, THE Glossary_Card SHALL switch faces without the 3D transform animation, in 0 ms to 50 ms.

### Requirement 9: Haunted spots and resolve puff

**User Story:** As a user, I want gap items to look haunted and fade away when resolved, so that fixing gaps feels rewarding.

#### Acceptance Criteria

1. WHILE a gap item is unresolved, THE App SHALL display it as a Haunted_Spot with a looping flicker animation.
2. WHILE the flicker animation is running, THE App SHALL keep the opacity change of the Haunted_Spot between 0 and 30 percentage points (for example, between 100 percent and 70 percent) and SHALL cycle no more than 3 times per second.
3. WHEN the user activates the resolve control of a Haunted_Spot, THE App SHALL call the existing `resolveGapItem` function exactly once for that item, even if the control is activated again within 1000 milliseconds.
4. WHEN the user activates the resolve control of a Haunted_Spot, THE Haunted_Spot SHALL fade from its current opacity to 0 percent within 500 milliseconds, and THE Effects_Module SHALL play the Puff centered on the bounding box of that Haunted_Spot.
5. WHEN the Puff animation ends, or 2000 milliseconds after the Puff starts if no end event has occurred, THE App SHALL remove the Haunted_Spot element from the DOM.
6. WHEN a session is resumed, THE App SHALL render no Haunted_Spot for any item stored as resolved and SHALL NOT play the Puff for those items.
7. THE App SHALL make the resolve control of each Haunted_Spot focusable in the Tab order, operable with both the Enter key and the Space key, and labelled with an accessible name that contains the text of the gap item.
8. IF `resolveGapItem` throws an error or reports failure, THEN THE App SHALL keep the Haunted_Spot visible and flickering, SHALL NOT play the Puff, and SHALL display an error message indicating the item could not be resolved.
9. WHERE the user's system has a reduced-motion preference enabled, THE App SHALL display each unresolved Haunted_Spot without the flicker animation and SHALL remove it on resolve without playing the Puff.

### Requirement 10: Bat celebration

**User Story:** As a user, I want a small celebration when I finish, so that completing all questions feels good.

#### Acceptance Criteria

1. WHEN the last required question is submitted successfully and no Bat_Celebration is currently playing, THE Effects_Module SHALL play the Bat_Celebration with a randomly chosen whole number of bats from 5 to 12 inclusive, each bat moving from one edge of the viewport to the opposite edge.
2. THE Bat_Celebration SHALL end within 5000 milliseconds of starting.
3. WHEN the Bat_Celebration ends, THE Effects_Module SHALL remove all celebration elements from the DOM, leaving zero celebration elements present.
4. WHILE the Bat_Celebration is playing, THE Effects_Module SHALL set the celebration elements to ignore pointer events, so that clicks and taps reach the underlying page elements, and SHALL mark them as hidden from assistive technology.
5. WHEN a completed session is reloaded, THE App SHALL show the Summary_View and SHALL create zero Bat_Celebration elements.
6. IF the Bat_Celebration is triggered while another Bat_Celebration is playing, THEN THE Effects_Module SHALL ignore the new trigger, so that at most one Bat_Celebration exists in the DOM at any time and the playing celebration is not restarted or extended.
7. IF the Bat_Celebration cannot be started or fails during playback, THEN THE Effects_Module SHALL remove any celebration elements already created, and THE App SHALL still show the Summary_View with the submitted answers preserved.

### Requirement 11: Offline, dependency-free delivery

**User Story:** As a developer, I want the feature to need no external resources, so that it works offline and on GitHub Pages.

#### Acceptance Criteria

1. THE Theme_Stylesheet SHALL contain only plain CSS, and THE Effects_Module SHALL contain only vanilla JavaScript ES modules, with zero `import` or `require` statements that resolve to a third-party package, CDN URL, or bare specifier.
2. WHEN an App page is loaded in a browser, THE App SHALL issue zero network requests to any origin other than the origin that serves the page, including requests for stylesheets, scripts, fonts, images, and analytics.
3. THE Theme_Stylesheet SHALL declare every `font-family` value using only system font stacks, with zero `@font-face` rules and zero `@import` rules that reference a remote URL.
4. THE App SHALL reference the Theme_Stylesheet and the Effects_Module using relative paths only, with zero absolute paths beginning with `/` and zero URLs beginning with `http://`, `https://`, or `//`, so that the App loads all assets when served from a sub-path such as `/repo-name/apps/weekly-log/`.
5. THE feature SHALL run when its files are served unmodified by a static file server, with zero compilation, transpilation, bundling, or package-install steps required before loading the App page.
6. WHEN the Effects_Module is imported in a Node environment with no `window` or `document` global, THE Effects_Module SHALL complete the import without throwing an error and SHALL perform zero DOM access until an exported helper is called.
7. IF an exported Effects_Module helper that requires DOM access is called in an environment with no `document` global, THEN THE Effects_Module SHALL return without throwing an error and SHALL leave application state unchanged.

### Requirement 12: Reduced motion

**User Story:** As a user who is sensitive to motion, I want animations turned off, so that the app is comfortable to use.

#### Acceptance Criteria

1. WHILE the Reduced_Motion_Preference is active, THE Theme_Stylesheet SHALL set the duration of every CSS animation and transition to 0 seconds, and SHALL show each animated element in its final static state with no intermediate frames rendered.
2. WHILE the Reduced_Motion_Preference is active, THE Effects_Module SHALL render the full summary text within 100 ms of the summary being requested, with no character-by-character reveal.
3. WHILE the Reduced_Motion_Preference is active, THE Effects_Module SHALL skip the Bat_Celebration, and SHALL display the static text "All done" in the place where the Bat_Celebration would appear, with no movement.
4. WHILE the Reduced_Motion_Preference is active, THE Glossary_Card SHALL switch between front and back within 100 ms, with no flip animation.
5. WHILE the Reduced_Motion_Preference is active, WHEN a Haunted_Spot is resolved, THE App SHALL remove the Haunted_Spot from the page within 100 ms, without playing the Puff.
6. WHILE the Reduced_Motion_Preference is active, THE Candle_Progress SHALL show each candle in a lit or unlit state with no flame animation.
7. WHILE the Reduced_Motion_Preference is active, WHEN the Mascot brightness changes, THE Mascot SHALL show the new brightness within 100 ms, with no transition.
8. WHEN the Reduced_Motion_Preference changes while the page is open, THE Effects_Module SHALL apply the new setting within 500 ms and without a page reload, and SHALL leave any user-entered data unchanged.
9. IF the Reduced_Motion_Preference changes to active while an animation or Typewriter_Effect is in progress, THEN THE Effects_Module SHALL stop it within 100 ms and show the element in its final static state.
10. THE Theme_Stylesheet SHALL define, for each animation and transition it contains, a matching rule inside a `@media (prefers-reduced-motion: reduce)` block.

### Requirement 13: Responsive layout

**User Story:** As a phone user, I want the apps to fit my screen, so that I can use them comfortably on the go.

#### Acceptance Criteria

1. WHERE the viewport is a Phone_Viewport, THE App SHALL render all content such that the document's horizontal scroll width does not exceed the viewport width, for viewport widths from 320 to 480 CSS pixels inclusive.
2. THE Theme_Stylesheet SHALL size every button, Glossary_Card and resolve control so that its rendered touch target is at least 44 CSS pixels wide and at least 44 CSS pixels tall.
3. THE Theme_Stylesheet SHALL set the computed font size of body text to at least 16 CSS pixels at all viewport widths from 320 CSS pixels upward.
4. WHERE the viewport is a Phone_Viewport, THE Mascot SHALL occupy a rendered width of no more than 20 percent of the viewport width.
5. THE Atmosphere elements SHALL NOT cause the document's horizontal scroll width to exceed the viewport width at any viewport width from 320 CSS pixels upward, including while Atmosphere animations are running.
6. IF the viewport width changes between Phone_Viewport and a wider viewport (for example, on device rotation), THEN THE App SHALL re-apply criteria 1 to 5 within 500 milliseconds without a page reload and without losing entered answers.

### Requirement 14: Accessibility and contrast

**User Story:** As a user with low vision or who uses a keyboard, I want readable text and clear focus, so that I can use both Apps without a mouse.

#### Acceptance Criteria

1. THE Theme_Stylesheet SHALL provide a contrast ratio of at least 4.5:1 between body text and its background, measured against both the darkest and the lightest rendered color of the fog layers, and for text under 18 px regular or 14 px bold.
2. THE Theme_Stylesheet SHALL provide a contrast ratio of at least 4.5:1 between text and its background for each accent palette, for every text color and background color pairing the palette defines.
3. THE Theme_Stylesheet SHALL provide a contrast ratio of at least 3:1 against the adjacent background for focus indicators, form control borders, and the lit and unlit states of the Candle_Progress.
4. WHILE an interactive element has keyboard focus, THE Theme_Stylesheet SHALL show a focus indicator at least 2 px thick that is not removed or hidden by any other style rule, and that is visible against the adjacent background.
5. THE App SHALL make every interactive element reachable and operable by keyboard alone, with Tab and Shift+Tab moving focus in the same order as the visual reading order (top to bottom, left to right) and with no keyboard trap.
6. THE Candle_Progress SHALL convey the lit and unlit state of each candle through a non-color cue, such as a flame shape or a text label, that is distinguishable when the page is viewed in grayscale.
7. WHEN the Typewriter_Effect completes or a question changes, THE App SHALL announce the new text once through an `aria-live="polite"` region, and THE App SHALL NOT announce individual typed characters.
8. THE animated decorations SHALL contain no content that is needed to complete a task, and SHALL be hidden from assistive technology.
9. IF the user has enabled a reduced-motion preference in the operating system, THEN THE Theme_Stylesheet SHALL disable the Typewriter_Effect and fog animation, and THE App SHALL display the full question text immediately.

### Requirement 15: Sound off by default

**User Story:** As a user, I want sound disabled unless I choose it, so that the app never makes unexpected noise.

#### Acceptance Criteria

1. WHEN an App page loads, THE Effects_Module SHALL set the Sound_Setting to off before any user interaction, and SHALL create no audio context until the user turns the Sound_Setting on.
2. WHILE the Sound_Setting is off, THE Effects_Module SHALL produce zero audio output for every answer submit, resolve and celebration event.
3. THE App SHALL show a toggle control for the Sound_Setting that has a non-empty accessible name, is operable by keyboard (Enter and Space), and exposes its state through `aria-pressed` as "false" while the Sound_Setting is off and "true" while it is on.
4. WHEN the user turns the Sound_Setting on, THE Effects_Module SHALL, for each subsequent answer submit, resolve and celebration event, play one effect sound of 1 second or less that is generated with the Web Audio API and not loaded from an audio file.
5. WHEN the user activates the toggle control to turn the Sound_Setting on, THE Effects_Module SHALL create or resume the audio context within that same user-gesture handler, and SHALL NOT start any audio before that activation.
6. WHEN the user turns the Sound_Setting off, THE Effects_Module SHALL stop any sound currently playing, produce no further audio, and set `aria-pressed` on the toggle control to "false".
7. IF the browser does not support the Web Audio API, THEN THE Effects_Module SHALL keep the Sound_Setting off, set the toggle control to disabled, and keep the App fully usable without sound and without throwing an uncaught error.
8. THE Effects_Module SHALL NOT write the Sound_Setting to `localStorage`, so that the Sound_Setting is off after every page load.

### Requirement 16: Preserve existing behavior and tests

**User Story:** As a maintainer, I want the visual upgrade to leave existing logic and tests intact, so that I can trust the data and behavior.

#### Acceptance Criteria

1. THE feature SHALL leave every existing `localStorage` key name (pattern `wbg_{appId}_{sessionId}_{suffix}`) and every stored value format unchanged, so that data saved before the upgrade loads without loss or migration after it.
2. THE feature SHALL make no behavior change to the Core_Engine modules, and every existing test in `core/tests/` SHALL pass with zero modified assertions and zero failures.
3. THE existing App tests and the 14 correctness properties P1–P14 SHALL pass with zero modified assertions and zero failures.
4. WHEN an existing Playwright test locates an element by its existing id, role or text, THE App SHALL provide exactly the element that the test located before the upgrade, so that the existing Playwright tests pass with zero modified assertions and zero failures.
5. THE Effects_Module SHALL include unit tests under `core/tests/` covering each of its pure functions, including the brightness calculation, the candle state calculation and the typewriter step calculation. Each of these three functions SHALL have at least one test for a minimum-boundary input, one for a maximum-boundary input and one for an intermediate input.
6. FOR ALL integers n and t with 0 ≤ n ≤ t and t ≥ 1, THE brightness calculation SHALL return a value greater than or equal to the minimum brightness level and less than or equal to the maximum brightness level. FOR ALL integers n1 and n2 with 0 ≤ n1 ≤ n2 ≤ t, THE brightness calculation SHALL return a value for n2 that is greater than or equal to the value for n1 (monotonic property).
7. FOR ALL typewriter input strings, including the empty string, THE final revealed text SHALL equal the input string exactly (invariant property).
8. WHEN a file under `core/` is changed, THE Test_Suite for `core/` SHALL run to completion and report zero failures, and each new property-based test SHALL run at least 100 iterations.
9. IF any test in the Test_Suite for `core/` fails after a change to a file under `core/`, THEN THE feature SHALL be treated as not complete, and the failing test name and assertion failure SHALL be reported in the test runner output.

### Requirement 17: Steering rules update

**User Story:** As a maintainer, I want the project rules to describe the theme conventions, so that future changes keep the styling consistent.

#### Acceptance Criteria

1. THE steering file `.kiro/steering/workbook-ghost.md` SHALL contain a statement that all visual styling lives in `core/ui/theme.css`.
2. THE steering file SHALL contain a statement that an App may override only (a) the CSS custom properties that define accent colors and (b) selectors that apply to that App's own layout, and that an App may not override any other theme rule.
3. THE steering file SHALL contain a statement that every animation defined in the Theme_Stylesheet or in `core/ui/effects.js` has a `prefers-reduced-motion: reduce` fallback that disables or replaces the motion with a non-animated equivalent.
4. THE steering file SHALL contain a statement that `core/ui/` is the only directory within `core/` that may contain DOM code.
5. THE steering file SHALL contain a statement that `core/ui/` contains no app-specific logic.
6. THE steering file SHALL contain a statement that an App accesses `core/ui/effects.js` only through `core/index.js` and never by importing the module directly.
7. THE steering file SHALL contain a statement that the Theme_Stylesheet is loaded by a relative `<link rel="stylesheet">` element in each App's `index.html`, with no absolute path and no CSS `@import` from another App's folder.
8. WHEN the steering file is updated, THE steering file SHALL retain every rule that existed before the update, character-for-character, except for the statement in the "Folder rules" section that `core/` has zero DOM, which SHALL be reworded to name `core/ui/` as the sole exception.
9. IF a new statement in the steering file contradicts an existing rule other than the `core/` zero-DOM rule, THEN THE maintainer SHALL resolve the contradiction before the update is accepted, and the steering file SHALL contain no two statements that conflict.
