/*
 * The dashboard's view model. It only PICKS figures and verdicts the engine (and the house protection extension) already
 * produced, and puts plain words on them. No sums, no comparisons with thresholds: the engine's band says which side a
 * value is on.
 */
import type { Run } from '../engine/run';
import type { Protection, Light } from '../engine/protection';
import type { Emergency } from '../engine/emergency';
import { money, months, pct } from '../format';

export type Tone = 'good' | 'warning' | 'critical' | 'unknown';
export interface Verdict { tone: Tone; word: string }

type Obj = Record<string, unknown>;
interface Band { status: string; min: string | null; min_inclusive: boolean | null; max: string | null; max_inclusive: boolean | null }

const TONE: Record<string, Verdict> = {
  GREEN: { tone: 'good', word: 'Healthy' },
  WITHIN_LIMIT: { tone: 'good', word: 'Within limit' },
  MEETS_TARGET: { tone: 'good', word: 'On target' },
  AMBER: { tone: 'warning', word: 'Watch' },
  BELOW_TARGET: { tone: 'critical', word: 'Below target' },
  RED: { tone: 'critical', word: 'Act now' },
  UNKNOWN: { tone: 'unknown', word: 'Not known yet' },
};
export const verdict = (status: unknown): Verdict => TONE[String(status)] ?? { tone: 'unknown', word: 'Not known yet' };
export const lightVerdict = (l: Light): Verdict => verdict(l === 'GREEN' ? 'GREEN' : l === 'AMBER' ? 'AMBER' : l === 'RED' ? 'RED' : 'UNKNOWN');

const out = (r: Run, calc: string, key: string): unknown => (r.get(calc)?.outputs as Obj | undefined)?.[key];
const ready = (r: Run, calc: string) => /^READY/.test(r.get(calc)?.state ?? '');

/** The range a value sits in, in words ("35% or less", "more than 6 months"), from the engine's band record. */
export function bandWords(b: Band | undefined, fmt: (v: unknown) => string): string {
  if (!b) return '';
  const lo = b.min !== null ? `${fmt(b.min)}${b.min_inclusive ? ' or more' : ''}` : '';
  const hi = b.max !== null ? `${fmt(b.max)}${b.max_inclusive ? ' or less' : ''}` : '';
  if (lo && hi) return `${b.min_inclusive ? 'From' : 'Over'} ${fmt(b.min)} to ${b.max_inclusive ? '' : 'under '}${fmt(b.max)}`;
  if (lo) return b.min_inclusive ? lo : `More than ${fmt(b.min)}`;
  if (hi) return b.max_inclusive ? hi : `Under ${fmt(b.max)}`;
  return '';
}

/* ------------------------------------------------------------------ ratios */

export interface RatioRow { label: string; help: string; value: string; verdict: Verdict; range: string; ready: boolean }

const RATIOS: { calc: string; key: string; status: string; band: string; fmt: (v: unknown) => string; label: string; help: string }[] = [
  { calc: 'RAT-001', key: 'ratio.basic_liquidity_months', status: 'ratio.basic_liquidity_status', band: 'ratio.basic_liquidity_band', fmt: months, label: 'Cash on hand', help: 'Months of spending your cash covers' },
  { calc: 'CF-004', key: 'cashflow.savings_ratio_regular_month', status: 'cashflow.savings_ratio_regular_month_status', band: 'cashflow.savings_ratio_regular_month_band', fmt: pct, label: 'Savings rate', help: 'Share of take-home pay saved each month' },
  { calc: 'RAT-012', key: 'ratio.expenses_to_take_home_regular_month', status: 'ratio.expenses_to_take_home_regular_month_status', band: 'ratio.expenses_to_take_home_regular_month_band', fmt: pct, label: 'Spending', help: 'Living costs as a share of take-home pay' },
  { calc: 'RAT-005', key: 'ratio.fixed_expense', status: 'ratio.fixed_expense_status', band: 'ratio.fixed_expense_band', fmt: pct, label: 'Fixed commitments', help: 'Fixed bills, loans, premiums and savings plans, against take-home pay' },
  { calc: 'RAT-006', key: 'ratio.debt_service_all_to_take_home', status: 'ratio.debt_service_status', band: 'ratio.debt_service_band', fmt: pct, label: 'Loan repayments', help: 'All loan repayments, cash and CPF, against take-home pay' },
  { calc: 'RAT-007', key: 'ratio.non_mortgage_debt_service', status: 'ratio.non_mortgage_debt_service_status', band: 'ratio.non_mortgage_debt_service_band', fmt: pct, label: 'Other loans', help: 'Loans other than the home loan, against take-home pay' },
  { calc: 'RAT-006', key: 'ratio.debt_service_gross', status: 'ratio.debt_service_gross_status', band: 'ratio.debt_service_gross_band', fmt: pct, label: 'Bank borrowing limit', help: 'Loan repayments against gross pay (the 55% limit banks apply)' },
  { calc: 'RAT-012', key: 'ratio.protection_premiums_to_take_home_regular_month', status: 'ratio.protection_premiums_to_take_home_regular_month_status', band: 'ratio.protection_premiums_to_take_home_regular_month_band', fmt: pct, label: 'Insurance premiums', help: 'Protection premiums paid in cash, against take-home pay' },
  { calc: 'RAT-002', key: 'ratio.liquid_to_networth', status: 'ratio.liquid_to_networth_status', band: 'ratio.liquid_to_networth_band', fmt: pct, label: 'Cash in net worth', help: 'Cash as a share of net worth' },
  { calc: 'RAT-003', key: 'ratio.debt_to_assets', status: 'ratio.debt_to_assets_status', band: 'ratio.debt_to_assets_band', fmt: pct, label: 'Debt to assets', help: 'What you owe against what you own' },
  { calc: 'RAT-004', key: 'ratio.solvency', status: 'ratio.solvency_status', band: 'ratio.solvency_band', fmt: pct, label: 'Solvency', help: 'Net worth as a share of everything you own' },
  { calc: 'RAT-008', key: 'ratio.invested_to_networth', status: 'ratio.invested_to_networth_status', band: 'ratio.invested_to_networth_band', fmt: pct, label: 'Invested', help: 'Investments as a share of net worth' },
  { calc: 'RAT-009', key: 'ratio.cpf_home_share_of_assets', status: 'ratio.cpf_home_status', band: 'ratio.cpf_home_band', fmt: pct, label: 'Tied up in CPF and home', help: 'CPF and your home as a share of everything you own' },
];

export function ratios(r: Run): RatioRow[] {
  return RATIOS.map((d) => ({
    label: d.label,
    help: d.help,
    value: d.fmt(out(r, d.calc, d.key)),
    verdict: verdict(out(r, d.calc, d.status)),
    range: bandWords(out(r, d.calc, d.band) as Band | undefined, d.fmt),
    ready: ready(r, d.calc),
  }));
}

/* ------------------------------------------------------------------ analysis tiles */

export interface Tile { title: string; headline: string; verdict: Verdict; lines: string[] }

/** CPF at 55 (provisional reading: Full or Enhanced sum reached is good, Basic is watch, below Basic is act). */
const TIER: Record<string, Verdict> = {
  ERS: { tone: 'good', word: 'Enhanced sum' },
  FRS: { tone: 'good', word: 'Full sum' },
  BRS: { tone: 'warning', word: 'Basic sum' },
};

export function tiles(r: Run, p: Protection | undefined, e: Emergency | undefined): Tile[] {
  const cf = (k: string) => out(r, 'CF-003', k);
  const sum = out(r, 'CPF-017', 'cpf.retirement_sum_targets') as Obj | undefined;
  const pay = out(r, 'CPF-017', 'cpf.retirement_sum_targets.payouts') as Obj | undefined;
  const tier = sum?.tier_reached_at_55 as string | undefined;
  const surplus = cf('cashflow.unallocated_surplus_regular_month');
  return [
    {
      title: 'Cash flow',
      headline: `${money(surplus, { sign: true })} a month`,
      verdict: verdict(out(r, 'CF-004', 'cashflow.savings_ratio_regular_month_status')),
      lines: [
        `Take-home pay ${money(cf('cashflow.take_home_income_regular_month'))}`,
        `Living costs ${money(cf('cashflow.living_expenses_regular_month'))}`,
        `Loans ${money(cf('cashflow.debt_service_cash_regular_month'))} · premiums ${money(cf('cashflow.premiums_protection_cash_regular_month'))} · savings plans ${money(cf('cashflow.savings_committed_regular_month'))}`,
        `Savings rate ${pct(out(r, 'CF-004', 'cashflow.savings_ratio_regular_month'))}`,
      ],
    },
    {
      title: 'Emergency fund',
      headline: e ? months(e.months) : 'Not known yet',
      verdict: verdict(e?.status),
      lines: e ? [
        `Emergency cash ${money(e.held)}`,
        `Target ${e.targetMonths} months of ${money(e.monthlyBase)}: ${money(e.target)}`,
        `Difference ${money(e.gap, { sign: true })}`,
        'Counts essential spending, loans and premiums; not parents\' allowance, donations, savings plans or tax',
      ] : ['Needs the expense lines, the loans and the emergency fund months'],
    },
    {
      title: 'Loans',
      headline: `${pct(out(r, 'RAT-006', 'ratio.debt_service_all_to_take_home'))} of take-home`,
      verdict: verdict(out(r, 'RAT-006', 'ratio.debt_service_status')),
      lines: [
        `Cash part ${pct(out(r, 'RAT-006', 'ratio.debt_service_cash'))} of take-home`,
        `Against gross pay ${pct(out(r, 'RAT-006', 'ratio.debt_service_gross'))} (bank limit 55%)`,
        `Owed in total ${money(out(r, 'NW-001', 'networth.total_liabilities'))}`,
      ],
    },
    {
      title: 'CPF at 55',
      headline: tier ? `${TIER[tier]?.word ?? tier} reached` : 'Not known yet',
      verdict: tier ? TIER[tier] ?? { tone: 'critical', word: 'Below Basic sum' } : verdict(undefined),
      lines: [
        `Retirement Account at 55 ${money((sum?.ra_at_55 as Obj | undefined)?.amount)}`,
        `CPF LIFE from ${pay?.start_age ?? '—'}: about ${money((pay?.projected as Obj | undefined)?.STANDARD)} a month (Standard plan)`,
        'Assumes no top-ups',
      ],
    },
    {
      title: 'Protection',
      headline: !p || p.blocked ? 'Not known yet' : `${p.redCurves} of ${p.curves.length} covers short`,
      verdict: p ? lightVerdict(p.overall) : verdict(undefined),
      lines: p?.blocked ? [p.blocked] : (p?.curves ?? []).map((c) => `${c.label}: ${c.shortfallToday > 0 ? `short ${money(c.shortfallToday)} today` : 'covered today'}`),
    },
    {
      title: 'Net worth',
      headline: money(out(r, 'NW-001', 'networth.net_worth')),
      verdict: verdict(out(r, 'RAT-004', 'ratio.solvency_status')),
      lines: [
        `Own ${money(out(r, 'NW-001', 'networth.total_assets'))} · owe ${money(out(r, 'NW-001', 'networth.total_liabilities'))}`,
        `Without CPF ${money(out(r, 'NW-001', 'networth.net_worth_excl_cpf'))}`,
        `Without your home ${money(out(r, 'NW-001', 'networth.net_worth_excl_own_home'))}`,
      ],
    },
  ];
}

/* ------------------------------------------------------------------ CPF projection */

export interface CpfSeries { ages: number[]; oa: number[]; sa: number[]; ma: number[]; ra: number[]; notes: string[] }

export function cpfProjection(r: Run): CpfSeries | undefined {
  const p = out(r, 'CPF-006', 'cpf.projection') as { age_end: number; closing: Record<'oa' | 'sa' | 'ma' | 'ra', string> }[] | undefined;
  if (!Array.isArray(p) || !p.length) return undefined;
  const col = (k: 'oa' | 'sa' | 'ma' | 'ra') => p.map((y) => Number(y.closing[k]));
  const notes = ((r.get('CPF-006')?.limitations ?? []) as { detail?: string }[]).map((l) => l.detail).filter((d): d is string => !!d);
  return { ages: p.map((y) => y.age_end), oa: col('oa'), sa: col('sa'), ma: col('ma'), ra: col('ra'), notes };
}

/* ------------------------------------------------------------------ deployable resources */

export interface Deployable { label: string; amount: string; when: string; spendable: boolean; waiting: string[] }

export function deployables(r: Run, e: Emergency | undefined): { items: Deployable[]; monthly: string; oneOff: string } | undefined {
  const items = out(r, 'DEP-001', 'deploy.items') as Obj[] | undefined;
  const sum = out(r, 'DEP-001', 'deploy.summary') as Obj | undefined;
  if (!items) return undefined;
  return {
    monthly: money(sum?.monthly_spendable, { sign: true }),
    oneOff: money(e?.oneOffSpendable ?? sum?.one_off_spendable_total),
    items: items.map((i) => ({
      label: String(i.label ?? i.id).replace(/\(P1\)/, '').replace(/ — information only/, ''),
      amount: i.id === 'IDLE_CASH' && e?.idleCash !== undefined ? money(e.idleCash) : i.amount === null ? '—' : money(i.amount, { sign: i.timing === 'MONTHLY' }),
      when: i.timing === 'MONTHLY' ? 'Every month' : i.date ? 'Now' : 'Date not given',
      spendable: i.spendable === true,
      waiting: ((i.needs as string[]) ?? []),
    })),
  };
}

/* ------------------------------------------------------------------ estate */

const ESTATE_ITEM: Record<string, string> = {
  WILL: 'Will', LPA: 'Lasting Power of Attorney', AMD: 'Advance Medical Directive', ACP: 'Advance Care Plan',
  CPF_NOMINATION: 'CPF nomination', INSURANCE_NOMINATIONS: 'Insurance nominations', TRUST: 'Trust',
  LETTER_OF_WISHES: 'Letter of wishes', DIGITAL_ASSETS: 'Digital assets list',
};
const ESTATE_STATUS: Record<string, Verdict> = {
  COMPLETED: { tone: 'good', word: 'Done' }, NOMINATED: { tone: 'good', word: 'Done' }, ALL_NOMINATED: { tone: 'good', word: 'Done' },
  IN_PROGRESS: { tone: 'warning', word: 'In progress' }, PARTIAL: { tone: 'warning', word: 'Some done' }, SOME_NOMINATED: { tone: 'warning', word: 'Some done' },
  NOT_STARTED: { tone: 'critical', word: 'Not done' }, NOT_NOMINATED: { tone: 'critical', word: 'Not done' }, NONE_NOMINATED: { tone: 'critical', word: 'Not done' },
};

export function estate(r: Run): { item: string; verdict: Verdict }[] {
  const list = out(r, 'EST-001', 'estate.readiness_checklist') as { item: string; status: string; applicable: boolean }[] | undefined;
  return (list ?? []).filter((i) => i.applicable).map((i) => ({
    item: ESTATE_ITEM[i.item] ?? i.item,
    verdict: ESTATE_STATUS[i.status] ?? { tone: 'unknown', word: 'Not known yet' },
  }));
}

/** Policies whose payout would go to the estate (no nomination), as the engine reports. */
export function policiesToEstate(r: Run): number | undefined {
  const cov = out(r, 'EST-002', 'estate.nomination_coverage') as { summary?: { to_estate?: number } } | undefined;
  return cov?.summary?.to_estate;
}
