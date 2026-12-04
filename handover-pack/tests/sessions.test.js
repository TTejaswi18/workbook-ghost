import { describe, test, expect } from '@jest/globals';
import {
  createSessionId,
  sortNewestFirst,
  pickCurrentSessionId,
  handoverLabel,
  LEGACY_SESSION_ID,
} from '../scripts/sessions.js';

describe('createSessionId', () => {
  test('starts at 1 for a new date', () => {
    expect(createSessionId('2026-12-03', [])).toBe('hp-2026-12-03-1');
    expect(createSessionId('2026-12-03', ['hp-2026-12-02-5', LEGACY_SESSION_ID])).toBe('hp-2026-12-03-1');
  });

  test('goes one past the highest number on the same date', () => {
    expect(createSessionId('2026-12-03', ['hp-2026-12-03-1', 'hp-2026-12-03-4'])).toBe('hp-2026-12-03-5');
  });

  test('has no underscore, so the store can parse it', () => {
    expect(createSessionId('2026-12-03', []).includes('_')).toBe(false);
  });
});

describe('ordering', () => {
  test('sorts newest first with the legacy id last', () => {
    const ids = [LEGACY_SESSION_ID, 'hp-2026-12-03-1', 'hp-2026-12-04-1', 'hp-2026-12-03-10', 'hp-2026-12-03-2'];
    expect(sortNewestFirst(ids)).toEqual([
      'hp-2026-12-04-1', 'hp-2026-12-03-10', 'hp-2026-12-03-2', 'hp-2026-12-03-1', LEGACY_SESSION_ID,
    ]);
  });

  test('does not change the input array', () => {
    const ids = ['hp-2026-12-01-1', 'hp-2026-12-02-1'];
    sortNewestFirst(ids);
    expect(ids[0]).toBe('hp-2026-12-01-1');
  });

  test('picks the newest, or null when empty', () => {
    expect(pickCurrentSessionId([LEGACY_SESSION_ID, 'hp-2026-12-03-1'])).toBe('hp-2026-12-03-1');
    expect(pickCurrentSessionId([LEGACY_SESSION_ID])).toBe(LEGACY_SESSION_ID);
    expect(pickCurrentSessionId([])).toBeNull();
  });
});

describe('handoverLabel', () => {
  test('uses the date for dated ids', () => {
    expect(handoverLabel('hp-2026-12-03-2', true)).toBe('2026-12-03 (finished)');
    expect(handoverLabel('hp-2026-12-03-2', false)).toBe('2026-12-03 (unfinished)');
  });

  test('labels the legacy id as an earlier handover', () => {
    expect(handoverLabel(LEGACY_SESSION_ID, false)).toBe('Earlier handover (unfinished)');
  });
});
