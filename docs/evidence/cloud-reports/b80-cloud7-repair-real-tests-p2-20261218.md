REPAIR real-tests-p2: 1 blocker fixed, 1 should-fix fixed, 4 left (notes 3,5,6,7: not small/safe or product-register items); decisions needed: merged-batch floor re-derivation for gate [11] (see Decisions)

DELIVER: feature/b80-cloud7-repair-real-tests-p2-20261218 (base 7ca735603 = tip of feature/b80-cloud6-real-tests-p2-20261218). Head SHA: see `git log -1` on the branch (this file is in that commit).

## What changed
- Finding 1 (blocker, gate [11]): cause = MIN_BLOCKS blindness floor was hard-coded at 2300 and not re-derived when the branch legitimately removed 261 swallow blocks. Re-derived per the procedure documented in scripts/assertion-free-spec-ratchet.sh: MIN_BLOCKS 2300 -> 2100 (just under the live 2123, provenance comment added) and baseline TIGHTENED 2384 -> 2123 via `--update` (shrink-only CLI). Proof no block was added: per-file detector count over the 49 changed spec files base 3cb2ce2e9d -> branch = 263 -> 2, files_increased=0; selftest PASS.
- Finding 2 (should-fix): library-return-fr-020.spec.ts — the "outside the caller tenant/school scope" test now runs as a school-bound librarian (org-caller) and asserts the read's `OR` predicate carries that school (2 arms). Same class swept in-file: "scopes every borrowing read to tenant and school" asserted only id+tenant; now every findFirst where must carry the school.
- Finding 4 (note): the 9 empty `describe(..., () => {})` shells removed with their orphaned branch-coverage comments (attendance.service, messages.service x2, sms.processor x2, timetable.service x4), so no comment claims a test that does not exist.

## Commands (last lines)
- `sh scripts/assertion-free-spec-ratchet.sh` -> `PASS` (exit 0; `assertion-free spec blocks: 2123 (baseline 2123)`)
- `sh scripts/assertion-free-spec-ratchet.sh --selftest` -> `PASS: assertion-free baseline parser (3 mutation shapes)` (exit 0)
- `npx jest src/library <4 shell-cleaned specs>` -> `Tests: 1025 passed, 1025 total`
- `bash -n scripts/ci-local-gates.sh` -> exit 0; `node scripts/check-spec-traceability.mjs` -> exit 0 (`PASS`)
- `npx prettier --check` on the 5 edited specs -> `All matched files use Prettier code style!`

## Mutation proofs
- library-return.helper.ts:41 drop `...libraryBorrowingOrganizationWhere(scope)` -> 'outside the caller' `Tests: 1 failed, 5 skipped`; 'keeps the loan history' `1 failed, 5 skipped`; restored -> `6 passed` (before the fix this mutant SURVIVED, verdict finding 2).
- MIN_BLOCKS=2124 (above live count) -> `FAIL: detector found only 2123 ... (floor 2124)` exit 1; restored -> PASS.
- one planted `catch (_) {}` in a spec -> `FAIL: assertion-free spec blocks INCREASED (2123 -> 2124)` exit 1; removed -> PASS.

## Left (notes)
- 3 owner.controller.spec.ts:908-945 swallowed sweep (`calledAny` always >0) — needs a per-method rewrite; not done in budget.
- 5 unwrapped tests that still assert only toBeDefined() — weak, not weakened; listed.
- 6 product gaps (attendance-stats.controller.ts:60 no requireActorId; owner services send tenant_id undefined) — need a register entry, not a test change.
- 7 attendance-mark-authorization.helper.ts:166 — property holds downstream; no change.

## Could not run here
Canonical Docker backend verification (no Docker daemon); full ci-local-gates.sh; full backend jest with coverage (time budget). Coverage impact: only empty describes and assertions added, no test removed.

## Decisions needed from the CTO
- Gate [11] floor is per-branch: p1/p2/p3 each re-derive MIN_BLOCKS and the baseline on the same two lines, so merging more than one conflicts there and the merged count (verdict: 1198 for p1+p2+p3+p5) must be re-derived ONCE on the merged batch with the same proof. Approve that merge-time re-derivation.

## LESSONS
- gate [11] red after a legitimate improvement | floor re-derived with proof, baseline tightened | scripts/assertion-free-spec-ratchet.sh:84 hard-coded absolute blindness floor coupled to a count designed to fall | class check not added (a floor derived from the selftest alone would remove the corpus-level blindness signal; needs CTO design call) | mutation proofs above
- test title over-claims a predicate the test never inspects | assert the predicate | spec relied on a visibility flag set by the test itself | swept the file (1 more instance fixed) | mutation proofs above
