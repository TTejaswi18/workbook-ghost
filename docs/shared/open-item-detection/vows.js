// shared/open-item-detection/vows.js
// Pure vow-detection helpers plus resolved-vow storage. No DOM, no appId literals.

const VOW_KEYWORD_PATTERN = new RegExp(
  "(?<![\\w])(?:" +
    "i will|i['\u2019]ll|we will|promise|promised|vow|vowed|" +
    "by\\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow)" +
    ")(?![\\w])",
  'i'
);

const VOW_ANSWER_COUNT = 3;
const VALID_RESOLUTIONS = ['kept', 'released'];

// Builds the localStorage key for an app's resolved vows.
function vowsKey(appId, sessionId) {
  return `wbg_${appId}_${sessionId}_vows`;
}

// Returns the text of a resolved entry (record or plain string), or null.
function resolvedText(entry) {
  if (typeof entry === 'string') return entry.trim();
  if (entry && typeof entry.text === 'string') return entry.text.trim();
  return null;
}

// True when value is a well-formed {text, resolution} record.
function isValidRecord(record) {
  return (
    record !== null &&
    typeof record === 'object' &&
    typeof record.text === 'string' &&
    VALID_RESOLUTIONS.includes(record.resolution)
  );
}

// Takes: a string. Returns: an array of trimmed, non-empty sentences, split on
// . ! ? and line breaks. Non-strings give []. No side effects.
export function splitSentences(text) {
  if (typeof text !== 'string') return [];
  return text
    .split(/[.!?\r\n]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

// Takes: a sentence string. Returns: true if it matches a vow keyword rule
// (case-insensitive, whole words). Non-strings return false. No side effects.
export function isVow(sentence) {
  if (typeof sentence !== 'string') return false;
  return VOW_KEYWORD_PATTERN.test(sentence);
}

// Takes: answers (array of strings; only indexes 0-2 are read) and
// resolvedVows (records or strings). Returns: a new array of unresolved vow
// sentences, ordered by answer then sentence, without duplicates.
// Bad input is tolerated. Arguments are never changed.
export function detectVows(answers, resolvedVows) {
  if (!Array.isArray(answers)) return [];
  const resolvedTexts = new Set();
  if (Array.isArray(resolvedVows)) {
    resolvedVows.forEach((entry) => {
      const text = resolvedText(entry);
      if (text !== null) resolvedTexts.add(text);
    });
  }
  const seen = new Set();
  const found = [];
  for (let i = 0; i < VOW_ANSWER_COUNT; i += 1) {
    splitSentences(answers[i]).forEach((sentence) => {
      if (!isVow(sentence) || seen.has(sentence)) return;
      seen.add(sentence);
      if (!resolvedTexts.has(sentence)) found.push(sentence);
    });
  }
  return found;
}

// Takes: resolved (array of records), vowText (string), outcome ('kept' or
// 'released'). Returns: a new array where the record for the trimmed text is
// replaced in place, or appended if new. The input array is not changed.
export function resolveVow(resolved, vowText, outcome) {
  const list = Array.isArray(resolved) ? resolved : [];
  const text = typeof vowText === 'string' ? vowText.trim() : '';
  const record = { text, resolution: outcome };
  const index = list.findIndex((entry) => resolvedText(entry) === text);
  if (index === -1) return [...list, record];
  return list.map((entry, i) => (i === index ? record : entry));
}

// Takes: appId, sessionId. Returns: an array of valid {text, resolution}
// records, or [] if the key is missing, not valid JSON, or malformed.
// Reads localStorage only. Never throws and never deletes the stored value.
export function readResolvedVows(appId, sessionId) {
  try {
    const raw = localStorage.getItem(vowsKey(appId, sessionId));
    if (raw === null || raw === undefined) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isValidRecord)) return [];
    return parsed.map((r) => ({ text: r.text, resolution: r.resolution }));
  } catch (error) {
    return [];
  }
}

// Takes: appId, sessionId, resolved (array of records). Returns: {ok:true},
// or {ok:false, error} if storage fails. Writes one localStorage key.
// Never throws.
export function writeResolvedVows(appId, sessionId, resolved) {
  try {
    localStorage.setItem(vowsKey(appId, sessionId), JSON.stringify(resolved));
    return { ok: true };
  } catch (error) {
    return { ok: false, error };
  }
}
