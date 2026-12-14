"""Fill the template with a FICTIONAL SAMPLE client, for tests and demos only.

    python samples/build_sample.py   ->  samples/SAMPLE-client.xlsx

Nobody here is real. Every name carries SAMPLE.
"""
import datetime as dt
import os

from openpyxl import load_workbook

HERE = os.path.dirname(__file__)
D = dt.datetime

LINES = {
    "person.name": "SAMPLE Tan Ah Kow", "person.dob": D(1986, 3, 15), "person.sex": "Male",
    "person.nationality": "Singaporean", "person.residency": "Singapore Citizen", "person.occupation": "SAMPLE engineer",
    "person.employment_type": "Employee", "person.smoker": "Non-smoker", "person.marital_status": "Married",
    "person.housing_type": "HDB", "person.ward_wanted": "A", "person.target_retirement_age": 65, "person.retirement_spending_today": 4000,
    "income.gross_salary": {"monthly": 7000}, "income.take_home": {"monthly": 5600},
    "income.bonus": {"annual": 14000, "remarks": "2 months, paid in December"},
    "exp.family_contribution": {"monthly": 800}, "exp.parents_allowance": {"monthly": 500},
    "exp.childcare_education": {"monthly": 600}, "exp.bills_utilities": {"monthly": 250},
    "exp.housing_running": {"monthly": 90}, "exp.income_tax": {"annual": 4200},
    "exp.food": {"monthly": 900}, "exp.transport": {"monthly": 250}, "exp.medical": {"monthly": 60},
    "exp.gifts_festive": {"annual": 2000}, "exp.personal": {"monthly": 200}, "exp.committed_savings": {"monthly": 500},
    "exp.discretionary": {"monthly": 400, "annual": 5000},
    "asset.cash": {"value": 38000, "rate": 0.0005, "bucket": "Emergency cash", "as_of": D(2026, 11, 30)},
    "asset.fd_tbills_ssb": {"value": 20000, "rate": 0.03, "bucket": "Short term"},
    "asset.cpf_oa": {"value": 92000, "as_of": D(2026, 11, 30)}, "asset.cpf_sa": {"value": 61000, "as_of": D(2026, 11, 30)},
    "asset.cpf_ma": {"value": 58000, "as_of": D(2026, 11, 30)},
    "asset.home_value": {"value": 620000}, "asset.home_share": {"value": 0.5}, "asset.unit_trusts": {"value": 45000, "rate": 0.05, "bucket": "Long term"},
    "asset.stocks": {"value": 18000, "bucket": "Opportunity"}, "asset.car": {"value": 60000},
    "liab.mortgage_home_from": {"value": "HDB"},
    "liab.mortgage_home": {"value": 210000, "rate": 0.026, "instalment_cash": 100, "instalment_cpf": 1100, "ends": D(2045, 6, 1)},
    "liab.car": {"value": 35000, "rate": 0.0278, "instalment_cash": 850, "ends": D(2030, 3, 1)},
    "cpf.ded_oa_mortgage": {"monthly": 1100},
    "cpf.housing_principal_used": {"value": 150000}, "cpf.housing_accrued_interest": {"value": 22000},
    "cpf.retirement_sum_choice": {"value": "Not yet 55"}, "cpf.life_plan": {"value": "Standard"}, "cpf.payout_start_age": {"value": 65},
    "estate.cpf_nomination": {"value": "Yes"}, "estate.insurance_nomination": {"value": "No"},
    "estate.lpa": {"value": "No"}, "estate.will": {"value": "Yes", "when": D(2023, 5, 1)}, "estate.amd_acp": {"value": "No"},
    "estate.trust": {"value": "No"}, "estate.letter_of_wishes": {"value": "No"}, "estate.digital_assets": {"value": "No"},
    "plan.inflation_general": {"value": 0.025}, "plan.inflation_medical": {"value": 0.04}, "plan.inflation_education": {"value": 0.03},
    "plan.wage_growth": {"value": 0.03}, "plan.return_portfolio_pre": {"value": 0.05}, "plan.return_portfolio_post": {"value": 0.04},
    "plan.emergency_target_months": {"value": 6},
}
for k in ["income", "expenses", "savings_plans", "cash", "investments", "property", "personal_assets", "business",
          "liabilities", "policies", "dependants", "estate"]:
    LINES[f"check.{k}"] = {"value": "Yes"}

TABLES = {
    "family": [
        {"name": "SAMPLE Lim Mei Ling", "relationship": "Spouse", "sex": "Female", "dob": D(1988, 7, 2), "depends_on_you": "No", "income_monthly": 5000},
        {"name": "SAMPLE Tan Xiao Ming", "relationship": "Child", "sex": "Male", "dob": D(2019, 9, 9), "depends_on_you": "Yes", "monthly_support": 600, "support_until_age": 25},
        {"name": "SAMPLE Tan Xiao Hui", "relationship": "Child", "sex": "Female", "dob": D(2022, 1, 20), "depends_on_you": "Yes", "monthly_support": 400, "support_until_age": 23},
        {"name": "SAMPLE Tan Ah Ma", "relationship": "Parent", "sex": "Female", "dob": D(1958, 4, 1), "depends_on_you": "Yes", "monthly_support": 500, "support_until_age": 90},
    ],
    "policies": [
        {"company": "SAMPLE Life", "policy_name": "SAMPLE Whole Life", "status": "In force", "life_assured": "SAMPLE Tan Ah Kow",
         "owner": "SAMPLE Tan Ah Kow", "start_date": D(2012, 5, 1), "cover_end_age": 99, "premium_end_age": 65, "type": "Whole life",
         "death": 150000, "tpd": 150000, "ci": 100000, "ci_accelerated": "Yes", "annual_premium": 2400, "frequency": "Yearly",
         "premium_paid_from": "Cash", "cash_value_now": 21000},
        {"company": "SAMPLE Life", "policy_name": "SAMPLE Term to 65", "status": "In force", "life_assured": "SAMPLE Tan Ah Kow",
         "start_date": D(2018, 1, 1), "cover_end_age": 65, "premium_end_age": 65, "type": "Term",
         "death": 500000, "tpd": 500000, "annual_premium": 1100, "frequency": "Monthly", "premium_paid_from": "Cash"},
        {"company": "SAMPLE Health", "policy_name": "SAMPLE Shield Plan A", "status": "In force", "life_assured": "SAMPLE Tan Ah Kow",
         "start_date": D(2015, 1, 1), "cover_end_age": 99, "type": "Integrated Shield", "ward_tier": "A", "hospital": "As charged, class A",
         "annual_premium": 650, "frequency": "Yearly", "premium_paid_from": "MediSave"},
        {"company": "SAMPLE Employer", "policy_name": "SAMPLE Group Term", "status": "In force", "life_assured": "SAMPLE Tan Ah Kow",
         "start_date": D(2026, 1, 1), "cover_end_age": 41, "type": "Group / employee benefit", "death": 100000, "premium_paid_from": "Employer"},
    ],
}


def main():
    wb = load_workbook(os.path.join(HERE, "..", "template", "PL-FIC-TEMPLATE.xlsx"))
    for ws in wb.worksheets:
        cols, table = [], None
        for row in ws.iter_rows(min_row=1, max_row=ws.max_row):
            a = row[0].value
            if not isinstance(a, str):
                continue
            if a.startswith("cols:"):
                cols = a[5:].split(",")
            elif a.startswith("table:"):
                table = (a[6:], [c.value for c in row[1:]])
            elif a in LINES:
                v = LINES[a] if isinstance(LINES[a], dict) else {"value": LINES[a]}
                for k, val in v.items():
                    ws.cell(row[0].row, 3 + cols.index(k), val)
            elif "[" in a and table and a.startswith(table[0] + "["):
                n = int(a[a.index("[") + 1:-1])
                data = TABLES.get(table[0], [])
                if n <= len(data):
                    for k, val in data[n - 1].items():
                        ws.cell(row[0].row, 2 + table[1].index(k), val)
    ws = wb["You"]
    ws.cell(1, 2, "You — SAMPLE CLIENT (fictional)")
    wb.save(os.path.join(HERE, "SAMPLE-client.xlsx"))
    print("samples/SAMPLE-client.xlsx")


if __name__ == "__main__":
    main()
