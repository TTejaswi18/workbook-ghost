// shared/story-ui/fragments.js
// The knowledge tray: a strip at the top of the story that collects "fragments"
// (answers, unresolved items, glossary terms and open vows) as small cards.
// It also finds and highlights the exact words that made a sentence get flagged.
//
// Rules for this file:
//  - Safe to import in node. Nothing touches `document` until a function is called.
//  - No appId, no localStorage, no story logic. story.js decides what to add.
//  - User text only goes into the page through textContent or text nodes
//    (never innerHTML), and highlights are <mark> nodes.
//  - Decorative nodes (the flying copies) have pointer-events: none and
//    aria-hidden="true". At most 24 exist at once and each is removed within
//    6 seconds. The real tray cards are buttons and work from the keyboard.
//  - Under prefers-reduced-motion, cards appear in place with no travel.

const MAX_LIVE_FRAGMENTS = 24;
const MAX_LIFETIME_MS = 5500; // must stay under 6000
const DETAIL_MS = 320;

const KIND_INFO = {
  answer: { group: 'Answers', label: 'Answer', ms: 800 },
  open: { group: 'Unresolved', label: 'Open item', ms: 950 },
  vow: { group: 'Open vows', label: 'Vow', ms: 1000 },
  glossary: { group: 'Glossary', label: 'Term', ms: 800 }
};
const KIND_ORDER = ['answer', 'open', 'vow', 'glossary'];

// ---------------------------------------------------------------------------
// Trigger words (pure, no DOM)
// ---------------------------------------------------------------------------

// The same seven gap phrases the gap detector scans for.
const GAP_PATTERN = /\b(?:not done|pending|todo|follow up|waiting on|blocked|tbd)\b/gi;
// The same vow keywords the Vowkeeper uses.
const VOW_PATTERN = new RegExp(
  '\\b(?:i will|i[\'\\u2019]ll|we will|promised|promise|vowed|vow|' +
  'by (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow))\\b',
  'gi'
);

// Collects every match of one pattern as { start, end, word, kind }.
function collectMatches(text, pattern, kind) {
  const found = [];
  pattern.lastIndex = 0;
  let match = pattern.exec(text);
  while (match !== null) {
    found.push({ start: match.index, end: match.index + match[0].length, word: match[0], kind });
    match = pattern.exec(text);
  }
  return found;
}

// Takes any value. Returns the words that trigger a flag, in reading order and
// without overlaps, as [{ start, end, word, kind }]. kind is "open" for a gap
// phrase and "vow" for a vow keyword. Non-strings return [].
export function findTriggers(text) {
  if (typeof text !== 'string' || text === '') return [];
  const all = collectMatches(text, GAP_PATTERN, 'open').concat(collectMatches(text, VOW_PATTERN, 'vow'));
  all.sort((a, b) => a.start - b.start || b.end - a.end);
  const kept = [];
  all.forEach((hit) => {
    const last = kept[kept.length - 1];
    if (!last || hit.start >= last.end) kept.push(hit);
  });
  return kept;
}

// Takes a sentence. Returns a reason such as "flagged because it contains: pending",
// listing each distinct trigger word once. Returns a generic reason if none is found.
export function describeReason(text) {
  const words = [];
  findTriggers(text).forEach((hit) => {
    const lower = hit.word.toLowerCase();
    if (!words.includes(lower)) words.push(lower);
  });
  if (words.length === 0) return 'flagged by the gap scanner';
  return 'flagged because it contains: ' + words.join(', ');
}

// ---------------------------------------------------------------------------
// DOM helpers
// ---------------------------------------------------------------------------

function hasDocument() {
  return typeof document !== 'undefined' && document !== null;
}

function reducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
  } catch (error) {
    return false;
  }
}

// Makes an element with an optional class name and text.
function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

// Fills `node` with `text`, wrapping each trigger word in a <mark>. Uses text
// nodes only, so user text can never become markup. Returns the trigger list.
// Side effects: appends children to `node`.
export function appendHighlighted(node, text) {
  const value = typeof text === 'string' ? text : '';
  const hits = findTriggers(value);
  let at = 0;
  hits.forEach((hit) => {
    if (hit.start > at) node.appendChild(document.createTextNode(value.slice(at, hit.start)));
    const mark = make('mark', 'flag-' + hit.kind, value.slice(hit.start, hit.end));
    node.appendChild(mark);
    at = hit.end;
  });
  if (at < value.length) node.appendChild(document.createTextNode(value.slice(at)));
  return hits;
}

// Cuts long text for a card preview.
function preview(text, max) {
  const flat = String(text).replace(/\s+/g, ' ').trim();
  return flat.length > max ? flat.slice(0, max - 1) + '\u2026' : flat;
}

// ---------------------------------------------------------------------------
// Flight animations (one per kind)
// ---------------------------------------------------------------------------

// Returns Web Animations keyframes that carry a flyer by (dx, dy). Each kind
// moves differently: answers arc, open items wobble and thud, glossary terms
// flip, vows spiral.
function keyframesFor(kind, dx, dy) {
  const at = (f) => 'translate(' + (dx * f).toFixed(1) + 'px,' + (dy * f).toFixed(1) + 'px)';
  if (kind === 'open') {
    return [
      { transform: at(0) + ' rotate(0deg) scale(1.1)', opacity: 1 },
      { transform: at(0.3) + ' rotate(-14deg) scale(1)', offset: 0.3 },
      { transform: at(0.55) + ' rotate(12deg) scale(1)', offset: 0.55 },
      { transform: at(0.8) + ' rotate(-8deg) scale(1)', offset: 0.8 },
      { transform: at(1) + ' rotate(0deg) scale(1.35)', offset: 0.92 },
      { transform: at(1) + ' rotate(0deg) scale(1)', opacity: 1 }
    ];
  }
  if (kind === 'glossary') {
    return [
      { transform: 'perspective(500px) ' + at(0) + ' rotateY(0deg) scale(1.1)', opacity: 1 },
      { transform: 'perspective(500px) ' + at(0.5) + ' rotateY(180deg) scale(1)', offset: 0.5 },
      { transform: 'perspective(500px) ' + at(1) + ' rotateY(360deg) scale(1)', opacity: 1 }
    ];
  }
  if (kind === 'vow') {
    return [
      { transform: at(0) + ' rotate(0deg) scale(1.3)', opacity: 1 },
      { transform: 'translate(' + (dx * 0.3 - 50).toFixed(1) + 'px,' + (dy * 0.3).toFixed(1) + 'px) rotate(200deg) scale(0.8)', offset: 0.3 },
      { transform: 'translate(' + (dx * 0.65 + 50).toFixed(1) + 'px,' + (dy * 0.65).toFixed(1) + 'px) rotate(400deg) scale(0.9)', offset: 0.65 },
      { transform: at(1) + ' rotate(540deg) scale(1)', opacity: 1 }
    ];
  }
  return [
    { transform: at(0) + ' rotate(0deg) scale(1.1)', opacity: 1 },
    { transform: 'translate(' + (dx * 0.5).toFixed(1) + 'px,' + (dy * 0.5 - 90).toFixed(1) + 'px) rotate(-5deg) scale(0.9)', offset: 0.5 },
    { transform: at(1) + ' rotate(0deg) scale(1)', opacity: 1 }
  ];
}

// ---------------------------------------------------------------------------
// The tray
// ---------------------------------------------------------------------------

// Creates the tray. `options` may hold { onOpen(card), onClose(card) } hooks.
// Returns a handle:
//   root                           - the tray element, put it at the top of the story
//   add(kind, key, data, fromRect) - adds or updates one card. kind is "answer",
//                                    "open", "vow" or "glossary". data is
//                                    { title, text, detail?, reason? }. A new card
//                                    (or one whose text changed) flies in from
//                                    fromRect (a DOMRect, or null for in place).
//   remove(kind, key)              - removes one card.
//   keep(kind, keys)               - removes every card of that kind not in the `keys` array.
//   count()                        - number of tray cards.
//   liveFlyers()                   - number of decorative flying copies right now.
//   destroy()                      - removes everything and all timers.
// Without a DOM it returns a handle whose functions do nothing.
export function createFragmentTray(options) {
  if (!hasDocument()) return createInertTray();
  const hooks = options || {};
  const state = { cards: new Map(), flyers: new Set(), timers: new Set(), detail: null };

  const root = make('section', 'tray');
  root.setAttribute('aria-label', 'Knowledge tray');
  root.hidden = true;
  root.appendChild(make('h2', 'tray-title', 'Knowledge tray'));
  const groups = {};
  KIND_ORDER.forEach((kind) => {
    const group = make('div', 'tray-group tray-' + kind);
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', KIND_INFO[kind].group);
    group.hidden = true;
    group.appendChild(make('span', 'tray-label', KIND_INFO[kind].group));
    const body = make('div', 'tray-cards');
    group.appendChild(body);
    groups[kind] = { group, body };
    root.appendChild(group);
  });

  // Shows or hides each group and the whole tray, depending on what it holds.
  function refreshVisibility() {
    KIND_ORDER.forEach((kind) => {
      groups[kind].group.hidden = groups[kind].body.children.length === 0;
    });
    root.hidden = state.cards.size === 0;
  }

  // Runs `fn` after `ms`, and remembers the timer so destroy can cancel it.
  function later(fn, ms) {
    const timer = setTimeout(() => {
      state.timers.delete(timer);
      fn();
    }, ms);
    state.timers.add(timer);
  }

  // Builds the clickable card for one fragment.
  function buildCard(kind, key, data) {
    const button = make('button', 'tray-card tc-' + kind);
    button.type = 'button';
    button.append(make('span', 'tc-kind', KIND_INFO[kind].label), make('span', 'tc-text'));
    if (kind === 'open') button.appendChild(make('span', 'tc-reason'));
    const card = { kind, key, button, data };
    button.addEventListener('click', () => openDetail(card));
    return card;
  }

  // Writes the card's visible text. Everything goes through textContent.
  function paintCard(card) {
    const data = card.data;
    card.button.querySelector('.tc-text').textContent = preview(data.title || data.text, 90);
    const reason = card.button.querySelector('.tc-reason');
    if (reason) reason.textContent = data.reason || '';
    const name = KIND_INFO[card.kind].label + ': ' + preview(data.title || data.text, 120);
    card.button.setAttribute('aria-label', data.reason ? name + '. ' + data.reason : name);
  }

  // Sends a decorative copy of the card from `fromRect` to the real card, then
  // reveals the real card. Without room, motion or a source, the card is just shown.
  function travel(card, fromRect) {
    const button = card.button;
    const canFly = fromRect && !reducedMotion() && state.flyers.size < MAX_LIVE_FRAGMENTS &&
      typeof button.animate === 'function';
    if (!canFly) return;
    const to = button.getBoundingClientRect();
    if (!(to.width > 0)) return;
    const flyer = make('div', 'tray-flyer tf-' + card.kind, preview(card.data.title || card.data.text, 40));
    flyer.setAttribute('aria-hidden', 'true');
    flyer.style.pointerEvents = 'none';
    flyer.style.width = to.width + 'px';
    flyer.style.height = to.height + 'px';
    flyer.style.left = (fromRect.left + fromRect.width / 2 - to.width / 2) + 'px';
    flyer.style.top = (fromRect.top + Math.min(fromRect.height, 60) / 2 - to.height / 2) + 'px';
    const dx = to.left - parseFloat(flyer.style.left);
    const dy = to.top - parseFloat(flyer.style.top);
    button.style.visibility = 'hidden';
    document.body.appendChild(flyer);
    state.flyers.add(flyer);
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      state.flyers.delete(flyer);
      if (flyer.parentNode) flyer.parentNode.removeChild(flyer);
      button.style.visibility = '';
    };
    try {
      const anim = flyer.animate(keyframesFor(card.kind, dx, dy), {
        duration: Math.min(KIND_INFO[card.kind].ms, MAX_LIFETIME_MS),
        easing: 'ease-in-out',
        fill: 'forwards'
      });
      anim.onfinish = finish;
      anim.oncancel = finish;
    } catch (error) {
      finish();
    }
    later(finish, MAX_LIFETIME_MS);
  }

  // Adds a card, or updates it. A new card, or one whose text changed, travels in.
  function add(kind, key, data, fromRect) {
    if (!KIND_INFO[kind] || typeof key !== 'string' || !data) return;
    const id = kind + ':' + key;
    let card = state.cards.get(id);
    const isNew = !card;
    const changed = card ? card.data.text !== data.text : true;
    if (isNew) {
      card = buildCard(kind, key, data);
      state.cards.set(id, card);
      groups[kind].body.appendChild(card.button);
    }
    card.data = data;
    paintCard(card);
    refreshVisibility();
    if (changed) travel(card, fromRect);
  }

  function remove(kind, key) {
    const id = kind + ':' + key;
    const card = state.cards.get(id);
    if (!card) return;
    if (state.detail && state.detail.card === card) closeDetail(true);
    state.cards.delete(id);
    card.button.remove();
    refreshVisibility();
  }

  function keep(kind, keys) {
    const wanted = new Set(keys);
    Array.from(state.cards.values())
      .filter((card) => card.kind === kind && !wanted.has(card.key))
      .forEach((card) => remove(kind, card.key));
  }

  // -------------------------------------------------------------------------
  // Focused detail view
  // -------------------------------------------------------------------------

  // Builds the body of the detail view for a card. Answers and sentences show
  // the exact trigger words as <mark> nodes.
  function buildDetailBody(card) {
    const data = card.data;
    const body = make('div', 'td-body');
    const text = make('p', 'td-text');
    if (card.kind === 'glossary') text.textContent = data.detail || data.text;
    else appendHighlighted(text, data.detail || data.text);
    body.appendChild(text);
    const reason = card.kind === 'answer' ? answerReason(data.detail || data.text) : data.reason;
    if (reason) body.appendChild(make('p', 'td-reason', reason));
    return body;
  }

  // For a whole answer: lists its trigger words, or says none were found.
  function answerReason(text) {
    return findTriggers(text).length === 0 ? 'No flagged words in this answer.' : describeReason(text).replace('flagged', 'Flagged');
  }

  // Opens the focused view. It grows out of the card and takes focus.
  function openDetail(card) {
    if (state.detail) closeDetail(true);
    const overlay = make('div', 'tray-overlay');
    const panel = make('div', 'tray-detail');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    const heading = make('h3', 'td-title', KIND_INFO[card.kind].label + ': ' + preview(card.data.title || card.data.text, 80));
    heading.id = 'tray-detail-title';
    panel.setAttribute('aria-labelledby', heading.id);
    const close = make('button', 'btn main', 'Close');
    close.type = 'button';
    panel.append(heading, buildDetailBody(card), close);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    state.detail = { card, overlay, panel, close };
    close.addEventListener('click', () => closeDetail(false));
    overlay.addEventListener('click', (event) => { if (event.target === overlay) closeDetail(false); });
    overlay.addEventListener('keydown', (event) => handleDetailKey(event, close));
    animatePanel(panel, card.button, true);
    close.focus({ preventScroll: true });
    if (typeof hooks.onOpen === 'function') hooks.onOpen(card);
  }

  // Keeps Tab inside the dialog (Close is its only control) and closes on Escape.
  function handleDetailKey(event, close) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeDetail(false);
    } else if (event.key === 'Tab') {
      event.preventDefault();
      close.focus({ preventScroll: true });
    }
  }

  // Moves the panel between the card's box and its own box (opening or closing).
  // Returns the animation, or null when nothing animates.
  function animatePanel(panel, button, opening) {
    if (reducedMotion() || typeof panel.animate !== 'function') return null;
    const from = button.getBoundingClientRect();
    const to = panel.getBoundingClientRect();
    if (!(to.width > 0) || !(from.width > 0)) return null;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const small = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' +
      (from.width / to.width).toFixed(3) + ',' + Math.min(1, from.height / to.height).toFixed(3) + ')';
    const frames = [{ transform: small, opacity: 0.2 }, { transform: 'none', opacity: 1 }];
    if (!opening) frames.reverse();
    try {
      return panel.animate(frames, { duration: DETAIL_MS, easing: 'ease-in-out', fill: 'forwards' });
    } catch (error) {
      return null;
    }
  }

  // Closes the focused view and returns focus to the card. `now` skips the animation.
  function closeDetail(now) {
    const detail = state.detail;
    if (!detail) return;
    state.detail = null;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      if (detail.overlay.parentNode) detail.overlay.parentNode.removeChild(detail.overlay);
      if (detail.card.button.isConnected) detail.card.button.focus({ preventScroll: true });
      if (typeof hooks.onClose === 'function') hooks.onClose(detail.card);
    };
    const anim = now ? null : animatePanel(detail.panel, detail.card.button, false);
    if (!anim) {
      finish();
      return;
    }
    anim.onfinish = finish;
    anim.oncancel = finish;
    later(finish, DETAIL_MS + 200);
  }

  function destroy() {
    closeDetail(true);
    state.timers.forEach((timer) => clearTimeout(timer));
    state.timers.clear();
    state.flyers.forEach((flyer) => { if (flyer.parentNode) flyer.parentNode.removeChild(flyer); });
    state.flyers.clear();
    state.cards.clear();
    if (root.parentNode) root.parentNode.removeChild(root);
  }

  return {
    root,
    add,
    remove,
    keep,
    count: () => state.cards.size,
    liveFlyers: () => state.flyers.size,
    cardSnapshots,
    destroy
  };

  // Returns [{ kind, label, rect }] for each visible tray card, so the final
  // reveal can make decorative copies. Read only.
  function cardSnapshots() {
    const list = [];
    state.cards.forEach((card) => {
      const rect = card.button.getBoundingClientRect();
      if (rect.width > 0) list.push({ kind: card.kind, label: preview(card.data.title || card.data.text, 28), rect });
    });
    return list;
  }
}

// A tray whose functions do nothing. Used when there is no DOM.
function createInertTray() {
  return {
    root: null,
    add() {},
    remove() {},
    keep() {},
    count: () => 0,
    liveFlyers: () => 0,
    cardSnapshots: () => [],
    destroy() {}
  };
}
