// Compact tool rail and inspector layout shared by both editors.
const paths = {
  Select: 'M3 3h5m3 0h4m3 0h3v5m0 3v4m0 3v3h-5m-3 0H8m-3 0H3v-5m0-3V8',
  Text: 'M4 7V4h16v3M12 4v16m-4 0h8',
  Fill: 'm3 12 8-8 9 9-8 8z M7 4l6 7 M5 14h13 M20 16q-4 5 0 5t0-5',
  Pick: 'm4 16 11-11 4 4L8 20H4z M12 5l7 7',

  Brush: 'M9 14 19 3l2 2-9 12 M9 14c-5-1-3 5-7 6 7 2 11-1 10-4z',
  Move: 'M12 2v20 M2 12h20 M8 6l4-4 4 4 M8 18l4 4 4-4 M6 8l-4 4 4 4 M18 8l4 4-4 4',
  Rectangle: 'M3 5h18v14H3z',
  Ellipse: 'M21 12a9 7 0 1 0-18 0 9 7 0 1 0 18 0',

  Pencil: 'M4 16 15 5l4 4L8 20H4z M13 7l4 4',
  Eraser: 'm3 14 9-10 8 7-8 10H9z M8 9l8 7 M11 21h10',
  Stamp: 'M5 15h14v5H5z M8 15v-3h3V8a3 3 0 1 1 3 0v4h2v3',
};
export function railButton(id, label) {
  return (
    '<button class="tool" id="' +
    id +
    '"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
    paths[label] +
    '"/></svg><small>' +
    label +
    '</small></button>'
  );
}
export function deskMarkup(doc, pixel, tileSize) {
  const brush = pixel ? 'Pencil' : 'Stamp';
  const size = doc.w + ' × ' + doc.h;
  return `<div class="documentbar">
    <input id="name" aria-label="Document name" maxlength="80">
    <small>${size} ${pixel ? 'px' : 'tiles'}</small>
    <span id="state" class="badge"></span><button id="undo">↶ Undo</button>
    <button id="panels" aria-expanded="false">${pixel ? 'Colour' : 'Tileset'}</button>
  </div><div class="desk">
    <div class="rail" role="toolbar" aria-label="Drawing tools">${railButton('draw', brush)}${railButton('erase', 'Eraser')}${pixel ? ['Brush', 'Fill', 'Pick', 'Select', 'Text'].map(t => railButton(t, t)).join('') : ''}</div>
    <section class="workarea"><div class="options drawing-options"><strong id="toolname"></strong><span class="separator"></span>${pixel ? '<label id="sizelabel">Size <input type="range" id="brushsize" min="1" max="16" value="1"><output for="brushsize">1 px</output></label><select aria-label="Brush shape" id="tip"><option>Square</option><option>Round</option></select>' : '<small>' + tileSize + ' × ' + tileSize + ' px</small>'}${pixel ? '<span class="pixel-actions" id="selection-tools" hidden><button id="copy-pixels">Copy</button><button id="paste-pixels">Paste…</button><button id="deselect-pixels">Deselect</button></span><label id="text-tools" hidden>Text <input id="pixel-text" maxlength="100" placeholder="Type, then tap canvas"></label>' : ''}<label class="finger"><input type="checkbox" id="finger"> Finger draws</label></div>
      <div class="stage"><span class="canvaslabel">${size} / ${pixel ? 'INDEXED' : 'TILE MAP'}</span>
      <div class="surface"><canvas class="edit" aria-label="Drawing surface"></canvas><div class="gridlines"></div></div></div>
      <footer><span>${pixel ? 'Sprite sheet' : 'Tile map'}</span><label><input type="checkbox" id="grid"> Show tile grid</label></footer>
    </section><aside aria-label="${pixel ? 'Colour' : 'Tileset'} inspector"></aside></div>`;
}
