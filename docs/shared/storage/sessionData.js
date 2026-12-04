// shared/storage/sessionData.js
// Removes the stored data of ONE session of ONE app. The store's own bulk
// removal (clearAllData) deletes every session of the app, which would wipe
// other sessions such as the Weekly Log history, so this small module exists.
// No DOM and no app-specific logic. The appId is always passed in.

import { storageAvailable, removeAllEntries } from './store.js';

// Keys of one session look like wbg_{appId}_{sessionId}_{suffix}, where suffix
// is a question number, "complete", "resolved" or "vows".
const SESSION_SUFFIX = /^(\d+|complete|resolved|vows|closed)$/;

// Takes: appId and sessionId (non-empty strings).
// Returns: { removed, failed }. removed counts deleted keys; failed is true if
// something threw or the input was invalid (nothing is deleted in that case).
// Side effects: deletes only keys of that app and session. The app-wide glossary
// key and other sessions are left alone. If real localStorage is unavailable the
// data lives only in the store's memory fallback, which cannot be listed, so the
// app's whole memory entries are cleared instead (they are not persisted anyway).
export function clearSessionData(appId, sessionId) {
  if (typeof appId !== 'string' || appId === '' || typeof sessionId !== 'string' || sessionId === '') {
    return { removed: 0, failed: true };
  }
  if (!storageAvailable()) return removeAllEntries(appId);
  try {
    return removeSessionKeys(`wbg_${appId}_${sessionId}_`);
  } catch (error) {
    return { removed: 0, failed: true };
  }
}

// Removes every key that starts with prefix and ends in a session suffix.
function removeSessionKeys(prefix) {
  const keys = Object.keys(localStorage).filter(isSessionKey(prefix));
  let removed = 0;
  let failed = false;
  keys.forEach(key => {
    try {
      localStorage.removeItem(key);
      removed += 1;
    } catch (error) {
      failed = true;
    }
  });
  return { removed, failed };
}

// Returns a filter function that accepts keys of exactly this session.
function isSessionKey(prefix) {
  return key => key.startsWith(prefix) && SESSION_SUFFIX.test(key.slice(prefix.length));
}
