/**
 * shared/knowledge-engine/summaryAssembler.js — Assembles a Summary from a completed session.
 *
 * A Summary is a plain object:
 *   {
 *     dateRange:      { start: string, end: string },
 *     qa:             Array<{ question: string, response: string }>,
 *     unanswered:     string[],       // question texts with no response
 *     gaps:           GapItem[],      // { text: string, resolved: boolean }
 *     gapLimitReached: boolean
 *   }
 *
 * All four collection fields are always defined — never undefined or null —
 * even when the session contains zero responses.
 *
 * No DOM, no I/O. All logic is pure.
 */

import { detectGaps } from '../open-item-detection/gapDetector.js';

/**
 * Assembles a Summary from a session's question config, responses, date range,
 * and the set of already-resolved gap indices.
 *
 * @param {Array<{id: string, text: string, required: boolean}>} config
 *   The ordered Question Configuration for this session.
 * @param {string[]} responses
 *   Response strings indexed by question index. An empty string means the
 *   question was not answered.
 * @param {{ start: string, end: string }} sessionDateRange
 *   The ISO 8601 date range for the session (e.g. { start: "2025-07-14", end: "2025-07-20" }).
 * @param {Set<number>} resolvedGaps
 *   A Set of indices into the gaps array that the user has marked as resolved.
 * @returns {{
 *   dateRange: { start: string, end: string },
 *   qa: Array<{ question: string, response: string }>,
 *   unanswered: string[],
 *   gaps: Array<{ text: string, resolved: boolean }>,
 *   gapLimitReached: boolean
 * }}
 */
export function assemble(config, responses, sessionDateRange, resolvedGaps) {
  const qa = [];
  const unanswered = [];

  for (let i = 0; i < config.length; i++) {
    const question = config[i];
    const response = (responses && responses[i]) || '';

    if (response.trim().length === 0) {
      unanswered.push(question.text);
    } else {
      qa.push({ question: question.text, response });
    }
  }

  // Detect gaps from all responses (including empty ones — detectGaps skips them).
  const allResponses = config.map((_, i) => (responses && responses[i]) || '');
  const { gaps: rawGaps, gapLimitReached } = detectGaps(allResponses);

  // Merge resolved state: any index in resolvedGaps marks that gap item resolved.
  const resolved = resolvedGaps instanceof Set ? resolvedGaps : new Set();
  const gaps = rawGaps.map((item, index) => ({
    text: item.text,
    resolved: resolved.has(index),
  }));

  return {
    dateRange: sessionDateRange,
    qa,
    unanswered,
    gaps,
    gapLimitReached,
  };
}
