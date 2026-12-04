import { DEFAULT, paletteMenu } from './kit/palette.js';
import { fingerDraws } from './kit/settings.js';
import { icon } from './kit/icons.js';
import { bindDrawingInput } from './input.js';

const size = 16;
const key = (x, y, z) => x + size * y + size * size * z;
const coords = id => [id % size, Math.floor(id / size) % size, Math.floor(id / (size * size))];
const inside = p => p.every(n => Number.isInteger(n) && n >= 0 && n < size);

export function apple() {
  const cubes = {};
  for (let z = 0; z < 8; z++) {
    const r = [2.6, 3.6, 4.2, 4.6, 4.6, 4.3, 3.9, 3.2][z];
    for (let y = 3; y <= 12; y++)
      for (let x = 3; x <= 12; x++) {
        if (Math.hypot(x - 7.5, y - 7.5) > r) continue;
        cubes[key(x, y, z)] = x === 10 && y >= 8 && z >= 5 ? 29 : 8;
      }
  }
  for (let z = 8; z <= 10; z++) cubes[key(8, 8, z)] = 5;
  for (const [x, y, z] of [
    [7, 8, 9],
    [6, 8, 9],
    [5, 8, 10],
    [6, 8, 10],
    [6, 7, 10],
  ])
    cubes[key(x, y, z)] = 12;
  return cubes;
}
function rotate(x, y, turn) {
  for (let i = 0; i < turn; i++) [x, y] = [15 - y, x];
  return [x, y];
}
const project = (u, v, z) => [(u - v) * 10, (u + v) * 5 - z * 10];
const points = corners => corners.map(p => project(...p).join(',')).join(' ');
// Each colour in three lights: top, left and right faces.
const shadeCache = new Map();
function shadesFor(colours) {
  const key = colours.join();
  if (!shadeCache.has(key))
    shadeCache.set(
      key,
      colours.map(c =>
        [1, 0.81, 0.65].map(
          light =>
            'rgb(' +
            [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * light)).join(',') +
            ')',
        ),
      ),
    );
  return shadeCache.get(key);
}

export function scene(cubes, turn = 0, grid = true, colours = DEFAULT) {
  const shades = shadesFor(colours);
  const floor = [],
    faces = [],
    sorted = [];
  for (let x = 0; x < size; x++)
    for (let y = 0; y < size; y++) {
      const [u, v] = rotate(x, y, turn);
      floor.push(
        '<polygon data-ground="' +
          key(x, y, 0) +
          '" points="' +
          points([
            [u, v, 0],
            [u + 1, v, 0],
            [u + 1, v + 1, 0],
            [u, v + 1, 0],
          ]) +
          '"/>',
      );
    }
  for (const [id, c] of Object.entries(cubes)) {
    const [x, y, z] = coords(Number(id)),
      [u, v] = rotate(x, y, turn);
    sorted.push({ id, c, u, v, z });
  }
  sorted.sort((a, b) => a.u + a.v + a.z - (b.u + b.v + b.z));
  for (const { id, c, u, v, z } of sorted) {
    function face(du, dv, dz, corners, side) {
      const [x, y] = rotate(u + du, v + dv, (4 - turn) % 4),
        adj = [x, y, z + dz],
        next = inside(adj) ? key(...adj) : -1;
      if (next !== -1 && Object.hasOwn(cubes, next)) return;
      const fill = (shades[c] || shades[0])[side];
      faces.push(
        '<polygon data-cube="' +
          id +
          '" data-next="' +
          next +
          '" fill="' +
          fill +
          '" stroke="' +
          fill +
          '" points="' +
          points(corners) +
          '"/>',
      );
    }
    face(
      1,
      0,
      0,
      [
        [u + 1, v, z],
        [u + 1, v + 1, z],
        [u + 1, v + 1, z + 1],
        [u + 1, v, z + 1],
      ],
      1,
    );
    face(
      0,
      1,
      0,
      [
        [u, v + 1, z],
        [u + 1, v + 1, z],
        [u + 1, v + 1, z + 1],
        [u, v + 1, z + 1],
      ],
      2,
    );
    face(
      0,
      0,
      1,
      [
        [u, v, z + 1],
        [u + 1, v, z + 1],
        [u + 1, v + 1, z + 1],
        [u, v + 1, z + 1],
      ],
      0,
    );
  }
  return (
    '<g class="vox-ground" stroke-width="' +
    (grid ? 0.4 : 0) +
    '">' +
    floor.join('') +
    '</g><g stroke-width=".18" stroke-linejoin="round">' +
    faces.join('') +
    '</g>'
  );
}

// MagicaVoxel v150 stores palette indices from 1 and uses Z for height.
export function voxFile(cubes, colours = DEFAULT) {
  const items = Object.entries(cubes),
    bytes = new Uint8Array(8 + 12 + 24 + 16 + items.length * 4 + 1036);
  const view = new DataView(bytes.buffer);
  let at = 0;
  function tag(s) {
    for (const char of s) bytes[at++] = char.charCodeAt(0);
  }
  function int(n) {
    view.setUint32(at, n, true);
    at += 4;
  }
  function chunk(name, length, children = 0) {
    tag(name);
    int(length);
    int(children);
  }
  tag('VOX ');
  int(150);
  chunk('MAIN', 0, bytes.length - 20);
  chunk('SIZE', 12);
  int(size);
  int(size);
  int(size);
  chunk('XYZI', 4 + 4 * items.length);
  int(items.length);
  for (const [id, c] of items) {
    bytes.set([...coords(Number(id)), c + 1], at);
    at += 4;
  }
  chunk('RGBA', 1024);
  for (const hex of colours.slice(0, 255)) {
    bytes.set([...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), 255], at);
    at += 4;
  }
  return bytes;
}
/** A standalone SVG of a model, for file thumbnails. */
export function voxelSVG(cubes, colours = DEFAULT) {
  let top = -20;
  for (const id of Object.keys(cubes)) {
    const [x, y, z] = coords(Number(id));
    top = Math.min(top, (x + y) * 5 - (z + 1) * 10 - 12);
  }
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="344" height="' +
    (172 - top) +
    '" viewBox="-172 ' +
    top +
    ' 344 ' +
    (172 - top) +
    '"><style>.vox-ground{fill:#444a4e;stroke:#657175}</style>' +
    scene(cubes, 0, false, colours) +
    '</svg>'
  );
}

const sessions = new WeakMap();
export function voxelDesk(main, doc, notice) {
  let ui = sessions.get(doc);
  if (!ui) {
    ui = { tool: 'Add', colour: 8, turn: 0, grid: true, undo: [], redo: [] };
    sessions.set(doc, ui);
  }
  main.innerHTML =
    '<div class="vox-layout"><div class="vox-work"><div class="vox-tools" role="toolbar" aria-label="Voxel tools"></div><svg class="vox-stage" viewBox="-172 -70 344 240" aria-label="Voxel model"></svg><div class="vox-camera"><button aria-label="Rotate left" class="flip">' +
    icon('rotate') +
    '</button><span>Rotate</span><button aria-label="Rotate right">' +
    icon('rotate') +
    '</button><small class="vox-count"></small><small>16 × 16 × 16</small></div></div><section class="vox-inspector"><h3>Colour</h3><div class="swatches"></div><p class="vox-tip"></p><label><input type="checkbox" class="vox-grid"> Show grid</label></section></div>';
  const q = s => main.querySelector(s),
    stage = q('.vox-stage');
  function dirty() {
    doc.dirty = true;
  }
  function render() {
    const ids = Object.keys(doc.cubes);
    let top = -20;
    for (const id of ids) {
      const [x, y, z] = coords(Number(id)),
        [u, v] = rotate(x, y, ui.turn);
      top = Math.min(top, (u + v) * 5 - (z + 1) * 10 - 12);
    }
    stage.setAttribute('viewBox', '-172 ' + top + ' 344 ' + (172 - top));
    stage.innerHTML = scene(doc.cubes, ui.turn, ui.grid, colours);
    q('.vox-count').textContent = ids.length + ' cubes';
  }
  function apply(id, value) {
    if (value === undefined) delete doc.cubes[id];
    else doc.cubes[id] = value;
    dirty();
    render();
  }
  const hints = {
    Add: 'Tap a floor square or a cube face to add a cube.',
    Paint: 'Tap a cube to apply the selected colour.',
    Erase: 'Tap a cube to remove it.',
    Pick: 'Tap a cube to pick its colour.',
  };
  function controls() {
    for (const b of q('.vox-tools').children)
      b.setAttribute('aria-pressed', String(b.textContent === ui.tool));
    for (const [i, b] of [...q('.swatches').children].entries())
      b.classList.toggle('picked', i === ui.colour);
    q('.vox-tip').textContent = hints[ui.tool];
  }
  for (const t of Object.keys(hints)) {
    const b = document.createElement('button');
    b.textContent = t;
    const key = { Add: 'a', Paint: 'b', Erase: 'e', Pick: 'i' }[t];
    b.dataset.key = key;
    b.title = t + ' (' + key.toUpperCase() + ')';
    b.onclick = () => {
      ui.tool = t;
      controls();
    };
    q('.vox-tools').append(b);
  }
  const colours = doc.palette || DEFAULT;
  ui.colour = Math.min(ui.colour, colours.length - 1);
  q('.swatches').before(
    paletteMenu(
      colours,
      (next, indices) => {
        for (const id of Object.keys(doc.cubes)) doc.cubes[id] = indices[doc.cubes[id]] ?? 0;
        doc.palette = next;
        ui.colour = indices[ui.colour] ?? 0;
        // Earlier undo steps refer to the old colours.
        ui.undo.length = ui.redo.length = 0;
        dirty();
        voxelDesk(main, doc, notice);
      },
      { max: 32 },
    ),
  );
  colours.forEach((c, i) => {
    const b = document.createElement('button');
    b.style.background = c;
    b.ariaLabel = 'Colour ' + c;
    b.title = c;
    b.onclick = () => {
      ui.colour = i;
      controls();
    };
    q('.swatches').append(b);
  });
  let hit, start;
  bindDrawingInput(
    stage,
    fingerDraws,
    e => {
      hit = e.target.closest('polygon');
      start = [e.clientX, e.clientY];
    },
    () => {},
    e => {
      if (
        !hit ||
        e.type !== 'pointerup' ||
        Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 9
      )
        return;
      const cube = hit.dataset.cube;
      if (ui.tool !== 'Add' && cube === undefined) return;
      if (ui.tool === 'Pick') {
        ui.colour = doc.cubes[cube];
        ui.tool = 'Paint';
        controls();
        return;
      }
      const id = ui.tool === 'Add' ? Number(hit.dataset.ground ?? hit.dataset.next) : Number(cube);
      if (id < 0) {
        notice('The model reaches the edge of the grid.');
        return;
      }
      const prior = doc.cubes[id],
        value = ui.tool === 'Erase' ? undefined : ui.colour;
      if (prior === value || (ui.tool === 'Add' && prior !== undefined)) return;
      ui.undo.push({ id, prior, value });
      if (ui.undo.length > 200) ui.undo.shift();
      ui.redo.length = 0;
      apply(id, value);
    },
  );
  function undo() {
    const change = ui.undo.pop();
    if (!change) return;
    ui.redo.push(change);
    apply(change.id, change.prior);
  }
  function redo() {
    const change = ui.redo.pop();
    if (!change) return;
    ui.undo.push(change);
    apply(change.id, change.value);
  }
  q('.vox-camera')
    .querySelectorAll('button')
    .forEach(
      (b, i) =>
        (b.onclick = () => {
          ui.turn = (ui.turn + (i ? 1 : 3)) % 4;
          render();
        }),
    );
  const grid = q('.vox-grid');
  grid.checked = ui.grid;
  grid.onchange = () => {
    ui.grid = grid.checked;
    render();
  };
  controls();
  render();
  const exportFile = () => {
    const a = document.createElement('a');
    a.download = doc.name + '.vox';
    a.href = URL.createObjectURL(
      new Blob([voxFile(doc.cubes, doc.palette || DEFAULT)], { type: 'application/octet-stream' }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return {
    export: exportFile,
    undo,
    redo,
    canUndo: () => ui.undo.length > 0,
    canRedo: () => ui.redo.length > 0,
  };
}
