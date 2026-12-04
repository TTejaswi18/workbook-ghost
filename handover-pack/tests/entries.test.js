import { describe, test, expect } from '@jest/globals';
import {
  createTimedSessionId,
  entryLabel,
  sortNewestFirst,
  createSessionId,
  LEGACY_SESSION_ID,
} from '../scripts/sessions.js';

describe('createTimedSessionId', () => {
  test('numbers ids of the same date and time', () => {
    expect(createTimedSessionId('2026-12-03', '1042', [])).toBe('hp-2026-12-03-1042-1');
    expect(createTimedSessionId('2026-12-03', '1042', ['hp-2026-12-03-1042-1'])).toBe('hp-2026-12-03-1042-2');
    expect(createTimedSessionId('2026-12-03', '1100', ['hp-2026-12-03-1042-1'])).toBe('hp-2026-12-03-1100-1');
  });

  test('has no underscore and older-format ids do not affect it', () => {
    const id = createTimedSessionId('2026-12-03', '0905', ['hp-2026-12-03-4']);
    expect(id).toBe('hp-2026-12-03-0905-1');
    expect(id).not.toContain('_');
    expect(createSessionId('2026-12-03', [id])).toBe('hp-2026-12-03-1');
  });
});

describe('sorting mixed ids', () => {
  test('timed ids sort after older same-day ids, newest first', () => {
    const ids = ['hp-2026-12-03-2', 'hp-2026-12-03-1042-1', 'hp-2026-12-03-1100-1', LEGACY_SESSION_ID];
    expect(sortNewestFirst(ids)).toEqual([
      'hp-2026-12-03-1100-1', 'hp-2026-12-03-1042-1', 'hp-2026-12-03-2', LEGACY_SESSION_ID,
    ]);
  });
});

describe('entryLabel', () => {
  test('gives distinct labels with number, date and time', () => {
    const ids = ['hp-2026-12-03-1042-1', 'hp-2026-12-03-1100-1', 'hp-2026-12-03-1100-2'];
    const labels = ids.map((id) => entryLabel(id, ids));
    expect(labels[0]).toBe('Handover 1 \u00b7 2026-12-03 10:42');
    expect(labels[2]).toBe('Handover 3 \u00b7 2026-12-03 11:00');
    expect(new Set(labels).size).toBe(3);
  });

  test('older dated ids show the date only and the legacy id keeps its name', () => {
    const ids = [LEGACY_SESSION_ID, 'hp-2026-12-03-1'];
    expect(entryLabel('hp-2026-12-03-1', ids)).toBe('Handover 2 \u00b7 2026-12-03');
    expect(entryLabel(LEGACY_SESSION_ID, ids)).toBe('Earlier handover');
  });
});
