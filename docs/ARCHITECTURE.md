# Architecture v0.1

## Shape
```
Client intake ──► Google Sheet (one per client, advisor's Drive) ──► Web app (browser)
 Singpass/top-up      locked template: input tabs only               Google sign-in
 AI sweep prompt      + Reviews tab (dated frozen snapshots)          reads sheet → engine → dashboard
 document guide                                                       writes snapshot on "Save review"
```
- **Sheet = data.** Input tabs only. No calculation tabs (the engine does all maths).
- **App = engine + display.** Static site; no server holding client data.
- **Engine** = `pi-fic-engine` vendored from `paraplanner`, runs in the browser.
- **AI** = writes words (analysis wording, reasons why, minutes). Never produces figures.

## Google access (no Workspace required)
- OAuth scope `drive.file` + Google Picker: the app sees only sheets the advisor opens or creates with it.
- `drive.file` is non-sensitive, so personal Gmail accounts work without Google's restricted-scope review (verify before launch).

## Modules
| # | Module | Phase |
|---|---|---|
| 1 | Master sheet template + sheet reader | 1 |
| 2 | Dashboard: CPF projection, ratios 🚦, analysis 🚦, protection gaps (peak curve), deployable resources, estate checklist | 1 |
| 3 | Save review → dated snapshot (facts + assumptions + engine outputs) | 1 |
| 4 | Goals, property (1–2 purchases), wealth projection, retirement, financial independence | 2 |
| 5 | Proposed-product layer: add product/illustration, see 30-year impact | 2 |
| 6 | Recommendation cards (gap → recommendation → why → alternatives → impact → decision) | 2 |
| 7 | Decision record, servicing and review roadmap | 3 |
| 8 | Year-on-year view ("then vs now") from snapshots | 3 |
| 9 | Report export | 3 |
| 10 | Singpass via Great Advice | 3, pending Great Eastern |

## Knowledge
| | Firm knowledge | Client data |
|---|---|---|
| Lives in | This repo (`docs/`) + shared Drive | Client's Google Sheet |
| Changes by | Pull request / dated inbox note, owner approves | AI proposes, advisor approves |
| Never | Client details | Shared across clients |

## Phase 1 done when
A real client goes from sheet to dashboard in one meeting, and the review snapshot is saved.
