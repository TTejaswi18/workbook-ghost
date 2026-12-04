/**
 * shared/knowledge-engine/questionFlow.js — Question index management for Workbook Ghost.
 *
 * Pure functions only. No DOM, no I/O, no side effects.
 * An app shell calls these to validate a Question Configuration and to
 * navigate through the question list during a Session.
 */

/**
 * Validates an array of QuestionConfig objects.
 *
 * Each entry must have:
 *   - id       {string}  — unique identifier for the question
 *   - text     {string}  — the question text shown to the user
 *   - required {boolean} — whether a blank response is rejected
 *
 * Throws a descriptive Error naming the first malformed entry if any
 * required field is missing. Returns the config array unchanged when
 * every entry is valid.
 *
 * @param {Array<{id: string, text: string, required: boolean}>} config
 * @returns {Array<{id: string, text: string, required: boolean}>}
 * @throws {Error} if any entry is missing id, text, or required
 */
export function validateConfig(config) {
  for (let i = 0; i < config.length; i++) {
    const entry = config[i];
    const label = entry.id != null ? `id "${entry.id}"` : `index ${i}`;

    if (entry.id == null || entry.id === '') {
      throw new Error(
        `Question Configuration entry at index ${i} is missing a required field: "id". ` +
        `Entry: ${JSON.stringify(entry)}`
      );
    }
    if (entry.text == null || entry.text === '') {
      throw new Error(
        `Question Configuration entry at ${label} (index ${i}) is missing a required field: "text". ` +
        `Entry: ${JSON.stringify(entry)}`
      );
    }
    if (entry.required == null) {
      throw new Error(
        `Question Configuration entry at ${label} (index ${i}) is missing a required field: "required". ` +
        `Entry: ${JSON.stringify(entry)}`
      );
    }
  }

  return config;
}

/**
 * Returns the QuestionConfig at the given zero-based index, or null if
 * the index is out of bounds.
 *
 * @param {Array<{id: string, text: string, required: boolean}>} config
 * @param {number} index — zero-based position in the question list
 * @returns {{id: string, text: string, required: boolean} | null}
 */
export function getQuestion(config, index) {
  if (index < 0 || index >= config.length) {
    return null;
  }
  return config[index];
}

/**
 * Returns true if the given index points to the last question in the
 * config array, false otherwise.
 *
 * @param {Array<{id: string, text: string, required: boolean}>} config
 * @param {number} index — zero-based position to check
 * @returns {boolean}
 */
export function isLastQuestion(config, index) {
  return config.length > 0 && index === config.length - 1;
}

/**
 * Returns the user-visible progress for the current question.
 *
 * `current` is 1-based (i.e. index + 1) so it can be shown directly
 * in the UI as "3 of 7". `total` is the number of questions in the
 * config array.
 *
 * @param {Array<{id: string, text: string, required: boolean}>} config
 * @param {number} index — zero-based position of the current question
 * @returns {{ current: number, total: number }}
 */
export function getProgress(config, index) {
  return {
    current: index + 1,
    total: config.length,
  };
}
