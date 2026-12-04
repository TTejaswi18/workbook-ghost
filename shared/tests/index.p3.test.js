/**
 * shared/tests/index.p3.test.js — property test for session resume in shared/index.js
 *
 * Feature: workbook-ghost, Property 3: Session resume restores all responses
 * Validates: Requirements 1.6, 2.1
 */

import fc from 'fast-check';
import { initSession, submitResponse } from '../index.js';

const APP_ID = 'p3-test-app';
let counter = 0;

// Builds a config of `total` questions, all optional so any string is accepted.
function makeConfig(total) {
  const config = [];
  for (let i = 0; i < total; i++) {
    config.push({ id: `q${i}`, text: `Question ${i}`, required: false });
  }
  return config;
}

// Returns a sessionId that has never been used in this test run.
function freshSessionId() {
  counter += 1;
  return `p3-session-${counter}`;
}

// Generates { total, answers } where answers has k strings and k < total
// (a partially completed session).
const partialSessionArb = fc
  .integer({ min: 1, max: 8 })
  .chain(total =>
    fc.record({
      total: fc.constant(total),
      answers: fc.array(fc.string(), { minLength: 0, maxLength: total - 1 }),
    })
  );

describe('Feature: workbook-ghost, Property 3: Session resume restores all responses', () => {
  it('restores k responses at their original indices with currentIndex === k', () => {
    fc.assert(
      fc.property(partialSessionArb, ({ total, answers }) => {
        const config = makeConfig(total);
        const sessionId = freshSessionId();

        const handle = initSession(APP_ID, config, sessionId);
        answers.forEach((text, i) => {
          submitResponse(handle, i, text);
        });

        const resumed = initSession(APP_ID, config, sessionId);

        expect(resumed.currentIndex).toBe(answers.length);
        answers.forEach((text, i) => {
          expect(resumed.responses[i]).toBe(text);
        });
        expect(resumed.isComplete).toBe(false);
      }),
      { numRuns: 100 }
    );
  });
});
