import { bindDrawingInput } from './input.js';

const width = 297,
  height = 210;
const fields = {
  Line: { x: 'Start X', y: 'Start Y', x2: 'End X', y2: 'End Y' },
  Dimension: { x: 'Start X', y: 'Start Y', x2: 'End X', y2: 'End Y' },
  Rectangle: { x: 'Left', y: 'Top', w: 'Width', h: 'Height' },
  Circle: { x: 'Centre X', y: 'Centre Y', r: 'Radius' },
};
const round = n => Math.round(n * 100) / 100;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export function samplePlan() {
  return [
    { type: 'Rectangle', x: 75, y: 60, w: 140, h: 80 },
    ...[85, 205].flatMap(x => [70, 130].map(y => ({ type: 'Circle', x, y, r: 3 }))),
    { type: 'Dimension', x: 75, y: 152, x2: 215, y2: 152 },
  ];
}
function bounds(s) {
  if (s.type === 'Rectangle') return [s.x, s.y, s.x + s.w, s.y + s.h];
  if (s.type === 'Circle') return [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r];
  return [Math.min(s.x, s.x2), Math.min(s.y, s.y2), Math.max(s.x, s.x2), Math.max(s.y, s.y2)];
}
export function validShape(s) {
  if (
    !s ||
    !Object.hasOwn(fields, s.type) ||
    !Object.keys(fields[s.type]).every(k => Number.isFinite(s[k]))
  )
    return false;
  const [l, t, r, b] = bounds(s);
  return (
    l >= -1e-8 &&
    t >= -1e-8 &&
    r <= width + 1e-8 &&
    b <= height + 1e-8 &&
    (s.type === 'Rectangle'
      ? s.w > 0 && s.h > 0
      : s.type === 'Circle'
        ? s.r > 0
        : s.x !== s.x2 || s.y !== s.y2)
  );
}
export function fromDrag(type, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  if (type === 'Rectangle')
    return {
      type,
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      w: round(Math.abs(dx)),
      h: round(Math.abs(dy)),
    };
  if (type === 'Circle')
    return {
      type,
      ...a,
      r: Math.floor(100 * Math.min(Math.hypot(dx, dy), a.x, a.y, width - a.x, height - a.y)) / 100,
    };
  return { type, ...a, x2: b.x, y2: b.y };
}
export function translate(s, dx, dy) {
  const [l, t, r, b] = bounds(s);
  dx = clamp(dx, -l, width - r);
  dy = clamp(dy, -t, height - b);
  const moved = { ...s, x: round(s.x + dx), y: round(s.y + dy) };
  if ('x2' in s) Object.assign(moved, { x2: round(s.x2 + dx), y2: round(s.y2 + dy) });
  return moved;
}
function markup(s) {
  if (s.type === 'Rectangle')
    return '<rect x="' + s.x + '" y="' + s.y + '" width="' + s.w + '" height="' + s.h + '"/>';
  if (s.type === 'Circle') return '<circle cx="' + s.x + '" cy="' + s.y + '" r="' + s.r + '"/>';
  const line = '<line x1="' + s.x + '" y1="' + s.y + '" x2="' + s.x2 + '" y2="' + s.y2 + '"/>';
  if (s.type === 'Line') return line;
  const dx = s.x2 - s.x,
    dy = s.y2 - s.y,
    len = Math.hypot(dx, dy);
  let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle > 90) angle -= 180;
  if (angle < -90) angle += 180;
  return (
    line +
    [
      [s.x, s.y],
      [s.x2, s.y2],
    ]
      .map(
        ([x, y]) =>
          '<path transform="translate(' +
          x +
          ' ' +
          y +
          ') rotate(' +
          angle +
          ')" d="M-1.4 1.8l2.8 -3.6"/>',
      )
      .join('') +
    '<text transform="translate(' +
    (s.x + s.x2) / 2 +
    ' ' +
    (s.y + s.y2) / 2 +
    ') rotate(' +
    angle +
    ')" y="-2" text-anchor="middle" fill="currentColor" stroke="none" font-family="sans-serif" font-size="3.6">' +
    round(len) +
    ' mm</text>'
  );
}
export function planSVG(shapes) {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" color="#202328"><g stroke="currentColor" stroke-width=".45" fill="none">' +
    shapes.map(markup).join('') +
    '</g></svg>'
  );
}
const histories = new WeakMap();
export function cadDesk(main, doc, notice) {
  main.innerHTML =
    '<div class="documentbar"><input id="name" aria-label="Drawing name" maxlength="80"><small>A4 landscape · mm</small><span id="state" class="badge"></span><button class="cad-undo">Undo</button></div><div class="cad-tools" role="toolbar" aria-label="Drawing tools"></div><div class="cad-layout"><div class="cad-stage"><svg class="cad-paper" viewBox="0 0 297 210" aria-label="Drawing sheet"><defs><pattern id="cad-grid" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M5 0H0V5" fill="none" stroke="#bfcbd1" stroke-width=".22"/></pattern></defs><rect width="297" height="210" fill="url(#cad-grid)"/><g class="cad-objects" fill="none" stroke="currentColor" stroke-width=".45"></g></svg></div><section class="cad-props"><h3>Drawing</h3><label><input type="checkbox" class="cad-snap" checked> Snap to 5 mm grid</label><label><input type="checkbox" class="cad-finger"> Finger draws</label><div class="cad-fields"></div></section></div>';
  const q = s => main.querySelector(s),
    paper = q('.cad-paper'),
    objects = q('.cad-objects'),
    props = q('.cad-fields'),
    undo = q('.cad-undo');
  const stack = histories.get(doc) || [];
  histories.set(doc, stack);
  let tool = 'Select',
    selected = -1,
    start = null,
    draft = null;
  function dirty() {
    doc.dirty = true;
    q('#state').textContent = 'Unsaved';
  }
  function remember() {
    stack.push(doc.shapes.slice());
    if (stack.length > 40) stack.shift();
    undo.disabled = false;
  }
  function draw() {
    // Transparent wide strokes give thin pen lines a usable hit target.
    const shapes = doc.shapes.slice();
    if (draft) {
      if (tool === 'Select') shapes[selected] = draft;
      else shapes.push(draft);
    }
    objects.innerHTML = shapes
      .map((s, i) => {
        const geo = markup(s);
        return (
          '<g data-shape="' +
          i +
          '" class="' +
          (i === selected || s === draft ? 'cad-picked' : '') +
          '"><g stroke="transparent" stroke-width="4" fill="' +
          (['Rectangle', 'Circle'].includes(s.type) ? 'transparent' : 'none') +
          '">' +
          geo +
          '</g>' +
          geo +
          '</g>'
        );
      })
      .join('');
  }
  function inspector() {
    props.replaceChildren();
    const s = doc.shapes[selected],
      title = document.createElement('h3');
    title.textContent = s ? s.type : 'Tools';
    props.append(title);
    if (!s) {
      const help = document.createElement('p');
      help.textContent =
        tool === 'Select'
          ? 'Select a shape to move it or edit its measurements.'
          : tool === 'Circle'
            ? 'Drag from the centre to set the radius.'
            : tool === 'Dimension'
              ? 'Drag between two points to label their distance.'
              : 'Drag between two points on the sheet.';
      props.append(help);
      return;
    }
    for (const [key, label] of Object.entries(fields[s.type])) {
      const wrap = document.createElement('label'),
        input = document.createElement('input');
      wrap.textContent = label + ' (mm)';
      input.type = 'number';
      input.step = '0.01';
      input.value = s[key];
      wrap.append(input);
      props.append(wrap);
      input.onchange = () => {
        const next = { ...doc.shapes[selected], [key]: round(input.valueAsNumber) };
        if (!validShape(next)) {
          input.value = doc.shapes[selected][key];
          notice('Enter a size or position that fits the sheet.');
          return;
        }
        remember();
        doc.shapes[selected] = next;
        dirty();
        draw();
        inspector();
      };
    }
    const del = document.createElement('button');
    del.textContent = 'Delete shape';
    del.onclick = () => {
      remember();
      doc.shapes.splice(selected, 1);
      selected = -1;
      dirty();
      draw();
      inspector();
    };
    props.append(del);
  }
  function selectTool(value) {
    tool = value;
    start = null;
    draft = null;
    if (tool !== 'Select') selected = -1;
    for (const b of q('.cad-tools').children)
      b.setAttribute('aria-pressed', String(b.textContent === value));
    draw();
    inspector();
  }
  for (const label of ['Select', ...Object.keys(fields)]) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => selectTool(label);
    q('.cad-tools').append(b);
  }
  function point(e) {
    const p = paper.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const pos = p.matrixTransform(paper.getScreenCTM().inverse());
    const step = q('.cad-snap').checked ? 5 : 0.01;
    return {
      x: round(clamp(Math.round(pos.x / step) * step, 0, width)),
      y: round(clamp(Math.round(pos.y / step) * step, 0, height)),
    };
  }
  function update(e) {
    if (!start) return;
    const p = point(e);
    draft =
      tool === 'Select'
        ? translate(doc.shapes[selected], p.x - start.x, p.y - start.y)
        : fromDrag(tool, start, p);
    draw();
  }
  const finger = q('.cad-finger');
  finger.checked = localStorage.fingerDraws === 'on';
  finger.onchange = () => {
    localStorage.fingerDraws = finger.checked ? 'on' : 'off';
  };
  bindDrawingInput(
    paper,
    () => finger.checked,
    e => {
      if (tool === 'Select') {
        const hit = e.target.closest('[data-shape]');
        selected = hit ? Number(hit.dataset.shape) : -1;
        draw();
        inspector();
        if (selected < 0) return;
      }
      start = point(e);
    },
    update,
    e => {
      if (!start) return;
      if (e.type === 'pointerup') {
        update(e);
        if (validShape(draft)) {
          if (tool === 'Select') {
            if (JSON.stringify(doc.shapes[selected]) !== JSON.stringify(draft)) {
              remember();
              doc.shapes[selected] = draft;
              dirty();
            }
          } else {
            remember();
            selected = doc.shapes.push(draft) - 1;
            dirty();
          }
        }
      }
      start = null;
      draft = null;
      draw();
      inspector();
    },
  );
  undo.onclick = () => {
    if (!stack.length) return;
    doc.shapes = stack.pop();
    undo.disabled = !stack.length;
    selected = -1;
    start = null;
    draft = null;
    dirty();
    draw();
    inspector();
  };
  undo.disabled = !stack.length;
  q('#state').textContent = doc.dirty ? 'Unsaved' : 'Saved';
  const name = q('#name');
  name.value = doc.name;
  name.onchange = () => {
    doc.name = name.value.trim() || doc.name;
    name.value = doc.name;
    dirty();
  };
  selectTool('Select');
  return () => {
    const a = document.createElement('a');
    a.download = doc.name + '.svg';
    a.href = URL.createObjectURL(new Blob([planSVG(doc.shapes)], { type: 'image/svg+xml' }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}
