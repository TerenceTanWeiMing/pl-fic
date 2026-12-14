# Decisions log

Each decision: id · date · decision · why. Change a decision by adding a new line that supersedes it; never edit history.

## Architecture
| ID | Date | Decision | Why |
|---|---|---|---|
| D1 | 2026-12-13 | All maths comes from the firm engine (`pi-fic-engine`, source repo `paraplanner`). No arithmetic in UI or AI output. | Engine is tested and was confirmed right on every CPF rule in the workbook cross-check (docs/CROSSCHECK-WORKBOOK-VS-ENGINE.md). |
| D2 | 2026-12-13 | New repository `pl-fic`; `fic-demo` archived as reference. It never held real client data, so nothing migrates. | Previous build's guard/migration layer is too heavy to carry forward. |
| D3 | 2026-12-13 | Protection needs use the year-by-year **peak-need curve**; industry multiples (9× / 4×) shown only as a benchmark. | "Max need" becomes a calculated number, not an age band. |
| D4 | 2026-12-13 | **Client data lives in Google Sheets** in the advisor's Drive. The web app reads the sheet, runs the engine in the browser, displays the dashboard. No central client database. | Owner does not want to hold advisors' client data centrally. |
| D5 | 2026-12-13 | Owner decides methods and approves releases; Claude builds and maintains. | Previous maintainer has left. |
| D6 | 2026-12-13 | Web app + spreadsheet as the data store. | Sheets alone cannot give fixed layout, engine maths or reliable year-on-year tracking. |

## House methods
| ID | Date | Decision |
|---|---|---|
| H1 | 2026-12-13 | Retirement plans **through age 95** (31 years from 65). |
| H2 | 2026-12-13 | Home sale / downsizing is an **optional scenario**, never in the default retirement figure. |
| H3 | 2026-12-13 | Spare cash grows at **2%** unless actually invested. |
| H4 | 2026-12-13 | CPF retirement-sum and BHS growth use the **engine's rates**, shown on screen and adjustable. |
| P1 | 2026-12-13 | Real discount rate **2%**. |
| P2 | 2026-12-13 | Child independent at **25 (boys), 23 (girls)**. |
| P3 | 2026-12-13 | Final expenses **$20,000**. |
| P4 | 2026-12-13 | Death and Terminal Illness share one formula; TPD, severe CI and early CI each have their own. |
| P5 | 2026-12-13 | TPD is a **lump sum**: lump-sum obligations + PV of living and care costs − existing assets and cover. Income replacement belongs to Disability Income. |
| P6 | 2026-12-13 | Severe CI: 5 years off work by default (5–8 per client) + **$200,000** treatment gap. Early CI: 2 years + $30,000. |
| P7 | 2026-12-13 | Disability income: 75% of gross monthly pay. |
| P8 | 2026-12-13 | Care cost: **$4,500/month private property, $2,500/month HDB** (today's dollars). |
| P9 | 2026-12-13 | TPD horizons: living costs to retirement age; care costs to age 85; care cost net of CareShield Life payout. |
| T1 | 2026-12-13 | Master sheet follows the owner's FIC line items and tab order, plus missing Singapore items. Input only; no formulas. |
| H5 | 2026-12-14 | TPD and terminal illness on a policy with death cover pay **out of the death cover** (accelerated). Critical illness is accelerated only when the sheet says so. |
| H6 | 2026-12-14 | The app **suggests** for each expense line whether it is essential and fixed; the advisor can change it. |
| H7 | 2026-12-14 | CPF at 55: Full or Enhanced Retirement Sum reached is **green**, Basic is **amber**, below Basic is **red**. |
| H8 | 2026-12-14 | Emergency fund below target is **red**. |
| H9 | 2026-12-14 | General inflation **2%** a year unless set for the client. |
| H10 | 2026-12-14 | Pay growth has **no house value**: it depends on the job, so the advisor types it for every client. |
| H11 | 2026-12-14 | Emergency fund base: **essential spending, less parents' allowance and donations, plus cash loan repayments and cash premiums**. Savings plans and income tax are left out. Not yet in the engine (two methods only): lives in `src/engine/emergency.ts` until ported. |
| H12 | 2026-12-14 | Protection lights judge the **worst year** to retirement, not today alone: green = no shortfall in any year; amber = worst shortfall ≤ 20% of peak need; red = more. |

## Open
- Compliance: client data in Google Drive (deferred by owner).
