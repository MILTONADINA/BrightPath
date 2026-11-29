# Gate A13: skip ratchet (INV-VERIFY-075), section [92] of scripts/ci-local-gates.sh

Date: 2026-11-29. Row A13 of docs/architecture/MASTERPIECE_WORKFLOW.md.

## What was missing
No generic gate counted skipped tests. Clause INV-VERIFY-075 said "the skip count is not checked here".

## What was added
- scripts/check-skip-ratchet.mjs: counts skips on tokens (TypeScript AST for ts/tsx/js/mjs;
  string- and comment-aware tokenizers for Python and Dart). `.only` is always a failure.
  `.todo` is counted as a skip (the clause is silent), kind reported separately in the inventory.
- scripts/.skip-ratchet-baseline.json: per-surface totals and per-file inventory, created at the
  measured value; `--update` only lowers; a count below baseline fails until lowered.
- Ledger marker (the clause names none): comment `skip-ledger: <id>` on the skip line or the line
  above, <id> an entry id of `ledger[]` in scripts/masterpiece/state.json (the file gate [66] reads).
- Floors: per-surface test-file floors plus a total floor; an unparseable file, missing baseline or
  missing/empty ledger fails.
- scripts/check-skip-ratchet.test.mjs: 21 hostile-fixture tests (strings/comments do not count,
  split-line skips count, per-file trade-off fails, empty walk fails, parse error fails, update never raises).
- Section [92]; clause INV-VERIFY-075 "Enforced by" now cites [92].

## Measured (this tree)
backend 3 skipped, portal 37, flutter 5, other 2 (deploy/selfhost), dart-sdk 0, marketing 0,
shared 0, scripts 0, supabase-functions 0, supabase-other 0. Total 47 skipped, 47 unmarked.

## Row status
Remains PENDING-GATE: the gate stops any rise and any new unmarked skip, but all 47 existing skips
have no `skip-ledger` marker (baseline debt, may only shrink). No ledger entries were invented.

## Mutation proofs (run on the real tree, then restored with git show HEAD:path)
- appended `it.skip(...)` to a portal test: FAIL (new skip in a file with no baseline entry; portal 38 > 37).
- appended `it.only(...)`: exit 1, FAIL ".only() call(s); zero allowed".
