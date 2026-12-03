import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dab, flood } from '../web/pixeltools.js';
import { copyRect, placeRect } from '../web/pixel-selection.js';
import { colourMap, fillRamp } from '../web/palette.js';

const blank = (w, h, fill = -1) => ({ w, h, cells: Array(w * h).fill(fill) });
const at = (doc, x, y) => doc.cells[y * doc.w + x];

test('a size-1 dab paints one pixel', () => {
  const doc = blank(4, 4);
  dab(doc, 1, 2, 1, false, 5);
  assert.equal(at(doc, 1, 2), 5);
  assert.equal(doc.cells.filter(c => c === 5).length, 1);
});

test('a square dab is clipped at the canvas edge', () => {
  const doc = blank(4, 4);
  dab(doc, 0, 0, 3, false, 1);
  assert.equal(doc.cells.filter(c => c === 1).length, 4);
});

test('a round dab leaves the corners of its square', () => {
  const doc = blank(9, 9);
  dab(doc, 4, 4, 5, true, 1);
  assert.equal(at(doc, 4, 4), 1);
  assert.equal(at(doc, 2, 2), -1);
});

test('mirror Both paints all four quadrants', () => {
  const doc = blank(8, 8);
  dab(doc, 1, 1, 1, false, 3, 'Both');
  for (const [x, y] of [
    [1, 1],
    [6, 1],
    [1, 6],
    [6, 6],
  ])
    assert.equal(at(doc, x, y), 3);
});

test('flood fill stays inside a closed outline', () => {
  const doc = blank(5, 5, 0);
  for (let i = 0; i < 5; i++) doc.cells[2 * 5 + i] = 9; // a wall across row 2
  flood(doc, 0, 0, 4);
  assert.equal(at(doc, 4, 1), 4);
  assert.equal(at(doc, 0, 3), 0);
  assert.equal(at(doc, 2, 2), 9);
});

test('filling with the same colour changes nothing', () => {
  const doc = blank(3, 3, 2);
  flood(doc, 1, 1, 2);
  assert.deepEqual(doc.cells, Array(9).fill(2));
});

test('copy then paste keeps transparent pixels see-through', () => {
  const src = blank(3, 2);
  src.cells = [1, -1, 2, 3, 4, -1];
  const clip = copyRect(src, { x: 0, y: 0, w: 3, h: 2 }, [
    '#000000',
    '#111111',
    '#222222',
    '#333333',
    '#444444',
  ]);
  const dest = blank(4, 3, 0);
  placeRect(dest, clip, 1, 1, clip.colours);
  assert.deepEqual(dest.cells, [0, 0, 0, 0, 0, 1, 0, 2, 0, 3, 4, 0]);
});

test('pasting into another palette maps to the nearest colours', () => {
  const clip = { w: 1, h: 1, cells: [0], colours: ['#ff0000'] };
  const dest = blank(1, 1);
  placeRect(dest, clip, 0, 0, ['#000000', '#ee1111']);
  assert.equal(dest.cells[0], 1);
});

test('colourMap is the identity for the same palette', () => {
  assert.deepEqual(colourMap(['#000000', '#ffffff'], ['#000000', '#ffffff']), [0, 1]);
});

test('fillRamp blends evenly along a row', () => {
  const slots = Array(64).fill(null);
  slots[0] = '#000000';
  slots[4] = '#ffffff';
  assert.equal(fillRamp(slots, 0, 4), true);
  assert.deepEqual(slots.slice(1, 4), ['#404040', '#808080', '#bfbfbf']);
});

test('fillRamp refuses diagonals and neighbours', () => {
  const slots = Array(64).fill('#123456');
  assert.equal(fillRamp(slots, 0, 9), false);
  assert.equal(fillRamp(slots, 0, 1), false);
});
