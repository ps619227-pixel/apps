import { selectionTools } from './pixel-selection.js';
import { paletteDesk, colourMap } from './palette.js';
import { stampText } from './pixel-font.js';
import { palettes } from './material-colours.js';
import { cube } from './model-mesh.js';
import { audioDesk } from './audio.js';
import { newPatch } from './audio-engine.js';
import { voxelDesk, apple, scene as voxelScene } from './voxel.js';
import { cadDesk, samplePlan } from './cad.js';
import { demo as pythonDemo } from './python-sample.js';
import { newSheets } from './sheet-calc.js';
import { spreadsheetDesk } from './spreadsheet.js';
import { newGraph } from './material-graph.js';
import { dab, flood } from './pixeltools.js';
import { openArtDesk, artCover } from './artdesk.js';
import { bindDrawingInput } from './input.js';
import { showMaterial, materialCover } from './material.js';
import { deskMarkup } from './desk.js';
import { artwork, palette, starter } from './art.js';
const $ = s => document.querySelector(s),
  main = $('#main'),
  docs = new Map(),
  current = {},
  history = new Map();
let view = 'Home',
  lastId = localStorage.lastDoc,
  colour = 1,
  tile = 0,
  tool = 'Draw',
  busy = false,
  timer;
const escape = s =>
  String(s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
function id() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}
const pixelClip = { value: null };
const fileIcons = {
  Palette: '▦',
  Pixel: '▦',
  Map: '▧',
  Material: '◈',
  Photo: '▣',
  Vector: '◇',
  Markdown: '¶',
  Spreadsheet: 'Σ',
  Code: '{}',
  CAD: '∠',
  Voxel: '▥',
  Audio: '♫',
  Model: '⬡',
};
const active = () => docs.get(current[view]);
const badge = d => (d.dirty ? 'LIVE*' : 'LIVE');
function notice(text) {
  $('#msg').textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => ($('#msg').textContent = ''), 5500);
}
function fresh(kind, sample = false) {
  if (kind === 'Palette') {
    const slots = Array(64).fill(null);
    if (sample) slots.splice(0, 5, '#302940', '#5a4263', '#976177', '#d29486', '#f5d7ac');
    const d = {
      id: id(),
      kind,
      name: sample ? 'Dusk ramp' : 'Untitled palette',
      slots,
      rev: 0,
      dirty: true,
    };
    docs.set(d.id, d);
    current[kind] = d.id;
    return d;
  }
  if (kind === 'Model') {
    const d = {
      id: id(),
      kind,
      name: 'Untitled mesh',
      divisions: 16,
      parts: sample ? [cube()] : [],
      rev: 0,
      dirty: true,
    };
    docs.set(d.id, d);
    current[kind] = d.id;
    return d;
  }
  if (kind === 'Audio') {
    const d = {
      id: id(),
      kind,
      name: sample ? 'Dusk signal' : 'Untitled patch',
      patch: newPatch(sample),
      rev: 0,
      dirty: true,
    };
    docs.set(d.id, d);
    current[kind] = d.id;
    return d;
  }
  if (kind === 'Voxel') {
    const d = {
      id: id(),
      kind,
      name: sample ? 'Orchard apple' : 'Untitled model',
      cubes: sample ? apple() : {},
      rev: 0,
      dirty: true,
    };
    docs.set(d.id, d);
    current[kind] = d.id;
    return d;
  }
  if (kind === 'CAD') {
    const d = {
      id: id(),
      kind,
      name: sample ? 'Mounting plate' : 'Untitled drawing',
      shapes: sample ? samplePlan() : [],
      rev: 0,
      dirty: true,
    };
    docs.set(d.id, d);
    current[kind] = d.id;
    return d;
  }
  if (kind === 'Code') {
    const d = {
      id: id(),
      kind,
      name: sample ? 'Counting points' : 'Untitled script',
      source: sample ? pythonDemo : '',
      rev: 0,
      dirty: true,
    };
    docs.set(d.id, d);
    current[kind] = d.id;
    return d;
  }
  if (kind === 'Spreadsheet') {
    const d = {
      id: id(),
      kind,
      name: sample ? 'Supplies budget' : 'Untitled workbook',
      sheets: newSheets(sample),
      highlightNegatives: false,
      rev: 0,
      dirty: true,
    };
    docs.set(d.id, d);
    current[kind] = d.id;
    return d;
  }
  if (kind === 'Markdown') {
    const source = sample
      ? '# Workshop notes\n\n## Exercise\n\n1. Read the example.\n2. Predict its output.\n\n```python\nfor tile in range(4):\n    print(tile)\n```\n'
      : '';
    const d = {
      id: id(),
      kind,
      name: sample ? 'Workshop notes' : 'Untitled document',
      source,
      rev: 0,
      dirty: true,
    };
    docs.set(d.id, d);
    current[kind] = d.id;
    return d;
  }
  if (kind === 'Material') {
    const d = {
      id: id(),
      kind,
      name: 'Untitled material',
      graph: newGraph(sample),
      rev: 0,
      dirty: true,
    };
    docs.set(d.id, d);
    current[kind] = d.id;
    return d;
  }
  if (kind === 'Photo' || kind === 'Vector') {
    const d = {
      id: id(),
      kind,
      w: 640,
      h: 480,
      name: 'Untitled ' + kind.toLowerCase(),
      rev: 0,
      dirty: true,
    };
    if (kind === 'Photo') d.image = '';
    else d.shapes = [];
    docs.set(d.id, d);
    current[kind] = d.id;
    return d;
  }
  const pixel = kind === 'Pixel',
    w = pixel ? 64 : 16,
    h = pixel ? 32 : 12;
  let sheet;
  if (!pixel)
    sheet =
      docs.get(current.Pixel) ||
      [...docs.values()].find(d => d.kind === 'Pixel') ||
      fresh('Pixel', true);
  const d = {
    id: id(),
    kind,
    w,
    h,
    name: pixel ? (sample ? 'Field tiles' : 'Untitled sheet') : 'Untitled map',
    cells: sample ? starter() : Array(w * h).fill(-1),
    rev: 0,
    dirty: true,
  };
  if (sheet && tileCount(sheet) === 0)
    sheet =
      [...docs.values()].find(v => v.kind === 'Pixel' && tileCount(v) > 0) || fresh('Pixel', true);
  if (sheet) d.sheet = sheet.id;
  docs.set(d.id, d);
  current[kind] = d.id;
  return d;
}
function open(kind, doc) {
  view = kind;
  tool = 'Draw';
  if (kind !== 'Home' && kind !== 'Files') {
    const d =
      doc ||
      docs.get(current[kind]) ||
      [...docs.values()].find(v => v.kind === kind) ||
      fresh(
        kind,
        kind === 'Pixel' ||
          kind === 'Material' ||
          kind === 'Markdown' ||
          kind === 'Spreadsheet' ||
          kind === 'Code' ||
          kind === 'CAD' ||
          kind === 'Voxel' ||
          kind === 'Audio' ||
          kind === 'Model' ||
          kind === 'Palette',
      );
    current[kind] = d.id;
    lastId = d.id;
    localStorage.lastDoc = d.id;
  }
  render();
}
let closeCode,
  closeAudio,
  closeModel,
  renderId = 0;
function render() {
  const generation = ++renderId;
  closeModel?.();
  closeModel = null;
  closeCode?.();
  closeCode = null;
  closeAudio?.();
  closeAudio = null;
  document.body.classList.toggle('markdown-open', view === 'Markdown');
  main.className = view === 'Home' || view === 'Files' ? 'home' : 'editor';
  document.body.classList.remove('showpanels');
  $('#actions').innerHTML =
    view === 'Files'
      ? ''
      : view === 'Home'
        ? '<button id="load">Load</button>'
        : '<button id="new">New</button><button id="load">Load</button><button id="save">Save project</button><button class="primary" id="export">Export ' +
          (view === 'Palette'
            ? 'HEX'
            : view === 'Model'
              ? 'GLB'
              : view === 'Audio'
                ? 'WAV'
                : view === 'Voxel'
                  ? 'VOX'
                  : view === 'Code'
                    ? '.py'
                    : view === 'Spreadsheet'
                      ? 'tab CSV'
                      : view === 'Markdown'
                        ? '.md'
                        : view === 'Material'
                          ? 'graph'
                          : view === 'Map'
                            ? 'JSON'
                            : view === 'Vector' || view === 'CAD'
                              ? 'SVG'
                              : 'PNG') +
          ' ↗</button>';
  if ($('#load')) $('#load').onclick = () => loadFiles();
  $('#nav').innerHTML = [
    'Home',
    'Files',
    'Pixel',
    'Map',
    'Material',
    'Photo',
    'Vector',
    'Markdown',
    'Spreadsheet',
    'Code',
    'CAD',
    'Voxel',
    'Audio',
    'Model',
    'Palette',
  ]
    .map(
      v =>
        '<button class="' + (view === v ? 'on' : '') + '" data-view="' + v + '">' + v + '</button>',
    )
    .join('');
  $('#nav')
    .querySelectorAll('button')
    .forEach(b => (b.onclick = () => open(b.dataset.view)));
  if (view === 'Home') home();
  else if (view === 'Files') loadFiles(true);
  else if (view === 'Palette') {
    const d = active();
    paletteDesk(main, d);
    $('#new').onclick = () => open('Palette', fresh('Palette'));
    $('#save').onclick = () => save(d);
    $('#export').onclick = () => {
      const a = document.createElement('a');
      a.download = d.name + '.hex';
      a.href = URL.createObjectURL(
        new Blob(
          [
            d.slots
              .filter(Boolean)
              .map(c => c.slice(1))
              .join('\n'),
          ],
          { type: 'text/plain' },
        ),
      );
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
  } else if (view === 'Model') {
    const d = active(),
      exportButton = $('#export');
    main.textContent = 'Opening modeller…';
    exportButton.disabled = true;
    $('#new').onclick = () => open('Model', fresh('Model'));
    $('#save').onclick = () => save(d);
    import('./model.js')
      .then(({ modelDesk }) => {
        if (generation !== renderId) return;
        const desk = modelDesk(main, d, notice);
        closeModel = desk.close;
        exportButton.onclick = desk.exportFile;
        exportButton.disabled = false;
      })
      .catch(error => {
        if (generation === renderId) {
          main.textContent = 'Could not open the 3D viewport. ' + error.message;
        }
      });
  } else if (view === 'Audio') {
    const d = active(),
      desk = audioDesk(main, d, notice);
    closeAudio = desk.close;
    $('#export').onclick = desk.exportFile;
    $('#new').onclick = () => open('Audio', fresh('Audio'));
    $('#save').onclick = () => save(d);
  } else if (view === 'Voxel') {
    const d = active();
    $('#export').onclick = voxelDesk(main, d, notice);
    $('#new').onclick = () => open('Voxel', fresh('Voxel'));
    $('#save').onclick = () => save(d);
  } else if (view === 'CAD') {
    const d = active();
    $('#export').onclick = cadDesk(main, d, notice);
    $('#new').onclick = () => open('CAD', fresh('CAD'));
    $('#save').onclick = () => save(d);
  } else if (view === 'Spreadsheet') {
    const d = active();
    $('#export').onclick = spreadsheetDesk(main, d);
    $('#new').onclick = () => open('Spreadsheet', fresh('Spreadsheet'));
    $('#save').onclick = () => save(d);
  } else if (view === 'Markdown' || view === 'Code') {
    const d = active();
    main.textContent = 'Opening document…';
    const kind = view;
    if (kind === 'Code') {
      import('./code.js')
        .then(({ codeDesk }) => {
          if (view === kind && active() === d) {
            closeCode?.();
            closeCode = codeDesk(main, d);
          }
        })
        .catch(() => notice('Could not open the Python editor. Refresh to retry.'));
    } else
      import('./markdown.js')
        .then(({ markdownDesk }) => {
          if (view === 'Markdown' && active() === d) markdownDesk(main, d, notice);
        })
        .catch(() => {
          if (view === 'Markdown') notice('Could not open the Markdown editor. Refresh to retry.');
        });
    $('#new').onclick = () => open(kind, fresh(kind));
    $('#save').onclick = () => save(d);
    $('#export').onclick = () => {
      const a = document.createElement('a');
      a.download = d.name + (kind === 'Code' ? '.py' : '.md');
      a.href = URL.createObjectURL(
        new Blob([d.source], {
          type: kind === 'Code' ? 'text/plain;charset=utf-8' : 'text/markdown;charset=utf-8',
        }),
      );
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
  } else if (view === 'Material') {
    const doc = active();
    showMaterial(
      main,
      doc,
      (name, cells, tileSize, width, colours) => {
        const sheet = fresh('Pixel');
        Object.assign(sheet, {
          name: name + ' tiles',
          palette: colours,
          cells,
          tileSize,
          w: width,
          h: cells.length / width,
        });
        open('Pixel', sheet);
      },
      notice,
    );
    $('#new').onclick = () => open('Material', fresh('Material'));
    $('#save').onclick = () => save(doc);
    $('#export').onclick = () => {
      const a = document.createElement('a');
      a.download = doc.name + '.material.json';
      a.href = URL.createObjectURL(
        new Blob(
          [JSON.stringify({ kind: 'Material', name: doc.name, graph: doc.graph }, null, 2)],
          { type: 'application/json' },
        ),
      );
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
  } else if (view === 'Photo' || view === 'Vector') {
    const doc = active();
    openArtDesk(main, doc, notice);
    $('#new').onclick = () => {
      if (view !== 'Vector') {
        open(view, fresh(view));
        return;
      }
      const dialog = document.createElement('dialog');
      dialog.innerHTML =
        '<form method="dialog"><h3>New vector artboard</h3><label>Size <select><option>64 × 64</option><option>128 × 128</option><option>256 × 256</option><option selected>640 × 480</option></select></label><p><button value="cancel">Cancel</button> <button value="create" class="primary">Create</button></p></form>';
      dialog.onclose = () => {
        if (dialog.returnValue === 'create') {
          const [w, h] = dialog.querySelector('select').value.split(' × ').map(Number);
          const drawing = fresh('Vector');
          Object.assign(drawing, { w, h });
          open('Vector', drawing);
        }
        dialog.remove();
      };
      document.body.append(dialog);
      dialog.showModal();
    };
    $('#save').onclick = () => save(doc);
  } else editor();
}
function audioCover(canvas) {
  canvas.width = 240;
  canvas.height = 94;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#302d39';
  ctx.fillRect(0, 0, 240, 94);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 3 ? '#494151' : '#866b90';
    ctx.fillRect(26 + i * 24, 65, 18, 7);
  }
  ctx.strokeStyle = '#a5d6c4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x < 190; x++) {
    const y = 38 + 15 * Math.sin(x * 0.11 + 2 * Math.sin(x * 0.038));
    if (x) ctx.lineTo(25 + x, y);
    else ctx.moveTo(25, y);
  }
  ctx.stroke();
}
function modelCover(canvas) {
  canvas.width = 240;
  canvas.height = 94;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#28343d';
  ctx.fillRect(0, 0, 240, 94);
  const faces = [
    [
      [120, 9],
      [158, 26],
      [120, 45],
      [82, 27],
    ],
    [
      [82, 27],
      [120, 45],
      [120, 84],
      [82, 65],
    ],
    [
      [120, 45],
      [158, 26],
      [158, 65],
      [120, 84],
    ],
  ];
  faces.forEach((face, i) => {
    ctx.beginPath();
    face.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = ['#97c3c5', '#477879', '#639898'][i];
    ctx.fill();
    ctx.strokeStyle = '#c1e6e4';
    ctx.stroke();
  });
}
function home() {
  const last = docs.get(lastId),
    files = [...docs.values()];
  main.innerHTML =
    '<div class="heading"><h1>Your workspace</h1>' +
    (last ? '<button id="resume">Continue · ' + escape(last.name) + ' →</button>' : '') +
    '</div><div class="apps">' +
    [
      'Pixel',
      'Map',
      'Material',
      'Photo',
      'Vector',
      'Markdown',
      'Spreadsheet',
      'Code',
      'CAD',
      'Voxel',
      'Audio',
      'Model',
      'Palette',
    ]
      .map(
        (v, i) =>
          '<button class="card" data-app="' +
          v +
          '"><canvas class="art" aria-hidden="true"></canvas><div class="caption"><div><h3>' +
          v +
          '</h3><small>' +
          [
            'Pixel art editor',
            'Tile map editor',
            'Tile texture generator',
            'Photo editor',
            'Vector drawing editor',
            'Markdown editor',
            'Small calculations',
            'Python code editor',
            '2D drafting',
            'Voxel modeller',
            'Synth and step sequencer',
            'Low-poly 3D modeller',
            'Palette explorer',
          ][i] +
          '</small></div><span class="arrow">↗</span></div></button>',
      )
      .join('') +
    '</div><div class="sectionhead"><h2>Workspace files</h2><button id="organise">File organiser</button><span class="muted">' +
    files.length +
    ' ' +
    (files.length === 1 ? 'file' : 'files') +
    '</span></div><div class="files">' +
    files
      .map(
        d =>
          '<button class="file" data-id="' +
          escape(d.id) +
          '"><b>' +
          escape(d.name) +
          '</b><small>' +
          d.kind +
          ' · ' +
          (d.dirty ? 'Unsaved' : 'Saved') +
          '</small></button>',
      )
      .join('') +
    '</div>' +
    (!files.length ? '<p class="empty">Open Pixel or Map to start your first file.</p>' : '');
  document.querySelectorAll('.card').forEach((b, i) => {
    const canvas = b.querySelector('canvas');
    if (b.dataset.app === 'Palette') {
      canvas.width = 240;
      canvas.height = 94;
      const g = canvas.getContext('2d');
      palettes['ENDESGA 32'].forEach((c, i) => {
        g.fillStyle = c;
        g.fillRect((i % 8) * 30, Math.floor(i / 8) * 24, 30, 24);
      });
    } else if (b.dataset.app === 'Model') modelCover(canvas);
    else if (b.dataset.app === 'Audio') audioCover(canvas);
    else if (b.dataset.app === 'Voxel')
      canvas.outerHTML =
        '<svg class="art vox-cover" aria-hidden="true" viewBox="-160 -46 320 210">' +
        voxelScene(apple()) +
        '</svg>';
    else if (b.dataset.app === 'CAD') {
      canvas.classList.add('cad-cover');
      canvas.width = 240;
      canvas.height = 94;
      const ctx = canvas.getContext('2d');
      ctx.strokeStyle = '#e0ebef';
      ctx.strokeRect(62, 17, 116, 57);
      for (const x of [69, 171])
        for (const y of [24, 67]) {
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.stroke();
        }
      ctx.beginPath();
      ctx.moveTo(62, 82);
      ctx.lineTo(178, 82);
      for (const x of [62, 178]) {
        ctx.moveTo(x - 2, 85);
        ctx.lineTo(x + 2, 79);
      }
      ctx.stroke();
    } else if (b.dataset.app === 'Code')
      canvas.outerHTML = '<div class="py-cover" aria-hidden="true"><span>def</span> demo():</div>';
    else if (b.dataset.app === 'Spreadsheet')
      canvas.outerHTML = '<div class="sheet-cover" aria-hidden="true"><span>Σ</span></div>';
    else if (b.dataset.app === 'Markdown')
      canvas.outerHTML = '<div class="md-cover" aria-hidden="true"><span>Md ↓</span></div>';
    else if (i > 2) artCover(canvas, i === 4);
    else if (i === 2) materialCover(canvas);
    else artwork(canvas, i);
    b.onclick = () => open(b.dataset.app);
  });
  document.querySelectorAll('.file').forEach(
    b =>
      (b.onclick = () => {
        const d = docs.get(b.dataset.id);
        open(d.kind, d);
      }),
  );
  $('#organise').onclick = () => open('Files');
  if (last) $('#resume').onclick = () => open(last.kind, last);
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
const editingLayers = new WeakMap();
function mapLayers(doc) {
  return [doc.cells, ...(doc.overlays || [])];
}
function paint() {
  const d = active(),
    cv = $('.edit'),
    ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.imageSmoothingEnabled = false;
  if (view === 'Pixel') ctx.drawImage(raster(d), 0, 0);
  else {
    const s = docs.get(d.sheet),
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
  $('#state').textContent = badge(d);
  $('#undo').disabled = !history.get(d.id)?.length;
}
function newGridFile(kind) {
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
    for (const sheet of docs.values())
      if (sheet.kind === 'Pixel' && tileCount(sheet) > 0)
        sheets.add(new Option(sheet.name, sheet.id));
    if (!sheets.length) sheets.add(new Option('New starter tileset', ''));
    if ([...sheets.options].some(o => o.value === active().sheet)) sheets.value = active().sheet;
  }
  form.onsubmit = e => {
    e.preventDefault();
    const d = fresh(kind);
    d.w = w.valueAsNumber;
    d.h = h.valueAsNumber;
    d.cells = Array(d.w * d.h).fill(-1);
    if (sheets && sheets.value) d.sheet = sheets.value;
    dialog.close();
    open(kind, d);
  };
  form.querySelector('[type=button]').onclick = () => dialog.close();
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
}
function tileCount(sheet) {
  const size = sheet.tileSize || 16;
  return Math.floor(sheet.w / size) * Math.floor(sheet.h / size);
}
function editor() {
  const d = active(),
    px = view === 'Pixel',
    ts = (px ? d : docs.get(d.sheet)).tileSize || 16,
    scale = px ? 1 : ts;
  const layer = editingLayers.get(d) || 0;
  const drawing = px ? d : { w: d.w, h: d.h, cells: mapLayers(d)[layer] };
  main.innerHTML = deskMarkup(d, px, ts);
  $('#panels').onclick = e => {
    const shown = document.body.classList.toggle('showpanels');
    e.currentTarget.setAttribute('aria-expanded', String(shown));
  };
  const grid = $('#grid'),
    surface = $('.surface');
  grid.checked = localStorage['grid' + view] !== 'off';
  surface.style.setProperty('--cols', px ? d.w / ts : d.w);
  surface.style.setProperty('--rows', px ? d.h / ts : d.h);
  function showGrid() {
    surface.classList.toggle('showgrid', grid.checked);
  }
  grid.onchange = () => {
    localStorage['grid' + view] = grid.checked ? 'on' : 'off';
    showGrid();
  };
  showGrid();
  $('#name').value = d.name;
  $('#name').onchange = e => {
    d.name = e.target.value.trim() || d.name;
    e.target.value = d.name;
    d.dirty = true;
    paint();
  };
  const cv = $('.edit');
  cv.width = d.w * scale;
  cv.height = d.h * scale;
  surface.style.setProperty('--aspect', cv.width / cv.height);
  const pushUndo = entry => {
    const stack = history.get(d.id) || [];
    stack.push(entry);
    if (stack.length > 40) stack.shift();
    history.set(d.id, stack);
  };
  function commitPixels(edit) {
    const before = d.cells.slice();
    edit();
    if (before.some((v, i) => v !== d.cells[i])) {
      pushUndo(before);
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
    const menu = document.createElement('select'),
      label = document.createElement('label');
    label.className = 'sheetlabel';
    label.textContent = 'Sheet palette';
    label.append(menu);
    side.querySelector('.swatches').before(label);
    const choices = Object.entries(palettes).filter(([, list]) => list);
    for (const item of docs.values())
      if (item.kind === 'Palette') {
        const list = item.slots.filter(Boolean);
        if (list.length) choices.push([item.name, list]);
      }
    choices.forEach(([name], i) => menu.add(new Option(name, i)));
    const match = choices.findIndex(([, list]) => list.join() === colours.join());
    if (match < 0) menu.add(new Option('Current sheet colours', 'current'));
    menu.value = match < 0 ? 'current' : String(match);
    menu.onchange = () => {
      const next = choices[Number(menu.value)]?.[1];
      if (!next) return;
      pushUndo({ palette: d.palette, cells: d.cells.slice() });
      const indices = colourMap(colours, next);
      d.cells = d.cells.map(v => (v < 0 ? -1 : (indices[v] ?? 0)));
      d.palette = [...next];
      colour = indices[colour] ?? 0;
      d.dirty = true;
      editor();
    };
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
    const s = docs.get(d.sheet),
      img = raster(s);
    side.innerHTML =
      '<h3>Tileset</h3><label class="sheetlabel">Source sheet <select id="sheets">' +
      [...docs.values()]
        .filter(v => v.kind === 'Pixel' && tileCount(v) > 0)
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
      const sheet = docs.get(e.target.value);
      if (
        layers.some(cells => cells.some(v => v >= tileCount(sheet))) ||
        (d.solidTiles || []).some(v => v >= tileCount(sheet))
      ) {
        e.target.value = d.sheet;
        notice('This sheet has too few tiles for the current map. Create a new map to use it.');
        return;
      }
      d.sheet = sheet.id;
      history.delete(d.id);
      d.dirty = true;
      editor();
    };
    $('#editSheet').onclick = () => open('Pixel', s);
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
  const finger = $('#finger');
  finger.checked = localStorage.fingerDraws === 'on';
  finger.onchange = () => {
    localStorage.fingerDraws = finger.checked ? 'on' : 'off';
  };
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
      const stack = history.get(d.id) || [];
      stack.push(px ? snapshot : { layer, cells: snapshot });
      if (stack.length > 40) stack.shift();
      history.set(d.id, stack);
      snapshot = null;
      d.dirty = true;
    }
    prev = [x, y];
    paint();
  }
  bindDrawingInput(
    cv,
    () => finger.checked,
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
  $('#undo').onclick = () => {
    const cells = history.get(d.id)?.pop();
    if (cells) {
      if (px) {
        d.dirty = true;
        if (Array.isArray(cells)) {
          d.cells = cells;
          paint();
        } else {
          d.cells = cells.cells;
          if (cells.palette) d.palette = cells.palette;
          else delete d.palette;
          editor();
        }
        return;
      }
      if (cells.layer === 0) d.cells = cells.cells;
      else d.overlays[cells.layer - 1] = cells.cells;
      editingLayers.set(d, cells.layer);
      d.dirty = true;
      editor();
    }
  };
  $('#new').onclick = () => newGridFile(view);
  $('#save').onclick = () => save(d);
  $('#export').onclick = () => download(d);
  paint();
}
async function save(d) {
  if (busy) return;
  const s = docs.get(d.sheet),
    batch = s?.dirty ? [s, d] : [d];
  if (
    batch.length === 2 &&
    !confirm('Save “' + d.name + '” and its tileset “' + s.name + '” together?')
  )
    return;
  const payload = batch.map(({ dirty, ...v }) => structuredCopy(v));
  busy = true;
  try {
    const res = await fetch('/api/workspace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const result = await res.json();
    if (!res.ok) throw Error(result);
    batch.forEach((v, i) => {
      const { dirty, ...now } = v;
      v.dirty = JSON.stringify(now) !== JSON.stringify(payload[i]);
      v.rev = result[v.id];
    });
    if (view === 'Pixel') {
      paint();
    } else if (view === 'Palette' || view === 'Code' || view === 'Audio' || view === 'Model') {
      const state = $('#state');
      if (state) state.textContent = active().dirty ? 'Unsaved' : 'Saved';
    } else render();
    notice('Saved to workspace');
  } catch (e) {
    notice(e.message);
  } finally {
    busy = false;
  }
}
function structuredCopy(v) {
  return JSON.parse(JSON.stringify(v));
}
function download(d) {
  const a = document.createElement('a');
  a.download = d.name + (d.kind === 'Pixel' ? '.png' : '.json');
  if (d.kind === 'Pixel') a.href = raster(d).toDataURL();
  else {
    const sheet = docs.get(d.sheet);
    a.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              width: d.w,
              height: d.h,
              tileSize: sheet.tileSize || 16,
              tileset: sheet.name + '.png',
              cells: d.cells,
              layers: mapLayers(d),
              solidTiles: d.solidTiles || [],
            },
            null,
            2,
          ),
        ],
        { type: 'application/json' },
      ),
    );
  }
  a.click();
  if (d.kind === 'Map') setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$('#brand').onclick = () => open('Home');
document.body.classList.toggle('dark', localStorage.theme !== 'light');
$('#theme').onclick = () => {
  localStorage.theme = document.body.classList.toggle('dark') ? 'dark' : 'light';
};
window.addEventListener('beforeunload', e => {
  if ([...docs.values()].some(d => d.dirty)) {
    e.preventDefault();
    e.returnValue = '';
  }
});
try {
  const r = await fetch('/api/workspace');
  if (!r.ok) throw Error();
  for (const d of await r.json()) docs.set(d.id, { ...d, dirty: false });
} catch {
  notice('Workspace unavailable. Start server.py to save files.');
}
render();

async function loadFiles(page = false) {
  const dialog = document.createElement(page ? 'section' : 'dialog');
  dialog.className = page ? 'organiser' : 'file-browser';
  dialog.innerHTML =
    '<div class="sectionhead"><h2>Load file</h2><button class="close">Close</button></div><label class="sheetlabel">Workspace files<select></select></label><div class="file-list"></div><p class="file-status" role="status">Loading workspace…</p><button class="upload">Upload .py, Markdown or material graph…</button><input type="file" accept=".py,.json,.md,.markdown,.txt,text/markdown,text/plain,application/json" hidden>';
  if (page) {
    main.replaceChildren(dialog);
    dialog.querySelector('h2').textContent = 'File organiser';
    dialog.querySelector('.close').remove();
  } else {
    document.body.append(dialog);
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
  }
  const visible = () => (page ? dialog.isConnected : dialog.open);
  const dismiss = () => {
    if (!page) dialog.close();
  };
  const q = s => dialog.querySelector(s),
    status = q('.file-status'),
    select = q('select');
  if (!page) q('.close').onclick = dismiss;
  for (const type of [
    'All files',
    'Material',
    'Pixel',
    'Map',
    'Photo',
    'Vector',
    'Markdown',
    'Spreadsheet',
    'Code',
    'CAD',
    'Voxel',
    'Audio',
    'Model',
    'Palette',
  ])
    select.add(new Option(type, type));
  select.value = page || view === 'Home' ? 'All files' : view;
  const remote = new Map();
  function latest(d) {
    const saved = remote.get(d.id);
    if (saved && !d.dirty && saved.rev > d.rev) {
      const updated = { ...saved, dirty: false };
      docs.set(d.id, updated);
      history.delete(d.id);
      return updated;
    }
    return d;
  }
  function list() {
    const list = q('.file-list');
    list.replaceChildren();
    const groups = new Map();
    for (const d of [...docs.values()].sort(
      (a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name),
    )) {
      if (select.value !== 'All files' && select.value !== d.kind) continue;
      const button = document.createElement('button');
      button.className = 'file';
      const title = document.createElement('strong'),
        meta = document.createElement('small');
      title.textContent = d.name;
      meta.textContent = d.kind + ' · ' + (d.dirty ? 'Unsaved' : 'Saved');
      const icon = document.createElement('span');
      icon.className = 'file-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = fileIcons[d.kind] || '▤';
      button.append(icon, title, meta);
      button.onclick = () => {
        const file = latest(d);
        if (file.kind === 'Map' && docs.has(file.sheet)) latest(docs.get(file.sheet));
        dismiss();
        open(file.kind, file);
      };
      if (!groups.has(d.kind)) {
        const group = document.createElement('section'),
          heading = document.createElement('h3');
        heading.textContent = d.kind;
        group.append(heading);
        group.className = 'file-group';
        list.append(group);
        groups.set(d.kind, group);
      }
      groups.get(d.kind).append(button);
    }
    if (!list.children.length) list.textContent = 'No files of this type.';
  }
  select.onchange = list;
  list();
  const input = q('[type=file]');
  q('.upload').onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      if (file.size > 12000000) throw Error('File is too large.');
      if (/\.(md|markdown|txt|py)$/i.test(file.name)) {
        const source = await file.text();
        if (!visible()) return;
        const kind = /\.py$/i.test(file.name) ? 'Code' : 'Markdown';
        const draft = fresh(kind);
        draft.source = source;
        draft.name = file.name.replace(/\.[^.]+$/, '') || 'Untitled document';
        dismiss();
        open(kind, draft);
        notice('Imported as a draft. Save to add it to the workspace.');
        return;
      }
      const response = await fetch('/api/material/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: await file.text(),
      });
      if (!response.ok)
        throw Error('Could not open this material graph. Use a Fieldwork .material.json file.');
      const data = await response.json();
      if (!visible()) return;
      const draft = fresh('Material');
      draft.name = data.name;
      draft.graph = data.graph;
      dismiss();
      open('Material', draft);
      notice('Imported as a new draft. Save to add it to the workspace.');
    } catch (e) {
      status.textContent = e.message;
      input.value = '';
    }
  };
  try {
    const response = await fetch('/api/workspace');
    if (!response.ok) throw Error();
    const saved = await response.json();
    if (!visible()) return;
    for (const item of saved) {
      const local = docs.get(item.id);
      if (!local) docs.set(item.id, { ...item, dirty: false });
      remote.set(item.id, item);
    }
    status.textContent = '';
  } catch {
    status.textContent = 'Server unavailable. Showing files already in this tab.';
  }
  if (visible()) list();
}
