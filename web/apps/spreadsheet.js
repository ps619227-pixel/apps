import { spreadsheetDesk } from '../spreadsheet.js';
import { newSheets } from '../sheet-calc.js';

export default {
  kind: 'Spreadsheet',
  blurb: 'Small calculations',
  glyph: 'Σ',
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
  cover: () => '<div class="sheet-cover" aria-hidden="true"><span>Σ</span></div>',
};
