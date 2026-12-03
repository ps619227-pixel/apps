# The Apps
## Product brief and implementation plan · first draft

### Purpose

Make small creative jobs comfortable on iPad and desktop. A person can launch a tool, make something, save it and open it again from another device. When two tools understand the same artwork, moving between them should feel as easy as switching tools inside GoGame. Each editor should also be useful on its own.

### The first job

On iPad, draw a grass tile and a path tile on a small sprite sheet. Switch to Map, choose that sheet, and stamp a path across the grass. Return to Pixel, soften the path edge and switch back to Map. Every placement of that tile now shows the edit. Save the work, open the map on a Mac and see the same result. Download the sheet and map for use in a game.

### Home and editors

- **Home** opens first. Show an icon and name for each available app, plus a small Continue shortcut that names the last document. Add recent-file thumbnails if they help distinguish work at a glance. An empty workspace just shows the apps.
- **Pixel** starts with a transparent canvas, pencil, eraser, palette, undo and zoom. Add fill, eyedropper, selection, copy/paste and mirror after the handoff to Map works. Support PNG import and download. Use an existing editor as a layout reference when it becomes available.
- **Map** starts with one orthogonal tile layer and one sheet per map. Choose a tile size, pick a tile, then stamp or erase on the grid. Store tile positions and a reference to the sheet so that changing one tile updates each placement. Preserve empty cells distinctly from the first tile.
- Use a consistent Home control, file actions, palette controls, SVG icons and light/dark themes. Give icons accessible names. Test touch targets and drawing space on an actual iPad. A proposed input convention is Pencil to draw and two fingers to pan or zoom.

### Files and live resources

A workspace is a private collection of saved files on the server. The suite runs as one page with independently loaded editor modules. Both editors can look up an open sheet by its stable identifier. Keep editable document state outside editor views so switching tools preserves an unfinished drawing or map.

| Action or indicator | Proposed behaviour |
| --- | --- |
| Open from workspace | Load the latest saved version. If the file is already open here, reuse its current draft. |
| LIVE | The open resource is available to compatible tools in this tab and matches its saved version. |
| LIVE* | The current resource is available here and has unsaved changes, or has never been saved. Show “Unsaved” alongside the badge where someone chooses a resource. |
| Save | Write the document to the workspace. Clear the asterisk after the server confirms success. Another device can open or reload this version. |
| Save a map using an unsaved sheet | Offer “Save map and tileset” and name both documents. Publish the two revisions together. Cancelling leaves both drafts open. |
| Reload from workspace | Refresh from the saved version. Ask before replacing a changed draft. If another device has saved a newer revision, offer reload or save a copy. |
| Import / Download | Import a file as a new document. Download a portable copy of the current work. Downloading leaves the workspace save status intact. |

Give the saved sheet a stable ID so renaming it preserves map references. Keep map tile coordinates tied to the sheet grid. Warn before a sheet resize or grid change would invalidate placements. For export, use PNG plus a documented JSON map referencing the PNG by filename. Offer the pair together so the map works outside the suite.

### Proposed implementation

Use browser-native JavaScript modules and Canvas 2D for the first two tools, served by a small Python application. This fits the existing preference for running tools without Node on the host. Start with SQLite for document metadata, versions and small document payloads so a map and sheet can be committed together. Expose a narrow workspace API for listing, opening and saving documents. Each editor declares the document types it can open. Extract shared controls when the second editor needs them.

Assume one person using a private server reachable from both devices. A browser-only workspace is a possible later mode for offline work. Local draft recovery could also complement the server. For the first build, protect changed work when leaving and keep it available after a failed save. A private network or authenticated access is a prerequisite for hosting personal work beyond the local machine.

### Build sequence

| Milestone | Deliverable | Ready when |
| --- | --- | --- |
| 1. Home and workspace | Launcher, shared editor frame, workspace API, save status and Continue. | Save a sample document on one device and open it on the other. A stale save cannot overwrite a newer revision. |
| 2. Draw a sheet | Pixel canvas, pencil, eraser, palette, undo, zoom and PNG round trip. | Draw a transparent two-tile sheet on iPad, switch Home and resume it with its draft intact. Download and re-import the PNG with matching pixels. |
| 3. Make a map | Sheet chooser, grid, tile picker, stamp, erase and live preview. | Place one tile several times. Edit its pixels in Pixel and see every placement update in Map before saving. |
| 4. Finish the round trip | Linked save, reopen, reload and portable map export. | Reopen the saved map on desktop. Load the exported PNG and JSON in a small standalone reader and reproduce its layout. Test a failed connection and a conflicting edit. |
| 5. Refine from use | Try the complete job with Pencil, touch and mouse. Add the most-missed editing tools and assess recent thumbnails. | Make a small usable tileset and map in one sitting and record the points of friction before choosing a third app. |

### Decisions to confirm during the prototype

Start with a single personal workspace and explicit saves. Try one shared sprite sheet as the live resource, with individual tiles selected inside Map. Test whether a suggested 16 × 16 tile size, adjustable per map, fits the artwork. Revisit offline recovery, multiple projects, additional tools and optional AI integration after the first complete workflow.
