/**
 * shared/tests/vows.test.js — Unit tests for isVow in shared/open-item-detection/vows.js
 *
 * Covers: example vows and non-vows, each keyword rule, "by <weekday|tomorrow>",
 * apostrophe variants, and case-insensitivity.
 */

import { describe, it, expect } from '@jest/globals';
import { isVow } from '../open-item-detection/vows.js';

describe('isVow: examples', () => {
  it('detects the example vows', () => {
    expect(isVow('I promised Meena the totals by Friday.')).toBe(true);
    expect(isVow('I will send the handover notes by Monday.')).toBe(true);
  });

  it('rejects the example non-vows', () => {
    expect(isVow('Bank file upload is pending.')).toBe(false);
    expect(isVow('Sent the totals yesterday.')).toBe(false);
  });
});

describe('isVow: keyword rules', () => {
  const sentences = {
    'I will': 'I will call the bank',
    "I'll": "I'll call the bank",
    'we will': 'we will call the bank',
    promise: 'I promise to call the bank',
    promised: 'She promised the report',
    vow: 'That is my vow to the team',
    vowed: 'He vowed to fix it',
  };

  Object.entries(sentences).forEach(([rule, sentence]) => {
    it(`detects "${rule}"`, () => {
      expect(isVow(sentence)).toBe(true);
    });
  });
});

describe('isVow: "by" rule', () => {
  const days = [
    'Monday', 'Tuesday', 'Wednesday', 'Thursday',
    'Friday', 'Saturday', 'Sunday',
  ];

  days.forEach((day) => {
    it(`detects "by ${day}"`, () => {
      expect(isVow(`Totals due by ${day}`)).toBe(true);
    });
  });

  it('detects "by tomorrow"', () => {
    expect(isVow('Report due by tomorrow')).toBe(true);
  });

  it('rejects "by" followed by another word', () => {
    expect(isVow('Done by noon')).toBe(false);
    expect(isVow('Written by hand')).toBe(false);
  });
});

describe('isVow: apostrophes and case', () => {
  it('accepts straight and curly apostrophes in I\'ll', () => {
    expect(isVow("I'll send it")).toBe(true);
    expect(isVow('I\u2019ll send it')).toBe(true);
  });

  it('is case-insensitive', () => {
    expect(isVow('I WILL send it')).toBe(true);
    expect(isVow('i will send it')).toBe(true);
    expect(isVow('Due BY FRIDAY')).toBe(true);
  });
});
