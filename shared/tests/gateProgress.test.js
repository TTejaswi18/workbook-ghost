import { getGateProgress } from '../knowledge-engine/gateProgress.js';

const FULL = ['one.', 'two.', 'three.', 'four.'];

describe('getGateProgress', () => {
  test('sealed when an answer is empty, with a Missing card', () => {
    const r = getGateProgress({ answers: ['a', '', 'c', 'd'], unresolvedVows: [], unresolvedSpots: [], glossaryCount: 1 });
    expect(r.state).toBe('sealed');
    expect(r.cards).toContainEqual({ label: 'Chapter 2', status: 'Missing', detail: '' });
  });

  test('sealed when a vow is unresolved, with a Vow open card', () => {
    const r = getGateProgress({ answers: FULL, unresolvedVows: ['I will call Meena.'], unresolvedSpots: [], glossaryCount: 1 });
    expect(r.state).toBe('sealed');
    expect(r.cards[0]).toEqual({ label: 'Vow', status: 'Vow open', detail: 'I will call Meena.' });
  });

  test('ajar for an open spot, status is the trigger word', () => {
    const r = getGateProgress({ answers: FULL, unresolvedVows: [], unresolvedSpots: [{ text: 'Bank file is pending.' }], glossaryCount: 1 });
    expect(r.state).toBe('ajar');
    expect(r.cards[0]).toEqual({ label: 'Haunted spot', status: 'Pending', detail: 'Bank file is pending.' });
  });

  test('ajar when glossary is empty', () => {
    const r = getGateProgress({ answers: FULL, unresolvedVows: [], unresolvedSpots: [], glossaryCount: 0 });
    expect(r.state).toBe('ajar');
    expect(r.cards[0]).toEqual({ label: 'Glossary', status: 'Missing', detail: '' });
  });

  test('open with four Done cards', () => {
    const r = getGateProgress({ answers: FULL, unresolvedVows: [], unresolvedSpots: [], glossaryCount: 2 });
    expect(r.state).toBe('open');
    expect(r.cards.map((c) => c.status)).toEqual(['Done', 'Done', 'Done', 'Done']);
  });

  test('maps each trigger phrase to its status', () => {
    const map = { 'not done': 'Unfinished', 'blocked': 'Blocked', 'waiting on': 'Waiting', 'follow up': 'Follow-up', 'todo': 'To do', 'pending': 'Pending' };
    Object.entries(map).forEach(([phrase, status]) => {
      const r = getGateProgress({ answers: FULL, unresolvedSpots: [`It is ${phrase}.`], glossaryCount: 1 });
      expect(r.cards[0].status).toBe(status);
    });
  });

  test('truncates detail to 60 characters and caps cards at 12 plus a more card', () => {
    const spots = Array.from({ length: 20 }, (_, i) => `pending ${'x'.repeat(100)} ${i}`);
    const r = getGateProgress({ answers: FULL, unresolvedSpots: spots, glossaryCount: 1 });
    expect(r.cards).toHaveLength(13);
    expect(r.cards[0].detail).toHaveLength(60);
    expect(r.cards[12]).toEqual({ label: 'and 12 more', status: 'More', detail: '' });
  });

  test('does not throw on junk', () => {
    expect(getGateProgress(null).state).toBe('sealed');
    expect(getGateProgress({ answers: 5, unresolvedVows: 'x', unresolvedSpots: {}, glossaryCount: 'a' }).state).toBe('sealed');
  });
});
