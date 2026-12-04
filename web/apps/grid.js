// Pixel (indexed sprite sheets) and Map (tile maps that use a Pixel sheet).
// Both share one grid editor; Map reads its tiles live from the open sheet.
import { selectionTools } from '../pixel-selection.js';
import { stampText } from '../pixel-font.js';
import { dab, flood } from '../pixeltools.js';
import { bindDrawingInput } from '../input.js';
import { fingerDraws } from '../kit/settings.js';
import { paletteMenu } from '../kit/palette.js';
import { deskMarkup } from '../desk.js';
import { artwork, palette, starter } from '../art.js';
import * as workspace from '../workspace.js';
import { download } from './util.js';
import { fitted } from '../kit/thumbnail.js';

const escape = s =>
  String(s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

const history = new WeakMap(); // doc -> { undo: [], redo: [] }
const editingLayers = new WeakMap(); // map doc -> layer index being painted
const pixelClip = { value: null };
let colour = 1,
  tile = 0,
  tool = 'Draw',
  cur = null; // { doc, px, ctx, main }

const badge = d => (d.dirty ? 'unsaved changes' : 'saved');
const $ = s => cur.main.querySelector(s);

// --- undo and redo -----------------------------------------------------------
// Entries are a Pixel sheet's cells (an array), a sheet's palette and cells, or
// one map layer's cells.
function stacks(d) {
  let h = history.get(d);
  if (!h) history.set(d, (h = { undo: [], redo: [] }));
  return h;
}
function pushUndo(d, entry) {
  const h = stacks(d);
  h.undo.push(entry);
  if (h.undo.length > 40) h.undo.shift();
  h.redo.length = 0;
}
function capture(d, entry) {
  if (Array.isArray(entry)) return d.cells.slice();
  if ('layer' in entry) return { layer: entry.layer, cells: mapLayers(d)[entry.layer].slice() };
  return { palette: d.palette, cells: d.cells.slice() };
}
/** Put an entry back. Returns true when the whole editor must be drawn again. */
function restore(d, entry) {
  d.dirty = true;
  if (Array.isArray(entry)) {
    d.cells = entry;
    return false;
  }
  if ('layer' in entry) {
    if (entry.layer === 0) d.cells = entry.cells;
    else d.overlays[entry.layer - 1] = entry.cells;
    editingLayers.set(d, entry.layer);
    return true;
  }
  d.cells = entry.cells;
  if (entry.palette) d.palette = entry.palette;
  else delete d.palette;
  return true;
}
function step(from, to) {
  const d = cur.doc,
    h = stacks(d),
    entry = h[from].pop();
  if (!entry) return;
  h[to].push(capture(d, entry));
  if (restore(d, entry) || !cur.px) editor();
  else paint();
}

export function tileCount(sheet) {
  const size = sheet.tileSize || 16;
  return Math.floor(sheet.w / size) * Math.floor(sheet.h / size);
}
function raster(d) {
  const c = document.createElement('canvas');
  c.width = d.w;
  c.height = d.h;
  const ctx = c.getContext('2d');
  d.cells.forEach((p, i) => {
    if (p >= 0) {
      ctx.fillStyle = (d.palette || palette)[p];
      ctx.fillRect(i % d.w, Math.floor(i / d.w), 1, 1);
    }
  });
  return c;
}
function mapLayers(doc) {
  return [doc.cells, ...(doc.overlays || [])];
}
const pixelSheets = () =>
  [...workspace.docs.values()].filter(v => v.kind === 'Pixel' && tileCount(v) > 0);

/** Draw a map's layers with its tileset onto a 2D context at one pixel per tile pixel. */
function drawMap(d, ctx) {
  const s = workspace.docs.get(d.sheet),
    img = raster(s),
    ts = s.tileSize || 16,
    cols = Math.floor(s.w / ts);
  for (const layer of mapLayers(d))
    layer.forEach((v, i) => {
      if (v >= 0)
        ctx.drawImage(
          img,
          (v % cols) * ts,
          Math.floor(v / cols) * ts,
          ts,
          ts,
          (i % d.w) * ts,
          Math.floor(i / d.w) * ts,
          ts,
          ts,
        );
    });
}

function paint() {
  const d = cur.doc,
    cv = $('.edit'),
    ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.imageSmoothingEnabled = false;
  if (cur.px) ctx.drawImage(raster(d), 0, 0);
  else drawMap(d, ctx);
}

function mapThumbnail(d) {
  const s = workspace.docs.get(d.sheet);
  if (!s) return null;
  const ts = s.tileSize || 16,
    c = document.createElement('canvas');
  c.width = d.w * ts;
  c.height = d.h * ts;
  drawMap(d, c.getContext('2d'));
  return fitted(c, { pixelated: true, background: '#2a2a2a', margin: 0 });
}

function newGridFile(kind, ctx) {
  const pixel = kind === 'Pixel',
    dialog = document.createElement('dialog');
  dialog.className = 'file-browser';
  dialog.innerHTML =
    '<form><h2></h2><label class="sheetlabel">Dimensions<select></select></label><label>Width <input type="number" min="1" max="256" required></label> <label>Height <input type="number" min="1" max="256" required></label><p class="file-status"></p><button type="button">Cancel</button> <button>Create</button></form>';
  const form = dialog.querySelector('form'),
    preset = form.querySelector('select'),
    [w, h] = form.querySelectorAll('input');
  form.querySelector('h2').textContent = pixel ? 'New pixel sheet' : 'New tile map';
  const choices = pixel
    ? [
        [64, 32],
        [16, 16],
        [32, 32],
        [64, 64],
        [128, 128],
        [256, 256],
      ]
    : [
        [16, 12],
        [16, 16],
        [32, 24],
        [64, 64],
      ];
  for (const [x, y] of choices) preset.add(new Option(x + ' × ' + y, x + ',' + y));
  preset.add(new Option('Custom', ''));
  preset.onchange = () => {
    if (preset.value) [w.value, h.value] = preset.value.split(',');
  };
  preset.onchange();
  w.oninput = h.oninput = () => {
    preset.value = '';
  };
  let sheets;
  if (!pixel) {
    const label = document.createElement('label');
    label.className = 'sheetlabel';
    label.textContent = 'Tileset file';
    sheets = document.createElement('select');
    label.append(sheets);
    form.querySelector('p').before(label);
    for (const sheet of pixelSheets()) sheets.add(new Option(sheet.name, sheet.id));
    if (!sheets.length) sheets.add(new Option('New starter tileset', ''));
    const currentSheet = ctx.current('Map')?.sheet;
    if ([...sheets.options].some(o => o.value === currentSheet)) sheets.value = currentSheet;
  }
  return new Promise(resolve => {
    form.onsubmit = e => {
      e.preventDefault();
      const d = ctx.create(kind);
      d.w = w.valueAsNumber;
      d.h = h.valueAsNumber;
      d.cells = Array(d.w * d.h).fill(-1);
      if (sheets && sheets.value) d.sheet = sheets.value;
      resolve(d);
      dialog.close();
    };
    form.querySelector('[type=button]').onclick = () => dialog.close();
    document.body.append(dialog);
    dialog.onclose = () => {
      dialog.remove();
      resolve(undefined);
    };
    dialog.showModal();
  });
}

function editor() {
  const { doc: d, px, ctx, main } = cur,
    ts = (px ? d : workspace.docs.get(d.sheet)).tileSize || 16,
    scale = px ? 1 : ts,
    notice = ctx.notice;
  const layer = editingLayers.get(d) || 0;
  const drawing = px ? d : { w: d.w, h: d.h, cells: mapLayers(d)[layer] };
  main.innerHTML = deskMarkup(d, px, ts);
  $('#panels').onclick = e => {
    const shown = document.body.classList.toggle('showpanels');
    e.currentTarget.setAttribute('aria-expanded', String(shown));
  };
  const surface = $('.surface');
  ctx.viewport?.($('.stage'), surface);
  surface.style.setProperty('--cols', px ? d.w / ts : d.w);
  surface.style.setProperty('--rows', px ? d.h / ts : d.h);
  const cv = $('.edit');
  cv.width = d.w * scale;
  cv.height = d.h * scale;
  surface.style.setProperty('--aspect', cv.width / cv.height);
  function commitPixels(edit) {
    const before = d.cells.slice();
    edit();
    if (before.some((v, i) => v !== d.cells[i])) {
      pushUndo(d, before);
      d.dirty = true;
      paint();
    }
  }
  const selection = px
    ? selectionTools(
        d,
        cv,
        $('#selection-tools'),
        d.palette || palette,
        pixelClip,
        commitPixels,
        notice,
      )
    : null;
  function selectTool(t) {
    tool = t;
    const labels = {
      Draw: px ? 'Pencil' : 'Stamp',
      Erase: 'Eraser',
      Brush: 'Brush',
      Pick: 'Pick',
      Fill: 'Fill',
      Select: 'Select',
      Text: 'Text',
    };
    $('#toolname').textContent = labels[t];
    for (const button of main.querySelectorAll('.rail button'))
      button.classList.toggle('active', button.textContent === labels[t]);
    if (px) {
      $('#selection-tools').hidden = t !== 'Select';
      $('#text-tools').hidden = t !== 'Text';
      if (t !== 'Select') selection.reset();
      $('#tip').hidden = t !== 'Brush';
      $('#sizelabel').hidden = !['Draw', 'Brush', 'Erase'].includes(t);
    }
  }
  for (const button of main.querySelectorAll('.rail button'))
    button.onclick = () => selectTool({ draw: 'Draw', erase: 'Erase' }[button.id] || button.id);
  selectTool(tool);
  if (px)
    $('#brushsize').oninput = e => ($('output[for=brushsize]').value = e.target.value + ' px');
  const side = $('aside');
  if (px) {
    const colours = d.palette || palette;
    colour = Math.min(colour, colours.length - 1);
    side.innerHTML =
      '<div class="inshead"><h3>Colour</h3><small>Indexed</small></div><div class="currentcolour"><i></i><div><strong></strong><small></small></div></div><h4>Palette</h4><div class="swatches">' +
      colours
        .map(
          (p, i) =>
            '<button aria-label="Colour ' +
            p +
            '" class="' +
            (colour === i ? 'picked' : '') +
            '" style="background:' +
            p +
            '"></button>',
        )
        .join('') +
      '</div>';
    side.insertAdjacentHTML(
      'beforeend',
      '<label class="sheetlabel">Mirror strokes<select id="mirror"><option>Off</option><option>Horizontal</option><option>Vertical</option><option>Both</option></select></label><label class="sheetlabel">Grid spacing<select id="spacing"><option value="0">Tile size</option>' +
        [1, 4, 8, 16, 24, 32, 64]
          .map(v => '<option value="' + v + '">' + v + ' px</option>')
          .join('') +
        '</select></label>',
    );
    side.querySelector('.swatches').before(
      paletteMenu(
        colours,
        (next, indices) => {
          pushUndo(d, { palette: d.palette, cells: d.cells.slice() });
          d.cells = d.cells.map(v => (v < 0 ? -1 : (indices[v] ?? 0)));
          d.palette = next;
          colour = indices[colour] ?? 0;
          d.dirty = true;
          editor();
        },
        { label: 'Sheet palette' },
      ),
    );
    const spacing = $('#spacing'),
      mirror = $('#mirror');
    mirror.value = localStorage.pixelMirror || 'Off';
    mirror.onchange = () => {
      localStorage.pixelMirror = mirror.value;
    };
    spacing.value = localStorage.pixelGridSize || '0';
    function gridSpacing() {
      const step = Number(spacing.value) || ts;
      surface.style.setProperty('--cols', d.w / step);
      surface.style.setProperty('--rows', d.h / step);
    }
    spacing.onchange = () => {
      localStorage.pixelGridSize = spacing.value;
      gridSpacing();
    };
    gridSpacing();
    function colourInfo() {
      $('.currentcolour i').style.background = colours[colour];
      $('.currentcolour strong').textContent = colours[colour];
      $('.currentcolour small').textContent =
        'Index ' + colour + ' · ' + colours.length + ' colours';
    }
    colourInfo();
    side.querySelectorAll('button').forEach(
      (b, i) =>
        (b.onclick = () => {
          colour = i;
          colourInfo();
          if (tool === 'Pick' || tool === 'Erase') selectTool('Draw');
          side.querySelector('.picked')?.classList.remove('picked');
          b.classList.add('picked');
        }),
    );
  } else {
    const s = workspace.docs.get(d.sheet),
      img = raster(s);
    side.innerHTML =
      '<h3>Tileset</h3><label class="sheetlabel">Source sheet <select id="sheets">' +
      pixelSheets()
        .map(v => '<option value="' + v.id + '">' + escape(v.name) + ' · ' + badge(v) + '</option>')
        .join('') +
      '</select></label><div class="tiles"></div><div class="tools"><button id="editSheet">Edit tileset ↗</button></div>';
    side.insertAdjacentHTML(
      'afterbegin',
      '<h3>Map layers</h3><label class="sheetlabel">Paint on<select id="map-layer"></select></label><button id="add-layer">+ Layer</button>',
    );
    const layers = mapLayers(d);
    layers.forEach((_, i) =>
      $('#map-layer').add(new Option('Layer ' + (i + 1) + (i === 0 ? ' · base' : ''), i)),
    );
    $('#map-layer').value = String(layer);
    $('#map-layer').onchange = e => {
      editingLayers.set(d, Number(e.target.value));
      editor();
    };
    $('#add-layer').disabled = layers.length >= 3;
    $('#add-layer').onclick = () => {
      (d.overlays ??= []).push(Array(d.w * d.h).fill(-1));
      editingLayers.set(d, layers.length);
      d.dirty = true;
      editor();
    };
    side
      .querySelector('.tiles')
      .before(Object.assign(document.createElement('label'), { className: 'tile-solid' }));
    const solid = side.querySelector('.tile-solid');
    solid.innerHTML = '<input type="checkbox"> <span></span>';
    const solidBox = solid.querySelector('input');
    function showSolid() {
      solid.querySelector('span').textContent = 'Tile ' + tile + ' is solid';
      solidBox.checked = (d.solidTiles || []).includes(tile);
    }
    solidBox.onchange = () => {
      d.solidTiles = (d.solidTiles || []).filter(i => i !== tile);
      if (solidBox.checked) d.solidTiles.push(tile);
      d.dirty = true;
      paint();
    };
    $('#sheets').value = s.id;
    $('#sheets').onchange = e => {
      const sheet = workspace.docs.get(e.target.value);
      if (
        layers.some(cells => cells.some(v => v >= tileCount(sheet))) ||
        (d.solidTiles || []).some(v => v >= tileCount(sheet))
      ) {
        e.target.value = d.sheet;
        notice('This sheet has too few tiles for the current map. Create a new map to use it.');
        return;
      }
      d.sheet = sheet.id;
      history.delete(d);
      d.dirty = true;
      editor();
    };
    $('#editSheet').onclick = () => ctx.open('Pixel', s);
    tile = Math.max(0, Math.min(tile, tileCount(s) - 1));
    showSolid();
    for (let i = 0; i < tileCount(s); i++) {
      const b = document.createElement('button'),
        c = document.createElement('canvas');
      c.width = c.height = ts;
      c.getContext('2d').drawImage(
        img,
        (i % Math.floor(s.w / ts)) * ts,
        Math.floor(i / Math.floor(s.w / ts)) * ts,
        ts,
        ts,
        0,
        0,
        ts,
        ts,
      );
      b.append(c, document.createTextNode(String(i)));
      b.ariaLabel = 'Tile ' + i;
      b.classList.toggle('picked', tile === i);
      b.onclick = () => {
        tile = i;
        showSolid();
        selectTool('Draw');
        side.querySelector('.picked')?.classList.remove('picked');
        b.classList.add('picked');
      };
      $('.tiles').append(b);
    }
  }
  let prev, snapshot;
  function stroke(e, first = false) {
    const r = cv.getBoundingClientRect(),
      x = Math.floor(((e.clientX - r.left) * d.w) / r.width),
      y = Math.floor(((e.clientY - r.top) * d.h) / r.height);
    if (x < 0 || y < 0 || x >= d.w || y >= d.h) {
      prev = null;
      return;
    }
    const [a, b] = prev || [x, y],
      n = Math.max(1, Math.abs(x - a), Math.abs(y - b)),
      value = tool === 'Erase' ? -1 : px ? colour : tile;
    if (tool === 'Pick') {
      if (first) {
        const index = d.cells[y * d.w + x];
        if (index >= 0) {
          side.querySelectorAll('.swatches button')[index].click();
          snapshot = undefined;
        } else notice('Transparent pixel');
      }
      return;
    }
    if (tool === 'Fill') {
      if (!first) return;
      flood(d, x, y, colour);
    } else {
      const size = px ? Number($('#brushsize').value) : 1,
        round = tool === 'Brush' && $('#tip').value === 'Round';
      const mirror = px ? $('#mirror').value : 'Off';
      for (let i = 1; i <= n; i++)
        dab(
          drawing,
          Math.round(a + ((x - a) * i) / n),
          Math.round(b + ((y - b) * i) / n),
          size,
          round,
          value,
          mirror,
        );
    }
    if (snapshot && snapshot.some((v, i) => v !== drawing.cells[i])) {
      pushUndo(d, px ? snapshot : { layer, cells: snapshot });
      snapshot = null;
      d.dirty = true;
    }
    prev = [x, y];
    paint();
  }
  bindDrawingInput(
    cv,
    fingerDraws,
    e => {
      if (tool === 'Select') {
        selection.begin(e);
        return;
      }
      if (tool === 'Text') {
        const text = $('#pixel-text').value;
        if (!text) {
          notice('Type your text in the toolbar, then tap the canvas.');
          return;
        }
        const r = cv.getBoundingClientRect(),
          x = Math.floor(((e.clientX - r.left) * d.w) / r.width),
          y = Math.floor(((e.clientY - r.top) * d.h) / r.height);
        if (x >= 0 && x < d.w && y >= 0 && y < d.h)
          commitPixels(() => stampText(d, text, x, y, colour));
        return;
      }
      prev = null;
      snapshot = drawing.cells.slice();
      stroke(e, true);
    },
    e => {
      if (tool === 'Select') selection.move(e);
      else if (snapshot !== undefined) stroke(e);
    },
    e => {
      if (tool === 'Select') selection.end(e);
      snapshot = undefined;
    },
  );
  paint();
}

function exportFile(d) {
  if (d.kind === 'Pixel') return download(d.name + '.png', raster(d).toDataURL());
  const sheet = workspace.docs.get(d.sheet);
  const json = {
    width: d.w,
    height: d.h,
    tileSize: sheet.tileSize || 16,
    tileset: sheet.name + '.png',
    cells: d.cells,
    layers: mapLayers(d),
    solidTiles: d.solidTiles || [],
  };
  download(d.name + '.json', JSON.stringify(json, null, 2), 'application/json');
}

function mount(main, doc, ctx) {
  if (cur?.doc !== doc) tool = 'Draw';
  cur = { doc, px: doc.kind === 'Pixel', ctx, main };
  editor();
  return {
    export: () => exportFile(doc),
    // The tileset picker names unsaved sheets, so a map is drawn again after saving.
    saved: () => cur.doc === doc && !cur.px && editor(),
    undo: () => cur.doc === doc && step('undo', 'redo'),
    redo: () => cur.doc === doc && step('redo', 'undo'),
    canUndo: () => !!history.get(doc)?.undo.length,
    canRedo: () => !!history.get(doc)?.redo.length,
  };
}

export const pixel = {
  kind: 'Pixel',
  blurb: 'Pixel art editor',
  icon: 'pixel',
  accent: '#d9644a',
  exportLabel: 'PNG',
  sample: true,
  create(sample) {
    return {
      name: sample ? 'Field tiles' : 'Untitled sheet',
      w: 64,
      h: 32,
      cells: sample ? starter() : Array(64 * 32).fill(-1),
    };
  },
  // The palette menu lists workspace palettes.
  prepare: () => workspace.loadKind('Palette'),
  newFile: ctx => newGridFile('Pixel', ctx),
  mount,
  thumbnail: d => fitted(raster(d), { pixelated: true, checker: true, background: '#2a2a2a' }),
  cover: canvas => artwork(canvas, false),
};

export const map = {
  kind: 'Map',
  blurb: 'Tile map editor',
  icon: 'map',
  accent: '#5b9a5d',
  exportLabel: 'JSON',
  sample: false,
  create() {
    return { name: 'Untitled map', w: 16, h: 12, cells: Array(16 * 12).fill(-1) };
  },
  // A map needs its tileset open, and the tileset picker lists every sheet.
  async prepare(doc, ctx) {
    await workspace.loadKind('Pixel');
    if (doc.sheet && !workspace.docs.has(doc.sheet)) {
      try {
        await workspace.load(doc.sheet);
      } catch {
        delete doc.sheet;
      }
    }
    if (!doc.sheet) {
      const preferred = ctx.current('Pixel');
      const sheet =
        (preferred && tileCount(preferred) > 0 && preferred) ||
        pixelSheets()[0] ||
        ctx.create('Pixel', true);
      doc.sheet = sheet.id;
    }
  },
  // Save an unsaved tileset together with the map that uses it.
  linked: doc => [workspace.docs.get(doc.sheet)].filter(Boolean),
  async newFile(ctx) {
    await workspace.loadKind('Pixel');
    return newGridFile('Map', ctx);
  },
  mount,
  thumbnail: mapThumbnail,
  cover: canvas => artwork(canvas, true),
};
