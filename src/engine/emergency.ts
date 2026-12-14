/*
 * Emergency fund — House Method (decision H11, owner ruling 2026-12-14).
 *
 * ENGINE EXTENSION, not UI code. The firm engine sizes the reserve two ways (with or without savings commitments). The
 * owner chose a third base: essential spending, less parents' allowance and donations, plus cash loan repayments and
 * cash insurance premiums. Savings plans and income tax are left out. Until the method is ported into the engine
 * (paraplanner), it lives here and replaces the engine's EMG-005 verdict and DEP-001's idle cash on the dashboard.
 * The cash it counts (EMG-001) and every amount it adds are the engine's own.
 */
import type { Run } from './run';

type Obj = Record<string, unknown>;

/** Expense categories this base leaves out, by owner ruling. */
export const LEFT_OUT = ['PARENTS_SUPPORT', 'CHARITY_DONATIONS', 'INCOME_TAX'];
const PER_YEAR: Record<string, number> = { MONTHLY: 12, ANNUAL: 1 };

export interface Emergency {
  /** Monthly amount the fund must cover. */
  monthlyBase: number;
  targetMonths: number;
  target: number;
  /** Emergency cash held (engine EMG-001). */
  held: number;
  months: number;
  /** held − target: negative means short. */
  gap: number;
  status: 'MEETS_TARGET' | 'BELOW_TARGET';
  /** Cash above the target, free to put to work (replaces DEP-001's idle cash). */
  idleCash?: number;
  /** DEP-001's one-off total with the idle cash swapped for this one. */
  oneOffSpendable?: number;
}

const n = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);
const known = (v: unknown) => (v && typeof v === 'object' && 'value' in (v as Obj) ? (v as Obj).value : v);
const cents = (x: number) => Math.round(x * 100) / 100;

export function emergency(doc: Obj, r: Run): Emergency | undefined {
  const out = (calc: string, key: string) => (r.get(calc)?.outputs as Obj | undefined)?.[key];
  const held = n(out('EMG-001', 'emergency.strict_emergency_cash_balance'));
  const targetMonths = n(out('EMG-005', 'emergency.target_months'));
  const loans = n(out('CF-003', 'cashflow.debt_service_cash_regular_month'));
  const premiums = n(out('CF-003', 'cashflow.premiums_protection_cash_regular_month'));
  if (![held, targetMonths, loans, premiums].every(Number.isFinite)) return undefined;

  let essentialYear = 0;
  for (const e of (doc.expense_items as Obj[] | undefined) ?? []) {
    if (known(e.essentiality) !== 'ESSENTIAL' || LEFT_OUT.includes(String(e.category))) continue;
    const a = n(e.amount), k = PER_YEAR[String(e.frequency)];
    if (!Number.isFinite(a) || !k) return undefined; // an essential line the base cannot read: no verdict, never a guess
    essentialYear += a * k;
  }
  const base = essentialYear / 12 + loans + premiums;
  const target = cents(targetMonths * base);
  const res: Emergency = {
    monthlyBase: cents(base), targetMonths, target, held,
    months: base > 0 ? held / base : Infinity,
    gap: cents(held - target),
    status: held >= target ? 'MEETS_TARGET' : 'BELOW_TARGET',
  };

  // Idle cash, by DEP-001's own rule: cash counted − (target − ring-fenced emergency cash already held, not below 0).
  const items = out('DEP-001', 'deploy.items') as Obj[] | undefined;
  const idle = items?.find((i) => i.id === 'IDLE_CASH');
  const d = idle?.detail as Obj | undefined;
  if (idle && d) {
    const counted = n(d.cash_counted), ring = n(d.reserve_held_ring_fenced_e_cash);
    if (Number.isFinite(counted) && Number.isFinite(ring)) {
      res.idleCash = cents(Math.max(0, counted - Math.max(0, target - ring)));
      const total = n((out('DEP-001', 'deploy.summary') as Obj | undefined)?.one_off_spendable_total);
      if (Number.isFinite(total) && Number.isFinite(n(idle.amount))) res.oneOffSpendable = cents(total - n(idle.amount) + res.idleCash);
    }
  }
  return res;
}
