// Handover Pack UI.
// The story itself (pages, Vowkeeper, gate, score) is drawn by the shared
// createStoryController. This file only supplies appId, questions, accent and
// sample answers, and keeps the text export and "clear all data".
// All text is set with textContent (no innerHTML).
import {
  initSession,
  loadSession,
  getAllSessionIds,
  getGlossary,
  assembleSummary,
  clearAllData,
  countEntries,
  isStorageAvailable,
  createStoryController,
  popConfirmation,
  detectVows,
  readResolvedVows,
  writeResolvedVows,
  getEntryStatus,
  shortLine,
  isEntryClosed,
  setEntryClosed,
  HONESTY_NOTE,
} from '../../shared/index.js';
import { questions } from './questions.js';
import { summaryToText, listVows } from './exportText.js';
import {
  createTimedSessionId,
  sortNewestFirst,
  pickCurrentSessionId,
  entryLabel,
} from './sessions.js';

const APP_ID = 'handover-pack';
const ACCENT = 'purple';
const FIRST_WORDS_LENGTH = 40; // first words of chapter 1 shown in lists
const CARD_LINE_LENGTH = 80; // one chapter answer on the Last handover card
// The handover being written now. Set at start and when Start over begins a
// new handover. The older fixed id "wbg_hp_story" is still read as a past one.
let currentSessionId = '';
// The story has exactly four chapters, so it uses the first four questions.
// The question text in questions.js is not changed.
const STORY_QUESTIONS = questions.slice(0, 4);

// Opt-in sample story. Answers 1 to 3 hold one promise each so the Vowkeeper
// can be tried out. They are only used if the user ticks the sample box.
const SAMPLE_ANSWERS = [
  'I look after month-end reporting. I promised Meena the totals by Friday.',
  'The bank file upload is pending.\nGLOSSARY = the shared ledger we reconcile against',
  'I will send the handover notes by Monday.',
  'Credentials are kept in the team password manager.',
];

// ---------------------------------------------------------------------------
// Small DOM helpers
// ---------------------------------------------------------------------------

// Creates an element with optional class and text. Returns the element.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Creates a button with a label and click handler. Returns the button.
function button(label, onClick, className) {
  const btn = el('button', className || 'btn', label);
  btn.type = 'button';
  btn.addEventListener('click', onClick);
  return btn;
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

// Returns today's date as yyyy-mm-dd (local time).
function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

// Returns the current time as HHMM (local time).
function timeString() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
}

// Builds the summary text of one stored handover. Returns a string, or null
// when that session has no stored answers.
function buildTextFor(sessionId) {
  initSession(APP_ID, STORY_QUESTIONS, sessionId); // sets the active app
  const handle = loadSession(sessionId);
  if (!handle) return null;
  const saved = readResolvedVows(APP_ID, sessionId);
  const vows = listVows(handle.responses, saved, detectVows);
  return summaryToText(assembleSummary(handle), getGlossary(), vows, HONESTY_NOTE);
}

// Builds the export text for the current handover (string, or null if empty).
function buildExportText() {
  return buildTextFor(currentSessionId);
}

// ---------------------------------------------------------------------------
// Sessions (every handover is kept; Start over begins a new one)
// ---------------------------------------------------------------------------

// Picks the handover to show at start: the newest stored one, or a new id.
function chooseSessionId() {
  initSession(APP_ID, STORY_QUESTIONS); // sets the active app so ids can be listed
  const current = pickCurrentSessionId(getAllSessionIds());
  return current !== null ? current : createTimedSessionId(todayString(), timeString(), []);
}

// Makes the id for the next handover and stores an empty vows list under it,
// so a reload still finds it as the newest handover. Returns the new id.
function makeNextSessionId() {
  initSession(APP_ID, STORY_QUESTIONS);
  const used = getAllSessionIds().concat(currentSessionId);
  const next = createTimedSessionId(todayString(), timeString(), used);
  writeResolvedVows(APP_ID, next, []);
  return next;
}

// Describes one stored handover: label, first words of chapter 1 (from the
// answer only), the status line, open vows, open haunted spots, each chapter
// answer and the closed flag. labelIds are the ids that count toward "Handover N".
function describeEntry(sessionId, handle, labelIds) {
  const answers = handle.responses;
  const unresolvedVows = detectVows(answers, readResolvedVows(APP_ID, sessionId));
  const unresolvedSpots = assembleSummary(handle).gaps.filter((gap) => !gap.resolved);
  const status = getEntryStatus({
    answers,
    unresolvedVows,
    unresolvedSpots,
    glossaryCount: getGlossary().length,
  });
  return {
    sessionId,
    label: entryLabel(sessionId, labelIds),
    first: shortLine(answers[0], FIRST_WORDS_LENGTH),
    statusText: status.text,
    answers,
    openVows: unresolvedVows.map((vow) => (typeof vow === 'string' ? vow : vow.text)),
    openSpots: unresolvedSpots.map((gap) => gap.text),
    closed: isEntryClosed(sessionId),
  };
}

// Returns every stored handover that has answers (plus the current one),
// newest first, as described entries. Includes the current handover.
function listAllHandovers() {
  initSession(APP_ID, STORY_QUESTIONS);
  const withData = [];
  sortNewestFirst(getAllSessionIds()).forEach((id) => {
    const handle = loadSession(id);
    if (handle) withData.push({ id, handle });
  });
  const labelIds = withData.map((item) => item.id);
  if (!labelIds.includes(currentSessionId)) labelIds.push(currentSessionId);
  return withData.map((item) => describeEntry(item.id, item.handle, labelIds));
}

// Returns the past handovers (every stored one except the current), newest
// first. Sessions with no answers are left out.
function listPastHandovers() {
  return listAllHandovers().filter((entry) => entry.sessionId !== currentSessionId);
}

// Downloads the export as handover-YYYY-MM-DD.txt (side effect: triggers a
// download). Shows a message instead when there is nothing to export.
function exportText(message) {
  const text = buildExportText();
  if (text === null) {
    message.textContent = 'There is nothing to export yet.';
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  const fileName = `handover-${todayString()}.txt`;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  message.textContent = `Saved ${fileName} to your Downloads folder.`;
  popConfirmation(message);
}

// ---------------------------------------------------------------------------
// Export and settings panel
// ---------------------------------------------------------------------------

// Runs the clear. On success reloads the page; on failure shows a message.
function runClearAll(message) {
  let result;
  try {
    result = clearAllData(APP_ID);
  } catch (error) {
    result = { removed: 0, failed: true };
  }
  if (result.failed) {
    message.textContent = 'Your data could not be deleted. No entries were removed.';
    return;
  }
  window.location.reload();
}

// Builds the clear-all control with a confirmation step.
function buildClearControl(message) {
  const wrap = el('div', 'row');
  wrap.appendChild(button('Clear all data', () => {
    const count = countEntries(APP_ID);
    message.textContent = `This will permanently delete ${count} stored ${count === 1 ? 'entry' : 'entries'}.`;
    wrap.replaceChildren(
      button('Delete everything', () => runClearAll(message), 'btn main'),
      button('Cancel', renderPanel, 'btn'),
    );
  }, 'btn'));
  return wrap;
}

// Builds one list row: the label button (shows the summary), the first words
// of chapter 1, the status line as text, and Keep / Close (or Reopen).
function buildEntryRow(entry, summaryBox, onChange) {
  const row = el('li', 'entry-row');
  row.appendChild(button(entry.label, () => {
    const text = buildTextFor(entry.sessionId);
    summaryBox.textContent = text === null ? 'There is nothing to show.' : text;
    summaryBox.hidden = false;
  }, 'btn'));
  if (entry.first !== '') row.appendChild(el('p', 'entry-first', `Chapter 1: ${entry.first}`));
  row.appendChild(el('p', 'entry-status', `Status: ${entry.statusText}${entry.closed ? ', closed' : ''}`));
  const actions = el('div', 'row');
  if (entry.closed) {
    actions.appendChild(button('Reopen', () => onChange(entry.sessionId, false, 'Reopened.'), 'btn'));
  } else {
    actions.appendChild(button('Keep', () => onChange(entry.sessionId, false, 'Kept. It stays in the open list.'), 'btn'));
    actions.appendChild(button('Close', () => onChange(entry.sessionId, true, 'Closed. You can reopen it from the Closed list.'), 'btn'));
  }
  row.appendChild(actions);
  return row;
}

// Builds a heading plus a list for some entries.
function buildEntryGroup(title, entries, emptyText, summaryBox, onChange) {
  const group = el('section', 'entry-group');
  group.appendChild(el('h3', null, title));
  if (entries.length === 0) group.appendChild(el('p', 'pack-message', emptyText));
  const list = el('ul', 'pack-list');
  entries.forEach((entry) => list.appendChild(buildEntryRow(entry, summaryBox, onChange)));
  group.appendChild(list);
  return group;
}

// Builds the past handovers: open ones first, closed ones in a "Closed" group.
// Keep and Close change only the closed flag; nothing is deleted.
function buildHistory(summaryBox) {
  const past = listPastHandovers();
  const wrap = el('section', 'history');
  if (past.length === 0) wrap.appendChild(el('p', 'pack-message', 'No past handovers yet.'));
  const onChange = (sessionId, closed, note) => {
    setEntryClosed(sessionId, closed);
    renderPanel(note);
    renderLastHandover();
  };
  wrap.appendChild(buildEntryGroup('Open', past.filter((e) => !e.closed),
    'No open past handovers.', summaryBox, onChange));
  wrap.appendChild(buildEntryGroup('Closed', past.filter((e) => e.closed),
    'Nothing is closed.', summaryBox, onChange));
  return wrap;
}

// ---------------------------------------------------------------------------
// Last handover card (summary of the previous employee's work)
// ---------------------------------------------------------------------------

// Picks the entry for the card: the newest past handover that is not closed,
// otherwise the newest past one, otherwise null.
function pickLastHandover(past) {
  const open = past.find((entry) => !entry.closed);
  if (open) return open;
  return past.length > 0 ? past[0] : null;
}

// Builds a heading plus a bullet list of short lines (nothing when empty).
function buildLineList(title, lines, parent) {
  if (lines.length === 0) return;
  parent.appendChild(el('p', null, title));
  const list = el('ul');
  lines.forEach((line) => list.appendChild(el('li', null, shortLine(line, CARD_LINE_LENGTH))));
  parent.appendChild(list);
}

// Fills the "Last handover" card above the story, or hides it when there is
// no previous handover. Runs at start, after Start over and after Keep/Close.
function renderLastHandover() {
  const card = document.getElementById('last-handover');
  if (!card) return;
  const entry = pickLastHandover(listPastHandovers());
  if (entry === null) {
    card.hidden = true;
    card.replaceChildren();
    return;
  }
  const chapters = entry.answers.slice(0, STORY_QUESTIONS.length).map((answer, index) => {
    const line = shortLine(answer, CARD_LINE_LENGTH);
    return `Chapter ${index + 1}: ${line === '' ? '(no answer)' : line}`;
  });
  card.replaceChildren(
    el('h2', null, 'Last handover'),
    el('p', null, entry.label),
    el('p', 'last-status', `Status: ${entry.statusText}${entry.closed ? ', closed' : ''}`),
  );
  const list = el('ul');
  chapters.forEach((line) => list.appendChild(el('li', null, line)));
  card.appendChild(list);
  buildLineList('Open vows:', entry.openVows, card);
  buildLineList('Open haunted spots:', entry.openSpots, card);
  card.hidden = false;
}

// Fills the past handovers, export and settings panel. Runs at start, each
// time the panel is opened and after Start over.
function renderPanel(note) {
  const panel = document.getElementById('pack');
  const summaryBox = el('pre', 'pack-summary');
  summaryBox.hidden = true;
  const message = el('p', 'pack-message');
  message.setAttribute('role', 'status');
  if (typeof note === 'string') message.textContent = note;
  const exportRow = el('div', 'row');
  exportRow.appendChild(button('Export as .txt', () => exportText(message), 'btn'));
  panel.replaceChildren(
    el('summary', null, 'Past handovers, export and settings'),
    buildHistory(summaryBox),
    summaryBox,
    exportRow,
    buildClearControl(message),
    message,
  );
}

// ---------------------------------------------------------------------------
// Startup
// ---------------------------------------------------------------------------

// Shows the storage warning banner when localStorage is unavailable.
function showStorageBanner() {
  if (isStorageAvailable()) return;
  const banner = document.getElementById('banner');
  banner.className = 'warning-banner';
  banner.textContent = 'Warning: browser storage is unavailable. Your data will be lost when you close this page.';
}

// Starts the app: story first, then the export panel.
function start() {
  showStorageBanner();
  try {
    currentSessionId = chooseSessionId();
    createStoryController(document.getElementById('story'), {
      appId: APP_ID,
      sessionId: currentSessionId,
      questions: STORY_QUESTIONS,
      accent: ACCENT,
      sampleAnswers: SAMPLE_ANSWERS,
      nextSessionId: makeNextSessionId,
      onSessionChange: (sessionId) => {
        currentSessionId = sessionId;
        renderPanel();
        renderLastHandover();
      },
    });
    renderPanel();
    renderLastHandover();
    document.getElementById('pack').addEventListener('toggle', (event) => {
      if (event.target.open) renderPanel();
    });
  } catch (error) {
    document.getElementById('story').textContent = `The app could not start: ${error.message}`;
  }
}

start();
