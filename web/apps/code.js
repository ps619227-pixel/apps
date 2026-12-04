import { demo } from '../python-sample.js';
import { download } from './util.js';
import { textThumb } from '../kit/thumbnail.js';

export default {
  kind: 'Code',
  blurb: 'Python code editor',
  icon: 'code',
  accent: '#b8862b',
  exportLabel: '.py',
  sample: true,
  create(sample) {
    return { name: sample ? 'Counting points' : 'Untitled script', source: sample ? demo : '' };
  },
  async mount(main, doc, ctx) {
    main.textContent = 'Opening document…';
    try {
      const { codeDesk } = await import('../code.js');
      return {
        ...codeDesk(main, doc),
        export: () => download(doc.name + '.py', doc.source, 'text/plain;charset=utf-8'),
      };
    } catch {
      ctx.notice('Could not open the Python editor. Refresh to retry.');
    }
  },
  thumbnail: doc => textThumb(doc.source, { mono: true, background: '#1f2428', ink: '#d6dde3' }),
  imports: [
    {
      label: '.py',
      accept: '.py',
      test: /\.py$/i,
      read: async file => ({ source: await file.text() }),
    },
  ],
  cover: () => '<div class="py-cover" aria-hidden="true"><span>def</span> demo():</div>',
};
