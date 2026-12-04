import { spreadsheetDesk } from '../spreadsheet.js';
import { newSheets, calculate, display } from '../sheet-calc.js';
import { thumbCanvas } from '../kit/thumbnail.js';

export default {
  kind: 'Spreadsheet',
  blurb: 'Small calculations',
  icon: 'spreadsheet',
  accent: '#3a9a7a',
  history: 'snapshots',
  exportLabel: 'tab CSV',
  sample: true,
  create(sample) {
    return {
      name: sample ? 'Supplies budget' : 'Untitled workbook',
      sheets: newSheets(sample),
      highlightNegatives: false,
    };
  },
  mount(main, doc) {
    return { export: spreadsheetDesk(main, doc) };
  },
  thumbnail(doc) {
    const { canvas, g } = thumbCanvas('#fbfbf8'),
      value = calculate(doc.sheets),
      cols = 'ABCD',
      w = 56,
      h = 18;
    g.font = '10px -apple-system, sans-serif';
    g.textBaseline = 'middle';
    for (let r = 0; r < 8; r++)
      for (let c = 0; c < 4; c++) {
        const x = 8 + c * w,
          y = 8 + r * h;
        g.strokeStyle = '#d8d8d2';
        g.strokeRect(x + 0.5, y + 0.5, w, h);
        g.fillStyle = doc.fills?.[0]?.[cols[c] + (r + 1)] || 'transparent';
        g.fillRect(x + 1, y + 1, w - 1, h - 1);
        g.fillStyle = '#2b2b28';
        g.fillText(String(display(value(0, cols[c] + (r + 1)))).slice(0, 9), x + 4, y + h / 2 + 1);
      }
    return canvas;
  },
  cover: () => '<div class="sheet-cover" aria-hidden="true"><span>Σ</span></div>',
};
