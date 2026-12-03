import { columns, rows, calculate, display, sheetCSV } from './sheet-calc.js';
const openTabs = new WeakMap();
export function spreadsheetDesk(main, doc) {
  let tab = openTabs.get(doc) || 0,
    selected = 'A1';
  main.innerHTML =
    '<div class="documentbar"><input id="name" maxlength="80" aria-label="Workbook name"><span id="state" class="badge"></span></div><div class="sheet-tools"><label><input type="checkbox"> Highlight negatives</label><strong class="cell-address"></strong><label>Cell colour <select class="cell-fill"><option value="">None</option><option value="gold">Gold</option><option value="blue">Blue</option><option value="green">Green</option><option value="rose">Rose</option></select></label><label>Formula range <input class="formula-range" size="14" aria-label="Formula range"></label><button data-formula="SUM">Insert sum</button><button data-formula="AVERAGE">Insert average</button></div><div class="sheet-scroll"><table class="sheet-grid" aria-label="Worksheet"></table></div><div class="sheet-tabs" aria-label="Worksheets"><button>Sheet1</button><button>Sheet2</button></div>';
  const q = s => main.querySelector(s),
    grid = q('table'),
    name = q('#name'),
    highlight = q('[type=checkbox]');
  const inputs = new Map(),
    tabs = [...main.querySelectorAll('.sheet-tabs button')];
  function state() {
    q('#state').textContent = doc.dirty ? 'Unsaved' : 'Saved';
  }
  function dirty() {
    doc.dirty = true;
    state();
  }
  name.value = doc.name;
  name.onchange = () => {
    doc.name = name.value.trim() || doc.name;
    name.value = doc.name;
    dirty();
  };
  highlight.checked = doc.highlightNegatives;
  highlight.onchange = () => {
    doc.highlightNegatives = highlight.checked;
    dirty();
    refresh();
  };
  const fill = q('.cell-fill'),
    range = q('.formula-range');
  function mark(addr) {
    inputs.get(selected)?.classList.remove('current-cell');
    selected = addr;
    inputs.get(addr)?.classList.add('current-cell');
    q('.cell-address').textContent = 'Sheet' + (tab + 1) + '!' + addr;
    fill.value = doc.fills?.[tab]?.[addr] || '';
    const col = addr[0],
      row = Number(addr.slice(1));
    range.value = row > 1 ? col + '1:' + col + (row - 1) : col + '2:' + col + '3';
    range.setCustomValidity('');
  }
  fill.onchange = () => {
    doc.fills ??= [{}, {}];
    if (fill.value) doc.fills[tab][selected] = fill.value;
    else delete doc.fills[tab][selected];
    dirty();
    refresh();
  };
  range.oninput = () => range.setCustomValidity('');
  for (const button of main.querySelectorAll('[data-formula]'))
    button.onclick = () => {
      const ref = range.value.trim().toUpperCase();
      if (
        !/^(?:SHEET[12]!)?[A-H](?:[1-9]|1[0-9]|2[0-4])(?::[A-H](?:[1-9]|1[0-9]|2[0-4]))?$/.test(ref)
      ) {
        range.setCustomValidity('Enter a cell or range, such as B2:B4 or Sheet2!B2:B4.');
        range.reportValidity();
        return;
      }
      doc.sheets[tab][selected] = '=' + button.dataset.formula + '(' + ref + ')';
      dirty();
      refresh();
    };
  grid.innerHTML =
    '<thead><tr><th></th>' +
    Array.from(columns, c => '<th scope="col">' + c + '</th>').join('') +
    '</tr></thead>';
  const body = grid.createTBody();
  for (let row = 1; row <= rows; row++) {
    const tr = body.insertRow(),
      label = document.createElement('th');
    label.scope = 'row';
    label.textContent = row;
    tr.append(label);
    for (const col of columns) {
      const addr = col + row,
        input = document.createElement('input');
      input.maxLength = 512;
      input.spellcheck = false;
      input.setAttribute('aria-label', addr);
      input.autocomplete = 'off';
      inputs.set(addr, input);
      tr.insertCell().append(input);
      input.onfocus = () => {
        mark(addr);
        input.value = doc.sheets[tab][addr] || '';
        input.select();
      };
      input.oninput = () => {
        if (input.value === '') delete doc.sheets[tab][addr];
        else doc.sheets[tab][addr] = input.value;
        dirty();
        refresh(input);
      };
      input.onblur = () => refresh();
      input.onkeydown = e => {
        if (e.key === 'Enter' && !e.isComposing) {
          e.preventDefault();
          const next = inputs.get(col + (row + (e.shiftKey ? -1 : 1)));
          if (next) next.focus();
          else input.blur();
        }
      };
    }
  }
  function refresh(editing) {
    const value = calculate(doc.sheets);
    for (const [addr, input] of inputs) {
      const v = value(tab, addr);
      if (input !== editing) input.value = display(v);
      input.dataset.fill = doc.fills?.[tab]?.[addr] || '';
      input.classList.toggle('numeric', typeof v === 'number');
      input.classList.toggle('negative', highlight.checked && v < 0);
    }
  }
  function select(i) {
    tab = i;
    openTabs.set(doc, i);
    tabs.forEach((b, j) => {
      b.classList.toggle('active', i === j);
      b.setAttribute('aria-pressed', String(i === j));
    });
    grid.setAttribute('aria-label', tabs[i].textContent);
    mark(selected);
    refresh();
  }
  tabs.forEach((b, i) => (b.onclick = () => select(i)));
  select(tab);
  state();
  return () => {
    const a = document.createElement('a');
    a.download = doc.name + ' - Sheet' + (tab + 1) + '.csv';
    a.href = URL.createObjectURL(
      new Blob([sheetCSV(doc.sheets, tab)], { type: 'text/csv;charset=utf-8' }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}
