/**
 * shared/tests/entryStatus.property.test.js — tests for shared/knowledge-engine/entryStatus.js
 */

import fc from 'fast-check';
import { getGateProgress } from '../knowledge-engine/gateProgress.js';
import { getEntryStatus, shortLine } from '../knowledge-engine/entryStatus.js';

const textArb = fc.oneof(
  fc.string({ maxLength: 100 }),
  fc.constantFrom('', '  ', 'Sent the totals.', 'Bank file is pending.', 'I will send it by Monday.')
);
const answersArb = fc.array(fc.oneof(textArb, fc.constant(null), fc.constant(undefined)), { maxLength: 5 });
const listArb = fc.array(textArb, { maxLength: 10 });
const inputArb = fc.record({
  answers: answersArb,
  unresolvedVows: listArb,
  unresolvedSpots: listArb,
  glossaryCount: fc.nat({ max: 5 }),
});

describe('getEntryStatus properties', () => {
  // Feature: story-flow, Property 27a: counts and gate state match the input
  // **Validates: Requirements 27 (status line)**
  test('answered, open counts and gateState follow the input', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const status = getEntryStatus(input);
        const filled = [0, 1, 2, 3].filter((i) => typeof input.answers[i] === 'string' && input.answers[i].trim() !== '').length;
        expect(status.answered).toBe(filled);
        expect(status.total).toBe(4);
        expect(status.openVows).toBe(input.unresolvedVows.length);
        expect(status.openSpots).toBe(input.unresolvedSpots.length);
        expect(status.gateState).toBe(getGateProgress(input).state);
        expect(status.text).toContain(`${filled} of 4`);
        expect(status.text).toContain(status.gateState);
      }),
      { numRuns: 100 }
    );
  });

  // Feature: story-flow, Property 27b: pure, deterministic, never throws
  // **Validates: Requirements 27 (status line)**
  test('is deterministic, does not change its input and never throws', () => {
    fc.assert(
      fc.property(fc.oneof(inputArb, fc.anything()), (input) => {
        const before = JSON.stringify(input);
        const first = getEntryStatus(input);
        const second = getEntryStatus(input);
        expect(second).toEqual(first);
        expect(JSON.stringify(input)).toBe(before);
        expect(['sealed', 'ajar', 'open']).toContain(first.gateState);
      }),
      { numRuns: 100 }
    );
  });

  // Feature: story-flow, Property 27c: shortLine never invents words
  // **Validates: Requirements 27 (labels)**
  test('shortLine is a one-line prefix no longer than the limit', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), fc.integer({ min: 2, max: 90 }), (text, max) => {
        const out = shortLine(text, max);
        const flat = text.replace(/\s+/g, ' ').trim();
        expect(out.length).toBeLessThanOrEqual(max);
        expect(out).not.toMatch(/[\n\r]/);
        const body = out.endsWith('\u2026') && flat.length > max ? out.slice(0, -1) : out;
        expect(flat.startsWith(body)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });
});

describe('getEntryStatus examples', () => {
  test('gives the text for a sealed entry with one vow', () => {
    const status = getEntryStatus({
      answers: ['a', 'b', '', ''],
      unresolvedVows: ['I will call by Friday'],
      unresolvedSpots: [],
      glossaryCount: 0,
    });
    expect(status.text).toBe('2 of 4 chapters answered, 1 open vow, 0 open haunted spots, gate sealed');
  });

  test('empty or bad input gives a sealed zero status', () => {
    expect(getEntryStatus(undefined).answered).toBe(0);
    expect(getEntryStatus(null).gateState).toBe('sealed');
  });

  test('shortLine cuts long text and keeps short text', () => {
    expect(shortLine('hello   world', 40)).toBe('hello world');
    expect(shortLine('x'.repeat(50), 40).length).toBe(40);
    expect(shortLine(5, 40)).toBe('');
  });
});
