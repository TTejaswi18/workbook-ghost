/**
 * shared/tests/gapDetector.test.js — Unit tests for shared/open-item-detection/gapDetector.js
 *
 * Covers:
 *   - detectGaps: each of the seven signal phrases, case-insensitive matching,
 *     deduplication, 50-item cap
 *   - extractTextUnit: sentence extraction, line/bullet extraction
 */

import { describe, it, expect } from '@jest/globals';
import { detectGaps, extractTextUnit } from '../open-item-detection/gapDetector.js';

// ---------------------------------------------------------------------------
// detectGaps — one test per signal phrase
// ---------------------------------------------------------------------------

describe('detectGaps — signal phrase detection', () => {
  it('detects "not done"', () => {
    const { gaps } = detectGaps(['This feature is not done yet.']);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].text.toLowerCase()).toContain('not done');
  });

  it('detects "pending"', () => {
    const { gaps } = detectGaps(['The review is pending approval.']);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].text.toLowerCase()).toContain('pending');
  });

  it('detects "todo"', () => {
    const { gaps } = detectGaps(['todo: add error handling']);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].text.toLowerCase()).toContain('todo');
  });

  it('detects "follow up"', () => {
    const { gaps } = detectGaps(['Need to follow up with the client.']);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].text.toLowerCase()).toContain('follow up');
  });

  it('detects "waiting on"', () => {
    const { gaps } = detectGaps(['Deployment is waiting on infra team.']);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].text.toLowerCase()).toContain('waiting on');
  });

  it('detects "blocked"', () => {
    const { gaps } = detectGaps(['Progress is blocked by missing credentials.']);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].text.toLowerCase()).toContain('blocked');
  });

  it('detects "tbd"', () => {
    const { gaps } = detectGaps(['The release date is tbd.']);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].text.toLowerCase()).toContain('tbd');
  });

  it('sets resolved to false on every new gap item', () => {
    const { gaps } = detectGaps(['Something is pending here.']);
    expect(gaps[0].resolved).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// detectGaps — case-insensitive matching
// ---------------------------------------------------------------------------

describe('detectGaps — case-insensitive matching', () => {
  it('detects ALL-CAPS "PENDING"', () => {
    const { gaps } = detectGaps(['The ticket is PENDING review.']);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].text.toLowerCase()).toContain('pending');
  });

  it('detects ALL-CAPS "TODO"', () => {
    const { gaps } = detectGaps(['TODO: wire up the button']);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].text.toLowerCase()).toContain('todo');
  });

  it('detects mixed-case "Pending"', () => {
    const { gaps } = detectGaps(['Pending sign-off from manager.']);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].text.toLowerCase()).toContain('pending');
  });

  it('detects mixed-case "tODo"', () => {
    const { gaps } = detectGaps(['tODo: fix the flaky test']);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].text.toLowerCase()).toContain('todo');
  });

  it('detects mixed-case "Blocked"', () => {
    const { gaps } = detectGaps(['Blocked by third-party API outage.']);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].text.toLowerCase()).toContain('blocked');
  });

  it('detects ALL-CAPS "TBD"', () => {
    const { gaps } = detectGaps(['Pricing is TBD.']);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].text.toLowerCase()).toContain('tbd');
  });
});

// ---------------------------------------------------------------------------
// detectGaps — deduplication
// ---------------------------------------------------------------------------

describe('detectGaps — deduplication', () => {
  it('counts an identical text unit only once across two responses', () => {
    // Both responses produce the same extracted text unit.
    const response = 'pending review';
    const { gaps } = detectGaps([response, response]);
    expect(gaps).toHaveLength(1);
  });

  it('counts an identical sentence only once when repeated in separate responses', () => {
    const sentence = 'This is blocked by the vendor.';
    const { gaps } = detectGaps([sentence, sentence]);
    expect(gaps).toHaveLength(1);
  });

  it('keeps two different text units as separate items', () => {
    const { gaps } = detectGaps([
      'First item is pending.',
      'Second item is also blocked.',
    ]);
    expect(gaps).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// detectGaps — cap at 50
// ---------------------------------------------------------------------------

describe('detectGaps — cap at 50', () => {
  it('returns exactly 50 items and sets gapLimitReached when input yields 51 units', () => {
    // 51 unique single-line responses, each containing "pending" with a unique
    // surrounding word so each line is a distinct text unit.
    const responses = Array.from(
      { length: 51 },
      (_, i) => `item${i} pending confirmation`,
    );

    const { gaps, gapLimitReached } = detectGaps(responses);

    expect(gaps).toHaveLength(50);
    expect(gapLimitReached).toBe(true);
  });

  it('does not set gapLimitReached when there are exactly 50 units', () => {
    const responses = Array.from(
      { length: 50 },
      (_, i) => `item${i} pending confirmation`,
    );

    const { gaps, gapLimitReached } = detectGaps(responses);

    expect(gaps).toHaveLength(50);
    expect(gapLimitReached).toBe(false);
  });

  it('does not set gapLimitReached when there are fewer than 50 units', () => {
    const { gaps, gapLimitReached } = detectGaps(['something pending here.']);
    expect(gaps.length).toBeLessThan(50);
    expect(gapLimitReached).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// detectGaps — empty / non-string inputs
// ---------------------------------------------------------------------------

describe('detectGaps — edge cases', () => {
  it('returns empty gaps for an empty responses array', () => {
    const { gaps, gapLimitReached } = detectGaps([]);
    expect(gaps).toEqual([]);
    expect(gapLimitReached).toBe(false);
  });

  it('skips empty strings without throwing', () => {
    const { gaps } = detectGaps(['', 'pending work', '']);
    expect(gaps).toHaveLength(1);
  });

  it('returns empty gaps when no signal phrase is present', () => {
    const { gaps } = detectGaps(['Everything is on track and completed.']);
    expect(gaps).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// extractTextUnit — sentence extraction
// ---------------------------------------------------------------------------

describe('extractTextUnit — sentence extraction', () => {
  it('extracts only the sentence containing the signal, not the whole string', () => {
    const text = 'All good here. This task is blocked by the API team. We continue tomorrow.';
    // "blocked" starts at index 37
    const matchIndex = text.toLowerCase().indexOf('blocked');
    const unit = extractTextUnit(text, { index: matchIndex });

    expect(unit).toBe('This task is blocked by the API team.');
  });

  it('extracts the first sentence when the signal is in it', () => {
    const text = 'The work is pending. The rest is done.';
    const matchIndex = text.toLowerCase().indexOf('pending');
    const unit = extractTextUnit(text, { index: matchIndex });

    expect(unit).toBe('The work is pending.');
  });

  it('extracts the last sentence when the signal is in it', () => {
    const text = 'Work is complete. Final approval is tbd.';
    const matchIndex = text.toLowerCase().indexOf('tbd');
    const unit = extractTextUnit(text, { index: matchIndex });

    expect(unit).toBe('Final approval is tbd.');
  });

  it('handles exclamation-mark sentence boundaries', () => {
    const text = 'Great progress! This is blocked! Moving on.';
    const matchIndex = text.toLowerCase().indexOf('blocked');
    const unit = extractTextUnit(text, { index: matchIndex });

    expect(unit).toBe('This is blocked!');
  });
});

// ---------------------------------------------------------------------------
// extractTextUnit — line/bullet extraction
// ---------------------------------------------------------------------------

describe('extractTextUnit — line/bullet extraction', () => {
  it('extracts only the line containing the signal from a multi-line response', () => {
    const text = 'First item\npending review\nthird item';
    const matchIndex = text.toLowerCase().indexOf('pending');
    const unit = extractTextUnit(text, { index: matchIndex });

    expect(unit).toBe('pending review');
  });

  it('extracts the first line when the signal is there', () => {
    const text = 'todo: write tests\nsecond line\nthird line';
    const matchIndex = text.toLowerCase().indexOf('todo');
    const unit = extractTextUnit(text, { index: matchIndex });

    expect(unit).toBe('todo: write tests');
  });

  it('extracts the last line when the signal is there', () => {
    const text = 'first line\nsecond line\nblocked on vendor';
    const matchIndex = text.toLowerCase().indexOf('blocked');
    const unit = extractTextUnit(text, { index: matchIndex });

    expect(unit).toBe('blocked on vendor');
  });

  it('returns the full text trimmed for a single-line response with no punctuation', () => {
    const text = 'tbd schedule update';
    const matchIndex = text.toLowerCase().indexOf('tbd');
    const unit = extractTextUnit(text, { index: matchIndex });

    expect(unit).toBe('tbd schedule update');
  });
});
