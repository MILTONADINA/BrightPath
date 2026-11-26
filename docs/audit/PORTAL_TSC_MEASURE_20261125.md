# Portal typecheck measurement — 2026-11-25 (worker w-ptsc)

Branch: `chore/w-ptsc-20261125` at `9a386a125e`. Clone:
`/Users/milto/Projects/BrightPath-runtime/work/w-ptsc`.

## Commands run (exact)

1. Cold app project:

   ```
   cd apps/portal && NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.app.json --noEmit
   ```

   Result: **exit 0, 0 diagnostics** (`grep -c "error TS"` on the captured
   transcript printed `0`).

2. Full project graph (`tsconfig.json` references `tsconfig.app.json` +
   `tsconfig.node.json`; forced cold so no `.tsbuildinfo` reuse):

   ```
   cd apps/portal && NODE_OPTIONS=--max-old-space-size=8192 npx tsc -b --force
   ```

   Result: **exit 0, 0 diagnostics** (`grep -c "error TS"` printed `0`).

3. Canonical gate (what CI actually runs; it checks all configs, membership
   floors and the diagnostic-identity ratchet):

   ```
   bash scripts/portal-typecheck-ratchet.sh
   ```

   Result: **PASS** — `portal typecheck: 0 errors (baseline 0, syntax-class 0)`,
   `portal diagnostic identities: 0 occurrences, 0 identities`,
   `portal source membership: 7895/7897 eligible files (2 reviewed exceptions)`,
   E2E surface `107/107 exact files, 0 errors`.

## Totals

| Scope | Diagnostics |
|---|---|
| `tsc -p tsconfig.app.json --noEmit` (src + 6 e2e files) | **0** |
| `tsc -b --force` (full project graph) | **0** |
| `src/lib/**` | **0** |

Per top-level `src/` directory: every directory (components, features, hooks,
integrations, lib, pages, routes, store, tests, theme, tours, types, utils,
contexts, i18n, layouts) — **0 diagnostics**; the transcript is empty of any
`error TS` line. `docs/audit` per-directory table would therefore be all
zeros; the breakdown command was
`grep "error TS" <transcript> | cut -d'(' -f1 | cut -d/ -f1-2 | sort | uniq -c`
and produced no rows.

## Why the task expectation (~8,800 errors) did not hold

- The "~8,800 historically" figure predates the burn-down: commit
  `d0275c45be` ("chore(portal): type-check the generated Supabase client in a
  dedicated program and tighten the typecheck baseline to 0") already brought
  `apps/portal/.typecheck-baseline` to **0**, and the checked-in
  `.typecheck-diagnostics-baseline` holds **zero identities**. The ratchet gate
  therefore already enforces a zero-error portal today.
- The first attempt of this session, run with Node's default heap, died with
  `FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed -
  JavaScript heap out of memory` (`Abort trap: 6`, exit 134). The repo's own
  gate script documents the same issue and scopes `--max-old-space-size=8192`
  to tsc; the runs above used the same heap flag, so they exercised the real
  program.
- A cold run before environment repair showed exactly **2** diagnostics, both
  `error TS7016: Could not find a declaration file for module 'qrcode'` (in
  `src/components/auth-ceremonies/mfa/MfaQrCode.tsx` and
  `src/tests/components/mfa/MFASetup.test.tsx`). These were **not** source
  defects: `apps/portal/package.json` declares `"@types/qrcode": "^1.5.6"` and
  the pnpm store at this workspace root contains `@types+qrcode@1.5.6`, but
  this clone's fresh `apps/portal/node_modules/@types/` was missing the link.
  Fixed by symlinking the existing store entry into the (gitignored)
  `apps/portal/node_modules/@types/qrcode`, after which both runs above are
  zero-error. No repository file needed to change for that.

## src/lib fix result

`apps/portal/src/lib/**` contains 970 TypeScript files and reports **0
diagnostics** on both the app project and the full graph. Before count: 0;
after count: 0. There were no diagnostics to fix — no edits to `src/lib` were
made, and none are admissible without inventing failures. The only committed
change for this task is this measurement document.

## Verification recap (this session, all commands re-run here)

- `npx tsc --version` → `Version 5.9.3`
- cold `tsc -b --force` → exit 0, zero `error TS` lines
- `bash scripts/portal-typecheck-ratchet.sh` → PASS, 0 errors, identity
  ratchet green, membership floors green.
