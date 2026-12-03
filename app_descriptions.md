# Applications descriptions

## A pixel art editor ----------------------------

A small pixel art editor for working on little spites and sprite sheets.

### Features to do:

- [ ] Select , copy , paste
- [ ] rotate 90, 180, -90
- [ ] line, rectangle, circle

Choose pallet (global across app)
Choose sprite size eg 8,16,24,32,64,128
Choose spritesheet and grid 
Global new pallet, add colour

Possible features or second app: very basic animation, eg 2,4,8 frames in a strip

Out of scope: blur, dither, gradient, and other advance features.


### Completed features
- [x] Adjustable display grid and visibility toggle
- [x] Mirror pencil, brush and eraser strokes horizontally, vertically or both
- [x] Paint brush with square and round tips
- [x] Paint can (fills a connected area of the same colour)
- [x] Colour picker
- [x] Pencil (can adjust size)
- [x] Eraser
- [x] Undo


## A little photo editor ----------------------------


## A little vector editor

A small vector editor for making icons, diagrams and simple game artwork. Build a drawing from shapes that can be selected, moved and recoloured individually. Export an SVG when the artwork is ready to use.

Working in the prototype:

- [x] Draw filled rectangles and ellipses by dragging with the Pencil or mouse.
- [x] Select a shape, move it, change its fill colour or delete it.
- [x] Undo an edit.
- [x] Save a drawing to the workspace and reopen it with the shapes still editable.
- [x] Export SVG with a transparent background.

- [x] Resize a selected shape with corner handles.
- [x] Duplicate a shape and move the copy.
- [x] Bring a shape forward or send it backward.

Proposed for the next pass:

- [ ] Draw a straight line. Set the outline colour and width, and allow shapes with no fill.
- [x] Choose the artboard size when creating a drawing, for example 64 × 64 for an icon.

Example to try: make a camera icon from a rectangle for the body and two circles for the lens. Resize one circle, bring it to the front, then export the icon and check that all three shapes remain editable.

Possible later features: polygons made by tapping corner points, grid snapping and a shared suite palette.

Suggested scope limit for the first pass: leave Bézier handles, boolean operations and freehand tracing for later review.


## A basic 3d modelling tool
For example like block bench
Where cubes can be placed on a grid and streched. Low ploy.

- [x] Create cubes and reshape objects, vertices, edges and faces using gizmos.
- [x] Metre grid with 10 or 16 subdivisions, movement snapping and incremental rotation.
- [x] Orbit, pan, zoom and orthographic top, front and side views.
- [x] Paint directly on the model with a pencil and palette. Inspect the six face tiles in the UV layout.
- [x] Save editable workspace models and export textured GLB.
- [ ] Repack UVs to maintain a fixed physical pixel density after reshaping.



## A node based material creator (for pixel art - not full size textures)

The aim of this tool is to create proceduaral sprite textures, eg for ground, walls, water, sci-fi

How it works. 
Drag and connect nodes with add, invert, colour etc
Some elements are procedural with settings, eg. stripes Stipe thickness, Gap thickness
Checker, brick, noise, etc.. 
Masks , rotate, etc
Generate variations if some of the componets have random elements eg noice, perlin, vorini

This is desingned to work on 64px sprites, 48, 32, 16 px

Would then be able to save or add to a sheet

### Material generators and transforms
- [x] Checker pattern node
- [x] Rotate node
- [x] Gradient - ie a linear gradient from 1 colour to another
- [x] Perlin noise
- [x] Voronoi distance field

### Completed
The starter graph can make a 32 × 32 striped floor tile
- [x] stripe node - adjust stripe width and gap (angle can be added later)
- [x] seeded noise
- [x] map two palette colours
- [x] generate four variations to a sheet.


Add independent nodes from the palette, drag them to arrange the graph and connect sockets or choose inputs in the inspector. Save and load editable graphs in the workspace, or export and upload a material JSON file. Texture outputs one tile and Variations outputs a 2 × 2 sheet. Rotate works in quarter-turns per tile. Blend accepts two image branches, including recoloured textures. Gradient has two colour stops and Solid colour can tint a texture through Multiply. Material palettes include Studio, ENDESGA 32, PICO-8 and Full RGB. Output nodes can download PNG or create an indexed Pixel sheet with up to 256 colours.

## A basic low poly 3d painter


## A tiny voxel modeller

Build a small coloured model in a 16 × 16 × 16 volume. Start with an apple to explore the tools, or choose New for an empty floor.

- Tap a ground square to place a cube. Tap a visible face to build upwards or sideways.
- Paint, pick a colour or erase individual cubes using the ENDESGA 32 palette.
- Rotate the isometric view in quarter-turns and toggle the floor grid.
- Undo and redo edits. Mouse and Pencil edit by default, with a finger editing switch.
- Save and load editable models in the workspace and export a single-model .vox file.


## A tiny audio workshop

A two-voice semi-modular synth for drones, short tunes and sound experiments.

- Each voice has a waveform, low-pass filter with resonance, amplifier with attack and release, and independent modulation oscillator.
- Run either voice as a held drone or an eight-step note sequence. Each piano roll holds one note or a rest per step. Both follow the same tempo.
- Drag the two sets of oscillator, LFO, filter and amplifier blocks around a shared patch board. Connect sockets or choose inputs in the inspector. Route audio across voices, bypass a filter, and send one modulator to several destinations with separate depth controls. The graph and positions save with the patch.
- Save both voices and patterns as one editable workspace patch. Export two pattern repeats to mono WAV.
- First test: play Dusk signal and slow Voice A’s LFO. Mute Voice B to hear the filter sweep on its own.


## A markdown editor

A workspace for writing notes, project documentation and printable handouts on Mac and iPad.

- **Writing views.** Open in Split with editable Markdown and a live preview. Switch to Write or Preview to use the full screen. Changing view keeps the source intact.
- **Document formatting.** Render headings, paragraphs, bold, italic, links, lists, block quotes, horizontal rules, tables, inline code and fenced code blocks.
- **Code examples.** Highlight language-labelled code in the preview and on paper. Unlabelled and unrecognised languages remain readable as preformatted text.
- **Appearance.** Follow the suite’s light or dark setting. Give source and rendered text independent scrolling.
- **Print.** Print the complete rendered document from any view, including Write. Use a light paper layout with readable headings, tables and wrapped code. The same action supports Save as PDF in browsers that provide it.
- **Files.** Create, rename, save and reopen Markdown documents in the shared workspace. Import a UTF-8 Markdown file as a draft and export the editable source as a .md file.

Acceptance example: write a heading, a short numbered exercise and a fenced Python example. Print from Write view, then reopen the saved document on the other device and edit its source.


## A small map editor (for basic games - eg pygame)


## A tiny CAD tool

A simple 2D drafting sheet for dimensioned sketches and small part layouts.

- Draw lines, rectangles and circles on an A4 landscape sheet in millimetres.
- Snap to a 5 mm grid or enter exact coordinates, widths, heights and radii in the inspector.
- Drag a dimension between two points to label the distance in millimetres. Dimensions are independent annotations.
- Select and move shapes, delete them or undo drawing edits. Mouse and Pencil draw by default, with optional finger drawing.
- Save editable drawings to the shared workspace and export a correctly sized SVG for other drawing tools.
- First test: open Mounting plate, select a hole, change its radius, save and reopen the drawing.


## A tiny spreadsheet

A small workbook for quick calculations, simple budgets and lists.

- **Workbook.** Two tabs, Sheet1 and Sheet2, each with eight columns (A–H) and 24 numbered rows.
- **Entry.** Tap or click a cell to edit its text, number or formula. Enter moves down and Tab moves across. A selected formula is visible for editing.
- **Calculations.** Start with an equals sign. Use arithmetic, parentheses, cell references and SUM over ranges. A reference such as `Sheet1!B4` can carry a total into the other tab.
- **Feedback.** Recalculate dependent cells when a value changes. Show errors for circular references, invalid formulas and division by zero. Optionally highlight negative numbers.
- **Files.** Save the named workbook and both tabs in the shared workspace. Export the current tab’s calculated values as CSV.
- **First test.** Enter 12 and 8 in B2 and B3. Put `=SUM(B2:B3)` in B4, then use `=Sheet1!B4*2` on Sheet2. Changing B2 to 15 should give 23 and 46.



## A tiny code editor

A Python editor for live classroom demonstrations. Students at the back of the room should be able to follow the current line, see exactly which statements belong to a block, and copy a name with the correct spelling.

- **Edit and project.** CodeMirror provides highlighted Python, numbered lines, four-space indentation and undo. Choose a type size up to 42 px and hide the reference panel when projecting.
- **See structure.** Toggle indentation guides or shade the innermost block at the cursor. Block headers and their bodies share a highlight. Colons are emphasised. The reference panel flags likely missing colons, empty blocks and inconsistent capitalisation.
- **Follow names.** The right panel lists identifiers and common built-ins used in the program. Select a name to highlight matching occurrences, preserving case.
- **Run a demo.** Execute the current source in a fresh browser-based Python runtime, show output and Python errors, and stop a running program. Optional input lines support simple input() demonstrations.
- **Files.** Start a blank script, save or load it from the shared workspace, and import or export a .py file.

## December feedback checklist

- [x] Files — browse workspace files grouped by app, with type icons and direct opening.
- [x] Markdown — formatting toolbar and image insertion for preview, print and export.
- [x] Pixel — brush size slider and a stable toolbar height when switching tools.
- [x] Pixel — rectangular selection, move, copy/paste, palette selection and pixel-font text.
- [x] Palette explorer — arrange and swap colour blocks, build ramps and use workspace palettes in Pixel.
- [ ] Pixel — zoom.
- [x] Pixel and Map — new-file dimensions. Map also offers a tileset file picker and displays zero-based tile IDs.
- [x] Map — up to three layers and tile solid flags.
- [x] Material — use the available graph area and select a cable to disconnect it.
- [ ] Photo — align controls with Pixel, top size slider, palette, three layers, selection and copy/paste, fill, shapes and text.
- [ ] Vector — lines and text.
- [x] Spreadsheet — cell colours, formula insertion buttons and AVERAGE.
- [ ] CAD — dimension end markers and horizontal, vertical or aligned dimensions, dashed lines and circles, rounded rectangles and arcs.
- [ ] Voxel — rotation, zoom, front/top/side views, exact isometric and 1:2 projection, palette, block size and front/isometric pixel renders.
- [ ] Model — perspective camera, calculate one shared UV map and individual Move, Rotate and Scale buttons.
- [ ] Font — brush-drawn handwriting and pixel-font editing.
- [ ] Calculator — basic calculations, function plotting and binary support.
