// Undo and redo by whole-document snapshots, for apps without their own
// history. The shell calls check() after each edit gesture; undo() and redo()
// put an earlier or later copy of the document back into the same object.

const ignored = new Set(['id', 'kind', 'rev', 'dirty']);
const snapshot = doc => JSON.stringify(doc, (key, value) => (ignored.has(key) ? undefined : value));

export function snapshots(doc, limit = 60) {
  const past = [],
    future = [];
  let last = snapshot(doc);

  function put(json) {
    const data = JSON.parse(json);
    for (const key of Object.keys(doc)) if (!ignored.has(key) && !(key in data)) delete doc[key];
    Object.assign(doc, data);
    doc.dirty = true;
    last = json;
  }

  return {
    /** Record the document if it changed since the last check. */
    check() {
      const now = snapshot(doc);
      if (now === last) return false;
      past.push(last);
      if (past.length > limit) past.shift();
      future.length = 0;
      last = now;
      return true;
    },
    undo() {
      this.check();
      if (!past.length) return false;
      future.push(last);
      put(past.pop());
      return true;
    },
    redo() {
      if (!future.length) return false;
      past.push(last);
      put(future.pop());
      return true;
    },
    canUndo: () => past.length > 0 || snapshot(doc) !== last,
    canRedo: () => future.length > 0,
  };
}
