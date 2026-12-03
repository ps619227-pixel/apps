import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculate, display, sheetCSV, newSheets } from '../web/sheet-calc.js';

const calc = (sheet1, sheet2 = {}) => calculate([sheet1, sheet2]);

test('the sample workbook gives 20 and 40, and 23 and 46 after an edit', () => {
  const sheets = newSheets(true);
  let value = calculate(sheets);
  assert.equal(value(0, 'B4'), 20);
  assert.equal(value(1, 'B1'), 40);
  sheets[0].B2 = '15';
  value = calculate(sheets);
  assert.equal(value(0, 'B4'), 23);
  assert.equal(value(1, 'B1'), 46);
});

test('arithmetic follows precedence, brackets and unary minus', () => {
  const value = calc({ A1: '=2+3*4', A2: '=(2+3)*4', A3: '=-2*-3', A4: '=10/4-1' });
  assert.equal(value(0, 'A1'), 14);
  assert.equal(value(0, 'A2'), 20);
  assert.equal(value(0, 'A3'), 6);
  assert.equal(value(0, 'A4'), 1.5);
});

test('formulas are case-insensitive', () => {
  assert.equal(calc({ A1: '3', A2: '=sum(a1:a1)*2' })(0, 'A2'), 6);
});

test('SUM and AVERAGE skip blanks and text but count zero', () => {
  const value = calc({
    A1: '4',
    A2: '0',
    A3: 'note',
    A5: '8',
    B1: '=SUM(A1:A5)',
    B2: '=AVERAGE(A1:A5)',
    B3: '=SUM(A1,A5,1)',
  });
  assert.equal(value(0, 'B1'), 12);
  assert.equal(value(0, 'B2'), 4);
  assert.equal(value(0, 'B3'), 13);
});

test('a reference can read the other sheet', () => {
  assert.equal(calc({ C3: '7' }, { A1: '=Sheet1!C3+1' })(1, 'A1'), 8);
});

test('errors are reported, not thrown', () => {
  const value = calc({
    A1: '=A2',
    A2: '=A1',
    B1: '=1/0',
    B2: '=1+',
    B3: '=Z99',
    B4: 'text',
    B5: '=B4+1',
    B6: '=AVERAGE(C1:C3)',
  });
  assert.equal(value(0, 'A1'), '#CYCLE!');
  assert.equal(value(0, 'B1'), '#DIV/0!');
  assert.equal(value(0, 'B2'), '#FORMULA!');
  assert.equal(value(0, 'B3'), '#REF!');
  assert.equal(value(0, 'B5'), '#VALUE!');
  assert.equal(value(0, 'B6'), '#DIV/0!');
});

test('display trims floating point noise', () => {
  assert.equal(display(0.1 + 0.2), '0.3');
  assert.equal(display('words'), 'words');
});

test('CSV export writes calculated values and escapes quotes', () => {
  const csv = sheetCSV([{ A1: 'say "hi"', B1: '2', B2: '=B1*3' }, {}], 0);
  assert.equal(csv, '"say ""hi""","2"\r\n"","6"');
});
