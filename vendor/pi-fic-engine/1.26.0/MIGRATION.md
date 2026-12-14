# Migration — contract 1.25.0 → 1.26.0 (PROP-001 fail-closed FX; CF-013 cash regular month; CF-013 stepped-gap correction) — CANDIDATE

> **Candidate, not released to `main`.** Branch `engine/1.26.0-fx` from promoted `main` `fcceb8f` (contract 1.25.0 / engine 0.22.0).
> Engine **`pi-fic-engine 0.22.1`** (proposed, subject to the release owner). Scope: fic-demo `gpt/reports` `reports/engine-1251-scope.md`
> §1 only (1A PROP-001, 1B CF-013); everything in its §5 LATER queue stays out; no other calculation family changes. Builder report
> `docs/engine-126-build.md` (copy: fic-demo `gpt/reports` `reports/engine-126-build.md`). A free-chat audit and an Opus verifier
> follow; the PM promotes. Schema id unchanged (`pi-fic/client-file/0.3`): two new optional fields. PI policy **0.5.0 → 0.6.0** (two keys).

The gate reports **0 unapproved breaking, 2 declared corrections (`PROP-001-FX-QUOTE-AND-DATE`, `CF-013-STEPPED-GAP-UNKNOWN`), 11 additive**:
CF-013's two outputs, the policy keys `pi.fx_max_age_days` and `pi.fx_quote_tolerance`, six not-ready codes (`FX_QUOTE_UNVERIFIED`,
`FX_QUOTE_PAIR_INVALID`, `FX_RATE_CONFLICT`, `FX_RATE_DATE_INVALID`, `FX_RATE_FUTURE` and, from the audit fixes, `CURRENCY_CODE_INVALID`) and
one limitation (`STALE_FX_RATE`). **CF-013's three annual outputs are byte-identical to 1.25.0 on every input where both engines give them;
the one declared change to CF-013's readiness is the stepped-gap correction in §3A** (an in-force STEPPED premium with a day no schedule row
covers is UNKNOWN, no longer 0).

> **Audit fixes (19 Oct 2026, engine-126-audit.md; same contract version, the candidate was not yet released):** (1) a currency code must
> be on the pinned ISO 4217 list (§2), (2) the CF-013 stepped-gap correction (§3A), (3) a blank, empty-valued or non-text FX source is no source (§2).

## 0. Natalie's decisions (19 Oct 2026), word for word
1. FX age: pi.fx_max_age_days = 30 calendar days, inclusive, measured against client_file.as_of_date (never the wall clock).
2. Quote mismatch: reject if more than 0.5% relative difference from the quote-derived S$ per unit; no auto-inversion.
3. Stale rate: adviser still sees the dated figure, READY_WITH_LIMITATIONS(STALE_FX_RATE); FX-dependent client/report outputs NOT_ELIGIBLE until refreshed (pending compliance sign-off). A verified quote with no source = FX_RATE_ASSUMED.
4. Scope/label: contract 1.26.0, only PROP-001 + the two CF-013 cash outputs; the monthly figure is a "monthly equivalent (run-rate)", not "paid this month".

Recorded in `registry/pi_policy.yaml` (`pi.fx_max_age_days` = 30, `pi.fx_quote_tolerance` = 0.005; both SET, basis PROVISIONAL). The
stale-rate publication rule (decision 3) is **pending compliance sign-off**: if compliance prefers, the alternative is whole NOT_READY
for a stale conversion (a code change, not a policy value). The 30 days and 0.5% are PI house rules, not MAS rules.

## 1. New optional inputs
| Field | Type | Read by |
|---|---|---|
| `properties[].fx_quote` | `{base_currency, base_units, quote_currency, quote_units}` | PROP-001: the ORIGINAL two-sided quote as the source states it — `{SGD, "1", MYR, "4"}` (1 SGD = 4 MYR), `{MYR, "1", SGD, "0.30"}`, MAS style `{MYR, "100", SGD, "30"}`. Codes uppercase ISO 4217; units positive decimal **strings**; exactly one side SGD, the other the record's own currency |
| `liabilities[].fx_quote` | the same | PROP-001: the loan's own quote, checked on its own |

Existing fields now required on the overseas path: `property.currency` for an `OVERSEAS` property; `liability.currency` for a loan
secured on a foreign-currency property (SGD is an answer); `fx_as_of` for every rate used (each loan's too). `fx_rate_to_sgd` stays,
as corroboration only.

## 2. PROP-001 — the declared correction `PROP-001-FX-QUOTE-AND-DATE`
**Rate.** S$ per unit comes from the record's quote, in Decimal: base = the currency, quote = SGD ⇒ `quote_units / base_units`; base =
SGD, quote = the currency ⇒ `base_units / quote_units`. Never inverted by magnitude, never a cross rate, never fetched.
**Checks, per record** (the property, and each foreign loan secured on it):

| Situation | Code | Effect |
|---|---|---|
| no `fx_quote`, legacy `fx_rate_to_sgd` given | `FX_QUOTE_UNVERIFIED` (not_ready) | no FX-derived number |
| no `fx_quote`, no legacy rate | `MISSING_INPUT <record>.fx_quote` | (1.25.0 asked for `fx_rate_to_sgd`) |
| malformed quote: code not uppercase ISO, units not a positive decimal string, pair not SGD + own currency | `FX_QUOTE_PAIR_INVALID` (item names the field, e.g. `property[PR1].fx_quote.quote_units = four (a positive decimal)`) | no FX-derived number |
| legacy rate more than 0.5% from the quote's (`> pi.fx_quote_tolerance`; exactly 0.5% passes) | `FX_RATE_CONFLICT` naming `<record>.fx_quote` and `<record>.fx_rate_to_sgd` | neither used |
| `fx_as_of` absent | `MISSING_INPUT <record>.fx_as_of` | |
| `fx_as_of` not a real ISO day (2026-02-30, "yesterday") | `FX_RATE_DATE_INVALID` | |
| `fx_as_of` after `client_file.as_of_date` | `FX_RATE_FUTURE` | |
| policy UNSET | `PI_POLICY_UNSET pi.fx_max_age_days` / `pi.fx_quote_tolerance` | no hidden default; PD-015's 180 days never stands in |
| age > 30 days (31 days or more; 30 is current) | `STALE_FX_RATE` (limitation; item `<record>.fx_as_of`; detail "rate dated D is N days old (limit 30 days, pi.fx_max_age_days)") | adviser keeps the dated figures; **every output that used that rate** is `output_presentation` NOT_ELIGIBLE (reason STALE_FX_RATE) |
| verified quote, no `fx_source` | `FX_RATE_ASSUMED` (item `<record>.fx_source`; now loans too) | basis ASSUMED |
| property's or a secured loan's own currency stated but **not on the pinned ISO 4217 list** — invented (`ZZZ`), retired (`HRK`, `BGN`), lowercase (`myr`), not text (`123`), or a metal / fund code (`XAU`) | `CURRENCY_CODE_INVALID` (not_ready; item `property[<id>].currency = ZZZ (not an ISO 4217 currency code)`, likewise `liability[<id>]`) | the whole result NOT_READY, no S$ figure, no currency view — never treated as SGD |
| a quote's currency code not on the list | `FX_QUOTE_PAIR_INVALID` (item `<record>.fx_quote.<field> = ZZZ (not an ISO 4217 currency code)`) | no FX-derived number |
| `fx_source` that is not non-blank text: empty, whitespace only, `null`, a known field with no value at all, or not text (a number) | `FX_RATE_ASSUMED` (item `<record>.fx_source`); basis ASSUMED, `source` null in the trace (never the words "null" / "undefined" / a number) | the same as an absent source |
| `OVERSEAS` property with no currency | `MISSING_INPUT property[<id>].currency` | never the S$ path |
| loan on a foreign-currency property with no currency | `MISSING_INPUT liability[<id>].currency` | never assumed S$ |

**Dependency.** An S$ leg that needs an unusable rate (no S$ `valuation`, or a foreign loan with no S$ `outstanding_balance`) ⇒ the whole
PROP-001 result is NOT_READY with every named reason. An S$ `valuation` and every secured S$ balance stated on file are independent facts:
`property.equity` stands (and stays client-eligible when no stale rate went into it); only `property.currency_view` is withheld
(`output_states`). The result-level `presentation` is never changed by a stale rate — read `outputClientFacing(result, key)`.

**Output (additive members).** `property.currency_view.rate`: `quote {base_currency, base_units, quote_currency, quote_units}`,
`age_days`, `max_age_days`, `stale` (beside `currency, sgd_per_unit, as_of, source, basis`). `property.currency_view.loans[]`: `quote,
as_of, source, basis, age_days, stale` (beside `liability_id, currency, balance_local, sgd_per_unit, balance_sgd`; 1.25.0 omitted the
loan's date and source). `property.equity` unchanged in shape.

**Before / after (the G2 cases, plan date 19 Oct 2026; MYR 2,400,000 property, MYR 900,000 loan):**

| Input | 1.25.0 | 1.26.0 |
|---|---|---|
| quotes 1 SGD = 4 MYR, legacy rates typed **4** (the negative control) | READY S$9,600,000 / 3,600,000 / **6,000,000** | **NOT_READY FX_RATE_CONFLICT** (4 fields named), no figure |
| the same quotes, legacy 0.25 | READY 600,000 / 225,000 / 375,000 | READY 600,000 / 225,000 / **375,000**, quote traced |
| legacy 0.30 only (no quote) | READY 720,000 / 270,000 / 450,000 | NOT_READY FX_QUOTE_UNVERIFIED |
| quote MYR 1 = S$0.30, dated 1 Oct | (needs legacy) | READY 720,000 / 270,000 / 450,000 |
| MYR 100 = S$30 | — | READY, 0.30 (never 100×) |
| property rate dated 1 Jan 2025 (656 days) | READY, no signal | READY_WITH_LIMITATIONS STALE_FX_RATE `property[PR1].fx_as_of`; equity + view NOT_ELIGIBLE |
| loan rate dated 1 Jan 2025 | READY (loan date never read) | the same, naming `liability[L1].fx_as_of` |
| rates dated 19 Sep (30 days) / 18 Sep (31 days) | READY / READY | READY / STALE_FX_RATE |
| independent S$ 720,000 + S$ 270,000, quotes only legacy | READY, view shown | equity 450,000 READY (eligible); view withheld FX_QUOTE_UNVERIFIED |
| USD 250,000 loan at its own 1 USD = S$1.35 | 382,500, local debt/equity null | the same, with the loan's quote / date / source traced |
| OVERSEAS, no currency | the S$ path | MISSING_INPUT `property[PR1].currency` |
| loan with no currency on the MYR property | counted as S$ | MISSING_INPUT `liability[L1].currency` |

## 3. CF-013 — two additive outputs (HOUSEHOLD, `SGD/mo`)
- `cashflow.premiums_cash_by_policy_regular_month` (map, canonical policy id → SGD a month) = that policy's
  `premiums_cash_by_policy_annual` ÷ 12, unrounded; the same policy ids as the annual map.
- `cashflow.premiums_cash_regular_month` = Σ of that map (reconciles exactly before display rounding).
- Meaning: the **monthly equivalent (run-rate)** of the CASH-paid premiums of all purposes (savings / endowment included — not CF-003's
  protection-only figure) at `as_of`. **Not "paid this month"**: a quarterly S$600 premium is S$200 a month equivalent; a SINGLE premium is
  0; a STEPPED premium uses the row in force at `as_of`; a premium past its term is 0. CPF_OA / CPF_MA / SRS parts are not cash (a mixed
  CASH 300 / CPF_MA 700 policy is 300); out-of-scope payers' shares are not counted. Same readiness as the annual outputs: an unknown
  premium, structure, schedule, split, payer or share makes CF-013 NOT_READY — never a "sum of the known policies".
- `SGD/mo` is the contract's spelling of SGD per month (as CF-003's regular-month outputs).

## 3A. CF-013 — the declared correction `CF-013-STEPPED-GAP-UNKNOWN` (audit fix, Natalie's decision 19 Oct 2026)
1.25.0 (and this candidate as first built) read a STEPPED premium schedule that had **no row covering the as-of day** as a premium of 0, and
a row in force with an unrecognised frequency as 0 payments a year, so an in-force policy's premium silently left the household total.
Now (only for an IN_FORCE policy with an in-scope payer and date rows):
- no row covers `as_of` **and** `premium_term_end_date` is absent, UNKNOWN, or on / after `as_of` ⇒ CF-013 is **NOT_READY `MISSING_INPUT`
  `insurance_policy[<id>].premium_schedule`** (the reason's detail explains the date), no outputs, no partial sum of the other policies;
- the row in force has a frequency that is not WEEKLY, MONTHLY, QUARTERLY, SEMI_ANNUAL, ANNUAL or ONE_OFF (or none) ⇒ **NOT_READY
  `INPUT_OUT_OF_RANGE` `insurance_policy[<id>].premium_schedule[<index>].frequency = <value> (one of …)`**;
- every calculation that reads CF-013 (CF-003, CF-004, RAT-001/005/006/007/012, EMG-002/005 …) waits with it (`UPSTREAM_NOT_READY`); DEP-001
  lists its monthly-surplus item as waiting.
**Unchanged:** a premium term that ended before `as_of` is 0; a SINGLE premium 0; a ONE_OFF row in force 0; only the row in force is read (a
bad frequency on another row is not); every document with a covering row, a level premium or no STEPPED policy has byte-identical annual
outputs. The one stored-shape case in this repository: RC-02's POL4 schedule ends 2036-01-01 with the policy in force to 2086 — evaluated on
a file dated after that, CF-013 now waits for the row in force (the 1.25.0 test BHV-W1-06 that evaluated RC-02 on 2036-06-01 was amended to
say so). Action for an adviser: add the row in force (or `premium_term_end_date`), or correct the frequency. **Interpretation to confirm:** with
no `premium_term_end_date` recorded the engine cannot say the term ended, so a gap is UNKNOWN (the audit's "before the recorded term end" read
as "not shown to have ended"); the alternative (gap = 0 when no end is recorded) would leave the audit's defect in place for most stepped
policies.

## 4. What a stored document can see move (measure the counts on the real store at deployment — none are invented here)
| Stored/input state before upgrade | What 1.25.0 could show | Expected 1.26.0 move and action |
|---|---|---|
| Domestic, non-OVERSEAS S$ property (including absent currency) | Ordinary property.equity | **Unchanged**. No new quote needed. |
| OVERSEAS kind, currency not sent / UNKNOWN | Could enter false SGD branch | **NOT_READY MISSING_INPUT** property currency; enter ISO currency, preserve old raw facts. |
| Overseas secured loan with no declared currency | Could treat loan as SGD | **NOT_READY MISSING_INPUT** that loan currency; state SGD explicitly if truly SGD. |
| Foreign property/loan has only old fx_rate_to_sgd | Could be READY | **FX_QUOTE_UNVERIFIED** where conversion depends on it; collect original dated two-sided quote, no auto-invert/auto-attest. |
| Original SGD 1 : MYR 4, legacy rate mistakenly "4 S$ per MYR" | Incorrect READY S$6,000,000 equity for 2.4m MYR property / 900k MYR loan | **FX_RATE_CONFLICT**, no derived equity; correcting legacy rate to 0.25 gives S$375,000 equity. |
| Fresh original quote and corroborating canonical rate | Correct arithmetic | Same financial amounts, richer quote/date/source provenance. |
| Property or secured loan quote 31+ days old, but otherwise valid | READY without an FX date warning | Adviser-visible dated arithmetic **READY_WITH_LIMITATIONS STALE_FX_RATE**; FX-dependent client/report output restricted pending refresh (pending compliance sign-off). |
| Bad/future/missing FX date or invalid pair | Could show stale/unsupported conversion | Named NOT_READY/withheld conversion, unless all S$ legs are separately valid on file. |
| Independent S$ property valuation and independent S$ balances for all loans | S$ equity calculated | **S$ equity unchanged**; only invalid supplemental currency_view withheld. |
| MYR property, USD secured debt, independent fresh verified quotes | Loan converted at its own USD rate; local aggregate null | Same S$ arithmetic and local null; add each loan quote's provenance. |
| In-force STEPPED premium whose schedule has no row for today, term not ended / not recorded | READY with that policy at 0 | **NOT_READY `MISSING_INPUT` `insurance_policy[<id>].premium_schedule`** (and everything that reads CF-013 waits); add the row in force or the term end |
| STEPPED row in force with an unrecognised or missing frequency | READY with that policy at 0 | **NOT_READY `INPUT_OUT_OF_RANGE`** naming the row; correct the frequency |
| Property or loan currency such as `ZZZ`, `myr`, `123` | READY (as a verified foreign currency, or as S$) | **NOT_READY `CURRENCY_CODE_INVALID`**; correct the code |
| Blank, `null`, value-less or non-text `fx_source` | basis STATED (shown as the source) | basis ASSUMED, `FX_RATE_ASSUMED` |
| Existing cash-premium policy inputs | Three CF-013 annual outputs, no all-purpose cash monthly output | Existing annual outputs **unchanged**; two new monthly-equivalent outputs appear only when their engine readiness permits. |
| Old report pack, cached output or frozen ResultSet | Earlier version/hash and presentation | **Never rewrite/re-bless** historic results. New evaluation changes contract/engine stamps and hashes; new packs repick live eligible results, cannot republish withheld FX via cache. |

No engine SQL migration: the quote fields are additional inputs; the engine never overwrites stored documents. The website needs a
separately reviewed capture / persistence / RLS path for the new keys before overseas FX is called usable there (scope §3; the website
today omits overseas currency and quote fields).

## 5. Version stamps that move on every evaluation (not results)
`contract_version` 1.26.0, `engine_version` pi-fic-engine 0.22.1, `pi_policy_version` 0.6.0 (and the `version` in every
`trace.policy_used` entry), `registry_version`, and therefore `reference_basis.result_set_hash`. The formula text of PROP-001 and CF-013
is extended. PROP-001's trace now lists the FX inputs and the two FX policies it reads on the overseas path.

## 6. The exact moves list (both engines in one process — `node tools/moves_126.ts <fcceb8f checkout> [--pass-b]`)
Every client-level fixture document of both trees (deduplicated) plus the reference clients × every scenario, whole wire `evaluate()`.
Set aside as declared and counted: §5's stamps and formula text, CF-013's two new outputs, PROP-001's additive view members and its
trace of the FX inputs / policies. **Final numbers: §8.**

- **CF-013's three annual outputs: byte-identical on every CF-013 result both engines give (0 differences on 750 results).** CF-013's *state*
  moves only on the seven synthetic stepped-gap / bad-frequency documents below (the declared `CF-013-STEPPED-GAP-UNKNOWN`).
- **Moved results: PROP-001 on overseas documents (as before), and — new with the audit fixes — CF-013 and what waits for it on the seven
  stepped-gap / bad-frequency fixture documents.** No reference client, drop example or other stored-shape document moves (the only
  stored-shape stepped schedule, RC-02's POL4, ends 2036-01-01 and is covered on RC-02's own file date). The PROP-001 moved documents (all synthetic fixture variants):
  - 1.25 variants (legacy rate only — the stored shape 1.25.0 accepted): `F-EX11` READY → NOT_READY FX_QUOTE_UNVERIFIED; `F-ASSUMED`
    READY_WITH_LIMITATIONS → NOT_READY FX_QUOTE_UNVERIFIED; `F-ON-FILE` READY → NOT_READY FX_QUOTE_UNVERIFIED (its MYR loan has no S$
    balance); `F-SGD-LOAN` READY → NOT_READY MISSING_INPUT `liability[L1].currency`; `Y-OVERSEAS` READY → NOT_READY FX_QUOTE_UNVERIFIED;
    `F-NO-RATE` MISSING_INPUT item `property[PR1].fx_rate_to_sgd` → `property[PR1].fx_quote`; `F-NO-LOCAL` READY, view withheld now also
    FX_QUOTE_UNVERIFIED; `X-OVERSEAS` READY_WITH_LIMITATIONS, view withheld FX_QUOTE_UNVERIFIED (equity on its S$ value stands, no
    FX_RATE_ASSUMED any more); `G-OVERSEAS-NO-CURRENCY` NOT_READY MISSING_INPUT valuation → MISSING_INPUT `property[PR1].currency`.
  - the 1.26 cases themselves (each moves from 1.25.0's answer to its designed one — `fixtures/hand/e126.json`), including the audit-fix
    cases: an invented / retired / lowercase / non-text / metal currency (READY or the S$ path → NOT_READY `CURRENCY_CODE_INVALID`) and a blank, `null`,
    value-less or non-text `fx_source` (READY or, against 1.25.0's legacy-rate-only reading, NOT_READY → READY_WITH_LIMITATIONS `FX_RATE_ASSUMED`; the four
    re-check cases `E126-FX-NULL-SOURCE-PROPERTY`, `-NOVALUE-SOURCE-LOAN`, `-NUMBER-SOURCE-PROPERTY`, `-NUMBER-SOURCE-LOAN` are the +4 over the first audit-fix build).
- **The CF-013 stepped-gap documents** (`E126-CF13-STEPPED-GAP`, `-GAP-BEFORE-TERM-END`, `-GAP-TERM-ENDS-TODAY`, `-GAP-WITH-OTHER-POLICY`,
  `-BEFORE-FIRST-ROW`: READY → NOT_READY `MISSING_INPUT insurance_policy[POL-ST].premium_schedule`; `-ROW-BAD-FREQUENCY`, `-ROW-NO-FREQUENCY`:
  READY → NOT_READY `INPUT_OUT_OF_RANGE …premium_schedule[1].frequency`). Each also moves the eleven results that read CF-013, the same
  way on each document: CF-003, CF-004, RAT-005, RAT-006, RAT-007, RAT-012 READY → NOT_READY `UPSTREAM_NOT_READY`; RAT-001, EMG-002, EMG-005
  already waiting, their reason now also names CF-013; DEP-001 lists its monthly-surplus item as waiting (READY_WITH_LIMITATIONS both
  sides). Documents that stay as they were: `-GAP-AFTER-TERM-END`, `-ROW-ONE-OFF`, `-OTHER-ROW-BAD-FREQUENCY` (still READY, 0 / 0 / row in force).
- Pass B (every legacy-rate overseas record also given its matching quote `{<ccy>, 1, SGD, <rate>}`): see §8.

## 7. What a product does
1. Capture, for each overseas property AND each loan secured on it: the currency (explicit, SGD allowed for a loan), the native amount,
   the bank's original quote in its own units (both currencies, both amounts — e.g. "per 100 MYR"), its date and source. Send them
   unchanged; no website multiply, divide, inversion, cross rate, rounding or FX fetch.
2. Render PROP-001 per output: `output_states` (withheld view with named reasons) and `outputClientFacing(result, key)` /
   `output_presentation` (STALE_FX_RATE restricts the outputs built on that rate) — in Property, A&L, dashboard, client view and report
   export; never a cached fallback.
3. Show the source pair, the engine's S$ per unit, date, age, ASSUMED / STALE labels; each loan's own currency and rate.
4. Pick CF-013's `cashflow.premiums_cash_regular_month` / `…_by_policy_regular_month` labelled "monthly equivalent", never "paid this
   month"; the annual figures are `cashflow.premiums_by_source_annual.CASH` and `cashflow.premiums_cash_by_policy_annual`.

## 8. Build and moves numbers (19 Oct 2026, this machine; true exit codes)
- **`tools/build_all.sh` exit 0** (final tree, after the audit fixes): registry 0 errors / 0 warnings; intake 0 errors; contract gate 128 cases; contract
  1.26.0 unchanged since release; drop metadata true; oracle **3742 / 3742** (3692 + 42 audit-fix cases: hand/e126 + generated/e126_clients 21 each; + 8 for the four re-check FX-source cases, 4 each); evidence
  validators 280/280, 150/150, 79/79, 41/41; engine tsc OK; engine behaviour **336 / 336** (333 + BHV-E126-11/12/13); dual **3274 / 3274** (every gate n/n,
  CF-013 monthly gate 1/1); web tsc OK; web **15 / 15**. Needs `npm ci` at the repo root (not inside `engine/`) for the web type-check.
- Contract gate vs 1.25.0: **0 unapproved breaking / 2 declared corrections (PROP-001-FX-QUOTE-AND-DATE, CF-013-STEPPED-GAP-UNKNOWN) / 11 additive**.
- Moves, `node tools/moves_126.ts <fcceb8f checkout>` (final, after the audit fixes and the re-check fix): **1,115 documents, 180,457 results, 0 throws either side**.
  - **Pass A (as stored): 131 moved results, 0 unlisted.** Every move is classed by a scan of the DOCUMENT, not of the engine: 54 PROP-001 on
    overseas documents (the 9 1.25 variants of §6 and 45 of the 1.26 cases) and 77 on the seven stepped-gap / bad-frequency documents
    (CF-013 ×7 and its ten readers ×7 each). CF-013's three annual outputs **0 differences on 750 results**; no reference client, drop example
    or domestic document moved.
  - **Pass B (legacy rates given their matching quote): 123 moved, 0 unlisted** (46 PROP-001, the same 77). CF-013 annual 0 / 750.
  - Set aside (counted, never silent): CF-013 and PROP-001 formula text, CF-013's two new outputs 750 + 750, the policy_used version stamp, PROP-001's
    additive view members and its trace of the FX inputs / policies (the counts are in the `set_aside` block of `docs/engine-126-moves-pass-a.json`).
- **Negative control** `node tools/negative_control_126.ts <fcceb8f checkout>` **exit 0**: 1.25.0 PROP-001@PR1 READY, equity 6,000,000,
  client-publishable; 1.26.0 NOT_READY FX_RATE_CONFLICT, no equity, not publishable.
- Focused: `engine/test/e126.test.ts` 14 / 14; `python -m unittest oracle.test_property_e2_fx oracle.test_property_e2_rules` 20 / 20 (the build report's audit-fixes section has the final gate table).

## 9. Versions
contract **1.26.0**, engine **pi-fic-engine 0.22.1**, schema `pi-fic/client-file/0.3` (unchanged id; two optional fields), PI policy **0.6.0**.
