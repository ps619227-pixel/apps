// Geometry helpers and the binary file formats the apps export.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validShape, fromDrag, translate, samplePlan, planSVG } from '../web/cad.js';
import { voxFile, apple } from '../web/voxel.js';
import { wav } from '../web/audio-engine.js';
import { cube, meshData } from '../web/model-mesh.js';

const text = (bytes, start, length) => String.fromCharCode(...bytes.slice(start, start + length));

test('the CAD sample plan is valid and exports a millimetre SVG', () => {
  const plan = samplePlan();
  assert.ok(plan.every(validShape));
  const svg = planSVG(plan);
  assert.match(svg, /width="297mm" height="210mm"/);
  assert.match(svg, /140 mm/);
});

test('dragging a rectangle backwards still gives a positive size', () => {
  const r = fromDrag('Rectangle', { x: 50, y: 40 }, { x: 20, y: 10 });
  assert.deepEqual(r, { type: 'Rectangle', x: 20, y: 10, w: 30, h: 30 });
});

test('a circle is limited to the sheet', () => {
  const c = fromDrag('Circle', { x: 5, y: 100 }, { x: 60, y: 100 });
  assert.equal(c.r, 5);
  assert.ok(validShape(c));
});

test('moving a shape stops at the sheet edge', () => {
  const moved = translate({ type: 'Rectangle', x: 10, y: 10, w: 20, h: 20 }, -50, 500);
  assert.equal(moved.x, 0);
  assert.equal(moved.y, 210 - 20);
});

test('shapes off the sheet or with no size are invalid', () => {
  assert.equal(validShape({ type: 'Rectangle', x: 290, y: 0, w: 20, h: 5 }), false);
  assert.equal(validShape({ type: 'Line', x: 5, y: 5, x2: 5, y2: 5 }), false);
  assert.equal(validShape({ type: 'Spline', x: 1, y: 1 }), false);
});

test('a VOX file has the MagicaVoxel header and one entry per cube', () => {
  const cubes = apple(),
    count = Object.keys(cubes).length,
    bytes = voxFile(cubes),
    view = new DataView(bytes.buffer);
  assert.equal(text(bytes, 0, 4), 'VOX ');
  assert.equal(view.getUint32(4, true), 150);
  assert.equal(text(bytes, 8, 4), 'MAIN');
  assert.equal(text(bytes, 20, 4), 'SIZE');
  assert.equal(text(bytes, 44, 4), 'XYZI');
  assert.equal(view.getUint32(56, true), count);
  assert.equal(text(bytes, 60 + count * 4, 4), 'RGBA');
  assert.equal(bytes.length, 60 + count * 4 + 1036);
});

test('a WAV file is 16-bit mono PCM with clipped samples', () => {
  const buffer = wav([0, 0.5, 2, -2], 22050),
    v = new DataView(buffer),
    bytes = new Uint8Array(buffer);
  assert.equal(text(bytes, 0, 4), 'RIFF');
  assert.equal(text(bytes, 8, 8), 'WAVEfmt ');
  assert.equal(v.getUint16(22, true), 1);
  assert.equal(v.getUint32(24, true), 22050);
  assert.equal(v.getUint32(40, true), 8);
  assert.equal(v.getInt16(48, true), 32767);
  assert.equal(v.getInt16(50, true), -32767);
});

test('a cube mesh has 6 faces of 2 triangles with UVs in range', () => {
  const { positions, uvs } = meshData(cube());
  assert.equal(positions.length, 6 * 6 * 3);
  assert.equal(uvs.length, 6 * 6 * 2);
  assert.ok(uvs.every(n => n >= 0 && n <= 1));
});
