/**
 * shared/glossary/glossary.js — Glossary extraction, merging, and sorting utilities.
 *
 * A GlossaryEntry is a plain object: { term: string, definition: string }
 *   - term:       1–20 uppercase letters (A-Z) or digits (0-9)
 *   - definition: 1–280 characters (trailing whitespace stripped)
 *
 * No DOM, no I/O. All functions are pure and return new arrays.
 */

/**
 * Regex that matches a TERM (1–20 uppercase letters/digits) followed by a
 * colon, optional whitespace, and a definition of up to 280 characters.
 * The lookahead stops the definition before the next TERM: pattern or end-of-string.
 */
const ENTRY_PATTERN = /\b([A-Z0-9]{1,20}):\s*(.{1,280}?)(?=[A-Z0-9]{1,20}:|$)/g;

/**
 * Scans a text string for glossary entries of the form `TERM: definition`.
 *
 * @param {string} text - Any free-text string to scan.
 * @returns {Array<{term: string, definition: string}>} Array of extracted entries.
 *   Each entry has a `term` (1–20 uppercase letters/digits) and a `definition`
 *   (1–280 characters, trailing whitespace stripped). Entries whose term or
 *   definition fall outside those bounds are excluded.
 *   Returns an empty array when no matches are found.
 */
export function extractEntries(text) {
  if (typeof text !== 'string' || text.length === 0) {
    return [];
  }

  const entries = [];
  // Reset lastIndex before each use to avoid state leaking between calls.
  ENTRY_PATTERN.lastIndex = 0;

  let match;
  while ((match = ENTRY_PATTERN.exec(text)) !== null) {
    const term = match[1];
    const definition = match[2].trimEnd();

    // Guard: enforce bounds explicitly (the regex already constrains term
    // length, but we double-check definition after trimming).
    if (
      term.length >= 1 &&
      term.length <= 20 &&
      definition.length >= 1 &&
      definition.length <= 280
    ) {
      entries.push({ term, definition });
    }
  }

  return entries;
}

/**
 * Merges an array of incoming GlossaryEntry objects into an existing array,
 * applying upsert semantics.
 *
 * Rules:
 *   - If the incoming entry's term already exists, its definition overwrites
 *     the existing one — UNLESS the incoming definition is empty or
 *     whitespace-only, in which case the existing definition is kept.
 *   - If the incoming term is new, it is always added regardless of definition.
 *
 * @param {Array<{term: string, definition: string}>} existing - Current glossary entries.
 * @param {Array<{term: string, definition: string}>} incoming - New entries to merge in.
 * @returns {Array<{term: string, definition: string}>} A new merged array; inputs are not mutated.
 */
export function mergeEntries(existing, incoming) {
  // Build a map keyed by term so lookups are O(1).
  const map = new Map(existing.map(entry => [entry.term, entry.definition]));

  for (const entry of incoming) {
    const isEmptyDefinition = typeof entry.definition !== 'string' || entry.definition.trim() === '';

    if (map.has(entry.term)) {
      // Only overwrite if the incoming definition is non-empty.
      if (!isEmptyDefinition) {
        map.set(entry.term, entry.definition);
      }
    } else {
      // New term: always add it.
      map.set(entry.term, entry.definition);
    }
  }

  return Array.from(map.entries()).map(([term, definition]) => ({ term, definition }));
}

/**
 * Returns a new array of GlossaryEntry objects sorted alphabetically by term
 * (ascending, locale-aware). The input array is not mutated.
 *
 * @param {Array<{term: string, definition: string}>} entries - Entries to sort.
 * @returns {Array<{term: string, definition: string}>} A new sorted array.
 */
export function sortEntries(entries) {
  return [...entries].sort((a, b) => a.term.localeCompare(b.term));
}
