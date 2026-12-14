"""Master field catalogue for the client FIC sheet.

Single source of truth: the sheet template, the field list (fields.csv) and, later, the
app's sheet reader and engine mapping are all generated from this file.

Order and line items follow the owner's FIC (tabs: You, Wealth Insights, Cash Flow, CPF,
Assets & Liabilities, Current Insurance, Servicing). Lines marked new=True were added to
close known leakages (Singapore items the old forms did not ask about).

Item fields:
  key     stable id the app reads (never change once released; add new keys instead)
  label   what the client/advisor sees
  kind    text | longtext | date | money | percent | number | choice | yesno
  opts    options for choice
  src     where the value usually comes from:
          SINGPASS | CLIENT | CLIENT_AI (client's AI sweep of statements) | ADVISOR | APP
  hint    short helper text shown beside the line
  new     True if added beyond the owner's original lines
"""

YES_NO = ["Yes", "No"]


def I(key, label, kind="money", src="CLIENT", hint="", opts=None, new=False, default=None):
    return dict(key=key, label=label, kind=kind, src=src, hint=hint, opts=opts or [], new=new, default=default)


def T(key, title, columns, rows, hint=""):
    """A repeating table. columns: list of I(...) used as column definitions."""
    return dict(table=key, title=title, columns=columns, rows=rows, hint=hint)


TABS = []

# ---------------------------------------------------------------- 1. You
TABS.append(dict(
    name="You",
    sections=[
        dict(title="Personal Information", cols=["Answer", "Remarks"], items=[
            I("person.name", "Name (as per NRIC / passport)", "text", "SINGPASS"),
            I("person.nric", "NRIC / passport no.", "text", "SINGPASS", "Mask all but the last 4 characters"),
            I("person.dob", "Date of birth", "date", "SINGPASS"),
            I("person.sex", "Sex", "choice", "SINGPASS", opts=["Male", "Female"], new=True),
            I("person.nationality", "Nationality", "text", "SINGPASS"),
            I("person.residency", "Residency status", "choice", "SINGPASS",
              opts=["Singapore Citizen", "Permanent Resident", "Foreigner"], new=True),
            I("person.occupation", "Occupation", "text", "SINGPASS"),
            I("person.company", "Company name", "text", "SINGPASS"),
            I("person.employment_type", "Employment type", "choice", "CLIENT",
              opts=["Employee", "Self-employed", "Both", "Not working", "Retired"], new=True),
            I("person.smoker", "Smoking status", "choice", "CLIENT", opts=["Non-smoker", "Smoker"]),
            I("person.height_cm", "Height (cm)", "number", "CLIENT"),
            I("person.weight_kg", "Weight (kg)", "number", "CLIENT"),
            I("person.marital_status", "Marital status", "choice", "SINGPASS",
              opts=["Single", "Married", "Divorced", "Widowed"]),
            I("person.education", "Highest education level", "choice", "CLIENT",
              opts=["Primary & below", "Secondary", "O-Level", "A-Level or Diploma", "Degree & above"]),
            I("person.mobile", "Contact number", "text", "SINGPASS"),
            I("person.email", "Email", "text", "SINGPASS"),
            I("person.address", "Residential address", "longtext", "SINGPASS"),
            I("person.housing_type", "Home type", "choice", "SINGPASS",
              opts=["HDB", "Executive condominium", "Private condominium", "Landed", "Renting", "Living with family"],
              hint="Sets the long-term care cost: $2,500/month HDB, $4,500/month private", new=True),
            I("person.ward_wanted", "Hospital ward you would want", "choice", "CLIENT", opts=["Private", "A", "B1", "B2/C"],
              hint="Checked against your hospital plan", new=True),
            I("person.money_personality", "Money personality", "text", "ADVISOR"),
            I("person.risk_profile", "Risk profile", "choice", "CLIENT",
              opts=["Conservative", "Moderately Conservative", "Moderately Aggressive", "Aggressive"]),
            I("person.risk_ability", "Risk ability", "choice", "CLIENT",
              opts=["A: can take higher risk than my stated profile",
                    "B: matches or is lower than my stated profile"], new=True),
            I("person.cka_finance_qualification", "CKA: academic or professional qualification in finance?", "yesno", "CLIENT", new=True),
            I("person.cka_cis_transactions", "CKA: 6+ transactions in collective investment schemes in the past 3 years?", "yesno", "CLIENT", new=True),
            I("person.cka_finance_work", "CKA: 3+ consecutive years working in finance in the past 10 years?", "yesno", "CLIENT", new=True),
            I("person.target_retirement_age", "Age you want to stop working", "number", "CLIENT", new=True),
            I("person.retirement_spending_today", "Monthly spending you want in retirement (today's dollars)", "money", "CLIENT", new=True),
            I("person.fi_age", "Age you want to be financially independent (optional)", "number", "CLIENT", new=True),
        ]),
        dict(title="Family & Dependants", hint="Drives the death and TPD needs. Children independent at 25 (boys) / 23 (girls).",
             tables=[T("family", "Family members", [
                 I("name", "Name", "text"),
                 I("relationship", "Relationship", "choice", opts=["Spouse", "Child", "Parent", "Sibling", "Other"]),
                 I("sex", "Sex", "choice", opts=["Male", "Female"]),
                 I("dob", "Date of birth", "date"),
                 I("depends_on_you", "Depends on you?", "yesno"),
                 I("monthly_support", "Monthly support you give", "money"),
                 I("support_until_age", "Support until their age", "number"),
                 I("income_monthly", "Their monthly income", "money"),
                 I("notes", "Notes", "text"),
             ], rows=8)]),
        dict(title="Your Goals", hint="Short term 1–5 years · Medium term 5–20 years · Long term over 20 years",
             tables=[T("goals", "Savings goals", [
                 I("term", "Term", "choice", opts=["Short term (1–5 yrs)", "Medium term (5–20 yrs)", "Long term (>20 yrs)"]),
                 I("goal", "Savings goal", "text"),
                 I("when", "Time horizon (when)", "text"),
                 I("purpose", "Purpose", "text"),
                 I("amount", "Amount (today's dollars)", "money"),
                 I("saved_so_far", "Set aside so far", "money", new=True),
                 I("remarks", "Remarks", "text"),
             ], rows=9)]),
        dict(title="Property Plans", hint="Next one or two property purchases or sales.",
             tables=[T("property_plans", "Property plans", [
                 I("action", "Buy / sell / right-size", "choice", opts=["Buy", "Sell", "Right-size"]),
                 I("when", "When (year)", "number"),
                 I("type", "Type", "choice", opts=["HDB BTO", "HDB resale", "Executive condominium", "Private condominium", "Landed", "Overseas"]),
                 I("budget", "Target price / expected sale price", "money"),
                 I("use", "Own stay or investment", "choice", opts=["Own stay", "Investment"]),
                 I("remarks", "Remarks", "text"),
             ], rows=2)]),
        dict(title="Medical History", hint="Answered by the client personally. These are insurance declarations.", cols=["Yes / No", "Details if yes"], items=[
            I("medical.q1_family_history", "(1) Have any of your natural parents or siblings died or suffered from cancer, heart disease, stroke, high blood pressure, diabetes, kidney disease, mental disorder, tuberculosis or any hereditary disease?", "yesno"),
            I("medical.q2_declined", "(2) Has any of your applications or reinstatements for life, accident, disability, medical insurance or critical illness insurance ever been declined, postponed, or accepted with an extra premium or on special terms?", "yesno"),
            I("medical.q3_claims", "(3) Are you making or have you made any claims, including hospitalisation claims, on any policy with an insurer?", "yesno"),
            I("medical.q4_conditions", "(4) Have you ever had, been told you have, or been treated for: (a) diabetes, thyroid or other endocrine disease; (b) high blood pressure, high cholesterol, heart disease or chest pain; (c) stroke, epilepsy, neurological or mental condition; (d) hepatitis or liver disease; (e) lung disease or persistent cough; (f) kidney disease or blood/protein in urine; (g) lupus or other autoimmune disease; (h) growth, cysts, tumour or cancer; (i) hereditary disease or congenital abnormality; (j) unexplained weight change in the past year, or hospitalised / surgery in the last 2 years; (k) any other illness, disorder, injury, physical disability or abnormality?", "yesno"),
            I("medical.q5_advice", "(5) Have you ever sought medical advice, been investigated or been prescribed drugs for any condition other than common acute illness (e.g. cough and cold, flu, sprain, minor cuts)?", "yesno"),
            I("medical.q6_ongoing", "(6) Are you receiving or intending to receive medical treatment, further investigation, or to consult any doctor for any reason?", "yesno"),
            I("medical.q7_female", "(7) Female only: have you ever had any breast lump or disease, or obstetric or gynaecological abnormality (e.g. pregnancy complications, ovarian cysts, uterine fibroids)?", "yesno"),
            I("medical.q8_overseas", "(8) Are you or any life assured residing, or intending to reside, outside Singapore? If yes, state the country and name.", "yesno"),
            I("medical.child_section", "Child aged 1 and below: prematurity, birth events, follow-ups, last routine check", "longtext", hint="Fill only for a life assured aged 1 and below", new=True),
        ]),
    ]))

# ---------------------------------------------------------------- 2. Wealth Insights
TABS.append(dict(
    name="Wealth Insights",
    sections=[dict(title="Wealth Questions",
                   hint="A conversation, not a form. Sample prompts; the advisor records the client's own words.",
                   cols=["Client's words"], items=[
        I("wealth.meaning", "What does wealth mean to you?", "longtext", "ADVISOR"),
        I("wealth.role", "What role does it play in your life?", "longtext", "ADVISOR"),
        I("wealth.want", "What do you want?", "longtext", "ADVISOR"),
        I("wealth.important", "Is it important for you to be wealthy?", "longtext", "ADVISOR"),
        I("wealth.upbringing", "What happened in your family while growing up that shaped you in terms of money?", "longtext", "ADVISOR"),
        I("wealth.good_manager", "Do you think you are a good money manager, and why?", "longtext", "ADVISOR"),
        I("wealth.payday", "What are the first 3 things you do when you receive your pay?", "longtext", "ADVISOR"),
        I("wealth.decisions", "What are some good and bad financial decisions you have made?", "longtext", "ADVISOR"),
        I("wealth.fear", "What is your biggest fear or worry when it comes to money and wealth?", "longtext", "ADVISOR"),
        I("wealth.lifestyle", "Ideally, what is the kind of lifestyle you want?", "longtext", "ADVISOR"),
        I("wealth.free_time", "What do you want to spend more of your free time and money on?", "longtext", "ADVISOR"),
        I("wealth.lack", "What do you currently lack in your personal wealth management?", "longtext", "ADVISOR"),
        I("wealth.value", "How can I be of greatest value in your personal wealth journey?", "longtext", "ADVISOR"),
        I("wealth.expectation", "What is your expectation of me as your financial advisor?", "longtext", "ADVISOR"),
    ])]))

# ---------------------------------------------------------------- 3. Cash Flow
CF = ["Monthly", "Annual / one-time", "Remarks", "Source", "As of"]
TABS.append(dict(
    name="Cash Flow",
    sections=[
        dict(title="Your Income", cols=CF, items=[
            I("income.gross_salary", "Gross salary", src="SINGPASS"),
            I("income.take_home", "Take-home salary", src="CLIENT_AI", hint="After CPF and deductions; check against bank credits"),
            I("income.bonus", "Bonus", src="CLIENT", hint="How much, what's the formula, paid when"),
            I("income.commission", "Commission / variable pay", src="CLIENT_AI", new=True),
            I("income.rental", "Rental income", src="CLIENT_AI"),
            I("income.dividends_interest", "Dividends and interest", src="CLIENT_AI", new=True),
            I("income.side", "Side income / freelance", src="CLIENT_AI", new=True),
            I("income.family_support_received", "Support received from family", src="CLIENT_AI", new=True),
            I("income.other", "Other income"),
        ]),
        dict(title="Your Expenses", cols=CF, hint="12 months of statements. Any e-wallet top-up means that wallet's history is needed.", items=[
            I("exp.family_contribution", "Contributions to family expenses", src="CLIENT_AI"),
            I("exp.parents_allowance", "Allowance to parents", src="CLIENT_AI", new=True),
            I("exp.helper", "Helper salary and levy", src="CLIENT_AI", new=True),
            I("exp.childcare_education", "Childcare, school fees and enrichment", src="CLIENT_AI", new=True),
            I("exp.bills_utilities", "Bills, subscriptions & utilities", src="CLIENT_AI", hint="Streaming, apps, cloud, gym, telco"),
            I("exp.housing_running", "Rent, conservancy / MCST, property tax", src="CLIENT_AI", new=True),
            I("exp.income_tax", "Income tax", src="SINGPASS", hint="From IRAS notice / GIRO plan"),
            I("exp.loans_instalments", "Loans & any other instalments", src="CLIENT_AI", hint="Cash part of mortgage, car loan, card instalments"),
            I("exp.bnpl", "Buy now, pay later", src="CLIENT_AI", hint="Atome, Grab PayLater, card instalment plans", new=True),
            I("exp.food", "Food", src="CLIENT_AI", hint="Groceries, eating out, delivery, kopi, bubble tea"),
            I("exp.transport", "Transport", src="CLIENT_AI", hint="Public transport, Grab, car running costs"),
            I("exp.insurance_cash", "Insurance premiums (protection, paid in cash)", src="CLIENT_AI", hint="CPF-paid premiums go on the CPF tab"),
            I("exp.medical", "Medical and dental out of pocket", src="CLIENT_AI", new=True),
            I("exp.charity", "Charity & donations", src="CLIENT_AI"),
            I("exp.gifts_festive", "Angbaos, weddings, birthdays, gifts", src="CLIENT_AI", hint="Ask about cash; it does not show in statements", new=True),
            I("exp.personal", "Others / personal expenses", src="CLIENT_AI"),
            I("exp.committed_savings", "Committed savings / investments", src="CLIENT_AI", hint="Regular savings plans, RSPs, CPF/SRS top-ups"),
            I("exp.discretionary", "Discretionary: shopping, entertainment, travel", src="CLIENT_AI", hint="Shopee, Lazada, 11.11, 12.12, holidays"),
            I("exp.pets", "Pets", src="CLIENT_AI", new=True),
            I("exp.other", "Any other expenses", src="CLIENT_AI"),
            I("exp.unexplained", "Unexplained outflows found in the sweep", src="CLIENT_AI", hint="PayNow with no payee, ATM cash", new=True),
        ]),
    ]))

# ---------------------------------------------------------------- 4. CPF
CPFC = ["Monthly", "Annual", "Remarks", "Source", "As of"]
TABS.append(dict(
    name="CPF",
    sections=[
        dict(title="Your CPF Contributions", hint="Please provide your 15-month transaction history.", cols=CPFC, items=[
            I("cpf.contrib_oa", "Ordinary Account", src="SINGPASS"),
            I("cpf.contrib_sa", "Special Account", src="SINGPASS"),
            I("cpf.contrib_ma", "MediSave Account", src="SINGPASS"),
            I("cpf.topup_voluntary", "Voluntary top-ups (cash)", src="CLIENT_AI", new=True),
        ]),
        dict(title="Your CPF Deductions", cols=CPFC, items=[
            I("cpf.ded_oa_mortgage", "CPF OA - Mortgage", src="SINGPASS"),
            I("cpf.ded_oa_dps", "CPF OA - Dependants' Protection Scheme", src="SINGPASS"),
            I("cpf.ded_oa_hps", "CPF OA - Home Protection Scheme", src="SINGPASS"),
            I("cpf.ded_oa_investments", "CPF OA - Investments", src="SINGPASS"),
            I("cpf.ded_oa_education", "CPF OA - Education loan", src="SINGPASS", new=True),
            I("cpf.ded_oa_others", "CPF OA - Others", src="SINGPASS"),
            I("cpf.ded_sa_investments", "CPF SA - Investments", src="SINGPASS"),
            I("cpf.ded_sa_others", "CPF SA - Others", src="SINGPASS"),
            I("cpf.ded_ma_msl", "CPF MediSave - MediShield Life premiums", src="SINGPASS"),
            I("cpf.ded_ma_ip", "CPF MediSave - Private medical insurance premiums", src="SINGPASS"),
            I("cpf.ded_ma_careshield", "CPF MediSave - CareShield premiums", src="SINGPASS"),
            I("cpf.ded_ma_careshield_supp", "CPF MediSave - CareShield supplementary plan premiums", src="SINGPASS"),
            I("cpf.ded_ma_family", "CPF MediSave - Premiums for family members", src="SINGPASS", new=True),
        ]),
        dict(title="CPF Housing Usage", hint="Refunded with accrued interest when the home is sold.", cols=["Amount", "Remarks", "Source", "As of"], items=[
            I("cpf.housing_principal_used", "CPF used for housing (principal)", src="SINGPASS", new=True),
            I("cpf.housing_accrued_interest", "Accrued interest", src="SINGPASS", new=True),
        ]),
        dict(title="CPF LIFE (age 55 and above)", cols=["Answer", "Remarks"], items=[
            I("cpf.retirement_sum_choice", "Retirement sum set aside", "choice", "SINGPASS", opts=["Basic", "Full", "Enhanced", "Not yet 55"], new=True),
            I("cpf.life_plan", "CPF LIFE plan", "choice", "SINGPASS", opts=["Standard", "Escalating", "Basic", "Not yet chosen"], new=True),
            I("cpf.payout_start_age", "Payout start age", "number", "CLIENT", new=True),
        ]),
    ]))

# ---------------------------------------------------------------- 5. Assets & Liabilities
AC = ["Amount", "Interest / return", "Purpose (Six Accounts)", "Remarks & details", "Source", "As of"]
TABS.append(dict(
    name="Assets & Liabilities",
    sections=[
        dict(title="Your Assets", cols=AC, items=[
            I("asset.cash", "Cash / bank deposits", src="CLIENT_AI"),
            I("asset.fd_tbills_ssb", "Fixed deposits, T-bills, Singapore Savings Bonds", src="CLIENT_AI", new=True),
            I("asset.ewallet", "E-wallet balances", src="CLIENT_AI", hint="PayLah, GrabPay, ShopeePay", new=True),
            I("asset.foreign_currency", "Foreign currencies", src="CLIENT_AI"),
            I("asset.foreign_accounts", "Overseas bank accounts", src="CLIENT_AI", new=True),
            I("asset.cpf_oa", "CPF OA balance", src="SINGPASS"),
            I("asset.cpf_sa", "CPF SA balance", src="SINGPASS"),
            I("asset.cpf_ra", "CPF RA balance (55 and above)", src="SINGPASS", new=True),
            I("asset.cpf_ma", "CPF MediSave balance", src="SINGPASS"),
            I("asset.cpf_investments", "CPF investment portfolio", src="CLIENT_AI"),
            I("asset.home_value", "Dwelling property valuation", src="CLIENT", hint="Recent transactions in the same block / estate"),
            I("asset.home_share", "Your share of the home", "percent", "CLIENT", "100% if the home is in your name only", new=True),
            I("asset.investment_property", "Investment property valuation", src="CLIENT"),
            I("asset.investment_property_share", "Your share of the investment property", "percent", "CLIENT", new=True),
            I("asset.stocks", "Stock portfolio (CDP)", src="CLIENT_AI"),
            I("asset.brokerage", "Brokerage holdings (Tiger, moomoo, IBKR, others)", src="CLIENT_AI", new=True),
            I("asset.unit_trusts", "Unit trust portfolio", src="CLIENT_AI", hint="Which fund, bought at what price, current value"),
            I("asset.bonds", "Bonds portfolio", src="CLIENT_AI", hint="Which bond, bought at what price, current value"),
            I("asset.policy_cash_value", "Insurance policies surrender value", src="CLIENT_AI", hint="Current surrender value"),
            I("asset.business", "Business ownership / shareholdings", src="CLIENT"),
            I("asset.srs", "Supplementary Retirement Scheme portfolio", src="CLIENT_AI", hint="Bank, cash vs invested, current value"),
            I("asset.esop_rsu", "Employee shares (ESOP / RSU), vested", src="CLIENT_AI", new=True),
            I("asset.crypto", "Crypto", src="CLIENT_AI", new=True),
            I("asset.overseas_pension", "Overseas pension / retirement accounts", src="CLIENT_AI", new=True),
            I("asset.money_lent", "Money lent to others", src="CLIENT", new=True),
            I("asset.other_investments", "Other investment assets", src="CLIENT_AI"),
            I("asset.collectibles", "Collectibles", src="CLIENT", hint="Watches, wine, art, Bearbricks"),
            I("asset.car", "Car valuation", src="CLIENT", hint="sgcarmart guide price"),
            I("asset.personal_items", "Other personal-use items of value", src="CLIENT", hint="Jewellery, gadgets, what could sell on Carousell"),
        ]),
        dict(title="Your Liabilities", cols=["Amount outstanding", "Interest rate", "Monthly instalment (cash)",
                                             "Monthly instalment (CPF)", "Loan ends", "Remarks (tenure, lock-in end)", "Source", "As of"], items=[
            I("liab.mortgage_home_from", "Home loan from", "choice", "CLIENT_AI", opts=["HDB", "Bank"], new=True),
            I("liab.mortgage_home", "Outstanding mortgage (dwelling property)", src="CLIENT_AI", hint="Rate, tenure, lock-in end, HDB or bank"),
            I("liab.mortgage_investment", "Outstanding mortgage (investment property)", src="CLIENT_AI"),
            I("liab.car", "Car loan", src="CLIENT_AI"),
            I("liab.study", "Study loan", src="CLIENT_AI"),
            I("liab.renovation", "Renovation loan", src="CLIENT_AI"),
            I("liab.instalments", "Instalment packages", src="CLIENT_AI"),
            I("liab.credit_card", "Credit card balances carried", src="CLIENT_AI", new=True),
            I("liab.bnpl", "Buy now, pay later balances", src="CLIENT_AI", new=True),
            I("liab.policy_loans", "Policy loans", src="CLIENT_AI", new=True),
            I("liab.tax_owed", "Income tax owed", src="SINGPASS", new=True),
            I("liab.family_loans", "Loans from family / friends", src="CLIENT", new=True),
            I("liab.guarantor", "Guarantees you have signed (contingent)", src="CLIENT", new=True),
            I("liab.others", "Others"),
        ]),
    ]))

# ---------------------------------------------------------------- 6. Current Insurance
TABS.append(dict(
    name="Current Insurance",
    sections=[
        dict(title="Existing Portfolio",
             hint="One row per policy, including group, DPS, HPS and national schemes. A blank cell means 'not recorded', not 'no cover': enter 0 for no cover.",
             tables=[T("policies", "Policies", [
                 I("company", "Company", "text"),
                 I("policy_name", "Policy name", "text"),
                 I("policy_no", "Policy number", "text", new=True),
                 I("status", "Status", "choice", opts=["In force", "Paid up", "Fully paid", "Matured", "Ended", "Lapsed", "To check"], new=True),
                 I("life_assured", "Life assured", "text", new=True),
                 I("owner", "Policy owner", "text", new=True),
                 I("start_date", "Start date", "date"),
                 I("cover_end_age", "Cover to age", "number", new=True),
                 I("premium_end_age", "Premiums until age", "number", new=True),
                 I("type", "Policy type / purpose", "choice",
                   opts=["Term", "Whole life", "Endowment", "ILP", "Integrated Shield", "Rider", "CI standalone",
                         "Personal accident", "Disability income", "Long-term care supplement", "Group / employee benefit",
                         "Dependants' Protection Scheme", "Home Protection Scheme", "MediShield Life", "CareShield Life",
                         "Annuity", "Savings", "Other"]),
                 I("death", "Death"),
                 I("death_basis", "Death benefit basis", "choice", opts=["Fixed sum", "% of account value"], new=True),
                 I("tpd", "TPD", new=True),
                 I("ti", "Terminal illness"),
                 I("early_ci", "Early / multi-pay CI"),
                 I("ci", "Critical illness"),
                 I("ci_accelerated", "CI accelerates death cover?", "yesno", new=True),
                 I("accidental_death", "Accidental death"),
                 I("accidental_disablement", "Accidental permanent disablement"),
                 I("hospital", "Hospital & surgical / medical reimbursement", "text"),
                 I("ward_tier", "Hospital plan ward", "choice", opts=["Private", "A", "B1", "B2/C", "None"], new=True),
                 I("disability_income", "Loss of income (monthly)"),
                 I("ltc_monthly", "Long-term care (monthly)", new=True),
                 I("riders", "Riders & other features", "text"),
                 I("annual_premium", "Annual premium"),
                 I("frequency", "Premium frequency", "choice", opts=["Monthly", "Quarterly", "Half-yearly", "Yearly", "Single premium"], new=True),
                 I("premium_paid_from", "Premium paid from", "choice", opts=["Cash", "CPF OA", "MediSave", "SRS", "Employer"], new=True),
                 I("payment_method", "Payment method (e.g. GIRO, bank, day)", "text", new=True),
                 I("next_due", "Next premium due", "date", new=True),
                 I("cash_value_now", "Net surrender value now", new=True),
                 I("account_value", "Account / fund value (ILP)", new=True),
                 I("cash_value_65", "Cash value at 65"),
                 I("nominations", "Nominations done?", "yesno"),
                 I("checked_against", "Checked against", "choice",
                   opts=["Insurer records", "Policy document", "Client's policy list", "Review notes", "Not checked"], new=True),
                 I("checked_on", "Checked on", "date", new=True),
                 I("remarks", "Remarks", "text"),
             ], rows=25)]),
    ]))

# ---------------------------------------------------------------- 7. Servicing
TABS.append(dict(
    name="Servicing",
    sections=[
        dict(title="Client Servicing Records", tables=[T("servicing_records", "Records", [
            I("date", "Date of appointment", "date"),
            I("details", "Details of appointment", "text"),
            I("done", "What was done", "text"),
            I("outstanding", "What is outstanding", "text"),
            I("next_date", "Next appointment date", "date"),
        ], rows=10)]),
        dict(title="Client Servicing Roadmap: 3 to 5 Years Horizon Scan", tables=[T("roadmap", "Roadmap", [
            I("item", "Outstanding item", "text"),
            I("action", "What needs to be done", "text"),
            I("when", "When", "date"),
            I("program_part", "Which part of Affluence Program", "text"),
            I("owner", "Who", "choice", opts=["Client", "Advisor", "Both"], new=True),
            I("status", "Status", "choice", opts=["Not started", "In progress", "Done"], new=True),
            I("next_date", "Next appointment date", "date"),
        ], rows=10)]),
        dict(title="Decisions", hint="What was recommended and what the client decided, including advice declined.",
             tables=[T("decisions", "Decisions", [
                 I("date", "Date", "date"),
                 I("recommendation", "Recommendation", "text"),
                 I("gap_addressed", "Gap it addresses", "text"),
                 I("decision", "Client decision", "choice", opts=["Accepted", "Deferred", "Declined"]),
                 I("reason", "Client's reason", "text"),
                 I("product", "Product / action taken", "text"),
                 I("premium_or_amount", "Premium / amount", "money"),
             ], rows=10)]),
        dict(title="Estate Planning Matters", cols=["Done?", "When", "What needs to be done"], items=[
            I("estate.cpf_nomination", "CPF nomination", "yesno"),
            I("estate.insurance_nomination", "Insurance policies nomination", "yesno"),
            I("estate.lpa", "LPA", "yesno"),
            I("estate.amd_acp", "AMD & advance care planning", "yesno"),
            I("estate.will", "Will", "yesno"),
            I("estate.trust", "Trust", "yesno"),
            I("estate.letter_of_wishes", "Letter of wishes", "yesno", new=True),
            I("estate.digital_assets", "Digital assets plan", "yesno", new=True),
        ]),
    ]))

# ---------------------------------------------------------------- 8. Plan Settings (advisor)
TABS.append(dict(
    name="Plan Settings",
    sections=[
        dict(title="Planning Assumptions", hint="House values are filled in. Change a value only for this client and say why in Remarks.",
             cols=["Value", "Remarks"], items=[
            I("plan.retirement_age", "Retirement age used in the plan", "number", "ADVISOR",
              "Blank uses the client's stated age on the You tab", new=True),
            I("plan.planning_horizon_age", "Plan until age", "number", "ADVISOR", "House method: 95", new=True, default=95),
            I("plan.inflation_general", "Inflation: general", "percent", "ADVISOR", "House method: 2%", new=True, default=0.02),
            I("plan.inflation_medical", "Inflation: medical", "percent", "ADVISOR", new=True),
            I("plan.inflation_education", "Inflation: education", "percent", "ADVISOR", new=True),
            I("plan.wage_growth", "Pay growth a year", "percent", "ADVISOR", "No house value: it depends on the job. Type it for every client", new=True),
            I("plan.return_cash", "Return on spare cash", "percent", "ADVISOR", "House method: 2% unless actually invested", new=True, default=0.02),
            I("plan.return_portfolio_pre", "Investment return before retirement", "percent", "ADVISOR", new=True),
            I("plan.return_portfolio_post", "Investment return after retirement", "percent", "ADVISOR", new=True),
            I("plan.discount_rate_real", "Real discount rate (protection needs)", "percent", "ADVISOR", "House method: 2%", new=True, default=0.02),
            I("plan.emergency_target_months", "Emergency fund (months of spending)", "number", "ADVISOR", new=True),
            I("plan.severe_ci_years", "Severe CI: years off work", "number", "ADVISOR", "House method: 5 (5 to 8 per client)", new=True, default=5),
            I("plan.legacy_wish", "Legacy the client wants to leave", "money", "CLIENT", "Optional; used in the death need", new=True),
        ]),
        dict(title="Lists Confirmed Complete", hint="Answer Yes only when every item of that kind is on the sheet (or there are none). Blank means not yet checked.",
             cols=["Complete?", "Remarks"], items=[
            I("check.income", "Income", "yesno", "ADVISOR", new=True),
            I("check.expenses", "Expenses", "yesno", "ADVISOR", new=True),
            I("check.savings_plans", "Regular savings and investment plans", "yesno", "ADVISOR", new=True),
            I("check.cash", "Cash and deposits", "yesno", "ADVISOR", new=True),
            I("check.investments", "Investments", "yesno", "ADVISOR", new=True),
            I("check.property", "Property", "yesno", "ADVISOR", new=True),
            I("check.personal_assets", "Car and personal items", "yesno", "ADVISOR", new=True),
            I("check.business", "Business interests", "yesno", "ADVISOR", new=True),
            I("check.liabilities", "Loans and debts", "yesno", "ADVISOR", new=True),
            I("check.policies", "Insurance policies", "yesno", "ADVISOR", new=True),
            I("check.dependants", "People the client supports", "yesno", "ADVISOR", new=True),
            I("check.estate", "Estate documents", "yesno", "ADVISOR", new=True),
        ]),
    ]))

# ---------------------------------------------------------------- 9. Reviews (written by the app)
TABS.append(dict(
    name="Reviews",
    app_owned=True,
    sections=[dict(title="Review Snapshots", hint="Written by the app on 'Save review'. Do not edit.",
                   tables=[T("reviews", "Snapshots", [
                       I("as_at", "As at", "date", "APP"),
                       I("engine_version", "Engine version", "text", "APP"),
                       I("net_worth", "Net worth", "money", "APP"),
                       I("snapshot_file", "Frozen copy (Drive link)", "text", "APP"),
                       I("notes", "Notes", "text", "APP"),
                   ], rows=10)])]))
