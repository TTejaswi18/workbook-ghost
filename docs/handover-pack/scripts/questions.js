// Handover Pack question set.
// Each entry has a unique `id`, the `text` shown to the user, and `required`.
// Credentials answers should describe WHERE access details live, never the secrets themselves.

// The ordered list of questions asked in the Handover Pack session.
export const questions = [
  {
    id: 'role-responsibilities',
    text: 'What are your main role responsibilities?',
    required: true,
  },
  {
    id: 'ongoing-projects',
    text: 'What projects are currently in progress, and what is the status of each?',
    required: true,
  },
  {
    id: 'key-contacts',
    text: 'Who are the key contacts (colleagues, clients, vendors) your successor should know, and what is each one for?',
    required: true,
  },
  {
    id: 'recurring-tasks',
    text: 'What recurring tasks do you perform (daily, weekly, monthly), and when are they due?',
    required: true,
  },
  {
    id: 'access-credentials-locations',
    text: 'Where are the access credentials and accounts your successor will need stored? Describe the location only, not the passwords themselves.',
    required: true,
  },
  {
    id: 'known-gaps',
    text: 'What known gaps, risks, or unfinished items should your successor be aware of?',
    required: false,
  },
];

export default questions;
