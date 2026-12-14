# pl-fic

Planners Inc Financial Inventory Check — v2.

Client facts live in a Google Sheet; this web app reads the sheet, runs the firm calculation engine in the browser, and shows the planning dashboard. Each review is saved as a dated snapshot so progress can be shown over the years.

Start with `CLAUDE.md` and `docs/`.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173 — "Try the SAMPLE client" works with no setup
npm test           # figures: sheet reader, mapping to the engine, protection curve
npm run build      # static site in dist/
```

Node 22. `npm run sample` rebuilds `samples/SAMPLE-client.xlsx` (fictional) from the template.

## Google sign-in (needed for opening Google Sheets and Save review)

1. Google Cloud console → new project → enable **Google Drive API**, **Google Sheets API** and **Google Picker API**.
2. OAuth consent screen: External; scope `.../auth/drive.file` only; add yourself as a test user.
3. Credentials → OAuth client ID → Web application; authorised JavaScript origins: `http://localhost:5173` and the live site's address.
4. Credentials → API key; restrict it to the Picker API and the same websites.
5. Copy `.env.example` to `.env.local` and fill in the client ID, the API key and the project **number** (app ID). Never commit `.env.local`.

## How it fits together

| Folder | What it does |
|---|---|
| `src/sheet` | Reads the client sheet (Google or .xlsx) by the hidden keys in column A. Never guesses: blank stays unknown. |
| `src/engine` | Maps the sheet to the engine's client file (`toClientFile.ts`), runs the engine (`run.ts`), and the house protection curve (`protection.ts`, an engine extension until it is ported). |
| `src/dashboard` | Shows what the engine produced. No arithmetic. |
| `src/google` | Sign-in, Picker, read the sheet, new sheet from the template, Save review. |

**Save review** writes a frozen copy (the sheet's facts, the engine's inputs and every result) as a JSON file next to the client sheet in Drive, and one dated line on the sheet's Reviews tab linking to it.
