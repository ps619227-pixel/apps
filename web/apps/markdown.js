import { download } from './util.js';
import { textThumb } from '../kit/thumbnail.js';

const sampleSource =
  '# Workshop notes\n\n## Exercise\n\n1. Read the example.\n2. Predict its output.\n\n```python\nfor tile in range(4):\n    print(tile)\n```\n';

export default {
  kind: 'Markdown',
  blurb: 'Markdown editor',
  icon: 'markdown',
  accent: '#6b7a8f',
  exportLabel: '.md',
  sample: true,
  create(sample) {
    return {
      name: sample ? 'Workshop notes' : 'Untitled document',
      source: sample ? sampleSource : '',
    };
  },
  async mount(main, doc, ctx) {
    main.textContent = 'Opening document…';
    try {
      const { markdownDesk } = await import('../markdown.js');
      return {
        ...markdownDesk(main, doc, ctx.notice),
        export: () => download(doc.name + '.md', doc.source, 'text/markdown;charset=utf-8'),
      };
    } catch {
      ctx.notice('Could not open the Markdown editor. Refresh to retry.');
    }
  },
  thumbnail: doc => textThumb(doc.source),
  imports: [
    {
      label: 'Markdown',
      accept: '.md,.markdown,.txt,text/markdown,text/plain',
      test: /\.(md|markdown|txt)$/i,
      read: async file => ({ source: await file.text() }),
    },
  ],
  cover: () => '<div class="md-cover" aria-hidden="true"><span>Md ↓</span></div>',
};
