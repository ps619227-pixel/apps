// Compact tool rail and inspector layout shared by the canvas editors.
import { icon } from './kit/icons.js';

// The suite's shared tool keys (see the keyboard list in Settings).
export const toolKeys = {
  Select: 'v',
  Move: 'm',
  Pencil: 'p',
  Brush: 'b',
  Eraser: 'e',
  Fill: 'g',
  Pick: 'i',
  Text: 't',
  Stamp: 's',
  Rectangle: 'r',
  Ellipse: 'o',
  Circle: 'o',
  Line: 'l',
  Dimension: 'd',
};

export function railButton(id, label) {
  const key = toolKeys[label];
  return (
    '<button class="tool" id="' +
    id +
    '"' +
    (key ? ' data-key="' + key + '" title="' + label + ' (' + key.toUpperCase() + ')"' : '') +
    '>' +
    icon(label.toLowerCase()) +
    '<small>' +
    label +
    '</small></button>'
  );
}
/** A button that shows the inspector on narrow screens, where it is hidden. */
export function panelsButton(label) {
  return (
    '<button id="panels" class="panels-toggle" aria-expanded="false">' +
    icon('panel') +
    ' ' +
    label +
    '</button>'
  );
}

export function deskMarkup(doc, pixel, tileSize) {
  const brush = pixel ? 'Pencil' : 'Stamp';
  const size = doc.w + ' × ' + doc.h;
  return `<div class="desk">
    <div class="rail" role="toolbar" aria-label="Drawing tools">${railButton('draw', brush)}${railButton('erase', 'Eraser')}${pixel ? ['Brush', 'Fill', 'Pick', 'Select', 'Text'].map(t => railButton(t, t)).join('') : ''}</div>
    <section class="workarea"><div class="options drawing-options"><strong id="toolname"></strong><span class="separator"></span>${pixel ? '<label id="sizelabel">Size <input type="range" id="brushsize" min="1" max="16" value="1"><output for="brushsize">1 px</output></label><select aria-label="Brush shape" id="tip"><option>Square</option><option>Round</option></select>' : '<small>' + tileSize + ' × ' + tileSize + ' px tiles</small>'}${pixel ? '<span class="pixel-actions" id="selection-tools" hidden><button id="copy-pixels">Copy</button><button id="paste-pixels">Paste…</button><button id="deselect-pixels">Deselect</button></span><label id="text-tools" hidden>Text <input id="pixel-text" maxlength="100" placeholder="Type, then tap canvas"></label>' : ''}<small class="options-end">${size} ${pixel ? 'px' : 'tiles'}</small>${panelsButton(pixel ? 'Colour' : 'Tileset')}</div>
      <div class="stage"><span class="canvaslabel">${size} / ${pixel ? 'INDEXED' : 'TILE MAP'}</span>
      <div class="surface"><canvas class="edit" aria-label="Drawing surface"></canvas><div class="gridlines"></div></div></div>
    </section><aside aria-label="${pixel ? 'Colour' : 'Tileset'} inspector"></aside></div>`;
}
