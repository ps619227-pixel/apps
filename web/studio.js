// The shell: the app bar, launcher, Home, the file organiser, saving, undo,
// settings and keyboard shortcuts. Everything app-specific comes from the
// manifests in ./apps; the shared pieces apps use come from ./kit.
import { apps, app, title } from './apps/registry.js';
import * as workspace from './workspace.js';
import * as drafts from './drafts.js';
import { icon, appIcon } from './kit/icons.js';
import { viewport as attachViewport } from './kit/viewport.js';
import { snapshots } from './kit/history.js';
import * as thumbs from './kit/thumbnail.js';
import * as prefs from './kit/settings.js';

const $ = s => document.querySelector(s),
  main = $('#main'),
  current = {}; // kind -> id of the document that app last had open
let view = 'Home',
  lastId = localStorage.lastDoc,
  busy = false,
  offline = false,
  timer,
  mounted = null, // what the open app's mount() returned
  activeViewport = null,
  renderId = 0;
const viewStates = new Map(); // doc id -> zoom and pan, kept while the tab is open
const histories = new WeakMap(); // doc -> snapshot history, for apps without their own

const escape = s =>
  String(s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

function notice(text) {
  $('#msg').textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => ($('#msg').textContent = ''), 5500);
}

function create(kind, sample = false) {
  const fields = app(kind).create(sample);
  const doc = { id: workspace.newId(), kind, rev: 0, dirty: true, ...fields };
  workspace.add(doc);
  drafts.created(doc);
  current[kind] = doc.id;
  return doc;
}

const currentDoc = kind => workspace.docs.get(current[kind]);
const isApp = () => !!app(view);

function choose(heading, label, options, selected) {
  const dialog = document.createElement('dialog');
  dialog.innerHTML =
    '<form method="dialog"><h3></h3><label><span></span> <select></select></label><p><button value="cancel">Cancel</button> <button value="ok" class="primary">Create</button></p></form>';
  dialog.querySelector('h3').textContent = heading;
  dialog.querySelector('span').textContent = label;
  const select = dialog.querySelector('select');
  for (const option of options) select.add(new Option(option, option, false, option === selected));
  document.body.append(dialog);
  dialog.showModal();
  return new Promise(resolve => {
    dialog.onclose = () => {
      resolve(dialog.returnValue === 'ok' ? select.value : undefined);
      dialog.remove();
    };
  });
}

/** Zoom and pan for an app's canvas. Apps call it each time they draw their layout. */
function viewportFor(doc) {
  return (stage, content) => {
    if (!viewStates.has(doc.id)) viewStates.set(doc.id, {});
    const lines = content.querySelector('.gridlines'),
      key = 'grid' + doc.kind;
    activeViewport = attachViewport(stage, content, {
      state: viewStates.get(doc.id),
      fingerDraws: prefs.fingerDraws,
      undo,
      redo,
      grid: lines && {
        get: () => localStorage[key] !== 'off',
        set: on => {
          localStorage[key] = on ? 'on' : 'off';
          content.classList.toggle('showgrid', on);
        },
      },
    });
    return activeViewport;
  };
}

const ctx = { notice, open, create, current: currentDoc, choose, settings: prefs };

let opening = 0;
async function open(kind, doc) {
  const attempt = ++opening;
  if (kind === 'Home' || kind === 'Files') {
    view = kind;
    return render();
  }
  const manifest = app(kind);
  try {
    let d = doc || currentDoc(kind);
    if (!d) {
      const first = workspace.list(kind)[0];
      d = first ? await workspace.load(first.id) : create(kind, manifest.sample);
    }
    await manifest.prepare?.(d, ctx);
    if (attempt !== opening) return;
    view = kind;
    current[kind] = d.id;
    lastId = d.id;
    localStorage.lastDoc = d.id;
    render();
  } catch (error) {
    notice(error.status ? error.message : 'Could not open that file. Check the server is running.');
  }
}

async function openFile(id) {
  try {
    const doc = await workspace.load(id);
    await open(doc.kind, doc);
  } catch (error) {
    notice(error.status ? error.message : 'Could not open that file. Check the server is running.');
  }
}

// --- the app bar -------------------------------------------------------------

function render() {
  const generation = ++renderId;
  mounted?.close?.();
  mounted = null;
  activeViewport = null;
  closeMenu();
  document.body.classList.toggle('markdown-open', view === 'Markdown');
  document.body.classList.remove('showpanels');
  main.className = view === 'Home' || view === 'Files' ? 'home' : 'editor';
  const manifest = app(view);
  $('#switcher').innerHTML =
    (manifest
      ? appIcon(manifest)
      : view === 'Files'
        ? appIcon({ icon: 'files' })
        : appIcon({ icon: 'studio', accent: 'var(--ink)' })) +
    '<span class="switcher-label">' +
    escape(manifest ? title(view) : view === 'Files' ? 'Files' : 'Fieldwork Studio') +
    '</span>' +
    icon('chevron');
  $('#home').classList.toggle('on', view === 'Home');
  $('#document').hidden = !manifest;
  const actions = $('#actions');
  if (!manifest) {
    actions.innerHTML =
      button('find', 'search', 'Find', 'Open an app or file (⌘K)') +
      button('openfile', 'open', 'Open…', 'Open a workspace file') +
      button('more', 'more', '', 'More', true);
    $('#find').onclick = () => launcher(true);
    $('#openfile').onclick = () => fileBrowser(false);
    $('#more').onclick = e => moreMenu(e.currentTarget);
    document.title = 'Fieldwork Studio';
    if (view === 'Home') return home();
    return fileBrowser(true);
  }

  const doc = currentDoc(view);
  actions.innerHTML =
    button('undo', 'undo', '', 'Undo (⌘Z)', true) +
    button('redo', 'redo', '', 'Redo (⇧⌘Z)', true) +
    '<span class="separator"></span>' +
    button('save', 'save', 'Save', 'Save to the workspace (⌘S)') +
    button(
      'export',
      'export',
      'Export ' + escape(manifest.exportLabel),
      'Download a copy',
      false,
      'primary',
    ) +
    button('more', 'more', '', 'More', true);
  $('#undo').onclick = undo;
  $('#redo').onclick = redo;
  $('#save').onclick = () => save(doc);
  $('#more').onclick = e => moreMenu(e.currentTarget);
  const exportButton = $('#export');
  exportButton.disabled = true;
  const name = $('#docname');
  name.value = doc.name;
  name.onchange = () => {
    doc.name = name.value.trim().slice(0, 120) || doc.name;
    name.value = doc.name;
    doc.dirty = true;
    refreshBar();
  };
  name.onkeydown = e => {
    if (e.key === 'Enter' || e.key === 'Escape') {
      if (e.key === 'Escape') name.value = doc.name;
      name.blur();
    }
  };
  if (manifest.history === 'snapshots' && !histories.has(doc)) histories.set(doc, snapshots(doc));
  refreshBar();
  const appCtx = { ...ctx, viewport: viewportFor(doc) };
  Promise.resolve(manifest.mount(main, doc, appCtx)).then(result => {
    if (generation !== renderId) return result?.close?.();
    mounted = result || null;
    if (result?.export) exportButton.onclick = result.export;
    exportButton.disabled = !exportButton.onclick;
    refreshBar();
    backfillThumbnail(doc);
  });
}

function button(id, iconName, label, hint, iconOnly = false, extra = '') {
  return (
    '<button id="' +
    id +
    '" class="' +
    (iconOnly ? 'icon-button ' : 'bar-button ') +
    extra +
    '" title="' +
    escape(hint) +
    '"' +
    (iconOnly ? ' aria-label="' + escape(hint.replace(/ \(.*\)$/, '')) + '"' : '') +
    '>' +
    icon(iconName) +
    (label ? '<span>' + label + '</span>' : '') +
    '</button>'
  );
}

const stateText = (doc, saved) =>
  busy
    ? 'Saving…'
    : !doc.dirty
      ? 'Saved'
      : offline
        ? 'Kept on this device'
        : saved
          ? 'Unsaved changes'
          : 'Not saved yet';

/** Update the name, save state and undo buttons to match the open document. */
function refreshBar() {
  if (!isApp()) return;
  const doc = currentDoc(view);
  if (!doc) return;
  const name = $('#docname');
  if (document.activeElement !== name && name.value !== doc.name) name.value = doc.name;
  const saved = workspace.list(view).find(f => f.id === doc.id)?.saved;
  const state = $('#docstate');
  const text = stateText(doc, saved);
  if (state.textContent !== text) state.textContent = text;
  state.dataset.state = busy ? 'saving' : doc.dirty ? (offline ? 'offline' : 'dirty') : 'saved';
  document.title = doc.name + ' · ' + title(view);
  const history = histories.get(doc);
  const canUndo = history ? history.canUndo() : (mounted?.canUndo?.() ?? false);
  const canRedo = history ? history.canRedo() : (mounted?.canRedo?.() ?? false);
  $('#undo').disabled = !canUndo;
  $('#redo').disabled = !canRedo;
}

// Apps mark changes by setting doc.dirty; the bar notices after each gesture.
let settle;
function edited() {
  const doc = isApp() && currentDoc(view);
  if (!doc) return;
  histories.get(doc)?.check();
  refreshBar();
}
for (const type of ['pointerup', 'change', 'click'])
  main.addEventListener(type, () => queueMicrotask(edited), true);
for (const type of ['input', 'keyup'])
  main.addEventListener(
    type,
    () => {
      clearTimeout(settle);
      settle = setTimeout(edited, 400);
    },
    true,
  );
setInterval(refreshBar, 1500);

function undo() {
  const doc = isApp() && currentDoc(view);
  if (!doc) return;
  const history = histories.get(doc);
  if (history) {
    if (history.undo()) render();
  } else mounted?.undo?.();
  refreshBar();
}

function redo() {
  const doc = isApp() && currentDoc(view);
  if (!doc) return;
  const history = histories.get(doc);
  if (history) {
    if (history.redo()) render();
  } else mounted?.redo?.();
  refreshBar();
}

// --- menus -------------------------------------------------------------------

let openMenu = null;
function closeMenu() {
  openMenu?.remove();
  openMenu = null;
}

/** A small popup menu under `anchor`. Items are [label, icon, action] or '-' for a rule. */
function popupMenu(anchor, items) {
  const wasOpen = openMenu?.anchor === anchor;
  closeMenu();
  if (wasOpen) return;
  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.setAttribute('role', 'menu');
  menu.anchor = anchor;
  for (const item of items) {
    if (item === '-') {
      menu.append(Object.assign(document.createElement('hr'), {}));
      continue;
    }
    const [label, iconName, action, disabled] = item;
    const b = document.createElement('button');
    b.setAttribute('role', 'menuitem');
    b.innerHTML = icon(iconName) + '<span></span>';
    b.querySelector('span').textContent = label;
    b.disabled = !!disabled;
    b.onclick = () => {
      closeMenu();
      action();
    };
    menu.append(b);
  }
  document.body.append(menu);
  const r = anchor.getBoundingClientRect();
  menu.style.top = r.bottom + 6 + 'px';
  menu.style.right = Math.max(8, innerWidth - r.right) + 'px';
  openMenu = menu;
  menu.querySelector('button:not(:disabled)')?.focus();
}
document.addEventListener('pointerdown', e => {
  if (openMenu && !openMenu.contains(e.target) && !openMenu.anchor.contains(e.target)) closeMenu();
});

function moreMenu(anchor) {
  const common = [
    '-',
    ['Settings', 'settings', showSettings],
    ['Keyboard shortcuts', 'keyboard', showShortcuts],
  ];
  if (!isApp())
    return popupMenu(anchor, [
      ['Open a file…', 'open', () => fileBrowser(false)],
      ['Import a file…', 'import', importFile],
      ['File organiser', 'files', () => open('Files')],
      ...common,
    ]);
  const manifest = app(view),
    doc = currentDoc(view),
    item = workspace.list(view).find(f => f.id === doc.id);
  popupMenu(anchor, [
    ['New ' + title(view).toLowerCase(), 'new', () => newFile(manifest)],
    ['Open a file…', 'open', () => fileBrowser(false)],
    ['Import a file…', 'import', importFile],
    '-',
    ['Duplicate', 'copy', () => duplicate(doc)],
    ['Versions…', 'history', () => showVersions(item, () => openFile(doc.id)), !item?.saved],
    [item?.saved ? 'Move to trash' : 'Discard', 'trash', () => removeFile(item)],
    ...common,
  ]);
}

async function newFile(manifest) {
  const next = manifest.newFile ? await manifest.newFile(ctx) : create(manifest.kind);
  if (next) open(next.kind, next);
}

async function duplicate(doc) {
  try {
    const copy = await workspace.duplicate(doc.id);
    notice('Made “' + copy.name + '”');
    if (copy.dirty) {
      drafts.created(copy);
      open(copy.kind, copy);
    } else openFile(copy.id);
  } catch (error) {
    notice(error.status ? error.message : 'Could not reach the workspace.');
  }
}

async function removeFile(item) {
  const question = item.saved
    ? 'Move “' + item.name + '” to the trash? You can restore it from the trash for 30 days.'
    : 'Discard “' + item.name + '”? It has never been saved.';
  if (!confirm(question)) return;
  try {
    await workspace.remove(item.id);
    drafts.forget(item.id);
    if (current[item.kind] === item.id) delete current[item.kind];
    notice(item.saved ? 'Moved to the trash' : 'Discarded');
    open(isApp() ? view : 'Home');
  } catch (error) {
    notice(error.status ? error.message : 'Could not reach the workspace.');
  }
}

// --- launcher: apps and quick open --------------------------------------------

function launcher(focusSearch = false) {
  if ($('dialog.launcher')) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'launcher';
  dialog.innerHTML =
    '<label class="launcher-search">' +
    icon('search') +
    '<input type="search" placeholder="Open an app or file" aria-label="Open an app or file"></label><div class="launcher-body"></div>';
  document.body.append(dialog);
  const input = dialog.querySelector('input'),
    body = dialog.querySelector('.launcher-body');
  dialog.onclose = () => dialog.remove();
  dialog.onclick = e => {
    if (e.target === dialog) dialog.close();
  };
  const go = action => {
    dialog.close();
    action();
  };
  function tile(manifest, label, action) {
    const b = document.createElement('button');
    b.className = 'launcher-app';
    b.innerHTML = appIcon(manifest, 'large') + '<strong></strong>';
    b.querySelector('strong').textContent = label;
    b.onclick = () => go(action);
    return b;
  }
  function show() {
    const q = input.value.trim().toLowerCase();
    body.replaceChildren();
    if (!q) {
      const grid = document.createElement('div');
      grid.className = 'launcher-grid';
      grid.append(
        tile({ icon: 'home', accent: 'var(--ink)' }, 'Home', () => open('Home')),
        tile({ icon: 'files', accent: 'var(--muted)' }, 'Files', () => open('Files')),
        ...apps.map(a => tile(a, title(a.kind), () => open(a.kind))),
      );
      body.append(grid);
      const recent = workspace.list().slice(0, 5);
      if (recent.length) body.append(results('Recent files', recent));
      return;
    }
    const appHits = apps.filter(
      a => title(a.kind).toLowerCase().includes(q) || a.blurb.toLowerCase().includes(q),
    );
    const fileHits = workspace
      .list()
      .filter(f => f.name.toLowerCase().includes(q))
      .slice(0, 12);
    if (appHits.length) {
      const grid = document.createElement('div');
      grid.className = 'launcher-grid';
      grid.append(...appHits.map(a => tile(a, title(a.kind), () => open(a.kind))));
      body.append(grid);
    }
    if (fileHits.length) body.append(results('Files', fileHits));
    if (!appHits.length && !fileHits.length) body.textContent = 'Nothing matches “' + q + '”.';
  }
  function results(heading, items) {
    const section = document.createElement('section');
    section.innerHTML = '<h4></h4>';
    section.querySelector('h4').textContent = heading;
    for (const f of items) {
      const b = document.createElement('button');
      b.className = 'launcher-file';
      b.innerHTML = appIcon(app(f.kind)) + '<strong></strong><small></small>';
      b.querySelector('strong').textContent = f.name;
      b.querySelector('small').textContent = title(f.kind) + ' · ' + ago(f.updated);
      b.onclick = () => go(() => openFile(f.id));
      section.append(b);
    }
    return section;
  }
  input.oninput = show;
  input.onkeydown = e => {
    if (e.key === 'Enter') body.querySelector('button')?.click();
  };
  show();
  dialog.showModal();
  if (focusSearch || matchMedia('(pointer: fine)').matches) input.focus();
  else dialog.querySelector('.launcher-app')?.focus();
}

// --- Home ----------------------------------------------------------------------

function ago(seconds) {
  const diff = seconds - Date.now() / 1000,
    rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  for (const [unit, size] of [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ])
    if (Math.abs(diff) >= size) return rtf.format(Math.round(diff / size), unit);
  return 'just now';
}

const status = f => (!f.saved ? 'Never saved' : f.dirty ? 'Unsaved changes' : 'Saved');

/** Fill `box` with a file's preview: live if open here, saved if uploaded, else the app's art. */
async function preview(box, item) {
  const manifest = app(item.kind),
    doc = workspace.docs.get(item.id);
  if (item.thumb && !doc?.dirty) {
    const img = new Image();
    img.alt = '';
    img.loading = 'lazy';
    img.src = '/api/files/' + item.id + '/thumb?v=' + item.thumb;
    img.onerror = () => cover(box, manifest);
    box.append(img);
    return;
  }
  const canvas = doc && (await thumbs.render(manifest, doc));
  if (canvas) box.append(canvas);
  else cover(box, manifest);
}

function cover(box, manifest) {
  box.replaceChildren();
  if (!manifest?.cover) {
    box.innerHTML = appIcon(manifest, 'huge');
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.className = 'art';
  box.append(canvas);
  const replacement = manifest.cover(canvas);
  if (typeof replacement === 'string') canvas.outerHTML = replacement;
  box.classList.add('cover');
}

function home() {
  const files = workspace.list(),
    last = files.find(f => f.id === lastId);
  main.innerHTML =
    '<div class="heading"><h1>Your workspace</h1>' +
    (last
      ? '<button id="resume" class="primary">Continue · ' + escape(last.name) + '</button>'
      : '') +
    '</div><div class="app-grid" role="list"></div>' +
    '<div class="sectionhead"><h2>Recent files</h2><span class="muted">' +
    files.length +
    ' ' +
    (files.length === 1 ? 'file' : 'files') +
    '</span><button id="organise">' +
    icon('files') +
    ' All files</button></div><div class="recent-grid"></div>' +
    (!files.length ? '<p class="empty">Open an app to start your first file.</p>' : '');
  const grid = main.querySelector('.app-grid');
  for (const a of apps) {
    const b = document.createElement('button');
    b.className = 'app-tile';
    b.setAttribute('role', 'listitem');
    b.innerHTML = appIcon(a, 'large') + '<strong></strong><small></small>';
    b.querySelector('strong').textContent = title(a.kind);
    b.querySelector('small').textContent = a.blurb;
    b.onclick = () => open(a.kind);
    grid.append(b);
  }
  const recent = main.querySelector('.recent-grid');
  for (const f of files.slice(0, 12)) {
    const card = document.createElement('button');
    card.className = 'file-card';
    card.innerHTML =
      '<div class="thumb"></div><div class="file-card-text">' +
      appIcon(app(f.kind)) +
      '<div><strong></strong><small></small></div></div>';
    card.querySelector('strong').textContent = f.name;
    card.querySelector('small').textContent =
      title(f.kind) + ' · ' + (f.saved && !f.dirty ? ago(f.updated) : status(f));
    card.onclick = () => openFile(f.id);
    preview(card.querySelector('.thumb'), f);
    recent.append(card);
  }
  $('#organise').onclick = () => open('Files');
  if (last) $('#resume').onclick = () => openFile(last.id);
}

// --- saving --------------------------------------------------------------------

async function uploadThumbnails(batch) {
  for (const doc of batch) {
    try {
      const stamp = await thumbs.upload(app(doc.kind), doc);
      if (stamp) workspace.setThumb(doc.id, stamp);
    } catch {
      // A missing thumbnail only means Home shows the app's picture instead.
    }
  }
}

/** Files saved before thumbnails existed get one the first time they are opened. */
function backfillThumbnail(doc) {
  const meta = workspace.list(doc.kind).find(f => f.id === doc.id);
  if (meta?.saved && !meta.thumb && !doc.dirty && app(doc.kind).thumbnail)
    setTimeout(() => uploadThumbnails([doc]), 1500);
}

async function save(doc) {
  if (busy) return;
  const linked = (app(doc.kind).linked?.(doc) || []).filter(d => d.dirty);
  const batch = [...linked, doc];
  if (
    linked.length &&
    !confirm(
      'Save “' +
        doc.name +
        '” and its ' +
        linked.map(d => '“' + d.name + '”').join(', ') +
        ' together?',
    )
  )
    return;
  busy = true;
  refreshBar();
  try {
    await workspace.save(batch);
    offline = false;
    for (const d of batch) if (!d.dirty) drafts.forget(d.id);
    if (currentDoc(view) === doc) mounted?.saved?.();
    notice('Saved to workspace');
    uploadThumbnails(batch);
  } catch (error) {
    if (
      (error.status === 409 || error.status === 410) &&
      batch.length === 1 &&
      confirm(error.message + '\n\nSave your version as a separate copy instead?')
    ) {
      const oldId = doc.id;
      workspace.detach(doc);
      drafts.forget(oldId);
      current[doc.kind] = lastId = localStorage.lastDoc = doc.id;
      busy = false;
      await save(doc);
      return render();
    }
    offline = !error.status;
    notice(
      error.status
        ? error.message
        : 'Could not reach the workspace. Your changes are kept on this device.',
    );
  } finally {
    busy = false;
    refreshBar();
  }
}

// --- importing -----------------------------------------------------------------

const importers = () => apps.flatMap(a => (a.imports || []).map(i => [a, i]));

function importFile() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = importers()
    .map(([, i]) => i.accept)
    .join(',');
  input.onchange = () => input.files[0] && readImport(input.files[0]).catch(e => notice(e.message));
  input.click();
}

async function readImport(file) {
  if (file.size > 12000000) throw Error('File is too large.');
  const match = importers().find(([, i]) => i.test.test(file.name));
  if (!match) throw Error('This kind of file cannot be imported yet.');
  const [manifest, importer] = match;
  const fields = await importer.read(file);
  const draft = create(manifest.kind);
  Object.assign(draft, { name: file.name.replace(/\.[^.]+$/, '') || draft.name }, fields);
  open(manifest.kind, draft);
  notice('Imported as a draft. Save to add it to the workspace.');
}

// --- file organiser and Open dialog ----------------------------------------------

function fileBrowser(page) {
  const box = document.createElement(page ? 'section' : 'dialog');
  box.className = page ? 'organiser' : 'file-browser';
  const labels = importers().map(([, i]) => i.label);
  box.innerHTML =
    '<div class="sectionhead"><h2>Open a file</h2><button class="close">Close</button></div><label class="sheetlabel">Show<select></select></label><div class="file-list"></div><p class="file-status" role="status">Loading workspace…</p><button class="upload">' +
    icon('import') +
    ' Import ' +
    escape(labels.join(', ').replace(/, ([^,]*)$/, ' or $1')) +
    '…</button>';
  if (page) {
    main.replaceChildren(box);
    box.querySelector('h2').textContent = 'Files';
    box.querySelector('.close').remove();
  } else {
    document.body.append(box);
    box.onclose = () => box.remove();
    box.showModal();
  }
  const visible = () => (page ? box.isConnected : box.open);
  const dismiss = () => {
    if (!page) box.close();
  };
  const q = s => box.querySelector(s),
    statusLine = q('.file-status'),
    select = q('select');
  if (!page) q('.close').onclick = dismiss;
  for (const type of ['All files', ...apps.map(a => a.kind)])
    select.add(new Option(type === 'All files' ? type : title(type), type));
  if (page) select.add(new Option('Trash', 'Trash'));
  select.value = page || !isApp() ? 'All files' : view;

  function row(item, actions) {
    const line = document.createElement('div');
    line.className = 'file-row';
    const button = document.createElement('button');
    button.className = 'file';
    button.innerHTML = appIcon(app(item.kind));
    const name = document.createElement('strong'),
      meta = document.createElement('small');
    name.textContent = item.name;
    meta.textContent =
      title(item.kind) +
      ' · ' +
      (item.deleted
        ? 'deleted ' + ago(item.deleted)
        : item.saved && !item.dirty
          ? ago(item.updated)
          : status(item));
    button.append(name, meta);
    line.append(button);
    if (actions.length) {
      const tools = document.createElement('span');
      tools.className = 'file-actions';
      for (const [label, iconName, action] of actions) {
        const b = document.createElement('button');
        b.innerHTML = icon(iconName) + '<span></span>';
        b.querySelector('span').textContent = label;
        b.title = label;
        b.onclick = action;
        tools.append(b);
      }
      line.append(tools);
    }
    return { line, button };
  }

  async function list() {
    const target = q('.file-list');
    target.replaceChildren();
    if (select.value === 'Trash') return listTrash(target);
    const groups = new Map();
    const items = workspace
      .list()
      .sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
    for (const item of items) {
      if (select.value !== 'All files' && select.value !== item.kind) continue;
      const actions = page ? fileActions(item) : [];
      const { line, button } = row(item, actions);
      button.onclick = () => {
        dismiss();
        openFile(item.id);
      };
      if (!groups.has(item.kind)) {
        const group = document.createElement('section'),
          heading = document.createElement('h3');
        heading.textContent = title(item.kind);
        group.append(heading);
        group.className = 'file-group';
        target.append(group);
        groups.set(item.kind, group);
      }
      groups.get(item.kind).append(line);
    }
    if (!target.children.length) target.textContent = 'No files of this type.';
  }

  async function listTrash(target) {
    statusLine.textContent = 'Loading trash…';
    try {
      const items = await workspace.trash();
      statusLine.textContent = items.length
        ? 'Files in the trash are deleted for good after 30 days.'
        : '';
      if (!items.length) target.textContent = 'The trash is empty.';
      for (const item of items) {
        const { line, button } = row(item, [
          [
            'Restore',
            'undo',
            () =>
              act(async () => {
                await workspace.restore(item.id);
                notice('Restored “' + item.name + '”');
              }),
          ],
          [
            'Delete for good',
            'trash',
            () => {
              if (
                !confirm('Delete “' + item.name + '” and all its versions? This cannot be undone.')
              )
                return;
              act(() => workspace.deleteForever(item.id));
            },
          ],
        ]);
        button.disabled = true;
        target.append(line);
      }
    } catch (error) {
      statusLine.textContent = error.message;
    }
  }

  function fileActions(item) {
    const actions = [
      [
        'Duplicate',
        'copy',
        () =>
          act(async () => {
            const copy = await workspace.duplicate(item.id);
            notice('Made “' + copy.name + '”');
          }),
      ],
    ];
    if (item.saved) actions.push(['Versions', 'history', () => showVersions(item, list)]);
    if (item.saved && item.dirty)
      actions.push([
        'Discard changes',
        'close',
        () => {
          if (!confirm('Discard the unsaved changes to “' + item.name + '”?')) return;
          workspace.discard(item.id);
          drafts.forget(item.id);
          list();
        },
      ]);
    actions.push([
      item.saved ? 'Delete' : 'Discard',
      'trash',
      () => {
        const question = item.saved
          ? 'Move “' + item.name + '” to the trash? You can restore it from the trash for 30 days.'
          : 'Discard “' + item.name + '”? It has never been saved.';
        if (!confirm(question)) return;
        act(async () => {
          await workspace.remove(item.id);
          drafts.forget(item.id);
          if (current[item.kind] === item.id) delete current[item.kind];
        });
      },
    ]);
    return actions;
  }

  async function act(work) {
    try {
      await work();
    } catch (error) {
      notice(error.status ? error.message : 'Could not reach the workspace.');
    }
    if (select.value !== 'Trash') await workspace.refresh().catch(() => {});
    if (visible()) list();
  }

  select.onchange = list;
  list();
  q('.upload').onclick = () => {
    dismiss();
    importFile();
  };
  workspace
    .refresh()
    .then(() => (statusLine.textContent = ''))
    .catch(
      () => (statusLine.textContent = 'Server unavailable. Showing files already in this tab.'),
    )
    .finally(() => visible() && select.value !== 'Trash' && list());
}

function when(seconds) {
  return new Date(seconds * 1000).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

async function showVersions(item, afterRestore) {
  const dialog = document.createElement('dialog');
  dialog.className = 'file-browser';
  dialog.innerHTML =
    '<div class="sectionhead"><h2></h2><button class="close">Close</button></div><p class="file-status" role="status">Loading versions…</p><div class="file-list"></div>';
  dialog.querySelector('h2').textContent = 'Versions of “' + item.name + '”';
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.showModal();
  const statusLine = dialog.querySelector('.file-status'),
    target = dialog.querySelector('.file-list');
  try {
    const versions = await workspace.versions(item.id);
    statusLine.textContent = 'The last ' + versions.length + ' saves are kept.';
    versions.forEach((v, i) => {
      const line = document.createElement('div');
      line.className = 'file-row';
      const label = document.createElement('span');
      label.className = 'file';
      label.textContent = when(v.saved) + ' · ' + v.name + (i === 0 ? ' (current)' : '');
      line.append(label);
      if (i > 0) {
        const restoreButton = document.createElement('button');
        restoreButton.textContent = 'Restore';
        restoreButton.onclick = async () => {
          const open = workspace.docs.get(item.id);
          if (open?.dirty && !confirm('Restoring replaces your unsaved changes. Continue?')) return;
          try {
            await workspace.restoreVersion(item.id, v.rev);
            drafts.forget(item.id);
            notice('Restored the version from ' + when(v.saved));
            dialog.close();
            afterRestore?.();
          } catch (error) {
            statusLine.textContent = error.message;
          }
        };
        line.append(restoreButton);
      }
      target.append(line);
    });
  } catch (error) {
    statusLine.textContent = error.status ? error.message : 'Could not reach the workspace.';
  }
}

// --- settings and shortcuts ------------------------------------------------------

const shortcutList = [
  ['⌘K', 'Open an app or file'],
  ['⌘S', 'Save'],
  ['⌘Z / ⇧⌘Z', 'Undo / redo'],
  ['Two / three-finger tap', 'Undo / redo on a canvas'],
  ['Space + drag', 'Move around a canvas'],
  ['Pinch, ⌘ + scroll', 'Zoom a canvas'],
  ['+ / − / 0', 'Zoom in, zoom out, fit'],
  ['V · M · P · B · E', 'Select, move, pencil, brush, eraser'],
  ['G · I · T · S', 'Fill, pick colour, text, stamp'],
  ['R · O · L · D', 'Rectangle, ellipse or circle, line, dimension'],
  ['?', 'Show this list'],
];

function shortcutsMarkup() {
  return (
    '<dl class="shortcuts">' +
    shortcutList.map(([k, v]) => '<dt><kbd>' + k + '</kbd></dt><dd>' + v + '</dd>').join('') +
    '</dl>'
  );
}

function showSettings() {
  const dialog = document.createElement('dialog');
  dialog.className = 'settings';
  const s = prefs.settings;
  dialog.innerHTML =
    '<div class="sectionhead"><h2>Settings</h2><button class="close">Done</button></div>' +
    '<fieldset><legend>Theme</legend><div class="segmented">' +
    ['light', 'dark', 'cozy']
      .map(
        t =>
          '<label><input type="radio" name="theme" value="' +
          t +
          '"' +
          (s.theme === t ? ' checked' : '') +
          '> ' +
          icon(t === 'light' ? 'sun' : t === 'dark' ? 'moon' : 'theme') +
          ' ' +
          t[0].toUpperCase() +
          t.slice(1) +
          '</label>',
      )
      .join('') +
    '</div></fieldset>' +
    '<label class="setting"><input type="checkbox" name="finger"' +
    (s.fingerDraws ? ' checked' : '') +
    '><span><strong>Finger draws</strong><small>A finger draws on canvases as well as a Pencil or mouse. When off, one finger moves the canvas.</small></span></label>' +
    '<label class="setting"><input type="checkbox" name="large"' +
    (s.textSize === 'large' ? ' checked' : '') +
    '><span><strong>Larger text and buttons</strong><small>Easier to read and tap on a small screen.</small></span></label>' +
    '<h3>Keyboard shortcuts</h3>' +
    shortcutsMarkup();
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.onchange = e => {
    const t = e.target;
    if (t.name === 'theme') prefs.set({ theme: t.value });
    if (t.name === 'finger') prefs.set({ fingerDraws: t.checked });
    if (t.name === 'large') prefs.set({ textSize: t.checked ? 'large' : 'normal' });
  };
  dialog.showModal();
}

function showShortcuts() {
  const dialog = document.createElement('dialog');
  dialog.className = 'settings';
  dialog.innerHTML =
    '<div class="sectionhead"><h2>Keyboard shortcuts</h2><button class="close">Done</button></div>' +
    shortcutsMarkup();
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.showModal();
}

document.addEventListener('keydown', e => {
  const key = e.key.toLowerCase(),
    mod = e.metaKey || e.ctrlKey;
  if (mod && key === 'k') {
    e.preventDefault();
    launcher(true);
    return;
  }
  if (mod && key === 's') {
    e.preventDefault();
    if (isApp()) save(currentDoc(view));
    return;
  }
  if (e.key === 'Escape') closeMenu();
  const typing = e.target.closest?.('input, textarea, select, [contenteditable="true"]');
  if (typing || document.querySelector('dialog[open]')) return;
  if (mod && (key === 'z' || key === 'y')) {
    e.preventDefault();
    if (key === 'y' || e.shiftKey) redo();
    else undo();
    return;
  }
  if (mod || e.altKey) return;
  if (e.key === ' ' && activeViewport) {
    e.preventDefault();
    activeViewport.setSpace(true);
    return;
  }
  if (e.key === '?') return showShortcuts();
  if (activeViewport && (e.key === '+' || e.key === '=')) return activeViewport.zoomIn();
  if (activeViewport && e.key === '-') return activeViewport.zoomOut();
  if (activeViewport && e.key === '0') return activeViewport.fit();
  const target = main.querySelector('[data-key="' + CSS.escape(key) + '"]');
  if (target && !target.disabled && target.offsetParent) {
    e.preventDefault();
    target.click();
  }
});
document.addEventListener('keyup', e => {
  if (e.key === ' ') activeViewport?.setSpace(false);
});

// --- start ----------------------------------------------------------------------

prefs.apply();
$('#home').innerHTML = icon('home');
$('#home').onclick = () => open('Home');
$('#switcher').onclick = () => launcher();
window.addEventListener('beforeunload', e => {
  drafts.store(workspace.docs.values());
  if ([...workspace.docs.values()].some(d => d.dirty)) {
    e.preventDefault();
    e.returnValue = '';
  }
});
try {
  await workspace.refresh();
} catch {
  offline = true;
  notice('Workspace unavailable. Start server.py to save files.');
}
let recovered = 0;
for (const draft of await drafts.all()) {
  if (workspace.docs.has(draft.id) || !app(draft.doc.kind)) continue;
  workspace.add({ ...draft.doc, dirty: true });
  recovered++;
}
drafts.watch(() => workspace.docs.values());
render();
if (recovered)
  notice(
    'Recovered ' +
      recovered +
      ' unsaved ' +
      (recovered === 1 ? 'file' : 'files') +
      ' from this device.',
  );

// Home-screen app and offline use (https or localhost only).
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
