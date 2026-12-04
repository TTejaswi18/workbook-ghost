// Tests for shared/knowledge-engine/summarySections.js (task 19).
import fc from 'fast-check';
import { buildSummarySections, formatSummarySections } from '../knowledge-engine/summarySections.js';
import { buildSummarySections as fromIndex } from '../index.js';

const questions = [{ id: 'a', text: 'A?' }, { id: 'b', text: 'B?' }, { id: 'c', text: 'C?' }, { id: 'd', text: 'D?' }];

describe('buildSummarySections', () => {
  test('is re-exported from core/index.js', () => {
    expect(fromIndex).toBe(buildSummarySections);
  });

  test('splits answered, empty, vows and spots into the three piles', () => {
    const s = buildSummarySections({
      questions,
      answers: ['x', '', '  ', 'y'],
      glossaryCount: 0,
      unresolvedVows: ['I will call.'],
      unresolvedSpots: ['Upload is pending.']
    });
    expect(s.documented.count).toBe(2);
    expect(s.missing.items).toEqual(['Chapter 2 has no answer.', 'Chapter 3 has no answer.', 'No glossary term.']);
    expect(s.unverified.items).toEqual(['Vow: I will call.', 'Haunted spot: Upload is pending.']);
  });

  test('reports a missing recipient only when a question asks for one', () => {
    const plain = buildSummarySections({ questions, answers: ['', '', '', ''], glossaryCount: 1 });
    expect(plain.missing.items.some(t => /recipient/i.test(t))).toBe(false);
    const asking = [{ id: 'recipient', text: 'Who receives this?' }];
    const s = buildSummarySections({ questions: asking, answers: [''], glossaryCount: 1 });
    expect(s.missing.items).toContain('No recipient named.');
  });

  test('tolerates junk input', () => {
    expect(buildSummarySections(null).missing.count).toBe(1);
    expect(formatSummarySections(buildSummarySections(undefined))).toContain('DOCUMENTED (0)');
  });

  test('property: counts equal item lengths and nothing is invented', () => {
    fc.assert(
      fc.property(
        fc.array(fc.oneof(fc.string(), fc.constant(''), fc.constant(null)), { maxLength: 6 }),
        fc.integer({ min: -2, max: 5 }),
        fc.array(fc.string(), { maxLength: 4 }),
        fc.array(fc.string(), { maxLength: 4 }),
        (answers, glossaryCount, vows, spots) => {
          const s = buildSummarySections({ questions, answers, glossaryCount, unresolvedVows: vows, unresolvedSpots: spots });
          ['documented', 'missing', 'unverified'].forEach(k => expect(s[k].count).toBe(s[k].items.length));
          const real = vows.concat(spots).filter(t => t.trim() !== '').length;
          expect(s.unverified.count).toBe(real);
          const chapters = s.documented.items.filter(t => t.startsWith('Chapter')).length +
            s.missing.items.filter(t => t.startsWith('Chapter')).length;
          expect(chapters).toBe(questions.length);
        }
      ),
      { numRuns: 100 }
    );
  });
});
