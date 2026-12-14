/* Start screen → read a client sheet → run the engine → dashboard → Save review. */
import { useState } from 'react';
import { readSheet, firstEmptyRow, type Grid } from './sheet/grid';
import { gridsFromXlsx } from './sheet/xlsx';
import { toClientFile } from './engine/toClientFile';
import { run, ENGINE_INFO } from './engine/run';
import { protection } from './engine/protection';
import { emergency } from './engine/emergency';
import { Dashboard } from './dashboard/Dashboard';
import { googleReady, signIn, pickSheet, readGoogleSheet, newClientSheet, saveReview } from './google/google';
import sampleUrl from '../samples/SAMPLE-client.xlsx?url';

interface Review {
  tabs: Record<string, Grid>;
  source: string;
  sheetId?: string;
  asOf: string;
  client: string;
  mapped: ReturnType<typeof toClientFile>;
  run: ReturnType<typeof run>;
  protection: ReturnType<typeof protection>;
  emergency: ReturnType<typeof emergency>;
  warnings: string[];
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function review(tabs: Record<string, Grid>, source: string, sheetId?: string): Review {
  const asOf = today();
  const facts = readSheet(tabs);
  const mapped = toClientFile(facts, asOf);
  const r = run(mapped.doc);
  return {
    tabs, source, sheetId, asOf,
    client: mapped.people.P1 ?? 'Client',
    mapped, run: r, protection: protection(mapped.doc as never, r, mapped.protection), emergency: emergency(mapped.doc as never, r),
    warnings: facts.warnings,
  };
}

export function App() {
  const [token, setToken] = useState<string>();
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  const [made, setMade] = useState<{ name: string; webViewLink: string }>();
  const [rev, setRev] = useState<Review>();
  const [save, setSave] = useState<{ busy: boolean; message?: string }>({ busy: false });

  const go = async (label: string, f: () => Promise<void>) => {
    setError(undefined); setBusy(label);
    try { await f(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(undefined); }
  };

  if (rev) {
    return <Dashboard client={rev.client} asOf={rev.asOf} run={rev.run} protection={rev.protection} emergency={rev.emergency} notes={rev.mapped.notes}
      warnings={rev.warnings} source={rev.source} onClose={() => { setRev(undefined); setSave({ busy: false }); }}
      save={rev.sheetId && token ? { ...save, onSave: () => void onSave(rev, token) } : undefined} />;
  }

  async function onSave(r: Review, tk: string) {
    setSave({ busy: true });
    try {
      const fresh = await readGoogleSheet(tk, r.sheetId!);
      const row = firstEmptyRow(fresh.tabs['Reviews'] ?? [], 'reviews');
      if (!row) throw new Error('The Reviews tab is full. Add a row (reviews[11] and so on) and save again.');
      const nw = (r.run.get('NW-001')?.outputs as Record<string, unknown> | undefined)?.['networth.net_worth'];
      const link = await saveReview(tk, r.sheetId!, {
        name: `FIC review ${r.client} ${r.asOf}.json`,
        json: {
          schema: 'pl-fic/review-snapshot/0.1', as_at: r.asOf, engine: ENGINE_INFO, sheet: { id: r.sheetId, name: r.source },
          client_file: r.mapped.doc, results: r.run.results, resolved_assumptions: r.run.resolvedAssumptions, protection: r.protection, emergency: r.emergency, notes: r.mapped.notes,
        },
      }, row, { as_at: r.asOf, engine_version: ENGINE_INFO.engine, net_worth: typeof nw === 'string' ? nw : '', notes: '' });
      setSave({ busy: false, message: `Review saved. Frozen copy: ${link}` });
    } catch (e) {
      setSave({ busy: false, message: `Not saved: ${e instanceof Error ? e.message : String(e)}` });
    }
  }

  return (
    <main className="start">
      <h1>Financial Inventory Check</h1>
      <p className="muted">Open a client's sheet to see their dashboard. The app keeps nothing: the client's data stays in their sheet.</p>

      <section className="panel">
        <h2>Google Drive</h2>
        {!googleReady() ? <p className="muted">Google sign-in is not set up yet. It needs the client ID, API key and app ID in <code>.env.local</code> (see README).</p>
          : !token ? <button className="primary" disabled={!!busy} onClick={() => go('Signing in…', async () => setToken(await signIn()))}>Sign in with Google</button>
          : <div className="actions">
              <button className="primary" disabled={!!busy} onClick={() => go('Opening…', async () => {
                const f = await pickSheet(token);
                if (!f) return;
                const s = await readGoogleSheet(token, f.id);
                setRev(review(s.tabs, s.name, f.id));
              })}>Open client sheet</button>
              <button disabled={!!busy} onClick={() => go('Creating…', async () => {
                const name = window.prompt('Client name for the new sheet', '');
                if (!name) return;
                setMade(await newClientSheet(token, `FIC ${name}`));
              })}>New client sheet</button>
            </div>}
        {made && <p>Created <a href={made.webViewLink} target="_blank" rel="noreferrer">{made.name}</a>. Fill it in with the client, then open it here.</p>}
      </section>

      <section className="panel">
        <h2>Without Google</h2>
        <div className="actions">
          <label className="button">Open an .xlsx copy
            <input type="file" accept=".xlsx" hidden onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void go('Reading…', async () => setRev(review(await gridsFromXlsx(f), f.name)));
            }} />
          </label>
          <button disabled={!!busy} onClick={() => go('Loading the SAMPLE…', async () => {
            const blob = await (await fetch(sampleUrl)).blob();
            setRev(review(await gridsFromXlsx(blob), 'the SAMPLE sheet (fictional)'));
          })}>Try the SAMPLE client</button>
        </div>
        <p className="muted small">Save review needs a Google Sheet; an .xlsx copy is view only.</p>
      </section>

      {busy && <p className="banner">{busy}</p>}
      {error && <p className="banner warn">{error}</p>}
      <footer className="muted small">Engine {ENGINE_INFO.engine} · contract {ENGINE_INFO.contract}</footer>
    </main>
  );
}
