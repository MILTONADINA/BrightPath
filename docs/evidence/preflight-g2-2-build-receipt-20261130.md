# G2.2 production-build retention

Status: PROPOSED: awaiting CTO review.
Verdict: PARTIAL pending CTO review and the INV-AUTHZ-028 runtime-envelope boundary; engineering build/fixture proofs pass. This is not profile activation, candidate selection or release approval.

## Requirement and gap

PREFLIGHT_CHECKLIST.md:57–58:
> The production build fails on missing/duplicate/orphan operations and
> emits a content-addressed artifact/operation catalogue.

The G2.2 record in w-int-b45-1130/docs/evidence/preflight-v1-rows-20261130.json:246–259 requested retained exact production output and catalogue digest bound to a commit, plus removed/duplicate/orphan failures in gate 66. Existing duplicate/orphan fixtures checked diagnostic strings but did not explicitly assert unsuccessful verification and absent receipt. The removed-built-route case was not separately exercised.

## Implementation

- scripts/retain-backend-build-receipt.mjs:9: resolves HEAD and the worktree git directory, hashes every emitted file, copies exact dist bytes, retains catalogue content/file digests and counts in backend-build-receipt/receipt.json. Existing receipts cannot be overwritten. It records tracked differences separately; a dirty-tree receipt is not clean-commit provenance. Invoke only after the production build succeeds. It does not itself certify arbitrary dist bytes as a successful build.
- scripts/backend-build-catalogue.test.mjs:113,138,159: orphan, duplicate binding, and removed built route explicitly fail verification and produce no successful receipt. Existing missing-catalogue-route proof remains at :103. These are defect fixtures against the real verifier, not CTO guard-removal mutation proofs.
- scripts/backend-build-receipt.test.mjs:10: runs the retention executable in a git fixture, checks HEAD, counts, recomputed hashes and copied bytes, then changes dist and confirms retained bytes remain unchanged.
- scripts/ci-local-gates.sh:2182: adds catalogue tests (floor 12) and retained-receipt test (floor 1) to gate 66.
- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:11093: binds those proofs to existing INV-VERIFY-037. INV-AUTHZ-028:3903–3913 still prohibits claiming Gate 2 release admission before the full envelope has independent evidence.

## Execution evidence

Row command, from root:
PYTHONDONTWRITEBYTECODE=1 python3 "$HOME/Library/Application Support/BrightPath/tools/merge/run-gate-section-v1.py" "$PWD" 6
Result: gate6_exit=0. Its build, catalogue and artifact proofs passed; no Docker was used.

Gate 66, same runner with argument 66:
PASS (80 tests, floor 80)
PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)
PASS (12/12, floor 12)
PASS (1/1, floor 1)
gate66_exit=0

node --test scripts/backend-build-artifact.test.mjs scripts/backend-build-catalogue.test.mjs scripts/backend-build-receipt.test.mjs:
ℹ tests 20
ℹ pass 20
ℹ fail 0
node_tests_exit=0
The :113/:138/:159 rejection assertions and receipt :10 assertions are included in these totals.

DOTENV_CONFIG_PATH=/dev/null NODE_OPTIONS=--max-old-space-size=8192 npx --prefix backend prisma generate --config backend/prisma.config.ts:
prisma_exit=0
The null dotenv path avoids application credentials.

From backend, npx tsc -p tsconfig.build.json --noEmit initially failed:
FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
 typecheck_exit=134
Retry with NODE_OPTIONS=--max-old-space-size=8192:
typecheck_retry_exit=0

From backend, npx jest --runInBand --testPathPatterns '(census|openapi|contract|ratchet|invariant|projection|conformance|catalogue|scope-matrix|inventory)[^/]*\.spec\.ts$':
Test Suites: 183 passed, 183 total
Tests:       1998 passed, 1998 total
jest_exit=0
No backend src folders changed, so no separate touched-folder Jest selection applies.

Root checks:
node scripts/check-release-catalogue.mjs: release_exit=0
node scripts/check-tenancy-invariants.mjs: tenancy_exit=0
python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .: ledger_exit=0
node scripts/check-cross-surface-source-proofs.mjs: source_proofs_exit=0
node scripts/check-spec-traceability.mjs (after clause update): traceability_exit=0
SCAN_ROOT=backend/src TEST_SUFFIXES=.spec.ts LABEL=backend EXCLUDE_CATCH_SWALLOW=1 BASELINE_FILE=backend/.vacuous-test-baseline MIN_FILES=1300 MIN_BLOCKS=19000 sh scripts/portal-vacuous-test-ratchet.sh:
backend vacuous tests: 27 (baseline 27) over 54225 tests in 6577 files
vacuous_exit=0

Lint remains unavailable for root mjs files using repository configurations:
ESLint couldn't find an eslint.config.(js|mjs|cjs) file.
eslint_exit=2
Retry with --config backend/eslint.config.mjs failed because each root script "was not found by the project service" (eslint_config_exit=1). No configuration, suppression or baseline was weakened to force green. Node syntax checks pass (receipt_syntax_exit=0, receipt_test_syntax_exit=0). This lint applicability gap is retained, not represented as lint success.

## Retained artifact location and use

The final handoff command builds at the single delivery commit, then runs:
node scripts/retain-backend-build-receipt.mjs

Resolve its retained output with:
git rev-parse --git-path backend-build-receipt

receipt.json binds the exact commit, sorted path/file SHA-256 inventory digest, catalogue digest, catalogue-file SHA-256 and counts. dist/ is the exact copied production output, including operation-catalogue.build.json. The final production build stdout/stderr is retained beside it as production-build.log. The command log carries the actual receipt line and final commit, avoiding a self-referential commit hash in this checked-in proposal.

Remaining: CTO review; root-script lint configuration applicability; the independent runtime-envelope evidence required by INV-AUTHZ-028 before any Gate 2 release claim. No Docker, staging, device, signing or deployment evidence is fabricated. CTO guard-removal mutation proofs are not performed under this job's explicit prohibition.
