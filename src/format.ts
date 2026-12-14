/* Display formatting only: rounding a figure for the screen, never working one out. */
const n = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);

export function money(v: unknown, opts: { sign?: boolean } = {}): string {
  const x = n(v);
  if (!Number.isFinite(x)) return '—';
  const s = `$${Math.round(Math.abs(x)).toLocaleString('en-SG')}`;
  return x < 0 ? `−${s}` : opts.sign && x > 0 ? `+${s}` : s;
}
export const moneyShort = (v: unknown) => {
  const x = n(v);
  if (!Number.isFinite(x)) return '—';
  const a = Math.abs(x);
  const s = a >= 1e6 ? `$${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)}m` : a >= 1e3 ? `$${Math.round(a / 1e3)}k` : `$${Math.round(a)}`;
  return x < 0 ? `−${s}` : s;
};
export const pct = (v: unknown, dp = 0) => { const x = n(v); return Number.isFinite(x) ? `${(x * 100).toFixed(dp)}%` : '—'; };
export const months = (v: unknown) => { const x = n(v); return Number.isFinite(x) ? `${x.toFixed(1)} months` : '—'; };
export const date = (iso?: string) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-SG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—');
