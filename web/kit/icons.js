// The suite's icon set: 24 × 24 outline icons, 1.6 stroke, round joins.
// icon('undo') returns SVG markup; appIcon(manifest) draws an app's mark on
// its accent colour. Add new icons here so every app shares one style.

const dot = (x, y, r = 1.1) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const circle = (x, y, r) => dot(x, y, r);

export const paths = {
  // shell
  home: 'M3 11 12 3l9 8 M5 9.5V21h5v-6h4v6h5V9.5',
  apps: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
  more: dot(5, 12, 1.3) + dot(12, 12, 1.3) + dot(19, 12, 1.3),
  undo: 'M9 14 4 9l5-5 M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  redo: 'm15 14 5-5-5-5 M20 9H9.5a5.5 5.5 0 0 0 0 11H13',
  save: 'M5 3h11l5 5v13H5z M8 3v5h7V3 M8 21v-7h8v7',
  export: 'M12 15V3 M7 8l5-5 5 5 M4 14v6h16v-6',
  import: 'M12 3v12 M7 10l5 5 5-5 M4 14v6h16v-6',
  new: 'M6 3h8l5 5v13H6z M14 3v5h5 M12 11v6 M9 14h6',
  open: 'M3 7V5h6l2 2h8v4 M3 7v13h15l3-9H6l-3 9',
  file: 'M6 3h8l5 5v13H6z M14 3v5h5',
  folder: 'M3 6h6l2 2h10v11H3z',
  search: circle(11, 11, 7) + ' M16 16l5 5',
  settings: 'M4 6h9 M17 6h3 M4 12h3 M11 12h9 M4 18h11 M19 18h1 M15 4v4 M9 10v4 M17 16v4',
  sun:
    circle(12, 12, 4) +
    ' M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.4 1.4 M17.6 17.6 19 19 M5 19l1.4-1.4 M17.6 6.4 19 5',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  close: 'M6 6l12 12 M18 6 6 18',
  chevron: 'm6 9 6 6 6-6',
  back: 'M19 12H5 M11 6l-6 6 6 6',
  check: 'm5 12 5 5 9-10',
  plus: 'M12 5v14 M5 12h14',
  minus: 'M5 12h14',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 14h10l1-14 M10 11v6 M14 11v6',
  copy: 'M8 8h12v12H8z M16 8V4H4v12h4',
  history: 'M3 12a9 9 0 1 0 3-6.7 M3 4v5h5 M12 7v5l3 2',
  print: 'M7 9V3h10v6 M7 17H4V9h16v8h-3 M7 14h10v7H7z',
  keyboard:
    'M2 6h20v12H2z' +
    dot(6, 10, 0.6) +
    dot(10, 10, 0.6) +
    dot(14, 10, 0.6) +
    dot(18, 10, 0.6) +
    ' M7 14h10',
  zoomIn: circle(11, 11, 7) + ' M16 16l5 5 M11 8v6 M8 11h6',
  zoomOut: circle(11, 11, 7) + ' M16 16l5 5 M8 11h6',
  fit: 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
  grid: 'M4 4h16v16H4z M4 9.3h16 M4 14.7h16 M9.3 4v16 M14.7 4v16',
  panel: 'M3 4h18v16H3z M15 4v16',
  play: 'M7 4v16l13-8z',
  stop: 'M6 6h12v12H6z',
  pin: 'M9 3h6 M10 3v6l-3 4h10l-3-4V3 M12 13v8',
  offline: 'M3 3l18 18 M8.5 8.6A5 5 0 0 0 6 18h11 M10 6.2A6 6 0 0 1 18 11a4 4 0 0 1 3 5.5',
  hand: 'M8 13V5.5a1.5 1.5 0 0 1 3 0V11 M11 10V4.5a1.5 1.5 0 0 1 3 0V11 M14 10.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7c-2.5 0-4-1-5.5-3L3 14.5a1.5 1.5 0 0 1 2.5-1.7L8 15',
  theme: circle(12, 12, 9) + ' M12 3v18 M12 7h6 M12 11h8.6 M12 15h8 M12 19h5',

  // drawing tools
  select: 'M3 3h5m3 0h4m3 0h3v5m0 3v4m0 3v3h-5m-3 0H8m-3 0H3v-5m0-3V8',
  text: 'M4 7V4h16v3M12 4v16m-4 0h8',
  fill: 'm3 12 8-8 9 9-8 8z M7 4l6 7 M5 14h13 M20 16q-4 5 0 5t0-5',
  pick: 'm4 16 11-11 4 4L8 20H4z M12 5l7 7',
  brush: 'M9 14 19 3l2 2-9 12 M9 14c-5-1-3 5-7 6 7 2 11-1 10-4z',
  move: 'M12 2v20 M2 12h20 M8 6l4-4 4 4 M8 18l4 4 4-4 M6 8l-4 4 4 4 M18 8l4 4-4 4',
  rectangle: 'M3 5h18v14H3z',
  ellipse: 'M21 12a9 7 0 1 0-18 0 9 7 0 1 0 18 0',
  line: 'M5 19 19 5',
  circle: circle(12, 12, 9),
  dimension: 'M4 8v8 M20 8v8 M4 12h16 M7 9.5 4 12l3 2.5 M17 9.5l3 2.5-3 2.5',
  pencil: 'M4 16 15 5l4 4L8 20H4z M13 7l4 4',
  eraser: 'm3 14 9-10 8 7-8 10H9z M8 9l8 7 M11 21h10',
  stamp: 'M5 15h14v5H5z M8 15v-3h3V8a3 3 0 1 1 3 0v4h2v3',
  add: 'M12 3 20 7.5v9L12 21l-8-4.5v-9z M12 9v6 M9 12h6',
  paint: 'M5 3h12v6H5z M17 6h3v5h-8v3 M10 14h4v7h-4z',
  rotate: 'M20 12a8 8 0 1 1-2.3-5.7 M20 4v5h-5',

  // apps
  pixel: 'M8 4h8v4h4v8h-4v4H8v-4H4V8h4z M10 10h1 M13 10h1',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 4v14 M15 6v14',
  material: 'M12 3 21 8l-9 5-9-5z M3 12.5l9 5 9-5 M3 17l9 5 9-5',
  photo: 'M3 5h18v14H3z M3 16l5-5 4 4 3-3 6 6' + circle(16, 9, 1.5),
  vector: 'M5.5 17.5C6 10 18 14 18.5 6.5 M3 16h5v5H3z M16 3h5v5h-5z',
  markdown: 'M3 6h18v12H3z M6 15V9l3 3 3-3v6 M15 12l2 2.5 2-2.5 M17 9v5.5',
  spreadsheet: 'M3 4h18v16H3z M3 9h18 M3 14.5h18 M9 4v16',
  code: 'M8 7l-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16',
  cad: 'M12 3v3' + circle(12, 8, 2) + ' M10.8 9.6 5 21 M13.2 9.6 19 21 M7 16.5h10',
  voxel: 'M12 3 20 7.5v9L12 21l-8-4.5v-9z M4 7.5l8 4.5 8-4.5 M12 12v9',
  audio: 'M2 12h3l2-6 3 12 3-15 3 15 2-6h4',
  model: 'M12 3 21 9l-4 11H7L3 9z M12 3 7 20 M12 3l5 17 M3 9h18',
  palette:
    'M12 3a9 9 0 0 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2.5-1.5H18a3 3 0 0 0 3-3c0-5-4-9-9-9z' +
    dot(7.5, 11.5) +
    dot(10, 7.5) +
    dot(15, 7.5),
  files: 'M3 6h6l2 2h10v11H3z M3 11h18',
  studio: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M15 15h3v3h-3z',
};

/** Outline icon markup. Pass a label for icons that stand alone without text. */
export function icon(name, label) {
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="icon" viewBox="0 0 24 24" ${a11y}><path d="${paths[name] || paths.file}"/></svg>`;
}

/** An app's mark: its icon on a rounded square in the app's accent colour. */
export function appIcon(manifest, size = '') {
  const name = manifest?.icon || 'file';
  const accent = manifest?.accent || 'var(--muted)';
  return `<span class="app-icon ${size}" style="--accent:${accent}" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${paths[name] || paths.file}"/></svg></span>`;
}
