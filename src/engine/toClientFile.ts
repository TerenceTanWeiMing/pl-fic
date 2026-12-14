/*
 * Sheet facts → the engine's canonical client file (schema pi-fic/client-file/0.3).
 *
 * Rules (CLAUDE.md): no planning arithmetic here; the engine does the maths. A blank cell is never sent as 0: it is
 * left out or sent UNKNOWN, and the engine names it. The only exceptions are written down where they happen
 * (a blank bonus when the advisor has confirmed the income list complete; a loan's total = its cash + CPF parts).
 */
import { SCHEMA_VERSION } from '../../vendor/pi-fic-engine/pi-fic-engine.mjs';
import { decimal, integer, isoDate, rate, text, yesNo, type Cell, type Line, type SheetFacts, type TableRow } from '../sheet/grid';
import { addDecimalText, addYears } from './decimal';
import { HOUSE, PROVISIONAL } from './house';
import type { ProtectionInputs } from './protection';

type Doc = Record<string, unknown> & { [k: string]: unknown };
type Obj = Record<string, unknown>;

const UNKNOWN = { state: 'UNKNOWN' } as const;
const NA = { state: 'NOT_APPLICABLE' } as const;
const suggested = (value: string) => ({ state: 'KNOWN', value, origin: 'SUGGESTED_DEFAULT' });

export interface Mapped {
  doc: Doc;
  /** Who is who: person id → display name (P1 is the client). */
  people: Record<string, string>;
  /** Things on the sheet the app could not send, in plain words. */
  notes: string[];
  /** Settings the house protection method reads (it is not in the engine yet). */
  protection: ProtectionInputs;
}

/* ------------------------------------------------------------------ lookup tables */

const RESIDENCY: Record<string, string> = { 'Singapore Citizen': 'SC', 'Permanent Resident': 'SPR', Foreigner: 'FOREIGNER' };
const EMPLOYMENT: Record<string, string> = {
  Employee: 'EMPLOYED', 'Self-employed': 'SELF_EMPLOYED', Both: 'EMPLOYED_AND_SELF_EMPLOYED', 'Not working': 'UNEMPLOYED', Retired: 'RETIRED',
};
const SEX: Record<string, string> = { Male: 'MALE', Female: 'FEMALE' };
const RELATIONSHIP: Record<string, string> = { Spouse: 'SPOUSE', Sibling: 'SIBLING', Other: 'OTHER_RELATIVE' };

/** Income lines → engine income type. Salary, commission and bonus are handled as employment. */
const INCOME: Record<string, { type: string; tax: string }> = {
  'income.rental': { type: 'RENTAL', tax: 'TAXABLE_RENTAL' },
  'income.dividends_interest': { type: 'DIVIDEND', tax: 'EXEMPT' },
  'income.side': { type: 'OTHER', tax: 'TAXABLE_OTHER' },
  'income.family_support_received': { type: 'FAMILY_SUPPORT_RECEIVED', tax: 'EXEMPT' },
  'income.other': { type: 'OTHER', tax: 'UNKNOWN_TREATMENT' },
};

/** Expense lines → category and the app's suggested classification (PROVISIONAL; origin SUGGESTED_DEFAULT). */
const EXPENSES: Record<string, [category: string, essentiality: string, ppp: string, fixity: string]> = {
  'exp.family_contribution': ['FAMILY_CONTRIBUTIONS', 'ESSENTIAL', 'PAY', 'FIXED'],
  'exp.parents_allowance': ['PARENTS_SUPPORT', 'ESSENTIAL', 'PAY', 'FIXED'],
  'exp.helper': ['OTHER', 'ESSENTIAL', 'PAY', 'FIXED'],
  'exp.childcare_education': ['CHILDCARE_EDUCATION', 'ESSENTIAL', 'NONE', 'FIXED'],
  'exp.bills_utilities': ['BILLS_UTILITIES_SUBSCRIPTIONS', 'ESSENTIAL', 'PAY', 'FIXED'],
  'exp.housing_running': ['HOUSEHOLD_RENT_CONSERVANCY', 'ESSENTIAL', 'PAY', 'FIXED'],
  'exp.food': ['FOOD', 'ESSENTIAL', 'PAY', 'VARIABLE'],
  'exp.transport': ['TRANSPORT', 'ESSENTIAL', 'PAY', 'VARIABLE'],
  'exp.medical': ['HEALTHCARE', 'ESSENTIAL', 'PAIN', 'VARIABLE'],
  'exp.charity': ['CHARITY_DONATIONS', 'DISCRETIONARY', 'PLAY', 'VARIABLE'],
  'exp.gifts_festive': ['PERSONAL', 'DISCRETIONARY', 'PLAY', 'VARIABLE'],
  'exp.personal': ['PERSONAL', 'DISCRETIONARY', 'PLAY', 'VARIABLE'],
  'exp.discretionary': ['DISCRETIONARY_LIFESTYLE', 'DISCRETIONARY', 'PLAY', 'VARIABLE'],
  'exp.pets': ['OTHER', 'DISCRETIONARY', 'PLAY', 'VARIABLE'],
  'exp.other': ['OTHER', 'DISCRETIONARY', 'PLAY', 'VARIABLE'],
  'exp.unexplained': ['OTHER', 'DISCRETIONARY', 'NONE', 'VARIABLE'],
};
/** Cash Flow lines the engine takes from their own source instead (policies, loans, savings plans). */
const OWN_SOURCE_LINES = ['exp.loans_instalments', 'exp.bnpl', 'exp.insurance_cash'];

const CASH: Record<string, string> = {
  'asset.cash': 'SAVINGS', 'asset.fd_tbills_ssb': 'FIXED_DEPOSIT', 'asset.ewallet': 'E_WALLET',
  'asset.foreign_currency': 'MULTI_CURRENCY', 'asset.foreign_accounts': 'SAVINGS',
};
const INVESTMENTS: Record<string, [wrapper: string, assetClass: string, name: string]> = {
  'asset.cpf_investments': ['CPFIS_OA', 'MIXED_FUND', 'CPF investment portfolio'],
  'asset.stocks': ['CASH', 'EQUITY', 'Stock portfolio (CDP)'],
  'asset.brokerage': ['CASH', 'EQUITY', 'Brokerage holdings'],
  'asset.unit_trusts': ['CASH', 'MIXED_FUND', 'Unit trusts'],
  'asset.bonds': ['CASH', 'BOND', 'Bonds'],
  'asset.srs': ['SRS', 'MIXED_FUND', 'SRS portfolio'],
  'asset.esop_rsu': ['CASH', 'EQUITY', 'Employee shares'],
  'asset.crypto': ['CASH', 'CRYPTO', 'Crypto'],
  'asset.overseas_pension': ['CASH', 'OTHER', 'Overseas pension'],
  'asset.money_lent': ['CASH', 'OTHER', 'Money lent to others'],
  'asset.other_investments': ['CASH', 'OTHER', 'Other investments'],
};
const PERSONAL_USE: Record<string, string> = { 'asset.car': 'VEHICLE', 'asset.collectibles': 'COLLECTIBLE', 'asset.personal_items': 'OTHER' };
const HOME_TYPE: Record<string, [type: string, tenure?: string]> = {
  HDB: ['HDB_FLAT', 'LEASEHOLD'], 'Executive condominium': ['EC_PRIVATISED', 'LEASEHOLD'], 'Private condominium': ['PRIVATE_CONDO'], Landed: ['LANDED'],
};
const LOANS: Record<string, string> = {
  'liab.car': 'CAR_LOAN', 'liab.study': 'STUDY_LOAN', 'liab.renovation': 'RENOVATION_LOAN', 'liab.instalments': 'INSTALMENT_PLAN',
  'liab.credit_card': 'CREDIT_CARD', 'liab.bnpl': 'INSTALMENT_PLAN', 'liab.policy_loans': 'POLICY_LOAN', 'liab.tax_owed': 'OTHER',
  'liab.family_loans': 'PERSONAL_LOAN', 'liab.guarantor': 'GUARANTEE_CONTINGENT', 'liab.others': 'OTHER',
};
const POLICY_CATEGORY: Record<string, string> = {
  Term: 'TERM', 'Whole life': 'WHOLE_LIFE', Endowment: 'ENDOWMENT', ILP: 'ILP', 'Integrated Shield': 'INTEGRATED_SHIELD', Rider: 'OTHER',
  'CI standalone': 'CRITICAL_ILLNESS_STANDALONE', 'Personal accident': 'PERSONAL_ACCIDENT', 'Disability income': 'DISABILITY_INCOME',
  'Long-term care supplement': 'CARESHIELD_SUPPLEMENT', 'Group / employee benefit': 'GROUP_TERM', "Dependants' Protection Scheme": 'DPS',
  'Home Protection Scheme': 'HPS', 'MediShield Life': 'MEDISHIELD_LIFE', 'CareShield Life': 'CARESHIELD_LIFE', Annuity: 'ANNUITY',
  Savings: 'ENDOWMENT', Other: 'OTHER',
};
/** Age-banded premiums: the sheet holds this year's premium only. */
const AGE_BANDED = new Set(['INTEGRATED_SHIELD', 'MEDISHIELD_LIFE', 'CARESHIELD_LIFE', 'CARESHIELD_SUPPLEMENT']);
const POLICY_STATUS: Record<string, string> = {
  'In force': 'IN_FORCE', 'Paid up': 'PAID_UP', 'Fully paid': 'IN_FORCE', Matured: 'MATURED', Ended: 'LAPSED', Lapsed: 'LAPSED',
};
const FUNDING: Record<string, string> = { Cash: 'CASH', 'CPF OA': 'CPF_OA', MediSave: 'CPF_MA', SRS: 'SRS' };
const LUMP_SUMS: [col: string, trigger: string][] = [
  ['death', 'DEATH'], ['ti', 'TERMINAL_ILLNESS'], ['tpd', 'TPD'], ['early_ci', 'CI_EARLY'], ['ci', 'CI_SEVERE'],
  ['accidental_death', 'ACCIDENTAL_DEATH'], ['accidental_disablement', 'ACCIDENTAL_DISABLEMENT'],
];
const ESTATE: Record<string, string[]> = {
  'estate.will': ['WILL'], 'estate.lpa': ['LPA'], 'estate.amd_acp': ['AMD', 'ADVANCE_CARE_PLAN'], 'estate.trust': ['TRUST_DEED'],
  'estate.letter_of_wishes': ['LETTER_OF_WISHES'], 'estate.digital_assets': ['DIGITAL_ASSET_INVENTORY'],
};
const LISTS: Record<string, string[]> = {
  'check.income': ['INCOME_STREAMS'], 'check.expenses': ['EXPENSES'], 'check.savings_plans': ['CONTRIBUTION_PLANS'],
  'check.cash': ['CASH_ACCOUNTS'], 'check.investments': ['INVESTMENTS'], 'check.property': ['PROPERTIES'],
  'check.personal_assets': ['PERSONAL_USE_ASSETS'], 'check.business': ['BUSINESS_INTERESTS'], 'check.liabilities': ['LIABILITIES'],
  'check.policies': ['POLICIES'], 'check.dependants': ['SUPPORT_OBLIGATIONS'], 'check.estate': ['ESTATE_DOCUMENTS', 'NOMINATIONS'],
};
const BUCKET: Record<string, string> = {
  'Emergency cash': 'E_CASH', Happiness: 'HAPPINESS', 'Short term': 'SHORT_TERM', 'Mid term': 'MID_TERM', 'Long term': 'LONG_TERM',
  Opportunity: 'OPPORTUNITY', 'Not assigned': 'UNASSIGNED',
};
const RETIREMENT_SUM: Record<string, string> = { Basic: 'BRS_WITH_PLEDGE', Full: 'FRS', Enhanced: 'ERS', 'Not yet 55': 'NOT_YET_FORMED' };
const LIFE_PLAN: Record<string, string> = { Standard: 'STANDARD', Escalating: 'ESCALATING', Basic: 'BASIC' };

/* ------------------------------------------------------------------ the mapping */

export function toClientFile(f: SheetFacts, asOf: string): Mapped {
  const notes: string[] = [];
  const L = (k: string): Line => f.lines[k] ?? {};
  const T = (k: string): TableRow[] => f.tables[k] ?? [];
  const val = (k: string, col = 'value'): Cell => L(k)[col];
  const roles: Obj[] = [];
  let roleN = 0;
  const role = (person_id: string, resource_type: string, resource_id: string, r: string, extra: Obj = {}) =>
    roles.push({ id: `RA-${++roleN}`, person_id, resource_type, resource_id, role: r, ...extra });
  const known = (value: string, as_of?: string) => ({ state: 'KNOWN', value, certainty: 'EXACT', ...(as_of ? { as_of } : {}) });
  const lineAsOf = (k: string) => isoDate(val(k, 'as_of')) ?? asOf;
  const confirmed = (k: string) => yesNo(val(k)) === true;
  const bucketOf = (k: string) => { const b = BUCKET[text(val(k, 'bucket')) ?? '']; return b ? { six_account_bucket: b } : {}; };

  /* ---------------- people */
  const people: Record<string, string> = { P1: text(val('person.name')) ?? 'Client' };
  const dob: Record<string, string | undefined> = { P1: isoDate(val('person.dob')) };
  const sexOf: Record<string, string | undefined> = { P1: SEX[text(val('person.sex')) ?? ''] };
  const residency = RESIDENCY[text(val('person.residency')) ?? ''];
  const employment = EMPLOYMENT[text(val('person.employment_type')) ?? ''];
  const smoker = text(val('person.smoker'));
  const persons: Obj[] = [{
    id: 'P1',
    display_name: people.P1,
    date_of_birth: dob.P1 ?? UNKNOWN,
    sex: sexOf.P1 ?? UNKNOWN,
    cpf_residency_status: residency ?? UNKNOWN,
    ...(residency === 'SPR' ? { spr_grant_date: UNKNOWN } : {}),
    employment_status: employment ?? UNKNOWN,
    ...(smoker ? { smoker_status: smoker === 'Smoker' } : {}),
    ...(text(val('person.occupation')) ? { occupation: text(val('person.occupation')) } : {}),
  }];
  const relationships: Obj[] = [];
  const support: Obj[] = [];
  T('family').forEach((r, i) => {
    const id = `P${i + 2}`;
    people[id] = text(r.name) ?? `Family member ${r.row}`;
    dob[id] = isoDate(r.dob);
    sexOf[id] = SEX[text(r.sex) ?? ''];
    persons.push({ id, display_name: people[id], ...(dob[id] ? { date_of_birth: dob[id] } : {}), ...(sexOf[id] ? { sex: sexOf[id] } : {}) });
    const rel = text(r.relationship);
    if (rel === 'Child') relationships.push({ id: `REL-${i + 1}`, from_person_id: 'P1', to_person_id: id, type: 'PARENT_OF' });
    else if (rel === 'Parent') relationships.push({ id: `REL-${i + 1}`, from_person_id: id, to_person_id: 'P1', type: 'PARENT_OF' });
    else if (rel && RELATIONSHIP[rel]) relationships.push({ id: `REL-${i + 1}`, from_person_id: 'P1', to_person_id: id, type: RELATIONSHIP[rel] });
    const amount = decimal(r.monthly_support);
    if (yesNo(r.depends_on_you) && amount) {
      const sid = `SUP-${i + 1}`;
      const untilAge = integer(r.support_until_age) ?? (rel === 'Child' && sexOf[id] ? HOUSE.childIndependentAge[sexOf[id]!] : undefined);
      support.push({
        id: sid, purpose: rel === 'Child' ? 'LIVING' : 'ALLOWANCE', amount, frequency: 'MONTHLY', start_date: asOf,
        ...(untilAge !== undefined ? { end_at_dependant_age: untilAge } : {}), replace_on_supporter_death: true,
      });
      role('P1', 'SupportObligation', sid, 'SUPPORTER');
      role(id, 'SupportObligation', sid, 'DEPENDANT');
    }
  });
  const personByName = (name: Cell): string | undefined => {
    const n = text(name)?.toLowerCase();
    if (!n) return 'P1';
    return Object.entries(people).find(([, v]) => v.toLowerCase() === n)?.[0];
  };

  /* ---------------- income */
  const incomeListDone = confirmed('check.income');
  const income: Obj[] = [];
  const cpfLiable = residency ? residency !== 'FOREIGNER' : undefined;
  const salary = decimal(val('income.gross_salary', 'monthly'));
  const bonus = decimal(val('income.bonus', 'annual'));
  if (salary || bonus || employment === 'EMPLOYED' || employment === 'EMPLOYED_AND_SELF_EMPLOYED') {
    if (!salary && decimal(val('income.gross_salary', 'annual'))) notes.push('Gross salary is typed as a yearly figure; the engine needs the monthly salary.');
    income.push({
      id: 'S1', type: 'EMPLOYMENT', frequency: 'MONTHLY',
      ordinary_wage_monthly: salary ?? UNKNOWN,
      // A blank bonus is 0 only once the advisor has confirmed the income list is complete.
      additional_wages_annual: bonus ?? (incomeListDone ? '0' : UNKNOWN),
      ...(bonus && bonus !== '0' ? { aw_payment_months: [12] } : {}),
      cpf_liable: cpfLiable ?? UNKNOWN, is_variable: false, tax_treatment: 'TAXABLE_EMPLOYMENT',
      ...(decimal(val('income.take_home', 'monthly')) ? { take_home_monthly_observed: decimal(val('income.take_home', 'monthly')) } : {}),
    });
    if (bonus && bonus !== '0') notes.push('Bonus is assumed paid in December (the sheet does not say which month).');
  }
  const commission = decimal(val('income.commission', 'monthly'));
  const commissionYear = decimal(val('income.commission', 'annual'));
  if (commission || commissionYear) {
    income.push({
      id: 'S2', type: 'EMPLOYMENT', frequency: 'MONTHLY', ordinary_wage_monthly: commission ?? '0',
      additional_wages_annual: commissionYear ?? '0', ...(commissionYear ? { aw_payment_months: [12] } : {}),
      cpf_liable: cpfLiable ?? UNKNOWN, is_variable: true, tax_treatment: 'TAXABLE_EMPLOYMENT',
    });
  }
  for (const [k, m] of Object.entries(INCOME)) {
    for (const [col, freq] of [['monthly', 'MONTHLY'], ['annual', 'ANNUAL']] as const) {
      const amount = decimal(val(k, col));
      if (amount) income.push({ id: `S${income.length + 1}`, type: m.type, frequency: freq, gross_amount: amount, tax_treatment: m.tax, is_variable: false });
    }
  }
  income.forEach((s) => role('P1', 'IncomeStream', s.id as string, 'INCOME_RECIPIENT'));

  /* ---------------- expenses and committed savings */
  const expenses: Obj[] = [];
  const addExpense = (item: Obj) => { const id = `E${expenses.length + 1}`; expenses.push({ id, ...item }); role('P1', 'ExpenseItem', id, 'EXPENSE_PAYER'); };
  for (const [k, [category, essentiality, ppp, fixity]] of Object.entries(EXPENSES)) {
    for (const [col, freq] of [['monthly', 'MONTHLY'], ['annual', 'ANNUAL']] as const) {
      const amount = decimal(val(k, col));
      // Fixity is sent as the house suggestion (PROVISIONAL): the engine accepts fixity only as a stated value.
      if (amount) addExpense({ category, amount, frequency: freq, essentiality: suggested(essentiality), ppp_class: suggested(ppp), fixity });
    }
  }
  for (const [col, freq] of [['monthly', 'MONTHLY'], ['annual', 'ANNUAL']] as const) {
    const tax = decimal(val('exp.income_tax', col));
    if (tax) addExpense({ category: 'INCOME_TAX', represents: 'INCOME_TAX', amount: tax, frequency: freq, essentiality: 'ESSENTIAL', ppp_class: 'NONE', fixity: 'FIXED' });
  }
  if (OWN_SOURCE_LINES.some((k) => decimal(val(k, 'monthly')) || decimal(val(k, 'annual'))))
    notes.push('Loan repayments and insurance premiums on the Cash Flow tab are a cross-check only: the engine uses the loans and the policies.');
  const contributions: Obj[] = [];
  const saving = decimal(val('exp.committed_savings', 'monthly'));
  if (saving) contributions.push({ id: 'K1', type: 'REGULAR_SAVINGS', amount: saving, frequency: 'MONTHLY', start_date: asOf, funding_source: 'CASH', is_committed: true });
  const topup = decimal(val('cpf.topup_voluntary', 'annual')) ?? decimal(val('cpf.topup_voluntary', 'monthly'));
  if (topup) {
    const freq = decimal(val('cpf.topup_voluntary', 'annual')) ? 'ANNUAL' : 'MONTHLY';
    contributions.push({ id: 'K2', type: 'CPF_RSTU_CASH_TOPUP', destination_resource_id: 'CPF:P1', amount: topup, frequency: freq, start_date: asOf, funding_source: 'CASH', is_committed: false, cpf_account_target: UNKNOWN });
  }
  contributions.forEach((c) => role('P1', 'ContributionPlan', c.id as string, 'CONTRIBUTOR'));

  /* ---------------- cash and investments */
  const cash: Obj[] = [];
  for (const [k, type] of Object.entries(CASH)) {
    const amount = decimal(val(k));
    if (!amount) continue;
    const id = `C${cash.length + 1}`;
    const r = rate(val(k, 'rate'));
    cash.push({ id, account_type: type, currency: 'SGD', balance: known(amount, lineAsOf(k)), ...(r ? { interest_rate: r } : {}), ...bucketOf(k) });
    role('P1', 'CashAccount', id, 'ACCOUNT_HOLDER', { share: '1', holding_type: 'SOLE' });
  }
  const investmentAccounts: Obj[] = [];
  const holdings: Obj[] = [];
  for (const [k, [wrapper, asset_class, name]] of Object.entries(INVESTMENTS)) {
    const amount = decimal(val(k));
    if (!amount) continue;
    const n = investmentAccounts.length + 1;
    investmentAccounts.push({ id: `I${n}`, wrapper, ...(wrapper === 'CASH' ? bucketOf(k) : {}) });
    holdings.push({ id: `H${n}`, account_id: `I${n}`, instrument_name: name, asset_class, currency: 'SGD', market_value_local: known(amount, lineAsOf(k)) });
    role('P1', 'InvestmentAccount', `I${n}`, 'ACCOUNT_HOLDER', { share: '1', holding_type: 'SOLE' });
  }

  /* ---------------- property, personal-use assets, business */
  // A joint home: the client's share is typed; the rest belongs to the spouse on the family list, or to a co-owner not
  // on the sheet. Only the client is in scope, so only the client's share counts in their figures.
  let coOwner: string | undefined;
  const owners = (type: string, id: string, r: string, share: string | undefined) => {
    if (share === undefined) { role('P1', type, id, r, { share: UNKNOWN, ...(r === 'PROPERTY_OWNER' ? { holding_type: UNKNOWN } : {}) }); return; }
    const sole = share === '1';
    role('P1', type, id, r, { share, ...(r === 'PROPERTY_OWNER' ? { holding_type: sole ? 'SOLE' : 'TENANCY_IN_COMMON' } : {}) });
    if (sole) return;
    coOwner ??= relationships.find((x) => x.type === 'SPOUSE')?.to_person_id as string | undefined ?? 'COOWNER';
    role(coOwner, type, id, r, { share: addDecimalText(['1', `-${share}`]), ...(r === 'PROPERTY_OWNER' ? { holding_type: 'TENANCY_IN_COMMON' } : {}) });
  };
  const properties: Obj[] = [];
  const shareOf = (k: string) => rate(val(k));
  const home = decimal(val('asset.home_value'));
  const homeShare = shareOf('asset.home_share');
  if (home) {
    const [ptype, tenure] = HOME_TYPE[text(val('person.housing_type')) ?? ''] ?? [];
    properties.push({ id: 'PR1', property_type: ptype ?? UNKNOWN, usage: 'OWN_STAY', ...(tenure ? { tenure } : {}), valuation: known(home, lineAsOf('asset.home_value')) });
    owners('Property', 'PR1', 'PROPERTY_OWNER', homeShare);
  }
  const invProp = decimal(val('asset.investment_property'));
  const invShare = shareOf('asset.investment_property_share');
  if (invProp) {
    properties.push({ id: 'PR2', property_type: UNKNOWN, usage: 'RENTED_OUT', valuation: known(invProp, lineAsOf('asset.investment_property')) });
    owners('Property', 'PR2', 'PROPERTY_OWNER', invShare);
  }
  const personalUse: Obj[] = [];
  for (const [k, kind] of Object.entries(PERSONAL_USE)) {
    const amount = decimal(val(k));
    if (!amount) continue;
    const id = `PU${personalUse.length + 1}`;
    personalUse.push({ id, kind, valuation: known(amount, lineAsOf(k)) });
    role('P1', 'PersonalUseAsset', id, 'ASSET_OWNER', { share: '1' });
  }
  const business: Obj[] = [];
  if (decimal(val('asset.business'))) {
    business.push({ id: 'BI1', valuation: known(decimal(val('asset.business'))!, lineAsOf('asset.business')) });
    role('P1', 'BusinessInterest', 'BI1', 'BUSINESS_OWNER', { share: '1' });
  }
  if (decimal(val('asset.policy_cash_value'))) notes.push('Policy surrender values are read from each policy row, not the Assets total, so they are never counted twice.');

  /* ---------------- loans */
  const liabilities: Obj[] = [];
  const cpfMortgage = decimal(val('liab.mortgage_home', 'instalment_cpf')) ?? decimal(val('cpf.ded_oa_mortgage', 'monthly'));
  const addLoan = (k: string, type: unknown, extra: Obj, cpfPart: string | undefined, share: string | undefined) => {
    const balance = decimal(val(k));
    if (!balance) return;
    const id = `L${liabilities.length + 1}`;
    const cashPart = decimal(val(k, 'instalment_cash'));
    const parts = [cashPart, cpfPart];
    const total = parts.every((p) => p !== undefined) ? addDecimalText(parts as string[]) : undefined;
    const r = rate(val(k, 'rate'));
    const ends = isoDate(val(k, 'ends'));
    liabilities.push({
      id, type, outstanding_balance: balance, ...extra,
      interest_rate: r ?? UNKNOWN, maturity_date: ends ?? UNKNOWN,
      instalment_amount: total ?? UNKNOWN, instalment_frequency: 'MONTHLY',
      ...(total !== undefined ? { funding_split: [{ funding_source: 'CASH', amount: cashPart }, ...(cpfPart && cpfPart !== '0' ? [{ funding_source: 'CPF_OA', amount: cpfPart }] : [])] } : {}),
    });
    owners('Liability', id, 'BORROWER', share);
  };
  const lender = text(val('liab.mortgage_home_from'));
  addLoan('liab.mortgage_home', lender === 'HDB' ? 'HOUSING_LOAN_HDB' : lender === 'Bank' ? 'HOUSING_LOAN_BANK' : UNKNOWN,
    { ...(home ? { secured_on_property_id: 'PR1' } : {}), ...(lender === 'HDB' ? { rate_type: 'HDB_CONCESSIONARY' } : {}) }, cpfMortgage, homeShare);
  addLoan('liab.mortgage_investment', 'HOUSING_LOAN_BANK', invProp ? { secured_on_property_id: 'PR2' } : {},
    decimal(val('liab.mortgage_investment', 'instalment_cpf')) ?? '0', invShare);
  for (const [k, type] of Object.entries(LOANS)) addLoan(k, type, type === 'CREDIT_CARD' ? { is_revolving: true } : {}, '0', '1');

  /* ---------------- CPF */
  const sum = RETIREMENT_SUM[text(val('cpf.retirement_sum_choice')) ?? ''];
  const cpfBalanceAsOf = ['asset.cpf_oa', 'asset.cpf_sa', 'asset.cpf_ma', 'asset.cpf_ra'].map((k) => isoDate(val(k, 'as_of'))).find(Boolean) ?? asOf;
  const cpfMember: Obj = {
    id: 'CPF:P1', person_id: 'P1',
    oa_balance: decimal(val('asset.cpf_oa')) ?? UNKNOWN,
    ma_balance: decimal(val('asset.cpf_ma')) ?? UNKNOWN,
    ...(decimal(val('asset.cpf_sa')) ? { sa_balance: decimal(val('asset.cpf_sa')) } : sum === 'NOT_YET_FORMED' ? { sa_balance: UNKNOWN } : {}),
    ...(decimal(val('asset.cpf_ra')) ? { ra_balance: decimal(val('asset.cpf_ra')) } : sum === 'NOT_YET_FORMED' ? { ra_balance: NA } : {}),
    balances_as_of: cpfBalanceAsOf,
    retirement_sum_elected: sum ?? UNKNOWN,
    ...(LIFE_PLAN[text(val('cpf.life_plan')) ?? ''] ? { cpf_life_plan: LIFE_PLAN[text(val('cpf.life_plan'))!] } : {}),
    ...(integer(val('cpf.payout_start_age')) ? { payout_start_age: integer(val('cpf.payout_start_age')) } : {}),
    ...(sum === 'NOT_YET_FORMED' ? { payouts_started: false } : {}),
  };
  const principal = decimal(val('cpf.housing_principal_used'));
  if (principal && home) {
    cpfMember.housing_usage = [{
      property_id: 'PR1', principal_withdrawn: principal, accrued_interest: decimal(val('cpf.housing_accrued_interest')) ?? UNKNOWN,
      as_of: isoDate(val('cpf.housing_principal_used', 'as_of')) ?? asOf,
    }];
  }
  const oaOther = (['DPS', 'HPS'] as const).flatMap((kind) => {
    const a = decimal(val(`cpf.ded_oa_${kind.toLowerCase()}`, 'annual')) ?? decimal(val(`cpf.ded_oa_${kind.toLowerCase()}`, 'monthly'));
    const freq = decimal(val(`cpf.ded_oa_${kind.toLowerCase()}`, 'annual')) ? 'ANNUAL' : 'MONTHLY';
    return a ? [{ kind, amount: a, frequency: freq }] : [];
  });
  if (oaOther.length) cpfMember.oa_other_deductions = oaOther;
  const hasCpf = residency !== 'FOREIGNER';

  /* ---------------- insurance */
  const policies: Obj[] = [];
  const benefits: Obj[] = [];
  let nomineeNeeded = false;
  T('policies').forEach((r, i) => {
    const id = `POL${i + 1}`;
    const type = text(r.type);
    const category = POLICY_CATEGORY[type ?? ''] ?? UNKNOWN;
    const la = personByName(r.life_assured);
    if (!la) notes.push(`Policy row ${r.row}: life assured "${text(r.life_assured)}" is not on the family list, so the client is used.`);
    const lifeAssured = la ?? 'P1';
    const owner = personByName(r.owner) ?? 'P1';
    const born = dob[lifeAssured];
    const coverEnd = integer(r.cover_end_age);
    const premiumEnd = integer(r.premium_end_age);
    const issue = isoDate(r.start_date);
    const coverEndDate = born && coverEnd !== undefined ? addYears(born, coverEnd) : undefined;
    const employer = text(r.premium_paid_from) === 'Employer' || type === 'Group / employee benefit';
    const premium = decimal(r.annual_premium);
    const funding = FUNDING[text(r.premium_paid_from) ?? ''];
    const status = POLICY_STATUS[text(r.status) ?? ''];
    const single = text(r.frequency) === 'Single premium';
    let structure: unknown = UNKNOWN;
    const extra: Obj = {};
    if (single) structure = 'SINGLE';
    else if (typeof category === 'string' && AGE_BANDED.has(category) && premium) {
      // The sheet holds this year's premium only; later years are not invented.
      structure = 'STEPPED';
      extra.premium_schedule = [{ from_date: asOf, to_date: addYears(asOf, 1), amount: premium, frequency: 'ANNUAL' }];
    } else if (premiumEnd !== undefined && coverEnd !== undefined) structure = premiumEnd < coverEnd ? 'LIMITED_PAY' : 'LEVEL';
    policies.push({
      id, insurer: text(r.company) ?? 'Not recorded', product_name: text(r.policy_name) ?? `Policy ${r.row}`,
      ...(text(r.policy_no) ? { policy_ref: text(r.policy_no) } : {}),
      category, status: status ?? UNKNOWN, ...(issue ? { issue_date: issue } : {}),
      coverage_end_date: coverEndDate ?? UNKNOWN,
      ...(employer
        ? { is_group_benefit: true, premium_amount: NA }
        : {
            premium_amount: premium ?? UNKNOWN, premium_frequency: single ? 'ONE_OFF' : 'ANNUAL', premium_structure: structure,
            ...(born && premiumEnd !== undefined && !single ? { premium_term_end_date: addYears(born, premiumEnd) } : {}),
            ...(premium && funding ? { premium_funding_split: [{ funding_source: funding, amount: premium }] } : { premium_funding_split: UNKNOWN }),
          }),
      ...extra,
      ...(decimal(r.cash_value_now) ? { cash_value: known(decimal(r.cash_value_now)!, isoDate(r.checked_on) ?? asOf) } : {}),
    });
    role(owner, 'InsurancePolicy', id, 'POLICY_OWNER');
    role(lifeAssured, 'InsurancePolicy', id, 'LIFE_ASSURED');
    if (!employer) role(owner, 'InsurancePolicy', id, 'PREMIUM_PAYER');
    if (yesNo(r.nominations)) { nomineeNeeded = true; role('NOMINEE', 'InsurancePolicy', id, 'BENEFICIARY', { share: '1' }); }

    const base = { policy_id: id, life_assured_person_id: lifeAssured, ...(issue ? { start_date: issue } : {}), end_date: coverEndDate ?? UNKNOWN };
    const deathId = decimal(r.death) && decimal(r.death) !== '0' ? `B${id}-DEATH` : undefined;
    const accelerate = yesNo(r.ci_accelerated) === true;
    for (const [col, trigger] of LUMP_SUMS) {
      const amount = decimal(r[col]);
      if (!amount || amount === '0') continue;
      const linked = deathId && (trigger === 'TPD' || trigger === 'TERMINAL_ILLNESS' || ((trigger === 'CI_SEVERE' || trigger === 'CI_EARLY') && accelerate));
      benefits.push({
        id: `B${id}-${trigger}`, ...base, trigger, payout_form: 'LUMP_SUM', amount,
        ...(linked ? { structure: 'ACCELERATED', accelerates_benefit_ids: [deathId], acceleration_rule: 'REDUCE_BY_PAID_AMOUNT' } : { structure: 'STANDALONE' }),
      });
    }
    for (const [col, trigger] of [['disability_income', 'DISABILITY_INCOME'], ['ltc_monthly', 'SEVERE_DISABILITY_LTC']] as const) {
      const amount = decimal(r[col]);
      if (amount && amount !== '0') benefits.push({ id: `B${id}-${trigger}`, ...base, trigger, payout_form: 'INCOME', income_amount_monthly: amount, structure: 'STANDALONE' });
    }
    if (text(r.hospital) || (text(r.ward_tier) && text(r.ward_tier) !== 'None')) {
      benefits.push({
        id: `B${id}-HOSP`, ...base, trigger: 'HOSPITALISATION_REIMBURSEMENT', payout_form: 'REIMBURSEMENT', structure: 'STANDALONE',
        ...(text(r.ward_tier) ? { reimbursement_terms: { ward_entitlement: text(r.ward_tier) } } : {}),
      });
    }
  });

  /* ---------------- estate */
  const estate: Obj[] = [];
  for (const [k, types] of Object.entries(ESTATE)) {
    const done = yesNo(val(k));
    if (done === undefined) continue;
    const when = isoDate(val(k, 'when'));
    for (const type of types) estate.push({ person_id: 'P1', type, status: done ? 'COMPLETED' : 'NOT_STARTED', ...(done && when ? { completed_date: when } : {}) });
  }
  if (yesNo(val('estate.cpf_nomination')) && hasCpf) { nomineeNeeded = true; role('NOMINEE', 'CPFMember', 'CPF:P1', 'CPF_NOMINEE', { share: '1', nomination_type: 'CPF_NOMINATION' }); }
  if (coOwner === 'COOWNER') persons.push({ id: 'COOWNER', display_name: 'Co-owner (not named on the sheet)' });
  if (nomineeNeeded) persons.push({ id: 'NOMINEE', display_name: 'Nominee (not named on the sheet)' });

  /* ---------------- lists the advisor has confirmed */
  const counts: Record<string, number> = {
    INCOME_STREAMS: income.length, EXPENSES: expenses.length, CONTRIBUTION_PLANS: contributions.length, CASH_ACCOUNTS: cash.length,
    INVESTMENTS: investmentAccounts.length, PROPERTIES: properties.length, PERSONAL_USE_ASSETS: personalUse.length,
    BUSINESS_INTERESTS: business.length, LIABILITIES: liabilities.length, POLICIES: policies.length, SUPPORT_OBLIGATIONS: support.length,
    ESTATE_DOCUMENTS: estate.length, NOMINATIONS: 1,
  };
  const lists = Object.entries(LISTS).flatMap(([k, keys]) => {
    const done = yesNo(val(k));
    if (done === undefined) return [];
    return keys.map((list_key) => ({
      scope_type: 'HOUSEHOLD', scope_id: 'CLIENT', list_key, state: done ? (counts[list_key] ? 'COMPLETE' : 'NONE') : 'PARTIAL',
      attested_by: 'ADVISER', attested_at: asOf,
    }));
  });

  /* ---------------- scenario */
  const retireAge = integer(val('plan.retirement_age')) ?? integer(val('person.target_retirement_age')) ?? HOUSE.retirementAge;
  const assume: Obj = {
    'assume.retirement_age': retireAge,
    'assume.planning_horizon_age': integer(val('plan.planning_horizon_age')) ?? HOUSE.planningHorizonAge,
    'assume.return.cash': rate(val('plan.return_cash')) ?? HOUSE.returnCash,
    'assume.inflation.general': rate(val('plan.inflation_general')) ?? HOUSE.inflationGeneral,
    'assume.cpf_life.plan': LIFE_PLAN[text(val('cpf.life_plan')) ?? ''] ?? 'STANDARD',
    'assume.cpf_life.start_age': integer(val('cpf.payout_start_age')) ?? 65,
    'assume.cpf_withdrawal_at_55_plan': 'NONE',
    'assume.cpf_topups': [],
    'assume.ext.cpf_retirement_sums': PROVISIONAL.cpfRetirementSums,
    'assume.ext.cpf_bhs': PROVISIONAL.cpfBhs,
    'assume.ext.cpf_interest_rates': PROVISIONAL.cpfInterestRates,
    'assume.ext.cpf_ow_ceiling': PROVISIONAL.cpfOwCeiling,
    'assume.ext.cpf_life_anchors': PROVISIONAL.cpfLifeAnchors,
    'method.death.final_expenses': HOUSE.finalExpenses,
    'method.guideline.multiple_death_tpd': HOUSE.guidelineDeathTpd,
    'method.guideline.multiple_ci': HOUSE.guidelineCi,
    'method.di.replacement_ratio': HOUSE.diReplacement,
    'method.ci.income_years': String(integer(val('plan.severe_ci_years')) ?? HOUSE.severeCiYears),
  };
  const optional: [string, string][] = [
    ['plan.inflation_medical', 'assume.inflation.medical'],
    ['plan.inflation_education', 'assume.inflation.education'], ['plan.wage_growth', 'assume.wage_growth'],
    ['plan.return_portfolio_pre', 'assume.return.pre_retirement_portfolio'], ['plan.return_portfolio_post', 'assume.return.post_retirement_portfolio'],
  ];
  for (const [k, a] of optional) { const r = rate(val(k)); if (r) assume[a] = r; }
  const spend = decimal(val('person.retirement_spending_today'));
  if (spend) assume['assume.retirement_spending_today_monthly'] = spend;
  const months = decimal(val('plan.emergency_target_months'));

  const doc: Doc = {
    schema: SCHEMA_VERSION,
    title: people.P1,
    client_file: { id: 'CLIENT', as_of_date: asOf, primary_person_id: 'P1', in_scope_person_ids: ['P1'], jurisdiction: 'SG', base_currency: 'SGD' },
    persons, relationships, role_assignments: roles, support_obligations: support, income_streams: income, expense_items: expenses,
    contribution_plans: contributions, cash_accounts: cash, investment_accounts: investmentAccounts, holdings, properties,
    business_interests: business, personal_use_assets: personalUse, liabilities, insurance_policies: policies, benefits,
    cpf_members: hasCpf ? [cpfMember] : [], estate_documents: estate, list_completeness: lists,
    plan_settings: months ? [{ id: 'PLAN', emergency_target_months: months }] : [],
    planning_basis: { method_selections: { emergency_reserve_method: PROVISIONAL.emergencyReserveMethod, di_need_method: 'INCOME_REPLACEMENT' } },
    scenarios: [{ id: 'BASE', name: 'Base', assumptions: assume }],
  };
  const protection: ProtectionInputs = {
    asOf, retirementAge: retireAge,
    discountRate: Number(rate(val('plan.discount_rate_real')) ?? HOUSE.discountRateReal),
    severeCiYears: integer(val('plan.severe_ci_years')) ?? HOUSE.severeCiYears,
    legacyWish: Number(decimal(val('plan.legacy_wish')) ?? 0),
    wardWanted: text(val('person.ward_wanted')),
  };
  return { doc, people, notes, protection };
}
