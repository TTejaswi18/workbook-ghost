/**
 * shared/tests/summaryAssembler.test.js — Unit tests for shared/knowledge-engine/summaryAssembler.js
 *
 * Covers:
 *   - Empty-session case: all fields defined, qa is empty, unanswered has every question
 *   - Fully answered session: unanswered is empty, qa has correct pairs in order
 *   - Partial session: qa contains only answered pairs, unanswered only unanswered texts
 *   - Session with gap-triggering responses: gaps are detected, gapLimitReached is false
 */

import { describe, it, expect } from '@jest/globals';
import { assemble } from '../knowledge-engine/summaryAssembler.js';

// Shared fixtures
const DATE_RANGE = { start: '2025-07-14', end: '2025-07-20' };
const EMPTY_RESOLVED = new Set();

const THREE_QUESTIONS = [
  { id: 'q1', text: 'What did you accomplish this week?', required: true },
  { id: 'q2', text: 'What blockers did you face?', required: false },
  { id: 'q3', text: 'What are your priorities for next week?', required: true },
];

// ---------------------------------------------------------------------------
// Empty-session case
// ---------------------------------------------------------------------------

describe('assemble — empty-session case', () => {
  it('defines all five fields when responses array is empty', () => {
    const summary = assemble(THREE_QUESTIONS, [], DATE_RANGE, EMPTY_RESOLVED);

    expect(summary.dateRange).toBeDefined();
    expect(summary.qa).toBeDefined();
    expect(summary.unanswered).toBeDefined();
    expect(summary.gaps).toBeDefined();
    expect(summary.gapLimitReached).toBeDefined();
  });

  it('sets qa to an empty array when no responses are provided', () => {
    const summary = assemble(THREE_QUESTIONS, [], DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.qa).toEqual([]);
  });

  it('puts every question text in unanswered when responses array is empty', () => {
    const summary = assemble(THREE_QUESTIONS, [], DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.unanswered).toHaveLength(THREE_QUESTIONS.length);
    for (const q of THREE_QUESTIONS) {
      expect(summary.unanswered).toContain(q.text);
    }
  });

  it('puts every question text in unanswered when responses are all empty strings', () => {
    const summary = assemble(THREE_QUESTIONS, ['', '', ''], DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.unanswered).toHaveLength(THREE_QUESTIONS.length);
  });

  it('preserves the date range unchanged', () => {
    const summary = assemble(THREE_QUESTIONS, [], DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.dateRange).toEqual(DATE_RANGE);
  });

  it('returns an empty gaps array when there are no responses', () => {
    const summary = assemble(THREE_QUESTIONS, [], DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.gaps).toEqual([]);
    expect(summary.gapLimitReached).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Fully answered session
// ---------------------------------------------------------------------------

describe('assemble — fully answered session', () => {
  const responses = [
    'Shipped the new dashboard feature.',
    'No blockers this week.',
    'Focus on the API integration.',
  ];

  it('returns an empty unanswered array', () => {
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.unanswered).toEqual([]);
  });

  it('puts all questions in qa with correct question-response pairs', () => {
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.qa).toHaveLength(THREE_QUESTIONS.length);

    expect(summary.qa[0]).toEqual({
      question: THREE_QUESTIONS[0].text,
      response: responses[0],
    });
    expect(summary.qa[1]).toEqual({
      question: THREE_QUESTIONS[1].text,
      response: responses[1],
    });
    expect(summary.qa[2]).toEqual({
      question: THREE_QUESTIONS[2].text,
      response: responses[2],
    });
  });

  it('preserves qa pair order matching question order', () => {
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, EMPTY_RESOLVED);
    const questionTexts = summary.qa.map(pair => pair.question);
    expect(questionTexts).toEqual(THREE_QUESTIONS.map(q => q.text));
  });
});

// ---------------------------------------------------------------------------
// Partial session
// ---------------------------------------------------------------------------

describe('assemble — partial session', () => {
  // q1 answered, q2 empty, q3 answered
  const responses = [
    'Completed the auth module.',
    '',
    'Start on the billing service.',
  ];

  it('includes only answered pairs in qa', () => {
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.qa).toHaveLength(2);
    expect(summary.qa.map(p => p.question)).toContain(THREE_QUESTIONS[0].text);
    expect(summary.qa.map(p => p.question)).toContain(THREE_QUESTIONS[2].text);
  });

  it('excludes the unanswered question from qa', () => {
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.qa.map(p => p.question)).not.toContain(THREE_QUESTIONS[1].text);
  });

  it('includes only the texts of unanswered questions in unanswered', () => {
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.unanswered).toHaveLength(1);
    expect(summary.unanswered[0]).toBe(THREE_QUESTIONS[1].text);
  });

  it('does not include answered question texts in unanswered', () => {
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.unanswered).not.toContain(THREE_QUESTIONS[0].text);
    expect(summary.unanswered).not.toContain(THREE_QUESTIONS[2].text);
  });

  it('treats a whitespace-only response as unanswered', () => {
    const wsResponses = ['', '   ', 'Real answer.'];
    const summary = assemble(THREE_QUESTIONS, wsResponses, DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.unanswered).toHaveLength(2);
    expect(summary.unanswered).toContain(THREE_QUESTIONS[0].text);
    expect(summary.unanswered).toContain(THREE_QUESTIONS[1].text);
  });
});

// ---------------------------------------------------------------------------
// Session with gap-triggering responses
// ---------------------------------------------------------------------------

describe('assemble — gap detection', () => {
  it('detects a "todo" phrase and returns a non-empty gaps array', () => {
    const responses = ['TODO fix this before release', '', ''];
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.gaps.length).toBeGreaterThan(0);
  });

  it('detects a "pending" phrase in responses', () => {
    const responses = ['The sign-off is pending from the manager.', '', ''];
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, EMPTY_RESOLVED);
    const texts = summary.gaps.map(g => g.text.toLowerCase());
    expect(texts.some(t => t.includes('pending'))).toBe(true);
  });

  it('sets gapLimitReached to false when fewer than 50 gaps are found', () => {
    const responses = ['pending review of this item', '', ''];
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.gapLimitReached).toBe(false);
  });

  it('sets resolved to false on each detected gap', () => {
    const responses = ['This is blocked by the infra team.', '', ''];
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, EMPTY_RESOLVED);
    for (const gap of summary.gaps) {
      expect(gap.resolved).toBe(false);
    }
  });

  it('marks gaps as resolved when their index is in resolvedGaps', () => {
    const responses = ['blocked by vendor', 'waiting on legal', ''];
    // Resolve only the first gap (index 0)
    const resolved = new Set([0]);
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, resolved);
    expect(summary.gaps[0].resolved).toBe(true);
    if (summary.gaps.length > 1) {
      expect(summary.gaps[1].resolved).toBe(false);
    }
  });

  it('detects multiple distinct gap phrases across responses', () => {
    const responses = [
      'TODO write the docs',
      'Deployment is pending approval',
      '',
    ];
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.gaps.length).toBeGreaterThanOrEqual(2);
  });
});

// ---------------------------------------------------------------------------
// Combined glossary-triggering and gap-triggering responses
// ---------------------------------------------------------------------------

describe('assemble — glossary and gap triggers combined', () => {
  // q1 has an acronym (glossary trigger) and a gap phrase; q2 is empty;
  // q3 has an acronym only.
  const responses = [
    'The SLA review is pending. We also finished the API work.',
    '',
    'Plan the KPI dashboard.',
  ];

  it('keeps acronym-containing responses verbatim in qa', () => {
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.qa).toEqual([
      { question: THREE_QUESTIONS[0].text, response: responses[0] },
      { question: THREE_QUESTIONS[2].text, response: responses[2] },
    ]);
  });

  it('detects the gap sentence and ignores the non-gap sentence', () => {
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.gaps).toHaveLength(1);
    expect(summary.gaps[0].text).toBe('The SLA review is pending.');
    expect(summary.gapLimitReached).toBe(false);
  });

  it('lists the empty question in unanswered and defines every field', () => {
    const summary = assemble(THREE_QUESTIONS, responses, DATE_RANGE, EMPTY_RESOLVED);
    expect(summary.unanswered).toEqual([THREE_QUESTIONS[1].text]);
    expect(summary.dateRange).toEqual(DATE_RANGE);
  });
});
