import { rgb, nearest } from './material-colours.js';

export function colourMap(from, to) {
  if (from.join() === to.join()) return from.map((_, i) => i);
  const target = to.map(rgb);
  return from.map(c => nearest(...rgb(c), target));
}
export function fillRamp(slots, start, end) {
  const dx = (end % 8) - (start % 8),
    dy = Math.floor(end / 8) - Math.floor(start / 8);
  if (!slots[start] || !slots[end] || (dx && dy)) return false;
  const steps = Math.max(Math.abs(dx), Math.abs(dy)),
    stride = Math.sign(dx) + 8 * Math.sign(dy);
  if (steps < 2) return false;
  const from = rgb(slots[start]),
    to = rgb(slots[end]);
  for (let i = 1; i < steps; i++) {
    slots[start + i * stride] =
      '#' +
      from
        .map((n, k) =>
          Math.round(255 * (n + ((to[k] - n) * i) / steps))
            .toString(16)
            .padStart(2, '0'),
        )
        .join('');
  }
  return true;
}
export function paletteDesk(main, d) {
  main.innerHTML =
    '<div class="documentbar"><input id="name" maxlength="80" aria-label="Palette name"><span class="badge" id="state"></span></div><section class="palette-room"><h2>Palette explorer</h2><p>Select a square to set its colour. Drag a block onto another square to move or swap it.</p><div class="palette-board" aria-label="Colour arrangement"></div><div class="palette-controls"><input type="color" aria-label="Swatch colour"><input class="hex" aria-label="Hex colour" size="8" maxlength="7"><button class="set">Set colour</button><button class="remove">Clear square</button><button class="move">Move to…</button><button class="ramp">Fill ramp to…</button></div><output></output></section>';
  const q = s => main.querySelector(s),
    board = q('.palette-board'),
    picker = q('[type=color]');
  let selected = 0,
    moving = false,
    ramping = false;
  const hex = q('.hex');
  hex.value = picker.value;
  picker.oninput = () => {
    hex.value = picker.value;
    hex.setCustomValidity('');
  };
  hex.oninput = () => {
    hex.setCustomValidity('');
    if (/^#?[a-f0-9]{6}$/i.test(hex.value)) picker.value = '#' + hex.value.replace('#', '');
  };
  const name = q('#name');
  name.value = d.name;
  function dirty() {
    d.dirty = true;
    q('#state').textContent = 'Unsaved';
  }
  name.onchange = () => {
    d.name = name.value.trim() || d.name;
    name.value = d.name;
    dirty();
  };
  q('#state').textContent = d.dirty ? 'Unsaved' : 'Saved';
  function refresh() {
    [...board.children].forEach((b, i) => {
      b.style.backgroundColor = d.slots[i] || '';
      b.classList.toggle('occupied', !!d.slots[i]);
      b.setAttribute('aria-pressed', String(selected === i));
      b.ariaLabel =
        'Row ' +
        (1 + Math.floor(i / 8)) +
        ', column ' +
        (1 + (i % 8)) +
        ', ' +
        (d.slots[i] || 'empty');
    });
    if (d.slots[selected]) picker.value = d.slots[selected];
    hex.value = picker.value;
    hex.setCustomValidity('');
    q('.ramp').disabled = q('.remove').disabled = q('.move').disabled = !d.slots[selected];
    q('output').textContent = ramping
      ? 'Pick a second colour in the same row or column. Colours between them will be replaced.'
      : moving
        ? 'Choose a destination square.'
        : board.children[selected].ariaLabel;
  }
  function destination(i) {
    if (ramping) {
      if (!fillRamp(d.slots, selected, i)) {
        q('output').textContent =
          'Choose a coloured endpoint with at least one square between the two.';
        return;
      }
      ramping = false;
      dirty();
    } else if (moving) {
      swap(selected, i);
      return;
    }
    selected = i;
    refresh();
  }
  function swap(from, to) {
    if (from !== to) {
      [d.slots[from], d.slots[to]] = [d.slots[to], d.slots[from]];
      dirty();
    }
    moving = false;
    selected = to;
    refresh();
  }
  let drag = null;
  for (let i = 0; i < 64; i++) {
    const b = document.createElement('button');
    board.append(b);
    b.onclick = e => {
      if (e.detail === 0) destination(i);
    };
    b.onpointerdown = e => {
      if (drag || e.button !== 0) return;
      drag = { id: e.pointerId, from: i };
      b.setPointerCapture(e.pointerId);
    };
    b.onpointerup = e => {
      if (drag?.id !== e.pointerId) return;
      drag = null;
      const target = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest('.palette-board button');
      if (!target || target.parentElement !== board) return;
      const to = [...board.children].indexOf(target);
      if (moving || ramping) destination(to);
      else if (to !== i && d.slots[i]) swap(i, to);
      else {
        selected = to;
        refresh();
      }
    };
    b.onlostpointercapture = () => {
      drag = null;
    };
  }
  q('.ramp').onclick = () => {
    moving = false;
    ramping = !ramping;
    refresh();
  };
  q('.set').onclick = () => {
    if (!/^#?[a-f0-9]{6}$/i.test(hex.value)) {
      hex.setCustomValidity('Enter six hex digits.');
      hex.reportValidity();
      return;
    }
    ramping = false;
    d.slots[selected] = picker.value;
    moving = false;
    dirty();
    refresh();
  };
  q('.remove').onclick = () => {
    ramping = false;
    d.slots[selected] = null;
    moving = false;
    dirty();
    refresh();
  };
  q('.move').onclick = () => {
    ramping = false;
    moving = !moving;
    refresh();
  };
  refresh();
}
