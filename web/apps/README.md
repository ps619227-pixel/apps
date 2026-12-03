# Apps

Each app is described by a manifest: a plain object that the shell (`web/studio.js`)
reads to build the navigation, Home, the file lists, New / Save / Export and file
import. To add an app, create `web/apps/<name>.js`, export a manifest, and list it
in `registry.js`. The server accepts any new kind of document without changes; add
a validator in `validators.py` only once the format has settled.

| Field | Required | Meaning |
| --- | --- | --- |
| `kind` | yes | Document kind saved with each file, such as `'Kanban'`. Also the default title. |
| `title` | no | Name shown in the navigation and on Home, if different from `kind`. |
| `blurb` | yes | One line under the name on Home. |
| `glyph` | yes | Short symbol for file lists (replaced by SVG icons in Phase 2). |
| `exportLabel` | yes | Text on the Export button, such as `'PNG'`. |
| `sample` | no | `true` to open a sample document the first time the app opens. |
| `create(sample)` | yes | Returns the new document's fields, including `name`. The shell adds `id`, `kind`, `rev` and `dirty`. |
| `mount(main, doc, ctx)` | yes | Draws the editor into `main`. May be `async` (to load a large module only when needed). Returns `{ export, close, saved }`, all optional. |
| `prepare(doc, ctx)` | no | `async`. Load other documents the editor needs before it mounts. |
| `newFile(ctx)` | no | `async`. Ask for options (such as a size) and return a new document, or nothing to cancel. |
| `linked(doc)` | no | Other open documents to save in the same batch, such as a map's tileset. |
| `afterSave` | no | `'state'` to update only the Saved label after saving. By default the editor is drawn again. |
| `imports` | no | `[{ label, accept, test, read(file) }]`. `read` returns document fields from an uploaded file. |
| `cover(canvas)` | no | Draws the Home card. Return an HTML string to replace the canvas instead. |

`ctx` gives every app the same services:

- `ctx.notice(text)` shows a short message.
- `ctx.open(kind, doc)` opens another app, optionally on a given document.
- `ctx.create(kind, sample)` makes a new unsaved document of any kind.
- `ctx.current(kind)` returns the document that app last had open, if any.
- `ctx.choose(title, label, options, selected)` asks for one choice and resolves to it, or to nothing.

An app marks its document as changed by setting `doc.dirty = true`. The shell keeps
a draft of changed documents on the device and saves them to the workspace.
