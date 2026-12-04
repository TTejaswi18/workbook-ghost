import fc from 'fast-check';
import { getGhostScore } from '../knowledge-engine/ghostScore.js';

// Feature: story-flow, Property 14: Ghost Score is always a valid integer in range
// Validates: Requirements 9.1, 9.2, 9.5, 18.4

const junkValue = fc.oneof(
  fc.integer({ min: -1000, max: 1000 }),
  fc.double({ noNaN: false }),
  fc.constantFrom(NaN, Infinity, -Infinity, null, undefined, '', '   ', 'abc', {}, [], true),
  fc.string(),
  fc.object(),
  fc.array(fc.anything())
);

const answersValue = fc.oneof(
  fc.array(junkValue, { maxLength: 8 }),
  junkValue
);

const objectInput = fc.record(
  {
    answers: answersValue,
    glossaryCount: junkValue,
    unresolvedSpots: junkValue,
    unresolvedVows: junkValue
  },
  { requiredKeys: [] }
);

const wholeInput = fc.oneof(
  objectInput,
  fc.constantFrom(undefined, null, 0, 5, NaN, 'text', [], [1, 2]),
  fc.anything()
);

describe('Property 14: Ghost Score is always a valid integer in range', () => {
  it('never throws and returns an integer in 0..100', () => {
    fc.assert(
      fc.property(wholeInput, (input) => {
        const score = getGhostScore(input);
        return Number.isInteger(score) && score >= 0 && score <= 100;
      }),
      { numRuns: 200 }
    );
  });

  it('is valid when called with no argument', () => {
    const score = getGhostScore();
    expect(Number.isInteger(score)).toBe(true);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
  });
});

// Feature: story-flow, Property 15: Ghost Score follows the 7-check formula
// Validates: Requirements 9.3

const modelAnswer = fc.oneof(
  fc.constant(''),
  fc.constantFrom(' ', '   ', '\n', '\t '),
  fc.string({ minLength: 1 })
);

function modelScore(answers, glossaryCount, unresolvedSpots, unresolvedVows) {
  const slots = [0, 1, 2, 3].map((i) => (typeof answers[i] === 'string' ? answers[i] : ''));
  const isEmpty = (text) => text.trim() === '';
  const emptyCount = slots.filter(isEmpty).length;
  const noAnswerFilled = emptyCount === 4;
  let missing = emptyCount;
  if (glossaryCount === 0) missing += 1;
  if (unresolvedSpots > 0 || noAnswerFilled) missing += 1;
  if (unresolvedVows > 0 || noAnswerFilled) missing += 1;
  return Math.round((missing / 7) * 100);
}

describe('Property 15: Ghost Score follows the 7-check formula', () => {
  it('matches the independent model for any answers and counts', () => {
    fc.assert(
      fc.property(
        fc.array(modelAnswer, { maxLength: 6 }),
        fc.nat({ max: 20 }),
        fc.nat({ max: 20 }),
        fc.nat({ max: 20 }),
        (answers, glossaryCount, unresolvedSpots, unresolvedVows) => {
          const actual = getGhostScore({ answers, glossaryCount, unresolvedSpots, unresolvedVows });
          return actual === modelScore(answers, glossaryCount, unresolvedSpots, unresolvedVows);
        }
      ),
      { numRuns: 200 }
    );
  });

  it('scores an empty session as 100', () => {
    const input = { answers: ['', '', '', ''], glossaryCount: 0, unresolvedSpots: 0, unresolvedVows: 0 };
    expect(getGhostScore(input)).toBe(100);
  });

  it('scores a complete session as 0', () => {
    const input = { answers: ['a', 'b', 'c', 'd'], glossaryCount: 3, unresolvedSpots: 0, unresolvedVows: 0 };
    expect(getGhostScore(input)).toBe(0);
  });
});

// Feature: story-flow, Property 16: Ghost Score is deterministic
// Validates: Requirements 9.6

describe('Property 16: Ghost Score is deterministic', () => {
  it('returns the same integer when called twice with the same argument', () => {
    fc.assert(
      fc.property(wholeInput, (input) => {
        const first = getGhostScore(input);
        const second = getGhostScore(input);
        return Number.isInteger(first) && first === second;
      }),
      { numRuns: 200 }
    );
  });
});
