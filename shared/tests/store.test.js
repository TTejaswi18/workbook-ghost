/**
 * shared/tests/store.test.js — unit tests for shared/storage/store.js
 *
 * Tests cover:
 *  1. Key formatting (response, complete, resolved, glossary)
 *  2. In-memory fallback when localStorage is unavailable
 *  3. removeAllEntries prefix filtering and accurate counts
 *  4. Corrupt JSON — safe null/empty returns
 *  5. Round-trip correctness (write then read)
 *  6. getAllSessionIds — deduplication and special-suffix exclusion
 *  7. isComplete / markComplete
 *  8. readAllResponses — absent slots are empty strings
 */

import { jest } from '@jest/globals';

// ---------------------------------------------------------------------------
// localStorage stub
//
// store.js calls Object.keys(localStorage) inside _allKeys() to enumerate
// keys.  The stub must therefore make its stored keys visible as own
// enumerable properties.  We achieve this with a Proxy whose ownKeys trap
// delegates to the backing Map, while keeping helper methods on the target.
// ---------------------------------------------------------------------------

function makeLocalStorageStub() {
  // Plain backing storage — data-only keys live here.
  const data = new Map();

  // Target object: methods only. Data keys are served via the Proxy traps.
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

  const proxy = new Proxy(target, {
    // Object.keys() uses ownKeys + getOwnPropertyDescriptor.
    ownKeys() {
      return Array.from(data.keys());
    },
    getOwnPropertyDescriptor(_t, key) {
      if (data.has(key)) {
        return { value: data.get(key), writable: true, enumerable: true, configurable: true };
      }
      return undefined;
    },
    // Property reads: data keys first, then methods.
    get(t, key) {
      if (data.has(key)) {
        return data.get(key);
      }
      const v = t[key];
      return typeof v === 'function' ? v.bind(t) : v;
    },
  });

  return proxy;
}

// ---------------------------------------------------------------------------
// Suite 1 — Key formatting
// ---------------------------------------------------------------------------

describe('Key formatting', () => {
  let store;
  let stub;

  beforeEach(async () => {
    stub = makeLocalStorageStub();
    globalThis.localStorage = stub;
    jest.resetModules();
    store = await import('../storage/store.js');
  });

  afterEach(() => {
    stub.clear();
  });

  test('response key: wbg_{appId}_{sessionId}_{questionIndex}', () => {
    store.writeResponse('weekly-log', 'sess1', 0, 'hello');
    expect(stub.getItem('wbg_weekly-log_sess1_0')).not.toBeNull();
  });

  test('completion flag key: wbg_{appId}_{sessionId}_complete', () => {
    store.markComplete('weekly-log', 'sess1');
    expect(stub.getItem('wbg_weekly-log_sess1_complete')).not.toBeNull();
  });

  test('resolved gaps key: wbg_{appId}_{sessionId}_resolved', () => {
    store.writeResolvedGaps('weekly-log', 'sess1', new Set([0, 2]));
    expect(stub.getItem('wbg_weekly-log_sess1_resolved')).not.toBeNull();
  });

  test('glossary key: wbg_{appId}_glossary (no sessionId segment)', () => {
    store.writeGlossary('weekly-log', [{ term: 'API', definition: 'Application Programming Interface' }]);
    expect(stub.getItem('wbg_weekly-log_glossary')).not.toBeNull();
    // Must not contain a sessionId segment.
    const keys = Object.keys(stub);
    expect(keys.some(k => k === 'wbg_weekly-log_glossary')).toBe(true);
  });

  test('response key string matches expected format exactly', () => {
    store.writeResponse('weekly-log', 'sess1', 3, 'value');
    const keys = Object.keys(stub);
    expect(keys).toContain('wbg_weekly-log_sess1_3');
  });
});

// ---------------------------------------------------------------------------
// Suite 2 — In-memory fallback when localStorage is unavailable
// ---------------------------------------------------------------------------

describe('In-memory fallback', () => {
  let store;

  beforeEach(async () => {
    // Replace localStorage with a stub that throws on every access,
    // simulating an unavailable storage (e.g. private browsing mode).
    globalThis.localStorage = {
      setItem() { throw new Error('localStorage unavailable'); },
      getItem() { throw new Error('localStorage unavailable'); },
      removeItem() { throw new Error('localStorage unavailable'); },
    };
    jest.resetModules();
    store = await import('../storage/store.js');
  });

  afterEach(() => {
    delete globalThis.localStorage;
  });

  test('storageAvailable() returns false', () => {
    expect(store.storageAvailable()).toBe(false);
  });

  test('write then read still works via in-memory fallback', () => {
    store.writeResponse('app', 'sid', 1, 'fallback value');
    expect(store.readResponse('app', 'sid', 1)).toBe('fallback value');
  });

  test('markComplete and isComplete work via in-memory fallback', () => {
    expect(store.isComplete('app', 'sid')).toBe(false);
    store.markComplete('app', 'sid');
    expect(store.isComplete('app', 'sid')).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Suite 3 — removeAllEntries prefix filtering
// ---------------------------------------------------------------------------

describe('removeAllEntries prefix filtering', () => {
  let store;
  let stub;

  beforeEach(async () => {
    stub = makeLocalStorageStub();
    globalThis.localStorage = stub;
    jest.resetModules();
    store = await import('../storage/store.js');
  });

  afterEach(() => {
    stub.clear();
  });

  test('removes only keys prefixed wbg_{appId}_ and returns correct removed count', () => {
    // Three app-owned keys.
    stub.setItem('wbg_myapp_sess_0', '"a"');
    stub.setItem('wbg_myapp_sess_1', '"b"');
    stub.setItem('wbg_myapp_sess_complete', 'true');
    // Two unrelated keys that must survive.
    stub.setItem('wbg_otherapp_sess_0', '"x"');
    stub.setItem('unrelated_key', 'value');

    const result = store.removeAllEntries('myapp');

    expect(result.removed).toBe(3);
    expect(result.failed).toBe(false);
  });

  test('leaves unrelated keys untouched', () => {
    stub.setItem('wbg_myapp_sess_0', '"a"');
    stub.setItem('wbg_otherapp_sess_0', '"x"');
    stub.setItem('unrelated_key', 'value');

    store.removeAllEntries('myapp');

    expect(stub.getItem('wbg_otherapp_sess_0')).not.toBeNull();
    expect(stub.getItem('unrelated_key')).not.toBeNull();
    expect(stub.getItem('wbg_myapp_sess_0')).toBeNull();
  });

  test('returns removed=0 when no matching keys exist', () => {
    stub.setItem('wbg_otherapp_sess_0', '"x"');
    const result = store.removeAllEntries('myapp');
    expect(result.removed).toBe(0);
    expect(result.failed).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Suite 4 — Corrupt JSON
// ---------------------------------------------------------------------------

describe('Corrupt JSON is treated as absent', () => {
  let store;
  let stub;

  beforeEach(async () => {
    stub = makeLocalStorageStub();
    globalThis.localStorage = stub;
    jest.resetModules();
    store = await import('../storage/store.js');
  });

  afterEach(() => {
    stub.clear();
  });

  test('readResponse returns null for corrupt JSON', () => {
    stub.setItem('wbg_app_sess_0', '<<<not json>>>');
    expect(store.readResponse('app', 'sess', 0)).toBeNull();
  });

  test('readGlossary returns [] for corrupt JSON', () => {
    stub.setItem('wbg_app_glossary', '<<<not json>>>');
    expect(store.readGlossary('app')).toEqual([]);
  });

  test('readResolvedGaps returns empty Set for corrupt JSON', () => {
    stub.setItem('wbg_app_sess_resolved', '<<<not json>>>');
    const result = store.readResolvedGaps('app', 'sess');
    expect(result instanceof Set).toBe(true);
    expect(result.size).toBe(0);
  });

  test('readGlossary returns [] when stored value is not an array', () => {
    stub.setItem('wbg_app_glossary', '"just a string"');
    expect(store.readGlossary('app')).toEqual([]);
  });

  test('readResolvedGaps returns empty Set when stored value is not an array', () => {
    stub.setItem('wbg_app_sess_resolved', '{"a":1}');
    const result = store.readResolvedGaps('app', 'sess');
    expect(result.size).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Suite 5 — Round-trip correctness
// ---------------------------------------------------------------------------

describe('Round-trip correctness', () => {
  let store;
  let stub;

  beforeEach(async () => {
    stub = makeLocalStorageStub();
    globalThis.localStorage = stub;
    jest.resetModules();
    store = await import('../storage/store.js');
  });

  afterEach(() => {
    stub.clear();
  });

  test('write then read returns the exact same string', () => {
    const text = 'Completed the sprint review and updated the backlog.';
    store.writeResponse('app', 'sess', 2, text);
    expect(store.readResponse('app', 'sess', 2)).toBe(text);
  });

  test('stored raw value is parseable JSON', () => {
    store.writeResponse('app', 'sess', 0, 'hello world');
    const raw = stub.getItem('wbg_app_sess_0');
    expect(() => JSON.parse(raw)).not.toThrow();
    expect(JSON.parse(raw)).toBe('hello world');
  });

  test('special characters round-trip correctly', () => {
    const text = 'Line 1\nLine 2\t"quoted"\\ backslash';
    store.writeResponse('app', 'sess', 5, text);
    expect(store.readResponse('app', 'sess', 5)).toBe(text);
  });

  test('empty string round-trips correctly', () => {
    store.writeResponse('app', 'sess', 0, '');
    expect(store.readResponse('app', 'sess', 0)).toBe('');
  });
});

// ---------------------------------------------------------------------------
// Suite 6 — getAllSessionIds
// ---------------------------------------------------------------------------

describe('getAllSessionIds', () => {
  let store;
  let stub;

  beforeEach(async () => {
    stub = makeLocalStorageStub();
    globalThis.localStorage = stub;
    jest.resetModules();
    store = await import('../storage/store.js');
  });

  afterEach(() => {
    stub.clear();
  });

  test('returns both session IDs written under the same appId', () => {
    store.writeResponse('app', 'sessA', 0, 'one');
    store.writeResponse('app', 'sessB', 0, 'two');
    const ids = store.getAllSessionIds('app');
    expect(ids).toContain('sessA');
    expect(ids).toContain('sessB');
  });

  test('no duplicate session IDs even with multiple keys per session', () => {
    store.writeResponse('app', 'sessA', 0, 'one');
    store.writeResponse('app', 'sessA', 1, 'two');
    store.markComplete('app', 'sessA');
    const ids = store.getAllSessionIds('app');
    const sessACount = ids.filter(id => id === 'sessA').length;
    expect(sessACount).toBe(1);
  });

  test('"complete" is not returned as a session ID', () => {
    store.markComplete('app', 'sess1');
    const ids = store.getAllSessionIds('app');
    expect(ids).not.toContain('complete');
  });

  test('"resolved" is not returned as a session ID', () => {
    store.writeResolvedGaps('app', 'sess1', new Set([0]));
    const ids = store.getAllSessionIds('app');
    expect(ids).not.toContain('resolved');
  });

  test('"glossary" is not returned as a session ID', () => {
    store.writeGlossary('app', []);
    const ids = store.getAllSessionIds('app');
    expect(ids).not.toContain('glossary');
  });

  test('sessions from a different appId are not returned', () => {
    store.writeResponse('appA', 'sessA', 0, 'a');
    store.writeResponse('appB', 'sessB', 0, 'b');
    const ids = store.getAllSessionIds('appA');
    expect(ids).not.toContain('sessB');
  });
});

// ---------------------------------------------------------------------------
// Suite 7 — isComplete / markComplete
// ---------------------------------------------------------------------------

describe('isComplete and markComplete', () => {
  let store;
  let stub;

  beforeEach(async () => {
    stub = makeLocalStorageStub();
    globalThis.localStorage = stub;
    jest.resetModules();
    store = await import('../storage/store.js');
  });

  afterEach(() => {
    stub.clear();
  });

  test('isComplete returns false before markComplete is called', () => {
    expect(store.isComplete('app', 'sess')).toBe(false);
  });

  test('isComplete returns true after markComplete is called', () => {
    store.markComplete('app', 'sess');
    expect(store.isComplete('app', 'sess')).toBe(true);
  });

  test('marking one session complete does not affect another session', () => {
    store.markComplete('app', 'sess1');
    expect(store.isComplete('app', 'sess2')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Suite 8 — readAllResponses
// ---------------------------------------------------------------------------

describe('readAllResponses', () => {
  let store;
  let stub;

  beforeEach(async () => {
    stub = makeLocalStorageStub();
    globalThis.localStorage = stub;
    jest.resetModules();
    store = await import('../storage/store.js');
  });

  afterEach(() => {
    stub.clear();
  });

  test('absent indices are empty strings, present indices keep their values', () => {
    store.writeResponse('app', 'sess', 0, 'first answer');
    store.writeResponse('app', 'sess', 2, 'third answer');
    // 4-question session; indices 1 and 3 were never written.
    const responses = store.readAllResponses('app', 'sess', 4);
    expect(responses).toHaveLength(4);
    expect(responses[0]).toBe('first answer');
    expect(responses[1]).toBe('');
    expect(responses[2]).toBe('third answer');
    expect(responses[3]).toBe('');
  });

  test('returns all empty strings for a session with no written responses', () => {
    const responses = store.readAllResponses('app', 'sess', 3);
    expect(responses).toEqual(['', '', '']);
  });

  test('returns a single-element array for total=1', () => {
    store.writeResponse('app', 'sess', 0, 'only');
    const responses = store.readAllResponses('app', 'sess', 1);
    expect(responses).toEqual(['only']);
  });
});
