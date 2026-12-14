/*
 * Google sign-in, Picker, Sheets and Drive, straight from the browser. Scope is drive.file: the app sees only the sheets
 * the advisor picks or the app creates. No server; the token lives in memory for the tab.
 */
import type { Grid } from '../sheet/grid';
import templateUrl from '../../template/PL-FIC-TEMPLATE.xlsx?url';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global { interface Window { google?: any; gapi?: any } }

const ENV = import.meta.env;
export const CONFIG = {
  clientId: ENV.VITE_GOOGLE_CLIENT_ID as string | undefined,
  apiKey: ENV.VITE_GOOGLE_API_KEY as string | undefined,
  appId: ENV.VITE_GOOGLE_APP_ID as string | undefined,
};
export const googleReady = () => !!(CONFIG.clientId && CONFIG.apiKey && CONFIG.appId);

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const SHEET_MIME = 'application/vnd.google-apps.spreadsheet';

const loaded: Record<string, Promise<void>> = {};
function script(src: string): Promise<void> {
  return (loaded[src] ??= new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = src; s.async = true; s.onload = () => ok(); s.onerror = () => fail(new Error(`Could not load ${src}`));
    document.head.appendChild(s);
  }));
}

/** Sign in and get an access token (Google shows its own consent screen the first time). */
export async function signIn(): Promise<string> {
  await script('https://accounts.google.com/gsi/client');
  return new Promise((ok, fail) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.clientId,
      scope: SCOPE,
      callback: (r: { access_token?: string; error?: string }) => (r.access_token ? ok(r.access_token) : fail(new Error(r.error ?? 'Sign-in was cancelled.'))),
      error_callback: (e: { message?: string }) => fail(new Error(e.message ?? 'Sign-in was cancelled.')),
    });
    client.requestAccessToken();
  });
}

/** Google's file picker, showing spreadsheets. Resolves null when the advisor cancels. */
export async function pickSheet(token: string): Promise<{ id: string; name: string } | null> {
  await script('https://apis.google.com/js/api.js');
  await new Promise<void>((ok) => window.gapi.load('picker', ok));
  const g = window.google.picker;
  return new Promise((ok) => {
    new g.PickerBuilder()
      .addView(new g.DocsView(g.ViewId.SPREADSHEETS).setMode(g.DocsViewMode.LIST))
      .setOAuthToken(token)
      .setDeveloperKey(CONFIG.apiKey)
      .setAppId(CONFIG.appId)
      .setTitle('Open a client sheet')
      .setCallback((d: any) => {
        if (d.action === g.Action.PICKED) ok({ id: d.docs[0].id, name: d.docs[0].name });
        else if (d.action === g.Action.CANCEL) ok(null);
      })
      .build()
      .setVisible(true);
  });
}

async function api(token: string, url: string, init: RequestInit = {}) {
  const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) } });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? `Google returned ${res.status}`);
  }
  return res.json();
}

/** Every tab of a Google Sheet as a grid. Dates arrive as serial day numbers, so the sheet's locale never matters. */
export async function readGoogleSheet(token: string, id: string): Promise<{ name: string; tabs: Record<string, Grid> }> {
  const meta = await api(token, `https://sheets.googleapis.com/v4/spreadsheets/${id}?fields=properties.title,sheets.properties.title`);
  const titles: string[] = meta.sheets.map((s: any) => s.properties.title);
  const q = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER', majorDimension: 'ROWS' });
  for (const t of titles) q.append('ranges', `'${t.replace(/'/g, "''")}'`);
  const data = await api(token, `https://sheets.googleapis.com/v4/spreadsheets/${id}/values:batchGet?${q}`);
  const tabs: Record<string, Grid> = {};
  titles.forEach((t, i) => { tabs[t] = (data.valueRanges[i]?.values ?? []) as Grid; });
  return { name: meta.properties.title, tabs };
}

async function upload(token: string, metadata: object, body: Blob, fields = 'id,name,webViewLink') {
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', body);
  return api(token, `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=${fields}`, { method: 'POST', body: form });
}

/** A new client sheet in the advisor's Drive, made from the FIC template. */
export async function newClientSheet(token: string, name: string): Promise<{ id: string; name: string; webViewLink: string }> {
  const xlsx = await (await fetch(templateUrl)).blob();
  return upload(token, { name, mimeType: SHEET_MIME }, xlsx);
}

/**
 * Save review: a frozen copy of everything the dashboard showed (the sheet's facts, the engine's inputs and results) as
 * a JSON file next to the client sheet, then one line on the sheet's Reviews tab pointing at it.
 */
export async function saveReview(token: string, sheetId: string, snapshot: { name: string; json: unknown },
  row: { row: number; cols: Record<string, string> }, values: Record<string, string | number>): Promise<string> {
  const meta = await api(token, `https://www.googleapis.com/drive/v3/files/${sheetId}?fields=parents`);
  const file = await upload(token, { name: snapshot.name, mimeType: 'application/json', parents: meta.parents },
    new Blob([JSON.stringify(snapshot.json, null, 1)], { type: 'application/json' }));
  const data = Object.entries({ ...values, snapshot_file: file.webViewLink })
    .filter(([k]) => row.cols[k])
    .map(([k, v]) => ({ range: `'Reviews'!${row.cols[k]}${row.row}`, values: [[v]] }));
  await api(token, `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values:batchUpdate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data }),
  });
  return file.webViewLink;
}

export const sheetUrl = (id: string) => `https://docs.google.com/spreadsheets/d/${id}/edit`;
