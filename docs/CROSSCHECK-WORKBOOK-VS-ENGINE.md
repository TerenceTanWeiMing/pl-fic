# Cross-check: the colleague workbook (FIC 2026) vs firm engine — CPF and retirement (SAMPLE client)

Fictional SAMPLE client from the colleague workbook (FIC 2026) · Engine pi-fic-engine 0.22.1 / contract 1.26.0 · Run 13 Dec 2026
Labels: Fact (checked against rule/arithmetic), Inference (confidence %), Guess.

## 1. Bottom line
- the workbook's smaller shortfall comes mainly from a **home sale**, not CPF. Gap −$243k (workbook) vs −$452k (engine); extra saving $406 vs $778/mo; money runs out 91 vs 86. the workbook's Housing module adds $296k downsizing cash to retirement savings; without it the workbook's own formulas give −$539k, $900/mo, age 85 — worse than the engine.
- Every CPF difference reconciled to within 0.3% via 12 named causes. At payout start: OA −5%, RA +6%, MA +55% (engine vs workbook). CPF LIFE Standard $3,278 (engine) vs $3,188 (workbook).
- Workbook breaks CPF rules in six places (Fact): no CPF on bonus (−$104k OA at 65); no contributions in the age-55 year (−$44k); MediSave Shield premium not deducted; OA extra interest credited to OA not SA/RA; age bands switch for the whole calendar year; contributions earn no interest in the year received. Also whole-age timing: "age 65" = Dec 2054, ~10 months after actual retirement.
- Two growth assumptions drive most of the rest: FRS growth Workbook 3% vs engine 3.54% (from announced 2027 FRS $228,200) → RA at 55 −$37k, CPF LIFE −$270/mo; BHS growth Workbook 3% vs engine 4.64% → MA at 65 $181k vs $281k. Engine closer to recent history (Inference ~70%); both are extrapolations.
- Verdict: CPF mechanics — engine, every point. CPF LIFE mapping — engine (Inference 70%). Retirement structure identical; horizon convention and home-sale treatment are house decisions.

## 2. Headline comparison
| Metric | Workbook | Engine | Diff | Cause | Who's right |
|---|---|---|---|---|---|
| RA at 55 | 392,031 | 428,116 | +9.2% | FRS growth | Engine (Inf 70%) |
| OA at 55 | 225,156 | 237,891 | +5.7% | Bonus CPF, age-55 contributions, net of higher FRS/BHS, MediSave premium | Engine |
| MA at 55 | 134,492 | 178,595 | +32.8% | BHS growth | Engine closer (Inf 65%) |
| SA at 55 | 0 | 1,840 | n/a | Engine leaves Jan–Feb SA share in SA for life | **Workbook** — engine defect, small |
| OA at 65 | 630,133 | 597,103 | −5.2% | Net of 12 causes | Engine |
| RA at 65 (CPF LIFE premium) | 586,304 | 618,867 | +5.6% | FRS growth; timing; OA extra interest | Engine |
| MA at 65 | 180,746 | 280,977 | +55.5% | BHS growth only | Assumption |
| CPF LIFE Standard $/mo | 3,187.52 | 3,278.11 | +2.8% | Higher RA; the workbook's mapping +2.4% on same RA | Engine (Inf 70%) |
| Spending need at 65 $/mo | 5,900 | 5,757 | −2.4% | Workbook inflates 28 yrs vs actual 27.17 | Engine |
| Capital needed | 1,406,995 | 1,278,318 | −9.1% | Horizon 31 vs 30 yrs; timing; CPF LIFE | Horizon = house decision |
| Capital available | 1,163,540 (867,566 excl. home sale) | 826,470 | −29% (−4.7% excl.) | Home sale +$296k | Decision |
| Gap | −243,456 (−539,430 excl.) | −451,848 | | | |
| Required saving $/mo | 406 (900 excl.) | 778 | | Gap; monthly vs annual compounding | Engine on formula |
| Runs out at | 91 (85 excl.) | 86 | | | |

Year-by-year tables: `tables.md`. CPF bridge (one convention at a time): `bridge.txt`. Retirement bridge: `ret_bridge.txt`.

## 3. Causes (C1–C15)
| # | Difference | Effect (OA at R / RA / MA) | Judgement |
|---|---|---|---|
| C1 | Bonus not CPF-liable (workbook) | +104k / 0 / 0 | Engine. Fact — AW attract CPF up to AW ceiling |
| C2 | No contributions in age-55 year (workbook) | +44k / −2k / 0 | Engine. Fact |
| C3 | Whole-age, calendar-year timing (workbook) | −39k / −23k / −5k | Engine. Fact |
| C4 | FRS growth 3% vs 3.54% | −48k / +57k / 0; CPF LIFE +$270/mo | Engine closer (Inf 70%); post-2027 unannounced |
| C5 | BHS growth 3% vs 4.64% | −87k / −2k / +100k | Engine closer (Inf 65%) |
| C6 | MediSave premium not deducted (workbook) | −28k | Engine. Fact |
| C7 | Below-55 MA overflow uncapped (workbook) | ≈0 | Engine. Fact |
| C8 | OA extra interest to OA (workbook) | −4k / +5k | Engine. Fact |
| C9 | Band timing whole year (workbook) | −15k | Engine. Fact |
| C10 | 2027 rate table (35.5% / 26%) | +14k | Engine (Inf 75%) — **not independently verified** |
| C11 | No in-year interest (workbook) | +18k | Engine. Fact |
| C12 | CPF LIFE mapping | Workbook +2.4% on same RA | Engine (Inf 70%) — engine's $15 accuracy claim unverified |
| C13 | Horizon 65–95 inclusive vs to 95th birthday | capital −55k | **House decision** |
| C14 | Home sale at 65 counted as savings | pool −296k | **House decision** |
| C15 | Saving formula annual vs monthly | ≈ −2% | Engine. Fact |

Other: the workbook's deferral to 70 (+7%/yr compounded → +40%) overstates vs CPF 2026 table (+33–35%). Escalating/Basic ratios differ (Workbook 0.88/0.72, engine 0.79/0.92) — neither from CPF Board wording (Inf 60%).

## 4. Port list
### Engine should adopt from workbook
1. "With recommendations" projection carried through to gap, required saving and depletion age (engine's plan input only changes the income illustration — tested).
2. Home rightsizing feeding retirement capital as a dated inflow, shown as a separate line.
3. Health premiums by age (Shield + rider), split MediSave vs cash, feeding the retirement goal and MA deductions.
4. Goal builder from Pay / Play / Pain lines (check overlap with Pay vs Play calcs first).
5. "Or a lump sum today" beside the monthly saving.
6. Deferred CPF LIFE start (70) side by side.

### Engine defects to fix
1. SA residual after 55 ($1,840 stays in SA and earns interest; SA closes at 55). Fact, small.
2. CPF LIFE premium misses ~2 months of RA interest before payout (~−$21/mo). Inf 70%.
3. Extra-interest order after 65 sends a little to MA. Inf 60%, tiny.
4. FRS/BHS growth held at one step for 17–28 years — make the rate visible and overridable on screen.

### Workbook errors not to port
C1–C3, C6–C11; FRS "3% recent trend"; BHS tied to FRS growth; CPF LIFE discount-and-scale mapping; 7%/yr deferral; Escalating/Basic ratios; home-sale cash in retirement savings by default.

## 5. Open questions
1. Have post-2027 retirement sums / 2027 BHS been announced since Sep 2026? Unknown.
2. Is the 4% floor on SA/MA/RA extended for 2027? Unknown.
3. 2027 contribution rates (35.5% / 26%) — confirm.
4. House decisions: horizon convention; home sale default; spare-cash return.
5. Sample data: $1,050/mo instalment does not fit $250k at 2.6% over 18 years.
6. Independent check of CPF LIFE anchors against CPF's estimator for one 2044 cohort case.

## Working files (kept outside this repo)
engine/xc01.input.json and variants · engine/xc01.BASE.result.json · build_input.py, run_engine.mjs, summarize.mjs, metrics.mjs · workbook_replica.py, bridge.py, bridge.txt · ret_bridge.py, ret_bridge.txt · tables.py, tables.md · registry/
