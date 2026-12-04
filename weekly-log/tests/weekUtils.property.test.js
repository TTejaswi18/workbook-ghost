/**
 * weekly-log/tests/weekUtils.property.test.js
 *
 * Feature: workbook-ghost, Property 13: ISO week date range assignment
 * Validates: Requirements 6.1
 *
 * For any calendar date, getISOWeekRange(date) returns a start that is a
 * Monday, an end that is a Sunday, end = start + 6 days, and the date lies
 * within [start, end].
 *
 * Runs a minimum of 100 iterations.
 */

import { describe, test, expect } from '@jest/globals';
import fc from 'fast-check';
import { getISOWeekRange } from '../scripts/weekUtils.js';

// Parses "yyyy-mm-dd" into a UTC day number (days since epoch), timezone-free.
function toDayNumber(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}

// Day of week (0 = Sunday ... 6 = Saturday) of an ISO string.
function weekdayOf(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

// Any calendar date from 1900 to 2200, built from local components.
const dateArb = fc
  .tuple(
    fc.integer({ min: 1900, max: 2200 }),
    fc.integer({ min: 0, max: 11 }),
    fc.integer({ min: 1, max: 31 })
  )
  .map(([y, m, d]) => new Date(y, m, d, 12, 0, 0));

describe('Feature: workbook-ghost, Property 13: ISO week date range assignment', () => {
  test('start is Monday, end is Sunday, end = start + 6, date within range', () => {
    fc.assert(
      fc.property(dateArb, (date) => {
        const { start, end } = getISOWeekRange(date);

        expect(weekdayOf(start)).toBe(1);
        expect(weekdayOf(end)).toBe(0);
        expect(toDayNumber(end) - toDayNumber(start)).toBe(6);

        const local = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        const day = toDayNumber(local);
        expect(day).toBeGreaterThanOrEqual(toDayNumber(start));
        expect(day).toBeLessThanOrEqual(toDayNumber(end));
      }),
      { numRuns: 200 }
    );
  });
});
