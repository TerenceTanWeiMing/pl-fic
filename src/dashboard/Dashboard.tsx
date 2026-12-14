/* The one-meeting dashboard. Every figure comes from the engine (via figures.ts) or the house protection extension. */
import type { Run } from '../engine/run';
import { ENGINE_INFO } from '../engine/run';
import type { Curve, Protection } from '../engine/protection';
import type { Emergency } from '../engine/emergency';
import { HOUSE, PROVISIONAL_WORDS } from '../engine/house';
import { money, date } from '../format';
import { LineChart } from './LineChart';
import { cpfProjection, deployables, estate, lightVerdict, policiesToEstate, ratios, tiles, type Verdict } from './figures';
import { missingAnswers } from './missing';

const ICON: Record<Verdict['tone'], string> = { good: '✓', warning: '!', critical: '✕', unknown: '?' };

export function Status({ v }: { v: Verdict }) {
  return <span className={`status ${v.tone}`}><b aria-hidden>{ICON[v.tone]}</b>{v.word}</span>;
}

export interface DashboardProps {
  client: string;
  asOf: string;
  run: Run;
  protection: Protection;
  emergency?: Emergency;
  notes: string[];
  warnings: string[];
  source: string;
  save?: { onSave: () => void; busy: boolean; message?: string };
  onClose: () => void;
}

export function Dashboard(p: DashboardProps) {
  const { run, protection: prot } = p;
  const missing = missingAnswers(run.results);
  const cpf = cpfProjection(run);
  const dep = deployables(run, p.emergency);
  const est = estate(run);
  const toEstate = policiesToEstate(run);

  return (
    <main className="dash">
      <header className="dash-head">
        <div>
          <h1>{p.client}</h1>
          <p className="muted">Financial Inventory Check as at {date(p.asOf)} · from {p.source}</p>
        </div>
        <div className="actions">
          {p.save && <button className="primary" onClick={p.save.onSave} disabled={p.save.busy}>{p.save.busy ? 'Saving…' : 'Save review'}</button>}
          <button onClick={p.onClose}>Close</button>
        </div>
      </header>
      {p.save?.message && <p className="banner">{p.save.message}</p>}
      {p.warnings.length > 0 && <div className="banner warn">{p.warnings.map((w) => <div key={w}>{w}</div>)}</div>}

      <section className="tiles">
        {tiles(run, prot, p.emergency).map((t) => (
          <article key={t.title} className={`tile ${t.verdict.tone}`}>
            <h3>{t.title}</h3>
            <div className="headline">{t.headline}</div>
            <Status v={t.verdict} />
            <ul>{t.lines.map((l) => <li key={l}>{l}</li>)}</ul>
          </article>
        ))}
      </section>

      <section className="panel">
        <h2>Financial ratios</h2>
        <table className="data ratios">
          <thead><tr><th>Measure</th><th>Now</th><th>Status</th><th>Range it falls in</th></tr></thead>
          <tbody>{ratios(run).map((r) => (
            <tr key={r.label}>
              <td><b>{r.label}</b><div className="muted small">{r.help}</div></td>
              <td className="num">{r.value}</td>
              <td><Status v={r.verdict} /></td>
              <td className="muted">{r.range}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>

      <section className="panel">
        <h2>Protection: need against cover, year by year to age {HOUSE.retirementAge}</h2>
        {prot.blocked ? <p>{prot.blocked}</p> : <>
          <div className="multiples">{prot.curves.map((c) => <ProtectionChart key={c.trigger} c={c} />)}</div>
          <table className="data">
            <thead><tr><th>Monthly needs</th><th>Need</th><th>Cover</th><th>Status</th></tr></thead>
            <tbody>
              {[prot.disability, prot.longTermCare].filter(Boolean).map((m) => (
                <tr key={m!.label}><td>{m!.label}</td><td className="num">{money(m!.need)}</td><td className="num">{money(m!.cover)}</td><td><Status v={lightVerdict(m!.light)} /></td></tr>
              ))}
              <tr><td>Hospital ward</td><td colSpan={2}>{prot.hospital.words}</td><td><Status v={lightVerdict(prot.hospital.light)} /></td></tr>
            </tbody>
          </table>
          <ul className="notes">{prot.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </>}
      </section>

      {cpf && <section className="panel">
        <h2>CPF balances, year by year</h2>
        <LineChart title="CPF account balances at each year end" x={cpf.ages} xLabel="Age" height={300} series={[
          { key: 'oa', name: 'Ordinary', color: 'var(--series-1)', values: cpf.oa },
          { key: 'sa', name: 'Special', color: 'var(--series-2)', values: cpf.sa },
          { key: 'ma', name: 'MediSave', color: 'var(--series-3)', values: cpf.ma },
          { key: 'ra', name: 'Retirement', color: 'var(--series-4)', values: cpf.ra },
        ]} />
        {cpf.notes.length > 0 && <details><summary>What this projection assumes</summary><ul className="notes">{cpf.notes.map((n) => <li key={n}>{n}</li>)}</ul></details>}
      </section>}

      <div className="two">
        {dep && <section className="panel">
          <h2>Money you can put to work</h2>
          <p className="muted">Every month {dep.monthly} · available now {dep.oneOff}</p>
          <table className="data">
            <thead><tr><th>Source</th><th>Amount</th><th>When</th></tr></thead>
            <tbody>{dep.items.map((i) => (
              <tr key={i.label} className={i.spendable ? '' : 'muted'}>
                <td>{i.label}{!i.spendable && <div className="small">For information; not spendable</div>}
                  {i.waiting.length > 0 && <div className="small">Waiting for: {i.waiting.map((w) => w.replace(/^.*\./, '').replace(/_/g, ' ')).join(', ')}</div>}</td>
                <td className="num">{i.amount}</td><td>{i.when}</td>
              </tr>
            ))}</tbody>
          </table>
        </section>}

        <section className="panel">
          <h2>Estate checklist</h2>
          <table className="data">
            <tbody>{est.map((e) => <tr key={e.item}><td>{e.item}</td><td><Status v={e.verdict} /></td></tr>)}</tbody>
          </table>
          {toEstate !== undefined && toEstate > 0 && <p className="muted">{toEstate} {toEstate === 1 ? 'policy pays' : 'policies pay'} into the estate (no nomination), so the payout waits for probate.</p>}
        </section>
      </div>

      <div className="two">
        <section className="panel">
          <h2>Missing answers</h2>
          {missing.length ? <ul className="notes">{missing.map((m) => <li key={m}>{m}</li>)}</ul> : <p className="muted">Nothing missing for this dashboard.</p>}
        </section>
        <section className="panel">
          <h2>Settings used</h2>
          <ul className="notes">
            {PROVISIONAL_WORDS.map((w) => <li key={w.what}><b>{w.what}:</b> {w.used}.</li>)}
            {p.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </section>
      </div>

      <footer className="muted small">Figures by the Planners Inc engine {ENGINE_INFO.engine} (contract {ENGINE_INFO.contract}, {ENGINE_INFO.commit}); protection curve by House Method v0.2. Nothing is stored by this app: the client's data stays in their sheet.</footer>
    </main>
  );
}

function ProtectionChart({ c }: { c: Curve }) {
  return (
    <div className="multiple">
      <div className="multiple-head"><h3>{c.label}</h3><Status v={lightVerdict(c.light)} /></div>
      <p className="small muted">
        Need today {money(c.series[0]?.need)} · cover today {money(c.series[0]?.cover)}
        {c.worstShortfall > 0 ? ` · largest shortfall ${money(c.worstShortfall)}` : ''}
        {c.benchmark ? ` · rule of thumb (${c.benchmark.label}) ${money(c.benchmark.amount)}` : ''}
      </p>
      <LineChart title={c.label} x={c.series.map((s) => s.age)} xLabel="Age" height={180}
        series={[
          { key: 'need', name: 'Need', color: 'var(--series-1)', values: c.series.map((s) => s.need) },
          { key: 'cover', name: 'Cover', color: 'var(--series-2)', values: c.series.map((s) => s.cover) },
        ]}
        gap={{ over: 0, under: 1, label: 'Shortfall', values: c.series.map((s) => s.gap) }} />
    </div>
  );
}
