// Unsaved changes are copied to IndexedDB on this device a moment after each
// edit, so a refresh, a closed tab or a dropped connection loses nothing.
// Drafts are per device; saving to the workspace removes the draft.

const DB_NAME = 'fieldwork-drafts';
let opening;

function database() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('drafts', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opening;
}

async function run(mode, action) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('drafts', mode);
    const request = action(tx.objectStore('drafts'));
    tx.oncomplete = () => resolve(request?.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export const all = () => run('readonly', store => store.getAll()).catch(() => []);
export const remove = id => run('readwrite', store => store.delete(id)).catch(() => {});
const put = draft => run('readwrite', store => store.put(draft));

const stored = new Map(); // id -> the JSON last written, to skip unchanged documents

function snapshot(doc) {
  const { dirty, ...data } = doc;
  return JSON.stringify(data);
}

// New documents nobody has touched yet (a sample, a blank file) are not worth a draft.
const untouched = new WeakMap(); // doc -> its contents when it was created

/** Remember a new document's starting contents, so it is only drafted once edited. */
export function created(doc) {
  untouched.set(doc, snapshot(doc));
}

/** Write drafts for every changed document whose contents differ from the last write. */
export async function store(documents) {
  for (const doc of documents) {
    if (!doc.dirty) continue;
    const json = snapshot(doc);
    if (untouched.get(doc) === json) continue;
    untouched.delete(doc);
    if (stored.get(doc.id) === json) continue;
    stored.set(doc.id, json);
    try {
      await put({ id: doc.id, doc: JSON.parse(json), savedAt: Date.now() });
    } catch {
      stored.delete(doc.id); // try again next time
    }
  }
}

export function forget(id) {
  stored.delete(id);
  return remove(id);
}

/** Keep drafts up to date: every couple of seconds, and when the page is hidden. */
export function watch(getDocuments, every = 2000) {
  const flush = () => store(getDocuments());
  setInterval(flush, every);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });
  window.addEventListener('pagehide', flush);
  return flush;
}
