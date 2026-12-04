// Photo and Vector share one editor module.
import { openArtDesk, artCover, svgText } from '../artdesk.js';
import { fitted, loadImage, svgImage } from '../kit/thumbnail.js';

function artApp(kind, blurb, icon, accent, exportLabel, extra = {}) {
  return {
    kind,
    blurb,
    icon,
    accent,
    exportLabel,
    sample: false,
    create() {
      return { name: 'Untitled ' + kind.toLowerCase(), w: 640, h: 480, ...extra };
    },
    mount(main, doc, ctx) {
      return openArtDesk(main, doc, ctx.notice, ctx.viewport);
    },
    cover: canvas => artCover(canvas, kind === 'Vector'),
  };
}

export const photo = {
  ...artApp('Photo', 'Photo editor', 'photo', '#d39a3a', 'PNG', { image: '' }),
  async thumbnail(doc) {
    if (!doc.image) return null;
    return fitted(await loadImage(doc.image), { checker: true, background: '#2a2a2a' });
  },
};

export const vector = {
  ...artApp('Vector', 'Vector drawing editor', 'vector', '#3f8fd1', 'SVG', { shapes: [] }),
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
  async thumbnail(doc) {
    return fitted(await svgImage(svgText(doc)), { checker: true, background: '#2a2a2a' });
  },
};
