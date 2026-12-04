/**
 * shared/tests/glossary.property.test.js — property-based tests for shared/glossary/glossary.js
 *
 * Feature: workbook-ghost, Property 4: Glossary upsert preserves all terms
 * Feature: workbook-ghost, Property 10: Glossary extraction pattern
 * Feature: workbook-ghost, Property 11: Glossary is always sorted alphabetically
 * Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5, 4.7
 *
 * Property 10: For any text string, every substring matching `TERM: definition`
 * (1–20 uppercase letters/digits, colon, 1–280 character definition) appears in
 * `extractEntries` output; no entry outside those bounds is included.
 *
 * All properties run a minimum of 100 iterations.
 */

import { describe, test, it, expect } from '@jest/globals';
import fc from 'fast-check';
import { extractEntries, sortEntries, mergeEntries } from '../glossary/glossary.js';

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

/**
 * A valid term: 1–20 uppercase letters (A-Z) or digits (0-9).
 */
const validTermArb = fc.stringMatching(/^[A-Z0-9]{1,20}$/);

/**
 * A valid definition: 1–280 printable characters that do not themselves
 * contain an embedded TERM: pattern at their start (which would cause the
 * regex to terminate the definition early).  We build a "safe" definition by
 * allowing any printable ASCII char, but filter out strings that start with an
 * uppercase-only word immediately followed by a colon, since the extraction
 * regex uses that as a lookahead boundary.
 *
 * We also exclude newlines to keep everything on one "line" and avoid any
 * regex edge cases around multi-line text.
 */
const safeDefCharArb = fc.char().filter(c => c !== '\n' && c !== '\r');

const validDefinitionArb = fc
  .stringOf(safeDefCharArb, { minLength: 1, maxLength: 180 })
  // Ensure the definition does not START with a bare TERM: sequence, which
  // would confuse the lookahead and truncate the definition we intend to embed.
  .filter(def => !/^[A-Z0-9]{1,20}:/.test(def))
  .filter(def => def.trim().length >= 1);

/**
 * Surrounding "noise" text: printable chars that contain no uppercase-only
 * word-colon pattern so they cannot accidentally form extra valid entries.
 */
const noiseArb = fc
  .stringOf(safeDefCharArb, { minLength: 0, maxLength: 60 })
  .filter(s => !/[A-Z0-9]{1,20}:/.test(s));

// ---------------------------------------------------------------------------
// Property 10 — Glossary extraction pattern
//
// Feature: workbook-ghost, Property 10: Glossary extraction pattern
// Validates: Requirements 4.2
// ---------------------------------------------------------------------------

describe('Property 10: Glossary extraction pattern', () => {

  // -------------------------------------------------------------------------
  // 10a: A valid TERM: definition embedded in noise is always extracted
  // -------------------------------------------------------------------------
  test('P10a: valid TERM: definition embedded in noise always appears in output', async () => {
    await fc.assert(
      fc.asyncProperty(
        validTermArb,
        validDefinitionArb,
        noiseArb,
        noiseArb,
        async (term, definition, prefix, suffix) => {
          // Build a string: <noise> TERM: definition <noise>
          // Space-separate to prevent the noise from accidentally prepending
          // characters that make the term part of a longer word.
          const text = `${prefix} ${term}: ${definition} ${suffix}`;
          const entries = extractEntries(text);

          // The term must appear in the output.
          const found = entries.some(e => e.term === term);
          if (!found) {
            throw new Error(
              `Term "${term}" not found in extractEntries output for input: ${JSON.stringify(text)}\n` +
              `Extracted: ${JSON.stringify(entries)}`
            );
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // -------------------------------------------------------------------------
  // 10b: No extracted entry has a term longer than 20 characters
  // -------------------------------------------------------------------------
  test('P10b: no extracted entry has a term longer than 20 characters', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 0, maxLength: 300 }),
        async (text) => {
          const entries = extractEntries(text);
          for (const entry of entries) {
            if (entry.term.length > 20) {
              throw new Error(
                `Entry term "${entry.term}" (length ${entry.term.length}) exceeds 20 characters`
              );
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // -------------------------------------------------------------------------
  // 10c: No extracted entry has a term shorter than 1 character
  // -------------------------------------------------------------------------
  test('P10c: no extracted entry has an empty term', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 0, maxLength: 300 }),
        async (text) => {
          const entries = extractEntries(text);
          for (const entry of entries) {
            if (entry.term.length < 1) {
              throw new Error(`Entry has an empty term`);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // -------------------------------------------------------------------------
  // 10d: No extracted entry has a definition longer than 280 characters
  // -------------------------------------------------------------------------
  test('P10d: no extracted entry has a definition longer than 280 characters', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 0, maxLength: 500 }),
        async (text) => {
          const entries = extractEntries(text);
          for (const entry of entries) {
            if (entry.definition.length > 280) {
              throw new Error(
                `Entry definition length ${entry.definition.length} exceeds 280 characters`
              );
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // -------------------------------------------------------------------------
  // 10e: No entry with a lowercase term is returned
  // -------------------------------------------------------------------------
  test('P10e: no entry has a lowercase term', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 0, maxLength: 300 }),
        async (text) => {
          const entries = extractEntries(text);
          for (const entry of entries) {
            if (/[a-z]/.test(entry.term)) {
              throw new Error(
                `Entry term "${entry.term}" contains lowercase characters`
              );
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // -------------------------------------------------------------------------
  // 10f: Invalid patterns are excluded — term > 20 chars, lowercase term,
  //      definition > 280 chars
  // -------------------------------------------------------------------------
  test('P10f: oversized terms (>20 chars) are never extracted as a single entry', async () => {
    // A term of exactly 21 uppercase letters followed by a definition
    // should not appear in the output with all 21 characters.
    const oversizedTermArb = fc.stringMatching(/^[A-Z]{21,30}$/);

    await fc.assert(
      fc.asyncProperty(
        oversizedTermArb,
        validDefinitionArb,
        async (oversizedTerm, definition) => {
          const text = `${oversizedTerm}: ${definition}`;
          const entries = extractEntries(text);

          // If anything is extracted the term must be at most 20 chars
          // (the regex may extract a prefix of the oversized term).
          for (const entry of entries) {
            if (entry.term.length > 20) {
              throw new Error(
                `Oversized term fragment "${entry.term}" (length ${entry.term.length}) was extracted`
              );
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('P10f: lowercase-only terms are never extracted', async () => {
    const lowercaseTermArb = fc.stringMatching(/^[a-z]{1,20}$/);

    await fc.assert(
      fc.asyncProperty(
        lowercaseTermArb,
        validDefinitionArb,
        async (lcTerm, definition) => {
          const text = `${lcTerm}: ${definition}`;
          const entries = extractEntries(text);

          const hasLowerTerm = entries.some(e => e.term.toLowerCase() === lcTerm);
          if (hasLowerTerm) {
            throw new Error(
              `Lowercase term "${lcTerm}" was incorrectly extracted`
            );
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ---------------------------------------------------------------------------
// Property 11 — Glossary is always sorted alphabetically
//
// Feature: workbook-ghost, Property 11: Glossary is always sorted alphabetically
// Validates: Requirements 4.4
// ---------------------------------------------------------------------------

describe('Property 11: Glossary is always sorted alphabetically', () => {

  /**
   * Generates a valid GlossaryEntry term: 1–20 uppercase letters or digits.
   */
  const termArb = fc.stringOf(
    fc.mapToConstant(
      { num: 26, build: i => String.fromCharCode(65 + i) }, // A-Z
      { num: 10, build: i => String.fromCharCode(48 + i) }  // 0-9
    ),
    { minLength: 1, maxLength: 20 }
  );

  /**
   * Generates an array of GlossaryEntry objects with unique terms.
   * Covers empty arrays, single-entry arrays, and arrays with many entries.
   */
  const entriesArb = fc
    .array(
      fc.record({
        term: termArb,
        definition: fc.string({ minLength: 1, maxLength: 280 }),
      }),
      { minLength: 0, maxLength: 30 }
    )
    .map(entries => {
      // Deduplicate by term so the input mirrors real glossary semantics.
      const seen = new Set();
      return entries.filter(e => {
        if (seen.has(e.term)) return false;
        seen.add(e.term);
        return true;
      });
    });

  it(
    'returns every entry exactly once in ascending alphabetical order and does not mutate the input',
    () => {
      fc.assert(
        fc.property(entriesArb, (entries) => {
          // Snapshot the original order before calling sortEntries.
          const originalTermOrder = entries.map(e => e.term);

          const result = sortEntries(entries);

          // 1. Result length equals input length (no entries dropped or added).
          expect(result).toHaveLength(entries.length);

          // 2. Every term from the input appears in the result exactly once.
          const inputTermsSorted = entries.map(e => e.term).sort();
          const resultTermsSorted = result.map(e => e.term).sort();
          expect(resultTermsSorted).toEqual(inputTermsSorted);

          // 3. Adjacent pairs satisfy result[i].term <= result[i+1].term
          //    (ascending alphabetical order via localeCompare).
          for (let i = 0; i < result.length - 1; i++) {
            expect(result[i].term.localeCompare(result[i + 1].term)).toBeLessThanOrEqual(0);
          }

          // 4. The input array is not mutated — original order unchanged.
          expect(entries.map(e => e.term)).toEqual(originalTermOrder);
        }),
        { numRuns: 100 }
      );
    }
  );
});

// ---------------------------------------------------------------------------
// Property 4 — Glossary upsert preserves all terms
//
// Feature: workbook-ghost, Property 4: Glossary upsert preserves all terms
// Validates: Requirements 4.1, 4.3, 4.5, 4.7
// ---------------------------------------------------------------------------

/**
 * Characters allowed in a glossary term: uppercase A–Z and digits 0–9.
 */
const TERM_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('');

/**
 * Produces a valid term: 1–20 characters from TERM_CHARS.
 */
const upsertTermArb = fc.stringOf(fc.constantFrom(...TERM_CHARS), { minLength: 1, maxLength: 20 });

/**
 * Produces a non-empty definition string (1–280 chars).
 */
const nonEmptyDefinitionArb = fc.string({ minLength: 1, maxLength: 280 });

/**
 * Produces either a non-empty definition or an empty string (to test the
 * no-overwrite case).
 */
const anyDefinitionArb = fc.oneof(nonEmptyDefinitionArb, fc.constant(''));

/**
 * Array of existing GlossaryEntry objects; definitions are always non-empty.
 */
const existingEntriesArb = fc.array(
  fc.record({ term: upsertTermArb, definition: nonEmptyDefinitionArb }),
  { minLength: 0, maxLength: 20 }
);

/**
 * Array of incoming GlossaryEntry objects; definitions may be empty to trigger
 * the no-overwrite path in mergeEntries.
 */
const incomingEntriesArb = fc.array(
  fc.record({ term: upsertTermArb, definition: anyDefinitionArb }),
  { minLength: 0, maxLength: 20 }
);

/**
 * Collapses an array of entries into a Map<term, definition> using
 * last-write-wins (mirrors how mergeEntries seeds its own map).
 *
 * @param {Array<{term: string, definition: string}>} entries
 * @returns {Map<string, string>}
 */
function toMap(entries) {
  const m = new Map();
  for (const { term, definition } of entries) {
    m.set(term, definition);
  }
  return m;
}

describe('Property 4: Glossary upsert preserves all terms', () => {
  /**
   * Sub-property 4a: Every term from `existing` appears in the merged result.
   */
  test('P4a — every existing term is present in the merge result', () => {
    fc.assert(
      fc.property(existingEntriesArb, incomingEntriesArb, (existing, incoming) => {
        const result = mergeEntries(existing, incoming);
        const resultTerms = new Set(result.map(e => e.term));

        for (const { term } of existing) {
          expect(resultTerms.has(term)).toBe(true);
        }
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Sub-property 4b: Every term from `incoming` appears in the merged result.
   */
  test('P4b — every incoming term is present in the merge result', () => {
    fc.assert(
      fc.property(existingEntriesArb, incomingEntriesArb, (existing, incoming) => {
        const result = mergeEntries(existing, incoming);
        const resultTerms = new Set(result.map(e => e.term));

        for (const { term } of incoming) {
          expect(resultTerms.has(term)).toBe(true);
        }
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Sub-property 4c: For overlapping terms where the incoming definition is
   * non-empty, the merged definition equals the incoming definition.
   *
   * When `incoming` contains the same term multiple times we take the last
   * occurrence (last-write-wins), which mirrors how mergeEntries iterates.
   */
  test('P4c — non-empty incoming definition overwrites existing definition', () => {
    fc.assert(
      fc.property(existingEntriesArb, incomingEntriesArb, (existing, incoming) => {
        const existingMap = toMap(existing);
        const incomingMap = toMap(incoming); // last-write-wins view

        const result = mergeEntries(existing, incoming);
        const resultMap = toMap(result);

        for (const [term, incomingDef] of incomingMap) {
          if (existingMap.has(term) && incomingDef.trim() !== '') {
            expect(resultMap.get(term)).toBe(incomingDef);
          }
        }
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Sub-property 4d: For overlapping terms where the incoming definition is
   * empty (or whitespace-only), the existing definition is preserved.
   */
  test('P4d — empty incoming definition does not overwrite existing definition', () => {
    fc.assert(
      fc.property(existingEntriesArb, incomingEntriesArb, (existing, incoming) => {
        const existingMap = toMap(existing);
        const incomingMap = toMap(incoming); // last-write-wins view

        const result = mergeEntries(existing, incoming);
        const resultMap = toMap(result);

        for (const [term, incomingDef] of incomingMap) {
          if (existingMap.has(term) && incomingDef.trim() === '') {
            expect(resultMap.get(term)).toBe(existingMap.get(term));
          }
        }
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Sub-property 4e: The result contains no duplicate terms.
   */
  test('P4e — merge result has no duplicate terms', () => {
    fc.assert(
      fc.property(existingEntriesArb, incomingEntriesArb, (existing, incoming) => {
        const result = mergeEntries(existing, incoming);
        const terms = result.map(e => e.term);
        const uniqueTerms = new Set(terms);

        expect(terms.length).toBe(uniqueTerms.size);
      }),
      { numRuns: 100 }
    );
  });
});
