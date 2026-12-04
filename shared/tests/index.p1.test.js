/**
 * shared/tests/index.p1.test.js — property-based test for shared/index.js
 *
 * Property 1: whitespace-only responses to required questions are rejected
 * and nothing is written to the Store.
 *
 * Feature: workbook-ghost, Property 1: Whitespace-only responses to required
 * questions are rejected
 */

import { jest } from '@jest/globals';
import fc from 'fast-check';

// ---------------------------------------------------------------------------
// localStorage stub (same approach as store.property.test.js).
// Object.keys(localStorage) must list the data keys, so a Proxy forwards
// ownKeys to the backing Map.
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

// Characters that String.prototype.trim() removes.
const WHITESPACE_CHARS = [
  ' ', '\t', '\n', '\r', '\v', '\f',
  '\u00a0', '\u2003', '\u2028', '\u2029', '\u3000', '\ufeff',
];

const whitespaceStringArb = fc
  .array(fc.constantFrom(...WHITESPACE_CHARS), { minLength: 0, maxLength: 40 })
  .map(chars => chars.join(''));

// ---------------------------------------------------------------------------
// Property 1
//
// Validates: Requirements 1.4
// ---------------------------------------------------------------------------

describe('Property 1: Whitespace-only responses to required questions are rejected', () => {
  test('submitResponse returns EMPTY_RESPONSE and writes nothing to the Store', async () => {
    const stub = makeLocalStorageStub();
    globalThis.localStorage = stub;
    jest.resetModules();
    const { initSession, submitResponse } = await import('../index.js');

    const config = [
      { id: 'q1', text: 'First?', required: true },
      { id: 'q2', text: 'Second?', required: true },
    ];

    fc.assert(
      fc.property(whitespaceStringArb, fc.integer({ min: 0, max: 1 }), (text, index) => {
        stub.clear();
        const handle = initSession('p1app', config, 'session-p1');
        const keysBefore = Object.keys(stub);

        const result = submitResponse(handle, index, text);

        expect(result).toEqual({ ok: false, error: 'EMPTY_RESPONSE' });
        expect(Object.keys(stub)).toEqual(keysBefore);
        expect(Object.keys(stub).length).toBe(0);
      }),
      { numRuns: 100 },
    );
  });
});
