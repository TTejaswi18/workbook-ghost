/**
 * shared/tests/glossary.test.js — Unit tests for shared/glossary/glossary.js
 *
 * Covers:
 *   - extractEntries: valid matches, boundary lengths, non-matching inputs
 *   - mergeEntries: upsert semantics (new term, overwrite, keep-on-empty)
 *   - sortEntries: ordering, stability, single-entry
 */

import { describe, it, expect } from '@jest/globals';
import { extractEntries, mergeEntries, sortEntries } from '../glossary/glossary.js';

// ---------------------------------------------------------------------------
// extractEntries
// ---------------------------------------------------------------------------

describe('extractEntries', () => {
  // --- valid patterns ---

  it('extracts a single TERM: definition entry', () => {
    const result = extractEntries('FOO: a simple definition');
    expect(result).toEqual([{ term: 'FOO', definition: 'a simple definition' }]);
  });

  it('extracts multiple entries from one string', () => {
    const result = extractEntries('ALPHA: first entry BETA: second entry');
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ term: 'ALPHA', definition: 'first entry' });
    expect(result[1]).toEqual({ term: 'BETA', definition: 'second entry' });
  });

  it('strips trailing whitespace from the definition', () => {
    const result = extractEntries('TERM: hello world   ');
    expect(result[0].definition).toBe('hello world');
  });

  it('handles digits in the term', () => {
    const result = extractEntries('VAR1: some value');
    expect(result).toEqual([{ term: 'VAR1', definition: 'some value' }]);
  });

  // --- boundary lengths ---

  it('accepts a 1-character term', () => {
    const result = extractEntries('A: single char term');
    expect(result).toEqual([{ term: 'A', definition: 'single char term' }]);
  });

  it('accepts a 20-character term (all uppercase letters)', () => {
    const term = 'ABCDEFGHIJKLMNOPQRST'; // exactly 20 chars
    const result = extractEntries(`${term}: definition text`);
    expect(result).toEqual([{ term, definition: 'definition text' }]);
  });

  it('accepts a 20-character term with digits', () => {
    const term = 'A1B2C3D4E5F6G7H8I9J0'; // exactly 20 chars
    const result = extractEntries(`${term}: boundary term`);
    expect(result).toEqual([{ term, definition: 'boundary term' }]);
  });

  it('accepts a 1-character definition', () => {
    const result = extractEntries('X: a');
    expect(result).toEqual([{ term: 'X', definition: 'a' }]);
  });

  it('accepts a 280-character definition', () => {
    const definition = 'x'.repeat(280);
    const result = extractEntries(`TERM: ${definition}`);
    expect(result).toHaveLength(1);
    expect(result[0].definition).toBe(definition);
  });

  // --- non-matching strings ---

  it('returns empty array for lowercase term', () => {
    const result = extractEntries('foo: lowercase term');
    expect(result).toEqual([]);
  });

  it('returns empty array for mixed-case term', () => {
    const result = extractEntries('Foo: mixed case');
    expect(result).toEqual([]);
  });

  it('returns empty array for a term longer than 20 characters', () => {
    const longTerm = 'ABCDEFGHIJKLMNOPQRSTU'; // 21 chars
    const result = extractEntries(`${longTerm}: too long`);
    expect(result).toEqual([]);
  });

  it('returns empty array when there is no colon', () => {
    const result = extractEntries('TERM definition without colon');
    expect(result).toEqual([]);
  });

  it('returns empty array for an empty string', () => {
    expect(extractEntries('')).toEqual([]);
  });

  it('returns empty array for a non-string input', () => {
    expect(extractEntries(null)).toEqual([]);
    expect(extractEntries(undefined)).toEqual([]);
    expect(extractEntries(42)).toEqual([]);
  });

  it('definition longer than 280 chars is truncated/excluded by the regex bounds', () => {
    // The regex captures at most 280 chars; a 281-char run will not produce a
    // 281-char definition — the extra character is left outside the match.
    const long = 'y'.repeat(281);
    const result = extractEntries(`TERM: ${long}`);
    // Either nothing is returned or the definition length <= 280.
    if (result.length > 0) {
      expect(result[0].definition.length).toBeLessThanOrEqual(280);
    }
  });
});

// ---------------------------------------------------------------------------
// mergeEntries
// ---------------------------------------------------------------------------

describe('mergeEntries', () => {
  it('adds a new term that does not exist in the existing glossary', () => {
    const existing = [{ term: 'ALPHA', definition: 'first' }];
    const incoming = [{ term: 'BETA', definition: 'second' }];
    const result = mergeEntries(existing, incoming);

    expect(result).toHaveLength(2);
    expect(result.find(e => e.term === 'BETA')).toEqual({ term: 'BETA', definition: 'second' });
  });

  it('overwrites an existing term when the incoming definition is non-empty', () => {
    const existing = [{ term: 'TERM', definition: 'old definition' }];
    const incoming = [{ term: 'TERM', definition: 'new definition' }];
    const result = mergeEntries(existing, incoming);

    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({ term: 'TERM', definition: 'new definition' });
  });

  it('keeps the existing definition when the incoming definition is an empty string', () => {
    const existing = [{ term: 'TERM', definition: 'keep this' }];
    const incoming = [{ term: 'TERM', definition: '' }];
    const result = mergeEntries(existing, incoming);

    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({ term: 'TERM', definition: 'keep this' });
  });

  it('keeps the existing definition when the incoming definition is whitespace-only', () => {
    const existing = [{ term: 'TERM', definition: 'keep this' }];
    const incoming = [{ term: 'TERM', definition: '   ' }];
    const result = mergeEntries(existing, incoming);

    expect(result[0].definition).toBe('keep this');
  });

  it('adds a new term even when its definition is empty', () => {
    const existing = [];
    const incoming = [{ term: 'NEW', definition: '' }];
    const result = mergeEntries(existing, incoming);

    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({ term: 'NEW', definition: '' });
  });

  it('does not mutate the existing array', () => {
    const existing = [{ term: 'A', definition: 'original' }];
    const incoming = [{ term: 'A', definition: 'changed' }];
    mergeEntries(existing, incoming);

    expect(existing[0].definition).toBe('original');
  });

  it('handles merging into an empty existing glossary', () => {
    const result = mergeEntries([], [{ term: 'FOO', definition: 'bar' }]);
    expect(result).toEqual([{ term: 'FOO', definition: 'bar' }]);
  });

  it('handles merging an empty incoming array', () => {
    const existing = [{ term: 'FOO', definition: 'bar' }];
    const result = mergeEntries(existing, []);
    expect(result).toEqual([{ term: 'FOO', definition: 'bar' }]);
  });
});

// ---------------------------------------------------------------------------
// sortEntries
// ---------------------------------------------------------------------------

describe('sortEntries', () => {
  it('sorts an unsorted array alphabetically by term', () => {
    const entries = [
      { term: 'ZEBRA', definition: 'z' },
      { term: 'ALPHA', definition: 'a' },
      { term: 'MANGO', definition: 'm' },
    ];
    const result = sortEntries(entries);

    expect(result.map(e => e.term)).toEqual(['ALPHA', 'MANGO', 'ZEBRA']);
  });

  it('leaves an already-sorted array in the same order', () => {
    const entries = [
      { term: 'ALPHA', definition: 'a' },
      { term: 'BETA', definition: 'b' },
      { term: 'GAMMA', definition: 'g' },
    ];
    const result = sortEntries(entries);

    expect(result.map(e => e.term)).toEqual(['ALPHA', 'BETA', 'GAMMA']);
  });

  it('returns a single-entry array unchanged', () => {
    const entries = [{ term: 'ONLY', definition: 'one entry' }];
    const result = sortEntries(entries);

    expect(result).toEqual([{ term: 'ONLY', definition: 'one entry' }]);
  });

  it('returns an empty array when given an empty array', () => {
    expect(sortEntries([])).toEqual([]);
  });

  it('does not mutate the input array', () => {
    const entries = [
      { term: 'ZEBRA', definition: 'z' },
      { term: 'ALPHA', definition: 'a' },
    ];
    sortEntries(entries);

    expect(entries[0].term).toBe('ZEBRA');
  });

  it('sorts terms that include digits correctly', () => {
    const entries = [
      { term: 'VAR2', definition: 'two' },
      { term: 'VAR10', definition: 'ten' },
      { term: 'VAR1', definition: 'one' },
    ];
    const result = sortEntries(entries);
    // localeCompare sorts lexicographically, so VAR1 < VAR10 < VAR2
    expect(result.map(e => e.term)).toEqual(['VAR1', 'VAR10', 'VAR2']);
  });
});
