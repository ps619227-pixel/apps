import { railButton } from './desk.js';
import { bindDrawingInput } from './input.js';

const histories = new WeakMap();
export function artCover(canvas, vector) {
  canvas.width = 240;
  canvas.height = 94;
  const g = canvas.getContext('2d');
  g.fillStyle = vector ? '#394557' : '#c4b5a0';
  g.fillRect(0, 0, 240, 94);
  if (vector) {
    g.fillStyle = '#ebbb77';
    g.fillRect(48, 24, 50, 48);
    g.fillStyle = '#95b6b2';
    g.beginPath();
    g.arc(128, 47, 28, 0, 2 * Math.PI);
    g.fill();
    g.strokeStyle = '#eee7d3';
    g.strokeRect(101, 20, 54, 54);
    for (const x of [101, 155]) for (const y of [20, 74]) g.fillRect(x - 2, y - 2, 5, 5);
  } else {
    g.fillStyle = '#564f4b';
    g.fillRect(74, 29, 92, 46);
    g.fillRect(88, 22, 24, 10);
    for (const [r, c] of [
      [20, '#dfc6a7'],
      [15, '#313c41'],
      [8, '#719392'],
    ]) {
      g.beginPath();
      g.fillStyle = c;
      g.arc(124, 51, r, 0, Math.PI * 2);
      g.fill();
    }
  }
}
export function svgText(d) {
  const shapes = d.shapes.map(s =>
    s.type === 'Ellipse'
      ? `<ellipse cx="${s.x + s.w / 2}" cy="${s.y + s.h / 2}" rx="${s.w / 2}" ry="${s.h / 2}" fill="${s.fill}"/>`
      : `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="${s.fill}"/>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${d.w}" height="${d.h}" viewBox="0 0 ${d.w} ${d.h}">\n${shapes.join('\n')}\n</svg>`;
}
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not read this image. Try PNG or JPEG.'));
    image.src = src;
  });
}
export function openArtDesk(main, d, notice) {
  const photo = d.kind === 'Photo',
    tools = photo ? ['Brush', 'Eraser'] : ['Move', 'Rectangle', 'Ellipse'];
  let tool = photo ? 'Brush' : 'Rectangle',
    selected = -1,
    origin,
    original,
    previous,
    ready = true;
  const stack = histories.get(d) || [];
  histories.set(d, stack);
  main.innerHTML = `<div class="documentbar"><input id="name" aria-label="Document name" maxlength="80"><small id="dimensions"></small><span id="state" class="badge"></span><button id="undo">↶ Undo</button><button id="panels" aria-expanded="false">Properties</button></div>
  <div class="desk"><div class="rail" role="toolbar" aria-label="Drawing tools">${tools.map(t => railButton(t, t)).join('')}</div>
  <section class="workarea"><div class="options"><strong id="toolname"></strong><label class="finger"><input type="checkbox" id="finger"> Finger draws</label></div>
  <div class="stage"><div class="surface"><canvas class="edit smooth" aria-label="${d.kind} canvas"></canvas></div></div>
  <footer>${photo ? 'Photo' : 'Vector drawing'}</footer></section>
  <aside aria-label="Properties"><h3>${photo ? 'Brush' : 'Shape'}</h3><label class="property">Colour <input type="color" value="#417d83"></label>
  ${photo ? '<label class="property">Size <select id="size"><option>2</option><option selected>8</option><option>16</option><option>32</option></select></label><button id="import">Import image…</button><input type="file" accept="image/png,image/jpeg,image/webp" hidden><button id="rotate">Rotate 90° ↻</button>' : '<div class="shapeactions"><button id="duplicate">Duplicate</button><button id="forward">Forward</button><button id="backward">Backward</button></div><button id="remove">Delete selected</button>'}</aside></div>`;
  const q = s => main.querySelector(s),
    cv = q('canvas'),
    ctx = cv.getContext('2d'),
    colour = q('[type=color]');
  function dimensions() {
    cv.width = d.w;
    cv.height = d.h;
    q('.surface').style.setProperty('--aspect', d.w / d.h);
    q('#dimensions').textContent = d.w + ' × ' + d.h + ' px';
  }
  function status() {
    q('#state').textContent = d.dirty ? 'Unsaved' : 'Saved';
    q('#undo').disabled = !stack.length || !ready;
  }
  function remember() {
    stack.push(photo ? { image: d.image, w: d.w, h: d.h } : d.shapes.map(s => ({ ...s })));
    if (stack.length > (photo ? 5 : 30)) stack.shift();
  }
  function changed() {
    d.dirty = true;
    status();
  }
  function rasterChanged() {
    d.image = cv.toDataURL('image/png');
    changed();
  }
  function corners(s) {
    return [
      [s.x, s.y],
      [s.x + s.w, s.y],
      [s.x, s.y + s.h],
      [s.x + s.w, s.y + s.h],
    ];
  }
  function handleSize() {
    return (8 * d.w) / Math.max(1, cv.getBoundingClientRect().width);
  }
  function drawVector() {
    ctx.clearRect(0, 0, d.w, d.h);
    d.shapes.forEach(s => {
      ctx.fillStyle = s.fill;
      if (s.type === 'Rectangle') ctx.fillRect(s.x, s.y, s.w, s.h);
      else {
        ctx.beginPath();
        ctx.ellipse(s.x + s.w / 2, s.y + s.h / 2, s.w / 2, s.h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    const s = d.shapes[selected];
    if (s) {
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#555';
      ctx.strokeRect(s.x - 2, s.y - 2, s.w + 4, s.h + 4);
      ctx.restore();
    }
    if (s && tool === 'Move') {
      const size = handleSize();
      for (const [x, y] of corners(s)) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
        ctx.strokeStyle = '#444';
        ctx.strokeRect(x - size / 2, y - size / 2, size, size);
      }
    }
    q('#duplicate').disabled = q('#remove').disabled = !s;
    q('#backward').disabled = selected <= 0;
    q('#forward').disabled = !s || selected === d.shapes.length - 1;
  }
  async function restorePhoto() {
    ready = false;
    status();
    try {
      if (d.image) {
        const img = await loadImage(d.image);
        if (cv.isConnected) ctx.drawImage(img, 0, 0);
      }
      ready = true;
    } catch (e) {
      notice(e.message);
    }
    if (cv.isConnected) status();
  }
  function select(t) {
    tool = t;
    q('#toolname').textContent = t;
    tools.forEach(v => q('#' + v).classList.toggle('active', v === t));
    if (!photo) drawVector();
  }
  tools.forEach(t => (q('#' + t).onclick = () => select(t)));
  const finger = q('#finger');
  finger.checked = localStorage.fingerDraws === 'on';
  finger.onchange = () => {
    localStorage.fingerDraws = finger.checked ? 'on' : 'off';
  };
  q('#panels').onclick = e =>
    e.currentTarget.setAttribute(
      'aria-expanded',
      String(document.body.classList.toggle('showpanels')),
    );
  q('#name').value = d.name;
  q('#name').onchange = e => {
    d.name = e.target.value.trim() || d.name;
    e.target.value = d.name;
    changed();
  };
  function point(e) {
    const r = cv.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - r.left) * d.w) / r.width),
      y: Math.round(((e.clientY - r.top) * d.h) / r.height),
    };
  }
  function brush(p) {
    ctx.save();
    ctx.globalCompositeOperation = tool === 'Eraser' ? 'destination-out' : 'source-over';
    ctx.fillStyle = ctx.strokeStyle = colour.value;
    ctx.lineWidth = Number(q('#size').value);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(previous.x, previous.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    previous = p;
  }
  function hit(s, p) {
    const x = (p.x - s.x) / s.w,
      y = (p.y - s.y) / s.h;
    return s.type === 'Ellipse'
      ? (2 * x - 1) ** 2 + (2 * y - 1) ** 2 <= 1
      : x >= 0 && x <= 1 && y >= 0 && y <= 1;
  }
  let moved = false,
    anchor = null;
  function drag(e) {
    if (!origin) return;
    const p = point(e);
    if (photo) {
      brush(p);
      return;
    }
    const s = d.shapes[selected];
    if (!s) return;
    if (tool === 'Move') {
      if (p.x === origin.x && p.y === origin.y && !moved) return;
      if (!moved) {
        remember();
        moved = true;
      }
      if (anchor) {
        s.x = Math.min(anchor[0], p.x);
        s.y = Math.min(anchor[1], p.y);
        s.w = Math.max(1, Math.abs(anchor[0] - p.x));
        s.h = Math.max(1, Math.abs(anchor[1] - p.y));
      } else {
        s.x = original.x + p.x - origin.x;
        s.y = original.y + p.y - origin.y;
      }
    } else {
      s.x = Math.min(p.x, origin.x);
      s.y = Math.min(p.y, origin.y);
      s.w = Math.max(1, Math.abs(p.x - origin.x));
      s.h = Math.max(1, Math.abs(p.y - origin.y));
    }
    changed();
    drawVector();
  }
  bindDrawingInput(
    cv,
    () => finger.checked,
    e => {
      if (!ready) return;
      origin = point(e);
      moved = false;
      anchor = null;
      if (photo) {
        remember();
        previous = origin;
        brush(origin);
        return;
      }
      if (tool === 'Move') {
        if (selected >= 0) {
          const handles = corners(d.shapes[selected]);
          const idx = handles.findIndex(
            ([x, y]) => Math.hypot(x - origin.x, y - origin.y) <= handleSize(),
          );
          if (idx >= 0) {
            anchor = handles[3 - idx];
            return;
          }
        }
        selected = d.shapes.length - 1;
        while (selected >= 0 && !hit(d.shapes[selected], origin)) selected--;
        if (selected >= 0) {
          original = { ...d.shapes[selected] };
          colour.value = original.fill;
        }
      } else {
        remember();
        selected = d.shapes.push({ type: tool, ...origin, w: 1, h: 1, fill: colour.value }) - 1;
        changed();
      }
      drawVector();
    },
    drag,
    e => {
      if (!origin) return;
      if (e.type === 'pointerup') drag(e);
      if (photo) rasterChanged();
      origin = null;
    },
  );
  if (photo) {
    const file = q('[type=file]');
    q('#import').onclick = () => file.click();
    file.onchange = async () => {
      const input = file.files[0];
      if (!input || !ready) return;
      const url = URL.createObjectURL(input);
      ready = false;
      try {
        const img = await loadImage(url);
        if (!cv.isConnected) return;
        const ratio = Math.min(1, 1280 / Math.max(img.width, img.height));
        remember();
        d.w = Math.max(1, Math.round(img.width * ratio));
        d.h = Math.max(1, Math.round(img.height * ratio));
        dimensions();
        ctx.drawImage(img, 0, 0, d.w, d.h);
        rasterChanged();
        if (ratio < 1) notice('Image fitted to 1280 px on its longest edge.');
      } catch (e) {
        notice(e.message);
      } finally {
        URL.revokeObjectURL(url);
        file.value = '';
        ready = true;
        if (cv.isConnected) status();
      }
    };
    q('#rotate').onclick = () => {
      if (!ready) return;
      const copy = document.createElement('canvas');
      copy.width = d.w;
      copy.height = d.h;
      copy.getContext('2d').drawImage(cv, 0, 0);
      remember();
      [d.w, d.h] = [d.h, d.w];
      dimensions();
      ctx.save();
      ctx.translate(d.w, 0);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(copy, 0, 0);
      ctx.restore();
      rasterChanged();
    };
  } else {
    q('#duplicate').onclick = () => {
      const shape = d.shapes[selected];
      if (!shape) return;
      remember();
      d.shapes.splice(selected + 1, 0, { ...shape, x: shape.x + 8, y: shape.y + 8 });
      selected++;
      select('Move');
      changed();
    };
    for (const [button, offset] of [
      ['forward', 1],
      ['backward', -1],
    ]) {
      q('#' + button).onclick = () => {
        const target = selected + offset;
        if (selected < 0 || target < 0 || target >= d.shapes.length) return;
        remember();
        const [shape] = d.shapes.splice(selected, 1);
        d.shapes.splice(target, 0, shape);
        selected = target;
        changed();
        drawVector();
      };
    }
    colour.oninput = () => {
      if (selected >= 0) {
        remember();
        d.shapes[selected].fill = colour.value;
        changed();
        drawVector();
      }
    };
    q('#remove').onclick = () => {
      if (selected >= 0) {
        remember();
        d.shapes.splice(selected, 1);
        selected = -1;
        changed();
        drawVector();
      }
    };
  }
  q('#undo').onclick = () => {
    if (!stack.length || !ready) return;
    const state = stack.pop();
    if (photo) {
      Object.assign(d, state);
      dimensions();
      restorePhoto();
    } else {
      d.shapes = state;
      selected = -1;
      drawVector();
    }
    changed();
  };
  document.querySelector('#export').onclick = () => {
    if (!ready) return;
    const a = document.createElement('a');
    a.download = d.name + (photo ? '.png' : '.svg');
    a.href = photo
      ? cv.toDataURL()
      : URL.createObjectURL(new Blob([svgText(d)], { type: 'image/svg+xml' }));
    a.click();
    if (!photo) setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  dimensions();
  select(tool);
  if (photo) restorePhoto();
  else drawVector();
  status();
}
