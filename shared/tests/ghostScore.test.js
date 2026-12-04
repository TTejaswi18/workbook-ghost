/**
 * shared/tests/ghostScore.test.js — Unit tests for getGhostScore and getGhostScoreLevel
 * in shared/knowledge-engine/ghostScore.js.
 */

import { describe, it, expect } from '@jest/globals';
import { getGhostScore, getGhostScoreLevel } from '../knowledge-engine/ghostScore.js';

const FOUR = ['a', 'b', 'c', 'd'];

describe('getGhostScore: formula examples', () => {
  it('scores an empty session as 100', () => {
    expect(
      getGhostScore({ answers: ['', '', '', ''], glossaryCount: 0, unresolvedSpots: 0, unresolvedVows: 0 })
    ).toBe(100);
  });

  it('scores a complete session as 0', () => {
    expect(
      getGhostScore({ answers: FOUR, glossaryCount: 3, unresolvedSpots: 0, unresolvedVows: 0 })
    ).toBe(0);
  });

  it('scores one answer filled and nothing else as 57', () => {
    expect(
      getGhostScore({ answers: ['a', '', '', ''], glossaryCount: 0, unresolvedSpots: 0, unresolvedVows: 0 })
    ).toBe(57);
  });

  it('scores four answers with no glossary as 14', () => {
    expect(
      getGhostScore({ answers: FOUR, glossaryCount: 0, unresolvedSpots: 0, unresolvedVows: 0 })
    ).toBe(14);
  });

  it('scores four answers and glossary with one unresolved vow as 14', () => {
    expect(
      getGhostScore({ answers: FOUR, glossaryCount: 2, unresolvedSpots: 0, unresolvedVows: 1 })
    ).toBe(14);
  });

  it('scores one unresolved spot and one unresolved vow as 29', () => {
    expect(
      getGhostScore({ answers: FOUR, glossaryCount: 2, unresolvedSpots: 1, unresolvedVows: 1 })
    ).toBe(29);
  });

  it('treats whitespace-only answers as empty', () => {
    expect(
      getGhostScore({ answers: ['  ', '\n', '\t', ''], glossaryCount: 0, unresolvedSpots: 0, unresolvedVows: 0 })
    ).toBe(100);
  });
});

describe('getGhostScore: junk and missing input', () => {
  it('returns 100 for missing or non-object input without throwing', () => {
    expect(getGhostScore()).toBe(100);
    expect(getGhostScore(undefined)).toBe(100);
    expect(getGhostScore(null)).toBe(100);
    expect(getGhostScore(42)).toBe(100);
    expect(getGhostScore('text')).toBe(100);
    expect(getGhostScore({})).toBe(100);
  });

  it('treats bad counts as 0', () => {
    const base = { answers: FOUR };
    const badCounts = [NaN, -1, Infinity, -Infinity, '5', null, undefined, {}];
    badCounts.forEach((bad) => {
      // Bad glossaryCount counts as 0, so the glossary check fails: 1/7 missing.
      expect(getGhostScore({ ...base, glossaryCount: bad, unresolvedSpots: 0, unresolvedVows: 0 })).toBe(14);
      // Bad spot/vow counts count as 0 (resolved), so with glossary the score is 0.
      expect(getGhostScore({ ...base, glossaryCount: 1, unresolvedSpots: bad, unresolvedVows: bad })).toBe(0);
    });
  });

  it('treats non-array answers and non-string entries as empty', () => {
    expect(getGhostScore({ answers: 'abcd', glossaryCount: 0 })).toBe(100);
    expect(getGhostScore({ answers: [1, null, undefined, {}], glossaryCount: 0 })).toBe(100);
  });
});

describe('getGhostScoreLevel: bands', () => {
  it('gives the same text within a band', () => {
    expect(getGhostScoreLevel(0)).toBe(getGhostScoreLevel(20));
    expect(getGhostScoreLevel(21)).toBe(getGhostScoreLevel(60));
    expect(getGhostScoreLevel(61)).toBe(getGhostScoreLevel(100));
  });

  it('gives different text across bands', () => {
    const low = getGhostScoreLevel(20);
    const mid = getGhostScoreLevel(21);
    const high = getGhostScoreLevel(61);
    expect(low).not.toBe(mid);
    expect(getGhostScoreLevel(60)).not.toBe(high);
    expect(low).not.toBe(high);
  });

  it('returns non-empty text and treats non-numbers as the top band', () => {
    expect(getGhostScoreLevel(0).length).toBeGreaterThan(0);
    expect(getGhostScoreLevel(NaN)).toBe(getGhostScoreLevel(100));
    expect(getGhostScoreLevel(undefined)).toBe(getGhostScoreLevel(100));
  });
});
