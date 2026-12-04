import { describe, test, expect } from '@jest/globals';
import {
  parseAttemptId,
  attemptId,
  nextAttemptId,
  newestAttemptId,
  weekLabel,
} from '../scripts/sessions.js';

describe('weekly log attempt ids', () => {
  test('parses the original and numbered ids', () => {
    expect(parseAttemptId('2026-11-30-story')).toEqual({ weekStart: '2026-11-30', attempt: 1 });
    expect(parseAttemptId('2026-11-30-story-3')).toEqual({ weekStart: '2026-11-30', attempt: 3 });
    expect(parseAttemptId('something-else')).toBeNull();
  });

  test('builds the next attempt id without underscores', () => {
    expect(nextAttemptId('2026-11-30', [])).toBe('2026-11-30-story');
    expect(nextAttemptId('2026-11-30', ['2026-11-30-story'])).toBe('2026-11-30-story-2');
    expect(nextAttemptId('2026-11-30', ['2026-11-30-story', '2026-11-30-story-2', '2026-11-23-story-9']))
      .toBe('2026-11-30-story-3');
    expect(attemptId('2026-11-30', 2)).not.toContain('_');
  });

  test('picks the newest attempt of the week', () => {
    const ids = ['2026-11-30-story', '2026-11-30-story-10', '2026-11-30-story-2', '2026-11-23-story-5'];
    expect(newestAttemptId('2026-11-30', ids)).toBe('2026-11-30-story-10');
    expect(newestAttemptId('2026-12-07', ids)).toBeNull();
  });

  test('labels with week and attempt', () => {
    expect(weekLabel('2026-11-30-story-2')).toBe('Week 2026-11-30 \u00b7 attempt 2');
    expect(weekLabel('2026-11-30-story')).toBe('Week 2026-11-30 \u00b7 attempt 1');
  });
});
