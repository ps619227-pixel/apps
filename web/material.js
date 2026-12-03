import { cablePath, socket, dragNode } from './node-controls.js';
import { palette } from './art.js';
import { addNode, catalog, compatible, renderNodes, upgradeGraph } from './material-graph.js';
import { palettes, hexColour } from './material-colours.js';

const icons = {
  Voronoi: [0, 0],
  Stripes: [1, 0],
  Checker: [2, 0],
  Gradient: [3, 0],
  'Solid colour': [0, 1],
  Blend: [0, 2],
  Texture: [0, 3],
  Variations: [0, 3],
};
const selectedIds = new WeakMap();
function preview(cv, cells, width, stride) {
  cv.width = cv.height = width;
  const ctx = cv.getContext('2d'),
    image = ctx.createImageData(width, width);
  for (let i = 0; i < width * width; i++) {
    const j = 3 * (Math.floor(i / width) * stride + (i % width));
    for (let k = 0; k < 3; k++) image.data[4 * i + k] = Math.round(255 * cells[j + k]);
    image.data[4 * i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}
export function materialCover(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = 240;
  canvas.height = 94;
  for (let y = 0; y < 94; y += 5)
    for (let x = 0; x < 240; x += 5) {
      ctx.fillStyle = x % 20 < 10 !== y % 20 < 10 ? palette[8] : palette[10];
      ctx.fillRect(x, y, 5, 5);
    }
}
export function showMaterial(main, doc, send, notice) {
  const graph = doc.graph;
  upgradeGraph(graph);
  let selected = selectedIds.get(doc) || null,
    wire = null,
    cable = null,
    pending = false,
    revision = 0;
  const results = new Map();
  main.innerHTML = `<div class="documentbar"><input id="name" aria-label="Material name" maxlength="80"><small class="render-status" role="status"></small><span class="badge" id="state"></span><button class="node-library">+ Nodes</button></div>
    <div class="materialdesk node-desk"><div class="graph-scroll"><div class="graph-board freegraph" aria-label="Material nodes"><svg class="graph-wires" aria-hidden="true"></svg></div></div>
    <section class="recipe"><h4 class="node-heading"></h4><div class="node-fields"></div></section></div>`;
  const q = s => main.querySelector(s),
    board = q('.graph-board'),
    fields = q('.node-fields'),
    cards = new Map();
  const find = id => graph.nodes.find(n => n.id === id);
  const label = n => n.type + ' · ' + n.id;
  function dirty() {
    doc.dirty = true;
    q('#state').textContent = 'Unsaved';
  }
  q('#state').textContent = doc.dirty ? 'Unsaved' : 'Saved';
  q('#name').value = doc.name;
  q('#name').onchange = e => {
    doc.name = e.target.value.trim() || doc.name;
    e.target.value = doc.name;
    dirty();
  };
  function choose(id) {
    cable = null;
    selected = id;
    selectedIds.set(doc, id);
    wire = null;
    inspector();
    draw(false);
  }
  q('.node-library').onclick = () => choose(null);
  board.style.minWidth = Math.max(1200, ...graph.nodes.map(n => n.x + 128)) + 'px';
  board.style.minHeight = Math.max(720, ...graph.nodes.map(n => n.y + 106)) + 'px';
  board.onclick = e => {
    const path = e.target.closest('[data-input]');
    if (path) {
      choose(Number(path.dataset.node));
      cable = Number(path.dataset.input);
      inspector();
      draw(false);
    } else if (!e.target.closest('.graph-node')) choose(null);
  };
  function draw(previews = true) {
    if (previews) scheduleRender();
    const paths = [];
    for (const n of graph.nodes) {
      const card = cards.get(n.id);
      card.style.left = n.x + 'px';
      card.style.top = n.y + 'px';
      card.classList.toggle('chosen', selected === n.id || wire === n.id);
      n.inputs.forEach((id, i) => {
        const src = find(id);
        if (!src) return;
        const x = src.x + 128,
          y = src.y + 53,
          end = n.y + (106 * (i + 1)) / (n.inputs.length + 1);
        const d = cablePath(x, y, n.x, end);
        paths.push(
          '<path class="' +
            (selected === n.id && cable === i ? 'chosen-cable' : '') +
            '" d="' +
            d +
            '"/><path class="cable-hit" data-node="' +
            n.id +
            '" data-input="' +
            i +
            '" d="' +
            d +
            '"/>',
        );
      });
    }
    q('.graph-wires').innerHTML = paths.join('');
    outputControls();
  }
  function outputControls() {
    const ready = !pending && results.get(selected)?.connected;
    for (const b of fields.querySelectorAll('.output-action')) b.disabled = !ready;
  }
  function scheduleRender() {
    const token = ++revision,
      status = q('.render-status');
    pending = true;
    status.textContent = 'Rendering…';
    outputControls();
    const work = renderNodes(graph, results);
    function slice() {
      if (token !== revision || !board.isConnected) return;
      const until = performance.now() + 10;
      do {
        const { value: n, done } = work.next();
        if (done) {
          pending = false;
          status.textContent = graph.nodes.length ? 'Render complete' : '';
          outputControls();
          return;
        }
        const width = n.type === 'Variations' ? graph.size * 2 : graph.size;
        preview(
          cards.get(n.id).querySelector('canvas'),
          results.get(n.id).cells,
          width,
          graph.size * 2,
        );
      } while (performance.now() < until);
      requestAnimationFrame(slice);
    }
    requestAnimationFrame(() => requestAnimationFrame(slice));
  }
  function connect(target, index, id) {
    if (id !== null && !compatible(graph, find(id), target)) {
      notice('Choose a compatible input outside this node’s upstream chain.');
      return;
    }
    target.inputs[index] = id;
    delete target.legacyTint;
    dirty();
    choose(target.id);
    draw();
  }
  function cardFor(n) {
    const card = document.createElement('div');
    card.className = 'graph-node';
    card.dataset.category = catalog[n.type].group;
    cards.set(n.id, card);
    const face = document.createElement('button');
    face.className = 'node-face';
    face.innerHTML = '<strong></strong><canvas></canvas>';
    face.querySelector('strong').textContent = label(n);
    face.onclick = () => choose(n.id);
    card.append(face);
    dragNode(face, board, n, 128, 106, () => {
      dirty();
      draw(false);
    });
    if (catalog[n.type].group !== 'Outputs')
      socket(card, 'out', 50, 'Connect ' + label(n), () => {
        wire = n.id;
        draw(false);
        notice('Tap an input socket to connect.');
      });
    n.inputs.forEach((_, i) =>
      socket(
        card,
        'in',
        (100 * (i + 1)) / (n.inputs.length + 1),
        'Connect input ' + catalog[n.type].inputs[i],
        () => (wire ? connect(n, i, wire) : choose(n.id)),
      ),
    );
    board.append(card);
  }
  function spawn(type, event) {
    if (graph.nodes.length >= 96) {
      notice('A material can contain up to 96 nodes.');
      return;
    }
    const box = board.getBoundingClientRect(),
      scroll = q('.graph-scroll');
    const x = event
      ? event.clientX - box.left - 64
      : scroll.scrollLeft + 30 + (graph.nodes.length % 3) * 42;
    const y = event
      ? event.clientY - box.top - 53
      : scroll.scrollTop + 30 + (graph.nodes.length % 5) * 38;
    const n = addNode(
      graph,
      type,
      Math.round(Math.max(0, Math.min(board.clientWidth - 128, x))),
      Math.round(Math.max(0, Math.min(board.clientHeight - 106, y))),
    );
    cardFor(n);
    dirty();
    choose(n.id);
    draw();
  }
  function stepper(n, key, [, min, max, title]) {
    const group = document.createElement('div');
    group.className = 'node-stepper';
    group.innerHTML =
      '<label>' +
      title +
      '<input type="number" inputmode="numeric"></label><button>−</button><button>+</button>';
    const input = group.querySelector('input'),
      [minus, plus] = group.querySelectorAll('button');
    input.min = min;
    input.max = max;
    input.value = n.params[key];
    function sync() {
      input.value = n.params[key];
      minus.disabled = n.params[key] === min;
      plus.disabled = n.params[key] === max;
    }
    function set(v) {
      n.params[key] = Math.min(max, Math.max(min, v));
      sync();
      dirty();
      draw();
    }
    minus.onclick = () => set(n.params[key] - 1);
    plus.onclick = () => set(n.params[key] + 1);
    minus.ariaLabel = 'Decrease ' + title;
    plus.ariaLabel = 'Increase ' + title;
    input.oninput = () => {
      if (input.value !== '' && input.validity.valid) set(input.valueAsNumber);
    };
    input.onblur = sync;
    sync();
    fields.append(group);
  }
  function menu(title, items, value, change) {
    const l = document.createElement('label');
    l.className = 'sheetlabel';
    l.textContent = title;
    const s = document.createElement('select');
    items.forEach(([text, id]) => s.add(new Option(text, id)));
    s.value = value;
    s.onchange = () => change(s.value);
    l.append(s);
    fields.append(l);
  }
  function inspector() {
    const n = find(selected);
    fields.replaceChildren();
    q('.node-heading').textContent = n ? label(n) : 'Node palette';
    if (!n) {
      menu(
        'Material palette',
        Object.keys(palettes).map(key => [key, key]),
        graph.palette,
        v => {
          graph.palette = v;
          dirty();
          draw();
        },
      );
      menu(
        'Tile size',
        [16, 32, 48, 64].map(v => [v + ' × ' + v, v]),
        graph.size,
        v => {
          graph.size = Number(v);
          dirty();
          draw();
        },
      );
      for (const category of ['Generators', 'Processing', 'Outputs']) {
        const group = document.createElement('fieldset'),
          legend = document.createElement('legend');
        legend.textContent = category;
        group.append(legend);
        for (const [type, spec] of Object.entries(catalog)) {
          if (spec.group !== category) continue;
          const b = document.createElement('button');
          b.className = 'palette-node';
          b.textContent = type;
          b.dataset.category = category;
          if (icons[type]) {
            const [col, row] = icons[type],
              icon = document.createElement('i');
            icon.className = 'node-icon';
            icon.style.backgroundPosition = -24 * col + 'px ' + -24 * row + 'px';
            b.prepend(icon);
          }
          let start,
            dragged = false;
          b.onpointerdown = e => {
            if (e.button !== 0 || start) return;
            dragged = false;
            start = [e.pointerId, e.clientX, e.clientY];
            b.setPointerCapture(e.pointerId);
          };
          b.onpointermove = e => {
            if (
              start &&
              e.pointerId === start[0] &&
              Math.hypot(e.clientX - start[1], e.clientY - start[2]) > 6
            ) {
              dragged = true;
              board.classList.add('drop-ready');
            }
          };
          b.onpointerup = e => {
            if (!start || start[0] !== e.pointerId) return;
            start = null;
            board.classList.remove('drop-ready');
            if (
              dragged &&
              document.elementFromPoint(e.clientX, e.clientY)?.closest('.graph-board') === board
            )
              spawn(type, e);
          };
          b.onpointercancel = () => {
            start = null;
            dragged = true;
            board.classList.remove('drop-ready');
          };
          b.onclick = () => {
            if (!dragged) spawn(type);
            dragged = false;
          };
          group.append(b);
        }
        fields.append(group);
      }
      return;
    }
    const spec = catalog[n.type];
    if (cable !== null && n.inputs[cable] != null) {
      const b = document.createElement('button');
      b.textContent = 'Disconnect ' + spec.inputs[cable];
      b.onclick = () => connect(n, cable, null);
      fields.append(b);
    }
    n.inputs.forEach((id, i) =>
      menu(
        spec.inputs[i],
        [
          ['Disconnected', ''],
          ...graph.nodes.filter(src => compatible(graph, src, n)).map(src => [label(src), src.id]),
        ],
        id ?? '',
        v => connect(n, i, v ? Number(v) : null),
      ),
    );
    for (const [k, range] of Object.entries(spec.params || {})) {
      const [, choices, , title] = range;
      function set(value) {
        n.params[k] = value;
        dirty();
        inspector();
        draw();
      }
      if (Array.isArray(choices)) {
        menu(
          title,
          choices.map(v => [v, v]),
          n.params[k],
          set,
        );
        continue;
      }
      if (choices !== null) {
        stepper(n, k, range);
        continue;
      }
      const group = document.createElement('fieldset'),
        legend = document.createElement('legend');
      legend.textContent = title;
      group.append(legend);
      const picker = document.createElement('input');
      picker.type = 'color';
      picker.value = n.params[k];
      picker.ariaLabel = title;
      picker.onchange = () => set(picker.value);
      group.append(picker);
      const grid = document.createElement('div');
      grid.className = 'swatches';
      for (const c of palettes[graph.palette] || []) {
        const b = document.createElement('button');
        b.ariaLabel = title + ' ' + c;
        b.title = c;
        b.style.background = c;
        b.classList.toggle('picked', n.params[k] === c);
        b.onclick = () => set(c);
        grid.append(b);
      }
      group.append(grid);
      fields.append(group);
    }
    if (spec.group === 'Outputs') {
      function action(title, callback) {
        const b = document.createElement('button');
        b.className = 'output-action';
        b.textContent = title;
        b.onclick = callback;
        fields.append(b);
      }
      const canvas = cards.get(n.id).querySelector('canvas');
      action('Download PNG', () => {
        const a = document.createElement('a');
        a.download = doc.name + '.png';
        a.href = canvas.toDataURL();
        a.click();
      });
      action('Create Pixel sheet ↗', () => {
        const colours = [...(palettes[graph.palette] || [])],
          indices = new Map(colours.map((c, i) => [c, i]));
        const width = canvas.width,
          cells = [],
          source = results.get(n.id).cells;
        for (let i = 0; i < width * width; i++) {
          const j = 3 * (Math.floor(i / width) * graph.size * 2 + (i % width)),
            hex = hexColour(source[j], source[j + 1], source[j + 2]);
          if (!indices.has(hex)) {
            if (colours.length === 256) {
              notice(
                'Pixel sheets hold 256 colours. Download PNG for full RGB, or choose a material palette.',
              );
              return;
            }
            indices.set(hex, colours.length);
            colours.push(hex);
          }
          cells.push(indices.get(hex));
        }
        send(doc.name, cells, graph.size, width, colours);
      });
    }
    const remove = document.createElement('button');
    remove.className = 'remove-node';
    remove.textContent = 'Remove node';
    remove.onclick = () => {
      graph.nodes = graph.nodes.filter(v => v !== n);
      for (const v of graph.nodes) v.inputs = v.inputs.map(id => (id === n.id ? null : id));
      cards.get(n.id).remove();
      cards.delete(n.id);
      results.delete(n.id);
      dirty();
      choose(null);
      draw();
    };
    fields.append(remove);
  }
  graph.nodes.forEach(cardFor);
  inspector();
  draw();
}
