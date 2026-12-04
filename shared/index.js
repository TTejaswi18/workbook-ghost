/**
 * shared/index.js — Public API for the Workbook Ghost core engine.
 *
 * This is the only file app shells import from. It composes the internal
 * modules (questionFlow, store, summaryAssembler, glossary, gapDetector).
 *
 * Example (from an app):
 *   import { initSession, submitResponse } from '../../shared/index.js';
 *
 * Active app context:
 *   The store needs an appId for every key, but several public functions
 *   (loadSession, getGlossary, resolveGapItem, ...) do not take one. Core
 *   therefore remembers the appId and question config passed to the most
 *   recent initSession call and uses them for those functions. Call
 *   initSession before any of them.
 */

import { validateConfig, isLastQuestion } from './knowledge-engine/questionFlow.js';
import * as store from './storage/store.js';
import { assemble } from './knowledge-engine/summaryAssembler.js';
import { extractEntries, mergeEntries, sortEntries } from './glossary/glossary.js';

// ---------------------------------------------------------------------------
// Active app context (set by initSession)
// ---------------------------------------------------------------------------

let activeAppId = null;
let activeConfig = null;

/**
 * Returns the active appId or throws if initSession has not been called.
 *
 * @returns {string}
 */
function requireAppId() {
  if (activeAppId === null) {
    throw new Error('No active app: call initSession(appId, config) first.');
  }
  return activeAppId;
}

/**
 * Builds a new session id from the current time and a random suffix.
 *
 * @returns {string}
 */
function generateSessionId() {
  const random = Math.random().toString(36).slice(2, 8);
  return `${Date.now()}-${random}`;
}

/**
 * Returns today's date as an ISO 8601 string (YYYY-MM-DD, local time).
 *
 * @returns {string}
 */
function todayIso() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * Builds a SessionHandle by reading any stored responses.
 * currentIndex is one past the highest question index that has a stored
 * response (an empty string stored for a skipped optional question counts).
 *
 * @param {string} appId
 * @param {QuestionConfig[]} config
 * @param {string} sessionId
 * @returns {SessionHandle}
 */
function buildHandle(appId, config, sessionId) {
  const responses = store.readAllResponses(appId, sessionId, config.length);
  let currentIndex = 0;
  for (let i = 0; i < config.length; i++) {
    if (store.readResponse(appId, sessionId, i) !== null) {
      currentIndex = i + 1;
    }
  }
  const today = todayIso();
  return {
    appId,
    sessionId,
    config,
    responses,
    currentIndex,
    isComplete: store.isComplete(appId, sessionId),
    dateRange: { start: today, end: today },
  };
}

// ---------------------------------------------------------------------------
// Session lifecycle
// ---------------------------------------------------------------------------

/**
 * Starts or resumes a session.
 *
 * @param {string} appId - App identifier, e.g. "weekly-log". Used in every storage key.
 * @param {QuestionConfig[]} config - Ordered questions; each needs id, text, required.
 * @param {string} [sessionId] - Existing session to resume. A new id is generated if omitted.
 * @returns {SessionHandle} Handle with any stored responses loaded.
 * @throws {Error} If appId is empty or the config is malformed.
 * Side effects: records appId and config as the active app context.
 * The handle's dateRange defaults to today; apps may overwrite it.
 */
export function initSession(appId, config, sessionId) {
  if (typeof appId !== 'string' || appId === '') {
    throw new Error('initSession requires a non-empty appId string.');
  }
  validateConfig(config);

  activeAppId = appId;
  activeConfig = config;

  const id = sessionId || generateSessionId();
  return buildHandle(appId, config, id);
}

/**
 * Records one answer.
 *
 * @param {SessionHandle} handle - Handle from initSession. Updated in place.
 * @param {number} questionIndex - Zero-based index of the question answered.
 * @param {string} text - The response text.
 * @returns {{ok: true, nextIndex: number} | {ok: true, complete: true} | {ok: false, error: 'EMPTY_RESPONSE'}}
 * Side effects: writes the response to storage, merges glossary entries found
 * in the text, and marks the session complete after the last question.
 * Nothing is written when a required question gets a blank response.
 * @throws {Error} If questionIndex is outside the config.
 */
export function submitResponse(handle, questionIndex, text) {
  const question = handle.config[questionIndex];
  if (!question) {
    throw new Error(`Question index ${questionIndex} is out of range.`);
  }

  const value = typeof text === 'string' ? text : '';
  if (question.required && value.trim() === '') {
    return { ok: false, error: 'EMPTY_RESPONSE' };
  }

  store.writeResponse(handle.appId, handle.sessionId, questionIndex, value);
  handle.responses[questionIndex] = value;
  mergeGlossaryFromText(handle.appId, value);

  if (isLastQuestion(handle.config, questionIndex)) {
    store.markComplete(handle.appId, handle.sessionId);
    handle.isComplete = true;
    handle.currentIndex = handle.config.length;
    return { ok: true, complete: true };
  }

  handle.currentIndex = questionIndex + 1;
  return { ok: true, nextIndex: questionIndex + 1 };
}

/**
 * Extracts glossary entries from text and merges them into the stored glossary.
 *
 * @param {string} appId
 * @param {string} text
 */
function mergeGlossaryFromText(appId, text) {
  const incoming = extractEntries(text);
  if (incoming.length === 0) {
    return;
  }
  const merged = mergeEntries(store.readGlossary(appId), incoming);
  store.writeGlossary(appId, sortEntries(merged));
}

/**
 * Loads a stored session for the active app.
 *
 * @param {string} sessionId
 * @returns {SessionHandle | null} The handle, or null if the session has no
 *   stored data or initSession has not been called.
 */
export function loadSession(sessionId) {
  if (activeAppId === null || activeConfig === null) {
    return null;
  }
  const handle = buildHandle(activeAppId, activeConfig, sessionId);
  const hasData = handle.isComplete || handle.currentIndex > 0;
  return hasData ? handle : null;
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

/**
 * Builds the summary for a session.
 *
 * @param {SessionHandle} handle
 * @returns {Summary} Always has dateRange, qa, unanswered, gaps, gapLimitReached.
 */
export function assembleSummary(handle) {
  const resolved = store.readResolvedGaps(handle.appId, handle.sessionId);
  return assemble(handle.config, handle.responses, handle.dateRange, resolved);
}

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------

/**
 * Returns the active app's glossary, sorted alphabetically by term.
 *
 * @returns {GlossaryEntry[]}
 */
export function getGlossary() {
  return sortEntries(store.readGlossary(requireAppId()));
}

/**
 * Adds or updates a glossary entry. An empty definition does not overwrite
 * an existing one.
 *
 * @param {string} term
 * @param {string} definition
 * @returns {void}
 * Side effects: writes the glossary to storage.
 */
export function upsertGlossaryEntry(term, definition) {
  const appId = requireAppId();
  const merged = mergeEntries(store.readGlossary(appId), [{ term, definition }]);
  store.writeGlossary(appId, sortEntries(merged));
}

/**
 * Removes a glossary entry by term. Does nothing if the term is absent.
 *
 * @param {string} term
 * @returns {void}
 * Side effects: writes the glossary to storage.
 */
export function deleteGlossaryEntry(term) {
  const appId = requireAppId();
  const remaining = store.readGlossary(appId).filter(entry => entry.term !== term);
  store.writeGlossary(appId, remaining);
}

// ---------------------------------------------------------------------------
// Gap list
// ---------------------------------------------------------------------------

/**
 * Marks a gap item as resolved.
 *
 * @param {string} sessionId
 * @param {number} index - Index into the summary's gaps array.
 * @returns {void}
 * Side effects: writes the resolved set to storage.
 */
export function resolveGapItem(sessionId, index) {
  const appId = requireAppId();
  const resolved = store.readResolvedGaps(appId, sessionId);
  resolved.add(index);
  store.writeResolvedGaps(appId, sessionId, resolved);
}

// ---------------------------------------------------------------------------
// Store utilities
// ---------------------------------------------------------------------------

/**
 * Lists the session ids stored for the active app.
 *
 * @returns {string[]}
 */
export function getAllSessionIds() {
  return store.getAllSessionIds(requireAppId());
}

/**
 * Removes every stored entry belonging to one app.
 *
 * @param {string} appId
 * @returns {{removed: number, failed: boolean}} failed is true if any removal threw;
 *   in that case removed entries are restored and removed is 0.
 * Side effects: deletes all keys starting with wbg_{appId}_.
 */
export function clearAllData(appId) {
  return store.removeAllEntries(appId);
}

/**
 * Counts the stored entries belonging to one app.
 *
 * @param {string} appId
 * @returns {number} The number of entries clearAllData(appId) would delete.
 */
export function countEntries(appId) {
  return store.countEntries(appId);
}

/**
 * Reports whether real localStorage is usable.
 *
 * @returns {boolean} false means data is kept in memory only.
 */
export function isStorageAvailable() {
  return store.storageAvailable();
}

// Vowkeeper, gate status and ghost score: pure helpers re-exported for apps.
export { splitSentences, isVow, detectVows, resolveVow, readResolvedVows, writeResolvedVows } from './open-item-detection/vows.js';
export { getGateStatus } from './knowledge-engine/gateStatus.js';
export { getGhostScore, getGhostScoreLevel } from './knowledge-engine/ghostScore.js';

// Story flow UI: controller, effects and mascot re-exported for apps.
export { createStoryController, HONESTY_NOTE } from './story-ui/story.js';
export { popConfirmation } from './story-ui/assembly.js';
export { driftFog, floatCreatures, clickPop, glideGhost, batCelebration, typewriter, countdown } from './story-ui/effects.js';
export { createMascot } from './story-ui/mascot.js';

export { buildSummarySections, formatSummarySections } from './knowledge-engine/summarySections.js';
export { getGateProgress, GATE_STATUSES } from './knowledge-engine/gateProgress.js';
export { getEntryStatus, shortLine } from './knowledge-engine/entryStatus.js';

/**
 * Tells whether a stored entry of the active app is closed.
 *
 * @param {string} sessionId
 * @returns {boolean}
 */
export function isEntryClosed(sessionId) {
  return store.readClosed(requireAppId(), sessionId);
}

/**
 * Marks a stored entry of the active app closed or open again. Nothing is
 * deleted. Stores key wbg_{appId}_{sessionId}_closed.
 *
 * @param {string} sessionId
 * @param {boolean} closed
 * @returns {boolean} true when the flag was written
 */
export function setEntryClosed(sessionId, closed) {
  return store.writeClosed(requireAppId(), sessionId, closed);
}
// Bottom-panel helpers used by both apps (DOM helpers, clear-all, storage banner, entry rows).
export { el, button, todayString, showStorageBanner, runClearAll, buildClearControl, buildEntryRow } from './story-ui/panel.js';
