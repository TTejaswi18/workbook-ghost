/**
 * shared/tests/gateProgress.property.test.js — property-based tests for shared/knowledge-engine/gateProgress.js
 */

import fc from 'fast-check';
import { getGateStatus } from '../knowledge-engine/gateStatus.js';
import { getGateProgress, GATE_STATUSES } from '../knowledge-engine/gateProgress.js';

const textArb = fc.oneof(
  fc.string({ maxLength: 120 }),
  fc.constantFrom('', '  ', 'Sent the totals. Bank file is pending.', 'I will send it by Monday.', 'Blocked on access, waiting on IT.'),
  fc.constantFrom('todo: renew', 'TBD later', 'Not done yet', 'follow up with Sam')
);
const answersArb = fc.array(fc.oneof(textArb, fc.constant(null), fc.constant(undefined)), { maxLength: 5 });
const vowsArb = fc.array(textArb, { maxLength: 15 });
const spotsArb = fc.array(fc.oneof(textArb, textArb.map((text) => ({ text, resolved: false }))), { maxLength: 15 });
const glossaryArb = fc.nat({ max: 5 });
const inputArb = fc.record({ answers: answersArb, unresolvedVows: vowsArb, unresolvedSpots: spotsArb, glossaryCount: glossaryArb });

// Collapses whitespace the way the module does, for substring checks.
function flat(text) {
  return text.replace(/\s+/g, ' ').trim();
}

// All input strings, flattened, that a card detail may be cut from.
function sourceTexts(input) {
  const all = [...input.answers, ...input.unresolvedVows, ...input.unresolvedSpots];
  return all.map((e) => (typeof e === 'string' ? e : e && typeof e.text === 'string' ? e.text : null))
    .filter((t) => t !== null).map(flat);
}

describe('getGateProgress properties', () => {
  // Feature: story-flow, Property 17: Gate state matches getGateStatus plus spots and glossary
  // **Validates: Requirements 7.2, 8.2**
  test('state is sealed, ajar or open exactly by the stated rule', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const open = getGateStatus(input.answers, input.unresolvedVows).open;
        const expected = !open ? 'sealed'
          : (input.unresolvedSpots.length > 0 || input.glossaryCount === 0) ? 'ajar' : 'open';
        return getGateProgress(input).state === expected;
      }),
      { numRuns: 100 }
    );
  });

  // "Single word" here means: the status is one of the fixed status labels
  // (two of which, "Vow open" and "To do", contain a space) and has no line break.
  test('every card status is a fixed single-label status', () => {
    fc.assert(
      fc.property(inputArb, (input) => getGateProgress(input).cards.every(
        (c) => GATE_STATUSES.includes(c.status) && !/[\r\n]/.test(c.status)
      )),
      { numRuns: 100 }
    );
  });

  test('every detail is one line of at most 60 characters', () => {
    fc.assert(
      fc.property(inputArb, (input) => getGateProgress(input).cards.every(
        (c) => c.detail.length <= 60 && !/[\r\n]/.test(c.detail)
      )),
      { numRuns: 100 }
    );
  });

  test('cards hold no text absent from the inputs except fixed labels and statuses', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const sources = sourceTexts(input);
        return getGateProgress(input).cards.every((c) => {
          const labelOk = /^(Chapter [1-4]|Vow|Haunted spot|Glossary|and \d+ more)$/.test(c.label);
          const cut = c.detail.replace(/\u2026$/, '');
          const detailOk = c.detail === '' || sources.some((s) => s.includes(cut));
          return labelOk && detailOk;
        });
      }),
      { numRuns: 100 }
    );
  });

  test('is deterministic and does not mutate its input', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const before = JSON.stringify(input);
        const first = getGateProgress(input);
        const second = getGateProgress(input);
        return JSON.stringify(input) === before && JSON.stringify(first) === JSON.stringify(second);
      }),
      { numRuns: 100 }
    );
  });

  test('never throws on malformed input', () => {
    fc.assert(
      fc.property(fc.anything(), (junk) => {
        const result = getGateProgress(junk);
        return ['sealed', 'ajar', 'open'].includes(result.state) && Array.isArray(result.cards);
      }),
      { numRuns: 100 }
    );
  });
});
