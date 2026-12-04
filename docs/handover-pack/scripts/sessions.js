// Pure helpers for Handover Pack session ids (no DOM, no storage).
// New handovers use ids like "hp-2026-12-03-1". They contain no underscores,
// because the store finds the session id by splitting a key at its last
// underscore. The older fixed id "wbg_hp_story" is still readable and counts
// as the oldest handover.

export const LEGACY_SESSION_ID = 'wbg_hp_story';
export const LEGACY_LABEL = 'Earlier handover';

const ID_PATTERN = /^hp-(\d{4}-\d{2}-\d{2})-(\d+)$/;
// New ids also carry the start time: hp-YYYY-MM-DD-HHMM-n.
const TIMED_ID_PATTERN = /^hp-(\d{4}-\d{2}-\d{2})-(\d{4})-(\d+)$/;

// Takes a session id. Returns { date, time, number } for a dated id, or null.
// time is "HHMM" for new ids and '' for the older hp-YYYY-MM-DD-n ids.
function parseSessionId(sessionId) {
  const timed = TIMED_ID_PATTERN.exec(sessionId);
  if (timed !== null) return { date: timed[1], time: timed[2], number: Number(timed[3]) };
  const match = ID_PATTERN.exec(sessionId);
  if (match === null) return null;
  return { date: match[1], time: '', number: Number(match[2]) };
}

// Takes a date string (yyyy-mm-dd), a time string (HHMM) and an array of
// existing ids. Returns "hp-<date>-<time>-<n>" where n is one more than the
// highest number already used with the same date and time (1 when none).
export function createTimedSessionId(dateString, timeString, existingIds) {
  let highest = 0;
  existingIds.forEach((id) => {
    const parsed = parseSessionId(id);
    const same = parsed !== null && parsed.date === dateString && parsed.time === timeString;
    if (same && parsed.number > highest) highest = parsed.number;
  });
  return `hp-${dateString}-${timeString}-${highest + 1}`;
}

// Takes a session id. Returns "HH:MM" for a timed id, otherwise ''.
function timeOf(sessionId) {
  const parsed = parseSessionId(sessionId);
  if (parsed === null || parsed.time === '') return '';
  return `${parsed.time.slice(0, 2)}:${parsed.time.slice(2)}`;
}

// Takes a session id and an array of all stored ids. Returns the distinct
// label, for example "Handover 3 · 2026-12-03 10:42". The number counts the
// stored handovers oldest first. The legacy id reads "Earlier handover".
export function entryLabel(sessionId, allIds) {
  const parsed = parseSessionId(sessionId);
  if (parsed === null) return LEGACY_LABEL;
  const oldestFirst = sortNewestFirst(allIds.concat(allIds.includes(sessionId) ? [] : [sessionId])).reverse();
  const position = oldestFirst.indexOf(sessionId) + 1;
  const time = timeOf(sessionId);
  return `Handover ${position} \u00b7 ${parsed.date}${time === '' ? '' : ` ${time}`}`;
}

// Takes a date string (yyyy-mm-dd) and an array of existing session ids.
// Returns a new id "hp-<date>-<n>" where n is one more than the highest number
// already used on that date (1 when none).
export function createSessionId(dateString, existingIds) {
  let highest = 0;
  existingIds.forEach((id) => {
    const parsed = parseSessionId(id);
    if (parsed !== null && parsed.time === '' && parsed.date === dateString && parsed.number > highest) {
      highest = parsed.number;
    }
  });
  return `hp-${dateString}-${highest + 1}`;
}

// Compares two session ids so that newer ones come first. Dated ids sort by
// date, then number. Any other id (such as the legacy one) comes after them.
function compareNewestFirst(a, b) {
  const pa = parseSessionId(a);
  const pb = parseSessionId(b);
  if (pa !== null && pb !== null) {
    if (pa.date !== pb.date) return pb.date.localeCompare(pa.date);
    if (pa.time !== pb.time) return pb.time.localeCompare(pa.time);
    return pb.number - pa.number;
  }
  if (pa !== null) return -1;
  if (pb !== null) return 1;
  return b.localeCompare(a);
}

// Takes an array of session ids. Returns a new array, newest first.
export function sortNewestFirst(sessionIds) {
  return sessionIds.slice().sort(compareNewestFirst);
}

// Takes an array of stored session ids. Returns the newest one, or null.
export function pickCurrentSessionId(sessionIds) {
  const sorted = sortNewestFirst(sessionIds);
  return sorted.length === 0 ? null : sorted[0];
}

// Takes a session id and whether it is finished. Returns the list label,
// for example "2026-12-03 (finished)" or "Earlier handover (unfinished)".
export function handoverLabel(sessionId, isFinished) {
  const parsed = parseSessionId(sessionId);
  const name = parsed === null ? LEGACY_LABEL : parsed.date;
  return `${name} (${isFinished ? 'finished' : 'unfinished'})`;
}
