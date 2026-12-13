"""Generate the client FIC sheet template and the field list from catalogue.py.

    python template/build_template.py

Writes template/PL-FIC-TEMPLATE.xlsx (upload to Google Drive, open as Google Sheets)
and template/fields.csv. Never edit those two by hand.

Sheet contract the app relies on (column A is hidden and holds keys):
  section:<title>        section banner row
  <key>                  single-value line; values start in column C
  table:<key>            hidden row; columns B.. hold the column keys
  <key>[n]               data row n (1-based) of a table
  end:<key>              end of a table
"""
import csv
import os
import sys

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

sys.path.insert(0, os.path.dirname(__file__))
from catalogue import TABS, YES_NO  # noqa: E402

HERE = os.path.dirname(__file__)
BANNER = PatternFill("solid", fgColor="9FC5E8")
HEAD = PatternFill("solid", fgColor="CFE2F3")
NEW = PatternFill("solid", fgColor="FFF2CC")
APP = PatternFill("solid", fgColor="EFEFEF")
THIN = Side(style="thin", color="D9D9D9")
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
SOURCE_OPTS = ["Singpass", "Client", "Client's AI", "Advisor", "App"]
FMT = {"money": '"$"#,##0.00', "percent": "0.00%", "date": "dd/mm/yyyy", "number": "0.##"}


def options_for(item):
    if item["kind"] == "yesno":
        return YES_NO
    return item["opts"]


def add_list_validation(ws, cache, options, cell_range):
    key = "|".join(options)
    if key not in cache:
        formula = '"' + ",".join(o.replace(",", ";") for o in options) + '"'
        if len(formula) > 255:
            return
        dv = DataValidation(type="list", formula1=formula, allow_blank=True)
        ws.add_data_validation(dv)
        cache[key] = dv
    cache[key].add(cell_range)


def build():
    wb = Workbook()
    wb.remove(wb.active)
    rows_out = []
    for tab in TABS:
        ws = wb.create_sheet(tab["name"])
        ws.sheet_view.showGridLines = False
        ws.column_dimensions["A"].hidden = True
        ws.column_dimensions["B"].width = 58
        dv_cache = {}
        r = 1
        ws.cell(r, 2, tab["name"]).font = Font(size=16, bold=True)
        if tab.get("app_owned"):
            ws.sheet_properties.tabColor = "999999"
        r += 2
        for sec in tab["sections"]:
            ws.cell(r, 1, f"section:{sec['title']}")
            c = ws.cell(r, 2, sec["title"])
            c.font = Font(bold=True, size=12)
            width = max(len(sec.get("cols", [])) + 1, 2)
            for t in sec.get("tables", []):
                width = max(width, len(t["columns"]))
            for col in range(2, 2 + width + 1):
                ws.cell(r, col).fill = BANNER
            r += 1
            if sec.get("hint"):
                ws.cell(r, 2, sec["hint"]).font = Font(italic=True, color="666666")
                r += 1
            cols = sec.get("cols", [])
            if sec.get("items"):
                ws.cell(r, 2, "Item").font = Font(bold=True)
                ws.cell(r, 2).fill = HEAD
                for j, h in enumerate(cols):
                    cell = ws.cell(r, 3 + j, h)
                    cell.font = Font(bold=True)
                    cell.fill = HEAD
                hint_col = 3 + len(cols)
                ws.cell(r, hint_col, "Hint").font = Font(bold=True, color="666666")
                r += 1
                for it in sec["items"]:
                    ws.cell(r, 1, it["key"])
                    lab = ws.cell(r, 2, it["label"])
                    lab.alignment = Alignment(wrap_text=True, vertical="top")
                    lab.border = BOX
                    if it["new"]:
                        lab.fill = NEW
                    for j, h in enumerate(cols):
                        cell = ws.cell(r, 3 + j)
                        cell.border = BOX
                        cell.alignment = Alignment(wrap_text=True, vertical="top")
                        is_value_col = j == 0 or (h.lower().startswith("annual") and it["kind"] == "money")
                        if h == "Source":
                            add_list_validation(ws, dv_cache, SOURCE_OPTS, cell.coordinate)
                        elif h == "As of" or h == "When":
                            cell.number_format = FMT["date"]
                        elif is_value_col:
                            if it["kind"] in FMT:
                                cell.number_format = FMT[it["kind"]]
                            opts = options_for(it)
                            if opts:
                                add_list_validation(ws, dv_cache, opts, cell.coordinate)
                    if it["hint"]:
                        ws.cell(r, hint_col, it["hint"]).font = Font(italic=True, color="666666", size=9)
                    if it["kind"] == "longtext" or len(it["label"]) > 120:
                        ws.row_dimensions[r].height = 60 if it["kind"] == "longtext" else 90
                    rows_out.append(dict(key=it["key"], tab=tab["name"], section=sec["title"], table="", column="",
                                         label=it["label"], kind=it["kind"], options="; ".join(options_for(it)),
                                         source=it["src"], hint=it["hint"], new="yes" if it["new"] else ""))
                    r += 1
            for t in sec.get("tables", []):
                ws.cell(r, 1, f"table:{t['table']}")
                for j, col in enumerate(t["columns"]):
                    ws.cell(r, 2 + j, col["key"])
                ws.row_dimensions[r].hidden = True
                r += 1
                for j, col in enumerate(t["columns"]):
                    cell = ws.cell(r, 2 + j, col["label"])
                    cell.font = Font(bold=True)
                    cell.fill = NEW if col["new"] else HEAD
                    cell.alignment = Alignment(wrap_text=True, vertical="top")
                    rows_out.append(dict(key=f"{t['table']}[].{col['key']}", tab=tab["name"], section=sec["title"],
                                         table=t["table"], column=col["key"], label=col["label"], kind=col["kind"],
                                         options="; ".join(options_for(col)), source=col["src"], hint=col["hint"],
                                         new="yes" if col["new"] else ""))
                ws.row_dimensions[r].height = 45
                r += 1
                first = r
                for n in range(1, t["rows"] + 1):
                    ws.cell(r, 1, f"{t['table']}[{n}]")
                    for j, col in enumerate(t["columns"]):
                        cell = ws.cell(r, 2 + j)
                        cell.border = BOX
                        if tab.get("app_owned"):
                            cell.fill = APP
                        if col["kind"] in FMT:
                            cell.number_format = FMT[col["kind"]]
                    r += 1
                last = r - 1
                for j, col in enumerate(t["columns"]):
                    opts = options_for(col)
                    if opts:
                        letter = get_column_letter(2 + j)
                        add_list_validation(ws, dv_cache, opts, f"{letter}{first}:{letter}{last}")
                ws.cell(r, 1, f"end:{t['table']}")
                r += 1
            r += 1
        max_cols = 3 + max(
            [len(s.get("cols", [])) + 1 for s in tab["sections"]]
            + [len(t["columns"]) for s in tab["sections"] for t in s.get("tables", [])])
        for col in range(3, max_cols + 1):
            ws.column_dimensions[get_column_letter(col)].width = 22
        ws.freeze_panes = "C3"

    xlsx = os.path.join(HERE, "PL-FIC-TEMPLATE.xlsx")
    wb.save(xlsx)
    with open(os.path.join(HERE, "fields.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows_out[0].keys()))
        w.writeheader()
        w.writerows(rows_out)
    keys = [x["key"] for x in rows_out]
    dupes = {k for k in keys if keys.count(k) > 1}
    if dupes:
        raise SystemExit(f"duplicate keys: {sorted(dupes)}")
    print(f"{xlsx}: {len(TABS)} tabs, {len(rows_out)} fields ({sum(1 for x in rows_out if x['new'])} new)")


if __name__ == "__main__":
    build()
