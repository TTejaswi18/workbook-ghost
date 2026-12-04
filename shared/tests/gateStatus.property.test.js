/**
 * shared/tests/gateStatus.property.test.js — property-based tests for shared/knowledge-engine/gateStatus.js
 */

import fc from 'fast-check';
import { getGateStatus } from '../knowledge-engine/gateStatus.js';

// One answer slot: filled text, empty, whitespace-only, or a non-string value.
const answerEntryArb = fc.oneof(
  fc.string(),
  fc.constant(''),
  fc.constantFrom(' ', '   ', '\t', '\n', ' \n\t '),
  fc.constant(null),
  fc.constant(undefined),
  fc.integer(),
  fc.object()
);

// Answer arrays of 0 to 6 entries. Only indexes 0 to 3 count.
const answersArb = fc.array(answerEntryArb, { minLength: 0, maxLength: 6 });

// Vow lists: arrays of strings, or malformed values treated as empty.
const vowsArb = fc.oneof(
  fc.array(fc.string(), { minLength: 0, maxLength: 4 }),
  fc.constant([]),
  fc.constant(undefined),
  fc.constant(null),
  fc.integer(),
  fc.string(),
  fc.object()
);

// True when value is a string with non-whitespace content.
function isFilledString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

// Independent model of the open condition.
function expectedOpen(answers, vows) {
  const allFilled = [0, 1, 2, 3].every((i) => isFilledString(answers[i]));
  const noVows = !Array.isArray(vows) || vows.length === 0;
  return allFilled && noVows;
}

describe('getGateStatus properties', () => {
  // Feature: story-flow, Property 11: Gate opens if and only if all four answers are filled and no vow is unresolved.
  // **Validates: Requirements 7.2, 7.6, 7.7, 7.8, 18.3**
  test('P11: gate opens iff all four answers are filled and no vow is unresolved', () => {
    fc.assert(
      fc.property(answersArb, vowsArb, (answers, vows) => {
        return getGateStatus(answers, vows).open === expectedOpen(answers, vows);
      }),
      { numRuns: 200 }
    );
  });
});
