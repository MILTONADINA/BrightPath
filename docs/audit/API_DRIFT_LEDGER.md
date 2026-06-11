# API Drift Ledger — FINAL (functional audit 2026-06-10)

Systematic, live-probed remediation of every portal→backend API call.

## Result: 313 broken integrations → 0 real

| Wave | Action | Count |
|---|---|---|
| A | Realigned portal path mismatches | 72 |
| A | OAuth honest config-gating (no providers enabled) | — |
| B | Built real endpoints | 104 |
| B | Fixed 2 page-load breakers (timetables entries/all, communication institution-level) | 2 |
| C | Built on existing tables | 16 |
| C | Realigned / removed dead | 8 |
| C | M-Pesa flow fixed end-to-end (path+fields+envelope+status route) | — |
| D | Built 35 new prod tables (RLS + tenant-iso, advisor 0 ERROR) + 21 existing wired | 56 models |
| D | Built endpoint modules against new tables | 59 |
| — | Dead/dev-only calls removed or gated | ~23 |

## Remaining "404" probes = 2 false positives (NOT bugs)
- `DELETE {*}/{*}` — `lib/api/index.ts` generic `delete(\`${resourcePath}/${id}\`)` helper; `resourcePath` is a runtime param that resolves to real routes.
- `POST /communication/logs` — a **commented-out** line in `lib/communications/email/helpers.ts` (already gated; the static extractor matches the comment text).

Every active portal API call now resolves to a live backend route (probed against the running backend).
