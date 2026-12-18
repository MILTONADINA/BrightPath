VERDICT: ACCEPT — both earlier findings that needed action are repaired (gate [11] is green because 263 blocks really became 2, not because the detector went blind; the school-predicate mutant is now killed), the repair adds no suppression and deletes no test, and one new comment claims more than its assertion proves (should-fix, finding 2).

Branch feature/b80-cloud7-repair-real-tests-p2-20261218 @ 2a596a5a5, BASE 3cb2ce2e9d (= merge-base with origin/dev), 17 commits (16 from real-tests-p2 + repair 2a596a5a5). The repair commit changes 8 files (+58/-39): ratchet floor/baseline, library-return-fr-020.spec.ts, 9 empty describe shells removed, cloud report. Earlier verdict: docs/evidence/verdicts/real-tests-p2.md (FIX). Verifier: independent cloud worker, 2026-12-18.

## Earlier findings re-checked
1. (was blocker) gate [11] red — REPAIRED. `sh scripts/assertion-free-spec-ratchet.sh` → `PASS` (`assertion-free spec blocks: 2123 (baseline 2123)`). Baseline tightened 2384→2123; blindness floor MIN_BLOCKS lowered 2300→2100 (scripts/assertion-free-spec-ratchet.sh:86), below the live count as the file's own rule says, with a provenance comment. Right reason: the detector (scripts/count-assertion-free-specs.py) is unchanged; `--selftest` → `PASS: assertion-free baseline parser (3 mutation shapes)`. My per-file recount with the detector's own count_source over all 49 changed specs, BASE vs HEAD → `total 263 2 49`; no file gained a block (the only file still >0 is owner.controller.spec.ts 12→2). 2384−263+2 = 2123 matches. Lowering a blindness floor is a floor change: legitimate here, but the CTO should confirm it, because p1/p3/p5 move the same count (earlier verdict: merged batch measured 1198). Re-derive both values once after the batch merges.
2. (was should-fix) library-return-fr-020.spec.ts:146 title over-claim — REPAIRED. Dropping `...libraryBorrowingOrganizationWhere(scope)` at library-return.helper.ts:41 now gives `Tests: 2 failed, 4 passed, 6 total` (was 1 passed / survived).
3. (note) owner.controller.spec.ts:908-922 `calledAny` swallowed sweep — NOT ADDRESSED, still present (the 2 remaining blocks). Note only.
4. (note) 9 empty describe shells — REPAIRED: `git diff 3cb2ce2e9d..HEAD | grep -cE "^\+.*describe\(.*\(\) => \{\}\);"` → 0 (was 9).
5–7. (notes: weak toBeDefined tests, product gaps named only in comments, the attendance helper guard) — not in scope of the repair; still stand as notes and need register entries, not test edits.

## New findings
1. scripts/assertion-free-spec-ratchet.sh:86 — note. The floor sits 23 below the count (it was 84 below before). That is tighter, which is fine. Lowering the floor is still a CTO decision (see 1 above).
2. backend/src/library/library-return-fr-020.spec.ts:160-162 — should-fix (comment over-claim, the same kind as the old finding 2). The new comment says "both the book path and the copy-only path are bound to the caller's one school". The assertions are `JSON.stringify(OR).toContain('org-caller')` plus `OR.length === 2`, and they are satisfied by the book arm alone. Mutant: library-organization-scope.helper.ts:38 `is: requiredOrganizationRecordScopeWhere(scope)` → `is: {}` (the copy-only arm loses its school scope) SURVIVES this spec (`Tests: 6 passed, 6 total`) AND all of `npx jest src/library` (`Tests: 812 passed, 812 total`). This is a coverage gap in the copy-only school predicate (INV-TENANCY-002 class). The repair did not cause it, but its comment says it is covered. Fix: assert `where.OR[1].library_copies.is` carries the caller organization, or reword the comment. This does not block the merge: the product code is unchanged and nothing regresses against BASE.

## Repair-diff hygiene (2a596a5a5 and the full range)
- Suppressions added in the repair commit (`as any|as unknown as|.skip(|.only(|.todo(|xit(|xdescribe(|eslint-disable|ts-ignore|ts-expect-error|\|\| true`) → 0. Full range, skip/only/todo/disable kinds → 0.
- Removed it/test lines in the repair → none. Removed expect lines → 1 (`expect(findFirstWhere[0]).toEqual(...)` in the FR-020 history test). It was re-homed in a stronger form: a loop over every findFirst where that asserts id+tenant_id+org, with `length > 0`. No assertion weakened.
- Removed describe blocks: only the 9 empty `() => {}` shells (0 tests) and their comments.
- No product (non-spec) file changed: `git diff --name-only 3cb2ce2e9d..HEAD` lists only *.spec.ts, the baseline, the ratchet script and the cloud report.
- No clause id, gate number or ci-local-gates.sh line changed, so there is nothing to collide with on other b80 branches.

## Commands (last lines)
- `sh scripts/assertion-free-spec-ratchet.sh --selftest` → `PASS: assertion-free baseline parser (3 mutation shapes)`
- `sh scripts/assertion-free-spec-ratchet.sh` → `PASS`
- `npx jest <49 changed specs> --maxWorkers=4` (backend) → `Tests: 1241 passed, 1241 total` (49/49 suites; same count as before the repair, since the shells held no tests)
- gate [34b] backend vacuous ratchet → `PASS` (`backend vacuous tests: 26 (baseline 26)`)
- `bash -n scripts/ci-local-gates.sh` → exit 0; `node scripts/check-spec-traceability.mjs` → `PASS`
- deps: `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` → `Done in 1m 10.7s`

## Mutation proofs (each restored by cp from a saved copy; `git status` clean afterwards)
- Planted `it('planted', ... try { await ... } catch (_) {})` in library-return-fr-020.spec.ts → gate [11] `FAIL: assertion-free spec blocks INCREASED (2123 -> 2124).` exit 1. Restored → PASS.
- MIN_BLOCKS 2100→2124 → `FAIL: detector found only 2123 assertion-free blocks (floor 2124); the pattern may be blind` exit 1. Restored → PASS.
- library-return.helper.ts:41 drop school spread → `Tests: 2 failed, 4 passed, 6 total` (KILLED).
- library-organization-scope.helper.ts:38 copy arm `is: {}` → SURVIVED both the spec and src/library (new finding 2).

## Not checked / could not run
- Canonical Docker backend verification (no Docker daemon here). Not run: full backend coverage run, full ci-local-gates.sh. A spec-only diff can move only gates [11] and [34b], plus traceability and bash -n, and those were run.
- I did not redo the earlier verdict's 48 mutants on the first 16 commits. Those commits are byte-identical to the reviewed tip 7ca735603, and the repair touched only the files listed above.
- I did not re-derive the batch-merged floor/baseline against p1/p3/p5.
