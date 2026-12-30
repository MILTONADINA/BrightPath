# First-school signing pack — bounded round H, 2026-12-13

Status: PARTIAL — the bounded local repair and full post-repair migration gate
are complete. Owner-process prerequisites and integration-owned checks remain.
This is not production admission, onboarding, activation or release approval.

This continuation starts from `2a1e658e21` on
`feature/onboarding-signing-pack-20261213`. It follows the CTO's 07:35 bounded
instruction: identify the two portable failures, repair only this lane's stale
dependency, repeat the response-loss proof without editing it, and preserve the
owner-process and integration-owned boundaries. Earlier implementation and
coverage evidence remains historical in
[the preceding continuation](onboarding-signing-pack-20261213.md).

## Execution and retained evidence

All paths below named `RUN` expand to:

```text
/Users/milto/.hermes/cache/scratch/bp-onboarding-round-h.I6QGee
```

Dependencies were synchronized before tests with
`pnpm install --frozen-lockfile --prefer-offline`:

```text
Lockfile is up to date, resolution step is skipped
Already up to date
```

Heavy invocations ran after
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`
and under `nice -n 10`. Jest used at most three workers; portable migration
files used at most two concurrent workers. No whole backend suite or full CI
mirror ran. PostgreSQL containers were private `bp-job-*` fixtures, not the
shared Supabase stack.

Two first background invocations lost their shell-exported output-directory
variable and failed before launching a test:
`zsh:2: read-only file system: /migration-gate.log` and
`zsh:2: read-only file system: /bff-repeat-summary.log`. The successful launches
used explicit absolute paths; those invocation failures are not test results.

## The two portable failures were this lane's stale restore dependency

Command: `bash scripts/run-migration-regression-gate.sh`, with complete stdout
and stderr redirected to `RUN/migration-gate.log`. Exit: 1. Decisive lines:

```text
not ok 878 - every restore note in the repository passes the dependency check
not ok 879 - removing one revert-first entry from a real note is caught (R1)
FAIL: only 1291/1293 portable migration tests passed
FAIL: only 1342/1344 migration tests passed
```

Both failures are in the same file, not two different files:
`supabase/migrations/tests/restore_note_dependencies.test.mjs`. The assertions
identify the same missing dependency:

```text
R1 20261110124421_21_identity_relationships_invitations.sql: revert first 20261213090000_invitation_setup_claim_lineage (it depends on identity_invitations)
2 !== 1
```

A standalone pre-repair invocation,
`node --test --test-concurrency=1 supabase/migrations/tests/restore_note_dependencies.test.mjs`,
reproduced both failures in `RUN/restore-before.log`:

```text
ℹ pass 5
ℹ fail 2
ℹ duration_ms 15084.167583
```

The same command in a fresh detached worktree at the measured merge base
`7d73caf5db621dd6c09b7733eefbcae204bdb454`, after a frozen-lockfile install,
passed. That base lacks the new lineage migration. `RUN/restore-base.log`:

```text
ℹ pass 7
ℹ fail 0
ℹ duration_ms 12932.09825
```

This is therefore not inherited debt. The lineage migration adds a dependency on
`identity_invitations`; its creating migration's restore declaration omitted
that dependency. The mutation test consequently saw two problems instead of its
expected single deliberately removed dependency.

Repair command:
`node scripts/check-restore-note-dependencies.mjs --write --check`. The
repository's generator changed only the invitation restore declaration in
`scripts/migration-review-declarations.json`, appending
`20261213090000_invitation_setup_claim_lineage` to the existing revert-first
list. No existing migration SQL/comment, assertion, floor, ratchet, catalogue
entry or classification was edited.

```text
WROTE: revert-first lists regenerated in 1 notes
PASS: restore-note dependencies - 292 notes, 0 problems
```

The unchanged standalone test then passed, including its existing
missing-dependency mutation assertion. `RUN/restore-after.log`:

```text
ℹ pass 7
ℹ fail 0
ℹ duration_ms 12738.553167
```

The full post-repair invocation of
`bash scripts/run-migration-regression-gate.sh` exited 0. Its complete output is
in `RUN/migration-gate-after.log`, including the mandatory real-PostgreSQL leg,
its response-loss proof, and exact-container effect-fence cleanup:

```text
PG_FENCES_RESULT exit=0 passed=14 failed=0 total=14 skipped=0 todo=0
PG_FENCES_CLEANUP name=bp-job-pg-fences-690c1d23ba794fd3ba2347741f655db2 removed=true exit=0
PASS: durable BFF session PostgreSQL proof (40/40 tests, floor 32)
PASS: guarded-history PostgreSQL proof (241/241 tests, floor 241)
PASS: migration regressions (197 files, 1344/1344 portable/PGlite tests; real PostgreSQL separately floored)
```

The final line above is the command's actual last line. The effect-fence leg
also emitted this warning; passing exit/status assertions do not erase it:

```text
A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.
```

No teardown helper or witness was edited to obtain this result. The initial
1342/1344 red run is retained above, not relabelled as passing.

## Response-loss proof: three unchanged real-PostgreSQL repeats

The scratch driver `python3 RUN/repeat-bff-proof.py` creates one owned
loopback-only PostgreSQL 17 container, runs the entire unchanged
`src/auth/bff-session-store.integration.spec.ts` three times serially, preserves
Jest JSON and full logs, and removes its exact container with volumes. Each run
uses the runner's minimal environment, `MIGRATIONS_DIR`, and:

```sh
cd backend
nice -n 10 node node_modules/jest/bin/jest.js \
  --config ./test/jest-integration.json --maxWorkers=1 \
  --runTestsByPath src/auth/bff-session-store.integration.spec.ts \
  --colors=false --json --outputFile="$RUN/bff-repeat-N.json"
```

No test filter, timeout change, source edit or proxy replacement was used.
`RUN/bff-repeat-summary.log` records:

```text
BFF_REPEAT_RESULT run=1 exit=0 passed=40 failed=0 total=40 skipped=0 log=/Users/milto/.hermes/cache/scratch/bp-onboarding-round-h.I6QGee/bff-repeat-1.log
BFF_REPEAT_RESULT run=2 exit=0 passed=40 failed=0 total=40 skipped=0 log=/Users/milto/.hermes/cache/scratch/bp-onboarding-round-h.I6QGee/bff-repeat-2.log
BFF_REPEAT_RESULT run=3 exit=0 passed=40 failed=0 total=40 skipped=0 log=/Users/milto/.hermes/cache/scratch/bp-onboarding-round-h.I6QGee/bff-repeat-3.log
BFF_REPEAT_CLEANUP name=bp-job-onbpack-h-i6qgee container_and_volumes_removed=true absence_verified=true
```

The preceding continuation's `No witnessed committed PostgreSQL response loss`
was not reproduced in these three runs. This is three observed passes, not a
claim that a nondeterministic witness has been fixed or made deterministic.

## Integration-owned exclusions: measured, not repaired here

The exact paired backend command, run on the current head and detached merge
base, was:

```sh
pnpm --dir backend exec jest --runTestsByPath \
  src/common/graph-provider-custody-acceptance.spec.ts \
  src/common/feature-73-provider-custody-rows.spec.ts \
  src/release-authority/production-mode-admission-census.spec.ts \
  --maxWorkers=1 --colors=false
```

- Storage custody: both tests fail on both trees with `Expected: 3600` and
  `Received: 300`. A `git diff --exit-code 7d73caf5db HEAD` comparison covered
  both tests, `files-download.helper.ts`, `file-lifecycle-policy.helper.ts` and
  `storage/dto/create-signed-url.dto.ts`; output:
  `STORAGE_CUSTODY_BASE_IDENTICAL tests_and_ttl_policy=true`. These are
  inherited failures owned by `fb-canonical-mount-b76`.
- R122:
  `node --test --test-concurrency=1 scripts/r122-verification-wiring.test.mjs`
  fails identically on both trees. Each reports `ℹ pass 56`, `ℹ fail 2`,
  `AssertionError [ERR_ASSERTION]: Missing expected exception: flaky acceptance enabled should make the wiring proof fail`
  and `138 !== 135`. Last lines before diagnostics: `ℹ duration_ms 8538.557625`
  (current), `ℹ duration_ms 8752.743084` (base). The script was not edited. The
  CTO assigns its integration repair elsewhere.
- Production admission census: the base census passes; the current census fails
  with the `auth.bff.setup_complete` row absent from its committed matrix.
  Current aggregate: `Tests:       3 failed, 36 passed, 39 total`; base
  aggregate: `Tests:       2 failed, 37 passed, 39 total`. Do not call this a
  reproduced baseline failure. It remains an explicitly CTO-assigned integration
  exclusion (`fb-v3-human-admission` / `fb-canonical-mount-b76`), not permission
  to change the census or its classification in this lane.

Logs: `RUN/current-inherited.log`, `RUN/base-inherited.log`,
`RUN/current-r122.log`, `RUN/base-r122.log`. The detached base worktree was
removed after these comparisons: `BASE_WORKTREE_REMOVED=True`.

## Other checks actually rerun in this continuation

| Selection                                                                                                                                                                                       | Result                                                                                                                                                                                                             | Retained log / final line                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| `node --test --test-concurrency=1 scripts/sign-owner-receipt.test.mjs deploy/selfhost/tests/first-school-onboarding.test.mjs supabase/migrations/tests/invitation_setup_claim_lineage.test.mjs` | `ℹ pass 38`; `ℹ fail 0`                                                                                                                                                                                            | `RUN/focused-node.log`; `ℹ duration_ms 285842.911542`    |
| Seven focused backend onboarding/provider/reissue/registry/pre-principal suites, twice                                                                                                          | Each: `Test Suites: 7 passed, 7 total`; `Tests:       68 passed, 68 total`                                                                                                                                         | `RUN/focused-backend-1.log`, `RUN/focused-backend-2.log` |
| Named release-catalogue / G5.5 / response-projection / separation-of-duty selection                                                                                                             | `Test Suites: 30 passed, 30 total`; `Tests:       360 passed, 360 total`                                                                                                                                           | `RUN/catalogue-census.log`                               |
| Backend `tsc --noEmit --incremental false`, 16384 MB heap                                                                                                                                       | `ONBOARDING_BACKEND_TSC_PASS incremental=false`                                                                                                                                                                    | Session command output                                   |
| ESLint over the 30 backend TypeScript files changed from the merge base                                                                                                                         | `ONBOARDING_CHANGED_BACKEND_ESLINT_PASS files=30 warnings=0`                                                                                                                                                       | Session command output                                   |
| `node scripts/generate-operation-catalogue.mjs --check`                                                                                                                                         | `sha256:f5758be1dcc27609bbc0ca6d6f3ef41db06cd7c5d5d524528895f9916847e03c count=3321 unclassified=67 check`                                                                                                         | Session command output                                   |
| `node scripts/check-release-catalogue.mjs`                                                                                                                                                      | `release-catalogue: entries=148 failures=0 catalogue_unmapped_binding_total=3089 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)` | Session command output                                   |
| `node --test --test-concurrency=1 supabase/migrations/tests/preflight_g3_4_*.test.mjs`                                                                                                          | `G3.4 census: operations=148 tables=302 public_tables=1464 policy_absent=90`; `ℹ pass 305`; `ℹ fail 0`                                                                                                             | `RUN/g34.log`; `ℹ duration_ms 98545.619208`              |
| `node scripts/check-migration-rls.mjs`                                                                                                                                                          | `PASS: migration RLS lint — 1464 public tables in 730 migrations, 122 control-plane exemptions, 0 baselined violations`                                                                                            | Session command output                                   |
| Tenancy selftest / live checker                                                                                                                                                                 | `selftest OK: 38 probe and ratchet cases hold`; `207 current / 207 recorded identities`                                                                                                                            | Session command output                                   |
| `node scripts/security-inventories.mjs --check`                                                                                                                                                 | `security inventories: current`                                                                                                                                                                                    | Session command output                                   |
| `node scripts/check-spec-traceability.mjs`                                                                                                                                                      | `spec traceability: 507 clauses, 108 gates, 492 mechanical, 13 PROCESS, 0 UNENFORCED, 505 falsifiable / 0 not, 505 justified`; `PASS`                                                                              | Session command output                                   |

The additional repo-contract command,
`pnpm --dir backend exec jest -c jest.repo-contract.config.js --maxWorkers=1 --colors=false`,
returned `Test Suites: 83 passed, 83 total` and
`Tests:       476 passed, 476 total`. `RUN/repo-contract.log` ends with
`Ran all test suites.`; elapsed time was `Time:        916.465 s`.

`node scripts/check-migration-review.mjs` also exited 0. Its last line in
`RUN/migration-review.log` is:

```text
PASS: migration review - 953 reviewed tables, 0 baselined findings, 42 named FR-015 history debt tables, 17 pinned STATE classifications, 1 pinned reviewed dynamic blocks
```

The G3.4 148-operation / 302-table pin remains unchanged in this round. The
prior continuation already moved it for OWNER-INVITE-002 plus A5; no additional
catalogue entry or table is added here. No backend source statement/function is
added or modified by this round, so this declaration-only repair introduces no
changed source lines requiring a new module-coverage comparison. Historical
module coverage must not be represented as a fresh run in this continuation.

## Signing previews and owner-process prerequisites

Each preview was rerun with `python3 scripts/sign-owner-receipt.py ITEM show`:

```text
Already signed by the owner: docs/architecture/ADR/ADR-007-AMENDMENT-5-PRE-PRINCIPAL-FIRST-SCHOOL.draft.md: Status: ACCEPTED BY THE OWNER 2026-12-13 CST — SIGNED. Enabling any of its operations
Item: TRUST-R5 | Amendment 5 successor to TRUST-R4 (four named ids; activates nothing)
Signable now: yes
Item: OWNER-INVITE-002 | Exact platform administrator-invitation contract (not runtime activation)
Signable now: yes
Item: A5-MANIFEST | A5 publication manifest procedure ONLY (not an artifact or manifest signature)
Signable now: yes
Item: A5-ACTIVATION | A5 activation procedure ONLY (not target-specific live-activation approval)
Signable now: yes
Item: PROFILE-R2 | PROFILE-R2 owner-approval receipt (FIRST_SCHOOL_PORTAL_V1)
Signable now: NO:
  backend/src/release-catalogue/release-catalogue.entries.ts pinned 786b8d77d5ac now 54a6e11065ea
  section 8 still lists 8 open items (1, 2, 3, 4, 5, 6, 7, 8) before signature
SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network
```

PROFILE-R2's section 8 remains unchanged. Its prerequisites are owner/process
work, not a reason to edit or sign the receipt in this lane:

1. Bind the row-50/51/55 and new-control classifications into per-ID/profile
   traceability; resolve D1-D3 with competent owner receipts.
2. Supply rows 16/17 AC-005 and AC-006 evidence and durable receipts; retain
   canonical PENDING until then.
3. Implement the shared versioned enrolment/status default, reconcile the
   admissions-only conflict, and independently reclassify the rejected parent.
4. Verify learner-only and sibling batch boundaries and excluded effects; retain
   the duplicate-rule, date/replay and LB-08 data-class constraints.
5. Verify row-9 staff-exit scope, reason, audit and surviving sibling-school
   grants without asserting unconditional session termination.
6. Complete BP-RECON-001's requirement/AC review, exact admission tuples and
   response/key/mutation evidence, including G-3/G-4 allocation.
7. Obtain competent signatures for the recommended owner answers, preserve the
   answered LB-08 provenance, recompute the answer-sheet/receipt bindings after
   approved edits, and obtain independent delta review and reconciliation.
8. Carry the exact reviewed packet through canonical integration; verify final
   section-5 digests, the R1 erratum and ratification choices, then obtain the
   owner's own signed commit.

The exact signing order, separate runtime artifact/manifest signatures,
target-specific activation receipt and disabled-operation list remain in
[the owner signing sheet](../product/receipts/OWNER-SIGNING-SHEET-20261213.md).
No agent signing, live activation or production onboarding result is claimed.
