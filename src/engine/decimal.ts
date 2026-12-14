/* Exact decimal text addition, used only to assemble a loan's total instalment from its cash and CPF parts
   (the engine checks the parts add up to the total). Never used for a planning figure. */
export function addDecimalText(parts: string[]): string {
  const scale = Math.max(0, ...parts.map((x) => (x.split('.')[1] ?? '').length));
  const sum = parts.reduce((t, x) => {
    const [i, f = ''] = x.split('.');
    const neg = i.startsWith('-');
    const v = BigInt((neg ? i.slice(1) : i) + f.padEnd(scale, '0'));
    return t + (neg ? -v : v);
  }, 0n);
  const neg = sum < 0n;
  const abs = (neg ? -sum : sum).toString().padStart(scale + 1, '0');
  const out = scale ? `${abs.slice(0, -scale)}.${abs.slice(-scale)}`.replace(/\.?0+$/, '') : abs;
  return (neg ? '-' : '') + out;
}

/** A date plus whole years (a birthday at an age). 29 Feb falls to 28 Feb in a common year. */
export function addYears(iso: string, years: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y + years, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) dt.setUTCDate(0);
  return dt.toISOString().slice(0, 10);
}
