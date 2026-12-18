# Seed invitation-bound elevation regression

Scope: repair the staging seed against existing INV-SEC-268. No backend contract,
DTO, catalogue, migration, release authority or live environment is changed.
Staging B is deliberately not exercised here; its rebuild belongs to the owner.

## Contract and implementation

The authoritative verifier is
`backend/src/auth/web-credentials/invitation-elevation.helper.ts`, specifically
`consumeInvitationElevation`. Its exact ordered JSON derivation is:

- operation: `identity.platform_administrator.invitation_issue`
- purpose: `PLATFORM_ROLE_GRANT`
- `idempotency_key`: `sha256:` plus SHA-256 of JSON `[operation, body.intent_id]`
- `evidence_digest`: `sha256:` plus SHA-256 of JSON with keys in this order:
  `operation`, `tenant_id`, `intent_id`, `leaf_school_id`, `contact_email`.
- Tenant comes from the route; the remaining values are the exact invitation
  body values, without normalization, sorting, added fields or defaults.
- Elevation also sends `bound_operation`, current password, factor reference
  and a fresh TOTP. The existing seed clock advances before each ceremony.
- `SessionElevationStore.consumeInvitation` atomically consumes/revokes a
  matching unconsumed grant before effects. It requires the current session
  generation and active factor/version, no revocation, grant time no later
  than now and strictly less than 15 minutes old, and expiry strictly after
  now. The verifier also rechecks the live platform operator grant.
- Every invitation and every retry therefore needs its own ceremony.

The shared onboarding step now derives binding from the same body it sends,
then obtains the elevation before sending the invitation. The seed passes its
actual elevation transport into that step; the former one-time unbound call
is removed. The practice driver's prior derivation agreed with the server;
it delegates to the shared step now instead of maintaining a duplicate formula.

Sweep: rehearsal supplies the bound elevation callback to the publication
driver. `apps/portal/e2e/list-p3-bff.ts` elevates `ROLE_GRANT` for the distinct
guardian invitation journey, not platform administrator invitations. Searches
of scripts and portal e2e found no additional platform-administrator invitation
client needing repair. No out-of-lane client repair was identified.

## Handoff and equivalence

New test: `deploy/selfhost/tests/seed-bound-invitation.test.mjs` (4 tests).
Gate [71] names its literal path and floor 4. Its actual node_test_floor
invocation was exercised independently, without running the full gate script:

    node_test_floor 'seed invitation step-up matches server (INV-SEC-268)' deploy/selfhost/tests/seed-bound-invitation.test.mjs 4
    PASS (4/4, floor 4)

The transport stub executes the actual seed elevation function, actual seed
invitation function and actual seed two-invitation orchestration through a VM
seam, without bootstrap, credential-file reads or SQL. Real shared onboarding
runs invite, setup and fresh-session status. It asserts exact elevation wire
bodies, two distinct binding pairs, consecutive fresh TOTP steps and no extra
unbound ceremony. Equivalence invokes the server's own consume helper after
real BFF intake and captures the binding at its consume boundary; it does not
substitute another reference hash implementation.

## Mutation

Temporarily reinstated the old unbound elevation after operator enrollment,
and replaced the per-invitation callback with a no-op. Ran:

    node --test deploy/selfhost/tests/seed-bound-invitation.test.mjs
    ℹ tests 4
    ℹ pass 3
    ℹ fail 1

The failure's actual sequence was:
`[ 'elevate', 'administrator-invitations', 'administrator-invitations' ]`;
the assertion requires an elevation immediately before each invitation.
Restored the implementation and ran the same command:

    ℹ tests 4
    ℹ pass 4
    ℹ fail 0

## Focused verification

    node --test --test-concurrency=2 deploy/selfhost/tests/seed-bound-invitation.test.mjs deploy/selfhost/tests/first-school-onboarding.test.mjs deploy/selfhost/tests/publication-driver.test.mjs deploy/selfhost/tests/web-session-client.test.mjs
    ℹ tests 31
    ℹ pass 31
    ℹ fail 0

    backend/node_modules/.bin/eslint --config deploy/selfhost/eslint.config.mjs --max-warnings 0 deploy/selfhost/seed/e2e-principals.mjs deploy/selfhost/seed/first-school-onboarding.mjs deploy/selfhost/practice/publication-driver.mjs deploy/selfhost/tests/first-school-onboarding.test.mjs deploy/selfhost/tests/seed-bound-invitation.test.mjs
    PASS eslint: five changed JavaScript files checked with zero warnings

The earlier pnpm-filtered eslint command ignored files outside its cwd; it is
not acceptance evidence. The root-cwd zero-warning invocation above is.

    node scripts/check-backend-jest-mount-scope.mjs
    PASS: 6994 backend jest specs read only inside backend/ (INV-VERIFY-097)

    node scripts/check-tenancy-invariants.mjs --selftest
    selftest OK: 38 probe and ratchet cases hold

    node scripts/check-tenancy-invariants.mjs
    tenancy invariants: 529 findings (TENANCY-001=522, TENANCY-002=7); 207 current / 207 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9270 tenant-scoped calls scanned

    node scripts/security-inventories.mjs --check
    security inventories: current

    nice -n 10 python3 scripts/test_brightpath_semgrep_rules.py
    PASS: Semgrep rule behavior + 57 live mutation proofs (receiver alias, cross-surface parseFloat, calendar-day exclusion, service-layer IDOR, raw-SQL injection sinks; INV-CONC-037 void-function $queryRaw)

    nice -n 10 pnpm --filter backend exec jest -c jest.repo-contract.config.js --maxWorkers=3 src/common/canonical-controls-fr-011-fr-014.repo-contract.test.ts src/common/graph-department-acceptance-fr006.repo-contract.test.ts
    Tests:       4 passed, 4 total

`bash -n scripts/ci-local-gates.sh` and `git diff --check` also exited zero.
Dependencies were synchronized with
`CI=true pnpm install --frozen-lockfile --prefer-offline` before tests.
Memory guards returned OK before heavy verification.

## Tests naming the changed gate script

Each command below used the prefix
`export TMPDIR=/Users/milton/.hermes/cache/scratch; nice -n 10 node --test `.
They were run with at most two test-file processes concurrently. Each exited
zero; these are the measured pass totals and verbatim final output lines:

| File | Pass output | Last line |
| --- | --- | --- |
| scripts/test-edge-functions.test.mjs | ℹ pass 8 | ℹ duration_ms 795.200041 |
| scripts/ci-local-gates-receipt.test.mjs | ℹ pass 8 | ℹ duration_ms 3346.702667 |
| scripts/backend-build-receipt.test.mjs | ℹ pass 27 | ℹ duration_ms 8641.586708 |
| scripts/check-spec-traceability-duplicate-gates.test.mjs | ℹ pass 2 | ℹ duration_ms 4185.149083 |
| scripts/r122-verification-wiring.test.mjs | ℹ pass 58 | ℹ duration_ms 1359.000541 |
| scripts/check-pr-spec-contract.test.mjs | ℹ pass 105 | ℹ duration_ms 11965.225791 |
| scripts/quick-verify.test.mjs | ℹ pass 3 | ℹ duration_ms 89.384792 |
| scripts/g62-flutter-workflow.test.mjs | ℹ pass 1 | ℹ duration_ms 14233.632583 |
| scripts/loop-graph/graph.test.mjs | ℹ pass 27 | ℹ duration_ms 488.541125 |
| scripts/feature-80-fr-012-container-iac-scan.test.mjs | ℹ pass 20 | ℹ duration_ms 3131.508833 |
| scripts/runtime-toolchain.test.mjs | ℹ pass 19 | ℹ duration_ms 131.143041 |
| scripts/portal-shard-runner.test.mjs | ℹ pass 4 | ℹ duration_ms 926.138333 |
| scripts/checker-removal-wiring.test.mjs | ℹ pass 45 | ℹ duration_ms 35083.471792 |
| scripts/backend-build-artifact.test.mjs | ℹ pass 8 | ℹ duration_ms 138.119625 |
| scripts/portal-vercel-routing.test.mjs | ℹ pass 9 | ℹ duration_ms 1017.077333 |
| scripts/script-tests-registered.test.mjs | ℹ pass 10 | ℹ duration_ms 100.013667 |

The initial combined run reached its 600-second command timeout with
`scripts/masterpiece/run-round.test.mjs` unfinished. That run is not a passing
claim. The standalone rerun completed successfully (no test or timeout setting
was changed):

    export TMPDIR=/Users/milton/.hermes/cache/scratch; nice -n 10 node --test --test-reporter=tap scripts/masterpiece/run-round.test.mjs
    # tests 54
    # pass 54
    # fail 0
    # cancelled 0
    # duration_ms 1004028.455458

An optional duplicate base run of this same suite was started while the
worktree rerun was pending. After the worktree's 54-test pass, only its recorded
base-probe PID 38434 was stopped with `kill -TERM 38434`. Its interrupted
output is not an acceptance claim or evidence of an inherited test defect.
`ps -o pid,ppid,etime,comm -p 38434,38501` subsequently showed only its header:
neither the duplicate runner nor its recorded test child remained.

## Inherited traceability red (not an acceptance pass)

The additional `node scripts/check-spec-traceability.mjs` check exited 1 with:

    INV-SEC-087 cites docs/ops/LOCAL_ACTIONS_RUNNER.md, but Markdown is not a mechanical check or a wired PROCESS control.

The same command against a `git archive c658b4e071` scratch tree (with the
installed node_modules linked and environment files excluded) exited 1 with
the exact same line. Scratch tree:
`/Users/milton/.hermes/cache/scratch/seed-traceability-base.xnMRzr`.

`git diff --quiet c658b4e071 -- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md docs/ops/LOCAL_ACTIONS_RUNNER.md scripts/check-spec-traceability.mjs`
exited zero, followed by this output:

    UNCHANGED versus c658b4e071: INV-SEC-087 spec, runner documentation and traceability checker

The spec/documentation repair is outside this job's lanes and is left to its
owner. This is an inherited failure, excluded from this change's pass claims.
