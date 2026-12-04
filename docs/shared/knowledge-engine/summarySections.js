// shared/knowledge-engine/summarySections.js
// Pure helper: sorts what the workbook knows into three honest piles.
//   Documented - answered content (and glossary terms that exist).
//   Missing    - empty answers, no glossary term, no recipient named.
//   Unverified - unresolved vows and unresolved haunted spots.
// No DOM, no storage, no appId. It never invents information: every item
// comes straight from the input.

// "Recipient named" rule: this app family has no question that asks who will
// receive the work. So a missing recipient is only reported when a question
// in the config clearly asks for one (its id or text contains the word
// "recipient") and that question's answer is empty. Otherwise it is not
// reported, because it cannot be detected reliably.
const RECIPIENT_WORD = /\brecipient\b/i;

// Returns true when a value is a string with non-whitespace text.
function filled(value) {
  return typeof value === 'string' && value.trim() !== '';
}

// Turns any value into a clean non-negative whole number.
function toCount(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

// Takes any value. Returns an array of non-empty trimmed strings from it.
function toTextList(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(filled).map(text => text.trim());
}

// Takes { questions, answers, glossaryCount, unresolvedVows, unresolvedSpots }.
//   questions       - array of { id, text } (extra fields ignored)
//   answers         - array of strings, index matches questions
//   glossaryCount   - number of glossary terms found
//   unresolvedVows  - array of vow sentences still unresolved
//   unresolvedSpots - array of haunted-spot sentences still unresolved
// Returns { documented, missing, unverified }. Each is { count, items } where
// items is an array of strings and count equals items.length.
// Side effects: none. Inputs are not changed. Never throws.
export function buildSummarySections(input) {
  const data = input && typeof input === 'object' ? input : {};
  const questions = Array.isArray(data.questions) ? data.questions : [];
  const answers = Array.isArray(data.answers) ? data.answers : [];
  const glossaryCount = toCount(data.glossaryCount);

  const documented = [];
  const missing = [];

  questions.forEach((question, i) => {
    const label = 'Chapter ' + (i + 1);
    if (filled(answers[i])) documented.push(label + ' is answered.');
    else missing.push(label + ' has no answer.');
  });

  if (glossaryCount > 0) documented.push(glossaryCount + (glossaryCount === 1 ? ' glossary term.' : ' glossary terms.'));
  else missing.push('No glossary term.');

  questions.forEach((question, i) => {
    const q = question && typeof question === 'object' ? question : {};
    const asksRecipient = RECIPIENT_WORD.test(String(q.id || '')) || RECIPIENT_WORD.test(String(q.text || ''));
    if (asksRecipient && !filled(answers[i])) missing.push('No recipient named.');
  });

  const unverified = toTextList(data.unresolvedVows).map(text => 'Vow: ' + text)
    .concat(toTextList(data.unresolvedSpots).map(text => 'Haunted spot: ' + text));

  return {
    documented: { count: documented.length, items: documented },
    missing: { count: missing.length, items: missing },
    unverified: { count: unverified.length, items: unverified }
  };
}

// Takes the object from buildSummarySections. Returns plain text lines for
// copying: three headings with counts, each followed by "- item" lines.
// Side effects: none.
export function formatSummarySections(sections) {
  const lines = [];
  [['DOCUMENTED', 'documented'], ['MISSING', 'missing'], ['UNVERIFIED', 'unverified']].forEach(([title, key]) => {
    const part = sections && sections[key] ? sections[key] : { count: 0, items: [] };
    lines.push(title + ' (' + part.count + ')');
    if (part.items.length === 0) lines.push('- Nothing here.');
    part.items.forEach(item => lines.push('- ' + item));
    lines.push('');
  });
  return lines.join('\n').trim();
}
