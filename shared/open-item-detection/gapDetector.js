/**
 * shared/open-item-detection/gapDetector.js — Gap detection utilities.
 *
 * A GapItem is a plain object: { text: string, resolved: boolean }
 *   - text:     the extracted text unit (sentence, line, or bullet) containing
 *               one of the seven gap-signal phrases
 *   - resolved: whether the user has marked this item as resolved (default false)
 *
 * No DOM, no I/O. All functions are pure and return new values.
 */

/**
 * The seven gap-signal phrases searched case-insensitively in every response.
 */
const GAP_SIGNALS = [
  'not done',
  'pending',
  'todo',
  'follow up',
  'waiting on',
  'blocked',
  'tbd',
];

/**
 * Maximum number of gap items returned for a single session.
 */
const GAP_CAP = 50;

/**
 * Given a full text string and a match object (with an `index` property),
 * returns the smallest containing text unit:
 *   - The full sentence (delimited by `.`, `!`, or `?`) when sentence
 *     boundaries exist in the text.
 *   - Otherwise the full line or bullet point (delimited by newlines).
 *
 * The returned string is trimmed of leading/trailing whitespace.
 *
 * @param {string} text  - The complete response string being scanned.
 * @param {{ index: number }} match - A match object whose `index` is the
 *   byte offset of the signal phrase within `text`.
 * @returns {string} The extracted text unit, trimmed.
 */
export function extractTextUnit(text, match) {
  // Determine whether the text contains sentence-ending punctuation.
  const hasSentenceBoundary = /[.!?]/.test(text);

  if (hasSentenceBoundary) {
    // Find the sentence that contains the match position.
    // A sentence starts after a previous `.`, `!`, or `?` (plus optional
    // whitespace) or at the beginning of the string; it ends at the next
    // `.`, `!`, or `?` or at the end of the string.
    const sentencePattern = /[^.!?]*[.!?]?/g;
    let sentenceStart = 0;

    let m;
    while ((m = sentencePattern.exec(text)) !== null) {
      const fragment = m[0];
      const fragmentEnd = m.index + fragment.length;

      // Skip empty fragments produced by the regex at the very end.
      if (fragment.trim().length === 0) {
        continue;
      }

      if (match.index < fragmentEnd) {
        // The match falls inside this fragment.
        return fragment.trim();
      }

      sentenceStart = fragmentEnd;
      // Prevent infinite loops on zero-length matches.
      if (sentencePattern.lastIndex <= m.index) {
        sentencePattern.lastIndex = m.index + 1;
      }
    }

    // Fallback: return the whole text trimmed.
    return text.trim();
  }

  // No sentence boundaries — return the line or bullet point.
  const lines = text.split('\n');
  for (const line of lines) {
    // Build an offset map so we can find which line contains match.index.
    // We search for the signal phrase within this line (case-insensitive).
    if (line.toLowerCase().includes(text.slice(match.index).split('\n')[0].toLowerCase().trimEnd())) {
      return line.trim();
    }
  }

  // Fallback: find the line by character offset.
  let offset = 0;
  for (const line of lines) {
    const lineEnd = offset + line.length + 1; // +1 for the '\n'
    if (match.index >= offset && match.index < lineEnd) {
      return line.trim();
    }
    offset = lineEnd;
  }

  return text.trim();
}

/**
 * Scans an array of response strings for gap-signal phrases and returns a
 * deduplicated, capped list of GapItems.
 *
 * Rules:
 *   - Matching is case-insensitive.
 *   - For each match the containing text unit (sentence or line/bullet) is
 *     extracted via `extractTextUnit`.
 *   - If the same text unit is already in the result list, it is skipped.
 *   - Once 50 items have been collected, scanning stops and `gapLimitReached`
 *     is set to `true` on the returned object.
 *
 * @param {string[]} responses - Array of free-text response strings.
 * @returns {{ gaps: Array<{text: string, resolved: boolean}>, gapLimitReached: boolean }}
 *   An object containing:
 *     - `gaps`: array of GapItem objects (at most 50), each with `text` and
 *       `resolved: false`.
 *     - `gapLimitReached`: `true` when input would have produced more than
 *       50 distinct gap text units; `false` otherwise.
 */
export function detectGaps(responses) {
  const seen = new Set();
  const gaps = [];
  let gapLimitReached = false;

  // Build a single regex that matches any of the seven signal phrases.
  const signalPattern = new RegExp(
    GAP_SIGNALS.map(phrase => phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'),
    'gi',
  );

  for (const response of responses) {
    if (typeof response !== 'string' || response.length === 0) {
      continue;
    }

    // Reset the regex state before each response.
    signalPattern.lastIndex = 0;

    let match;
    while ((match = signalPattern.exec(response)) !== null) {
      const unit = extractTextUnit(response, match);

      if (!seen.has(unit)) {
        if (gaps.length >= GAP_CAP) {
          gapLimitReached = true;
          // Stop processing entirely once the cap is hit.
          return { gaps, gapLimitReached };
        }

        seen.add(unit);
        gaps.push({ text: unit, resolved: false });
      }

      // Guard against infinite loops on zero-length matches.
      if (signalPattern.lastIndex === match.index) {
        signalPattern.lastIndex += 1;
      }
    }
  }

  return { gaps, gapLimitReached };
}
