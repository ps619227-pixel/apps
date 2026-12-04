# Apps

Each app is described by a manifest: a plain object that the shell (`web/studio.js`)
reads to build the launcher, Home, the file lists, the app bar and file import. To
add an app, create `web/apps/<name>.js`, export a manifest, and list it in
`registry.js`. The server accepts any new kind of document without changes; add a
validator in `validators.py` only once the format has settled.

The shell draws the app bar (Home, the app switcher, the file name, the save state,
undo and redo, Save, Export and the ⋯ menu). An app draws only what goes below it:
usually one tool strip (`<div class="options">`) and its editor.

| Field | Required | Meaning |
| --- | --- | --- |
| `kind` | yes | Document kind saved with each file, such as `'Kanban'`. Also the default title. |
| `title` | no | Name shown in the launcher and on Home, if different from `kind`. |
| `blurb` | yes | One line under the name on Home. |
| `icon` | yes | Name of the app's icon in `kit/icons.js`. |
| `accent` | yes | The app's colour, used behind its icon. |
| `exportLabel` | yes | Text on the Export button, such as `'PNG'`. |
| `sample` | no | `true` to open a sample document the first time the app opens. |
| `create(sample)` | yes | Returns the new document's fields, including `name`. The shell adds `id`, `kind`, `rev` and `dirty`. |
| `mount(main, doc, ctx)` | yes | Draws the editor into `main`. May be `async`. Returns the object described below. |
| `history` | no | `'snapshots'` to let the shell provide undo and redo by copying the whole document after each edit. Use it for small documents when the app has no undo of its own. |
| `prepare(doc, ctx)` | no | `async`. Load other documents the editor needs before it mounts. |
| `newFile(ctx)` | no | `async`. Ask for options (such as a size) and return a new document, or nothing to cancel. |
| `linked(doc)` | no | Other open documents to save in the same batch, such as a map's tileset. |
| `imports` | no | `[{ label, accept, test, read(file) }]`. `read` returns document fields from an uploaded file. |
| `thumbnail(doc)` | no | Returns (or resolves to) a canvas preview, usually from `kit/thumbnail.js`. Uploaded after each save and shown on Home. |
| `cover(canvas)` | no | Draws the app's picture, shown for files without a thumbnail. Return an HTML string to replace the canvas instead. |

`mount` returns any of:

- `export()`: runs when Export is pressed.
- `close()`: runs before another app or file replaces this one.
- `saved()`: runs after the document was saved.
- `undo()`, `redo()`, `canUndo()`, `canRedo()`: the app's own history, used by the
  app bar buttons, ⌘Z / ⇧⌘Z and two- and three-finger taps.

`ctx` gives every app the same services:

- `ctx.notice(text)` shows a short message.
- `ctx.open(kind, doc)` opens another app, optionally on a given document.
- `ctx.create(kind, sample)` makes a new unsaved document of any kind.
- `ctx.current(kind)` returns the document that app last had open, if any.
- `ctx.choose(title, label, options, selected)` asks for one choice and resolves to it, or to nothing.
- `ctx.viewport(stage, content)` adds zoom, pinch, pan and the floating zoom controls
  to a canvas. Call it each time the editor is drawn; the zoom is kept per document.
  A `.gridlines` element inside `content` gets a grid button.
- `ctx.settings` is `kit/settings.js`: `fingerDraws()`, the theme and text size.

An app marks its document as changed by setting `doc.dirty = true`. The shell
notices after each tap, click or keystroke, updates the save state, keeps a draft on
the device and saves to the workspace.

## The kit (`web/kit/`)

| Module | What it gives apps |
| --- | --- |
| `icons.js` | `icon(name)` outline icons and `appIcon(manifest)`. |
| `viewport.js` | Zoom and pan for canvases (use `ctx.viewport`). |
| `history.js` | Snapshot undo, used by the shell for `history: 'snapshots'`. |
| `palette.js` | `paletteMenu(colours, onPick)`: built-in and workspace palettes, mapped to the nearest colours. |
| `settings.js` | Suite-wide settings, such as `fingerDraws()`. |
| `thumbnail.js` | Helpers for `thumbnail(doc)`: `fitted`, `textThumb`, `svgImage`. |
| `kit.css` | Styles for the app bar, menus, launcher, Home and viewport controls. |

Shared tool keys come from `toolKeys` in `desk.js`: give a tool button
`data-key="b"` and the shell presses it when that key is typed.
