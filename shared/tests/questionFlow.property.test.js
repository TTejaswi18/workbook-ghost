/**
 * shared/tests/questionFlow.property.test.js
 *
 * Property-based tests for shared/knowledge-engine/questionFlow.js using fast-check.
 *
 * Feature: workbook-ghost
 * Property 8: Config validation rejects malformed entries
 *
 * Validates: Requirements 8.4
 */

import fc from 'fast-check';
import { validateConfig } from '../knowledge-engine/questionFlow.js';

// ---------------------------------------------------------------------------
// Generators
// ---------------------------------------------------------------------------

/**
 * Produces a fully valid QuestionConfig entry.
 */
const validEntry = fc.record({
  id: fc.string({ minLength: 1, maxLength: 20 }),
  text: fc.string({ minLength: 1, maxLength: 80 }),
  required: fc.boolean(),
});

/**
 * Produces a malformed entry that is missing at least one of the three
 * required fields. Uses fc.oneof to vary which field(s) are absent.
 */
const malformedEntry = fc.oneof(
  // missing id only
  fc.record({
    text: fc.string({ minLength: 1, maxLength: 80 }),
    required: fc.boolean(),
  }),
  // missing text only
  fc.record({
    id: fc.string({ minLength: 1, maxLength: 20 }),
    required: fc.boolean(),
  }),
  // missing required only
  fc.record({
    id: fc.string({ minLength: 1, maxLength: 20 }),
    text: fc.string({ minLength: 1, maxLength: 80 }),
  }),
  // missing id and text
  fc.record({
    required: fc.boolean(),
  }),
  // missing id and required
  fc.record({
    text: fc.string({ minLength: 1, maxLength: 80 }),
  }),
  // missing text and required
  fc.record({
    id: fc.string({ minLength: 1, maxLength: 20 }),
  }),
  // missing all three fields
  fc.constant({}),
);

/**
 * Assembles a config array that always contains at least one malformed entry.
 *
 * Strategy:
 *  - 0–2 valid entries before the malformed one
 *  - exactly 1 malformed entry
 *  - 0–2 valid entries after it
 */
const configWithMalformedEntry = fc
  .tuple(
    fc.array(validEntry, { minLength: 0, maxLength: 2 }),
    malformedEntry,
    fc.array(validEntry, { minLength: 0, maxLength: 2 }),
  )
  .map(([before, bad, after]) => ({
    config: [...before, bad, ...after],
    malformedIndex: before.length,
  }));

// ---------------------------------------------------------------------------
// Property 8
// ---------------------------------------------------------------------------

describe('Property 8: Config validation rejects malformed entries', () => {
  it(
    'throws an Error whose message identifies the malformed entry for any config ' +
      'containing at least one entry with a missing field',
    () => {
      fc.assert(
        fc.property(configWithMalformedEntry, ({ config, malformedIndex }) => {
          let threw = false;
          let errorMessage = '';

          try {
            validateConfig(config);
          } catch (err) {
            threw = true;
            errorMessage = err instanceof Error ? err.message : String(err);
          }

          // Must throw
          if (!threw) return false;

          // Error message must identify the malformed entry.
          // validateConfig reports either the index or the id when available.
          const badEntry = config[malformedIndex];
          const hasId =
            badEntry.id != null && badEntry.id !== '';

          if (hasId) {
            // Message should mention either the id or the index
            const mentionsId = errorMessage.includes(badEntry.id);
            const mentionsIndex = errorMessage.includes(
              String(malformedIndex),
            );
            return mentionsId || mentionsIndex;
          } else {
            // No id present — message must mention the index
            return errorMessage.includes(String(malformedIndex));
          }
        }),
        { numRuns: 100 },
      );
    },
  );
});
