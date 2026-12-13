# Client sheet template

- `catalogue.py` — the master field list. Edit here only.
- `build_template.py` — generates `PL-FIC-TEMPLATE.xlsx` and `fields.csv`. Run `python template/build_template.py`.
- Yellow lines are additions beyond the original FIC (known leakages).
- Column A (hidden) and hidden `table:` rows carry the keys the app reads. Do not delete them; insert rows inside tables only above the `end:` row.
- Upload the .xlsx to Google Drive and open with Google Sheets; each client gets a copy.
- Tabs: You · Wealth Insights · Cash Flow · CPF · Assets & Liabilities · Current Insurance · Servicing · Reviews (app-owned).
- No formulas: every figure is calculated by the engine in the app.
