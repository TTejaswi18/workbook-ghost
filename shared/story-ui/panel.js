// Shared helpers for the bottom panel (past entries, export, settings) and
// the page banner. They were identical in both apps, so they live here once.
// Rules: text is always set with textContent (never innerHTML), no appId is
// hard-coded (the app passes it in), nothing runs when this file loads.
import { storageAvailable, removeAllEntries, countEntries } from '../storage/store.js';

// The warning shown when the browser blocks localStorage.
const STORAGE_WARNING = 'Warning: browser storage is unavailable. Your data will be lost when you close this page.';
// Shown when "Delete everything" fails and nothing was removed.
const CLEAR_FAILED = 'Your data could not be deleted. No entries were removed.';

/**
 * Creates an element with an optional class and optional text.
 *
 * @param {string} tag - Tag name, e.g. "p".
 * @param {string|null} [className] - Class name; skipped when empty or null.
 * @param {string} [text] - Text content; skipped when undefined.
 * @returns {HTMLElement} The new element (not yet in the page).
 */
export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Creates a button with a label and a click handler.
 *
 * @param {string} label - Button text.
 * @param {Function} onClick - Called on click (receives the click event).
 * @param {string} [className] - Class name; defaults to "btn".
 * @returns {HTMLButtonElement} The new button (type "button").
 */
export function button(label, onClick, className) {
  const btn = el('button', className || 'btn', label);
  btn.type = 'button';
  btn.addEventListener('click', onClick);
  return btn;
}

/**
 * Returns a date as yyyy-mm-dd in local time.
 *
 * @param {Date} [now] - The date to format; defaults to the current time.
 * @returns {string} For example "2025-03-07".
 */
export function todayString(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * Shows the warning banner when localStorage is unavailable.
 * Takes nothing and returns nothing. Side effect: sets the class and text of
 * the element with id "banner". Does nothing when storage works.
 */
export function showStorageBanner() {
  if (storageAvailable()) return;
  const banner = document.getElementById('banner');
  banner.className = 'warning-banner';
  banner.textContent = STORAGE_WARNING;
}

/**
 * Deletes all stored data of one app. On success reloads the page; on failure
 * shows a message and keeps the page.
 *
 * @param {string} appId - The app whose data is deleted.
 * @param {HTMLElement} message - Element that receives the failure message.
 * Side effects: removes localStorage entries, reloads the page.
 */
export function runClearAll(appId, message) {
  let result;
  try {
    result = removeAllEntries(appId);
  } catch (error) {
    result = { removed: 0, failed: true };
  }
  if (result.failed) {
    message.textContent = CLEAR_FAILED;
    return;
  }
  window.location.reload();
}

/**
 * Builds the "Clear all data" control with its confirmation step.
 *
 * @param {string} appId - The app whose data would be deleted.
 * @param {HTMLElement} message - Element that shows the confirmation text.
 * @param {Function} onCancel - Called when the user clicks Cancel (the app
 *   redraws its panel here).
 * @returns {HTMLElement} A div.row holding the first button.
 */
export function buildClearControl(appId, message, onCancel) {
  const wrap = el('div', 'row');
  const ask = button('Clear all data', () => {
    const count = countEntries(appId);
    message.textContent = `This will permanently delete ${count} stored ${count === 1 ? 'entry' : 'entries'}.`;
    wrap.replaceChildren(
      button('Delete everything', () => runClearAll(appId, message), 'btn main'),
      button('Cancel', onCancel, 'btn'),
    );
  }, 'btn');
  wrap.appendChild(ask);
  return wrap;
}

/**
 * Builds one saved-entry row: label button, first words of chapter 1, status
 * line, and Keep / Close (or Reopen).
 *
 * @param {{sessionId: string, first: string, statusText: string, closed: boolean}} entry
 * @param {{label: string, onShow: Function, showActions: boolean}} options -
 *   label is the button text, onShow runs when it is clicked, showActions
 *   false leaves out the Keep/Close/Reopen buttons.
 * @param {Function} onChange - Called as (sessionId, closed, note) when
 *   Keep, Close or Reopen is clicked.
 * @returns {HTMLLIElement} The row (not yet in the page).
 */
export function buildEntryRow(entry, options, onChange) {
  const row = el('li', 'entry-row');
  row.appendChild(button(options.label, options.onShow, 'btn'));
  if (entry.first !== '') row.appendChild(el('p', 'entry-first', `Chapter 1: ${entry.first}`));
  row.appendChild(el('p', 'entry-status', `Status: ${entry.statusText}${entry.closed ? ', closed' : ''}`));
  if (!options.showActions) return row;
  const actions = el('div', 'row');
  if (entry.closed) {
    actions.appendChild(button('Reopen', () => onChange(entry.sessionId, false, 'Reopened.'), 'btn'));
  } else {
    actions.appendChild(button('Keep', () => onChange(entry.sessionId, false, 'Kept. It stays in the open list.'), 'btn'));
    actions.appendChild(button('Close', () => onChange(entry.sessionId, true, 'Closed. You can reopen it from the Closed list.'), 'btn'));
  }
  row.appendChild(actions);
  return row;
}
