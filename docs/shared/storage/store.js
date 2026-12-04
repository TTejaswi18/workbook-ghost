/**
 * shared/storage/store.js — localStorage persistence layer for Workbook Ghost.
 *
 * All keys follow the pattern  wbg_{appId}_{sessionId}_{suffix}
 * where suffix is a question index (number), "complete", "resolved", or for
 * the glossary the key is  wbg_{appId}_glossary  (no sessionId segment).
 *
 * When localStorage is not available (private-browsing mode, security error,
 * or test environment) every operation falls back to an in-memory Map so the
 * rest of the engine still works.  storageAvailable() reports which path is
 * active so the UI can show a warning banner.
 */

// ---------------------------------------------------------------------------
// Storage back-end: real localStorage or in-memory fallback
// ---------------------------------------------------------------------------

/**
 * Returns true when window.localStorage can be read and written.
 * Sets the module-level flag on first call; subsequent calls return the cached
 * value so the check only runs once per page load.
 *
 * @returns {boolean}
 */
export function storageAvailable() {
  return _storageAvailable;
}

// Detect availability once at module load time.
const _storageAvailable = (() => {
  try {
    const probe = '__wbg_probe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return true;
  } catch (_) {
    return false;
  }
})();

// In-memory fallback used when localStorage is unavailable.
const _memStore = new Map();

/**
 * Low-level: read a raw string from storage (or the fallback).
 * Returns null if the key is absent.
 *
 * @param {string} key
 * @returns {string|null}
 */
function _get(key) {
  if (_storageAvailable) {
    return localStorage.getItem(key);
  }
  return _memStore.has(key) ? _memStore.get(key) : null;
}

/**
 * Low-level: write a raw string to storage (or the fallback).
 *
 * @param {string} key
 * @param {string} value
 */
function _set(key, value) {
  if (_storageAvailable) {
    localStorage.setItem(key, value);
  } else {
    _memStore.set(key, value);
  }
}

/**
 * Low-level: delete a key from storage (or the fallback).
 * Throws if the underlying removeItem throws.
 *
 * @param {string} key
 */
function _remove(key) {
  if (_storageAvailable) {
    localStorage.removeItem(key);
  } else {
    _memStore.delete(key);
  }
}

/**
 * Low-level: return all keys currently in storage (or the fallback).
 *
 * @returns {string[]}
 */
function _allKeys() {
  if (_storageAvailable) {
    return Object.keys(localStorage);
  }
  return Array.from(_memStore.keys());
}

// ---------------------------------------------------------------------------
// Key builders
// ---------------------------------------------------------------------------

/**
 * Builds the localStorage key for a single response.
 *
 * @param {string} appId
 * @param {string} sessionId
 * @param {number} questionIndex
 * @returns {string}
 */
function responseKey(appId, sessionId, questionIndex) {
  return `wbg_${appId}_${sessionId}_${questionIndex}`;
}

/**
 * Builds the localStorage key for the session completion flag.
 *
 * @param {string} appId
 * @param {string} sessionId
 * @returns {string}
 */
function completeKey(appId, sessionId) {
  return `wbg_${appId}_${sessionId}_complete`;
}

/**
 * Builds the localStorage key for the resolved-gaps index set.
 *
 * @param {string} appId
 * @param {string} sessionId
 * @returns {string}
 */
function resolvedKey(appId, sessionId) {
  return `wbg_${appId}_${sessionId}_resolved`;
}

/**
 * Builds the localStorage key for the app-scoped glossary.
 *
 * @param {string} appId
 * @returns {string}
 */
function glossaryKey(appId) {
  return `wbg_${appId}_glossary`;
}

// ---------------------------------------------------------------------------
// Response persistence
// ---------------------------------------------------------------------------

/**
 * Writes a response string for a given question index to storage.
 * The value is stored as a JSON string so it can be recovered unambiguously.
 *
 * @param {string} appId        - App identifier, e.g. "weekly-log"
 * @param {string} sessionId    - Session identifier
 * @param {number} questionIndex - Zero-based question index
 * @param {string} text         - The response text to store
 * @returns {void}
 */
export function writeResponse(appId, sessionId, questionIndex, text) {
  _set(responseKey(appId, sessionId, questionIndex), JSON.stringify(text));
}

/**
 * Reads the stored response for a given question index.
 * Returns null if nothing has been stored or if the stored value is corrupt.
 *
 * @param {string} appId
 * @param {string} sessionId
 * @param {number} questionIndex
 * @returns {string|null}
 */
export function readResponse(appId, sessionId, questionIndex) {
  const raw = _get(responseKey(appId, sessionId, questionIndex));
  if (raw === null) {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

/**
 * Reads all responses for a session as a fixed-length array.
 * Slots with no stored value are represented as empty strings.
 *
 * @param {string} appId
 * @param {string} sessionId
 * @param {number} total - Expected number of questions (array length)
 * @returns {string[]}   - Array of length `total`; absent responses are ''
 */
export function readAllResponses(appId, sessionId, total) {
  const results = [];
  for (let i = 0; i < total; i++) {
    const value = readResponse(appId, sessionId, i);
    results.push(value !== null ? value : '');
  }
  return results;
}

// ---------------------------------------------------------------------------
// Completion flag
// ---------------------------------------------------------------------------

/**
 * Marks a session as complete by writing a flag to storage.
 *
 * @param {string} appId
 * @param {string} sessionId
 * @returns {void}
 */
export function markComplete(appId, sessionId) {
  _set(completeKey(appId, sessionId), JSON.stringify(true));
}

/**
 * Returns true if the given session has been marked complete.
 *
 * @param {string} appId
 * @param {string} sessionId
 * @returns {boolean}
 */
export function isComplete(appId, sessionId) {
  const raw = _get(completeKey(appId, sessionId));
  if (raw === null) {
    return false;
  }
  try {
    return JSON.parse(raw) === true;
  } catch (_) {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Resolved gaps
// ---------------------------------------------------------------------------

/**
 * Writes the set of resolved gap indices for a session.
 * The Set is serialised to a JSON array of numbers.
 *
 * @param {string}      appId
 * @param {string}      sessionId
 * @param {Set<number>} resolved  - Indices of gap items the user has resolved
 * @returns {void}
 */
export function writeResolvedGaps(appId, sessionId, resolved) {
  _set(resolvedKey(appId, sessionId), JSON.stringify(Array.from(resolved)));
}

/**
 * Reads the set of resolved gap indices for a session.
 * Returns an empty Set if nothing has been stored or the value is corrupt.
 *
 * @param {string} appId
 * @param {string} sessionId
 * @returns {Set<number>}
 */
export function readResolvedGaps(appId, sessionId) {
  const raw = _get(resolvedKey(appId, sessionId));
  if (raw === null) {
    return new Set();
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return new Set();
    }
    return new Set(parsed);
  } catch (_) {
    return new Set();
  }
}

// ---------------------------------------------------------------------------
// Closed flag (an entry the user has closed; nothing is deleted)
// ---------------------------------------------------------------------------

/**
 * Returns true when the session has been marked closed. Missing or corrupt
 * values count as not closed.
 *
 * @param {string} appId
 * @param {string} sessionId
 * @returns {boolean}
 */
export function readClosed(appId, sessionId) {
  try {
    return JSON.parse(_get(`wbg_${appId}_${sessionId}_closed`)) === true;
  } catch (_) {
    return false;
  }
}

/**
 * Marks a session closed (true) or open again (false). Never throws.
 * Writes the key wbg_{appId}_{sessionId}_closed.
 *
 * @param {string} appId
 * @param {string} sessionId
 * @param {boolean} closed
 * @returns {boolean} true when the value was written
 */
export function writeClosed(appId, sessionId, closed) {
  try {
    _set(`wbg_${appId}_${sessionId}_closed`, JSON.stringify(closed === true));
    return true;
  } catch (_) {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------

/**
 * Writes the full glossary for an app to storage.
 * The entry array is serialised as JSON.
 *
 * @param {string}         appId
 * @param {GlossaryEntry[]} entries - Array of { term, definition } objects
 * @returns {void}
 */
export function writeGlossary(appId, entries) {
  _set(glossaryKey(appId), JSON.stringify(entries));
}

/**
 * Reads the glossary for an app from storage.
 * Returns an empty array if nothing has been stored or the value is corrupt.
 *
 * @param {string} appId
 * @returns {GlossaryEntry[]}
 */
export function readGlossary(appId) {
  const raw = _get(glossaryKey(appId));
  if (raw === null) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed;
  } catch (_) {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Session enumeration
// ---------------------------------------------------------------------------

/**
 * Returns all unique session IDs that have been stored for the given app.
 *
 * Keys follow  wbg_{appId}_{sessionId}_{suffix}.  This function scans all
 * stored keys, filters to those prefixed  wbg_{appId}_,  then extracts the
 * second segment (the sessionId).  The special suffixes "complete",
 * "resolved", and "glossary" are excluded because they are not session IDs.
 *
 * @param {string} appId
 * @returns {string[]}  - Deduplicated array of session IDs
 */
export function getAllSessionIds(appId) {
  const prefix = `wbg_${appId}_`;
  const specialSuffixes = new Set(['complete', 'resolved', 'glossary']);
  const sessionIds = new Set();


  for (const key of _allKeys()) {
    if (!key.startsWith(prefix)) {
      continue;
    }

    // The closed flag is not session data: a session that only has this key
    // is not listed.
    if (key.endsWith('_closed')) {
      continue;
    }

    // Key structure after the prefix: {sessionId}_{suffix}
    // The sessionId itself may contain underscores, so we find the LAST
    // underscore to split off the suffix.
    const afterPrefix = key.slice(prefix.length);
    const lastUnderscore = afterPrefix.lastIndexOf('_');

    if (lastUnderscore === -1) {
      // Key is  wbg_{appId}_glossary  (no session segment) — skip
      continue;
    }

    const suffix = afterPrefix.slice(lastUnderscore + 1);
    const candidateSessionId = afterPrefix.slice(0, lastUnderscore);

    // Skip the glossary key (no sessionId in it) and special per-session suffixes
    // that share a name with our exclusion list.
    if (specialSuffixes.has(suffix) || specialSuffixes.has(candidateSessionId)) {
      // If the whole afterPrefix is "glossary" that is caught above.
      // Here we only need to allow valid session IDs through.
    }

    // A numeric suffix or the word "complete"/"resolved" after a real sessionId
    // are all fine — we want the sessionId portion either way.
    // Only exclude entries where the whole afterPrefix is a special suffix
    // (meaning there is no real sessionId — these are top-level app keys).
    if (specialSuffixes.has(afterPrefix)) {
      continue;
    }

    sessionIds.add(candidateSessionId);
  }

  return Array.from(sessionIds);
}

// ---------------------------------------------------------------------------
// Bulk removal
// ---------------------------------------------------------------------------

/**
 * Removes every storage entry whose key starts with  wbg_{appId}_.
 *
 * Returns { removed, failed } where:
 *   removed — number of keys successfully deleted
 *   failed  — true if any removal threw an error
 *
 * If a removal throws, the function sets failed=true and continues attempting
 * the remaining keys so that as many entries as possible are cleaned up.
 *
 * @param {string} appId
 * @returns {{ removed: number, failed: boolean }}
 */
export function removeAllEntries(appId) {
  const prefix = `wbg_${appId}_`;
  const keysToRemove = _allKeys().filter(k => k.startsWith(prefix));

  // Remember each removed entry so a failure can be rolled back (no partial removal).
  const removedEntries = [];

  for (const key of keysToRemove) {
    try {
      const value = _get(key);
      _remove(key);
      removedEntries.push([key, value]);
    } catch (_) {
      restoreEntries(removedEntries);
      return { removed: 0, failed: true };
    }
  }

  return { removed: removedEntries.length, failed: false };
}

/**
 * Writes back [key, value] pairs after a failed bulk removal.
 * Best effort: a failure to restore one entry does not stop the others.
 *
 * @param {Array<[string, string|null]>} entries
 * @returns {void}
 */
function restoreEntries(entries) {
  for (const [key, value] of entries) {
    try {
      if (value !== null) {
        _set(key, value);
      }
    } catch (_) {
      // Nothing more can be done for this entry.
    }
  }
}

/**
 * Counts the storage entries whose key starts with  wbg_{appId}_.
 *
 * @param {string} appId
 * @returns {number} How many entries removeAllEntries(appId) would delete.
 */
export function countEntries(appId) {
  const prefix = `wbg_${appId}_`;
  return _allKeys().filter(k => k.startsWith(prefix)).length;
}
