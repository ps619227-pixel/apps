export const columns = 'ABCDEFGH',
  rows = 24;
export function newSheets(sample) {
  return [
    sample
      ? {
          A1: 'Item',
          B1: 'Cost (£)',
          A2: 'Paper',
          B2: '12',
          A3: 'Ink',
          B3: '8',
          A4: 'Total',
          B4: '=SUM(B2:B3)',
        }
      : {},
    sample ? { A1: 'Two sets (£)', B1: '=Sheet1!B4*2' } : {},
  ];
}
const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
function fail(message) {
  throw new Error(message);
}
function parse(source, sheet, read) {
  const tokens =
    source.toUpperCase().match(/(?:\d+(?:\.\d*)?|\.\d+)(?:E[+-]?\d+)?|[A-Z]+\d*|[^\s]/g) || [];
  let i = 0;
  function take(token) {
    if (tokens[i] !== token) return false;
    i++;
    return true;
  }
  function ref(defaultSheet) {
    let selected = defaultSheet;
    if (tokens[i + 1] === '!') {
      const prefix = tokens[i];
      if (!['SHEET1', 'SHEET2'].includes(prefix)) fail('#REF!');
      selected = Number(prefix.slice(-1)) - 1;
      i += 2;
    }
    const addr = tokens[i++];
    if (!/^[A-H](?:[1-9]|1\d|2[0-4])$/.test(addr)) fail('#REF!');
    return { sheet: selected, addr, col: columns.indexOf(addr[0]), row: Number(addr.slice(1)) };
  }
  function numeric(value) {
    if (value === '') return 0;
    if (typeof value !== 'number') fail('#VALUE!');
    return value;
  }
  function aggregate(average) {
    if (!take('(')) fail('#FORMULA!');
    let total = 0,
      count = 0;
    function add(value) {
      if (typeof value === 'number') {
        total += value;
        count++;
      }
    }
    do {
      const start = i;
      if (/^[A-Z]+\d+$/.test(tokens[i])) {
        const a = ref(sheet);
        if (take(':')) {
          const b = ref(a.sheet);
          if (a.sheet !== b.sheet) fail('#REF!');
          for (let row = Math.min(a.row, b.row); row <= Math.max(a.row, b.row); row++)
            for (let col = Math.min(a.col, b.col); col <= Math.max(a.col, b.col); col++) {
              add(read(a.sheet, columns[col] + row));
            }
          continue;
        }
        if ([',', ')'].includes(tokens[i])) {
          add(read(a.sheet, a.addr));
          continue;
        }
      }
      i = start;
      add(expression());
    } while (take(','));
    if (!take(')')) fail('#FORMULA!');
    if (average && !count) fail('#DIV/0!');
    return average ? total / count : total;
  }
  function atom() {
    if (take('-')) return -atom();
    if (take('+')) return atom();
    if (take('(')) {
      const v = expression();
      if (!take(')')) fail('#FORMULA!');
      return v;
    }
    if (take('SUM')) return aggregate(false);
    if (take('AVERAGE')) return aggregate(true);
    if (number.test(tokens[i])) return Number(tokens[i++]);
    if (/^[A-Z]+\d+$/.test(tokens[i])) {
      const r = ref(sheet);
      return numeric(read(r.sheet, r.addr));
    }
    fail('#FORMULA!');
  }
  function product() {
    let v = atom();
    while (true) {
      if (take('*')) v *= atom();
      else if (take('/')) {
        const d = atom();
        if (!d) fail('#DIV/0!');
        v /= d;
      } else return v;
    }
  }
  function expression() {
    let v = product();
    while (true) {
      if (take('+')) v += product();
      else if (take('-')) v -= product();
      else return v;
    }
  }
  const value = expression();
  if (i !== tokens.length) fail('#FORMULA!');
  return value;
}

export function calculate(sheets) {
  const cache = new Map(),
    visiting = new Set();
  function read(sheet, addr) {
    const key = sheet + addr;
    if (visiting.has(key)) fail('#CYCLE!');
    if (!cache.has(key)) {
      visiting.add(key);
      const raw = sheets[sheet][addr] || '',
        s = raw.trim();
      try {
        const value = s.startsWith('=')
          ? parse(s.slice(1), sheet, read)
          : number.test(s)
            ? Number(s)
            : raw;
        if (typeof value === 'number' && !Number.isFinite(value)) fail('#NUM!');
        cache.set(key, value);
      } catch (e) {
        cache.set(key, e instanceof RangeError ? new Error('#FORMULA!') : e);
      } finally {
        visiting.delete(key);
      }
    }
    const v = cache.get(key);
    if (v instanceof Error) throw v;
    return v;
  }
  return (sheet, addr) => {
    try {
      return read(sheet, addr);
    } catch (e) {
      return e.message;
    }
  };
}
export function display(v) {
  return typeof v === 'number' ? String(Number(v.toPrecision(15))) : v;
}
export function sheetCSV(sheets, index) {
  const addresses = Object.keys(sheets[index]),
    value = calculate(sheets);
  const width = Math.max(0, ...addresses.map(a => columns.indexOf(a[0]) + 1));
  const height = Math.max(0, ...addresses.map(a => Number(a.slice(1))));
  return Array.from({ length: height }, (_, r) =>
    Array.from(columns.slice(0, width), c => {
      const v = display(value(index, c + (r + 1)));
      return '"' + v.replaceAll('"', '""') + '"';
    }).join(','),
  ).join('\r\n');
}
