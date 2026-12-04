import { voxelDesk, apple, scene, voxelSVG } from '../voxel.js';
import { fitted, svgImage } from '../kit/thumbnail.js';
import * as workspace from '../workspace.js';

export default {
  kind: 'Voxel',
  blurb: 'Voxel modeller',
  icon: 'voxel',
  accent: '#c2584f',
  exportLabel: 'VOX',
  sample: true,
  create(sample) {
    return { name: sample ? 'Orchard apple' : 'Untitled model', cubes: sample ? apple() : {} };
  },
  // The palette picker lists workspace palettes.
  prepare: () => workspace.loadKind('Palette'),
  mount(main, doc, ctx) {
    return voxelDesk(main, doc, ctx.notice);
  },
  async thumbnail(doc) {
    return fitted(await svgImage(voxelSVG(doc.cubes, doc.palette)), {
      background: '#252a2d',
      margin: 4,
    });
  },
  cover() {
    return (
      '<svg class="art vox-cover" aria-hidden="true" viewBox="-160 -46 320 210">' +
      scene(apple()) +
      '</svg>'
    );
  },
};
