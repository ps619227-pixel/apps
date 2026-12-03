import { colourMap } from './palette.js';

export function copyRect(doc, box, colours) {
  const cells = [];
  for (let j = 0; j < box.h; j++) {
    const start = (box.y + j) * doc.w + box.x;
    cells.push(...doc.cells.slice(start, start + box.w));
  }
  return { w: box.w, h: box.h, cells, colours: [...colours] };
}
export function placeRect(doc, clip, x, y, colours) {
  const map = colourMap(clip.colours, colours);
  for (let j = 0; j < clip.h && y + j < doc.h; j++)
    for (let i = 0; i < clip.w && x + i < doc.w; i++) {
      const value = clip.cells[j * clip.w + i];
      if (value >= 0) doc.cells[(y + j) * doc.w + x + i] = map[value] ?? 0;
    }
}
export function selectionTools(doc, canvas, controls, colours, clipboard, commit, notice) {
  const border = document.createElement('div');
  border.className = 'sprite-marquee';
  canvas.parentElement.append(border);
  const [copy, paste, clear] = controls.querySelectorAll('button');
  let box = null,
    gesture = null,
    pasting = false;
  function show(b) {
    border.hidden = !b;
    if (b)
      Object.assign(border.style, {
        left: (100 * b.x) / doc.w + '%',
        top: (100 * b.y) / doc.h + '%',
        width: (100 * b.w) / doc.w + '%',
        height: (100 * b.h) / doc.h + '%',
      });
    copy.disabled = !box;
    clear.disabled = !box && !pasting;
    paste.disabled = !clipboard.value;
    paste.setAttribute('aria-pressed', String(pasting));
  }
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(doc.w - 1, Math.floor(((e.clientX - r.left) * doc.w) / r.width))),
      y: Math.max(0, Math.min(doc.h - 1, Math.floor(((e.clientY - r.top) * doc.h) / r.height))),
    };
  }
  function target(p) {
    const a = gesture.start;
    if (gesture.move)
      return {
        ...box,
        x: Math.max(0, Math.min(doc.w - box.w, box.x + p.x - a.x)),
        y: Math.max(0, Math.min(doc.h - box.h, box.y + p.y - a.y)),
      };
    return {
      x: Math.min(a.x, p.x),
      y: Math.min(a.y, p.y),
      w: Math.abs(a.x - p.x) + 1,
      h: Math.abs(a.y - p.y) + 1,
    };
  }
  function reset() {
    box = null;
    gesture = null;
    pasting = false;
    show(null);
  }
  copy.onclick = () => {
    if (box) {
      clipboard.value = copyRect(doc, box, colours);
      show(box);
      notice('Selection copied');
    }
  };
  paste.onclick = () => {
    pasting = !pasting;
    show(box);
    if (pasting) notice('Tap the top-left corner for the copy.');
  };
  clear.onclick = reset;
  reset();
  return {
    reset,
    begin(e) {
      const p = point(e);
      if (pasting) {
        const clip = clipboard.value;
        commit(() => placeRect(doc, clip, p.x, p.y, colours));
        pasting = false;
        box = { ...p, w: Math.min(clip.w, doc.w - p.x), h: Math.min(clip.h, doc.h - p.y) };
        show(box);
        return;
      }
      gesture = {
        start: p,
        move: box && p.x >= box.x && p.x < box.x + box.w && p.y >= box.y && p.y < box.y + box.h,
      };
      show(target(p));
    },
    move(e) {
      if (gesture) show(target(point(e)));
    },
    end(e) {
      if (!gesture) return;
      if (e.type === 'pointerup') {
        const next = target(point(e));
        if (gesture.move && (next.x !== box.x || next.y !== box.y)) {
          const clip = copyRect(doc, box, colours);
          commit(() => {
            for (let j = 0; j < box.h; j++) {
              const i = (box.y + j) * doc.w + box.x;
              doc.cells.fill(-1, i, i + box.w);
            }
            placeRect(doc, clip, next.x, next.y, colours);
          });
        }
        box = next;
      }
      gesture = null;
      show(box);
    },
  };
}
