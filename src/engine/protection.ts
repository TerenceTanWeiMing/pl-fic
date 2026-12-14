/*
 * Protection needs — House Method v0.2 (docs/PROTECTION-NEEDS-SPEC.md), year by year from today to retirement age.
 *
 * This is an ENGINE EXTENSION, not UI code: the firm engine (paraplanner) does not yet have the peak-need curve, so the
 * house method lives here, tested, until it is ported into the engine (see docs/PROTECTION-NEEDS-SPEC.md "Engine
 * alignment"). It reads the same client file the engine reads, plus engine outputs for take-home pay, living expenses,
 * the disability-income need and the 9× / 4× benchmark. Money is in today's dollars (real discount rate).
 */
import type { Run } from './run';
import { HOUSE } from './house';

type Obj = Record<string, unknown>;

export type Light = 'GREEN' | 'AMBER' | 'RED' | 'UNKNOWN';
export interface YearPoint { age: number; year: number; need: number; cover: number; gap: number }
export interface Curve {
  trigger: 'DEATH' | 'TPD' | 'CI_SEVERE' | 'CI_EARLY';
  label: string;
  series: YearPoint[];
  maxNeed: number;
  maxNeedAge: number;
  shortfallToday: number;
  shortfallAtPeak: number;
  /** Largest shortfall in any year (drives the light). */
  worstShortfall: number;
  light: Light;
  benchmark?: { label: string; amount: number };
}
export interface Monthly { label: string; need: number; cover: number; gap: number; light: Light; note?: string }
export interface Hospital { wanted?: string; plan?: string; light: Light; words: string }
export interface Protection {
  curves: Curve[];
  disability?: Monthly;
  longTermCare?: Monthly;
  hospital: Hospital;
  /** Plain-English notes on what was assumed or left out. */
  notes: string[];
  /** Why there is no curve at all (missing date of birth, already past retirement age). */
  blocked?: string;
  /** The worst light across every need, and how many of the curves are red. */
  overall: Light;
  redCurves: number;
}
export interface ProtectionInputs {
  asOf: string;
  retirementAge: number;
  discountRate: number;
  severeCiYears: number;
  legacyWish: number;
  wardWanted?: string;
}

const WARDS = ['B2/C', 'B1', 'A', 'Private'];
const num = (v: unknown): number | undefined => {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) return Number(v);
  if (v && typeof v === 'object' && (v as Obj).state === 'KNOWN') return num((v as Obj).value);
  return undefined;
};
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const arr = (doc: Obj, k: string): Obj[] => (Array.isArray(doc[k]) ? (doc[k] as Obj[]) : []);

/** Whole years between two ISO dates. */
export function ageOn(dob: string, on: string): number {
  const [y1, m1, d1] = dob.split('-').map(Number);
  const [y2, m2, d2] = on.split('-').map(Number);
  return y2 - y1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0);
}
const plusYears = (iso: string, n: number) => `${Number(iso.slice(0, 4)) + n}${iso.slice(4)}`;

/** Present value of a level yearly amount for n years (end of year), at real rate r. n may be fractional. */
export function pv(annual: number, n: number, r: number): number {
  if (n <= 0 || annual === 0) return 0;
  return r === 0 ? annual * n : (annual * (1 - (1 + r) ** -n)) / r;
}

/** A loan's balance after m months at its rate and level instalment (never below 0). */
export function balanceAfter(balance: number, annualRate: number, instalment: number, months: number): number {
  if (months <= 0) return balance;
  const i = annualRate / 12;
  const b = i === 0 ? balance - instalment * months : balance * (1 + i) ** months - (instalment * ((1 + i) ** months - 1)) / i;
  return Math.max(0, b);
}

export function light(worstShortfall: number, maxNeed: number): Light {
  if (worstShortfall <= 0) return 'GREEN';
  return worstShortfall <= 0.2 * maxNeed ? 'AMBER' : 'RED';
}

export function protection(doc: Obj, engine: Run, inp: ProtectionInputs): Protection {
  const notes: string[] = [];
  const persons = arr(doc, 'persons');
  const roles = arr(doc, 'role_assignments');
  const client = persons.find((p) => p.id === 'P1') ?? {};
  const dob = str(client.date_of_birth);
  const hospital = hospitalCheck(doc, inp.wardWanted);
  if (!dob) return { curves: [], hospital, notes, overall: 'UNKNOWN', redCurves: 0, blocked: "The client's date of birth is needed to work out protection needs year by year." };
  const age0 = ageOn(dob, inp.asOf);
  const R = inp.retirementAge;
  const r = inp.discountRate;
  if (age0 >= R) return { curves: [], hospital, notes, overall: 'UNKNOWN', redCurves: 0, blocked: `The client is ${age0}, at or past the retirement age of ${R}: the house method plans protection needs to retirement.` };

  /* ---- what the engine already worked out */
  const out = (calc: string, key: string) => engine.get(calc)?.outputs?.[key];
  const byCategory = (out('CF-002', 'cashflow.expenses_by_category') ?? {}) as Record<string, string>;
  const takeHome = num(out('CF-003', 'cashflow.take_home_income_annual'));
  if (takeHome === undefined) notes.push('Take-home pay is not worked out yet (see Missing answers), so the critical-illness needs leave out income.');
  if (engine.get('CF-002')?.state === 'NOT_READY') notes.push('Living expenses are not worked out yet, so the family-spending part of the death and TPD needs is left out.');

  /* ---- people the client supports */
  const ageOf = (pid: string, t: number) => { const d = str(persons.find((p) => p.id === pid)?.date_of_birth); return d ? ageOn(d, inp.asOf) + t : undefined; };
  const children = arr(doc, 'relationships').filter((x) => x.type === 'PARENT_OF' && x.from_person_id === 'P1').map((x) => x.to_person_id as string);
  const support = arr(doc, 'support_obligations').map((s) => ({
    s, dependant: roles.find((x) => x.resource_id === s.id && x.role === 'DEPENDANT')?.person_id as string | undefined,
  }));
  const childEnd: Record<string, number | undefined> = {};
  for (const c of children) {
    const own = support.find((x) => x.dependant === c)?.s.end_at_dependant_age as number | undefined;
    const sex = str(persons.find((p) => p.id === c)?.sex);
    childEnd[c] = own ?? (sex ? HOUSE.childIndependentAge[sex] : undefined);
    if (childEnd[c] === undefined || ageOf(c, 0) === undefined) notes.push(`${persons.find((p) => p.id === c)?.display_name}: date of birth or sex is missing, so this child is left out of the family-spending years.`);
  }
  const others = support.filter((x) => x.dependant && !children.includes(x.dependant));
  // Spending on parents is counted once: as the support given to them, not also as a family-spending line.
  const familySpending = Object.entries(byCategory).reduce((t, [k, v]) => t + (k === 'PARENTS_SUPPORT' && others.length ? 0 : Number(v)), 0);
  const childYears = (t: number) => Math.max(0, ...children.map((c) => { const a = ageOf(c, t); const e = childEnd[c]; return a !== undefined && e !== undefined ? e - a : 0; }));
  const othersPv = (t: number, cap?: number) => others.reduce((tot, { s, dependant }) => {
    const a = ageOf(dependant!, t);
    const end = s.end_at_dependant_age as number | undefined;
    const yearly = (num(s.amount) ?? 0) * (s.frequency === 'MONTHLY' ? 12 : s.frequency === 'ANNUAL' ? 1 : 0);
    if (a === undefined || end === undefined) return tot;
    return tot + pv(yearly, Math.min(end - a, cap ?? Infinity), r);
  }, 0);
  if (others.some((x) => ageOf(x.dependant!, 0) === undefined)) notes.push('A person the client supports has no date of birth, so that support is left out.');

  /* ---- loans (client's share) */
  const loans = arr(doc, 'liabilities').map((l) => {
    const share = num(roles.find((x) => x.resource_id === l.id && x.role === 'BORROWER' && x.person_id === 'P1')?.share) ?? 1;
    const bal = num(l.outstanding_balance) ?? 0;
    const rate = num(l.interest_rate);
    const inst = num(l.instalment_amount);
    const end = str(l.maturity_date);
    if (rate === undefined || inst === undefined) notes.push(`A loan of $${Math.round(bal).toLocaleString('en-SG')} has no rate or instalment, so its balance is held level in every year.`);
    return { share, bal, rate, inst, end, type: l.type };
  });
  const loansAt = (t: number) => loans.reduce((tot, l) => tot + l.share * (l.rate !== undefined && l.inst !== undefined ? balanceAfter(l.bal, l.rate, l.inst, 12 * t) : l.bal), 0);
  const instalmentsPv = (t: number, years: number) => loans.reduce((tot, l) => {
    if (l.inst === undefined) return tot;
    const left = l.end ? Math.max(0, ageOn(plusYears(inp.asOf, t), l.end)) : years;
    return tot + pv(l.share * l.inst * 12, Math.min(years, left), r);
  }, 0);

  /* ---- liquid offsets: cash and investments, never the emergency fund */
  const liquid = arr(doc, 'cash_accounts').filter((c) => c.six_account_bucket !== 'E_CASH').reduce((t, c) => t + (num(c.balance) ?? 0), 0)
    + arr(doc, 'investment_accounts').filter((a) => a.wrapper === 'CASH' && a.six_account_bucket !== 'E_CASH')
      .reduce((t, a) => t + arr(doc, 'holdings').filter((h) => h.account_id === a.id).reduce((s, h) => s + (num(h.market_value_local) ?? 0), 0), 0);
  if (arr(doc, 'cash_accounts').some((c) => !c.six_account_bucket)) notes.push('Some cash has no Six Accounts purpose; it is counted as available, not as the emergency fund.');

  /* ---- cover in force in a given year */
  const policies = arr(doc, 'insurance_policies');
  const inForce = (p: Obj | undefined) => !!p && ['IN_FORCE', 'PAID_UP'].includes(str(p.status) ?? '');
  const benefits = arr(doc, 'benefits').filter((b) => b.life_assured_person_id === 'P1' && inForce(policies.find((p) => p.id === b.policy_id)));
  let endUnknown = false;
  const coverAt = (triggers: string[], t: number, form = 'LUMP_SUM', field = 'amount') => {
    const d = plusYears(inp.asOf, t);
    return benefits.filter((b) => triggers.includes(b.trigger as string) && b.payout_form === form).reduce((tot, b) => {
      const start = str(b.start_date);
      const end = str(b.end_date);
      if (!end && t > 0) { endUnknown = true; return tot; }
      return (!start || start <= d) && (!end || d < end) ? tot + (num(b[field]) ?? 0) : tot;
    }, 0);
  };

  /* ---- care costs */
  const home = arr(doc, 'properties').find((p) => p.usage === 'OWN_STAY');
  const privateHome = ['PRIVATE_CONDO', 'LANDED', 'EC_PRIVATISED'].includes(str(home?.property_type) ?? '');
  if (!home) notes.push('No own home on the sheet: the HDB care cost ($2,500 a month) is used.');
  const care = Number(privateHome ? HOUSE.careCostMonthly.PRIVATE : HOUSE.careCostMonthly.HDB);
  const careShieldLife = benefits.filter((b) => b.trigger === 'SEVERE_DISABILITY_LTC' && policies.find((p) => p.id === b.policy_id)?.category === 'CARESHIELD_LIFE')
    .reduce((t, b) => t + (num(b.income_amount_monthly) ?? 0), 0);
  if (!careShieldLife) notes.push('No CareShield Life payout is recorded on the sheet, so none is deducted from care costs.');
  const diMonthly = coverAt(['DISABILITY_INCOME'], 0, 'INCOME', 'income_amount_monthly');

  /* ---- the curves */
  const bench = (out('PROT-013', 'protection.guideline_benchmarks') ?? {}) as Record<string, string>;
  const years = Array.from({ length: R - age0 }, (_, t) => t);
  const fe = Number(HOUSE.finalExpenses);
  const build = (trigger: Curve['trigger'], label: string, need: (t: number) => number, cover: (t: number) => number, benchmark?: Curve['benchmark']): Curve => {
    const series = years.map((t) => {
      const n = Math.max(0, need(t));
      const c = cover(t);
      return { age: age0 + t, year: Number(inp.asOf.slice(0, 4)) + t, need: Math.round(n), cover: Math.round(c), gap: Math.round(n - c) };
    });
    const peak = series.reduce((a, b) => (b.need > a.need ? b : a), series[0]);
    const worst = Math.max(...series.map((p) => p.gap));
    return {
      trigger, label, series, maxNeed: peak.need, maxNeedAge: peak.age, shortfallToday: series[0].gap, shortfallAtPeak: peak.gap,
      worstShortfall: worst, light: light(worst, peak.need), ...(benchmark ? { benchmark } : {}),
    };
  };
  const severeN = inp.severeCiYears;
  const curves = [
    build('DEATH', 'Death and terminal illness',
      (t) => pv(familySpending, childYears(t), r) + othersPv(t) + loansAt(t) + inp.legacyWish + fe - liquid,
      (t) => coverAt(['DEATH'], t),
      num(bench.death_tpd) !== undefined ? { label: '9× yearly income', amount: Math.round(num(bench.death_tpd)!) } : undefined),
    build('TPD', 'Total and permanent disability',
      (t) => loansAt(t) + pv(familySpending, R - (age0 + t), r) + othersPv(t, R - (age0 + t)) + pv((care - careShieldLife) * 12, HOUSE.tpdCareToAge - (age0 + t), r),
      (t) => coverAt(['TPD'], t) + liquid + pv(diMonthly * 12, R - (age0 + t), r),
      num(bench.death_tpd) !== undefined ? { label: '9× yearly income', amount: Math.round(num(bench.death_tpd)!) } : undefined),
    build('CI_SEVERE', 'Severe critical illness',
      (t) => { const n = Math.min(severeN, R - (age0 + t)); return pv(takeHome ?? 0, n, r) + Number(HOUSE.severeCiTreatmentGap) + instalmentsPv(t, n); },
      (t) => coverAt(['CI_SEVERE', 'CI_MULTIPAY'], t),
      num(bench.ci) !== undefined ? { label: '4× yearly income', amount: Math.round(num(bench.ci)!) } : undefined),
    build('CI_EARLY', 'Early critical illness',
      (t) => pv(takeHome ?? 0, Math.min(HOUSE.earlyCiYears, R - (age0 + t)), r) + Number(HOUSE.earlyCiTreatmentGap),
      (t) => coverAt(['CI_EARLY'], t)),
  ];
  notes.unshift('Death need: family spending until the youngest child is independent, support to others, loans, a legacy if any, and $20,000 final expenses, less cash and investments outside the emergency fund. TPD cover counts those same savings.');
  if (endUnknown) notes.push('Some cover has no end date, so it is counted today only.');
  if (!liquid) notes.push('No cash or investments outside the emergency fund are counted as offsets.');

  /* ---- monthly needs */
  const diNeed = num(out('PROT-007', 'protection.di_need_monthly.INCOME_REPLACEMENT'));
  const disability: Monthly | undefined = diNeed === undefined ? undefined : monthly('Disability income (a month)', diNeed, diMonthly);
  const supplement = benefits.filter((b) => b.trigger === 'SEVERE_DISABILITY_LTC' && policies.find((p) => p.id === b.policy_id)?.category !== 'CARESHIELD_LIFE')
    .reduce((t, b) => t + (num(b.income_amount_monthly) ?? 0), 0);
  const longTermCare = monthly('Long-term care (a month, today\'s dollars)', care - careShieldLife, supplement);
  const lights = [...curves.map((c) => c.light), disability?.light, longTermCare?.light, hospital.light];
  const overall = (['RED', 'AMBER', 'UNKNOWN', 'GREEN'] as Light[]).find((l) => lights.includes(l)) ?? 'UNKNOWN';
  return { curves, disability, longTermCare, hospital, notes, overall, redCurves: curves.filter((c) => c.light === 'RED').length };
}

function monthly(label: string, need: number, cover: number): Monthly {
  const gap = Math.round(need - cover);
  return { label, need: Math.round(need), cover: Math.round(cover), gap, light: light(gap, need) };
}

function hospitalCheck(doc: Obj, wanted?: string): Hospital {
  const policies = arr(doc, 'insurance_policies');
  const tiers = arr(doc, 'benefits')
    .filter((b) => b.trigger === 'HOSPITALISATION_REIMBURSEMENT' && b.life_assured_person_id === 'P1' && ['IN_FORCE', 'PAID_UP'].includes(str(policies.find((p) => p.id === b.policy_id)?.status) ?? ''))
    .map((b) => str((b.reimbursement_terms as Obj | undefined)?.ward_entitlement))
    .filter((w): w is string => !!w && WARDS.includes(w));
  const plan = tiers.sort((a, b) => WARDS.indexOf(b) - WARDS.indexOf(a))[0];
  if (!wanted) return { plan, light: 'UNKNOWN', words: plan ? `Plan covers ward ${plan}. Ask which ward the client would want.` : 'No hospital plan ward recorded, and no ward preference.' };
  if (!plan) return { wanted, light: 'RED', words: `Wants ward ${wanted}; no private hospital plan recorded (MediShield Life alone covers B2/C).` };
  const ok = WARDS.indexOf(plan) >= WARDS.indexOf(wanted);
  return { wanted, plan, light: ok ? 'GREEN' : 'AMBER', words: ok ? `Wants ward ${wanted}; plan covers ward ${plan}.` : `Wants ward ${wanted}, but the plan covers ward ${plan} only.` };
}
