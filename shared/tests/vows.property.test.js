/**
 * shared/tests/vows.property.test.js — property-based tests for shared/open-item-detection/vows.js
 */

import fc from 'fast-check';
import { detectVows, splitSentences, isVow, resolveVow } from '../open-item-detection/vows.js';

const FRAGMENTS = [
  'I will send it by Monday',
  'I promised Meena the totals by Friday',
  "I'll call back",
  'We will ship by tomorrow',
  'Sent the totals yesterday',
  'Bank file upload is pending',
  'Nothing to report',
  'I vowed to fix it',
];
const SEPARATORS = ['.', '!', '?', '\n', '. ', '.\n', '  '];

const fragmentArb = fc.oneof(
  fc.constantFrom(...FRAGMENTS),
  fc.string({ maxLength: 12 })
);

// One answer: fragments (with repeats) joined by random separators.
const answerArb = fc
  .array(fc.tuple(fragmentArb, fc.constantFrom(...SEPARATORS)), { maxLength: 6 })
  .map((parts) => parts.map(([text, sep]) => text + sep).join(''));

const answersArb = fc.array(answerArb, { minLength: 4, maxLength: 4 });

// Resolved entries: fragments (sometimes padded) as strings or records.
const resolvedArb = fc.array(
  fc.tuple(
    fc.constantFrom(...FRAGMENTS),
    fc.constantFrom('', ' ', '  '),
    fc.boolean()
  ).map(([text, pad, asRecord]) =>
    asRecord ? { text: pad + text + pad, resolution: 'kept' } : pad + text + pad
  ),
  { maxLength: 4 }
);

// Independent expected result built from splitSentences and isVow.
function expectedVows(answers, resolved) {
  const resolvedTexts = resolved.map((r) => (typeof r === 'string' ? r : r.text).trim());
  const result = [];
  for (const answer of answers.slice(0, 3)) {
    for (const sentence of splitSentences(answer)) {
      if (!isVow(sentence)) continue;
      if (resolvedTexts.includes(sentence)) continue;
      if (result.includes(sentence)) continue;
      result.push(sentence);
    }
  }
  return result;
}

describe('vows property tests', () => {
  // Feature: story-flow, Property 1: Vow detection scope, order, and dedup
  // **Validates: Requirements 3.1, 3.2**
  it('detectVows returns unresolved vows from answers 1-3 in order without duplicates', () => {
    fc.assert(
      fc.property(answersArb, resolvedArb, (answers, resolved) => {
        const actual = detectVows(answers, resolved);
        expect(actual).toEqual(expectedVows(answers, resolved));
        expect(new Set(actual).size).toBe(actual.length);
      }),
      { numRuns: 200 }
    );
  });

  // Feature: story-flow, Property 1: Vow detection scope, order, and dedup
  it('never returns a vow that appears only in answer 4', () => {
    fc.assert(
      fc.property(answersArb, (answers) => {
        const withVow4 = [...answers.slice(0, 3), answers[3] + '. Zed will finish this by Sunday.'];
        const actual = detectVows(withVow4, []);
        expect(actual).not.toContain('Zed will finish this by Sunday');
        expect(actual).toEqual(detectVows(answers, []));
      }),
      { numRuns: 100 }
    );
  });
});

describe('vows idempotence property tests', () => {
  // Feature: story-flow, Property 4: Vow detection is idempotent and does not mutate its inputs
  // **Validates: Requirements 3.9, 18.2**
  it('detectVows returns equal results on repeat calls and leaves inputs unchanged', () => {
    fc.assert(
      fc.property(answersArb, resolvedArb, (answers, resolved) => {
        const answersBefore = structuredClone(answers);
        const resolvedBefore = structuredClone(resolved);

        const first = detectVows(answers, resolved);
        const second = detectVows(answers, resolved);

        expect(second).toEqual(first);
        expect(answers).toEqual(answersBefore);
        expect(resolved).toEqual(resolvedBefore);
      }),
      { numRuns: 100 }
    );
  });
});

describe('vows resolution property tests', () => {
  // Feature: story-flow, Property 5: Resolving a vow removes it from every later unresolved read
  // **Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.6, 18.2**
  it('a resolved vow never appears in later detectVows results', () => {
    fc.assert(
      fc.property(
        answersArb,
        resolvedArb,
        fc.constantFrom('kept', 'released'),
        fc.nat(),
        (answers, resolved, outcome, pick) => {
          const unresolved = detectVows(answers, resolved);
          fc.pre(unresolved.length > 0);
          const vow = unresolved[pick % unresolved.length];

          const updated = resolveVow(resolved, vow, outcome);
          const after = detectVows(answers, updated);

          expect(after).not.toContain(vow);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ---------------------------------------------------------------------------
// localStorage stub (Proxy pattern from store.property.test.js).
// vows.js reads the global `localStorage` at call time, so installing the stub
// on globalThis is enough.
// ---------------------------------------------------------------------------

function makeLocalStorageStub() {
  const data = new Map();

  const target = {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
    clear() {
      data.clear();
    },
    get length() {
      return data.size;
    },
    key(n) {
      return Array.from(data.keys())[n] ?? null;
    },
  };

  return new Proxy(target, {
    ownKeys() {
      return Array.from(data.keys());
    },
    getOwnPropertyDescriptor(_t, key) {
      if (data.has(key)) {
        return { value: data.get(key), writable: true, enumerable: true, configurable: true };
      }
      return undefined;
    },
    get(t, key) {
      if (data.has(key)) {
        return data.get(key);
      }
      const v = t[key];
      return typeof v === 'function' ? v.bind(t) : v;
    },
  });
}

const idArb = fc.stringMatching(/^[a-z0-9-]{1,12}$/);

const resolvedVowArb = fc.record({
  text: fc.string({ minLength: 1, maxLength: 40 }).map((s) => s.trim()).filter((s) => s.length > 0),
  resolution: fc.constantFrom('kept', 'released'),
});

describe('vows storage property tests', () => {
  const originalLocalStorage = globalThis.localStorage;

  afterAll(() => {
    globalThis.localStorage = originalLocalStorage;
  });

  // Feature: story-flow, Property 6: Resolved-vows storage round-trips
  // **Validates: Requirements 4.5, 4.7, 18.2**
  it('writeResolvedVows then readResolvedVows returns the same records in order', async () => {
    const { writeResolvedVows, readResolvedVows } = await import('../open-item-detection/vows.js');
    fc.assert(
      fc.property(idArb, idArb, fc.array(resolvedVowArb, { maxLength: 8 }), (appId, sessionId, records) => {
        globalThis.localStorage = makeLocalStorageStub();

        const result = writeResolvedVows(appId, sessionId, records);
        expect(result.ok).toBe(true);
        expect(readResolvedVows(appId, sessionId)).toEqual(records);
      }),
      { numRuns: 100 }
    );
  });
});
