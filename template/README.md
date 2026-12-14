# Client sheet template

- `catalogue.py` — the master field list. Edit here only.
- `build_template.py` — generates `PL-FIC-TEMPLATE.xlsx`, `fields.csv` and `fields.json` (key → kind, for the app). Run `python template/build_template.py`.
- Yellow lines are additions beyond the original FIC (known leakages).
- Column A (hidden) and hidden `table:` rows carry the keys the app reads. Do not delete them; insert rows inside tables only above the `end:` row.
- Each single-value section's header row has `cols:<keys>` in column A: which column holds the value, rate, instalment, source, as-of date and so on. The app reads columns by these keys, never by position.
- Upload the .xlsx to Google Drive and open with Google Sheets; each client gets a copy.
- Tabs: You · Wealth Insights · Cash Flow · CPF · Assets & Liabilities · Current Insurance · Servicing · Plan Settings · Reviews (app-owned).
- Plan Settings: the planning assumptions for this client (blank means the house value) and "Lists confirmed complete". A list not confirmed means the engine treats missing lines as unknown, never as zero.
- No formulas: every figure is calculated by the engine in the app.
