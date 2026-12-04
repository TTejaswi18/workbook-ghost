// Ghost Score: how "haunted" a session still is (0 = nothing left behind, 100 = everything missing).
// Pure logic only. No DOM, no localStorage.

const TOTAL_CHECKS = 7;
const ANSWER_COUNT = 4;

// Turns any value into a safe count: only finite numbers above 0 count, everything else is 0.
function toCount(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return value;
}

// Returns true when the value is a string with at least one non-whitespace character.
function isFilled(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

// Returns an array of four booleans: which of answers[0..3] are filled.
function getFilledFlags(answers) {
  const list = Array.isArray(answers) ? answers : [];
  const flags = [];
  for (let i = 0; i < ANSWER_COUNT; i += 1) {
    flags.push(isFilled(list[i]));
  }
  return flags;
}

// Takes { answers, glossaryCount, unresolvedSpots, unresolvedVows }.
// Returns an integer from 0 to 100 = round(missingChecks / 7 * 100).
// Bad or missing input counts as an empty session (100). Never throws. No side effects.
export function getGhostScore(input) {
  try {
    const data = input !== null && typeof input === 'object' ? input : {};
    const filled = getFilledFlags(data.answers);
    const anyFilled = filled.some(Boolean);

    const checks = [
      filled[0],
      filled[1],
      filled[2],
      filled[3],
      toCount(data.glossaryCount) > 0,
      toCount(data.unresolvedSpots) === 0 && anyFilled,
      toCount(data.unresolvedVows) === 0 && anyFilled
    ];

    const missing = checks.filter((passed) => !passed).length;
    return Math.round((missing / TOTAL_CHECKS) * 100);
  } catch (error) {
    return 100;
  }
}

// Takes a score (0 to 100). Returns one fixed sentence for its band:
// 0-20, 21-60 or 61-100. Non-numbers are treated as 100. No side effects.
export function getGhostScoreLevel(score) {
  const value = typeof score === 'number' && Number.isFinite(score) ? score : 100;
  if (value <= 20) {
    return 'Barely a whisper. Your handover is almost fully lit.';
  }
  if (value <= 60) {
    return 'Some ghosts still linger. A few loose ends remain.';
  }
  return 'The house is haunted. Much knowledge is still unwritten.';
}
