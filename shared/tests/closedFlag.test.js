/**
 * shared/tests/closedFlag.test.js — the "_closed" suffix in shared/storage/store.js
 * (runs on the in-memory fallback, since node has no localStorage).
 */

import {
  writeResponse,
  writeClosed,
  readClosed,
  getAllSessionIds,
  countEntries,
  removeAllEntries,
} from '../storage/store.js';

describe('closed flag', () => {
  test('defaults to false and round-trips', () => {
    expect(readClosed('cf-app', 's1')).toBe(false);
    expect(writeClosed('cf-app', 's1', true)).toBe(true);
    expect(readClosed('cf-app', 's1')).toBe(true);
    writeClosed('cf-app', 's1', false);
    expect(readClosed('cf-app', 's1')).toBe(false);
  });

  test('a session with only a closed flag is not listed, one with data is', () => {
    writeClosed('cf-list', 'only-flag', true);
    writeResponse('cf-list', 'real', 0, 'hello');
    writeClosed('cf-list', 'real', true);
    expect(getAllSessionIds('cf-list')).toEqual(['real']);
  });

  test('countEntries counts the flag and removeAllEntries removes it', () => {
    writeResponse('cf-clear', 'a', 0, 'x');
    writeClosed('cf-clear', 'a', true);
    expect(countEntries('cf-clear')).toBe(2);
    removeAllEntries('cf-clear');
    expect(countEntries('cf-clear')).toBe(0);
    expect(readClosed('cf-clear', 'a')).toBe(false);
  });
});
