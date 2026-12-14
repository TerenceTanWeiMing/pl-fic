/*
 * The engine names every answer it is missing (as a path like person[P1].date_of_birth). This turns those paths into
 * plain words that point at the sheet, for the "Missing answers" list. A path not in the table is shown tidied up.
 */
import type { EngineResult } from '../../vendor/pi-fic-engine/pi-fic-engine.mjs';

const WORDS: [RegExp, string][] = [
  [/person\[P1\]\.date_of_birth/, 'Date of birth (You tab)'],
  [/person\[P1\]\.sex/, 'Sex (You tab)'],
  [/person\[P1\]\.cpf_residency_status/, 'Residency status (You tab)'],
  [/person\[P1\]\.employment_status/, 'Employment type (You tab)'],
  [/ordinary_wage_monthly/, 'Gross monthly salary (Cash Flow tab)'],
  [/additional_wages_annual/, 'Bonus a year, or confirm the income list is complete (Cash Flow / Plan Settings)'],
  [/cpf_liable/, 'Residency status (You tab), which sets whether CPF applies'],
  [/expense_item\[represents=INCOME_TAX/, 'Income tax (Cash Flow tab)'],
  [/list\[?EXPENSES|EXPENSES/, 'Confirm the expenses list is complete (Plan Settings tab)'],
  [/INCOME_STREAMS/, 'Confirm the income list is complete (Plan Settings tab)'],
  [/CASH_ACCOUNTS/, 'Confirm the cash list is complete (Plan Settings tab)'],
  [/INVESTMENTS/, 'Confirm the investments list is complete (Plan Settings tab)'],
  [/PROPERTIES/, 'Confirm the property list is complete (Plan Settings tab)'],
  [/LIABILITIES/, 'Confirm the loans list is complete (Plan Settings tab)'],
  [/POLICIES/, 'Confirm the insurance list is complete (Plan Settings tab)'],
  [/ESTATE_DOCUMENTS|NOMINATIONS/, 'Confirm the estate answers are complete (Plan Settings tab)'],
  [/CONTRIBUTION_PLANS/, 'Confirm the savings plans list is complete (Plan Settings tab)'],
  [/six_account_bucket/, 'Purpose (Six Accounts) of each cash and investment line (Assets & Liabilities tab)'],
  [/plan_settings.*emergency_target_months/, 'Emergency fund months (Plan Settings tab)'],
  [/cpf\[P1\]\.oa_balance|cpf_member.*oa_balance/, 'CPF OA balance (Assets & Liabilities tab)'],
  [/ma_balance/, 'CPF MediSave balance (Assets & Liabilities tab)'],
  [/sa_balance/, 'CPF SA balance (Assets & Liabilities tab)'],
  [/retirement_sum_elected/, 'Retirement sum set aside (CPF tab)'],
  [/liability\[.*\]\.interest_rate/, 'Interest rate of each loan (Assets & Liabilities tab)'],
  [/liability\[.*\]\.instalment_amount|funding_split/, 'Monthly instalment, cash and CPF, of each loan (Assets & Liabilities tab)'],
  [/liability\[.*\]\.maturity_date/, 'Loan end date of each loan (Assets & Liabilities tab)'],
  [/liability\[.*\]\.type/, 'Home loan from HDB or a bank (Assets & Liabilities tab)'],
  [/role_assignment.*share|\.share/, 'Your share of the home (Assets & Liabilities tab)'],
  [/property\[.*\]\.property_type/, 'Home type (You tab)'],
  [/insurance_policy\[.*\]\.premium_structure/, 'Premiums until age and cover to age of each policy (Current Insurance tab)'],
  [/insurance_policy\[.*\]\.coverage_end_date|benefit\[.*\]\.end_date/, 'Cover to age of each policy (Current Insurance tab)'],
  [/benefit\[.*\]\.start_date|issue_date/, 'Start date of each policy (Current Insurance tab)'],
  [/insurance_policy\[.*\]\.premium_amount/, 'Annual premium of each policy (Current Insurance tab)'],
  [/premium_funding_split/, 'Premium paid from, for each policy (Current Insurance tab)'],
  [/insurance_policy\[.*\]\.status/, 'Status of each policy (Current Insurance tab)'],
  [/policy\[.*\]\.category/, 'Policy type of each policy (Current Insurance tab)'],
  [/assume\.wage_growth/, 'Pay growth a year: depends on the job, type it for this client (Plan Settings tab)'],
  [/assume\.inflation\.general/, 'Inflation: general (Plan Settings tab)'],
  [/assume\.inflation\.medical/, 'Inflation: medical (Plan Settings tab)'],
  [/cpf_account_target/, 'Which CPF account the voluntary top-up goes to (CPF tab remarks; not yet a field)'],
];

export function plainWords(item: string): string {
  for (const [re, w] of WORDS) if (re.test(item)) return w;
  return item.replace(/\[[^\]]*\]/g, '').replace(/[._]/g, ' ');
}

/** The calculations the Phase 1 dashboard shows. Answers only later phases need are not asked for yet. */
export const DASHBOARD_CALCS = new Set([
  'CF-001', 'CF-002', 'CF-003', 'CF-004', 'NW-001', 'RAT-001', 'RAT-002', 'RAT-003', 'RAT-004', 'RAT-005', 'RAT-006', 'RAT-007',
  'RAT-008', 'RAT-009', 'RAT-012', 'EMG-001', 'EMG-002', 'EMG-005', 'CPF-006', 'CPF-017', 'DEP-001', 'EST-001', 'EST-002',
  'INS-001', 'PROT-007', 'PROT-013',
]);

/** Missing answers behind the dashboard's results, de-duplicated, in plain words. */
export function missingAnswers(results: (EngineResult | undefined)[]): string[] {
  const out = new Set<string>();
  for (const r of results) {
    if (!r || !DASHBOARD_CALCS.has(r.calc_id) || !(r.state === 'NOT_READY' || r.state === 'INVALID_INPUT')) continue;
    const causes = ((r.root_causes as { code: string; items?: string[] }[] | undefined) ?? r.reasons ?? []) as { code: string; items?: string[] }[];
    for (const c of causes) {
      if (c.code === 'METHOD_NOT_SELECTED' || c.code === 'PI_POLICY_UNSET') continue;
      for (const i of c.items ?? []) out.add(plainWords(i));
    }
  }
  return [...out].sort();
}
