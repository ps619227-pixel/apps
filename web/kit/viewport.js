// Zoom and pan for canvas apps. The content keeps its fitted size in the page;
// the viewport moves and scales it with a CSS transform, so apps that convert
// pointer positions with getBoundingClientRect or getScreenCTM need no changes.
//
// Pinch zooms, two fingers pan, and one finger pans when finger drawing is
// off. Trackpad scrolling pans and pinching (or Ctrl + wheel) zooms. Hold
// Space, or use the middle mouse button, to drag the view with a mouse.
// A quick two-finger tap undoes and a three-finger tap redoes.
import { icon } from './icons.js';

const MIN = 0.25,
  MAX = 32;

export function viewport(stage, content, options = {}) {
  const { fingerDraws = () => false, undo, redo, grid } = options;
  // `state` keeps the zoom when an app draws its editor again.
  const state = options.state || {};
  let scale = state.scale || 1,
    x = state.x || 0,
    y = state.y || 0,
    spaceHeld = false;
  const touches = new Map(); // pointerId -> {x, y}
  let gesture = null; // { kind: 'pan' | 'pinch', ... }
  let tap = null; // { count, start, moved }

  stage.classList.add('viewport');
  content.classList.add('viewport-content');
  content.style.transformOrigin = '0 0';

  const controls = document.createElement('div');
  controls.className = 'viewport-controls';
  controls.innerHTML =
    '<button data-zoom="out" aria-label="Zoom out" title="Zoom out (−)">' +
    icon('minus') +
    '</button><button data-zoom="reset" class="zoom-level" title="Fit to screen (0)">100%</button><button data-zoom="in" aria-label="Zoom in" title="Zoom in (+)">' +
    icon('plus') +
    '</button><button data-zoom="fit" aria-label="Fit to screen" title="Fit to screen (0)">' +
    icon('fit') +
    '</button>' +
    (grid
      ? '<button data-zoom="grid" aria-label="Show grid" aria-pressed="false" title="Grid">' +
        icon('grid') +
        '</button>'
      : '');
  stage.append(controls);
  const level = controls.querySelector('.zoom-level');

  function apply() {
    content.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    Object.assign(state, { scale, x, y });
    level.textContent = Math.round(scale * 100) + '%';
  }

  // The content's top-left corner, before the transform, in stage coordinates.
  function base() {
    const s = stage.getBoundingClientRect(),
      c = content.getBoundingClientRect();
    return { left: c.left - s.left - x, top: c.top - s.top - y, stage: s };
  }

  /** Zoom to `next`, keeping the stage point (px, py) still. */
  function zoomTo(next, px, py) {
    next = Math.min(MAX, Math.max(MIN, next));
    const b = base();
    if (px === undefined) {
      px = b.stage.width / 2;
      py = b.stage.height / 2;
    }
    const ux = (px - b.left - x) / scale,
      uy = (py - b.top - y) / scale;
    x = px - b.left - next * ux;
    y = py - b.top - next * uy;
    scale = next;
    apply();
  }

  function fit() {
    scale = 1;
    x = y = 0;
    apply();
  }

  const zoomBy = factor => zoomTo(scale * factor);

  controls.onclick = e => {
    const button = e.target.closest('button');
    if (!button) return;
    const action = button.dataset.zoom;
    if (action === 'in') zoomBy(1.5);
    else if (action === 'out') zoomBy(1 / 1.5);
    else if (action === 'fit' || action === 'reset') fit();
    else if (action === 'grid') showGrid(!grid.get());
  };
  controls.onpointerdown = e => e.stopPropagation();

  function showGrid(on) {
    grid?.set(on);
    const button = controls.querySelector('[data-zoom=grid]');
    if (button) {
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('active', on);
    }
  }
  if (grid) showGrid(grid.get());

  // --- wheel and trackpad -------------------------------------------------
  stage.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      const s = stage.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        zoomTo(scale * Math.exp(-e.deltaY * 0.01), e.clientX - s.left, e.clientY - s.top);
      } else {
        x -= e.deltaX;
        y -= e.deltaY;
        apply();
      }
    },
    { passive: false },
  );
  // Safari reports trackpad pinches as gesture events.
  let gestureStart = 1;
  stage.addEventListener('gesturestart', e => {
    e.preventDefault();
    gestureStart = scale;
  });
  stage.addEventListener('gesturechange', e => {
    e.preventDefault();
    if (touches.size) return; // touch pinches arrive as pointers too
    const s = stage.getBoundingClientRect();
    zoomTo(gestureStart * e.scale, e.clientX - s.left, e.clientY - s.top);
  });

  // --- pointers -------------------------------------------------------------
  const point = e => {
    const s = stage.getBoundingClientRect();
    return { x: e.clientX - s.left, y: e.clientY - s.top };
  };
  const centre = () => {
    const [a, b] = [...touches.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
  };

  function cancelDrawing(e) {
    // A second finger turns a stroke into a gesture: tell the canvas to stop.
    const target = content.querySelector('canvas, svg') || content;
    target.dispatchEvent(
      new PointerEvent('pointercancel', { pointerId: e.pointerId, bubbles: true }),
    );
    for (const id of touches.keys())
      target.dispatchEvent(new PointerEvent('pointercancel', { pointerId: id, bubbles: true }));
  }

  stage.addEventListener(
    'pointerdown',
    e => {
      const mousePan = e.pointerType === 'mouse' && (e.button === 1 || spaceHeld);
      if (e.pointerType === 'touch') {
        touches.set(e.pointerId, point(e));
        if (!tap || touches.size === 1) tap = { count: 0, start: performance.now(), moved: false };
        tap.count = Math.max(tap.count, touches.size);
        if (touches.size === 2) {
          cancelDrawing(e);
          const c = centre();
          gesture = { kind: 'pinch', ...c, scale };
          e.stopPropagation();
          return;
        }
        if (touches.size > 2) {
          e.stopPropagation();
          return;
        }
        if (fingerDraws()) return;
        gesture = { kind: 'pan', ...point(e) };
        stage.setPointerCapture?.(e.pointerId);
        e.stopPropagation();
        return;
      }
      if (mousePan) {
        e.preventDefault();
        e.stopPropagation();
        gesture = { kind: 'pan', ...point(e), mouse: e.pointerId };
        stage.setPointerCapture(e.pointerId);
        stage.classList.add('panning');
      }
    },
    true,
  );

  stage.addEventListener(
    'pointermove',
    e => {
      if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
        const before = touches.get(e.pointerId),
          now = point(e);
        if (Math.hypot(now.x - before.x, now.y - before.y) > 6 && tap) tap.moved = true;
        touches.set(e.pointerId, now);
        if (gesture?.kind === 'pinch' && touches.size >= 2) {
          const c = centre();
          x += c.x - gesture.x;
          y += c.y - gesture.y;
          zoomTo(gesture.scale * (c.d / Math.max(1, gesture.d)), c.x, c.y);
          gesture.x = c.x;
          gesture.y = c.y;
          e.stopPropagation();
          return;
        }
      }
      if (
        gesture?.kind === 'pan' &&
        (gesture.mouse === undefined || gesture.mouse === e.pointerId)
      ) {
        const p = point(e);
        x += p.x - gesture.x;
        y += p.y - gesture.y;
        gesture.x = p.x;
        gesture.y = p.y;
        apply();
        e.stopPropagation();
      }
    },
    true,
  );

  function release(e) {
    if (e.pointerType === 'touch') {
      touches.delete(e.pointerId);
      if (!touches.size) {
        if (tap && !tap.moved && performance.now() - tap.start < 300) {
          if (tap.count === 2) undo?.();
          else if (tap.count === 3) redo?.();
        }
        tap = null;
        gesture = null;
      } else if (touches.size === 1 && gesture?.kind === 'pinch') {
        gesture = fingerDraws() ? null : { kind: 'pan', ...[...touches.values()][0] };
      }
      return;
    }
    if (gesture?.mouse === e.pointerId) {
      gesture = null;
      stage.classList.remove('panning');
    }
  }
  stage.addEventListener('pointerup', release, true);
  stage.addEventListener('pointercancel', release, true);

  apply();
  return {
    fit,
    zoomIn: () => zoomBy(1.5),
    zoomOut: () => zoomBy(1 / 1.5),
    toggleGrid: () => grid && showGrid(!grid.get()),
    setSpace(held) {
      spaceHeld = held;
      stage.classList.toggle('pan-ready', held);
    },
    get scale() {
      return scale;
    },
  };
}
