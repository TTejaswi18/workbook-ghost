// shared/knowledge-engine/gateProgress.js
// Pure three-state gate: "sealed", "ajar" or "open", plus the status cards that
// explain it. No DOM, no localStorage, no appId. It reuses getGateStatus for the
// sealed/open decision and never changes it.

import { getGateStatus } from './gateStatus.js';
import { splitSentences } from '../open-item-detection/vows.js';

const ANSWER_COUNT = 4;
const MAX_ISSUE_CARDS = 12;
const MAX_DETAIL_LENGTH = 60;

// Every status a card can have. Two of them ("Vow open", "To do") contain a
// space, so "one word" in this module means "one fixed status label".
export const GATE_STATUSES = [
  'Missing', 'Vow open', 'Pending', 'Blocked', 'Waiting', 'Follow-up',
  'To do', 'Unfinished', 'Done', 'More'
];

// Gap signal phrase (lower case, as gapDetector uses them) -> card status.
// "tbd" has no status in the task list, so it shares "Pending".
const SPOT_STATUS = [
  ['not done', 'Unfinished'],
  ['pending', 'Pending'],
  ['todo', 'To do'],
  ['follow up', 'Follow-up'],
  ['waiting on', 'Waiting'],
  ['blocked', 'Blocked'],
  ['tbd', 'Pending']
];

// True when value is a string with at least one non-whitespace character.
function isFilled(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

// Turns a vow or spot entry (string or { text }) into text, or '' if unusable.
function entryText(entry) {
  if (typeof entry === 'string') return entry;
  if (entry && typeof entry.text === 'string') return entry.text;
  return '';
}

// Puts text on one line and cuts it to 60 characters (ending with an ellipsis).
function oneLine(text) {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= MAX_DETAIL_LENGTH) return flat;
  return flat.slice(0, MAX_DETAIL_LENGTH - 1) + '\u2026';
}

// Returns the status word for a haunted spot: the earliest signal in its text.
function spotStatus(text) {
  const lower = text.toLowerCase();
  let best = null;
  SPOT_STATUS.forEach(([phrase, status]) => {
    const at = lower.indexOf(phrase);
    if (at >= 0 && (best === null || at < best.at)) best = { at, status };
  });
  return best ? best.status : 'Pending';
}

// Returns the first sentence of an answer, or the whole answer if none.
function firstSentence(answer) {
  const sentences = splitSentences(answer);
  return sentences.length > 0 ? sentences[0] : answer;
}

// Builds the issue cards (Missing, Vow open, spots, glossary), in that order.
function buildIssueCards(answers, vows, spots, glossaryCount) {
  const cards = [];
  for (let i = 0; i < ANSWER_COUNT; i += 1) {
    if (!isFilled(answers[i])) cards.push({ label: `Chapter ${i + 1}`, status: 'Missing', detail: '' });
  }
  vows.forEach((entry) => {
    const text = entryText(entry);
    if (text.trim() !== '') cards.push({ label: 'Vow', status: 'Vow open', detail: oneLine(text) });
  });
  spots.forEach((entry) => {
    const text = entryText(entry);
    if (text.trim() !== '') cards.push({ label: 'Haunted spot', status: spotStatus(text), detail: oneLine(text) });
  });
  if (glossaryCount === 0) cards.push({ label: 'Glossary', status: 'Missing', detail: '' });
  return cards;
}

// Builds one Done card per filled chapter.
function buildDoneCards(answers) {
  const cards = [];
  for (let i = 0; i < ANSWER_COUNT; i += 1) {
    if (isFilled(answers[i])) {
      cards.push({ label: `Chapter ${i + 1}`, status: 'Done', detail: oneLine(firstSentence(answers[i])) });
    }
  }
  return cards;
}

// Keeps at most 12 cards and adds an "and N more" card when some were cut.
function capCards(cards) {
  if (cards.length <= MAX_ISSUE_CARDS) return cards;
  const hidden = cards.length - MAX_ISSUE_CARDS;
  const kept = cards.slice(0, MAX_ISSUE_CARDS);
  kept.push({ label: `and ${hidden} more`, status: 'More', detail: '' });
  return kept;
}

// Turns the extra ajar conditions into short reason sentences.
function ajarReasons(spotCount, glossaryCount) {
  const reasons = [];
  if (spotCount > 0) reasons.push(`${spotCount} haunted spot${spotCount === 1 ? '' : 's'} still open.`);
  if (glossaryCount === 0) reasons.push('No glossary term yet.');
  return reasons;
}

// Takes: { answers, unresolvedVows, unresolvedSpots, glossaryCount }.
//   answers and unresolvedVows as for getGateStatus; unresolvedSpots is an
//   array of sentences or { text } records; glossaryCount is a number.
// Returns: { state, reasons, cards }.
//   state: "sealed" when getGateStatus says not open; "ajar" when it says open
//   but a spot is unresolved or glossaryCount is 0; otherwise "open".
//   cards: [{ label, status, detail }], at most 12 plus an "and N more" card.
// Side effects: none. Inputs are not changed. Never throws on bad input.
export function getGateProgress(input) {
  try {
    const safe = input && typeof input === 'object' ? input : {};
    const answers = Array.isArray(safe.answers) ? safe.answers : [];
    const vows = Array.isArray(safe.unresolvedVows) ? safe.unresolvedVows : [];
    const spots = Array.isArray(safe.unresolvedSpots) ? safe.unresolvedSpots : [];
    const glossaryCount = typeof safe.glossaryCount === 'number' && safe.glossaryCount > 0 ? safe.glossaryCount : 0;

    const gate = getGateStatus(answers, vows);
    const issues = buildIssueCards(answers, vows, spots, glossaryCount);
    const cards = capCards(issues.concat(buildDoneCards(answers)));

    if (!gate.open) return { state: 'sealed', reasons: gate.reasons.slice(), cards };
    const reasons = ajarReasons(spots.length, glossaryCount);
    return { state: reasons.length > 0 ? 'ajar' : 'open', reasons, cards };
  } catch (error) {
    return { state: 'sealed', reasons: [], cards: [] };
  }
}
