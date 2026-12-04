/**
 * shared/tests/questionFlow.test.js — unit tests for shared/knowledge-engine/questionFlow.js
 *
 * Tests cover:
 *  1. validateConfig — error cases for missing fields
 *  2. validateConfig — success when all fields present
 *  3. getQuestion — valid index, out-of-bounds cases
 *  4. isLastQuestion — edge cases and boundary checks
 *  5. getProgress — 1-based current and total
 */

import {
  validateConfig,
  getQuestion,
  isLastQuestion,
  getProgress,
} from '../knowledge-engine/questionFlow.js';

describe('questionFlow', () => {
  describe('validateConfig', () => {
    it('throws when id is missing from an entry', () => {
      const config = [
        { id: 'q1', text: 'Question 1', required: true },
        { text: 'Question 2', required: false }, // missing id
      ];

      expect(() => validateConfig(config)).toThrow(
        /Question Configuration entry at index 1 is missing a required field: "id"/
      );
    });

    it('throws when text is missing from an entry', () => {
      const config = [
        { id: 'q1', text: 'Question 1', required: true },
        { id: 'q2', required: false }, // missing text
      ];

      expect(() => validateConfig(config)).toThrow(
        /Question Configuration entry at id "q2" \(index 1\) is missing a required field: "text"/
      );
    });

    it('throws when required is missing from an entry', () => {
      const config = [
        { id: 'q1', text: 'Question 1', required: true },
        { id: 'q2', text: 'Question 2' }, // missing required
      ];

      expect(() => validateConfig(config)).toThrow(
        /Question Configuration entry at id "q2" \(index 1\) is missing a required field: "required"/
      );
    });

    it('throws when multiple fields are missing (error names the first malformed entry)', () => {
      const config = [
        { id: 'q1', text: 'Question 1', required: true },
        { text: 'Question 2' }, // missing id and required
      ];

      // Should error on the first missing field (id)
      expect(() => validateConfig(config)).toThrow(
        /Question Configuration entry at index 1 is missing a required field: "id"/
      );
    });

    it('returns config unchanged when all entries are valid', () => {
      const config = [
        { id: 'q1', text: 'Question 1', required: true },
        { id: 'q2', text: 'Question 2', required: false },
        { id: 'q3', text: 'Question 3', required: true },
      ];

      const result = validateConfig(config);
      expect(result).toBe(config); // same reference
      expect(result).toHaveLength(3);
    });
  });

  describe('getQuestion', () => {
    const config = [
      { id: 'q1', text: 'Question 1', required: true },
      { id: 'q2', text: 'Question 2', required: false },
      { id: 'q3', text: 'Question 3', required: true },
    ];

    it('returns the correct entry at a valid index', () => {
      expect(getQuestion(config, 0)).toEqual({
        id: 'q1',
        text: 'Question 1',
        required: true,
      });
      expect(getQuestion(config, 1)).toEqual({
        id: 'q2',
        text: 'Question 2',
        required: false,
      });
      expect(getQuestion(config, 2)).toEqual({
        id: 'q3',
        text: 'Question 3',
        required: true,
      });
    });

    it('returns null for a negative index', () => {
      expect(getQuestion(config, -1)).toBeNull();
      expect(getQuestion(config, -10)).toBeNull();
    });

    it('returns null for an index >= config.length', () => {
      expect(getQuestion(config, 3)).toBeNull();
      expect(getQuestion(config, 100)).toBeNull();
    });
  });

  describe('isLastQuestion', () => {
    it('returns false at index 0 when there are multiple questions', () => {
      const config = [
        { id: 'q1', text: 'Question 1', required: true },
        { id: 'q2', text: 'Question 2', required: false },
      ];
      expect(isLastQuestion(config, 0)).toBe(false);
    });

    it('returns false at a mid-session index', () => {
      const config = [
        { id: 'q1', text: 'Question 1', required: true },
        { id: 'q2', text: 'Question 2', required: false },
        { id: 'q3', text: 'Question 3', required: true },
      ];
      expect(isLastQuestion(config, 1)).toBe(false);
    });

    it('returns true at config.length - 1', () => {
      const config = [
        { id: 'q1', text: 'Question 1', required: true },
        { id: 'q2', text: 'Question 2', required: false },
        { id: 'q3', text: 'Question 3', required: true },
      ];
      expect(isLastQuestion(config, 2)).toBe(true);
    });

    it('returns false for out-of-bounds index', () => {
      const config = [
        { id: 'q1', text: 'Question 1', required: true },
        { id: 'q2', text: 'Question 2', required: false },
      ];
      expect(isLastQuestion(config, -1)).toBe(false);
      expect(isLastQuestion(config, 2)).toBe(false);
      expect(isLastQuestion(config, 100)).toBe(false);
    });
  });

  describe('getProgress', () => {
    const config = [
      { id: 'q1', text: 'Question 1', required: true },
      { id: 'q2', text: 'Question 2', required: false },
      { id: 'q3', text: 'Question 3', required: true },
      { id: 'q4', text: 'Question 4', required: false },
      { id: 'q5', text: 'Question 5', required: true },
    ];

    it('at index 0 returns { current: 1, total: N }', () => {
      expect(getProgress(config, 0)).toEqual({
        current: 1,
        total: 5,
      });
    });

    it('at a mid-session index returns correct 1-based current', () => {
      expect(getProgress(config, 2)).toEqual({
        current: 3,
        total: 5,
      });
    });

    it('at the last question index returns { current: N, total: N }', () => {
      expect(getProgress(config, 4)).toEqual({
        current: 5,
        total: 5,
      });
    });
  });
});
