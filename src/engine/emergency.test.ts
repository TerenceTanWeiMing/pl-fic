import { describe, expect, it } from 'vitest';
import { sampleFacts } from '../testing';
import { toClientFile } from './toClientFile';
import { run } from './run';
import { emergency } from './emergency';

describe('emergency fund, house method H11', () => {
  it('SAMPLE: essentials less parents, plus cash loans and premiums (hand-checked)', async () => {
    const m = toClientFile(await sampleFacts(), '2026-12-14');
    const e = emergency(m.doc as never, run(m.doc))!;
    // Essentials a month: family 800 + childcare 600 + bills 250 + housing 90 + food 900 + transport 250 + medical 60 = 2950
    // (parents' allowance 500 left out). Loans in cash 950. Premiums in cash 3500 / 12 = 291.67.
    expect(e.monthlyBase).toBe(4191.67);
    expect(e.target).toBe(25150); // 6 months
    expect(e.held).toBe(38000); // emergency cash, engine EMG-001
    expect(e.gap).toBe(12850);
    expect(e.status).toBe('MEETS_TARGET');
    // Idle cash by DEP-001's rule: cash counted 58000 − target 25150.
    expect(e.idleCash).toBe(32850);
    expect(e.oneOffSpendable).toBe(32850);
  });
  it('leaves out donations and income tax, and gives no verdict without the engine figures', async () => {
    const m = toClientFile(await sampleFacts(), '2026-12-14');
    const doc = m.doc as Record<string, unknown>;
    const items = doc.expense_items as Record<string, unknown>[];
    const withGift = { ...doc, expense_items: [...items, { id: 'EX', category: 'CHARITY_DONATIONS', amount: '1000', frequency: 'MONTHLY', essentiality: 'ESSENTIAL' }] };
    expect(emergency(withGift, run(m.doc))!.monthlyBase).toBe(4191.67);
    expect(emergency(doc, { ...run(m.doc), get: () => undefined })).toBeUndefined();
  });
});
