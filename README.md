# Fieldwork Studio

A personal Pixel and Map workspace. Requires Python 3.9 or later. All browser assets are included.

## Run on your computer

Open a terminal in the folder containing server.py and run:

    python3 server.py

Open http://127.0.0.1:8000 in your browser. Stop the server with Ctrl+C.

## Try on iPad

On a trusted private Wi-Fi network, start the server on the Mac with:

    python3 server.py --host 0.0.0.0

Open http://YOUR-MAC-IP:8000 on the iPad, substituting the Mac's Wi-Fi IP address (System Settings → Wi-Fi → Details → TCP/IP). Keep the Mac awake and allow incoming connections if macOS prompts. Everyone who can reach this port shares the same workspace. This prototype is intended for private use.

## Finding your way around

Every app shares one bar at the top: Home, the app switcher, the file's name (tap to rename) and whether it is saved, then Undo, Redo, Save, Export and the ⋯ menu. The ⋯ menu holds New, Open a file…, Import a file…, Duplicate, Versions…, Move to trash, Settings and Keyboard shortcuts. ⌘K (or the app switcher) opens any app or finds a file by name.

Canvas apps (Pixel, Map, Photo, Vector and CAD) zoom with the controls at the bottom right, a pinch, ⌘ + scroll or + and −. 0 fits the drawing to the screen. Move around with two fingers, with one finger when Finger draws is off, or by holding Space and dragging. A two-finger tap undoes and a three-finger tap redoes. Tool keys such as B (brush), E (eraser) and G (fill) work in every app; press ? for the full list.

Settings (in the ⋯ menu) has the Light, Dark and Cozy themes, Finger draws and larger text and buttons. Settings are kept per device. Home shows a preview of each recent file once it has been saved or opened.

## First test

1. Open Pixel. The first sheet has eight example tiles. Pick a colour and draw on the grass tile at the top left. To draw from scratch, choose New.
2. Open Map from the app switcher (the app's name at the top left) or press ⌘K. Select that grass tile and stamp it several times.
3. Choose Edit tileset, change the grass and return to Map. All the placements should show the edit. The tileset picker marks a sheet with unsaved changes.
4. Rename the map using its title. Choose Save and confirm the linked tileset save. Open Home on the other device (refresh an already-open tab after saving any drafts) and choose the map under Recent files.
5. Download in Map exports JSON. Download in Pixel exports its sheet as PNG. Keep them together using the tileset filename in the JSON. Cells are row-major, with -1 for empty and zero-based tile indices across the sheet.

## Prototype scope

Starter Pixel sheets are 64 × 32 pixels with a fixed 16-colour palette. Maps have 16 × 12 cells and use the tile size of the selected sheet. Both editors support undo per stroke. Device-local Continue remembers the last opened file. Switch apps freely inside one tab. Unsaved changes are kept on this device as drafts (see below); undo history lasts for the session.

Workspace files live in data/workspace.sqlite3 (an older workspace.sqlite3 beside server.py is moved there on the next start). Use `--db PATH` to choose another file. To back up the workspace, stop the server and copy that file. The data/ folder is not tracked by git. Starting from another folder or device with a separate server creates a separate workspace. PNG import, variable canvas sizes and gestures for pan and zoom are future work.

## Unsaved work, trash and history

Edits are copied to this browser's storage (IndexedDB) a couple of seconds after each change and when the tab is hidden, so a refresh, a closed tab or a dropped connection loses nothing. On the next start the studio reopens them and says how many it recovered. Drafts belong to one device; Save sends the file to the workspace and clears its draft. Untouched new files are not drafted.

Saving checks that nobody saved the same file from another device since you opened it. If someone did, or the file was moved to the trash, Save offers to keep your version as a separate copy instead of overwriting.

Files → organise lists every file with Duplicate, Versions, Discard changes and Delete. Delete moves a file to the trash, where it can be restored or deleted for good; trashed files are removed after 30 days. The server keeps the last 20 saved versions of each file, and Versions restores any of them. A Pixel sheet that a map uses cannot be deleted until the map uses another sheet.

## Home-screen app

The studio can be added to a home screen (Safari → Share → Add to Home Screen on iPad) and opens without browser bars. When served over https or from localhost it also works offline: app files are refreshed whenever the server is reachable, bundled libraries such as Pyodide are cached the first time they are used, and workspace files always come from the server. Over plain http on the LAN the iPad gets the home-screen icon but not offline use; serve it through https (for example Tailscale or Caddy) for that.

## For developers

Each app is described by a manifest in web/apps/ (see web/apps/README.md); the shell in studio.js builds the app bar, launcher, Home and file handling from them, and the shared kit in web/kit/ gives apps icons, zoom, undo, palettes, settings and thumbnails. Adding an app means adding a manifest and its editor module; the server accepts any document kind, and validators.py adds stricter checks for kinds that need them. The workspace API (web/workspace.js on the client) is:

| Method and path | Purpose |
| --- | --- |
| GET /api/files (`?trash=1`) | File list, metadata only |
| GET /api/files/ID | One full document |
| POST /api/files | Save up to 8 documents together, each checked against its revision |
| POST /api/files/ID/duplicate | Copy a saved file |
| DELETE /api/files/ID (`?forever=1`) | Move to the trash, or delete a trashed file for good |
| POST /api/files/ID/restore | Take a file out of the trash |
| GET /api/files/ID/versions(/REV) | Saved versions, or one of them |
| POST /api/files/ID/versions/REV/restore | Make an old version current |
| POST /api/blobs, GET /api/blobs/HASH | Store and fetch images and audio by content hash |
| POST, GET /api/files/ID/thumb | A file's preview image (PNG, WebP or JPEG, up to 256 KB) |

Run `npm test` and `npm run test:server` for the tests and `npm run format` before committing.

## Pencil and Material

Pixel and Map accept pen and mouse strokes by default. Turn on Finger draws in Settings to draw with a finger too; it applies to every canvas app on this device. Fingers can always operate the controls.

The first Material opens with a connected example. New starts an empty graph. Tap the background or + Nodes to see Generators, Processing and Outputs. Tap a palette item or drag it onto the board. Tap an output socket and then a compatible input socket, or choose the source in the receiving node’s inspector. Select a node to edit, move or remove it. Use the − and + controls for numeric properties.

Texture produces one tile. Variations produces a 2 × 2 sheet. Generators with a seed vary it across the four tiles. Select either connected output and choose Create Pixel sheet for an editable copy.

Name the material and choose Save to store the graph in the server workspace. Open a file… in the ⋯ menu lists workspace files and preserves open drafts. Export graph downloads a .material.json file. Import a file… opens a local .material.json as a new unsaved material. After updating, restart server.py so the new server can save and import material graphs.

## Photo and Vector

Photo opens a transparent 640 × 480 canvas. Import a PNG, JPEG or WebP from the Properties panel, annotate with Brush or Eraser, rotate the image and export PNG. Imports fit within 1280 pixels on the longest edge. The workspace saves the edited bitmap.

Vector starts with a transparent 640 × 480 artboard. Drag to create a rectangle or ellipse. Use Move to select and reposition a shape, then change its fill or delete it. SVG export preserves individual shapes. Both editors use the same Pencil and finger setting as Pixel and Map.

After installing this update, restart the Python server in the existing project folder to enable saving the new document types.

Pixel now includes sized square and round brushes, flood fill and a colour picker. In Material, Stripes generates a 64 × 64 sheet containing four seeded 32 × 32 tiles. Stripe width, gap, noise and colours control the result. In Vector, select Move to resize with corner handles. Duplicate, Forward and Backward act on the selected shape.

Material generators include adjustable Checker, linear Gradient, periodic Perlin noise and Voronoi distance. Use field seed and cell count to vary noise. Rotate accepts any image and turns each tile independently. Gradient has two colour stops. To tint Voronoi, connect it to Blend input A and a Solid colour to input B. Choose Multiply at 100%. Normal, Screen and Difference also accept two coloured branches.

Click the graph background to choose Full RGB, Studio, ENDESGA 32 or PICO-8. Colour map uses image brightness to look up a shade between its endpoints. In palette mode, Colour map and the final output snap to the selected swatches. Other processing nodes retain floating-point RGB between operations. Download PNG on the output preserves the rendered colours. Create Pixel sheet carries the palette into Pixel and Map. RGB images with more than 256 distinct colours can be downloaded as PNG or converted by choosing a material palette.

ENDESGA 32 by ENDESGA and PICO-8 by Lexaloffle are bundled from the [Lospec ENDESGA 32](https://lospec.com/palette-list/endesga-32) and [PICO-8](https://lospec.com/palette-list/pico-8) listings.

 Pixel's inspector has mirror and grid-spacing controls. In Vector, New offers artboard sizes including 64 × 64.

## Markdown

Open Markdown on the home screen to try the workshop note. Choose New for a blank document. Split shows your source and its rendered preview together. Write and Preview use the full editor width. Fenced code blocks accept language names such as python, javascript and sql. The theme in Settings changes both panes.

Choose Print in any view to print the rendered document or use the print dialog’s PDF option. Save stores the editable source in the shared workspace. Import a file… in the ⋯ menu opens a local .md, .markdown or .txt file as a draft. Export .md downloads the source.

## Map layers and collision

Map starts with one base layer. Use **+ Layer** in the tileset inspector to add up to two overlays. Stamps and the eraser affect the selected layer. The canvas draws the base first and the top overlay last. Select a numbered tile and tick **is solid** to mark every use of that ID in this map. Exported JSON includes ordered layer arrays and a list of solid tile IDs. The original `cells` array describes the base layer. Empty cells use -1.

## Spreadsheet

Open Spreadsheet to try the supplies budget, or choose New for two blank tabs. Tap a cell to edit its value or formula. Enter moves down and Tab moves across. Enter `=SUM(B2:B3)` to total a range, or `=Sheet1!B4*2` to use the first tab’s total on the second. Save keeps both sheets and their formulas together. Export tab CSV downloads the current tab’s values.

Select a cell and choose a fill colour to mark it. Enter a formula range and choose **Insert sum** or **Insert average** to write the formula into the selected cell. AVERAGE counts numeric cells including zero and skips blanks and text in ranges. Colours are stored per tab. CSV exports the calculated values.

## Code

Open Code for an editable Python demonstration. Use Text size for classroom projection. Guides marks every four indentation columns. Block also shades the block at the cursor. Tap a name in the right panel to mark matching identifiers, or use Names to hide the panel.

Run loads the bundled Pyodide runtime in a browser worker. Each run starts fresh. For an input() demo, expand Console and enter one answer per line before running. Stop ends the worker. Python scripts can use the bundled standard library. Save keeps editable source in the workspace. Import a file… accepts .py files and Export .py downloads the current script.

## CAD

Open Mounting plate, or choose New for a blank A4 landscape sheet. Drag a line, rectangle or circle with the mouse or Pencil. Select an outline to change its exact measurements or drag it to a new position. Dimension marks the distance between its two endpoints. Its endpoints can be edited independently of nearby geometry. Save keeps the drawing editable. Export SVG uses millimetres and omits the editor grid.

## Voxel

Open Voxel to edit Orchard apple or choose New for a blank 16 × 16 × 16 model. With Add active, tap the floor or a face to attach a cube. Turn the view to reach the other sides. Paint changes an entire cube, Pick samples its colour and Erase removes it. Save keeps an editable workspace copy. Export VOX downloads a voxel model with its palette.

## Audio

Play Dusk signal to hear a sustained bass drone on Voice A and an eight-step melody on Voice B. Open either voice to edit its oscillator, low-pass filter and envelope. Tap a piano-roll cell to place a note and tap it again for a rest. New starts with two empty patterns. Choose Drone to hear a sustained note immediately during playback.

Select a module to see its controls and input selectors. Tap a source’s right socket and then a destination’s left socket to replace that input. Choose Disconnected in the inspector to remove a cable. Solid cables carry sound and dashed cables carry modulation. For example, connect LFO A to both Cutoff CV on Filter A and Pitch CV on Oscillator B, then adjust the two depth controls independently. Connect an oscillator straight to an amplifier to bypass its filter. Drag blocks to rearrange the board. A muted voice can still supply its oscillator as a modulation source. Stop or switch apps to silence the patch. Save stores the settings and both patterns. Export WAV renders two repeats with a short fade at the end.

## Model

Open Model for a one-metre cube. New starts an empty mesh. Use + Cube to add another part. Pick Object, Vertex, Edge or Face, tap the model, then drag a coloured gizmo handle. Move snaps to the selected grid subdivision, and Rotate uses the inspector’s angle increment. Drag the background to orbit, use Pan to move the camera, or choose Top, Front or Side for orthographic alignment. Frame model brings all parts into view.

Choose a swatch to paint pixels directly on the surface with a mouse or Pencil. The UV panel shows the selected cube’s six 32 × 32 face tiles. Each cube keeps its own atlas when reshaped, so stretching a face also stretches its painted pixels. Save retains the editable geometry and paint. Export GLB downloads a textured model.

## Palette explorer and Pixel selections

Open Palette for an 8 × 8 colour grid. Select a square, choose a colour or enter a hex code, and press Set colour. Drag a swatch to move it or swap two colours. Move to… also works by tapping a destination. To build a ramp, place two colours in one row or column, select the first, choose Fill ramp to…, then tap the second. The intervening squares receive evenly spaced RGB steps. Save keeps the arrangement. Export HEX lists the occupied squares in reading order.

In Pixel, Sheet palette includes Studio, ENDESGA 32, PICO-8 and nonempty workspace palettes. Applying one copies its colours into the sheet and maps existing pixels to the nearest RGB swatch. Undo restores the previous palette and pixels. Voxel and Model have the same palette picker; changing their palette clears their undo history.

Choose Select and drag a rectangle. Drag inside to move it, or choose Copy, then Paste… and tap the destination. Copies work across Pixel sheets within this tab. Transparent source pixels leave the destination visible. Choose Text, type in the toolbar, choose a swatch and tap to stamp the original bitmap font.

## Other apps to add
Whiteboard
Canban
Worksheet generator (With openrouter LLM)
Slidev (genertor and LLM integration)
Strudel app (with presets and tools)
Cozy notes
Little Man computer
Font tool
Calculator (with graphing, and binary)
Flow chart - mermaid drawing tool