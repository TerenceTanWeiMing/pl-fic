import { describe, expect, it } from 'vitest';
import { sampleFacts } from '../testing';
import { toClientFile } from './toClientFile';
import { run } from './run';
import { ageOn, balanceAfter, light, protection, pv } from './protection';

describe('house method building blocks', () => {
  it('present value at the 2% real rate', () => {
    expect(pv(10000, 10, 0.02)).toBeCloseTo(89825.85, 2);
    expect(pv(10000, 0, 0.02)).toBe(0);
    expect(pv(10000, 5, 0)).toBe(50000);
  });
  it('loan balance falls with each instalment and never goes below 0', () => {
    expect(balanceAfter(100000, 0.03, 1000, 0)).toBe(100000);
    expect(balanceAfter(12000, 0, 1000, 12)).toBe(0);
    expect(balanceAfter(12000, 0, 1000, 24)).toBe(0);
    expect(balanceAfter(100000, 0.03, 1000, 12)).toBeCloseTo(90875.21, 1);
  });
  it('traffic light: green no shortfall, amber up to 20% of max need, red beyond', () => {
    expect(light(0, 100)).toBe('GREEN');
    expect(light(20, 100)).toBe('AMBER');
    expect(light(21, 100)).toBe('RED');
  });
  it('whole years of age', () => {
    expect(ageOn('1986-03-15', '2026-03-14')).toBe(39);
    expect(ageOn('1986-03-15', '2026-03-15')).toBe(40);
  });
});

describe('SAMPLE client, 14 Dec 2026', async () => {
  const m = toClientFile(await sampleFacts(), '2026-12-14');
  const p = protection(m.doc, run(m.doc), m.protection);
  const curve = (t: string) => p.curves.find((c) => c.trigger === t)!;

  it('plans every year from today (40) to the year before retirement (64)', () => {
    expect(curve('DEATH').series[0].age).toBe(40);
    expect(curve('DEATH').series.at(-1)!.age).toBe(64);
  });
  it('death need today matches the hand calculation', () => {
    // family spending 49,600/yr (living 55,600 less 6,000 to the parent, counted as support) for 19 years (youngest, a girl of 4, independent at 23)
    // + 6,000/yr to the mother for 22 years (68 to 90) + loans 140,000 (half of 210,000 + 35,000) + 20,000 − 83,000 savings outside the emergency fund
    const hand = pv(49600, 19, 0.02) + pv(6000, 22, 0.02) + 105000 + 35000 + 20000 - 83000;
    expect(curve('DEATH').series[0].need).toBe(Math.round(hand));
  });
  it('cover in force changes by year: the group term ends at 41', () => {
    expect(curve('DEATH').series[0].cover).toBe(750000);
    expect(curve('DEATH').series[1].cover).toBe(650000);
  });
  it('max need is the highest year and shortfalls are signed', () => {
    const d = curve('DEATH');
    expect(d.maxNeed).toBe(Math.max(...d.series.map((s) => s.need)));
    expect(d.worstShortfall).toBe(Math.max(...d.series.map((s) => s.gap)));
    expect(d.series.at(-1)!.gap).toBeLessThan(0);
  });
  it('benchmark comes from the engine (9× / 4× of yearly earned income)', () => {
    expect(curve('DEATH').benchmark).toEqual({ label: '9× yearly income', amount: 882000 });
    expect(curve('CI_SEVERE').benchmark).toEqual({ label: '4× yearly income', amount: 392000 });
  });
  it('severe CI: 5 years of take-home + $200,000 + 5 years of loan instalments', () => {
    const hand = pv(78400, 5, 0.02) + 200000 + pv(0.5 * 1200 * 12, 5, 0.02) + pv(850 * 12, 3, 0.02);
    expect(curve('CI_SEVERE').series[0].need).toBe(Math.round(hand));
  });
  it('disability income uses the engine figure; hospital ward matches', () => {
    expect(p.disability).toMatchObject({ need: 6125, cover: 0, light: 'RED' });
    expect(p.hospital).toMatchObject({ wanted: 'A', plan: 'A', light: 'GREEN' });
    expect(p.longTermCare).toMatchObject({ need: 2500 });
  });
});
