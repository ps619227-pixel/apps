import {
  EditorState,
  EditorView,
  Decoration,
  ViewPlugin,
  keymap,
  lineNumbers,
  drawSelection,
  highlightActiveLine,
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  python,
  syntaxTree,
  indentUnit,
  syntaxHighlighting,
  HighlightStyle,
  tags,
  bracketMatching,
} from './vendor/codemirror.js';

const common = new Set(
  'abs all any bool dict enumerate float input int len list max min open print range reversed round set sorted str sum tuple type zip'.split(
    ' ',
  ),
);
const sessions = new WeakMap();
const colours = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--py-key)', fontWeight: '600' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--py-string)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--py-number)' },
  { tag: tags.comment, color: 'var(--py-comment)', fontStyle: 'italic' },
  { tag: tags.punctuation, fontWeight: '650' },
  { tag: tags.standard(tags.variableName), color: 'var(--py-call)' },
]);
export function codeDesk(main, doc) {
  main.innerHTML =
    '<div class="documentbar"><input id="name" aria-label="Script name" maxlength="80"><span id="state" class="badge"></span></div><div class="py-tools"><label>Text size <select class="py-size"><option>18</option><option>22</option><option>28</option><option>34</option><option>42</option></select></label><label>Structure <select class="py-mode"><option>Guides</option><option>Block</option><option>Off</option></select></label><button class="py-panel">Names</button><button class="py-run primary">Run ▶</button><button class="py-stop" disabled>Stop</button></div><div class="py-desk"><section class="py-editor" aria-label="Python editor"></section><section class="py-names" aria-label="Code reference"></section></div><details class="py-console"><summary>Console <span role="status"></span></summary><label>Input lines for next run<textarea rows="2" aria-label="Program input"></textarea></label><pre aria-label="Program output"></pre></details>';
  const q = s => main.querySelector(s),
    names = q('.py-names'),
    host = q('.py-editor'),
    mode = q('.py-mode'),
    size = q('.py-size'),
    panel = q('.py-panel');
  const session = sessions.get(doc) || {
    input: '',
    output: '',
    status: '',
    expanded: false,
    pos: 0,
  };
  sessions.set(doc, session);
  let picked = '',
    worker;
  mode.value = ['Off', 'Block', 'Guides'].includes(localStorage.codeStructure)
    ? localStorage.codeStructure
    : 'Guides';
  size.value = ['18', '22', '28', '34', '42'].includes(localStorage.codeFont)
    ? localStorage.codeFont
    : '28';
  const state = q('#state'),
    name = q('#name');
  name.value = doc.name;
  const dirty = () => {
    doc.dirty = true;
    state.textContent = 'Unsaved';
  };
  state.textContent = doc.dirty ? 'Unsaved' : 'Saved';
  name.onchange = () => {
    doc.name = name.value.trim() || doc.name;
    name.value = doc.name;
    dirty();
  };
  function paint(view) {
    const tree = syntaxTree(view.state),
      code = view.state.doc,
      marks = [],
      found = new Set(),
      pos = view.state.selection.main.head;
    if (mode.value === 'Block') {
      let node = tree.resolveInner(pos, -1);
      // A colon belongs to Body; the header itself belongs to its parent.
      while (node && !node.getChild('Body') && node.name !== 'Body') node = node.parent;
      if (node) {
        const start = node.name === 'Body' ? node.parent.from : node.from;
        const body = node.name === 'Body' ? node : node.getChild('Body');
        const last = code.lineAt(Math.max(body.from, body.to - 1)).number;
        for (let i = code.lineAt(start).number; i <= last; i++)
          marks.push(Decoration.line({ class: 'py-block' }).range(code.line(i).from));
      }
    }
    let hint = '';
    tree.iterate({
      enter(n) {
        if (!hint && n.type.isError && n.node.parent?.name === 'Body') {
          const body = n.node.parent,
            line = code.lineAt(body.from).number;
          if (body.firstChild?.type.isError)
            hint = 'Line ' + line + ' — check for a colon at the end of this header.';
          else if (body.firstChild?.name === ':' && body.firstChild.nextSibling?.type.isError)
            hint = 'After line ' + line + ' — indent the first statement in this block.';
        }
        if (n.name === ':') marks.push(Decoration.mark({ class: 'py-colon' }).range(n.from, n.to));
        if (n.name !== 'VariableName') return;
        const word = code.sliceString(n.from, n.to);
        found.add(word);
        if (word === picked) marks.push(Decoration.mark({ class: 'py-match' }).range(n.from, n.to));
      },
    });
    if (mode.value !== 'Off') {
      for (const { from, to } of view.visibleRanges) {
        for (let i = code.lineAt(from).number; i <= code.lineAt(to).number; i++) {
          const line = code.line(i),
            indent = line.text.match(/^[ \t]+/);
          if (indent)
            marks.push(
              Decoration.mark({ class: 'py-indent' }).range(
                line.from,
                line.from + indent[0].length,
              ),
            );
        }
      }
    }
    if (!hint) {
      const spellings = new Map();
      for (const word of found) {
        const other = spellings.get(word.toLowerCase());
        spellings.set(word.toLowerCase(), word);
        if (other) {
          hint = word + ' and ' + other + ' are different Python names.';
          break;
        }
        if (common.has(word.toLowerCase()) && !common.has(word)) {
          hint =
            'Check the capitalisation of ' +
            word +
            '. The built-in is ' +
            word.toLowerCase() +
            '().';
          break;
        }
      }
    }
    const key = JSON.stringify([[...found], picked, hint]);
    if (names.dataset.key !== key) {
      names.dataset.key = key;
      names.replaceChildren();
      if (hint) {
        const cue = document.createElement('p');
        cue.className = 'py-hint';
        cue.textContent = hint;
        names.append(cue);
      }
      for (const [label, builtins] of [
        ['Names in code', false],
        ['Built-ins used', true],
      ]) {
        const title = document.createElement('h3');
        title.textContent = label;
        names.append(title);
        const words = [...found].filter(w => common.has(w) === builtins);
        if (!words.length) {
          const dash = document.createElement('small');
          dash.textContent = 'None yet';
          names.append(dash);
        }
        for (const word of words) {
          const b = document.createElement('button');
          b.textContent = word;
          b.setAttribute('aria-pressed', String(word === picked));
          b.onclick = () => {
            picked = word === picked ? '' : word;
            editor.dispatch({});
          };
          names.append(b);
        }
      }
    }
    return Decoration.set(marks, true);
  }
  const decorations = ViewPlugin.fromClass(
    class {
      constructor(view) {
        this.decorations = paint(view);
      }
      update(u) {
        this.decorations = paint(u.view);
      }
    },
    { decorations: v => v.decorations },
  );
  host.style.setProperty('--py-size', size.value + 'px');
  const editor = new EditorView({
    parent: host,
    state: EditorState.create({
      doc: doc.source,
      selection: { anchor: Math.min(session.pos, doc.source.length) },
      extensions: [
        python(),
        history(),
        lineNumbers(),
        drawSelection(),
        highlightActiveLine(),
        bracketMatching(),
        indentUnit.of('    '),
        EditorState.tabSize.of(4),
        keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
        syntaxHighlighting(colours),
        decorations,
        EditorView.contentAttributes.of({
          'aria-label': 'Python source',
          spellcheck: 'false',
          autocapitalize: 'off',
          autocorrect: 'off',
        }),
        EditorView.updateListener.of(u => {
          session.pos = u.state.selection.main.head;
          if (u.docChanged) {
            doc.source = u.state.doc.toString();
            dirty();
          }
        }),
      ],
    }),
  });
  mode.onchange = () => {
    localStorage.codeStructure = mode.value;
    editor.dispatch({});
  };
  size.onchange = () => {
    localStorage.codeFont = size.value;
    host.style.setProperty('--py-size', size.value + 'px');
    editor.requestMeasure();
  };
  function showNames(show) {
    names.hidden = !show;
    panel.setAttribute('aria-pressed', String(show));
    editor.requestMeasure();
  }
  showNames(localStorage.codeNames !== 'off');
  panel.onclick = () => {
    localStorage.codeNames = names.hidden ? 'on' : 'off';
    showNames(names.hidden);
  };
  const run = q('.py-run'),
    stop = q('.py-stop'),
    consoleBox = q('details'),
    status = q('summary span'),
    output = q('pre'),
    input = q('textarea');
  input.value = session.input;
  input.oninput = () => {
    session.input = input.value;
  };
  output.textContent = session.output;
  consoleBox.open = session.expanded;
  consoleBox.ontoggle = () => {
    session.expanded = consoleBox.open;
  };
  function setStatus(message) {
    status.textContent = message;
    session.status = message;
  }
  setStatus(session.status);
  function finish(message) {
    worker?.terminate();
    worker = null;
    run.disabled = false;
    stop.disabled = true;
    setStatus(message);
  }
  run.onclick = () => {
    consoleBox.open = true;
    session.output = '';
    output.textContent = '';
    setStatus('Loading Python…');
    try {
      worker = new Worker(new URL('./python-worker.js', import.meta.url), { type: 'module' });
      run.disabled = true;
      stop.disabled = false;
      worker.onmessage = ({ data }) => {
        if (data.text) {
          session.output += data.text;
          output.append(document.createTextNode(data.text));
          output.scrollTop = output.scrollHeight;
        }
        if (data.done) finish(data.status);
        else if (data.status) setStatus(data.status);
      };
      worker.onerror = e => {
        finish('Could not start Python');
        output.textContent = session.output = e.message || 'Refresh and try again.';
      };
      worker.postMessage({ source: doc.source, input: input.value });
    } catch (e) {
      finish('Could not start Python');
      output.textContent = session.output = e.message;
    }
  };
  stop.onclick = () => finish('Stopped');
  return () => {
    if (worker) finish('Stopped');
    editor.destroy();
  };
}
