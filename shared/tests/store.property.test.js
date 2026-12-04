/**
 * shared/tests/store.property.test.js — property-based tests for shared/storage/store.js
 *
 * Uses fast-check to verify universal properties hold across arbitrary inputs.
 * All properties run a minimum of 100 iterations.
 *
 * Tag: Feature: workbook-ghost
 */

import { jest } from '@jest/globals';
import fc from 'fast-check';

// ---------------------------------------------------------------------------
// localStorage stub (mirrors the one in store.test.js)
//
// Object.keys(localStorage) must return the data keys so that _allKeys()
// works correctly inside store.js.  The Proxy forwards ownKeys to the backing
// Map while keeping helper methods on the target.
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

// ---------------------------------------------------------------------------
// Property 9 — Clear all data removes every application-owned entry
//
// Validates: Requirements 9.3
//
// For any localStorage state with n entries prefixed `wbg_{appId}_`,
// calling removeAllEntries(appId) and then enumerating keys yields zero keys
// beginning with `wbg_{appId}_`.  Unrelated keys must remain intact.
// ---------------------------------------------------------------------------

describe('Property 9: Clear all data removes every application-owned entry', () => {
  test('removeAllEntries removes all wbg_{appId}_ keys and leaves unrelated keys intact', async () => {
    // Arbitrary appId: starts with a lowercase letter, up to 10 alphanumeric chars.
    const appIdArb = fc.stringMatching(/^[a-z][a-z0-9]{0,9}$/);

    // Unrelated key-value pairs — keys must NOT start with `wbg_` to avoid
    // accidental overlap with any app prefix.
    const unrelatedPairsArb = fc.array(
      fc.tuple(
        fc.string({ minLength: 1, maxLength: 30 }).filter(k => !k.startsWith('wbg_')),
        fc.string(),
      ),
      { minLength: 0, maxLength: 20 },
    );

    // Pairs whose keys will be stored under the wbg_{appId}_ prefix.
    // The raw key segment (before prefixing) is 1–20 characters.
    const prefixedPairsArb = fc.array(
      fc.tuple(fc.string({ minLength: 1, maxLength: 20 }), fc.string()),
      { minLength: 1, maxLength: 20 },
    );

    await fc.assert(
      fc.asyncProperty(appIdArb, unrelatedPairsArb, prefixedPairsArb, async (appId, unrelated, prefixed) => {
        // 1. Install a fresh in-memory localStorage stub.
        const stub = makeLocalStorageStub();
        globalThis.localStorage = stub;

        // 2. Reset modules so store.js re-evaluates _storageAvailable and
        //    picks up the new stub on its next import.
        jest.resetModules();
        const store = await import('../storage/store.js');

        // 3a. Seed unrelated keys (guaranteed not to start with `wbg_`).
        for (const [key, value] of unrelated) {
          stub.setItem(key, value);
        }

        // 3b. Seed prefixed entries — prepend wbg_{appId}_ to each key.
        const appPrefix = `wbg_${appId}_`;
        for (const [keySuffix, value] of prefixed) {
          stub.setItem(`${appPrefix}${keySuffix}`, value);
        }

        // 4. Call removeAllEntries for this appId.
        store.removeAllEntries(appId);

        // 5. Assert zero remaining keys start with wbg_{appId}_.
        const remaining = Object.keys(stub);
        const ownedAfter = remaining.filter(k => k.startsWith(appPrefix));
        if (ownedAfter.length !== 0) {
          return false;
        }

        // 6. Assert all unrelated keys are still present.
        for (const [key] of unrelated) {
          if (stub.getItem(key) === null) {
            return false;
          }
        }

        return true;
      }),
      { numRuns: 100 },
    );
  });
});

// ---------------------------------------------------------------------------
// Property 14 — Per-app localStorage isolation
//
// Feature: workbook-ghost, Property 14: Per-app localStorage isolation
// Validates: Requirements 2.2, 9.3
//
// For any two distinct appId values A and B:
//   1. A response written under appId A uses the key wbg_A_{sessionId}_{questionIndex}.
//   2. readResponse(appIdB, ...) returns null — B cannot see A's data.
//   3. removeAllEntries(appIdB) does not remove entries written under appId A.
//   4. A glossary written under appId A is invisible to readGlossary(appIdB).
// ---------------------------------------------------------------------------

describe('Property 14: Per-app localStorage isolation', () => {
  // Feature: workbook-ghost, Property 14: Per-app localStorage isolation

  let stub;
  let store;

  beforeEach(async () => {
    stub = makeLocalStorageStub();
    globalThis.localStorage = stub;
    jest.resetModules();
    store = await import('../storage/store.js');
  });

  afterEach(() => {
    stub.clear();
    delete globalThis.localStorage;
  });

  test('P14: entries written under appId A are invisible to appId B', async () => {
    // Two distinct appIds: lowercase letter followed by up to 8 alphanumeric chars.
    const twoDistinctAppIds = fc
      .tuple(
        fc.stringMatching(/^[a-z][a-z0-9]{0,8}$/),
        fc.stringMatching(/^[a-z][a-z0-9]{0,8}$/)
      )
      .filter(([a, b]) => a !== b);

    const sessionIdArb = fc.string({ minLength: 1, maxLength: 20 });
    const questionIndexArb = fc.integer({ min: 0, max: 9 });
    const responseTextArb = fc.string({ minLength: 1 });

    await fc.assert(
      fc.asyncProperty(
        twoDistinctAppIds,
        sessionIdArb,
        questionIndexArb,
        responseTextArb,
        async ([appIdA, appIdB], sessionId, questionIndex, responseText) => {
          // Fresh store + stub for each iteration so there is no state bleed.
          stub.clear();
          jest.resetModules();
          store = await import('../storage/store.js');

          // 1. Write a response under appId A.
          store.writeResponse(appIdA, sessionId, questionIndex, responseText);

          // 2. appId B cannot read the entry written under appId A.
          const readByB = store.readResponse(appIdB, sessionId, questionIndex);
          expect(readByB).toBeNull();

          // 3. The key stored uses appId A's prefix, not appId B's.
          const expectedKey = `wbg_${appIdA}_${sessionId}_${questionIndex}`;
          const wrongKey    = `wbg_${appIdB}_${sessionId}_${questionIndex}`;
          expect(stub.getItem(expectedKey)).not.toBeNull();
          expect(stub.getItem(wrongKey)).toBeNull();

          // 4. Clearing appId B's entries does not remove appId A's entry.
          store.removeAllEntries(appIdB);
          const afterClear = store.readResponse(appIdA, sessionId, questionIndex);
          expect(afterClear).toBe(responseText);

          // 5. Glossary written under appId A is invisible to appId B.
          const glossaryEntries = [{ term: 'alpha', definition: 'first' }];
          store.writeGlossary(appIdA, glossaryEntries);
          const glossaryByB = store.readGlossary(appIdB);
          expect(glossaryByB).toEqual([]);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ---------------------------------------------------------------------------
// Property 2 — Response persistence round-trip
//
// Feature: workbook-ghost, Property 2: Response persistence round-trip
//
// For any session and any valid response text at any question index,
// writeResponse → readResponse returns the original string and the
// localStorage value is parseable JSON equal to that string.
//
// Validates: Requirements 2.1, 2.2, 2.5
// ---------------------------------------------------------------------------

describe('Property 2: Response persistence round-trip', () => {
  let stub;
  let store;

  // Install the stub once and import the module once.
  // The backing Map is cleared between iterations so each run starts fresh
  // without the overhead of re-importing the module on every iteration.
  beforeAll(async () => {
    // Build a stub that exposes a _clear() helper for the property loop.
    const data = new Map();
    const target = {
      getItem(key) { return data.has(key) ? data.get(key) : null; },
      setItem(key, value) { data.set(key, String(value)); },
      removeItem(key) { data.delete(key); },
      clear() { data.clear(); },
      get length() { return data.size; },
      key(n) { return Array.from(data.keys())[n] ?? null; },
    };
    stub = new Proxy(target, {
      ownKeys() { return Array.from(data.keys()); },
      getOwnPropertyDescriptor(_t, key) {
        if (data.has(key)) {
          return { value: data.get(key), writable: true, enumerable: true, configurable: true };
        }
        return undefined;
      },
      get(t, key) {
        if (key === '_clear') { return () => data.clear(); }
        if (data.has(key)) { return data.get(key); }
        const v = t[key];
        return typeof v === 'function' ? v.bind(t) : v;
      },
    });

    globalThis.localStorage = stub;
    jest.resetModules();
    store = await import('../storage/store.js');
  });

  afterAll(() => {
    delete globalThis.localStorage;
  });

  test(
    'writeResponse then readResponse returns the original string; raw value is parseable JSON',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          // appId: lowercase hex string, 1–10 chars (no underscores, never empty)
          fc.hexaString({ minLength: 1, maxLength: 10 }),
          // sessionId: same constraints
          fc.hexaString({ minLength: 1, maxLength: 10 }),
          // questionIndex: 0–99
          fc.integer({ min: 0, max: 99 }),
          // response text: non-empty (any unicode)
          fc.string({ minLength: 1 }),
          async (appId, sessionId, questionIndex, text) => {
            // Fresh storage for every iteration.
            stub._clear();

            // Write the response.
            store.writeResponse(appId, sessionId, questionIndex, text);

            // 1. readResponse must return the exact same string.
            const readBack = store.readResponse(appId, sessionId, questionIndex);
            if (readBack !== text) {
              throw new Error(
                `readResponse returned ${JSON.stringify(readBack)}, expected ${JSON.stringify(text)}`
              );
            }

            // 2. The raw localStorage value must be valid JSON that equals text.
            const key = `wbg_${appId}_${sessionId}_${questionIndex}`;
            const raw = stub.getItem(key);
            if (raw === null) {
              throw new Error(`Expected localStorage key "${key}" to exist but it was null`);
            }

            let parsed;
            try {
              parsed = JSON.parse(raw);
            } catch (e) {
              throw new Error(`Raw value at "${key}" is not valid JSON: ${raw}`);
            }

            if (parsed !== text) {
              throw new Error(
                `JSON.parse(raw) returned ${JSON.stringify(parsed)}, expected ${JSON.stringify(text)}`
              );
            }
          }
        ),
        { numRuns: 100 }
      );
    }
  );
});
