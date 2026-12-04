/**
 * weekly-log/tests/exportBuilder.test.js — Unit tests for exportBuilder.js
 *
 * Validates: Requirements 12.5, 17.4, 17.7, 18.7
 */

import { describe, it, expect } from '@jest/globals';
import { buildExportObject } from '../scripts/exportBuilder.js';
import { detectVows, HONESTY_NOTE } from '../../shared/index.js';

const handle = {
  sessionId: '2025-01-06-story',
  responses: [
    'I promised Meena the totals by Friday',
    'Bank file upload is pending.',
    'I will send the handover notes by Monday',
    'Budget review.',
  ],
};

function makeDeps(saved) {
  return {
    appId: 'weekly-log',
    today: '2025-01-10',
    assembleSummary: (h) => ({ id: h.sessionId }),
    getGlossary: () => [{ term: 'GL', definition: 'ledger' }],
    detectVows,
    readResolvedVows: () => saved,
    honestyNote: HONESTY_NOTE,
  };
}

describe('buildExportObject', () => {
  const saved = [
    { text: 'I promised Meena the totals by Friday', resolution: 'kept' },
    { text: 'I will send the handover notes by Monday', resolution: 'released' },
  ];
  const result = buildExportObject([handle], makeDeps(saved));

  it('keeps the existing fields', () => {
    expect(result.exportedAt).toBe('2025-01-10');
    expect(result.sessions).toEqual([{ sessionId: handle.sessionId, summary: { id: handle.sessionId } }]);
    expect(result.glossary).toEqual([{ term: 'GL', definition: 'ledger' }]);
  });

  it('adds vows with kept and released resolutions', () => {
    expect(result.vows).toEqual([
      { sessionId: handle.sessionId, text: 'I promised Meena the totals by Friday', resolution: 'kept' },
      { sessionId: handle.sessionId, text: 'I will send the handover notes by Monday', resolution: 'released' },
    ]);
  });

  it('includes the Honesty_Note', () => {
    expect(result.honestyNote).toBe(HONESTY_NOTE);
    expect(result.honestyNote.length).toBeGreaterThan(0);
  });

  it('marks vows with no saved choice as unresolved', () => {
    const out = buildExportObject([handle], makeDeps([]));
    expect(out.vows.every((v) => v.resolution === 'unresolved')).toBe(true);
  });
});
