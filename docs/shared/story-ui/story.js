// shared/story-ui/story.js
// The story page controller shared by every app. It draws six pages (sealed
// gate, chapters 1 to 4, gate test), shows one at a time, saves answers, and
// lights progress candles.
//
// Rules for this file:
//  - No appId literals and no direct localStorage use. The app passes appId in.
//  - Engine functions come from '../index.js'. That file also re-exports this
//    one (a circular import). It is safe because nothing here calls an imported
//    function while the file loads. Keep it that way.
//  - Sections of this file:

//    9.2 Vowkeeper, 9.3 haunted spots and glossary cards, 9.4 gate test.

import { initSession, submitResponse, assembleSummary, resolveGapItem } from '../index.js';
import { detectVows, resolveVow, readResolvedVows, writeResolvedVows } from '../open-item-detection/vows.js';
import { getGateStatus } from '../knowledge-engine/gateStatus.js';
import { getGateProgress } from '../knowledge-engine/gateProgress.js';
import { getGhostScore, getGhostScoreLevel } from '../knowledge-engine/ghostScore.js';
import { clearSessionData } from '../storage/sessionData.js';
import { createMascot } from './mascot.js';
import { buildSummarySections, formatSummarySections } from '../knowledge-engine/summarySections.js';
import { playAssembly, popConfirmation } from './assembly.js';
import { createFragmentTray, appendHighlighted, describeReason } from './fragments.js';
import { driftFog, floatCreatures, glideGhost, batCelebration, chapterRunner, clickPop, countdown } from './effects.js';

// One shared sentence for every place that mentions how vows are found.
export const HONESTY_NOTE =
  'The Vowkeeper uses simple keyword matching, not AI. It can miss real promises and flag sentences that are not promises.';

const PAGE_COUNT = 6;
const LAST_CHAPTER = 4;
const QUESTION_COUNT = 4;
const SAVE_DEBOUNCE_MS = 500;
const SLIDE_MS = 600;
const FOCUS_DELAY_MS = 650;
const DEFAULT_SESSION_ID = 'story';
const CHAPTER_THREE_PAGE = 3;
const GATE_PAGE = 5;
const VOW_HIDE_MS = 5000;
const PUFF_MS = 500;
const CARD_INTRO_MS = 700;
const NO_SPOTS_TEXT = 'No haunted spots. Suspiciously clean.';
const COUNTDOWN_MS = 1500;
const GLOSSARY_HINT = 'Add terms as \u201Cterm = meaning\u201D.';

const HEADINGS = ['The gate is sealed', null, null, null, null, 'The gate test'];
const LEAD_TEXT =
  'The gate is sealed with cobwebs. Answer four chapters, one after another, and the ghosts will open it.';

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// Makes an element with an optional class name and text. Returns the element.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

// Returns true when the user asked for reduced motion.
function reducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
}

// Returns true when a value has non-whitespace text.
function hasText(value) {
  return typeof value === 'string' && value.trim() !== '';
}

// ---------------------------------------------------------------------------
// Option checks (run before anything is written to storage)
// ---------------------------------------------------------------------------

// Takes the options object. Returns an error message string, or null if valid.
function findOptionsError(options) {
  if (!options || typeof options !== 'object') {
    return 'Story setup is missing.';
  }
  if (typeof options.appId !== 'string' || options.appId.trim() === '') {
    return 'Story setup error: appId must be a non-empty string.';
  }
  const questions = options.questions;
  if (!Array.isArray(questions) || questions.length !== QUESTION_COUNT) {
    return 'Story setup error: exactly 4 questions are required.';
  }
  const bad = questions.some(
    q => !q || typeof q.id !== 'string' || typeof q.text !== 'string' || typeof q.required !== 'boolean'
  );
  return bad ? 'Story setup error: each question needs id, text and required.' : null;
}

// Shows a setup error inside the container. Writes nothing to storage.
function showSetupError(container, message) {
  if (!container) return;
  container.textContent = '';
  const box = el('p', 'story-error', message);
  box.setAttribute('role', 'alert');
  container.appendChild(box);
}

// Returns a handle whose functions do nothing. Used when setup is invalid.
function createInertHandle() {
  return { goToPage() {}, getState() { return null; }, destroy() {} };
}

// ---------------------------------------------------------------------------
// Page building
// ---------------------------------------------------------------------------

// Builds the heading for a page. Headings can take focus from code.
function makeHeading(tag, text) {
  const heading = el(tag, null, text);
  heading.tabIndex = -1;
  return heading;
}

// Builds one Back or Next style button. Returns the button.
function makeButton(label, isMain, onClick) {
  const button = el('button', isMain ? 'btn main' : 'btn', label);
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
}

// Builds the sealed gate page. Returns { page, heading, sample }.
function buildGatePage(ctx) {
  const page = el('section', 'page');
  const heading = makeHeading('h1', HEADINGS[0]);
  const lead = el('p', 'lead', LEAD_TEXT);

  const sampleLabel = el('label', 'sample-opt');
  const sample = document.createElement('input');
  sample.type = 'checkbox';
  sample.checked = false;
  sample.addEventListener('change', () => ctx.onSampleToggle(sample.checked));
  sampleLabel.append(sample, document.createTextNode(' Use a sample story'));

  const row = el('div', 'row');
  row.appendChild(makeButton('Knock on the gate', true, () => ctx.goToPage(1)));
  const welcome = el('p', 'welcome-back');
  welcome.hidden = true;
  page.append(heading, lead, welcome, sampleLabel, row);
  return { page, heading, sample, welcome };
}

// Builds one chapter page. index is 0 to 3. Returns { page, heading, input }.
function buildChapterPage(ctx, index) {
  const question = ctx.questions[index];
  const number = index + 1;
  const page = el('section', 'page');

  const input = document.createElement('textarea');
  input.value = ctx.answers[index];
  input.setAttribute('aria-label', question.text);
  input.addEventListener('input', () => ctx.onAnswerInput(index, input.value));

  const heading = makeHeading('h2', question.text);
  page.append(el('div', 'chap', 'Chapter ' + number + ' of ' + QUESTION_COUNT), heading, input);

  if (number === CHAPTER_THREE_PAGE) {
    page.appendChild(el('p', 'honesty', HONESTY_NOTE));
  }

  if (number === CHAPTER_THREE_PAGE) page.appendChild(buildSpotsSection(ctx));
  if (number === LAST_CHAPTER) page.appendChild(buildGlossarySection(ctx));

  const row = el('div', 'row');
  const nextLabel = number < LAST_CHAPTER ? 'Next chapter' : 'Test the gate';
  row.append(
    makeButton('Back', false, () => ctx.goToPage(number - 1)),
    makeButton(nextLabel, true, () => ctx.goToPage(number + 1))
  );
  page.appendChild(row);
  return { page, heading, input };
}

// ---------------------------------------------------------------------------
// Gate test page, Ghost Score and summary (task 9.4)
// ---------------------------------------------------------------------------
// ctx.gate holds: parts (the DOM nodes), wasOpen (was the gate open at the last
// check; used so the bat celebration runs once per shut-to-open change), and
// stopCount (stops a running score count-down).

const GATE_SHUT_TEXT = 'The gate is shut. The ghosts hold their ground. Fix the list below.';
const GATE_OPEN_TEXT = 'The gate is open. Nothing is lost.';
const GATE_AJAR_TEXT = 'The gate is ajar. A crack of light shows, but the ghosts still guard it.';
const POPUP_GAP_MS = 400;
const MAX_POPUPS = 5;
const COPY_OK_TEXT = 'Summary copied.';
const COPY_FAIL_TEXT = 'The ghosts ate the copy. Select the summary text and copy it by hand.';
const CLEAR_FAIL_TEXT = 'The ghosts hid your saved data, so nothing was reset. Try again.';

// Returns the starting gate state object.
function createGateState() {
  return { parts: null, wasOpen: false, stopCount: null, popTimers: [], popKey: '', escHandler: null };
}

// Builds a decorative guard ghost. Screen readers skip it.
function buildGuard() {
  const guard = el('div', 'guard', '\uD83D\uDC7B');
  guard.setAttribute('aria-hidden', 'true');
  return guard;
}

// Builds the gate graphic with doors, glow and cobwebs. Returns { gate, web }.
// The graphic is decorative; the gate state is also written as text.
function buildGateGraphic() {
  const gate = el('div', 'gate locked');
  const web = el('div', 'web', '\uD83D\uDD78');
  web.setAttribute('aria-hidden', 'true');
  gate.append(el('div', 'door l'), el('div', 'door r'), el('div', 'glow'), web);
  gate.setAttribute('aria-hidden', 'true');
  return { gate, web };
}

// Builds the part of the page that only shows when the gate is open.
// Returns { result, score, level, summary, sections, copy, copyMessage }.
function buildResultBlock(ctx) {
  const result = el('section', 'result');
  result.hidden = true;
  const score = el('div', 'num');
  const level = el('div', 'muted');
  const summary = el('div', 'sum');
  summary.tabIndex = 0;
  summary.setAttribute('aria-label', 'Summary');
  const sections = el('div', 'sections');
  const copyMessage = el('p', 'story-error');
  copyMessage.setAttribute('role', 'status');
  copyMessage.hidden = true;
  const copy = makeButton('Copy summary', true, () => copySummary(ctx));
  const row = el('div', 'row');
  row.append(copy);
  result.append(el('div', 'muted', 'Ghost Score: how much knowledge could still vanish'), score, level, summary, sections, row, copyMessage);
  return { result, score, level, summary, sections, copy, copyMessage };
}

// Builds the gate test page and stores its parts on ctx.gate. Returns { page, heading }.
function buildGateTestPage(ctx) {
  const page = el('section', 'page');
  const heading = makeHeading('h2', HEADINGS[GATE_PAGE]);
  const graphic = buildGateGraphic();
  const guards = [buildGuard(), buildGuard()];
  const wrap = el('div', 'gatewrap');
  wrap.append(guards[0], graphic.gate, guards[1]);

  const status = el('p', 'gate-status', GATE_SHUT_TEXT);
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const reasons = el('ul', 'reasons');
  const result = buildResultBlock(ctx);
  const startOver = makeButton('Start over', false, () => startOver_(ctx));
  const clearMessage = el('p', 'story-error');
  clearMessage.setAttribute('role', 'status');
  clearMessage.hidden = true;
  const startRow = el('div', 'row');
  startRow.append(startOver);

  const popups = el('div', 'popups');
  popups.setAttribute('aria-live', 'polite');
  const cardGrid = el('div', 'gcards');
  cardGrid.hidden = true;

  // The scene panel holds the gate graphic and its status line. Its fill follows the gate state.
  const scene = el('div', 'gate-scene');
  scene.dataset.state = 'sealed';
  scene.append(wrap, status);

  page.append(el('div', 'chap', 'The gate test'), heading, scene, startRow, clearMessage, popups, cardGrid, reasons, result.result);
  ctx.gate.parts = { gate: graphic.gate, web: graphic.web, scene, guards, status, reasons, popups, cardGrid, startOver, clearMessage, ...result };
  return { page, heading };
}

// Returns the indexes (0 to 3) of answers with no text, lowest first. This is the
// same order in which getGateStatus lists its empty-answer reasons.
function findEmptyAnswers(ctx) {
  const empty = [];
  for (let i = 0; i < QUESTION_COUNT; i++) {
    if (!hasText(ctx.answers[i])) empty.push(i);
  }
  return empty;
}

// Builds one reason row. chapterIndex is an answer index to offer a "go back"
// control for, or -1 for no control. Going back only changes the page.
function buildReasonItem(ctx, text, chapterIndex) {
  const item = el('li', 'reason');
  item.appendChild(el('span', null, text));
  if (chapterIndex < 0) return item;
  const playful = 'Chapter ' + (chapterIndex + 1) + ' is empty. The ghosts are not impressed. Go back and fill it.';
  item.appendChild(el('span', 'muted', ' ' + playful));
  const label = 'Go back to chapter ' + (chapterIndex + 1);
  const button = makeButton(label, false, () => ctx.goToPage(chapterIndex + 1));
  item.appendChild(button);
  return item;
}

// Lists each reason once. The first reasons belong to the empty answers.
function renderReasons(ctx, reasons) {
  const list = ctx.gate.parts.reasons;
  const empty = findEmptyAnswers(ctx);
  list.textContent = '';
  const seen = new Set();
  reasons.forEach((reason, position) => {
    if (seen.has(reason)) return;
    seen.add(reason);
    const chapterIndex = position < empty.length ? empty[position] : -1;
    list.appendChild(buildReasonItem(ctx, reason, chapterIndex));
  });
  list.hidden = reasons.length === 0;
}

// Sets the gate status text only when it changed, so the live region speaks
// once per change.
function setGateText(ctx, text) {
  const node = ctx.gate.parts.status;
  if (node.textContent !== text) node.textContent = text;
}

// Draws the gate graphic for a state: "sealed", "ajar" or "open". Sealed and
// ajar both keep the "locked" class (cobwebs and guards stay).
function paintGate(ctx, state) {
  const parts = ctx.gate.parts;
  const open = state === 'open';
  parts.gate.classList.toggle('sealed', state === 'sealed');
  parts.gate.classList.toggle('ajar', state === 'ajar');
  parts.gate.classList.toggle('open', open);
  parts.gate.classList.toggle('locked', !open);
  // Presentational hooks: the CSS picks colors from these two attributes.
  parts.scene.dataset.state = state;
  ctx.container.dataset.gate = state;
  parts.web.hidden = open;
  parts.guards.forEach(guard => guard.classList.toggle('off', open));
}

// ---------------------------------------------------------------------------
// Pop-ups and status cards for the sealed and ajar gate (task 20)
// ---------------------------------------------------------------------------

// Returns a playful, clear sentence (under 120 characters) for one issue card.
// Only fixed words and the card status are used, never the user's own text.
function popupMessage(card) {
  if (card.status === 'Vow open') return 'A vow is still loose. Keep it or release it.';
  if (card.status === 'Missing' && card.label === 'Glossary') return 'No glossary term yet. The ghosts need one word to explain.';
  if (card.status === 'Missing') return card.label + ' is empty. The ghosts are not impressed.';
  return 'A haunted spot says \u201C' + card.status.toLowerCase() + '\u201D. Settle it first.';
}

// Returns the chapter number (1 to 4) a card's "Go to chapter" button opens, or 0.
function cardChapter(card) {
  const match = /^Chapter ([1-4])$/.exec(card.label);
  if (card.status === 'Missing' && match) return Number(match[1]);
  if (card.label === 'Haunted spot') return CHAPTER_THREE_PAGE;
  if (card.label === 'Glossary') return LAST_CHAPTER;
  return 0;
}

// Returns the popup sentences: at most 5, then "and N more".
function buildPopupMessages(cards) {
  const issues = cards.filter(card => card.status !== 'Done' && card.status !== 'More');
  const moreCard = cards.find(card => card.status === 'More');
  const hidden = moreCard ? Number((/\d+/.exec(moreCard.label) || [0])[0]) : 0;
  const messages = issues.slice(0, MAX_POPUPS).map(popupMessage);
  const extra = Math.max(0, issues.length - MAX_POPUPS) + hidden;
  if (extra > 0) messages.push('and ' + extra + ' more');
  return messages;
}

// Cancels pending pop-up timers and removes the Escape listener.
function stopGatePopups(ctx) {
  ctx.gate.popTimers.forEach(timer => clearTimeout(timer));
  ctx.gate.popTimers = [];
  if (ctx.gate.escHandler) document.removeEventListener('keydown', ctx.gate.escHandler);
  ctx.gate.escHandler = null;
}

// Empties the pop-up area and the card grid.
function clearGateNotices(ctx) {
  stopGatePopups(ctx);
  ctx.gate.parts.popups.textContent = '';
  ctx.gate.parts.cardGrid.textContent = '';
  ctx.gate.parts.cardGrid.hidden = true;
}

// Builds one dismissible pop-up. Text goes in with textContent.
function buildPopup(text) {
  const popup = el('div', 'popup');
  const close = el('button', 'popup-close', 'Close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close message');
  close.addEventListener('click', () => popup.remove());
  popup.append(el('span', null, text), close);
  return popup;
}

// Escape closes the oldest pop-up still showing, only while the gate page is on screen.
function makeEscapeHandler(ctx) {
  return event => {
    if (event.key !== 'Escape' || ctx.state.currentPage !== GATE_PAGE) return;
    const first = ctx.gate.parts.popups.querySelector('.popup');
    if (!first) return;
    first.remove();
    event.preventDefault();
  };
}

// Builds one status card: text label, bold one-word status, one-line detail,
// and a "Go to chapter N" button when the issue lives in a chapter.
function buildStatusCard(ctx, card) {
  const node = el('div', 'gcard');
  node.dataset.status = card.status;
  node.appendChild(el('div', 'gcard-label', card.label));
  node.appendChild(el('strong', 'gcard-status', card.status));
  if (card.detail !== '') node.appendChild(el('div', 'gcard-detail', card.detail));
  const chapter = cardChapter(card);
  if (chapter > 0) node.appendChild(makeButton('Go to chapter ' + chapter, false, () => ctx.goToPage(chapter)));
  return node;
}

// Draws the status cards into the grid (shown once the pop-ups are done).
function renderStatusCards(ctx, cards) {
  const grid = ctx.gate.parts.cardGrid;
  grid.textContent = '';
  cards.forEach(card => grid.appendChild(buildStatusCard(ctx, card)));
}

// Shows pop-ups one after another (400 ms apart), then the card grid.
// Under reduced motion everything appears at once. Replays only when the
// content changed since the last call.
function showGateNotices(ctx, progress) {
  const key = progress.state + JSON.stringify(progress.cards);
  if (key === ctx.gate.popKey) return;
  ctx.gate.popKey = key;
  clearGateNotices(ctx);
  const { popups, cardGrid } = ctx.gate.parts;
  const messages = buildPopupMessages(progress.cards);
  renderStatusCards(ctx, progress.cards);
  ctx.gate.escHandler = makeEscapeHandler(ctx);
  document.addEventListener('keydown', ctx.gate.escHandler);
  const instant = reducedMotion();
  messages.forEach((text, i) => {
    if (instant) { popups.appendChild(buildPopup(text)); return; }
    ctx.gate.popTimers.push(setTimeout(() => popups.appendChild(buildPopup(text)), i * POPUP_GAP_MS));
  });
  if (instant) { cardGrid.hidden = false; return; }
  ctx.gate.popTimers.push(setTimeout(() => { cardGrid.hidden = false; }, messages.length * POPUP_GAP_MS));
}

// Returns the gate headline text for a state.
function gateText(state) {
  if (state === 'open') return GATE_OPEN_TEXT;
  return state === 'ajar' ? GATE_AJAR_TEXT : GATE_SHUT_TEXT;
}

// Stops a running score count-down, if any.
function stopScoreCount(ctx) {
  if (typeof ctx.gate.stopCount === 'function') ctx.gate.stopCount();
  ctx.gate.stopCount = null;
}

// Builds the summary text: each question and answer, open haunted spots, each
// vow as kept or released, and the honesty note. Returns a string.
function buildSummaryText(ctx) {
  const lines = ['WORKBOOK SUMMARY', ''];
  ctx.questions.forEach((question, i) => {
    lines.push(question.text, hasText(ctx.answers[i]) ? ctx.answers[i].trim() : '(not answered)', '');
  });
  lines.push('HAUNTED SPOTS');
  const spots = findOpenSpots(ctx);
  if (spots.length === 0) lines.push('- ' + NO_SPOTS_TEXT);
  spots.forEach(spot => lines.push('- ' + spot.text));
  lines.push('', 'VOWS');
  const vows = detectVows(ctx.answers, []);
  if (vows.length === 0) lines.push('- No vows were found.');
  vows.forEach(text => lines.push('- ' + text + ' (' + vowOutcome(ctx, text) + ')'));
  lines.push('', HONESTY_NOTE);
  return lines.join('\n');
}

// Returns "kept" or "released" for a vow text, from the resolved records.
function vowOutcome(ctx, text) {
  const record = ctx.resolved.find(r => r.text === text);
  return record ? record.resolution : 'unresolved';
}

// Builds the three summary sections (Documented, Missing, Unverified) from the
// current state. Returns the object from buildSummarySections.
function computeSections(ctx) {
  return buildSummarySections({
    questions: ctx.questions,
    answers: ctx.answers,
    glossaryCount: ctx.gloss.count,
    unresolvedVows: unresolvedVows(ctx),
    unresolvedSpots: findOpenSpots(ctx).map(spot => spot.text)
  });
}

// Draws the three sections as separate blocks, each with a count. Text only.
function renderSections(ctx, sections) {
  const box = ctx.gate.parts.sections;
  box.textContent = '';
  [['Documented', 'documented'], ['Missing', 'missing'], ['Unverified', 'unverified']].forEach(([title, key]) => {
    const part = sections[key];
    const block = el('section', 'sum-section sum-' + key);
    block.appendChild(el('h3', null, title + ' (' + part.count + ')'));
    const list = el('ul');
    if (part.items.length === 0) list.appendChild(el('li', 'muted', 'Nothing here.'));
    part.items.forEach(item => list.appendChild(el('li', null, item)));
    block.appendChild(list);
    box.appendChild(block);
  });
}

// Shows the Ghost Score, level and summary for an open gate. The count-down
// runs only when the gate has just opened.
function showOpenResult(ctx, justOpened) {
  const parts = ctx.gate.parts;
  refreshSpots(ctx);
  refreshGlossary(ctx);
  const score = getGhostScore({
    answers: ctx.answers,
    glossaryCount: ctx.gloss.count,
    unresolvedSpots: ctx.spots.count,
    unresolvedVows: unresolvedVows(ctx).length
  });
  stopScoreCount(ctx);
  parts.level.textContent = getGhostScoreLevel(score);
  parts.summary.textContent = buildSummaryText(ctx);
  const sections = computeSections(ctx);
  renderSections(ctx, sections);
  ctx.gate.copyText = parts.summary.textContent + '\n\n' + formatSummarySections(sections);
  parts.result.hidden = false;
  if (justOpened) {
    ctx.gate.stopCount = countdown(parts.score, 100, score, { duration: COUNTDOWN_MS });
  } else {
    parts.score.textContent = String(score);
  }
}

// Hides the score and summary while the gate is shut. No Ghost Score is shown.
function hideResult(ctx) {
  const parts = ctx.gate.parts;
  stopScoreCount(ctx);
  parts.score.textContent = '';
  parts.level.textContent = '';
  parts.summary.textContent = '';
  parts.sections.textContent = '';
  ctx.gate.copyText = '';
  parts.copyMessage.hidden = true;
  parts.result.hidden = true;
}

// Makes the Vowkeeper peek on the first unresolved vow, without taking focus.
function peekAtFirstVow(ctx, open) {
  if (open.length === 0) return;
  if (ctx.vk.mode === 'block' && ctx.vk.current === open[0]) return;
  showVow(ctx, open[0], 'block');
}

// Works out the gate state and redraws the page. Runs synchronously, so it
// finishes well inside 100 ms of the page showing, or of the last vow choice.
function evaluateGate(ctx) {
  if (!ctx.gate.parts) return;
  refreshSpots(ctx);
  refreshGlossary(ctx);
  const open = unresolvedVows(ctx);
  const progress = getGateProgress({
    answers: ctx.answers,
    unresolvedVows: open,
    unresolvedSpots: findOpenSpots(ctx).map(spot => spot.text),
    glossaryCount: ctx.gloss.count
  });
  const isOpen = progress.state === 'open';
  const justOpened = isOpen && !ctx.gate.wasOpen;
  paintGate(ctx, progress.state);
  renderReasons(ctx, progress.reasons);
  setGateText(ctx, gateText(progress.state));
  if (isOpen) {
    clearGateNotices(ctx);
    ctx.gate.popKey = '';
    showOpenResult(ctx, justOpened);
  } else {
    hideResult(ctx);
    showGateNotices(ctx, progress);
    peekAtFirstVow(ctx, open);
  }
  if (justOpened) batCelebration(ctx.container);
  ctx.mascot.react(isOpen ? 'gateOpen' : 'gateShut');
  if (justOpened) playFinalReveal(ctx);
  ctx.gate.wasOpen = isOpen;
}

// Floats copies of the tray cards to the centre and joins them into a document
// shape, while the ghost celebrates. Decorative only; the summary is already shown.
function playFinalReveal(ctx) {
  ctx.mascot.setExpression('celebrating');
  if (ctx.gate.stopAssembly) ctx.gate.stopAssembly();
  ctx.gate.stopAssembly = playAssembly(ctx.tray ? ctx.tray.cardSnapshots() : []);
}

// Runs after a vow choice: refreshes the spots, and the gate if it is on screen.
function handleVowsChanged(ctx) {
  refreshSpots(ctx);
  if (ctx.state.currentPage === GATE_PAGE) evaluateGate(ctx);
}

// Shows a message under the summary buttons.
function setCopyMessage(ctx, text) {
  const node = ctx.gate.parts.copyMessage;
  node.textContent = text;
  node.hidden = text === '';
  if (text !== '') popConfirmation(node);
}

// Shows or hides the Start over failure message. It sits beside the Start over
// button, so it is visible in every gate state.
function setClearMessage(ctx, text) {
  const node = ctx.gate.parts.clearMessage;
  node.textContent = text;
  node.hidden = text === '';
  if (text !== '') popConfirmation(node);
}

// Copies the summary text. Shows a success message, or a manual-copy message if
// the clipboard is missing or refuses. Never throws.
async function copySummary(ctx) {
  const text = ctx.gate.copyText || ctx.gate.parts.summary.textContent;
  try {
    await navigator.clipboard.writeText(text);
    setCopyMessage(ctx, COPY_OK_TEXT);
  } catch (error) {
    setCopyMessage(ctx, COPY_FAIL_TEXT);
  }
}

// Forgets everything typed and chosen in memory, after storage was cleared.
function resetInMemory(ctx) {
  ctx.saveTimers.forEach(timer => clearTimeout(timer));
  ctx.saveTimers.clear();
  ctx.answers = ctx.answers.map(() => '');
  ctx.inputs.forEach(input => { input.value = ''; });
  ctx.resolved = [];
  ctx.vk.seen.clear();
  ctx.spots.hidden.clear();
  ctx.sampleBox.checked = false;
  hideVowkeeper(ctx);
  ctx.handle = initSession(ctx.appId, ctx.questions, ctx.sessionId);
  ctx.gate.wasOpen = false;
  setSaveMessage(ctx, '');
  ctx.vowMessage.hidden = true;
  refreshSpots(ctx);
  refreshGlossary(ctx);
  updateCandles(ctx);
}

// "Start over": removes this app's stored data for the current session only
// (answers, completion flag, resolved spots and resolved vows), resets the
// page and returns to the sealed gate. If clearing fails, nothing is reset.
function startOver_(ctx) {
  if (typeof ctx.nextSessionId === 'function') {
    startNewSession(ctx);
    return;
  }
  ctx.saveTimers.forEach(timer => clearTimeout(timer));
  ctx.saveTimers.clear();
  const result = clearSessionData(ctx.appId, ctx.sessionId);
  if (result.failed) {
    setClearMessage(ctx, CLEAR_FAIL_TEXT);
    return;
  }
  setClearMessage(ctx, '');
  resetInMemory(ctx);
  hideResult(ctx);
  ctx.goToPage(0);
}

// Asks the app for the next session id. Returns a non-empty string, or null
// if the callback throws or returns anything else.
function requestNextSessionId(ctx) {
  try {
    const next = ctx.nextSessionId();
    return typeof next === 'string' && next.trim() !== '' ? next : null;
  } catch (error) {
    return null;
  }
}

// "Start over" when the app supplied nextSessionId: keeps the current session's
// stored data, saves what was typed, switches to the new session id, resets the
// page and returns to the sealed gate. An invalid id shows the failure message
// and changes nothing.
function startNewSession(ctx) {
  const next = requestNextSessionId(ctx);
  if (next === null) {
    setClearMessage(ctx, CLEAR_FAIL_TEXT);
    return;
  }
  flushSaves(ctx);
  setClearMessage(ctx, '');
  ctx.sessionId = next;
  resetInMemory(ctx);
  ctx.resolved = readResolvedVows(ctx.appId, ctx.sessionId);
  hideResult(ctx);
  ctx.goToPage(0);
  if (typeof ctx.onSessionChange === 'function') {
    try {
      ctx.onSessionChange(ctx.sessionId);
    } catch (error) {
      // An app callback must never break the story.
    }
  }
}

// Builds the header with the four progress candles. Returns { header, candles }.
function buildHeader() {
  const header = el('header', 'top');
  header.appendChild(el('b', 'logo', 'Workbook Ghost'));
  const wrap = el('div', 'candles');
  wrap.setAttribute('role', 'group');
  wrap.setAttribute('aria-label', 'Progress');
  const candles = [];
  for (let i = 0; i < QUESTION_COUNT; i++) {
    const candle = el('span', 'candle');
    const flame = el('span', null, '\uD83D\uDD6F\uFE0F');
    flame.setAttribute('aria-hidden', 'true');
    candle.appendChild(flame);
    candle.appendChild(el('small', 'candle-state', 'unlit'));
    candles.push(candle);
    wrap.appendChild(candle);
  }
  header.appendChild(wrap);
  return { header, candles };
}

// Builds every page and adds them to the book. Stores the parts on ctx.
function buildPages(ctx) {
  const gate = buildGatePage(ctx);
  const chapters = [0, 1, 2, 3].map(i => buildChapterPage(ctx, i));
  const test = buildGateTestPage(ctx);
  const parts = [gate, ...chapters, test];

  ctx.pages = parts.map(p => p.page);
  ctx.headings = parts.map(p => p.heading);
  ctx.inputs = chapters.map(c => c.input);
  ctx.sampleBox = gate.sample;
  ctx.welcome = gate.welcome;
  ctx.pages.forEach(page => ctx.book.appendChild(page));
}

// ---------------------------------------------------------------------------
// Showing pages
// ---------------------------------------------------------------------------

// Marks one page as the visible one and the rest as hidden to everyone,
// including screen readers. Earlier pages sit on the left, later on the right.
function showPage(ctx, target) {
  ctx.pages.forEach((page, i) => {
    const active = i === target;
    page.classList.toggle('on', active);
    page.classList.toggle('left', i < target);
    page.setAttribute('aria-hidden', active ? 'false' : 'true');
    page.inert = !active;
  });
}

// Moves keyboard focus: the answer box on chapters, the heading elsewhere.
function moveFocus(ctx, target) {
  const node = target >= 1 && target <= LAST_CHAPTER ? ctx.inputs[target - 1] : ctx.headings[target];
  if (node && ctx.pages[target] === ctx.pages[ctx.state.currentPage]) {
    node.focus({ preventScroll: true });
  }
}

// Schedules the focus move after the slide, or at once under reduced motion.
function scheduleFocus(ctx, target) {
  clearTimeout(ctx.focusTimer);
  const delay = reducedMotion() ? 0 : Math.min(FOCUS_DELAY_MS, SLIDE_MS + 50);
  ctx.focusTimer = setTimeout(() => moveFocus(ctx, target), delay);
}

// Updates the speech bubble for a page.
function updateCaption(ctx, target) {
  ctx.mascot.react('page', target);
}

// ---------------------------------------------------------------------------
// Answers, candles and saving
// ---------------------------------------------------------------------------

// Shows "Welcome back. N of 4 chapters are saved." on the sealed gate page
// when at least one answer has text. Hidden when none do. Text only.
function updateWelcome(ctx) {
  if (!ctx.welcome) return;
  const saved = ctx.answers.filter(answer => hasText(answer)).length;
  ctx.welcome.hidden = saved === 0;
  ctx.welcome.textContent = saved === 0
    ? ''
    : 'Welcome back. ' + saved + ' of ' + QUESTION_COUNT + ' chapters are saved.';
}

// Updates the four candles so a candle is lit only when its answer has text.
function updateCandles(ctx) {
  updateWelcome(ctx);
  ctx.candles.forEach((candle, i) => {
    const lit = hasText(ctx.answers[i]);
    candle.classList.toggle('lit', lit);
    candle.querySelector('.candle-state').textContent = lit ? 'lit' : 'unlit';
  });
}

// Shows or clears the save message under the book.
function setSaveMessage(ctx, text) {
  ctx.saveMessage.textContent = text;
  ctx.saveMessage.hidden = text === '';
}

// Saves one answer now. Never throws; shows a message if the write fails.
// The typed text stays in the box and in memory either way.
function saveNow(ctx, index) {
  try {
    submitResponse(ctx.handle, index, ctx.answers[index]);
    setSaveMessage(ctx, '');
  } catch (error) {
    setSaveMessage(ctx, 'The ghosts dropped your notes. Your text is still here, so try again.');
  }
}

// Saves every answer that is waiting for its debounce timer.
function flushSaves(ctx) {
  ctx.saveTimers.forEach((timer, index) => {
    clearTimeout(timer);
    ctx.saveTimers.delete(index);
    saveNow(ctx, index);
  });
}

// Waits 500 ms after the last keystroke, then saves that answer.
function scheduleSave(ctx, index) {
  clearTimeout(ctx.saveTimers.get(index));
  const timer = setTimeout(() => {
    ctx.saveTimers.delete(index);
    saveNow(ctx, index);
  }, SAVE_DEBOUNCE_MS);
  ctx.saveTimers.set(index, timer);
}

// Called on every keystroke in chapter box `index`.
function handleAnswerInput(ctx, index, value) {
  ctx.answers[index] = value;
  updateCandles(ctx);
  ctx.mascot.react('typing');
  scheduleSave(ctx, index);
  handleVowEdit(ctx);
  refreshSpots(ctx);
  refreshGlossary(ctx);
}

// Opt-in sample story: fills all four boxes when checked. Does nothing when
// unchecked, so the user's text is never wiped by accident.
function handleSampleToggle(ctx, checked) {
  const samples = ctx.sampleAnswers;
  if (!checked || !Array.isArray(samples)) return;
  for (let i = 0; i < QUESTION_COUNT; i++) {
    if (typeof samples[i] !== 'string') continue;
    ctx.inputs[i].value = samples[i];
    handleAnswerInput(ctx, i, samples[i]);
  }
}

// ---------------------------------------------------------------------------
// The Vowkeeper (task 9.2)
// ---------------------------------------------------------------------------
// ctx.vk holds: mode ('typing', 'block' or null), current (the vow text shown),
// timer (the 5 s hide timer), seen (vow texts already announced).
// ctx.resolved holds the resolved-vow records, in memory, even if saving fails.

// Builds the panel: a dialog with a live region, two buttons and the honesty note.
// Returns { panel, text, keep, release, note }.
function buildVowkeeperPanel() {
  const panel = el('div', 'vk');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'The Vowkeeper');
  const ghost = el('span', 'vg', '\uD83D\uDC7B\uD83D\uDCDC');
  ghost.setAttribute('aria-hidden', 'true');

  const body = el('div', 'vb');
  const text = el('div', 'vk-text');
  text.setAttribute('aria-live', 'polite');
  const row = el('div', 'row');
  const keep = makeButton('Keep my vow', true, () => {});
  const release = makeButton('Release it', false, () => {});
  row.append(keep, release);
  const note = el('p', 'honesty', HONESTY_NOTE);
  body.append(text, row, note);
  panel.append(ghost, body);
  return { panel, text, keep, release };
}

// Builds the panel inside the container, wires its buttons, and starts hidden.
// Also records the vows already in the answers so loading does not peek.
function buildVowkeeper(ctx) {
  const parts = buildVowkeeperPanel();
  ctx.vkParts = parts;
  parts.keep.onclick = () => chooseVow(ctx, 'kept');
  parts.release.onclick = () => chooseVow(ctx, 'released');
  ctx.vowMessage = el('p', 'story-error');
  ctx.vowMessage.setAttribute('role', 'status');
  ctx.vowMessage.hidden = true;
  ctx.saveMessage.after(ctx.vowMessage);
  ctx.container.appendChild(parts.panel);
  setPanelOpen(ctx, false);
  detectVows(ctx.answers, ctx.resolved).forEach(v => ctx.vk.seen.add(v));
}

// Opens or closes the panel. A closed panel cannot take focus or be read.
function setPanelOpen(ctx, open) {
  const panel = ctx.vkParts.panel;
  panel.classList.toggle('on', open);
  panel.setAttribute('aria-hidden', open ? 'false' : 'true');
  panel.inert = !open;
}

// Hides the panel, cancels the timer and forgets the vow being shown.
// The vow stays unresolved.
function hideVowkeeper(ctx) {
  clearTimeout(ctx.vk.timer);
  ctx.vk.timer = null;
  ctx.vk.mode = null;
  ctx.vk.current = null;
  setPanelOpen(ctx, false);
}

// Shows a vow in the panel. mode is 'typing' (auto-hides after 5 s, focus stays
// where it is) or 'block' (stays until a choice, no timer, even under reduced motion).
function showVow(ctx, vowText, mode) {
  const prefix = mode === 'block' ? 'Your vow is still open: ' : 'I heard a promise: ';
  ctx.vk.mode = mode;
  ctx.vk.current = vowText;
  ctx.vkParts.text.textContent = prefix + '\u201C' + vowText + '\u201D. Keep it or release it?';
  setPanelOpen(ctx, true);
  clearTimeout(ctx.vk.timer);
  ctx.vk.timer = null;
  if (mode === 'typing') {
    ctx.vk.timer = setTimeout(() => hideVowkeeper(ctx), VOW_HIDE_MS);
  }
}

// Returns the unresolved vows from answers 1 to 3, first in answer order.
function unresolvedVows(ctx) {
  return detectVows(ctx.answers, ctx.resolved);
}

// Opens the blocking panel on the first unresolved vow and moves focus into it.
function showBlockPanel(ctx, vowText) {
  showVow(ctx, vowText, 'block');
  ctx.vkParts.keep.focus({ preventScroll: true });
}

// Called when the user tries to leave chapter 3 going forward. Returns true if
// the move must be stopped because a vow is unresolved.
function blockLeavingChapterThree(ctx, target) {
  if (ctx.state.currentPage !== CHAPTER_THREE_PAGE || target <= CHAPTER_THREE_PAGE) {
    return false;
  }
  const open = unresolvedVows(ctx);
  if (open.length === 0) return false;
  showBlockPanel(ctx, open[0]);
  ctx.mascot.setSpeech('Nice try. The ghosts want your vow first. Keep it or release it.');
  return true;
}

// Called after every edit. Peeks for a new vow; keeps a blocking panel current.
function handleVowEdit(ctx) {
  const open = unresolvedVows(ctx);
  if (ctx.vk.mode === 'block') {
    if (open.length > 0) showVow(ctx, open[0], 'block');
    else hideVowkeeper(ctx);
  }
  const fresh = open.filter(v => !ctx.vk.seen.has(v));
  open.forEach(v => ctx.vk.seen.add(v));
  if (fresh.length > 0 && ctx.vk.mode !== 'block') {
    showVow(ctx, fresh[fresh.length - 1], 'typing');
  }
  if (fresh.length > 0) ctx.mascot.react('vowDetected');
  syncVowCards(ctx, ctx.ready ? ctx.vkParts.panel.getBoundingClientRect() : null);
}

// Saves the resolved list. If storage fails, the choice stays in memory and a
// "not saved" message is shown.
function saveResolvedVows(ctx) {
  const result = writeResolvedVows(ctx.appId, ctx.sessionId, ctx.resolved);
  const failed = !result || result.ok !== true;
  ctx.vowMessage.textContent = failed
    ? 'The ghosts dropped your vow. Your choice stands for this visit only.'
    : '';
  ctx.vowMessage.hidden = !failed;
}

// Updates the bubble, candles and any hooks that later tasks add (spots, gate).
function refreshAfterVowChoice(ctx, outcome) {
  ctx.mascot.react(outcome === 'kept' ? 'vowKept' : 'vowReleased');
  syncVowCards(ctx, null);
  updateCandles(ctx);
  if (typeof ctx.onVowsChanged === 'function') ctx.onVowsChanged();
}

// Records the user's choice for the vow on show, then shows the next vow
// (block mode) or hides the panel.
function chooseVow(ctx, outcome) {
  const current = ctx.vk.current;
  if (current === null) return;
  const wasBlock = ctx.vk.mode === 'block';
  ctx.resolved = resolveVow(ctx.resolved, current, outcome);
  saveResolvedVows(ctx);
  const open = unresolvedVows(ctx);
  if (wasBlock && open.length > 0) showBlockPanel(ctx, open[0]);
  else hideVowkeeper(ctx);
  refreshAfterVowChoice(ctx, outcome);
}

// ---------------------------------------------------------------------------
// Haunted spots (task 9.3)
// ---------------------------------------------------------------------------
// Spots come from the existing gap functions (assembleSummary). They are a
// separate list from vows: nothing here reads or changes ctx.resolved.
// ctx.spots holds: list (the <ul>), nodes (Map text -> <li>), hidden (Set of
// texts resolved or puffing in this view), message (save-failure text),
// timers (Set of puff timers).

// Builds the chapter 3 spots block. Returns the section element.
function buildSpotsSection(ctx) {
  const section = el('section', 'spots-block');
  ctx.spots.list = el('ul', 'spots');
  ctx.spots.message = el('p', 'story-error');
  ctx.spots.message.setAttribute('role', 'status');
  ctx.spots.message.hidden = true;
  section.append(el('h3', null, 'Haunted spots'), ctx.spots.list, ctx.spots.message);
  return section;
}

// Returns the current open spots as [{ text, index }]. The index is the
// position in the summary's gap list, which resolveGapItem expects.
// Spots resolved in this page view stay out even if saving failed.
function findOpenSpots(ctx) {
  ctx.answers.forEach((answer, i) => { ctx.handle.responses[i] = answer; });
  const summary = assembleSummary(ctx.handle);
  const open = [];
  summary.gaps.forEach((gap, index) => {
    if (!gap.resolved && !ctx.spots.hidden.has(gap.text)) open.push({ text: gap.text, index });
  });
  return open;
}

// Builds one spot row: the text and a Resolve button named after the spot.
function buildSpotItem(ctx, text) {
  const item = el('li', 'spot');
  const button = el('button', null, 'Resolve');
  button.type = 'button';
  button.setAttribute('aria-label', 'Resolve: ' + text);
  button.addEventListener('click', () => resolveSpot(ctx, text, item));
  const sentence = el('span', 'spot-text');
  appendHighlighted(sentence, text);
  item.append(sentence, el('span', 'spot-reason muted', describeReason(text)), button);
  return item;
}

// Shows or clears the "not saved" message under the spots list.
function setSpotMessage(ctx, text) {
  ctx.spots.message.textContent = text;
  ctx.spots.message.hidden = text === '';
}

// Saves one resolved spot through resolveGapItem. Finds the spot's current
// index first, because edits can move it. Never throws.
function saveSpot(ctx, text) {
  try {
    const gaps = assembleSummary(ctx.handle).gaps;
    const index = gaps.findIndex(gap => gap.text === text);
    if (index >= 0) resolveGapItem(ctx.sessionId, index);
    setSpotMessage(ctx, '');
  } catch (error) {
    setSpotMessage(ctx, 'The ghosts dropped that one. The spot stays cleared for this visit only.');
  }
}

// Removes a spot row now and refreshes the empty message and counts.
function removeSpotNode(ctx, text) {
  const node = ctx.spots.nodes.get(text);
  if (node) node.remove();
  ctx.spots.nodes.delete(text);
  refreshSpots(ctx);
}

// Resolves a spot: save, play the puff (600 ms or less), then remove the row.
// Under reduced motion the row goes at once.
function resolveSpot(ctx, text, item) {
  ctx.spots.hidden.add(text);
  saveSpot(ctx, text);
  ctx.mascot.react('spot');
  if (reducedMotion()) {
    removeSpotNode(ctx, text);
    return;
  }
  item.classList.add('gone');
  const timer = setTimeout(() => {
    ctx.spots.timers.delete(timer);
    removeSpotNode(ctx, text);
  }, PUFF_MS);
  ctx.spots.timers.add(timer);
}

// Brings the spot list up to date. Existing rows stay (so they keep flickering
// and puffing rows are not cut short); only missing rows are added or dropped.
function refreshSpots(ctx) {
  if (!ctx.spots.list) return;
  const open = findOpenSpots(ctx);
  const wanted = new Set(open.map(spot => spot.text));
  ctx.spots.nodes.forEach((node, text) => {
    if (!wanted.has(text) && !node.classList.contains('gone')) {
      node.remove();
      ctx.spots.nodes.delete(text);
    }
  });
  let foundNew = false;
  open.forEach(spot => {
    if (ctx.spots.nodes.has(spot.text)) return;
    const item = buildSpotItem(ctx, spot.text);
    ctx.spots.nodes.set(spot.text, item);
    ctx.spots.list.appendChild(item);
    foundNew = true;
  });
  ctx.spots.count = open.length;
  if (ctx.tray) ctx.tray.keep('open', open.map(spot => spot.text));
  if (foundNew && ctx.ready) ctx.mascot.react('spotFound');
  updateSpotEmptyText(ctx);
}

// Shows "No haunted spots right now." only when the list has no rows.
function updateSpotEmptyText(ctx) {
  const empty = ctx.spots.empty;
  const hasRows = ctx.spots.nodes.size > 0;
  if (hasRows && empty.parentNode) empty.remove();
  if (!hasRows && !empty.parentNode) ctx.spots.list.appendChild(empty);
}

// ---------------------------------------------------------------------------
// Glossary flip cards (task 9.3)
// ---------------------------------------------------------------------------
// Terms come from answer 4, one `term = meaning` line each. The engine's own
// glossary parser reads "TERM: definition", a different format, so this file
// reads the `=` lines itself and only uses the engine for nothing else.
// ctx.gloss holds: box (the card container), cards (Map term -> card record),
// hint (the empty-state element), count (current entry count).

// Takes answer text. Returns [{ term, meaning }] for each `term = meaning`
// line where both sides have text. A repeated term keeps its first position
// and takes the latest meaning.
function parseGlossaryLines(text) {
  const found = new Map();
  String(text || '').split(/\r?\n/).forEach(line => {
    const at = line.indexOf('=');
    if (at < 0) return;
    const term = line.slice(0, at).trim();
    const meaning = line.slice(at + 1).trim();
    if (term !== '' && meaning !== '') found.set(term, meaning);
  });
  return Array.from(found, ([term, meaning]) => ({ term, meaning }));
}

// Builds the chapter 4 glossary block. Returns the section element.
function buildGlossarySection(ctx) {
  const section = el('section', 'gloss-block');
  ctx.gloss.box = el('div', 'gl');
  ctx.gloss.hint = el('p', 'hint', GLOSSARY_HINT);
  section.append(el('h3', null, 'Glossary'), ctx.gloss.box, ctx.gloss.hint);
  return section;
}

// Turns a card over. Keeps aria-pressed and the visible face in step.
function toggleCard(card) {
  const showBack = card.button.getAttribute('aria-pressed') !== 'true';
  card.button.setAttribute('aria-pressed', showBack ? 'true' : 'false');
  card.button.classList.toggle('on', showBack);
}

// Enter and Space turn the card. Both are handled here so the page never
// scrolls on Space, and the native click that follows is cancelled.
function handleCardKey(event, card) {
  const isSpace = event.key === ' ' || event.key === 'Spacebar';
  if (event.key !== 'Enter' && !isSpace) return;
  event.preventDefault();
  if (event.type === 'keydown' && !event.repeat) toggleCard(card);
}

// Builds a flip card for one entry. Returns { button, front, back, meaning }.
function buildCard(entry) {
  const button = el('button', 'flip');
  button.type = 'button';
  button.setAttribute('aria-pressed', 'false');
  const inner = el('div', 'in');
  const front = el('div', 'face front', entry.term);
  const back = el('div', 'face back', entry.meaning);
  inner.append(front, back);
  button.appendChild(inner);
  const card = { button, front, back, meaning: entry.meaning };
  button.addEventListener('keydown', event => handleCardKey(event, card));
  button.addEventListener('keyup', event => handleCardKey(event, card));
  button.addEventListener('click', event => { toggleCard(card); });
  return card;
}

// Names the card for assistive tech with both the term and the meaning.
function nameCard(card, entry) {
  card.button.setAttribute('aria-label', entry.term + ': ' + entry.meaning);
}

// Plays the one-time entrance for a new card, then clears the marker class.
function introduceCard(ctx, card) {
  if (reducedMotion()) return;
  card.button.classList.add('new');
  const timer = setTimeout(() => {
    ctx.gloss.timers.delete(timer);
    card.button.classList.remove('new');
  }, CARD_INTRO_MS);
  ctx.gloss.timers.add(timer);
}

// Adds a card for a new term, or updates a card whose meaning changed.
// A changed card goes back to its front face; unchanged cards are not touched.
function syncCard(ctx, entry) {
  const known = ctx.gloss.cards.get(entry.term);
  if (!known) {
    const card = buildCard(entry);
    nameCard(card, entry);
    ctx.gloss.cards.set(entry.term, card);
    introduceCard(ctx, card);
    return card;
  }
  if (known.meaning !== entry.meaning) {
    known.meaning = entry.meaning;
    known.back.textContent = entry.meaning;
    nameCard(known, entry);
    known.button.setAttribute('aria-pressed', 'false');
    known.button.classList.remove('on');
  }
  return known;
}

// Puts cards in entry order, moving a card only when it is out of place.
function orderCards(ctx, cards) {
  cards.forEach((card, i) => {
    if (ctx.gloss.box.children[i] !== card.button) {
      ctx.gloss.box.insertBefore(card.button, ctx.gloss.box.children[i] || null);
    }
  });
}

// Brings the glossary cards up to date with answer 4. Stores the entry count.
function refreshGlossary(ctx) {
  if (!ctx.gloss.box) return;
  const entries = parseGlossaryLines(ctx.answers[LAST_CHAPTER - 1]);
  const terms = new Set(entries.map(entry => entry.term));
  ctx.gloss.cards.forEach((card, term) => {
    if (terms.has(term)) return;
    card.button.remove();
    ctx.gloss.cards.delete(term);
  });
  const before = ctx.gloss.cards.size;
  orderCards(ctx, entries.map(entry => syncCard(ctx, entry)));
  ctx.gloss.count = entries.length;
  if (ctx.tray) ctx.tray.keep('glossary', entries.map(entry => entry.term));
  if (ctx.ready && ctx.gloss.cards.size > before) ctx.mascot.react('termFound');
  ctx.gloss.hint.hidden = entries.length > 0;
}

// Clears timers that the spots and cards may still have waiting.
function stopSpotAndCardTimers(ctx) {
  ctx.spots.timers.forEach(timer => clearTimeout(timer));
  ctx.gloss.timers.forEach(timer => clearTimeout(timer));
}

// ---------------------------------------------------------------------------
// Knowledge tray fragments (task 18)
// ---------------------------------------------------------------------------
// The tray only shows what the existing logic already found. Nothing here
// changes answers, vows, spots or storage.

// Shows the unresolved vows as tray cards and drops cards for resolved ones.
// New cards fly in from fromRect (a DOMRect), or appear in place when it is null.
function syncVowCards(ctx, fromRect) {
  if (!ctx.tray) return;
  const open = unresolvedVows(ctx);
  ctx.tray.keep('vow', open);
  open.forEach(text => {
    const data = { title: text, text, detail: text, reason: 'Waiting for your choice: keep it or release it.' };
    ctx.tray.add('vow', text, data, fromRect);
  });
}

// Shows each open haunted spot as its own card, with the source sentence and why.
function syncSpotCards(ctx, fromRect) {
  findOpenSpots(ctx).forEach(spot => {
    const data = { title: spot.text, text: spot.text, detail: spot.text, reason: describeReason(spot.text) };
    ctx.tray.add('open', spot.text, data, fromRect);
  });
}

// Shows each term = meaning line as a glossary card.
function syncGlossaryCards(ctx, fromRect) {
  parseGlossaryLines(ctx.answers[LAST_CHAPTER - 1]).forEach(entry => {
    const line = entry.term + ' = ' + entry.meaning;
    ctx.tray.add('glossary', entry.term, { title: line, text: line, detail: line }, fromRect);
  });
}

// Called when the user presses Next on chapter rom (1 to 4). Sends the answer,
// and on chapters 3 and 4 the spots and glossary terms, into the tray.
// Returns true when the chapter had an answer.
function collectFragments(ctx, from) {
  if (!ctx.tray || from < 1 || from > LAST_CHAPTER) return false;
  const input = ctx.inputs[from - 1];
  const rect = input.getBoundingClientRect();
  const answer = ctx.answers[from - 1];
  const answered = hasText(answer);
  if (answered) {
    const data = { title: 'Chapter ' + from + ': ' + answer.trim(), text: answer, detail: answer.trim() };
    ctx.tray.add('answer', String(from), data, rect);
  }
  if (from >= CHAPTER_THREE_PAGE) syncSpotCards(ctx, rect);
  if (from === LAST_CHAPTER) syncGlossaryCards(ctx, rect);
  syncVowCards(ctx, rect);
  return answered;
}

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------

// Moves to page `target` (0 to 5). Ignores bad numbers. Returns true if it moved.
function navigate(ctx, target) {
  if (!Number.isInteger(target) || target < 0 || target >= PAGE_COUNT) return false;
  if (blockLeavingChapterThree(ctx, target)) return false;
  hideVowkeeper(ctx);
  flushSaves(ctx);
  const movedForward = target > ctx.state.currentPage;
  const completed = movedForward && collectFragments(ctx, ctx.state.currentPage);
  ctx.state.currentPage = target;
  ctx.container.dataset.page = String(target);
  showPage(ctx, target);
  updateCaption(ctx, target);
  if (completed) ctx.mascot.react('chapterDone');
  glideGhost(ctx.container);
  if (movedForward) chapterRunner(ctx.container);
  scheduleFocus(ctx, target);
  if (target !== GATE_PAGE) ctx.gate.popKey = '';
  if (target === GATE_PAGE) evaluateGate(ctx);
  return true;
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

// Makes one SVG element with the given class and attributes. Returns the element.
function svgNode(tag, className, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  if (className) node.setAttribute('class', className);
  Object.keys(attrs || {}).forEach(name => node.setAttribute(name, attrs[name]));
  return node;
}

// Builds a row of fence pickets as one path, from x = start to x = end. Returns a string.
function fencePath(start, end) {
  let d = '';
  for (let x = start; x < end; x += 26) {
    d += 'M' + x + ',500 V452 L' + (x + 6) + ',442 L' + (x + 12) + ',452 V500 Z ';
  }
  return d + 'M' + start + ',470 H' + end + ' V478 H' + start + ' Z';
}

// Builds the haunted villa silhouette: crooked house, two towers, pointed roofs,
// lit windows, bare trees, a fence and a moon. Takes nothing. Returns an SVG element.
// Decorative only: hidden from screen readers, not focusable. Colours come from CSS.
function buildVilla() {
  const svg = svgNode('svg', 'villa', {
    viewBox: '0 0 1200 500',
    preserveAspectRatio: 'xMidYMax slice',
    'aria-hidden': 'true',
    focusable: 'false'
  });
  svg.appendChild(svgNode('circle', 'v-moon', { cx: 880, cy: 110, r: 52 }));
  const shapes = [
    'M180,500 V300 M180,380 L130,320 L110,270 M180,350 L230,300 L250,240 M130,320 L90,310 M230,300 L275,298',
    'M1030,500 V310 M1030,390 L985,335 L970,280 M1030,360 L1080,310 L1095,250 M1080,310 L1125,305'
  ];
  shapes.forEach(d => svg.appendChild(svgNode('path', 'v-tree', { d })));
  const bodies = [
    '430,500 430,302 470,292 760,306 772,500',
    '415,304 585,166 592,160 786,314',
    '330,500 330,232 402,226 408,500',
    '314,234 366,108 422,230',
    '790,500 790,252 852,246 858,500',
    '774,254 822,148 874,248',
    '650,215 650,150 682,150 682,222'
  ];
  bodies.forEach(points => svg.appendChild(svgNode('polygon', 'v-body', { points })));
  svg.appendChild(svgNode('path', 'v-body', { d: fencePath(0, 300) }));
  svg.appendChild(svgNode('path', 'v-body', { d: fencePath(900, 1200) }));
  const windows = [[352, 270, 28, 44], [350, 360, 28, 44], [812, 292, 26, 42], [480, 340, 36, 52],
    [560, 340, 36, 52], [650, 345, 36, 52], [545, 225, 30, 40], [540, 430, 40, 70]];
  windows.forEach((w, i) => svg.appendChild(svgNode('rect', 'v-win v-win-' + (i % 4),
    { x: w[0], y: w[1], width: w[2], height: w[3] })));
  return svg;
}

// Builds the fixed background layer. It holds the blurred villa (lowest), then one wash
// per colour; the CSS shows the right wash from data-page and data-gate.
// Decorative: hidden from screen readers.
function buildWashLayer() {
  const layer = el('div', 'bgwash');
  layer.setAttribute('aria-hidden', 'true');
  layer.appendChild(buildVilla());
  ['magenta', 'blue', 'mint', 'amber', 'mix'].forEach(tone => layer.appendChild(el('i', 'w-' + tone)));
  return layer;
}

// Builds the shell: header, book, save message, mascot, atmosphere.
function buildShell(ctx) {
  const { container } = ctx;
  container.textContent = '';
  container.dataset.page = '0';
  container.dataset.gate = 'sealed';
  container.appendChild(buildWashLayer());
  driftFog(container);
  floatCreatures(container);

  const wrap = el('div', 'wrap');
  const head = buildHeader();
  ctx.candles = head.candles;
  ctx.book = el('main', 'book');
  ctx.saveMessage = el('p', 'story-error');
  ctx.saveMessage.setAttribute('role', 'status');
  ctx.saveMessage.hidden = true;
  ctx.tray = createFragmentTray();
  wrap.append(head.header, ctx.tray.root, ctx.book, ctx.saveMessage);
  container.appendChild(wrap);
  ctx.mascot = createMascot(container);
}

// Sets the accent colour on the page body, if there is one.
function applyAccent(accent) {
  if (typeof accent === 'string' && document.body) {
    document.body.dataset.accent = accent;
  }
}

// Starts the stored session. Returns a handle, or null after showing an error.
function startSession(container, options, sessionId) {
  try {
    return initSession(options.appId, options.questions, sessionId);
  } catch (error) {
    showSetupError(container, 'Story setup error: ' + error.message);
    return null;
  }
}

// Builds the object that carries all controller state and actions.
function createContext(container, options, handle, sessionId) {
  const ctx = {
    container,
    appId: options.appId,
    sessionId,
    questions: options.questions,
    sampleAnswers: options.sampleAnswers,
    nextSessionId: options.nextSessionId,
    onSessionChange: options.onSessionChange,
    handle,
    answers: handle.responses.map(r => (typeof r === 'string' ? r : '')),
    state: { currentPage: 0 },
    saveTimers: new Map(),
    focusTimer: null,
    resolved: readResolvedVows(options.appId, sessionId),
    vk: { mode: null, current: null, timer: null, seen: new Set() },
    spots: { list: null, nodes: new Map(), hidden: new Set(), timers: new Set(), count: 0, empty: el('li', 'muted', NO_SPOTS_TEXT) },
    gloss: { box: null, cards: new Map(), timers: new Set(), count: 0 }
  };
  ctx.goToPage = target => navigate(ctx, target);
  ctx.onAnswerInput = (index, value) => handleAnswerInput(ctx, index, value);
  ctx.onSampleToggle = checked => handleSampleToggle(ctx, checked);
  ctx.onVowsChanged = () => handleVowsChanged(ctx);
  ctx.gate = createGateState();
  return ctx;
}

// Scatters sparks in all directions wherever the page is clicked. Returns a remover.
function trackClicks(ctx) {
  const listener = event => {
    ctx.mascot.poke(event);
    clickPop(event.clientX, event.clientY);
  };
  document.addEventListener('click', listener);
  return () => document.removeEventListener('click', listener);
}

// Listens for the pointer so the ghost's eyes follow it. Returns a remover.
function trackPointer(ctx) {
  const listener = event => ctx.mascot.followPointer(event);
  document.addEventListener('pointermove', listener);
  return () => document.removeEventListener('pointermove', listener);
}

// Creates the story inside `container` and returns { goToPage, getState, destroy }.
//   container: the DOM element to fill.
//   options:   { appId, sessionId?, questions (exactly 4 of {id, text, required}),
//                accent, sampleAnswers? (array of 4 strings),
//                nextSessionId? () => string, onSessionChange? (sessionId) => void }
//   nextSessionId: optional. When given, "Start over" keeps the current session's
//                  data and switches to the id it returns (a non-empty string; if
//                  not, the failure message shows and nothing resets). When absent,
//                  "Start over" deletes the current session's data as before.
//   onSessionChange: optional. Called with the new id after such a switch.
//   goToPage(n)  - shows page 0 to 5; returns true if it moved.
//   getState()   - returns a copy: { appId, sessionId, currentPage, answers,
//                  glossaryCount, unresolvedSpots }.
//   destroy()    - saves waiting answers, stops timers and listeners, empties the container.
// Side effects: validates options first. If they are invalid it shows an error in the
// container and writes nothing. Otherwise it loads stored answers and writes answers
// to storage (through the engine) as the user types. It always starts on the sealed gate.
export function createStoryController(container, options) {
  const problem = findOptionsError(options);
  if (problem !== null) {
    showSetupError(container, problem);
    return createInertHandle();
  }
  const sessionId = options.sessionId || DEFAULT_SESSION_ID;
  const handle = startSession(container, options, sessionId);
  if (handle === null) return createInertHandle();

  const ctx = createContext(container, options, handle, sessionId);
  applyAccent(options.accent);
  buildShell(ctx);
  buildPages(ctx);
  buildVowkeeper(ctx);
  refreshSpots(ctx);
  refreshGlossary(ctx);
  updateCandles(ctx);
  syncVowCards(ctx, null);
  ctx.ready = true;
  showPage(ctx, 0);
  const stopPointer = trackPointer(ctx);
  const stopClicks = trackClicks(ctx);

  return {
    goToPage: target => ctx.goToPage(target),
    getState: () => ({
      appId: ctx.appId,
      sessionId: ctx.sessionId,
      currentPage: ctx.state.currentPage,
      answers: ctx.answers.slice(),
      glossaryCount: ctx.gloss.count,
      unresolvedSpots: ctx.spots.count
    }),
    destroy: () => {
      flushSaves(ctx);
      clearTimeout(ctx.focusTimer);
      clearTimeout(ctx.vk.timer);
      stopSpotAndCardTimers(ctx);
      if (ctx.gate.stopAssembly) ctx.gate.stopAssembly();
      stopGatePopups(ctx);
      ctx.tray.destroy();
      stopPointer();
      stopClicks();
      container.textContent = '';
    }
  };
}
