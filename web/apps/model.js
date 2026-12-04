import { cube } from '../model-mesh.js';
import { coverContext } from './util.js';
import * as workspace from '../workspace.js';

export default {
  kind: 'Model',
  blurb: 'Low-poly 3D modeller',
  icon: 'model',
  accent: '#5c7fd6',
  exportLabel: 'GLB',
  sample: true,
  create(sample) {
    return { name: 'Untitled mesh', divisions: 16, parts: sample ? [cube()] : [] };
  },
  // The palette picker lists workspace palettes.
  prepare: () => workspace.loadKind('Palette'),
  async mount(main, doc, ctx) {
    main.textContent = 'Opening modeller…';
    try {
      const { modelDesk } = await import('../model.js');
      const desk = modelDesk(main, doc, ctx.notice);
      return { ...desk, export: desk.exportFile };
    } catch (error) {
      main.textContent = 'Could not open the 3D viewport. ' + error.message;
    }
  },
  cover(canvas) {
    const ctx = coverContext(canvas);
    ctx.fillStyle = '#28343d';
    ctx.fillRect(0, 0, 240, 94);
    const faces = [
      [
        [120, 9],
        [158, 26],
        [120, 45],
        [82, 27],
      ],
      [
        [82, 27],
        [120, 45],
        [120, 84],
        [82, 65],
      ],
      [
        [120, 45],
        [158, 26],
        [158, 65],
        [120, 84],
      ],
    ];
    faces.forEach((face, i) => {
      ctx.beginPath();
      face.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = ['#97c3c5', '#477879', '#639898'][i];
      ctx.fill();
      ctx.strokeStyle = '#c1e6e4';
      ctx.stroke();
    });
  },
};
