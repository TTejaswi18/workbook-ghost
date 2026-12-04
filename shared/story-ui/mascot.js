// shared/story-ui/mascot.js
// The cute SVG ghost with a speech bubble. Shared by every app.
// No appId, no localStorage. Importing this file in node does nothing
// because nothing touches `document` until createMascot is called.

// Largest eye shift from the resting position, in SVG units, on each axis.
const MAX_EYE_SHIFT = 3;

// Longest allowed speech bubble message, in characters.
const MAX_MESSAGE_LENGTH = 120;

// Typing messages may change the bubble at most once per this many milliseconds.
const TYPING_INTERVAL_MS = 1500;

// How long a reaction mouth stays before going back to the smile, in milliseconds.
const MOUTH_RESET_MS = 2500;

// How long the jump or shake animation class stays on the ghost.
const ANIMATION_MS = 650;

const MOUTH_HAPPY = 'M43 68q7 7 14 0';
const MOUTH_SPOOK = 'M45 68q5 9 10 0q-5-4-10 0';
const MOUTH_CHEER = 'M38 66q12 16 24 0';

// Expressions. Each one sets the eye size, the two brow paths (null hides a
// brow) and the mouth path. "happy" is the resting face.
const EXPRESSIONS = {
  happy: { eye: 6, browL: null, browR: null, mouth: MOUTH_HAPPY },
  curious: { eye: 7, browL: 'M29 41q8-6 16-1', browR: 'M56 42q7 0 15 3', mouth: 'M46 69a4 3.5 0 1 0 8 0a4 3.5 0 1 0-8 0' },
  thinking: { eye: 5, browL: 'M30 42l15-3', browR: 'M56 43q8-5 15 0', mouth: 'M43 70q8-3 15 1' },
  discovering: { eye: 8, browL: 'M29 39q8-7 16 0', browR: 'M55 39q8-7 16 0', mouth: MOUTH_SPOOK },
  concerned: { eye: 6, browL: 'M30 45l15-6', browR: 'M55 39l15 6', mouth: 'M43 73q7-7 14 0' },
  celebrating: { eye: 4, browL: 'M30 40q8-6 15 0', browR: 'M55 40q8-6 15 0', mouth: MOUTH_CHEER }
};

// Each event has one or more messages (all 1 to 120 characters), a mouth and
// an expression. "page" messages are looked up by page number (0 = sealed gate
// ... 5 = gate test).
const PAGE_MESSAGES = [
  'Hello. Knock on the gate when you are ready.',
  'Chapter 1. Tell me what happened this week.',
  'Chapter 2. What is still in progress?',
  'Chapter 3. Look for promises and haunted spots.',
  'Chapter 4. Flip the cards to learn the words.',
  'The gate test. Let us see if it opens.'
];

const EVENT_MESSAGES = {
  typing: ['Ooh, keep going!', 'I am listening...', 'Great detail!'],
  spot: ['Banished! Nice work.', 'One haunted spot less!'],
  spotFound: ['A haunted spot! It is in the tray.', 'Found one. I marked the exact words.'],
  vowDetected: ['Hmm, that sounds like a promise.', 'I heard a vow. Keep it or release it?'],
  termFound: ['A new word for the glossary!', 'Term found. I filed it in the tray.'],
  chapterDone: ['Chapter saved to the tray!', 'Nicely done. On to the next.'],
  vowKept: ['A promise kept. The next person thanks you.', 'Kept. Good ghost.'],
  vowReleased: ['Released. Someone else knows it is free.', 'Let go. That is a clear choice.'],
  gateShut: ['Boo! Something is still open. Check the list.', 'Eek! The gate is shut. Fix the list to open it.'],
  gateOpen: ['Yay! Spooktacular! The gate is open.', 'It opens! Well done.']
};

// Which expression each real event shows.
const EVENT_EXPRESSION = {
  typing: 'curious',
  spotFound: 'discovering',
  vowDetected: 'thinking',
  termFound: 'happy',
  chapterDone: 'celebrating',
  spot: 'celebrating',
  vowKept: 'happy',
  vowReleased: 'happy',
  gateShut: 'concerned',
  gateOpen: 'celebrating',
  page: 'happy'
};

// Playful lines for a click on the ghost.
const POKE_MESSAGES = ['Hehe, that tickles!', 'Boo! Got you.', 'Wheee!'];

// The ghost drawing. Same shapes as design-reference/story-preview.html, plus
// brow paths that the expressions fill in.
const GHOST_SVG =
  '<svg viewBox="0 0 100 110" aria-hidden="true" focusable="false">' +
  '<path d="M14 102V50a36 36 0 0 1 72 0v52l-12-9-12 9-12-9-12 9-12-9z" ' +
  'fill="var(--ghost-body)" stroke="var(--accent-text)" stroke-width="3"/>' +
  '<g class="look"><g class="eyes">' +
  '<circle class="eye-l" cx="38" cy="52" r="6" fill="var(--navy)"/>' +
  '<circle class="eye-r" cx="62" cy="52" r="6" fill="var(--navy)"/>' +
  '<circle cx="36" cy="50" r="2" fill="var(--ghost-body)"/>' +
  '<circle cx="60" cy="50" r="2" fill="var(--ghost-body)"/>' +
  '</g></g>' +
  '<path class="brow-l" d="" fill="none" stroke="var(--navy)" stroke-width="2.5" stroke-linecap="round" opacity="0"/>' +
  '<path class="brow-r" d="" fill="none" stroke="var(--navy)" stroke-width="2.5" stroke-linecap="round" opacity="0"/>' +
  '<ellipse cx="29" cy="64" rx="6" ry="3.5" fill="var(--cheek)" opacity=".7"/>' +
  '<ellipse cx="71" cy="64" rx="6" ry="3.5" fill="var(--cheek)" opacity=".7"/>' +
  '<path class="mouth" d="' + MOUTH_HAPPY + '" fill="none" stroke="var(--navy)" ' +
  'stroke-width="3" stroke-linecap="round"/>' +
  '</svg>';
// Takes any value and returns a safe bubble message: a string of 1 to 120
// characters, or null when the value is not a usable non-empty string.
function cleanMessage(text) {
  if (typeof text !== 'string') {
    return null;
  }
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return null;
  }
  return trimmed.length > MAX_MESSAGE_LENGTH
    ? trimmed.slice(0, MAX_MESSAGE_LENGTH)
    : trimmed;
}

// Returns true when the user asked the system for reduced motion.
function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
}

// Takes a finite number and clamps it to the range -3 to 3.
function clampShift(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(-MAX_EYE_SHIFT, Math.min(MAX_EYE_SHIFT, value));
}

// Picks one message for an event name (and page number for "page").
// Returns null when the event is unknown.
function pickMessage(eventName, detail) {
  if (eventName === 'page') {
    const index = Number.isInteger(detail) ? detail : -1;
    return PAGE_MESSAGES[index] || null;
  }
  const options = EVENT_MESSAGES[eventName];
  if (!options) {
    return null;
  }
  return options[Math.floor(Math.random() * options.length)];
}

// Builds the "do nothing" handle used when there is no DOM or no container.
function createInertMascot() {
  return {
    setSpeech() {},
    followPointer() {},
    react() {},
    setExpression() {},
    poke() {}
  };
}

// Builds the buddy element: a live region with the bubble, plus the ghost.
// Returns { root, bubble, ghost, look, mouth }.
function buildMascotElements() {
  const root = document.createElement('div');
  root.className = 'buddy';
  root.style.pointerEvents = 'none';

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.setAttribute('aria-live', 'polite');
  bubble.textContent = PAGE_MESSAGES[0];

  const ghost = document.createElement('div');
  ghost.className = 'mascot';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.style.pointerEvents = 'none';
  ghost.innerHTML = GHOST_SVG;

  root.appendChild(bubble);
  root.appendChild(ghost);

  return {
    root,
    bubble,
    ghost,
    look: ghost.querySelector('.look'),
    mouth: ghost.querySelector('.mouth'),
    eyes: [ghost.querySelector('.eye-l'), ghost.querySelector('.eye-r')],
    brows: [ghost.querySelector('.brow-l'), ghost.querySelector('.brow-r')]
  };
}

// Creates the mascot inside `container` and returns its controls.
//   container: a DOM element to put the ghost and bubble in.
//   returns:   { setSpeech(text), followPointer(event), react(eventName, detail) }
//     setSpeech(text)        - shows text (trimmed, cut to 120 characters). Ignores empty text.
//     followPointer(event)   - moves the eyes toward event.clientX / event.clientY, at most
//                              3 SVG units per axis. Rests the eyes if the position or the
//                              ghost size is unavailable. Never throws.
//     react(eventName, detail) - eventName is one of "page" (detail = page number 0 to 5),
//                              "typing", "spot", "vowKept", "vowReleased", "gateShut",
//                              "gateOpen". Updates the bubble and mouth. "typing" changes the
//                              bubble at most once per 1.5 seconds; all other events always apply.
// Side effects: appends elements to the container. Without a DOM or a container,
// returns a handle whose functions do nothing.
export function createMascot(container) {
  if (typeof document === 'undefined' || !container || typeof container.appendChild !== 'function') {
    return createInertMascot();
  }

  const parts = buildMascotElements();
  container.appendChild(parts.root);

  let lastTypingAt = -Infinity;
  let mouthTimer = null;
  let animationTimer = null;

  // Moves the eyes to the given offset, in SVG units.
  function setEyes(dx, dy) {
    if (!parts.look) {
      return;
    }
    parts.look.setAttribute(
      'transform',
      'translate(' + clampShift(dx).toFixed(1) + ',' + clampShift(dy).toFixed(1) + ')'
    );
  }

  // Draws one expression: eye size, brows and mouth. Unknown names are ignored.
  function drawExpression(name) {
    const face = EXPRESSIONS[name];
    if (!face || !parts.mouth) {
      return;
    }
    parts.eyes.forEach((eye) => eye && eye.setAttribute('r', String(face.eye)));
    [face.browL, face.browR].forEach((path, i) => {
      const brow = parts.brows[i];
      if (!brow) return;
      brow.setAttribute('d', path || '');
      brow.setAttribute('opacity', path ? '1' : '0');
    });
    parts.mouth.setAttribute('d', face.mouth);
    parts.ghost.setAttribute('data-expression', name);
  }

  // Shows an expression, then returns to the happy face after a short time.
  function setExpression(name) {
    if (!EXPRESSIONS[name]) {
      return;
    }
    drawExpression(name);
    clearTimeout(mouthTimer);
    if (name !== 'happy') {
      mouthTimer = setTimeout(() => drawExpression('happy'), MOUTH_RESET_MS);
    }
  }

  // Plays a short animation class (jump, shake, wiggle or spin) unless motion is reduced.
  function playAnimation(className) {
    if (prefersReducedMotion()) {
      return;
    }
    parts.ghost.classList.remove('jump', 'shake', 'wiggle', 'spin');
    // Reading offsetWidth restarts the CSS animation.
    void parts.ghost.offsetWidth;
    parts.ghost.classList.add(className);
    clearTimeout(animationTimer);
    animationTimer = setTimeout(() => parts.ghost.classList.remove(className), ANIMATION_MS);
  }

  function setSpeech(text) {
    const message = cleanMessage(text);
    if (message !== null) {
      parts.bubble.textContent = message;
    }
  }

  // Returns true when the pointer event is over the ghost's box. The ghost keeps
  // pointer-events: none, so hover and click are found by position instead.
  function isOverGhost(event) {
    try {
      const box = parts.ghost.getBoundingClientRect();
      const x = event && event.clientX;
      const y = event && event.clientY;
      return Boolean(box) && box.width > 0 && Number.isFinite(x) && Number.isFinite(y) &&
        x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    } catch (error) {
      return false;
    }
  }

  let hovering = false;

  // Small reaction when the pointer first moves onto the ghost.
  function updateHover(event) {
    const over = isOverGhost(event);
    if (over && !hovering) {
      setExpression('curious');
      playAnimation('wiggle');
    }
    hovering = over;
  }

  // Playful reaction to a click on the ghost. Returns true when it was hit.
  function poke(event) {
    if (!isOverGhost(event)) {
      return false;
    }
    setExpression('celebrating');
    setSpeech(POKE_MESSAGES[Math.floor(Math.random() * POKE_MESSAGES.length)]);
    playAnimation('spin');
    return true;
  }

  function followPointer(event) {
    try {
      updateHover(event);
      const x = event && event.clientX;
      const y = event && event.clientY;
      const box = parts.ghost.getBoundingClientRect();
      const hasSize = box && box.width > 0 && box.height > 0;
      if (!Number.isFinite(x) || !Number.isFinite(y) || !hasSize) {
        setEyes(0, 0);
        return;
      }
      const dx = x - (box.left + box.width / 2);
      const dy = y - (box.top + box.height / 2);
      const distance = Math.hypot(dx, dy) || 1;
      setEyes((dx / distance) * MAX_EYE_SHIFT, (dy / distance) * MAX_EYE_SHIFT);
    } catch (error) {
      setEyes(0, 0);
    }
  }

  function react(eventName, detail) {
    if (eventName === 'typing') {
      const now = Date.now();
      if (now - lastTypingAt < TYPING_INTERVAL_MS) {
        return;
      }
      lastTypingAt = now;
    }
    const message = pickMessage(eventName, detail);
    if (message === null) {
      return;
    }
    setSpeech(message);
    setExpression(EVENT_EXPRESSION[eventName] || 'happy');
    if (eventName === 'gateShut') {
      playAnimation('shake');
    } else if (['spot', 'vowKept', 'gateOpen', 'chapterDone', 'spotFound'].includes(eventName)) {
      playAnimation('jump');
    }
  }

  return { setSpeech, followPointer, react, setExpression, poke };
}
