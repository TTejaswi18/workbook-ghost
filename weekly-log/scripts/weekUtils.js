// ISO week helpers for the Weekly Log app.
// All maths uses local date components so timezones cannot shift the day.

// Pads a number to two digits, e.g. 3 -> "03".
function pad2(n) {
  return String(n).padStart(2, '0');
}

// Formats a Date as "yyyy-mm-dd" using local year, month and day.
function formatLocalDate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Returns the Monday and Sunday of the ISO calendar week containing `date`.
 *
 * @param {Date} date - Any valid Date; its local year/month/day are used.
 * @returns {{ start: string, end: string }} ISO "yyyy-mm-dd" strings for
 *   Monday (start) and Sunday (end). No side effects; `date` is not mutated.
 */
export function getISOWeekRange(date) {
  // Days since Monday: Monday = 0 ... Sunday = 6.
  const daysSinceMonday = (date.getDay() + 6) % 7;

  // Build new dates from local components (day 1 offset handles month/year rollover).
  const monday = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() - daysSinceMonday
  );
  const sunday = new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() + 6
  );

  return { start: formatLocalDate(monday), end: formatLocalDate(sunday) };
}
