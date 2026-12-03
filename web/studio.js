// The shell: navigation, Home, the file organiser, and New / Save / Export.
// Everything app-specific comes from the manifests in ./apps.
import { apps, app, title } from './apps/registry.js';
import * as workspace from './workspace.js';
import * as drafts from './drafts.js';

const $ = s => document.querySelector(s),
  main = $('#main'),
  current = {}; // kind -> id of the document that app last had open
let view = 'Home',
  lastId = localStorage.lastDoc,
  busy = false,
  timer,
  mounted = null, // what the open app's mount() returned
  renderId = 0;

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

const ctx = { notice, open, create, current: currentDoc, choose };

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

function render() {
  const generation = ++renderId;
  mounted?.close?.();
  mounted = null;
  document.body.classList.toggle('markdown-open', view === 'Markdown');
  document.body.classList.remove('showpanels');
  main.className = view === 'Home' || view === 'Files' ? 'home' : 'editor';
  const manifest = app(view);
  $('#actions').innerHTML =
    view === 'Files'
      ? ''
      : view === 'Home'
        ? '<button id="load">Load</button>'
        : '<button id="new">New</button><button id="load">Load</button><button id="save">Save project</button><button class="primary" id="export">Export ' +
          escape(manifest.exportLabel) +
          ' ↗</button>';
  if ($('#load')) $('#load').onclick = () => fileBrowser(false);
  $('#nav').innerHTML = ['Home', 'Files', ...apps.map(a => a.kind)]
    .map(
      v =>
        '<button class="' +
        (view === v ? 'on' : '') +
        '" data-view="' +
        v +
        '">' +
        escape(title(v)) +
        '</button>',
    )
    .join('');
  $('#nav')
    .querySelectorAll('button')
    .forEach(b => (b.onclick = () => open(b.dataset.view)));
  if (view === 'Home') return home();
  if (view === 'Files') return fileBrowser(true);

  const doc = currentDoc(view),
    exportButton = $('#export');
  $('#new').onclick = async () => {
    const next = manifest.newFile ? await manifest.newFile(ctx) : create(view);
    if (next) open(next.kind, next);
  };
  $('#save').onclick = () => save(doc);
  exportButton.disabled = true;
  Promise.resolve(manifest.mount(main, doc, ctx)).then(result => {
    if (generation !== renderId) return result?.close?.();
    mounted = result || null;
    if (result?.export) exportButton.onclick = result.export;
    exportButton.disabled = !exportButton.onclick;
  });
}

function home() {
  const files = workspace.list(),
    last = files.find(f => f.id === lastId);
  main.innerHTML =
    '<div class="heading"><h1>Your workspace</h1>' +
    (last ? '<button id="resume">Continue · ' + escape(last.name) + ' →</button>' : '') +
    '</div><div class="apps">' +
    apps
      .map(
        a =>
          '<button class="card" data-app="' +
          a.kind +
          '"><canvas class="art" aria-hidden="true"></canvas><div class="caption"><div><h3>' +
          escape(title(a.kind)) +
          '</h3><small>' +
          escape(a.blurb) +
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
        f =>
          '<button class="file" data-id="' +
          escape(f.id) +
          '"><b>' +
          escape(f.name) +
          '</b><small>' +
          escape(f.kind) +
          ' · ' +
          status(f) +
          '</small></button>',
      )
      .join('') +
    '</div>' +
    (!files.length ? '<p class="empty">Open Pixel or Map to start your first file.</p>' : '');
  main.querySelectorAll('.card').forEach(b => {
    const manifest = app(b.dataset.app),
      canvas = b.querySelector('canvas');
    const replacement = manifest.cover?.(canvas);
    if (typeof replacement === 'string') canvas.outerHTML = replacement;
    b.onclick = () => open(b.dataset.app);
  });
  main.querySelectorAll('.file').forEach(b => (b.onclick = () => openFile(b.dataset.id)));
  $('#organise').onclick = () => open('Files');
  if (last) $('#resume').onclick = () => openFile(last.id);
}

const status = f => (!f.saved ? 'Never saved' : f.dirty ? 'Unsaved changes' : 'Saved');

// --- saving --------------------------------------------------------------

function afterSave(doc) {
  if (currentDoc(view) !== doc) return;
  if (mounted?.saved) mounted.saved();
  else if (app(view).afterSave === 'state') {
    const state = $('#state');
    if (state) state.textContent = doc.dirty ? 'Unsaved' : 'Saved';
  } else render();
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
  try {
    await workspace.save(batch);
    for (const d of batch) if (!d.dirty) drafts.forget(d.id);
    afterSave(doc);
    notice('Saved to workspace');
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
    notice(
      error.status
        ? error.message
        : 'Could not reach the workspace. Your changes are kept on this device.',
    );
  } finally {
    busy = false;
  }
}

// --- file organiser and Load dialog --------------------------------------

function fileBrowser(page) {
  const box = document.createElement(page ? 'section' : 'dialog');
  box.className = page ? 'organiser' : 'file-browser';
  const accept = apps.flatMap(a => (a.imports || []).map(i => i.accept)).join(',');
  const labels = apps.flatMap(a => (a.imports || []).map(i => i.label));
  box.innerHTML =
    '<div class="sectionhead"><h2>Load file</h2><button class="close">Close</button></div><label class="sheetlabel">Workspace files<select></select></label><div class="file-list"></div><p class="file-status" role="status">Loading workspace…</p><button class="upload">Upload ' +
    escape(labels.join(', ').replace(/, ([^,]*)$/, ' or $1')) +
    '…</button><input type="file" hidden>';
  box.querySelector('[type=file]').accept = accept;
  if (page) {
    main.replaceChildren(box);
    box.querySelector('h2').textContent = 'File organiser';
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
  select.value = page || view === 'Home' ? 'All files' : view;

  function row(item, actions) {
    const line = document.createElement('div');
    line.className = 'file-row';
    const button = document.createElement('button');
    button.className = 'file';
    const icon = document.createElement('span'),
      name = document.createElement('strong'),
      meta = document.createElement('small');
    icon.className = 'file-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = app(item.kind)?.glyph || '▤';
    name.textContent = item.name;
    meta.textContent =
      title(item.kind) + ' · ' + (item.deleted ? when(item.deleted) : status(item));
    button.append(icon, name, meta);
    line.append(button);
    if (actions.length) {
      const tools = document.createElement('span');
      tools.className = 'file-actions';
      for (const [label, action] of actions) {
        const b = document.createElement('button');
        b.textContent = label;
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
            () =>
              act(async () => {
                await workspace.restore(item.id);
                notice('Restored “' + item.name + '”');
              }),
          ],
          [
            'Delete for good',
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
        () =>
          act(async () => {
            const copy = await workspace.duplicate(item.id);
            notice('Made “' + copy.name + '”');
          }),
      ],
    ];
    if (item.saved) actions.push(['Versions', () => showVersions(item, list)]);
    if (item.saved && item.dirty)
      actions.push([
        'Discard changes',
        () => {
          if (!confirm('Discard the unsaved changes to “' + item.name + '”?')) return;
          workspace.discard(item.id);
          drafts.forget(item.id);
          list();
        },
      ]);
    actions.push([
      item.saved ? 'Delete' : 'Discard',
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
  const input = q('[type=file]');
  q('.upload').onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      if (file.size > 12000000) throw Error('File is too large.');
      const match = apps
        .flatMap(a => (a.imports || []).map(i => [a, i]))
        .find(([, i]) => i.test.test(file.name));
      if (!match) throw Error('This kind of file cannot be imported yet.');
      const [manifest, importer] = match;
      const fields = await importer.read(file);
      if (!visible()) return;
      const draft = create(manifest.kind);
      Object.assign(draft, { name: file.name.replace(/\.[^.]+$/, '') || draft.name }, fields);
      dismiss();
      open(manifest.kind, draft);
      notice('Imported as a draft. Save to add it to the workspace.');
    } catch (e) {
      statusLine.textContent = e.message;
      input.value = '';
    }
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

// --- start ----------------------------------------------------------------

$('#brand').onclick = () => open('Home');
document.body.classList.toggle('dark', localStorage.theme !== 'light');
$('#theme').onclick = () => {
  localStorage.theme = document.body.classList.toggle('dark') ? 'dark' : 'light';
};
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
