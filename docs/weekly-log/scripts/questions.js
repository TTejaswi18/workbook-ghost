// Weekly Log question set.
// Each entry has a unique `id`, the `text` shown to the user, and `required`.

// The ordered list of questions asked in every Weekly Log session.
export const questions = [
  {
    id: 'accomplishments',
    text: 'What did you accomplish this week?',
    required: true,
  },
  {
    id: 'blockers',
    text: 'What blockers or challenges did you run into?',
    required: true,
  },
  {
    id: 'priorities',
    text: 'What are your priorities for next week?',
    required: true,
  },
  {
    id: 'notable-events',
    text: 'Were there any notable events, meetings, or decisions this week?',
    required: true,
  },
];

export default questions;
