# Protection Needs — House Method v0.2

Status: SIGNED OFF except three TPD horizon items (see "proposed") · 13 Dec 2026

## Principles
1. The engine calculates. AI writes words only.
2. Need is calculated **every year from today to retirement age**. **Max need = highest year.** Shortfall uses cover in force *that year*.
3. Policy surrender/cash values are **never** counted as an asset when that policy's death cover is also counted (no double count).
4. Offsets = only resources the advisor lists for that event (emergency fund is never an offset).
5. Industry benchmark (LIA/MAS 9× income death/TPD, 4× CI) shown beside each result as a sanity check, never as the answer.

## Settings (signed off)
| Setting | Value |
|---|---|
| Real discount rate | 2% |
| Child independent at | 25 (boys), 23 (girls) |
| Final expenses | $20,000 |

## Settings (signed off 13 Dec 2026)
| Setting | Value |
|---|---|
| Retirement age (R) | Client's stated age, default 65 |
| Severe CI years off work | 5 default; advisor may set 5–8 per client |
| Severe CI treatment gap | $200,000 (alternative treatment; what Shield + rider do not cover) |
| Early CI years off work | 2 |
| Early CI treatment gap | $30,000 |
| Disability income | 75% of gross monthly pay |
| Care cost (LTC and TPD care) | $4,500/month private property; $2,500/month HDB (today's dollars) |

## Settings (proposed — confirm)
| Setting | Proposed | Why |
|---|---|---|
| TPD living-cost horizon | To retirement age R | Retirement plan funds life after R |
| TPD care-cost horizon | To age 85 | Planning life expectancy for care |
| TPD care net of CareShield Life | Yes | Avoids counting the same care twice with LTC |

## Formulas (for each year t, client age a_t)

### 1. Death and Terminal Illness (same formula)
```
Need_death(t) = PV@2%[ client's share of family spending × years until youngest child independent ]
              + PV@2%[ support to parents/others × years remaining ]
              + loans outstanding at t (net of HPS / mortgage-reducing cover)
              + earmarked goals still unfunded at t (e.g. university)
              + legacy wish (optional, client-stated)
              + $20,000 final expenses
              − listed liquid assets above emergency fund
```
No dependants → spending term is zero; loans, parents, legacy, final expenses remain.

### 2. TPD (lump sum; income replacement is Disability Income, not TPD)
```
Need_tpd(t) = Lump-sum obligations at t
                loans outstanding (net of HPS) + home/vehicle modification + unfunded education lump sums
            + PV@2%[ household expenses the client funds + dependant support ] to age R
            + PV@2%[ (care cost by housing type − CareShield Life payout) × 12 ] to age 85
Gap_tpd(t)  = Need_tpd(t) − existing TPD cover (incl. group, DPS/HPS)
              − listed liquid savings/investments − PV of disability income in force − listed spouse income support
```
Final expenses excluded (client is alive).

### 3. Severe Critical Illness
```
Need_ci(t) = PV@2%[ annual take-home pay × min(N, R − a_t) ]     N = 5 default, 5–8 per client
           + $200,000 treatment gap
           + loan instalments for min(N, R − a_t) years   ← keeps the home; not full payoff
```

### 4. Early Critical Illness
```
Need_eci(t) = PV@2%[ annual take-home pay × min(2, R − a_t) ] + $30,000 treatment gap
```
Shortfall uses early-stage cover only (multi-pay/early CI benefits), shown separately from severe.

### 5. Disability Income (monthly)
```
Need_di = 75% × gross monthly pay − DI cover in force − group long-term disability
```

### 6. Long-Term Care (monthly, from 65 or onset)
```
Need_ltc = care cost by housing type ($4,500 private / $2,500 HDB) inflated to that year − CareShield Life payout − supplement cover
```

### 7. Hospital
Check only: plan tier vs ward the client wants (Private / A / B1 / B2). Gap = tier mismatch, not a dollar figure.

## Outputs per trigger
- Need curve (line), cover-in-force line, shaded gap
- Max need and the age it occurs
- Shortfall today and at peak
- Benchmark (9× / 4×) beside it
- Traffic light: green ≤ 0 shortfall · amber shortfall ≤ 20% of max need · red > 20%

## Engine alignment
- Death needs-based formula already exists in the engine (PROT-001) but is not released; peak-curve (year-by-year) is new.
- TPD in engine is income-multiple only (PROT-009); the needs-based lump-sum formula above replaces it as the house method.
- CI split early/severe exists (PROT-005/006); the recovery-years method above replaces "N years of income + liabilities".
