# pl-fic — brief for Claude sessions

Planners Inc FIC (Financial Inventory Check): client intake → Google Sheet → web dashboard → recommendations → reviews over time. Singapore context (CPF, MediSave, CPF LIFE, HDB, IRAS).

## Read first
1. `docs/DECISIONS.md` — settled decisions. Do not re-open them; propose a superseding line instead.
2. `docs/ARCHITECTURE.md` — shape, modules, phases.
3. `docs/PROTECTION-NEEDS-SPEC.md` — house protection method.
4. `docs/CROSSCHECK-WORKBOOK-VS-ENGINE.md` — why the engine is the maths source; port list.

## Rules
- **All figures come from the engine.** No arithmetic in components, prompts or AI output. If a figure is missing, fix or extend the engine, never the UI.
- **No client data in this repo**, ever. Samples must be fictional and labelled SAMPLE.
- Client data lives only in the client's Google Sheet. The app holds nothing server-side.
- AI may propose changes to a client sheet; the advisor approves before they apply.
- Plain English on every client-facing screen. Spell "advisor" with an o.
- Keep it small: prefer one clear module over layers of guards. Tests prove figures, not process.

## Engine
- Source: `paraplanner` repository; vendored copy under `vendor/pi-fic-engine/`.
- Known fixes and ports pending: see the port list in the cross-check doc.
