// shared/knowledge-engine/entryStatus.js
// Pure status line for one saved entry. No DOM, no storage, no appId.
// It reuses getGateProgress for the gate state and never throws.

import { getGateProgress } from './gateProgress.js';

const CHAPTER_TOTAL = 4;

// True when value is a string with at least one non-whitespace character.
function isFilled(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

// Returns "1 thing" or "2 things" for a count and a singular noun.
function plural(count, noun) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

// Takes: { answers, unresolvedVows, unresolvedSpots, glossaryCount } (same
//   shape as getGateProgress; anything else is treated as empty).
// Returns: { answered, total, openVows, openSpots, gateState, text }.
//   answered counts non-empty answers among the first 4; total is 4;
//   gateState is "sealed", "ajar" or "open"; text is a one-line status such as
//   "2 of 4 chapters answered, 1 open vow, 0 open haunted spots, gate sealed".
// Side effects: none. Inputs are not changed. Never throws.
export function getEntryStatus(input) {
  try {
    const safe = input && typeof input === 'object' ? input : {};
    const answers = Array.isArray(safe.answers) ? safe.answers : [];
    const vows = Array.isArray(safe.unresolvedVows) ? safe.unresolvedVows : [];
    const spots = Array.isArray(safe.unresolvedSpots) ? safe.unresolvedSpots : [];
    let answered = 0;
    for (let i = 0; i < CHAPTER_TOTAL; i += 1) {
      if (isFilled(answers[i])) answered += 1;
    }
    const gateState = getGateProgress(safe).state;
    const text = `${answered} of ${CHAPTER_TOTAL} chapters answered, ${plural(vows.length, 'open vow')}, `
      + `${plural(spots.length, 'open haunted spot')}, gate ${gateState}`;
    return { answered, total: CHAPTER_TOTAL, openVows: vows.length, openSpots: spots.length, gateState, text };
  } catch (error) {
    return { answered: 0, total: CHAPTER_TOTAL, openVows: 0, openSpots: 0, gateState: 'sealed',
      text: `0 of ${CHAPTER_TOTAL} chapters answered, 0 open vows, 0 open haunted spots, gate sealed` };
  }
}

// Takes: any value and a maximum length. Returns the text on one line, cut to
// max characters with a trailing "…" when it was longer. Non-strings give ''.
// Never invents words: the result is always a prefix of the (flattened) input.
export function shortLine(value, max) {
  if (typeof value !== 'string') return '';
  const limit = typeof max === 'number' && max > 1 ? Math.floor(max) : 1;
  const flat = value.replace(/\s+/g, ' ').trim();
  if (flat.length <= limit) return flat;
  return `${flat.slice(0, limit - 1).trimEnd()}\u2026`;
}
