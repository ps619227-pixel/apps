import { paletteDesk } from '../palette.js';
import { palettes } from '../material-colours.js';
import { download, coverContext } from './util.js';
import { thumbCanvas } from '../kit/thumbnail.js';

export default {
  kind: 'Palette',
  blurb: 'Palette explorer',
  icon: 'palette',
  accent: '#e07b39',
  history: 'snapshots',
  exportLabel: 'HEX',
  sample: true,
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
  thumbnail(doc) {
    const { canvas, g } = thumbCanvas('#2a2a2a');
    doc.slots.forEach((c, i) => {
      if (!c) return;
      g.fillStyle = c;
      g.fillRect(8 + (i % 8) * 28, 8 + Math.floor(i / 8) * 18, 27, 17);
    });
    return canvas;
  },
  cover(canvas) {
    const g = coverContext(canvas);
    palettes['ENDESGA 32'].forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect((i % 8) * 30, Math.floor(i / 8) * 24, 30, 24);
    });
  },
};
