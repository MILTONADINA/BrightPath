# Local gates [24] [28] [30] [32] [70] [71] [84]: wiring evidence (2026-11-26/27)

Base: aaaea6e353 (dev). Clone: w-gate-j-wiring-1126. Local evidence only; this
is not a release or convergence claim. Each line was observed on the run named.

| Gate | Before (dev 059e361cdb run) | After (this branch) | Commit |
|---|---|---|---|
| [24] | lighthouse proof 12/13 | PASS (13/13, floor 13) | 06aa03dce9 |
| [28] | R122 wiring 45/46 | PASS (46/46, floor 43); canonical receipt check still needs the canonical Docker run | 6df3ffee02 |
| [30] | script-tests-registered 9/10 (4 orphans) | gate section fail=0; every run_proof of gate-integrity.yml (9) and workflow-guard-tests.yml (27) PASS | 76538620da |
| [71] | backup-restore unrun; env pass-through 3/5; release root 8/9 | gate section fail=0, backup-restore 1/1 via disposable container, regression.sh 50 passed | a1997f0bdf |
| [84] | repo-contract 65/66 (floor 77); 4 mount-scope escapes | repo-contract 100/101 (floor 101); 1 escape left | 50b90fa030 |
| [70] | roles static verification 229/231 | PASS (231/231, floor 225) | b89c2902f7 |
| [32] | assertion contract 8/9; full E2E 12 failed | assertion contract 9/9; full E2E not re-run | 3998c7bd37 |

## Migration floors ([28])

Portable selection of `scripts/run-migration-regression-gate.sh`, run with
`--test-concurrency=3`: 163 files, 156 portable, tests 831 / pass 831;
r124 finance 46/46; r124 school scope 5/5; 831 + 46 + 5 = 882. The real
PostgreSQL part of that runner was not run here.

## Playwright collection ([70])

`playwright test --list --reporter=json --workers=2` (default config), HEAD
versus this branch:

- List A enabled with dummy non-credential env: 260 tests both; every
  title+project identical except one per-run id stamp. Per file: academic 5 -> 0,
  learners 8 -> 13, attendance 5 -> 6, finance-reports 4 -> 3.
- No env: 140 tests both, identical titles.
- `tsc --noEmit -p apps/portal/tsconfig.e2e.json`: exit 0.

## Left open

- [84] `surface-repo-conformance.repo-contract.test.ts`: dart tree drift
  (reviewed sha256:7c138ae6..., observed sha256:2b548a96...) after the post-merge
  Dart SDK regeneration; the Dart SDK is left to PR #786 on dev. Not
  regenerated or re-pinned here.
- [84] `backend/src/release-authority/adr007-control-plane-race.integration.spec.ts`
  falls back to `join(__dirname, '../../../supabase/migrations')` when
  `MIGRATIONS_DIR` is unset (INV-VERIFY-097). Release-authority code was
  outside this change's authority.
- [32] full Chromium E2E: on the dev run, 12 tests (security.spec.ts XSS and
  enumeration, auth-password-signin, auth-recovery, multi-role-dashboard) failed.
  The security tests wait for the provider `/auth/v1/token` request, but the
  portal now signs in through the ADR-005 BFF (`POST <BFF session base>/login`,
  `apps/portal/src/lib/bff/bff-session-client.ts`). Not re-run or fixed here.
- [28] canonical backend receipt: stale, and refreshing it needs
  `node scripts/canonical-backend-verification.mjs run`, which this job did
  not run.
- `.github/scripts/test-workflow-supply-chain.py` is not in this tree, so it
  could not be run.
