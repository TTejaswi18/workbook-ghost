// templates/app-template/scripts/questions.js
// The question configuration for your app. Copy this folder, then edit the text.
//
// The story has exactly four chapters, so export exactly four entries.
// Every entry needs:
//   id       - a short unique string, for example 'q1'
//   text     - the question the person sees
//   required - true if the chapter must be answered, false if it may be skipped
//
// Tip: the Vowkeeper looks for promises in answers 1 to 3 (keyword matching, not AI),
// so make questions 1 to 3 ones where people naturally say what they will do.

/** @type {{ id: string, text: string, required: boolean }[]} */
export const questions = [
  { id: 'q1', text: 'What did you work on?', required: true },
  { id: 'q2', text: 'What is still in progress?', required: true },
  { id: 'q3', text: 'What do you need to hand over or follow up on?', required: true },
  { id: 'q4', text: 'Where can the next person find things? (use "term = meaning" for a glossary)', required: true },
];
