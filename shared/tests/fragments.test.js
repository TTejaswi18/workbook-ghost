import { findTriggers, describeReason, createFragmentTray } from '../story-ui/fragments.js';

describe('fragments trigger words', () => {
  test('finds a gap phrase and builds the reason text', () => {
    const hits = findTriggers('Bank file upload is pending.');
    expect(hits.map(h => h.word)).toEqual(['pending']);
    expect(describeReason('Bank file upload is pending.')).toBe('flagged because it contains: pending');
  });

  test('finds vow keywords and keeps hits in order without overlaps', () => {
    const hits = findTriggers('I promised Meena the totals by Friday, still pending.');
    expect(hits.map(h => h.word)).toEqual(['promised', 'by Friday', 'pending']);
    expect(hits[0].kind).toBe('vow');
    expect(hits[2].kind).toBe('open');
  });

  test('returns no hits for plain or non-string text', () => {
    expect(findTriggers('Sent the totals yesterday.')).toEqual([]);
    expect(findTriggers(null)).toEqual([]);
  });

  test('the tray does nothing without a DOM', () => {
    const tray = createFragmentTray();
    expect(() => tray.add('answer', '1', { text: 'x' }, null)).not.toThrow();
    expect(tray.count()).toBe(0);
  });
});
