/**
 * shared/tests/summaryAssembler.property.test.js
 *
 * Property-based tests for shared/knowledge-engine/summaryAssembler.js using fast-check.
 *
 * Feature: workbook-ghost, Property 7: Summary sections are always present
 */

import { describe, it, expect } from '@jest/globals';
import fc from 'fast-check';
import { assemble } from '../knowledge-engine/summaryAssembler.js';

// ---------------------------------------------------------------------------
// Property 7: Summary sections are always present
// Validates: Requirements 3.2, 3.6
// ---------------------------------------------------------------------------
//
// For any completed session, assemble() returns a Summary whose dateRange,
// qa, unanswered, and gaps fields are all defined (never undefined or null),
// even when the session contains zero responses.

describe('Feature: workbook-ghost, Property 7: Summary sections are always present', () => {
  it('always returns defined dateRange, qa, unanswered, gaps, and gapLimitReached', () => {
    // Generator for a valid QuestionConfig array (1–10 items).
    const configArb = fc.array(
      fc.record({
        id: fc.string({ minLength: 1, maxLength: 20 }),
        text: fc.string({ minLength: 1, maxLength: 100 }),
        required: fc.boolean(),
      }),
      { minLength: 1, maxLength: 10 },
    );

    fc.assert(
      fc.property(
        configArb,
        // Responses: an array of strings whose length matches config length.
        // We generate independently and then slice/pad to config length.
        fc.array(fc.string(), { minLength: 0, maxLength: 20 }),
        fc.record({
          start: fc.constant('2025-07-14'),
          end: fc.constant('2025-07-20'),
        }),
        (config, rawResponses, sessionDateRange) => {
          // Pad or slice rawResponses so it has the same length as config.
          const responses = Array.from({ length: config.length }, (_, i) =>
            rawResponses[i] !== undefined ? rawResponses[i] : '',
          );

          const resolvedGaps = new Set();

          const result = assemble(config, responses, sessionDateRange, resolvedGaps);

          // dateRange must be defined and not null
          expect(result.dateRange).not.toBeNull();
          expect(result.dateRange).not.toBeUndefined();

          // qa must be a defined, non-null array
          expect(result.qa).not.toBeNull();
          expect(result.qa).not.toBeUndefined();
          expect(Array.isArray(result.qa)).toBe(true);

          // unanswered must be a defined, non-null array
          expect(result.unanswered).not.toBeNull();
          expect(result.unanswered).not.toBeUndefined();
          expect(Array.isArray(result.unanswered)).toBe(true);

          // gaps must be a defined, non-null array
          expect(result.gaps).not.toBeNull();
          expect(result.gaps).not.toBeUndefined();
          expect(Array.isArray(result.gaps)).toBe(true);

          // gapLimitReached must be a boolean (not undefined)
          expect(typeof result.gapLimitReached).toBe('boolean');
        },
      ),
      { numRuns: 100 },
    );
  });

  it('always returns defined sections even when all responses are empty strings', () => {
    const configArb = fc.array(
      fc.record({
        id: fc.string({ minLength: 1, maxLength: 20 }),
        text: fc.string({ minLength: 1, maxLength: 100 }),
        required: fc.boolean(),
      }),
      { minLength: 1, maxLength: 10 },
    );

    fc.assert(
      fc.property(
        configArb,
        fc.record({
          start: fc.constant('2025-07-14'),
          end: fc.constant('2025-07-20'),
        }),
        (config, sessionDateRange) => {
          // All responses are empty — simulates a zero-answer session.
          const responses = Array.from({ length: config.length }, () => '');
          const resolvedGaps = new Set();

          const result = assemble(config, responses, sessionDateRange, resolvedGaps);

          expect(result.dateRange).not.toBeNull();
          expect(result.dateRange).not.toBeUndefined();
          expect(result.qa).not.toBeNull();
          expect(result.qa).not.toBeUndefined();
          expect(Array.isArray(result.qa)).toBe(true);
          expect(result.unanswered).not.toBeNull();
          expect(result.unanswered).not.toBeUndefined();
          expect(Array.isArray(result.unanswered)).toBe(true);
          expect(result.gaps).not.toBeNull();
          expect(result.gaps).not.toBeUndefined();
          expect(Array.isArray(result.gaps)).toBe(true);
          expect(typeof result.gapLimitReached).toBe('boolean');
        },
      ),
      { numRuns: 100 },
    );
  });
});
