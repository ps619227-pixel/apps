import { Marked } from './vendor/marked.esm.js';
import clean from './vendor/purify.js';
import highlight from './vendor/highlight.js';

const escape = text =>
  text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const parser = new Marked({
  gfm: true,
  renderer: {
    html({ text }) {
      return escape(text);
    },
    image({ href, text }) {
      if (
        !/^https?:\/\//i.test(href) &&
        !/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(href)
      )
        return escape(text);
      return (
        '<img src="' + escape(href) + '" alt="' + escape(text) + '" referrerpolicy="no-referrer">'
      );
    },
    code({ text, lang }) {
      const language = lang?.trim().split(/\s+/)[0];
      const code =
        language && highlight.getLanguage(language)
          ? highlight.highlight(text, { language, ignoreIllegals: true }).value
          : escape(text);
      return '<pre><code>' + code + '</code></pre>\n';
    },
  },
});

export function renderMarkdown(source) {
  return clean.sanitize(parser.parse(source), {
    ALLOWED_TAGS: [
      'p',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'hr',
      'br',
      'strong',
      'em',
      'del',
      'ul',
      'ol',
      'li',
      'blockquote',
      'pre',
      'code',
      'span',
      'a',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
      'img',
    ],
    ALLOWED_ATTR: ['href', 'title', 'start', 'align', 'class', 'alt', 'src', 'referrerpolicy'],
    ALLOW_DATA_ATTR: false,
  });
}

export function markdownDesk(main, doc, notice) {
  main.innerHTML =
    '<div class="documentbar md-bar"><input id="name" aria-label="Document name" maxlength="80"><span id="state" class="badge"></span><label>View <select aria-label="Editor view"><option>Split</option><option>Write</option><option>Preview</option></select></label><button class="md-print">Print</button></div><div class="md-tools" role="toolbar" aria-label="Markdown formatting"><button>Heading</button><button>Bold</button><button>Line break</button><button>Quote</button><button>Code block</button><button>Image…</button><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden></div><div class="md-desk"><label class="md-write"><span>Markdown source</span><textarea spellcheck="false" aria-label="Markdown source" placeholder="Start writing in Markdown…"></textarea></label><section class="md-preview" aria-label="Rendered preview"><div>Preview</div><article class="md-paper"></article></section></div>';
  const q = s => main.querySelector(s),
    desk = q('.md-desk'),
    source = q('textarea'),
    paper = q('article'),
    mode = q('select'),
    name = q('#name');
  source.value = doc.source;
  name.value = doc.name;
  function saved() {
    q('#state').textContent = doc.dirty ? 'Unsaved' : 'Saved';
  }
  function refresh() {
    paper.innerHTML = renderMarkdown(doc.source);
  }
  name.onchange = () => {
    doc.name = name.value.trim() || doc.name;
    name.value = doc.name;
    doc.dirty = true;
    saved();
  };
  source.oninput = () => {
    doc.source = source.value;
    doc.dirty = true;
    saved();
    refresh();
  };
  const toolbar = q('.md-tools'),
    upload = toolbar.querySelector('input');
  function insert(value, start, end, selectionStart, selectionEnd) {
    source.setRangeText(value, start, end, 'end');
    source.focus();
    source.setSelectionRange(selectionStart, selectionEnd);
    source.oninput();
  }
  function format(action) {
    if (action === 'Image…') {
      upload.click();
      return;
    }
    let start = source.selectionStart,
      end = source.selectionEnd;
    if (action === 'Heading' || action === 'Quote') {
      start = source.value.lastIndexOf('\n', start - 1) + 1;
      if (end === 0) start = 0;
      const next = source.value.indexOf('\n', Math.max(start, end - 1));
      end = next < 0 ? source.value.length : next;
    }
    const text = source.value.slice(start, end);
    let value;
    if (action === 'Heading') value = (text || 'Heading').replace(/^#{0,6} */gm, '## ');
    if (action === 'Quote') value = (text || 'Quote').replace(/^/gm, '> ');
    if (action === 'Bold') value = '**' + (text || 'bold text') + '**';
    if (action === 'Line break') value = text + '  \n';
    if (action === 'Code block') {
      let length = 3;
      for (const m of text.matchAll(/`+/g)) length = Math.max(length, m[0].length + 1);
      const fence = '`'.repeat(length);
      value =
        (start && source.value[start - 1] !== '\n' ? '\n' : '') +
        fence +
        '\n' +
        (text || 'code') +
        '\n' +
        fence +
        '\n';
    }
    insert(value, start, end, start + value.length, start + value.length);
  }
  for (const b of toolbar.querySelectorAll('button')) b.onclick = () => format(b.textContent);
  upload.onchange = async () => {
    const file = upload.files[0];
    upload.value = '';
    if (!file) return;
    const start = source.selectionStart,
      end = source.selectionEnd,
      before = source.value;
    try {
      if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(file.type))
        throw Error('Choose a PNG, JPEG, GIF or WebP image.');
      if ((file.size * 4) / 3 + new Blob([before]).size > 11000000)
        throw Error('This image would exceed the workspace file limit. Choose a smaller image.');
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(Error('Could not read the image.'));
        reader.readAsDataURL(file);
      });
      if (!source.isConnected) return;
      if (before !== source.value)
        throw Error(
          'The text changed. Choose the image again to insert it at the new cursor position.',
        );
      let i = 1;
      while (before.toLowerCase().includes('[image-' + i + ']')) i++;
      const alt = (before.slice(start, end) || file.name)
        .replace(/[\[\]\\]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const label = 'image-' + i,
        tag = '![' + alt + '][' + label + ']';
      source.value = before + '\n\n[' + label + ']: ' + data + '\n';
      insert(tag, start, end, start + tag.length, start + tag.length);
    } catch (error) {
      notice(error.message);
    }
  };
  mode.onchange = () => {
    desk.dataset.view = mode.value;
    toolbar.hidden = mode.value === 'Preview';
    localStorage.markdownView = mode.value;
  };
  mode.value = ['Split', 'Write', 'Preview'].includes(localStorage.markdownView)
    ? localStorage.markdownView
    : 'Split';
  desk.dataset.view = mode.value;
  toolbar.hidden = mode.value === 'Preview';
  paper.addEventListener('click', e => {
    const link = e.target.closest('a[href]');
    if (link && /^https?:/i.test(link.href)) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
  });
  q('.md-print').onclick = () => window.print();
  saved();
  refresh();
}
