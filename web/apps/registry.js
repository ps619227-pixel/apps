// Every app in the suite, in launcher order. To add an app, write a manifest
// in this folder and add it here. See apps/README.md for the manifest fields.
import { pixel, map } from './grid.js';
import material from './material.js';
import { photo, vector } from './art.js';
import markdown from './markdown.js';
import spreadsheet from './spreadsheet.js';
import code from './code.js';
import cad from './cad.js';
import voxel from './voxel.js';
import audio from './audio.js';
import model from './model.js';
import palette from './palette.js';

export const apps = [
  pixel,
  map,
  material,
  photo,
  vector,
  markdown,
  spreadsheet,
  code,
  cad,
  voxel,
  audio,
  model,
  palette,
];

const byKind = new Map(apps.map(app => [app.kind, app]));
export const app = kind => byKind.get(kind);
export const title = kind => byKind.get(kind)?.title ?? kind;
