// Text export builder for the Handover Pack. No DOM, no localStorage, no Date.
// Everything that touches the outside world is passed in as arguments.

// Returns the Q&A part of the export as lines of text.
function qaLines(summary) {
  const lines = ['QUESTIONS & ANSWERS', ''];
  summary.qa.forEach((item) => lines.push(`Q: ${item.question}`, `A: ${item.response}`, ''));
  return lines;
}

// Returns the Glossary part of the export as lines of text.
function glossaryLines(glossary) {
  const lines = ['GLOSSARY'];
  if (glossary.length === 0) lines.push('No glossary entries.');
  glossary.forEach((entry) => lines.push(`- ${entry.term}: ${entry.definition || '(no definition)'}`));
  return lines;
}

// Returns the Unanswered and Gap List parts of the export as lines of text.
function gapLines(summary) {
  const lines = ['UNANSWERED QUESTIONS'];
  if (summary.unanswered.length === 0) lines.push('None');
  summary.unanswered.forEach((text) => lines.push(`- ${text}`));
  lines.push('', 'GAP LIST');
  if (summary.gaps.length === 0) lines.push('No gaps found');
  summary.gaps.forEach((gap) => lines.push(`- ${gap.text}${gap.resolved ? ' (resolved)' : ''}`));
  return lines;
}

// Returns the vows as [{ text, resolution }]. Takes the session responses, the
// saved vow records and a detectVows function. Resolution is "kept",
// "released" or "unresolved". No side effects.
export function listVows(responses, savedVows, detectVows) {
  return detectVows(responses, []).map((text) => {
    const record = savedVows.find((r) => r.text === text);
    return { text, resolution: record ? record.resolution : 'unresolved' };
  });
}

// Returns the Vows part of the export: one line per vow with its resolution,
// or a no-vows statement, then the Honesty_Note.
function vowLines(vows, honestyNote) {
  const lines = ['VOWS'];
  if (vows.length === 0) lines.push('No vows were found in answers 1 to 3.');
  vows.forEach((vow) => lines.push(`- ${vow.text} (${vow.resolution})`));
  lines.push('', `Note: ${honestyNote}`);
  return lines;
}

// Builds the full plain-text export. The existing content (answers, Glossary,
// Gap List) comes first and is unchanged; the vows section is added at the end.
// Takes the summary, the glossary list, the vows list and the Honesty_Note.
// Returns a string. No side effects.
export function summaryToText(summary, glossary, vows, honestyNote) {
  const head = ['HANDOVER PACK', `${summary.dateRange.start} to ${summary.dateRange.end}`, ''];
  return [
    ...head,
    ...qaLines(summary),
    ...glossaryLines(glossary),
    '',
    ...gapLines(summary),
    '',
    ...vowLines(vows, honestyNote),
  ].join('\n');
}
