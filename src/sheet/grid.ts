/*
 * Sheet reader. Turns the cells of a client sheet (any source: Google Sheets or an .xlsx file) into SheetFacts,
 * following the template contract in template/build_template.py (hidden column A holds the keys).
 * It only reads and tidies values; it never calculates.
 */

/** One cell as a source gives it. Google Sheets gives strings and numbers; an .xlsx file can also give Dates. */
export type Cell = string | number | boolean | Date | null | undefined;
/** A tab: rows of cells, column A first. */
export type Grid = Cell[][];

/** A single-value line: its cells by column key (value, monthly, annual, rate, remarks, source, as_of, ...). */
export type Line = Record<string, Cell>;
/** A table row: its cells by column key. `row` is the 1-based data row on the sheet. */
export type TableRow = Record<string, Cell> & { row: number };

export interface SheetFacts {
  lines: Record<string, Line>;
  tables: Record<string, TableRow[]>;
  /** Tabs read, in order. */
  tabs: string[];
  /** Things the reader could not use (a missing tab, an unknown marker). */
  warnings: string[];
}

export const REQUIRED_TABS = ['You', 'Cash Flow', 'CPF', 'Assets & Liabilities', 'Current Insurance', 'Servicing', 'Plan Settings', 'Reviews'];

const isBlank = (c: Cell) => c === null || c === undefined || (typeof c === 'string' && c.trim() === '');

export function readSheet(tabs: Record<string, Grid>): SheetFacts {
  const out: SheetFacts = { lines: {}, tables: {}, tabs: Object.keys(tabs), warnings: [] };
  for (const t of REQUIRED_TABS) if (!(t in tabs)) out.warnings.push(`The sheet has no "${t}" tab. Is this a copy of the FIC template?`);
  for (const [tab, grid] of Object.entries(tabs)) {
    let cols: string[] = [];
    let table: { key: string; cols: string[] } | null = null;
    grid.forEach((row) => {
      const a = typeof row?.[0] === 'string' ? row[0].trim() : '';
      if (!a) return;
      if (a.startsWith('section:')) { cols = []; return; }
      if (a.startsWith('cols:')) { cols = a.slice(5).split(',').map((s) => s.trim()); return; }
      if (a.startsWith('table:')) {
        const key = a.slice(6);
        table = { key, cols: row.slice(1).map((c) => (typeof c === 'string' ? c.trim() : '')) };
        out.tables[key] = [];
        return;
      }
      if (a.startsWith('end:')) { table = null; return; }
      const m = /^([a-z_]+)\[(\d+)\]$/.exec(a);
      if (m) {
        const t = table as { key: string; cols: string[] } | null;
        if (!t || t.key !== m[1]) { out.warnings.push(`${tab}: row "${a}" is outside its table`); return; }
        const cells = row.slice(1);
        if (cells.every(isBlank)) return;
        const r: TableRow = { row: Number(m[2]) };
        t.cols.forEach((k, j) => { if (k && !isBlank(cells[j])) r[k] = tidy(cells[j]); });
        out.tables[t.key].push(r);
        return;
      }
      if (/^[a-z_]+\.[a-z0-9_]+$/.test(a)) {
        const line: Line = {};
        cols.forEach((k, j) => { const c = row[2 + j]; if (k && !isBlank(c)) line[k] = tidy(c); });
        out.lines[a] = line;
        return;
      }
      out.warnings.push(`${tab}: unknown marker "${a}" in column A`);
    });
  }
  return out;
}

function tidy(c: Cell): Cell {
  return typeof c === 'string' ? c.trim() : c;
}

/* ------------------------------------------------------------------ typed reads (never guess, never 0 for blank) */

/** A money or plain number as decimal text ("1200", "0.5"), or undefined when blank or not a number. */
export function decimal(c: Cell): string | undefined {
  if (typeof c === 'number') return Number.isFinite(c) ? numText(c) : undefined;
  if (typeof c !== 'string') return undefined;
  const s = c.replace(/[$,\s]/g, '').replace(/^S\$/i, '');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return undefined;
  return s.replace(/^(-?)0+(\d)/, '$1$2').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
}

/** A rate as a decimal fraction text ("0.026"). Accepts 0.026, "2.6%", or 2.6 (read as 2.6%). */
export function rate(c: Cell): string | undefined {
  if (typeof c === 'string' && c.trim().endsWith('%')) {
    const d = decimal(c.trim().slice(0, -1));
    return d === undefined ? undefined : shiftLeft2(d);
  }
  const d = decimal(c);
  if (d === undefined) return undefined;
  return Math.abs(Number(d)) > 1 ? shiftLeft2(d) : d;
}

/** A whole number (an age, a count of years). */
export function integer(c: Cell): number | undefined {
  const d = decimal(c);
  return d !== undefined && /^-?\d+$/.test(d) ? Number(d) : undefined;
}

/**
 * A date as ISO yyyy-mm-dd. Accepts a Date, a spreadsheet serial day number (Google Sheets sends dates this way, so the
 * sheet's locale never matters), dd/mm/yyyy, d/m/yyyy, yyyy-mm-dd. Not a real calendar date: undefined.
 */
export function isoDate(c: Cell): string | undefined {
  if (c instanceof Date) return Number.isNaN(c.getTime()) ? undefined : c.toISOString().slice(0, 10);
  if (typeof c === 'number') return Number.isInteger(c) && c > 0 && c < 2958466 ? new Date(Date.UTC(1899, 11, 30 + c)).toISOString().slice(0, 10) : undefined;
  if (typeof c !== 'string') return undefined;
  let y: number, m: number, d: number;
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(c.trim());
  const ymd = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(c.trim());
  if (dmy) [d, m, y] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])];
  else if (ymd) [y, m, d] = [Number(ymd[1]), Number(ymd[2]), Number(ymd[3])];
  else return undefined;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return undefined;
  return dt.toISOString().slice(0, 10);
}

export function text(c: Cell): string | undefined {
  if (c === null || c === undefined) return undefined;
  if (c instanceof Date) return isoDate(c);
  const s = String(c).trim();
  return s ? s : undefined;
}

/** Yes / No → true / false; anything else undefined. */
export function yesNo(c: Cell): boolean | undefined {
  if (typeof c === 'boolean') return c;
  const s = text(c)?.toLowerCase();
  return s === 'yes' || s === 'y' ? true : s === 'no' || s === 'n' ? false : undefined;
}

/* Exact text arithmetic only: move the decimal point two places, so 2.6 → 0.026 without floating-point noise. */
function shiftLeft2(d: string): string {
  const neg = d.startsWith('-');
  const [i, f = ''] = (neg ? d.slice(1) : d).split('.');
  const digits = (i.padStart(3, '0') + f);
  const point = digits.length - f.length - 2;
  const out = `${digits.slice(0, point)}.${digits.slice(point)}`.replace(/^0+(\d)/, '$1').replace(/\.?0+$/, '');
  return (neg ? '-' : '') + (out === '' ? '0' : out);
}

/** A float from a sheet (0.026 can arrive as 0.026000000000000002) → its shortest exact decimal text. */
function numText(n: number): string {
  const s = Number(n.toPrecision(12)).toString();
  if (!/e/i.test(s)) return s;
  return n.toFixed(12).replace(/\.?0+$/, '');
}

/** The first empty row of a table (for the app to write into), as a 1-based sheet row and each column's letter. */
export function firstEmptyRow(grid: Grid, key: string): { row: number; cols: Record<string, string> } | undefined {
  let cols: Record<string, string> | undefined;
  for (let i = 0; i < grid.length; i++) {
    const a = typeof grid[i]?.[0] === 'string' ? (grid[i][0] as string).trim() : '';
    if (a === `table:${key}`) {
      cols = {};
      grid[i].forEach((c, j) => { if (j > 0 && typeof c === 'string' && c.trim()) cols![c.trim()] = String.fromCharCode(65 + j); });
    } else if (cols && new RegExp(`^${key}\\[\\d+\\]$`).test(a) && grid[i].slice(1).every(isBlank)) {
      return { row: i + 1, cols };
    } else if (a === `end:${key}`) return undefined;
  }
  return undefined;
}
