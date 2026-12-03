import { voxelDesk, apple, scene } from '../voxel.js';

export default {
  kind: 'Voxel',
  blurb: 'Voxel modeller',
  glyph: '▥',
  exportLabel: 'VOX',
  sample: true,
  create(sample) {
    return { name: sample ? 'Orchard apple' : 'Untitled model', cubes: sample ? apple() : {} };
  },
  mount(main, doc, ctx) {
    return { export: voxelDesk(main, doc, ctx.notice) };
  },
  cover() {
    return (
      '<svg class="art vox-cover" aria-hidden="true" viewBox="-160 -46 320 210">' +
      scene(apple()) +
      '</svg>'
    );
  },
};
