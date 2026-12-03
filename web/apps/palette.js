import { paletteDesk } from '../palette.js';
import { palettes } from '../material-colours.js';
import { download, coverContext } from './util.js';

export default {
  kind: 'Palette',
  blurb: 'Palette explorer',
  glyph: '▦',
  exportLabel: 'HEX',
  sample: true,
  afterSave: 'state',
  create(sample) {
    const slots = Array(64).fill(null);
    if (sample) slots.splice(0, 5, '#302940', '#5a4263', '#976177', '#d29486', '#f5d7ac');
    return { name: sample ? 'Dusk ramp' : 'Untitled palette', slots };
  },
  mount(main, doc) {
    paletteDesk(main, doc);
    const hex = () =>
      doc.slots
        .filter(Boolean)
        .map(c => c.slice(1))
        .join('\n');
    return { export: () => download(doc.name + '.hex', hex(), 'text/plain') };
  },
  cover(canvas) {
    const g = coverContext(canvas);
    palettes['ENDESGA 32'].forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect((i % 8) * 30, Math.floor(i / 8) * 24, 30, 24);
    });
  },
};
