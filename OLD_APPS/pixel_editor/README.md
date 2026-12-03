# Pixel Desk

A lightweight pixel editor for game assets, mouse and Apple Pencil. No installation or npm build is needed.

## Start on your Mac

Open a terminal in this folder and run:

```sh
python3 serve.py
```

Open **http://localhost:8000** on the Mac. On your iPad, connect to the same Wi-Fi and open **http://YOUR_MAC_IP:8000** in Chrome or Safari. Find the Mac's IP under System Settings → Wi-Fi → Details → TCP/IP. Allow local network connections if macOS asks. Keep the server terminal running. Stop it with Ctrl+C.

For a different port, run `python3 serve.py --port 8080`.

## Hostinger

Upload `index.html`, `style.css`, `app.js`, `core.js`, `font.js`, `palettes.js`, `assets.js`, and `library-ui.js` to a web folder on your existing host. The app is static and needs no server-side runtime. Use your existing HTTPS configuration and access controls if you want the URL kept private. The Python server is intended for local testing.

## First version

- Pencil, eraser, fill, colour picker, line, rectangle and ellipse; solid or outlined shapes.
- Rectangular selection, copy/cut/paste, delete and drag to move. Drawing and fill respect the selection. Clipboard is internal to this app.
- Original 5 × 7 bitmap text with upper/lowercase, numbers and common punctuation. Text becomes pixels when placed.
- Indexed mode with palette editing, adding and deleting colours; RGB mode with arbitrary colours.
- Built-in 4-colour grayscale and ENDESGA 8/16/32/64 palettes, with source links in the editor.
- Layers with visibility, order and names; undo/redo for document edits.
- Custom grid dimensions, 8/16/32/64 presets and optional individual pixel lines.
- Integer zoom from 100% to 6400%; pan with fingers or mouse. Pinch snaps to integer zoom.
- PNG import/export and `.pixel` project files retaining layers and palettes.
- Browser recovery copy of the latest document. Download project files for durable copies and transfers between devices.

## Controls

Apple Pencil draws; fingers pan and pinch. Enable **Finger draws** to draw with a finger. Mouse wheel pans; Ctrl/Command + wheel zooms. Space + drag or the Pan tool moves the view.

Select a rectangle, then drag inside it to move the selected pixels on the active layer. Paste places copied pixels at the top left and selects them so you can move them.

In indexed mode, use **Edit** to change the selected palette colour and all pixels using it. Deleting a colour remaps it to the nearest remaining colour. Replacing a palette matches existing artwork to its nearest colours. RGB pixels keep their colours when the palette changes. RGB-to-indexed conversion removes partial transparency; fully transparent pixels stay transparent.

Keyboard shortcuts are listed under **?** in the app. PNG export combines visible layers at the document's original dimensions. PNG import opens as RGB and retains partial transparency.

## Version 2: fonts and icon stamps

Refresh the browser after updating the files. The sidebar now starts with **Asset library**; use **Panels** to reveal it on smaller screens.

### Pixel fonts

Open **Fonts** in the library, or the font button beside the Text tool's text field. Choose a saved font, edit the built-in font, duplicate it, or use **New template** to create a blank alphabet with cells from 1 × 1 to 16 × 16 pixels. The character grid includes uppercase, lowercase, numbers and punctuation.

Select a character and draw in its enlarged cell using Pencil, mouse or finger. Start on an empty pixel to draw; start on a lit pixel to erase. You can also enable **Erase** explicitly. Each stroke can be undone/redone, and **Clear glyph** empties one character. **Advance** controls how far the next character starts, in pixels. The final row can be used for descenders. The sample text previews your changes live.

**Save & use font** saves to the device library and chooses the font for the Text tool. Editing the built-in font saves a custom copy. The selected font is embedded in `.pixel` projects and recovery files; old version 1 projects still open. Already-painted text stays as pixels, so font edits affect subsequently placed text. The editor's Cancel button discards the draft.

### Icon library

Draw an icon, select its bounds, then click **Save icon** beneath the canvas. With no selection, it saves the whole canvas. Choose the active layer or all visible layers; icons can be up to 128 × 128 pixels and retain transparent pixels and original colours.

Open **Icons / stamps**, select an icon and click **Use stamp**. Tap/click to place copies on the active layer. Placement starts at the tapped pixel, clips at canvas edges and can be undone. The toolbar offers horizontal/vertical flips, quarter-turn rotation and **Recolour** to use the current drawing colour. RGB mode retains original colours; indexed mode maps them to the nearest palette entries. The library lets you rename or remove icons. Removing a library asset leaves artwork already drawn intact.

### Transfer and backup

Fonts and icons are saved in this browser on this device, across projects. They do not automatically sync between Mac and iPad. Use **Export library** to download a `.pixelassets` file, move it to the other device and choose **Import**. Imports merge with your existing library, keep different versions and skip identical assets. There is room for 64 custom fonts and 128 icons. Export regularly: browser storage may be cleared or fill up; the UI reports when local saving is unavailable.

## Limits and next stages

Canvas size: 1–512 pixels per side; up to 32 layers and 256 palette colours. History retains up to 40 edits. Recovery is browser/device-specific and can be cleared by browser settings; it is not server storage.

Basic sprite animation (2/4/8/16 frames) remains planned for version 3. The built-in font is original, not the Aseprite font. Version 1 was tested successfully by the owner on Mac and iPad in both orientations; version 2 has browser checks at iPad portrait/landscape sizes and still needs physical Pencil testing.

## Checks

With Node installed, run `node tests/core.test.cjs` and `node tests/assets.test.cjs`. These check core colour operations, fill boundaries, line continuity, bitmap text fidelity, icon transforms and clipping, library merging, and project/font validation. Node is not required to run or host the app.
