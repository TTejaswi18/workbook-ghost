// shared/knowledge-engine/gateStatus.js
// Pure gate evaluation. No DOM, no localStorage, no app-specific logic.

const ANSWER_COUNT = 4;

// True when value is a string with at least one non-whitespace character.
function isFilled(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

// Turns one unresolved vow entry into its full text.
// Accepts a plain string or a { text } record; anything else becomes a string.
function vowText(entry) {
  if (typeof entry === 'string') return entry;
  if (entry && typeof entry.text === 'string') return entry.text;
  return String(entry);
}

// Takes: answers (array; only indexes 0 to 3 count, anything missing, null,
// non-string or whitespace-only is empty) and unresolvedVows (array of vow
// sentences; a non-array is treated as empty).
// Returns: { open, reasons }. reasons holds one message per empty answer
// (chapter number, ascending), then one message per unresolved vow containing
// its full text, in the order received. open is true only when reasons is empty.
// Side effects: none. Inputs are never changed and nothing throws.
export function getGateStatus(answers, unresolvedVows) {
  const answerList = Array.isArray(answers) ? answers : [];
  const vowList = Array.isArray(unresolvedVows) ? unresolvedVows : [];
  const reasons = [];

  for (let i = 0; i < ANSWER_COUNT; i += 1) {
    if (!isFilled(answerList[i])) {
      reasons.push(`Chapter ${i + 1} has no answer yet.`);
    }
  }

  vowList.forEach((entry) => {
    reasons.push(`Unresolved vow: ${vowText(entry)}`);
  });

  return { open: reasons.length === 0, reasons };
}
