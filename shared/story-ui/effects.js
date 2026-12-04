// shared/story-ui/effects.js
// Seven small visual effects shared by every app.
//
// Rules every helper follows:
//   - Safe to import in node: nothing here touches `document` at load time.
//   - If the target is null, undefined or not attached to the page, or if
//     `document` does not exist, the helper returns quietly and changes nothing.
//   - Decorative nodes get aria-hidden="true" and pointer-events: none.
//   - Temporary nodes are removed well before 6 seconds have passed.
//   - With prefers-reduced-motion: reduce, nothing moves. Text and numbers
//     jump straight to their final value.
//
// Class names (fog, deep, pop, glide, bat) come from shared/story-ui/theme.css.

const MAX_LIFETIME_MS = 5500; // must stay under 6000 (requirement 14.6)

// Returns true when `document` exists (false in node).
function hasDocument() {
  return typeof document !== 'undefined' && document !== null;
}

// Returns true when `el` is a real element that is attached to the page.
function isAttached(el) {
  if (!hasDocument()) return false;
  if (el === null || el === undefined) return false;
  if (typeof el !== 'object') return false;
  return el.isConnected === true;
}

// Returns true when the user asked the system for reduced motion.
function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
  } catch (err) {
    return false;
  }
}

// Creates a decorative div: ignores the pointer and is hidden from screen readers.
function makeDecor(className, text) {
  const node = document.createElement('div');
  node.className = className;
  node.setAttribute('aria-hidden', 'true');
  node.style.pointerEvents = 'none';
  if (text) node.textContent = text;
  return node;
}

// Removes `node` after `ms` milliseconds (never later than the 6 s limit).
function removeLater(node, ms) {
  const delay = Math.min(ms, MAX_LIFETIME_MS);
  setTimeout(() => {
    if (node.parentNode) node.parentNode.removeChild(node);
  }, delay);
}

// Removes `node` from the page right now if it is still there.
function removeNow(node) {
  if (node.parentNode) node.parentNode.removeChild(node);
}

// Returns a number in [min, max).
function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

// Stops all movement on a decorative node.
function freeze(node) {
  node.style.animation = 'none';
  node.style.transition = 'none';
}

// Adds two slowly drifting fog blobs to `container`.
// Input: a container element attached to the page.
// Returns: nothing.
// Side effects: appends one aria-hidden ".fog" layer with two <i> blobs. The
// layer stays until the app removes it. Under reduced motion the blobs are
// still drawn but do not move.
export function driftFog(container) {
  if (!isAttached(container)) return;
  const layer = makeDecor('fog');
  layer.appendChild(document.createElement('i'));
  layer.appendChild(document.createElement('i'));
  if (prefersReducedMotion()) {
    layer.querySelectorAll('i').forEach(freeze);
  }
  container.appendChild(layer);
}

// Adds a few floating background creatures (ghost, bat, pumpkin) to `container`.
// Input: a container element attached to the page.
// Returns: nothing.
// Side effects: appends one aria-hidden ".deep" layer. The layer stays until
// the app removes it. Under reduced motion the creatures do not float.
export function floatCreatures(container) {
  if (!isAttached(container)) return;
  const layer = makeDecor('deep');
  const creatures = [
    { ch: '👻', left: '5%', top: '30%', size: '4rem' },
    { ch: '🦇', left: '86%', top: '14%', size: '2rem' },
    { ch: '👻', left: '78%', top: '62%', size: '3rem' },
    { ch: '🎃', left: '14%', top: '76%', size: '2.4rem' }
  ];
  creatures.forEach((c) => {
    const span = document.createElement('span');
    span.textContent = c.ch;
    span.style.left = c.left;
    span.style.top = c.top;
    span.style.fontSize = c.size;
    if (prefersReducedMotion()) freeze(span);
    else driftInLoop(span);
    layer.appendChild(span);
  });
  container.appendChild(layer);
}

// Makes a background creature drift slowly around a loop, forever.
// Takes the creature node. The loop is an ellipse with a random size, speed
// (22 to 40 s) and direction, started at a random point on it.
// Side effects: replaces the node's CSS animation with a Web Animation.
// Does nothing if animations are unsupported.
function driftInLoop(node) {
  if (!canAnimate(node)) return;
  const radiusX = randomBetween(30, 90);
  const radiusY = randomBetween(20, 60);
  const direction = Math.random() < 0.5 ? 1 : -1;
  const frames = [];
  for (let i = 0; i <= 12; i++) {
    const angle = (i / 12) * Math.PI * 2 * direction;
    const x = Math.sin(angle) * radiusX;
    const y = (Math.cos(angle) - 1) * radiusY;
    const lean = Math.sin(angle) * 8;
    const face = Math.cos(angle) * direction < 0 ? -1 : 1;
    frames.push({
      offset: i / 12,
      transform: 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + lean.toFixed(1) + 'deg) scaleX(' + face + ')'
    });
  }
  node.style.animation = 'none';
  node.animate(frames, {
    duration: randomBetween(22000, 40000),
    iterations: Infinity,
    delay: -randomBetween(0, 20000)
  });
}

// ---------------------------------------------------------------------------
// Free-direction motion helpers (used by clickPop, glideGhost, batCelebration,
// chapterRunner and floatCreatures)
// ---------------------------------------------------------------------------

const PATH_STEPS = 16;       // keyframes along one curved path
const OFFSCREEN_MARGIN = 80; // px outside the screen where flyers start and end
const MAX_TILT_DEG = 70;     // most a node leans while it faces its direction

// Returns the viewport size as { w, h }, with a fallback when unknown.
function viewportSize() {
  const w = typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 800;
  const h = typeof window !== 'undefined' && window.innerHeight ? window.innerHeight : 600;
  return { w, h };
}

// Returns true when a node can run Web Animations API animations.
function canAnimate(node) {
  return typeof node.animate === 'function';
}

// Returns a random point just outside one screen edge.
// `edge` is 0 (top), 1 (right), 2 (bottom) or 3 (left).
function pointOnEdge(edge) {
  const { w, h } = viewportSize();
  const m = OFFSCREEN_MARGIN;
  if (edge === 0) return { x: randomBetween(0, w), y: -m };
  if (edge === 1) return { x: w + m, y: randomBetween(0, h) };
  if (edge === 2) return { x: randomBetween(0, w), y: h + m };
  return { x: -m, y: randomBetween(0, h) };
}

// Returns a random whole number from 0 to 3.
function randomEdge() {
  return Math.floor(Math.random() * 4) % 4;
}

// Returns a random point anywhere on the screen.
function pointOnScreen() {
  const { w, h } = viewportSize();
  return { x: randomBetween(w * 0.08, w * 0.92), y: randomBetween(h * 0.1, h * 0.9) };
}

// Picks a start point on a random edge and an end point just outside a
// different edge, so the flyer crosses the screen in any direction.
// Returns { start, end }.
function pickEdgeToEdge() {
  const first = randomEdge();
  const second = (first + 1 + Math.floor(Math.random() * 3)) % 4;
  return { start: pointOnEdge(first), end: pointOnEdge(second) };
}

// Picks two random points on the screen that are far enough apart to see.
// Returns { start, end }.
function pickPointToPoint() {
  const { w, h } = viewportSize();
  const minDistance = Math.min(w, h) * 0.4;
  let start = pointOnScreen();
  let end = pointOnScreen();
  for (let i = 0; i < 8 && Math.hypot(end.x - start.x, end.y - start.y) < minDistance; i++) {
    start = pointOnScreen();
    end = pointOnScreen();
  }
  return { start, end };
}

// Builds keyframes for a gently curved path from `start` to `end`.
// The path is the straight line plus a sine wobble sideways. The node is
// flipped when it moves left and tilted to lean along the direction of travel.
// opts: { amp (wobble size in px), waves (whole number of sine waves),
//         fade (true to fade in and out) }.
// Returns an array of keyframe objects for Element.animate.
function buildCurvedFrames(start, end, opts) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy) || 1;
  const sideX = -dy / length;
  const sideY = dx / length;
  const flip = dx < 0 ? -1 : 1;
  const points = [];
  for (let i = 0; i <= PATH_STEPS; i++) {
    const t = i / PATH_STEPS;
    const wobble = opts.amp * Math.sin(t * Math.PI * 2 * opts.waves / 2);
    points.push({ t, x: start.x + dx * t + sideX * wobble, y: start.y + dy * t + sideY * wobble });
  }
  return points.map((p, i) => {
    const before = points[Math.max(0, i - 1)];
    const after = points[Math.min(PATH_STEPS, i + 1)];
    const moveX = Math.abs(after.x - before.x);
    const tilt = Math.atan2(after.y - before.y, Math.max(moveX, 0.001)) * 180 / Math.PI;
    const lean = Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, tilt)) * flip;
    const frame = {
      offset: p.t,
      transform: 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) rotate(' + lean.toFixed(1) + 'deg) scaleX(' + flip + ')'
    };
    if (opts.fade) frame.opacity = p.t < 0.12 || p.t > 0.88 ? 0 : 1;
    return frame;
  });
}

// Starts a fixed-position decorative node flying along a curved path.
// Takes the node, start and end points, duration in ms, delay in ms and the
// path options. Removes the node when the flight ends, and always within 6 s.
// Does nothing to the node if animations are unsupported, except remove it later.
function flyAlongCurve(node, route, duration, delay, opts) {
  node.style.left = '0px';
  node.style.top = '0px';
  node.style.animation = 'none';
  const frames = buildCurvedFrames(route.start, route.end, opts);
  node.style.transform = frames[0].transform;
  if (opts.fade) node.style.opacity = '0';
  if (canAnimate(node)) {
    node.animate(frames, { duration, delay, easing: 'ease-in-out', fill: 'both' });
  }
  removeLater(node, duration + delay + 100);
}

// Throws sparks and ghosts outward from a point, in every direction.
// Input: x and y in viewport pixels (finite numbers).
// Returns: nothing.
// Side effects: adds five temporary ".pop" nodes to document.body, each sent
// in a random direction, removed after about 1.4 s. Does nothing under
// reduced motion.
export function clickPop(x, y) {
  if (!hasDocument() || !document.body) return;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  if (prefersReducedMotion()) return;
  for (let i = 0; i < 5; i++) {
    const angle = randomBetween(0, Math.PI * 2);
    const distance = randomBetween(50, 150);
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance;
    const turn = randomBetween(-40, 40);
    const node = makeDecor('pop', Math.random() < 0.5 ? '👻' : '✨');
    node.style.left = x + 'px';
    node.style.top = y + 'px';
    node.style.setProperty('--dx', dx.toFixed(0) + 'px');
    node.style.setProperty('--dy', dy.toFixed(0) + 'px');
    node.style.setProperty('--rot', turn.toFixed(0) + 'deg');
    document.body.appendChild(node);
    if (canAnimate(node)) {
      node.style.animation = 'none';
      node.animate([
        { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
        { transform: 'translate(' + dx.toFixed(0) + 'px,' + dy.toFixed(0) + 'px) scale(1.4) rotate(' + turn.toFixed(0) + 'deg)', opacity: 0 }
      ], { duration: 1300, easing: 'ease-out', fill: 'forwards' });
    }
    removeLater(node, 1400);
  }
}

// Sends a ghost gliding across the screen (used when a page changes).
// Input: a container element attached to the page.
// Returns: nothing.
// Side effects: adds one temporary ".glide" node to the container. It starts
// at a random screen edge, ends beyond another edge, follows a gently curved
// path, and faces the way it moves. Removed after about 2.8 s. Does nothing
// under reduced motion.
export function glideGhost(container) {
  if (!isAttached(container)) return;
  if (prefersReducedMotion()) return;
  const node = makeDecor('glide', '👻');
  container.appendChild(node);
  flyAlongCurve(node, pickEdgeToEdge(), 2600, 0, { amp: randomBetween(30, 80), waves: 2, fade: false });
}

// Releases a flock of bats across the screen (gate-opening celebration).
// Input: a container element attached to the page.
// Returns: nothing.
// Side effects: adds six temporary ".bat" nodes to the container. Each bat has
// its own random edge-to-edge curved path and faces the way it moves. Each is
// removed within 5.5 s. Does nothing under reduced motion.
export function batCelebration(container) {
  if (!isAttached(container)) return;
  if (prefersReducedMotion()) return;
  for (let i = 0; i < 6; i++) {
    const node = makeDecor('bat', '🦇');
    container.appendChild(node);
    const options = { amp: randomBetween(20, 90), waves: 4, fade: false };
    flyAlongCurve(node, pickEdgeToEdge(), 3200, i * 300, options);
  }
}

// Sends a small runner across the screen when the reader moves to the next chapter.
// Input: a container element attached to the page.
// Returns: nothing.
// Side effects: adds one temporary ".runner" node to the container. It runs
// from a random point to another random point along a curved path, faces the
// way it runs, fades in and out, and is removed after about 1.2 s. Does
// nothing under reduced motion.
export function chapterRunner(container) {
  if (!isAttached(container)) return;
  if (prefersReducedMotion()) return;
  const node = makeDecor('runner', '🏃');
  node.style.position = 'fixed';
  node.style.zIndex = '6';
  container.appendChild(node);
  flyAlongCurve(node, pickPointToPoint(), 1100, 0, { amp: randomBetween(15, 45), waves: 2, fade: true });
}

// Types `text` into an element a few characters at a time.
// Input: el (attached element), text (string), opts (optional):
//   { step: characters per tick (default 3), interval: ms per tick (default 12) }
// Returns: a function that stops the typing early. It is a harmless no-op
// function when the target is invalid.
// Side effects: sets el.textContent. Under reduced motion the full text is
// shown immediately. Typing stops by itself if el leaves the page.
export function typewriter(el, text, opts) {
  const noop = () => {};
  if (!isAttached(el)) return noop;
  const full = typeof text === 'string' ? text : String(text === undefined || text === null ? '' : text);
  const options = opts || {};
  const step = Number.isFinite(options.step) && options.step > 0 ? Math.floor(options.step) || 1 : 3;
  const interval = Number.isFinite(options.interval) && options.interval > 0 ? options.interval : 12;

  if (prefersReducedMotion() || full.length === 0) {
    el.textContent = full;
    return noop;
  }

  let shown = 0;
  el.textContent = '';
  const timer = setInterval(() => {
    if (!el.isConnected) {
      clearInterval(timer);
      return;
    }
    shown = Math.min(full.length, shown + step);
    el.textContent = full.slice(0, shown);
    if (shown >= full.length) clearInterval(timer);
  }, interval);
  return () => clearInterval(timer);
}

// Counts a number from `from` down (or up) to `to` inside an element.
// Input: el (attached element), from and to (finite numbers),
//   opts (optional): { duration: total ms (default 2000) }
// Returns: a function that stops the count early. It is a harmless no-op
// function when the target or numbers are invalid.
// Side effects: sets el.textContent to whole numbers, ending on `to`. Under
// reduced motion `to` is shown immediately. Stops if el leaves the page.
export function countdown(el, from, to, opts) {
  const noop = () => {};
  if (!isAttached(el)) return noop;
  if (!Number.isFinite(from) || !Number.isFinite(to)) return noop;
  const options = opts || {};
  const duration = Number.isFinite(options.duration) && options.duration > 0
    ? Math.min(options.duration, MAX_LIFETIME_MS)
    : 2000;

  if (prefersReducedMotion() || from === to) {
    el.textContent = String(to);
    return noop;
  }

  const tick = 20;
  const totalTicks = Math.max(1, Math.round(duration / tick));
  let count = 0;
  el.textContent = String(from);
  const timer = setInterval(() => {
    if (!el.isConnected) {
      clearInterval(timer);
      return;
    }
    count += 1;
    const value = count >= totalTicks ? to : Math.round(from + ((to - from) * count) / totalTicks);
    el.textContent = String(value);
    if (count >= totalTicks) clearInterval(timer);
  }, tick);
  return () => clearInterval(timer);
}
