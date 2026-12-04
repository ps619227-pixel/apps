// Workspace client: the file list, the documents opened in this tab, and the
// server calls that change them. Apps never call the server directly.
//
// `files` holds the server's list (metadata only). `docs` holds full documents
// once something opens them, plus new documents that were never saved. A
// document object stays the same object while it is open, so apps can keep it.

const files = new Map();
export const docs = new Map();

export function newId() {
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

async function api(method, path, body) {
  const response = await fetch(path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let value;
  try {
    value = await response.json();
  } catch {
    value = 'The server sent an unexpected reply.';
  }
  if (!response.ok) {
    throw Object.assign(new Error(typeof value === 'string' ? value : 'Request failed'), {
      status: response.status,
    });
  }
  return value;
}

/** Fetch the file list. Clean open documents that were saved elsewhere are let go. */
export async function refresh() {
  const list = await api('GET', '/api/files');
  files.clear();
  for (const item of list) {
    files.set(item.id, item);
    const open = docs.get(item.id);
    if (open && !open.dirty && open.rev < item.rev) docs.delete(item.id);
  }
  for (const [id, doc] of docs) if (doc.rev > 0 && !files.has(id) && !doc.dirty) docs.delete(id);
  return list;
}

/** Saved files plus unsaved local ones, newest first. Each has id, kind, name, dirty, saved. */
export function list(kind) {
  const items = new Map();
  for (const meta of files.values()) items.set(meta.id, { ...meta, dirty: false, saved: true });
  for (const doc of docs.values()) {
    const meta = files.get(doc.id);
    items.set(doc.id, {
      id: doc.id,
      kind: doc.kind,
      name: doc.name,
      rev: doc.rev,
      updated: meta?.updated ?? Date.now() / 1000,
      thumb: meta?.thumb,
      dirty: doc.dirty,
      saved: !!meta,
    });
  }
  return [...items.values()]
    .filter(item => !kind || item.kind === kind)
    .sort((a, b) => b.updated - a.updated);
}

/** Note that a file's thumbnail changed (its stamp comes from the server). */
export function setThumb(id, stamp) {
  const meta = files.get(id);
  if (meta) meta.thumb = stamp;
}

export function has(id) {
  return files.has(id) || docs.has(id);
}

/** The full document, from this tab if it is open, otherwise from the server. */
export async function load(id) {
  if (docs.has(id)) return docs.get(id);
  const doc = await api('GET', '/api/files/' + id);
  if (docs.has(id)) return docs.get(id); // opened by another call meanwhile
  delete doc.deleted;
  const open = { ...doc, dirty: false };
  docs.set(id, open);
  return open;
}

/** Load every document of one kind (used for pickers such as tilesets and palettes). */
export async function loadKind(kind) {
  const results = await Promise.allSettled(list(kind).map(item => load(item.id)));
  return results.filter(r => r.status === 'fulfilled').map(r => r.value);
}

export function add(doc) {
  docs.set(doc.id, doc);
  return doc;
}

/** Save documents together. Updates rev and dirty on success; throws with .status on failure. */
export async function save(batch) {
  const payload = batch.map(({ dirty, ...doc }) => JSON.parse(JSON.stringify(doc)));
  const result = await api('POST', '/api/files', payload);
  const now = Date.now() / 1000;
  batch.forEach((doc, i) => {
    const { dirty, ...current } = doc;
    doc.dirty = JSON.stringify(current) !== JSON.stringify(payload[i]);
    doc.rev = result[doc.id];
    const thumb = files.get(doc.id)?.thumb;
    files.set(doc.id, {
      thumb,
      id: doc.id,
      kind: doc.kind,
      name: doc.name,
      rev: doc.rev,
      updated: now,
      size: 0,
    });
  });
  return result;
}

/** Give an open document a new identity so it saves as a separate file. */
export function detach(doc, suffix = ' copy') {
  docs.delete(doc.id);
  doc.id = newId();
  doc.rev = 0;
  doc.name = (doc.name + suffix).slice(0, 120);
  doc.dirty = true;
  docs.set(doc.id, doc);
  return doc;
}

/** Move a saved file to the trash, or forget an unsaved one. */
export async function remove(id) {
  if (files.has(id)) await api('DELETE', '/api/files/' + id);
  files.delete(id);
  docs.delete(id);
}

/** Drop unsaved changes so the saved version loads next time. */
export function discard(id) {
  docs.delete(id);
}

export async function duplicate(id) {
  const doc = docs.get(id);
  if (doc?.dirty || !files.has(id)) {
    const copy = add({ ...JSON.parse(JSON.stringify(doc)), dirty: true });
    return detach(copy);
  }
  const meta = await api('POST', '/api/files/' + id + '/duplicate', {});
  files.set(meta.id, meta);
  return meta;
}

export const versions = id => api('GET', '/api/files/' + id + '/versions');
export const version = (id, rev) => api('GET', '/api/files/' + id + '/versions/' + rev);

export async function restoreVersion(id, rev) {
  const current = files.get(id)?.rev;
  const result = await api('POST', '/api/files/' + id + '/versions/' + rev + '/restore', {
    rev: current,
  });
  docs.delete(id);
  await refresh();
  return result;
}

export const trash = () => api('GET', '/api/files?trash=1');

export async function restore(id) {
  await api('POST', '/api/files/' + id + '/restore', {});
  await refresh();
}

export const deleteForever = id => api('DELETE', '/api/files/' + id + '?forever=1');
