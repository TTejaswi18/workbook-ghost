// shared/story-ui/assembly.js
// The final reveal: decorative copies of the knowledge tray cards float to the
// centre of the screen, thin SVG lines connect them into a document shape, then
// everything fades away. The real summary is already on the page underneath.
//
// Rules for this file:
//  - Safe to import in node. Nothing touches `document` until a function is called.
//  - Every decorative node has aria-hidden="true" and pointer-events: none.
//  - At most 24 copies. Everything is removed within 6 seconds (5 s here).
//  - Under prefers-reduced-motion nothing is drawn: the final state is shown at once.
//  - No user text is ever used as markup (textContent only).

const MAX_COPIES = 24;
const TOTAL_MS = 5000; // must stay under 6000
const FLY_MS = 1200;
const LINES_MS = 900;
const SVG_NS = 'http://www.w3.org/2000/svg';

function hasDocument() {
  return typeof document !== 'undefined' && document !== null && document.body;
}

function reducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
  } catch (error) {
    return false;
  }
}

// Marks a node as decorative.
function decorate(node) {
  node.setAttribute('aria-hidden', 'true');
  node.style.pointerEvents = 'none';
  return node;
}

// Makes an SVG element with attributes.
function svgEl(name, attrs) {
  const node = document.createElementNS(SVG_NS, name);
  Object.keys(attrs).forEach(key => node.setAttribute(key, String(attrs[key])));
  return node;
}

// Returns the document outline path (a page with a folded corner) centred at (cx, cy).
function documentPath(cx, cy, w, h) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  const fold = Math.min(w, h) * 0.22;
  return 'M' + x + ' ' + y + ' H' + (x + w - fold) + ' L' + (x + w) + ' ' + (y + fold) +
    ' V' + (y + h) + ' H' + x + ' Z M' + (x + w - fold) + ' ' + y + ' V' + (y + fold) + ' H' + (x + w);
}

// Takes the tray snapshots from createFragmentTray().cardSnapshots(). Returns
// the target points on a circle around the centre, one per card.
function targetPoints(count, cx, cy, radius) {
  const points = [];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / Math.max(count, 1) - Math.PI / 2;
    points.push({ x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius * 0.8 });
  }
  return points;
}

// Plays the reveal.
//   snapshots - array from the tray's cardSnapshots()
//   onDone    - optional function called once when the overlay is gone
// Returns a function that stops the reveal and removes every node at once.
// Side effects: adds one overlay to document.body and removes it within 5 seconds.
// With reduced motion, no DOM, or no cards, it draws nothing, calls onDone and
// returns a function that does nothing.
export function playAssembly(snapshots, onDone) {
  const list = Array.isArray(snapshots) ? snapshots.slice(0, MAX_COPIES) : [];
  if (!hasDocument() || reducedMotion() || list.length === 0) {
    if (typeof onDone === 'function') onDone();
    return () => {};
  }
  const width = window.innerWidth || 800;
  const height = window.innerHeight || 600;
  const cx = width / 2;
  const cy = height / 2;
  const docW = Math.min(220, width * 0.6);
  const docH = docW * 1.3;
  const points = targetPoints(list.length, cx, cy, Math.min(docW * 0.8, 150));

  const overlay = decorate(document.createElement('div'));
  overlay.className = 'assembly';
  const svg = decorate(svgEl('svg', { class: 'assembly-svg', width, height, viewBox: '0 0 ' + width + ' ' + height }));
  const outline = svgEl('path', { class: 'assembly-doc', d: documentPath(cx, cy, docW, docH), fill: 'none' });
  svg.appendChild(outline);
  const lines = points.map(point => {
    const line = svgEl('line', { class: 'assembly-line', x1: cx, y1: cy, x2: point.x, y2: point.y });
    svg.appendChild(line);
    return line;
  });
  overlay.appendChild(svg);

  const copies = list.map((snap, i) => {
    const copy = decorate(document.createElement('div'));
    copy.className = 'assembly-card tf-' + snap.kind;
    copy.textContent = snap.label;
    copy.style.width = snap.rect.width + 'px';
    copy.style.left = (points[i].x - snap.rect.width / 2) + 'px';
    copy.style.top = (points[i].y - snap.rect.height / 2) + 'px';
    overlay.appendChild(copy);
    return { node: copy, snap, target: points[i] };
  });
  document.body.appendChild(overlay);

  let finished = false;
  const timers = [];
  const finish = () => {
    if (finished) return;
    finished = true;
    timers.forEach(timer => clearTimeout(timer));
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    if (typeof onDone === 'function') onDone();
  };

  animateIn(copies, lines, outline, overlay);
  timers.push(setTimeout(finish, TOTAL_MS));
  return finish;
}

// Runs the Web Animations. If the browser lacks them, the final picture simply shows.
function animateIn(copies, lines, outline, overlay) {
  if (typeof overlay.animate !== 'function') return;
  try {
    copies.forEach(({ node, snap, target }, i) => {
      const dx = snap.rect.left + snap.rect.width / 2 - target.x;
      const dy = snap.rect.top + snap.rect.height / 2 - target.y;
      node.animate(
        [{ transform: 'translate(' + dx + 'px,' + dy + 'px)', opacity: 0.9 }, { transform: 'none', opacity: 1 }],
        { duration: FLY_MS, delay: i * 30, easing: 'ease-in-out', fill: 'backwards' }
      );
    });
    lines.forEach((line) => {
      line.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LINES_MS, delay: FLY_MS, fill: 'backwards' });
    });
    outline.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LINES_MS, delay: FLY_MS + 200, fill: 'backwards' });
    overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, delay: TOTAL_MS - 700, fill: 'forwards' });
  } catch (error) {
    // Decorative only: ignore animation failures.
  }
}

// Shows a small pop on a confirmation message. Takes a DOM node. Returns nothing.
// Does nothing under reduced motion or when the node is missing.
export function popConfirmation(node) {
  if (!node || typeof node.animate !== 'function' || reducedMotion()) return;
  try {
    node.animate(
      [{ transform: 'scale(0.8)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }],
      { duration: 350, easing: 'ease-out' }
    );
  } catch (error) {
    // Decorative only.
  }
}
