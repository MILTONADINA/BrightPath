# PREFLIGHT G2.2 catalogue build receipt (2026-12-03)

Status: PROPOSED, awaiting CTO review. Engineering evidence only; no release approval (INV-AUTHZ-028).

## Starting state
dev already carried: removed/duplicate/orphan proofs (scripts/backend-build-catalogue.test.mjs, floor 12 in gate [66]),
the retention command (scripts/retain-backend-build-receipt.mjs) and its test. The row record (commit 62479e1f99) is stale.

## Gap found
The retention command bound whatever sat in backend/dist to HEAD. This clone's dist was a 29 Nov build
(catalogue count 3302, built before HEAD's 3317); the old command would have retained it as HEAD's receipt.
The real-artifact test "the committed catalogue matches the real built artifact" also failed on it (15 orphan lines).

## Change
- scripts/retain-backend-build-receipt.mjs: refuses (throws "stale build output") unless dist's catalogue_sha256 equals
  the sha256 of `git show HEAD:backend/operation-catalogue.json`; records head_catalogue_sha256 in receipt.json.
- scripts/backend-build-receipt.test.mjs: stale-dist refusal test (nothing retained) + head_catalogue_sha256 assertion (2 tests).
- scripts/ci-local-gates.sh: existing gate-66 line 'G2.2 retained build receipt' floor 1 -> 2 (raised, no new gate).
- PLATFORM_INVARIANTS_SPEC.md INV-VERIFY-037 "Enforced by": added the stale-output refusal sentence (no new id).
No controller, DTO, migration, openapi or SDK touched. No pinned count moved.

## Mutations (each restored; verifier restored from HEAD)
- receipt guard replaced by `if (false)`: backend-build-receipt.test.mjs -> "ℹ pass 1 / ℹ fail 1"; restored -> "ℹ pass 2 / ℹ fail 0".
- verify-build-catalogue.js `if (!listed.has(id))` -> `if (false)` (missing/removed): missing test fails.
- `if (first)` -> `if (false)` (duplicate binding): duplicate-binding test fails.
- `if (a === b) problems.push` disabled (duplicate id): duplicate-id test fails.
- orphan branch `if (compiled.has(id))` -> `if (true)`: 3 orphan/removed tests fail ("ℹ fail 3").
Restored: all pass.

## Runs
- cd backend: prisma generate; NODE_OPTIONS=--max-old-space-size=8192 npm run build ->
  "PASS: operation catalogue matches the built artifact (sha256:7e0632fe...a31987a2 count=3317 built_routes=2909 withheld=324)"
- node scripts/retain-backend-build-receipt.mjs . -> "PASS: retained backend build receipt commit=f418dc75ce2062eb9be501090d73080e547003ac ... files=23366"
  (receipt under the worktree git dir; tree was dirty only by this change when run, tracked_diff_digest records that)
- node --test backend-build-artifact/catalogue/receipt tests -> "ℹ tests 21 / ℹ pass 21 / ℹ fail 0"
- check-backend-jest-mount-scope: "PASS: 6636 backend jest specs read only inside backend/ (INV-VERIFY-097)"
- check-portal-orphan-tests: "PASS: 6712 backend suites — 0 orphans"
- r122-verification-wiring.test.mjs: "ℹ pass 48 / ℹ fail 0"
- gitleaks: "no leaks found"
- prettier --check fails on both changed .mjs files, and also on their HEAD versions (pre-existing style); not reformatted
  per the rule against formatting existing files. eslint has no config that loads for scripts/*.mjs ("Oops! Something went wrong").
- Not run: tsc/portal typecheck (no backend src or portal change); gate [66] as a whole and gate [6] runner
  (run-gate-section-v1.py absent on this host).

## For the CTO (no new gate wired)
Gate [66] lines now: node_test_floor 'G2.2 removed duplicate orphan build bindings' scripts/backend-build-catalogue.test.mjs 12;
node_test_floor 'G2.2 retained build receipt' scripts/backend-build-receipt.test.mjs 2.
Proposed clause (INV-VERIFY-037 addition, applied): retained output is accepted only when its catalogue digest is that committed at HEAD.

## Row closing list
- Removed/duplicate/orphan failures in gate-66 proof set: MET (lines above; mutation runs above).
- Production build output + catalogue digest receipt bound to commit: MET for the script and its test (commit, head catalogue
  hash, artifact digest). 
- Receipt "retained for the candidate commit" in CI/merge flow: NOT_PROVEN. Nothing invokes the retention command after the
  production build; proposed: the merge bar runs `npm run build` then retain-backend-build-receipt.mjs on a clean tree and
  stores receipt.json with the merge receipt. Also NOT_PROVEN: dirty-tree receipts are not clean-commit provenance
  (tracked_diff_digest only records it); proposed: the merge-bar caller requires an empty-diff digest.
