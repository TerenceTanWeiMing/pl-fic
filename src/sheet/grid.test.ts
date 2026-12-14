import { describe, expect, it } from 'vitest';
import { decimal, firstEmptyRow, isoDate, rate, readSheet, yesNo } from './grid';

describe('typed reads', () => {
  it('reads money without guessing', () => {
    expect(decimal('$1,200.50')).toBe('1200.5');
    expect(decimal(1200)).toBe('1200');
    expect(decimal('')).toBeUndefined();
    expect(decimal('about 2k')).toBeUndefined();
    expect(decimal(0)).toBe('0');
  });
  it('reads rates in every form an advisor types', () => {
    expect(rate(0.026)).toBe('0.026');
    expect(rate('2.6%')).toBe('0.026');
    expect(rate(2.6)).toBe('0.026');
    expect(rate(0.026000000000000002)).toBe('0.026');
    expect(rate('35%')).toBe('0.35');
  });
  it('reads dates only when real', () => {
    expect(isoDate('13/12/2026')).toBe('2026-12-13');
    expect(isoDate('2026-02-30')).toBeUndefined();
    expect(isoDate(new Date(Date.UTC(1986, 0, 1)))).toBe('1986-01-01');
  });
  it('reads yes and no', () => {
    expect(yesNo('Yes')).toBe(true);
    expect(yesNo('No')).toBe(false);
    expect(yesNo('maybe')).toBeUndefined();
  });
});

describe('readSheet', () => {
  it('follows the column A contract', () => {
    const f = readSheet({
      'Cash Flow': [
        ['section:Your Income', 'Your Income'],
        ['cols:monthly,annual,remarks', 'Item', 'Monthly', 'Annual'],
        ['income.gross_salary', 'Gross salary', 6000, null, ' note '],
        ['income.bonus', 'Bonus', null, 12000],
      ],
      You: [
        ['table:family', 'name', 'relationship'],
        [null, 'Name', 'Relationship'],
        ['family[1]', 'SAMPLE child', 'Child'],
        ['family[2]', null, null],
        ['end:family'],
      ],
    });
    expect(f.lines['income.gross_salary']).toEqual({ monthly: 6000, remarks: 'note' });
    expect(f.lines['income.bonus']).toEqual({ annual: 12000 });
    expect(f.tables.family).toEqual([{ row: 1, name: 'SAMPLE child', relationship: 'Child' }]);
    expect(f.warnings.some((w) => w.includes('"CPF"'))).toBe(true);
  });
});

describe('writing back', () => {
  it('reads Google Sheets serial dates', () => {
    expect(isoDate(31486)).toBe('1986-03-15');
    expect(isoDate(1.5)).toBeUndefined();
  });
  it('finds the first empty Reviews row and its columns', () => {
    const grid = [
      ['table:reviews', 'as_at', 'engine_version', 'net_worth'],
      [null, 'As at', 'Engine version', 'Net worth'],
      ['reviews[1]', '2026-01-01', '0.22.1', 100],
      ['reviews[2]', null, null, null],
      ['end:reviews'],
    ];
    expect(firstEmptyRow(grid, 'reviews')).toEqual({ row: 4, cols: { as_at: 'B', engine_version: 'C', net_worth: 'D' } });
  });
});
