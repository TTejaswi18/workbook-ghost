/**
 * shared/tests/gapDetector.property.test.js
 *
 * Property-based tests for shared/open-item-detection/gapDetector.js using fast-check.
 */

import { describe, it, expect } from '@jest/globals';
import fc from 'fast-check';
import { detectGaps } from '../open-item-detection/gapDetector.js';

const SIGNAL_PHRASES = [
  'not done',
  'pending',
  'todo',
  'follow up',
  'waiting on',
  'blocked',
  'tbd',
];

// Property 5: Gap detection deduplication — validates Requirement 5.2
describe('Property 5: Gap detection deduplication', () => {
  it('includes the same extracted text unit exactly once regardless of repetition', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...SIGNAL_PHRASES),
        fc.stringMatching(/^[a-z]{3,10}$/),
        fc.integer({ min: 2, max: 5 }),
        (phrase, prefix, count) => {
          const line = `${prefix} ${phrase}`;
          const responses = Array.from({ length: count }, () => line);
          const { gaps } = detectGaps(responses);
          expect(gaps).toHaveLength(1);
        },
      ),
      { numRuns: 100 },
    );
  });
});

// Property 6: Gap list cap — validates Requirement 5.7
describe('Property 6: Gap list cap', () => {
  it('returns exactly 50 items and sets gapLimitReached when input yields more than 50 distinct units', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 51, max: 60 }),
        (n) => {
          const responses = Array.from({ length: n }, (_, i) => `word${i} pending`);
          const result = detectGaps(responses);
          expect(result.gaps).toHaveLength(50);
          expect(result.gapLimitReached).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });
});

// Property 12: Gap signal detection is case-insensitive — validates Requirement 5.1
describe('Property 12: Gap signal detection is case-insensitive', () => {
  it('detects any of the seven signal phrases in any casing', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...SIGNAL_PHRASES),
        fc.integer({ min: 0, max: Math.pow(2, 10) - 1 }), // 10 bits covers the longest phrase (10 chars)
        (phrase, bitmask) => {
          const casedPhrase = phrase
            .split('')
            .map((char, i) => ((bitmask >> i) & 1 ? char.toUpperCase() : char.toLowerCase()))
            .join('');
          const response = `item ${casedPhrase} here`;
          const result = detectGaps([response]);
          expect(result.gaps.length).toBeGreaterThanOrEqual(1);
        },
      ),
      { numRuns: 200 },
    );
  });
});
