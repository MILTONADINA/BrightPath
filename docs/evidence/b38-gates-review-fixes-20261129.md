# Batch 38 gates review fixes (2026-11-29)

Source: docs/evidence/review-b38-gates-20261129.md (independent review of 6f7dd6730e: 0 high, 3 medium, 7 low).
Each row: hostile fixture, fix, before and after. Rows F1-F3 share one commit (one file).

## F1 skip ratchet misses test.fixme, fit/fdescribe/ftest, aliases (medium)
- Fixtures (scripts/check-skip-ratchet.test.mjs): `test.fixme` in a test body and as a registrar; `fit`/`fdescribe`/`ftest` must be `only` and fail the run; `const t2 = it; t2.skip(...)`, `const t3 = test.describe; t3.fixme(...)`, `const { skip } = it`, `const { only: o } = it`, `const x = it.skip; x(...)`.
- Fix: `fixme` joins the skip names; focus calls are `only`; a pass-1 alias collector (registrar aliases and skip-form aliases) feeds the visitor.
- Before: 28 pass, 5 fail (the five new tests). After: 33 pass, 0 fail.
- Real tree: 47 -> 48 skips. The one missed skip is apps/portal/e2e/list-a-recovery-acceptance.spec.ts:211 `test.fixme(true, 'OQ-96-MASK ...')`. No other file changed count and no alias or focus marker exists on the tree.
- Baseline correction (measurement before the gate first lands on dev, not a raise): scripts/.skip-ratchet-baseline.json, portal 37 -> 38 skips / 38 unmarked, list-a-recovery-acceptance.spec.ts 1 -> 2 skips / 2 unmarked, no entry added (the file already had one). The script has no first-write path and `--update` refuses growth, so the three numbers were written by hand.

## F2 spec under build/ not scanned (medium)
- Fixture: `backend/src/build/x.spec.ts` with `it.skip` is a test file and fails with "no baseline entry"; `backend/src/dist/`, `apps/portal/src/coverage/`, `scripts/build/` count too.
- Layout decision: tracked output does not exist (`git ls-files` has no dist/build/coverage path); generated output is `node_modules`, `.dart_tool`, `.next` anywhere and `dist|build|coverage` only as a direct child of a package root (`backend/`, `apps/<x>/`, `packages/<x>/`, `packages/dart-sdk/mobile/`). Everything deeper is source and counts.
- Real tree: the walked test-file counts and skip total are unchanged by this rule (48).

## F3 marker marks the next line's skip (low)
- Fixtures (JS, Python, Dart): trailing marker + next-line skip -> `[true, false]`; standalone marker above two skips -> `[true, false]`; one marker above two skips on the same line -> `[true, false]`.
- Fix: a trailing comment marks only its own line, a standalone comment (no code on its line) also the line below, and each marker is claimed by the first skip only (`markerLookup`, `claimMarkers`).
- Before: fixture fails (both marked). After: passes.

## F5 hand-lowered floors pass [93] (low)
- Fixture (scripts/check-wire-contract-roundtrip.test.mjs): floors 1/1 against measured 3/1, and mappedFloor 1 against measured 2.
- Fix: `evaluate()` fails when a floor is below the measured total ("a floor may only rise"). Floors on the real tree stay 480/28.
- Before: 21 pass 1 fail. After: 22 pass 0 fail.

## F6 empty operation table passes `--check` (low)
- Fixtures (scripts/shared-ts-projection.test.mjs): `paths: {}`, no `paths`, `paths` with an empty path item; a 2-operation document against the default floor.
- Fix: `collectOperations` throws on zero operations; `OPERATION_FLOOR = 3181` (true count of backend/openapi.json today; only rises); `--min-operations` exists for fixtures only.
- After: 7 pass 0 fail; `--check` on the real tree PASS.

## F7 node_test_floor lag (low)
- [27] 5 -> 7, [92] 21 -> 33, [93] 13 -> 22, each equal to `node --test` "ℹ tests" for the suite after this batch's additions.

## F4 clause says zero, gate passes with debt (medium); F8 scope
- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md INV-VERIFY-078 Normative/Falsified-by rewritten to the enforced ratchet (shrink-only known-mismatch and unmapped lists, zero NEW mismatches, floors that only rise), the proof scope (mapped fields, value handed to the interceptor, not service output: this is F8, which is a scope statement and not a code defect), and the remaining condition (MASTERPIECE_WORKFLOW.md row A9 stays PENDING-GATE until both lists are empty). INV-VERIFY-075 now says new skips need a ledger id, existing unmarked skips are shrink-only baseline debt, and lists `.fixme`/`fit`/`fdescribe`. A13 row: 47 -> 48.
- `node scripts/check-spec-traceability.mjs`: 0 UNENFORCED, PASS (unchanged).
- F8 second point: `expect(rounds).toBeGreaterThanOrEqual(inventory.mapped.length)` being true by construction is not changed here; the clause no longer claims more than the interceptor layer.

## F9 PAUSED_NO_2XX not kept tight (low)
- Test `keeps the paused-route list tight` in backend/src/openapi-success-response.spec.ts. Scratch-adding `post /api/v1/departments` (has a 2xx) to the list: 1 failed, 15 passed; restored: 16 passed.
- The reviewer's "pending patch" is already committed at HEAD (7fcbade4a4).

## F10 gate [41] fixture (low)
- Before: with the receipt check off, the refusal still listed `ledger integrity: state.unadjudicated_critical_category_hypotheses must be an integer` and `no detector cycle is recorded`.
- Fix: state built with `test_ledger_integrity.state()`/`cycle()` (the sibling ledger tests' helper) and the test asserts the refusal holds no ledger, cycle or redesign reason.
- Proof: test OK (Ran 1 test in 262.996s). Scratch-stubbing `convergence_decision._receipt_blocking` to `[]` in the test: `control.require_module_convergence` is not refused at all ("SCRATCH-RESULT: convergence not refused at all"), so the receipt check is the only refusal. Scratch restored with `git show HEAD:`.

## Not done / noted
- scripts/masterpiece/corpus-contract.json and other sealed files are untouched; any seal covering docs/ or scripts/ changes is the CTO's reseal.
- `node scripts/check-ratchet-maintenance-policy.mjs | tail -1` prints `unregistered maintenance or proposal path: scripts/semgrep-baseline.py`. That file is on origin/dev and untouched by this batch (`git diff 6f7dd6730e HEAD -- scripts/semgrep-baseline.py` is empty); not caused by these fixes.
- F5's note about diffing baselines against `origin/dev` is not implemented; the floor now compares against the measurement, the skip baseline already fails on a count that does not match the tree.
- No openapi.json, Dart SDK or wire shape changed.
