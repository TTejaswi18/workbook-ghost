// Pure helpers for Weekly Log session ids (no DOM, no storage).
// Ids look like "<weekStart>-story" (attempt 1, the original id) or
// "<weekStart>-story-<n>" (attempt n, n of 2 or more). They contain no
// underscores, because the store splits keys at the last underscore.

const ID_PATTERN = /^(\d{4}-\d{2}-\d{2})-story(?:-(\d+))?$/;

// Takes a session id. Returns { weekStart, attempt } or null for other ids.
export function parseAttemptId(sessionId) {
  if (typeof sessionId !== 'string') return null;
  const match = ID_PATTERN.exec(sessionId);
  if (match === null) return null;
  return { weekStart: match[1], attempt: match[2] === undefined ? 1 : Number(match[2]) };
}

// Takes a week start (yyyy-mm-dd) and an attempt number.
// Returns the session id for that attempt.
export function attemptId(weekStart, attempt) {
  return attempt <= 1 ? `${weekStart}-story` : `${weekStart}-story-${attempt}`;
}

// Takes a week start and an array of existing ids. Returns the id of the next
// attempt: one more than the highest attempt stored for that week.
export function nextAttemptId(weekStart, existingIds) {
  let highest = 0;
  existingIds.forEach((id) => {
    const parsed = parseAttemptId(id);
    if (parsed !== null && parsed.weekStart === weekStart && parsed.attempt > highest) {
      highest = parsed.attempt;
    }
  });
  return attemptId(weekStart, highest + 1);
}

// Takes a week start and an array of stored ids. Returns the newest attempt
// of that week (highest number), or null when the week has none.
export function newestAttemptId(weekStart, existingIds) {
  let best = null;
  existingIds.forEach((id) => {
    const parsed = parseAttemptId(id);
    if (parsed === null || parsed.weekStart !== weekStart) return;
    if (best === null || parsed.attempt > best.attempt) best = { id, attempt: parsed.attempt };
  });
  return best === null ? null : best.id;
}

// Takes a session id. Returns "Week <start> · attempt N". Ids of another shape
// give "Week <first 10 characters>" when they start with a date, else the id.
export function weekLabel(sessionId) {
  const parsed = parseAttemptId(sessionId);
  if (parsed !== null) return `Week ${parsed.weekStart} \u00b7 attempt ${parsed.attempt}`;
  return `Week ${String(sessionId)}`;
}
