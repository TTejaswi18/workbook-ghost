// Unit tests for shared/story-ui/panel.js.
// todayString is pure. el, button and buildEntryRow only need a tiny fake
// document, which is built here (the jest environment is node).
import { describe, test, expect, beforeAll } from '@jest/globals';

function fakeNode(tag) {
  return {
    tagName: tag,
    className: '',
    textContent: '',
    type: '',
    children: [],
    listeners: {},
    appendChild(child) { this.children.push(child); return child; },
    addEventListener(name, fn) { this.listeners[name] = fn; },
  };
}

let panel;
beforeAll(async () => {
  globalThis.document = { createElement: fakeNode };
  panel = await import('../story-ui/panel.js');
});

describe('todayString', () => {
  test('formats a fixed date as yyyy-mm-dd with zero padding', () => {
    expect(panel.todayString(new Date(2025, 2, 7))).toBe('2025-03-07');
    expect(panel.todayString(new Date(2024, 11, 31))).toBe('2024-12-31');
  });
});

describe('el and button', () => {
  test('el sets class and text only when given', () => {
    const plain = panel.el('p');
    expect(plain.className).toBe('');
    const full = panel.el('p', 'note', 'hi');
    expect(full.className).toBe('note');
    expect(full.textContent).toBe('hi');
  });

  test('button defaults to class btn, type button, and wires the click', () => {
    let clicks = 0;
    const btn = panel.button('Go', () => { clicks += 1; });
    expect(btn.className).toBe('btn');
    expect(btn.type).toBe('button');
    btn.listeners.click();
    expect(clicks).toBe(1);
  });
});

describe('buildEntryRow', () => {
  const entry = { sessionId: 's1', first: 'Hello', statusText: 'Ready', closed: false };
  const noop = () => {};

  test('open entry gets Keep and Close; closed entry gets Reopen', () => {
    const open = panel.buildEntryRow(entry, { label: 'A', onShow: noop, showActions: true }, noop);
    const openLabels = open.children[3].children.map((c) => c.textContent);
    expect(openLabels).toEqual(['Keep', 'Close']);
    const closed = panel.buildEntryRow({ ...entry, closed: true }, { label: 'A', onShow: noop, showActions: true }, noop);
    expect(closed.children[2].textContent).toBe('Status: Ready, closed');
    expect(closed.children[3].children.map((c) => c.textContent)).toEqual(['Reopen']);
  });

  test('showActions false leaves out the buttons', () => {
    const row = panel.buildEntryRow(entry, { label: 'A', onShow: noop, showActions: false }, noop);
    expect(row.children).toHaveLength(3);
  });
});
