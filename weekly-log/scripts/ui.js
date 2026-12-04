// Weekly Log UI.
// The story itself (pages, Vowkeeper, gate, score) is drawn by the shared
// createStoryController. This file only supplies appId, questions, accent and
// sample answers, and keeps the ISO-week log: session ids, past weeks, the JSON
// export and "clear all data". All text is set with textContent (no innerHTML).
import {
  initSession,
  loadSession,
  assembleSummary,
  getGlossary,
  getAllSessionIds,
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
  el,
  button,
  todayString,
  showStorageBanner,
  buildClearControl,
  buildEntryRow,
} from '../../shared/index.js';
import { questions } from './questions.js';
import { getISOWeekRange } from './weekUtils.js';
import { buildExportObject } from './exportBuilder.js';
import { parseAttemptId, nextAttemptId, newestAttemptId, weekLabel } from './sessions.js';

const APP_ID = 'weekly-log';
const ACCENT = 'orange';
const WEEK_START_LENGTH = 10; // "yyyy-mm-dd"

// Opt-in sample story. Answers 1 to 3 hold one promise each so the Vowkeeper
// can be tried out. They are only used if the user ticks the sample box.
const SAMPLE_ANSWERS = [
  'Shipped the invoice report. I promised Meena the totals by Friday.',
  'The bank file upload is pending.\nGLOSSARY = the shared ledger we reconcile against',
  'I will send the handover notes by Monday.',
  'Budget review on Tuesday. The team agreed to freeze new requests.',
];

// ---------------------------------------------------------------------------
// Week and session helpers (existing ISO-week log)
// ---------------------------------------------------------------------------

// Returns the week start embedded in a session id, or '' if absent.
function weekStartOf(sessionId) {
  const prefix = sessionId.slice(0, WEEK_START_LENGTH);
  return /^\d{4}-\d{2}-\d{2}$/.test(prefix) ? prefix : '';
}

// Returns a date range for a session id, falling back to today's week.
function dateRangeFor(sessionId) {
  const start = weekStartOf(sessionId);
  if (start === '') return getISOWeekRange(new Date());
  const [y, m, d] = start.split('-').map(Number);
  return getISOWeekRange(new Date(y, m - 1, d));
}

// Returns handles for every stored session that has data, newest first.
function listSessions() {
  const handles = [];
  for (const id of getAllSessionIds()) {
    const handle = loadSession(id);
    if (handle) {
      handle.dateRange = dateRangeFor(id);
      handles.push(handle);
    }
  }
  handles.sort((a, b) => b.dateRange.start.localeCompare(a.dateRange.start)
    || attemptOf(b.sessionId) - attemptOf(a.sessionId)
    || b.sessionId.localeCompare(a.sessionId));
  return handles;
}

// Returns the attempt number of a session id (1 for ids of another shape).
function attemptOf(sessionId) {
  const parsed = parseAttemptId(sessionId);
  return parsed === null ? 1 : parsed.attempt;
}

// The entry being written now. Set at start and when Start over begins a new
// attempt. Every older attempt stays stored.
let currentSessionId = '';

// Picks the session id for the story: the newest attempt of the current ISO
// week if one is stored, otherwise a new id that starts with the week start.
function chooseSessionId() {
  const weekStart = getISOWeekRange(new Date()).start;
  const newest = newestAttemptId(weekStart, getAllSessionIds());
  if (newest !== null) return newest;
  const existing = listSessions().find((h) => weekStartOf(h.sessionId) === weekStart);
  return existing ? existing.sessionId : nextAttemptId(weekStart, []);
}

// Makes the id for the next attempt of this week and stores an empty vows list
// under it, so a reload still finds it as the newest attempt. Returns the id.
function makeNextSessionId() {
  initSession(APP_ID, questions);
  const weekStart = weekStartOf(currentSessionId) || getISOWeekRange(new Date()).start;
  const next = nextAttemptId(weekStart, getAllSessionIds().concat(currentSessionId));
  writeResolvedVows(APP_ID, next, []);
  return next;
}

// Describes one stored entry for the list: label, first words of chapter 1
// (from the answer only), the status line and whether it is closed.
function describeEntry(handle) {
  const answers = handle.responses;
  const unresolvedVows = detectVows(answers, readResolvedVows(APP_ID, handle.sessionId));
  const unresolvedSpots = assembleSummary(handle).gaps.filter((gap) => !gap.resolved);
  const status = getEntryStatus({
    answers,
    unresolvedVows,
    unresolvedSpots,
    glossaryCount: getGlossary().length,
  });
  return {
    sessionId: handle.sessionId,
    handle,
    label: weekLabel(handle.sessionId),
    first: shortLine(answers[0], 40),
    statusText: status.text,
    closed: isEntryClosed(handle.sessionId),
  };
}

// ---------------------------------------------------------------------------
// Summary text (past weeks)
// ---------------------------------------------------------------------------

// Returns the whole summary as plain text.
function summaryToText(summary) {
  const lines = ['Date Range', `${summary.dateRange.start} to ${summary.dateRange.end}`, ''];
  lines.push('Questions & Answers');
  summary.qa.forEach((item) => lines.push(`Q: ${item.question}`, `A: ${item.response}`, ''));
  lines.push('Unanswered Questions');
  summary.unanswered.forEach((text) => lines.push(`- ${text}`));
  lines.push('', 'Gaps');
  if (summary.gaps.length === 0) lines.push('No gaps found');
  summary.gaps.forEach((gap) => lines.push(`- ${gap.text}${gap.resolved ? ' (resolved)' : ''}`));
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

// Builds the export object from stored completed sessions. The pure work is
// done in exportBuilder.js; this passes in the storage and date helpers.
function buildExport() {
  const completed = listSessions().filter((h) => h.isComplete);
  return buildExportObject(completed, {
    appId: APP_ID,
    today: todayString(),
    assembleSummary,
    getGlossary,
    detectVows,
    readResolvedVows,
    honestyNote: HONESTY_NOTE,
  });
}

// Downloads all completed sessions and the glossary as worklog-YYYY-MM-DD.json.
// Then shows "Saved <filename> ..." in the given status message element.
function exportData(message) {
  const json = JSON.stringify(buildExport(), null, 2);
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  const fileName = `worklog-${todayString()}.json`;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  message.textContent = `Saved ${fileName} to your Downloads folder.`;
  popConfirmation(message);
}

// ---------------------------------------------------------------------------
// Past weeks panel (history, export, clear all data)
// ---------------------------------------------------------------------------

// Options for a saved-entry row: the label (the entry being written now is
// marked "(current)"), what the label button shows, and whether Keep/Close
// buttons appear (the current entry has none).
function rowOptions(entry, summaryBox) {
  const isCurrent = entry.sessionId === currentSessionId;
  return {
    label: isCurrent ? `${entry.label} (current)` : entry.label,
    onShow: () => {
      summaryBox.textContent = summaryToText(assembleSummary(entry.handle));
      summaryBox.hidden = false;
    },
    showActions: !isCurrent,
  };
}

// Builds a heading plus a list for some entries.
function buildEntryGroup(title, entries, emptyText, summaryBox, onChange) {
  const group = el('section', 'entry-group');
  group.appendChild(el('h3', null, title));
  if (entries.length === 0) group.appendChild(el('p', 'log-message', emptyText));
  const list = el('ul', 'log-list');
  entries.forEach((entry) => list.appendChild(buildEntryRow(entry, rowOptions(entry, summaryBox), onChange)));
  group.appendChild(list);
  return group;
}

// Builds the past weeks: every stored entry, open ones first, closed ones in
// their own "Closed" group. Keep and Close change only the closed flag.
function buildHistory(summaryBox) {
  const entries = listSessions().map(describeEntry);
  const wrap = el('section', 'history');
  wrap.appendChild(el('h2', null, 'Past weeks'));
  const onChange = (sessionId, closed, note) => {
    setEntryClosed(sessionId, closed);
    renderLog(note);
  };
  wrap.appendChild(buildEntryGroup('Open', entries.filter((e) => !e.closed),
    'No saved entries yet.', summaryBox, onChange));
  wrap.appendChild(buildEntryGroup('Closed', entries.filter((e) => e.closed),
    'Nothing is closed.', summaryBox, onChange));
  return wrap;
}

// Fills the log panel. Runs at start and each time the panel is opened.
function renderLog(note) {
  const panel = document.getElementById('log');
  const summaryBox = el('pre', 'log-summary');
  summaryBox.hidden = true;
  const message = el('p', 'log-message');
  message.setAttribute('role', 'status');
  if (typeof note === 'string') message.textContent = note;
  const exportRow = el('div', 'row');
  exportRow.appendChild(button('Export data', () => exportData(message), 'btn'));
  panel.replaceChildren(
    el('summary', null, 'Past weeks, export and settings'),
    buildHistory(summaryBox),
    summaryBox,
    exportRow,
    buildClearControl(APP_ID, message, renderLog),
    message,
  );
}

// ---------------------------------------------------------------------------
// Startup
// ---------------------------------------------------------------------------

// Starts the app: story first, then the past-weeks panel.
function start() {
  showStorageBanner();
  try {
    initSession(APP_ID, questions); // sets the active app so the log can list sessions
    currentSessionId = chooseSessionId();
    createStoryController(document.getElementById('story'), {
      appId: APP_ID,
      sessionId: currentSessionId,
      questions,
      accent: ACCENT,
      sampleAnswers: SAMPLE_ANSWERS,
      nextSessionId: makeNextSessionId,
      onSessionChange: (sessionId) => {
        currentSessionId = sessionId;
        renderLog();
      },
    });
    renderLog();
    document.getElementById('log').addEventListener('toggle', (event) => {
      if (event.target.open) renderLog();
    });
  } catch (error) {
    document.getElementById('story').textContent = `The app could not start: ${error.message}`;
  }
}

start();
