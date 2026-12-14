import { describe, expect, it } from 'vitest';
import { readSheet } from '../sheet/grid';
import { sampleFacts } from '../testing';
import { toClientFile } from './toClientFile';
import { run } from './run';

const AS_OF = '2026-12-14';
type O = Record<string, unknown>;
const list = (d: O, k: string) => d[k] as O[];

describe('sheet → client file', () => {
  it('a blank sheet sends unknowns, never zeros', () => {
    const m = toClientFile(readSheet({}), AS_OF);
    const p1 = list(m.doc, 'persons')[0];
    expect(p1.date_of_birth).toEqual({ state: 'UNKNOWN' });
    expect(list(m.doc, 'income_streams')).toEqual([]);
    expect(list(m.doc, 'list_completeness')).toEqual([]);
    const cpf = list(m.doc, 'cpf_members')[0];
    expect(cpf.oa_balance).toEqual({ state: 'UNKNOWN' });
  });
  it('general inflation is the house 2% unless set; pay growth has no house value', () => {
    const scen = (m: ReturnType<typeof toClientFile>) => (list(m.doc, 'scenarios')[0].assumptions as O);
    const blank = scen(toClientFile(readSheet({}), AS_OF));
    expect(blank['assume.inflation.general']).toBe('0.02');
    expect(blank['assume.wage_growth']).toBeUndefined();
    const set = scen(toClientFile(readSheet({ 'Plan Settings': [['cols:value'], ['plan.inflation_general', 'Inflation', '3%']] }), AS_OF));
    expect(set['assume.inflation.general']).toBe('0.03');
  });
  it('a blank bonus is 0 only once the advisor confirms the income list', () => {
    const base = { 'Cash Flow': [['cols:monthly,annual'], ['income.gross_salary', 'Gross', 5000]] };
    const open = toClientFile(readSheet(base), AS_OF);
    expect(list(open.doc, 'income_streams')[0].additional_wages_annual).toEqual({ state: 'UNKNOWN' });
    const done = toClientFile(readSheet({ ...base, 'Plan Settings': [['cols:value'], ['check.income', 'Income', 'Yes']] }), AS_OF);
    expect(list(done.doc, 'income_streams')[0].additional_wages_annual).toBe('0');
  });
  it('a joint home gives the rest of the share to the spouse, outside scope', async () => {
    const m = toClientFile(await sampleFacts(), AS_OF);
    const owners = list(m.doc, 'role_assignments').filter((r) => r.resource_id === 'PR1');
    expect(owners.map((r) => [r.person_id, r.share])).toEqual([['P1', '0.5'], ['P2', '0.5']]);
    expect((m.doc.client_file as O).in_scope_person_ids).toEqual(['P1']);
  });
  it('the mortgage instalment is its cash and CPF parts', async () => {
    const m = toClientFile(await sampleFacts(), AS_OF);
    const l1 = list(m.doc, 'liabilities')[0];
    expect(l1.instalment_amount).toBe('1200');
    expect(l1.funding_split).toEqual([{ funding_source: 'CASH', amount: '100' }, { funding_source: 'CPF_OA', amount: '1100' }]);
  });
  it('the SAMPLE runs with no invalid input and every Phase 1 figure ready', async () => {
    const r = run(toClientFile(await sampleFacts(), AS_OF).doc);
    expect(r.results.filter((x) => x.state === 'INVALID_INPUT')).toEqual([]);
    for (const id of ['CF-003', 'NW-001', 'RAT-001', 'RAT-002', 'RAT-003', 'RAT-004', 'RAT-005', 'RAT-006', 'RAT-007', 'RAT-008',
      'RAT-009', 'RAT-012', 'EMG-005', 'CPF-006', 'CPF-017', 'DEP-001', 'EST-001', 'EST-002', 'INS-001', 'PROT-007', 'PROT-013'])
      expect([id, r.get(id)?.state]).toEqual([id, expect.stringMatching(/^READY/)]);
  });
});
