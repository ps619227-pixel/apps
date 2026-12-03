// Photo and Vector share one editor module.
import { openArtDesk, artCover } from '../artdesk.js';

function artApp(kind, blurb, glyph, exportLabel, extra = {}) {
  return {
    kind,
    blurb,
    glyph,
    exportLabel,
    sample: false,
    create() {
      return { name: 'Untitled ' + kind.toLowerCase(), w: 640, h: 480, ...extra };
    },
    mount(main, doc, ctx) {
      openArtDesk(main, doc, ctx.notice); // sets its own Export button
    },
    cover: canvas => artCover(canvas, kind === 'Vector'),
  };
}

export const photo = artApp('Photo', 'Photo editor', '▣', 'PNG', { image: '' });

export const vector = {
  ...artApp('Vector', 'Vector drawing editor', '◇', 'SVG', { shapes: [] }),
  async newFile(ctx) {
    const choice = await ctx.choose(
      'New vector artboard',
      'Size',
      ['64 × 64', '128 × 128', '256 × 256', '640 × 480'],
      '640 × 480',
    );
    if (!choice) return;
    const [w, h] = choice.split(' × ').map(Number);
    return Object.assign(ctx.create('Vector'), { w, h });
  },
};
