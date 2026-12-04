/**
 * weekly-log/tests/weekUtils.test.js — Unit tests for weekUtils.js
 *
 * Validates: Requirements 6.1
 */

import { describe, it, expect } from '@jest/globals';
import { getISOWeekRange } from '../scripts/weekUtils.js';

describe('getISOWeekRange', () => {
  it('Monday input: start is that Monday, end is the following Sunday', () => {
    // 2025-01-06 is a Monday
    expect(getISOWeekRange(new Date(2025, 0, 6))).toEqual({
      start: '2025-01-06',
      end: '2025-01-12',
    });
  });

  it('Sunday input: end is that Sunday, start is the preceding Monday', () => {
    // 2025-01-12 is a Sunday
    expect(getISOWeekRange(new Date(2025, 0, 12))).toEqual({
      start: '2025-01-06',
      end: '2025-01-12',
    });
  });

  it('mid-week date (Wednesday) returns the surrounding Monday..Sunday', () => {
    // 2025-01-08 is a Wednesday
    expect(getISOWeekRange(new Date(2025, 0, 8))).toEqual({
      start: '2025-01-06',
      end: '2025-01-12',
    });
  });

  it('year boundary: 2024-12-30 (ISO week 1 of 2025) spans into 2025', () => {
    expect(getISOWeekRange(new Date(2024, 11, 30))).toEqual({
      start: '2024-12-30',
      end: '2025-01-05',
    });
  });

  it('year boundary: 2025-01-01 maps back to the Monday in 2024', () => {
    expect(getISOWeekRange(new Date(2025, 0, 1))).toEqual({
      start: '2024-12-30',
      end: '2025-01-05',
    });
  });

  it('does not mutate the input date', () => {
    const input = new Date(2025, 0, 8);
    const before = input.getTime();
    getISOWeekRange(input);
    expect(input.getTime()).toBe(before);
  });
});
