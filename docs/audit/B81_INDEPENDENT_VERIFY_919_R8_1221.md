# B81 independent verification R8 — FIX, partial

Verdict: FIX. The exact-grantee no-effect proof remains absent: the journey
observes a teacher's self-capabilities while addressing a different tenant-less
grantee. A real seeded-administrator BFF login again identifies a different
subject and its capability read returns MFA_REQUIRED. That is a proof/content
failure, not a demonstrated grant-handler regression. The repaired backup proof
and root-layout gate now pass. This report is not acceptance, convergence,
release admission, deployment or a claim that all affected gates completed.

## Candidate and review boundary

Command `python3 -B docs/evidence/b81-r8-source-review.py`, exit 0:

    B81_R8_CANDIDATE head=92b5811cac6326d52e48f55aa3a38424bc59fbde base=e2e717ddeba53a419af68d88a2d973728ce6c23a
    B81_R8_DIFF changed_files=277 dev_commits_missing=0

`git diff --name-only origin/dev...HEAD` preceded `git diff origin/dev...HEAD`.
The latter acquired the full diff but the tool display truncated it. Separate
reads reviewed production backend changes, the release catalogue, portal
production changes, journey/seed helpers, gate wiring, manifests, owner-tool
changes, the complete assertion classification and mutation table, profile
changes, lifecycle re-pins and the preceding verifier report. The source review
script explicitly reports `exhaustive_semantic_review=false`; acquisition or
parsing is not an exhaustive independent semantic review of every historical
evidence, generated inventory and lockfile byte. That remaining review limit
also precludes ACCEPT.

The assigned task and unchanged verification contracts are the requirements.
The falsifiers are a missing subject-matched observation, a failed named check,
weakened dev obligation or unavailable current receipt. No owner decision,
policy, packet, baseline, production code or migration is changed by this audit.
The new read-only review script can be removed independently; recovery has no
database or live-system effect.

## Claims the builder and preceding reports require the diff to carry

| Claim to verify | Diff boundary and proof | Limit |
| --- | --- | --- |
| Capacity suite is literally wired into gate 71, all ten cases with status propagation | `scripts/ci-local-gates.sh`, `scripts/r122-verification-wiring.test.mjs`, capacity test | Component checks are not full gate 71 certification. |
| Historical assertions stay verbatim; typed current integration mocks contain no casts | Source-bound assertion inventory and refresh fixtures | Inventory is a review aid, not an independent semantic oracle. |
| No changed assertion obligation disappears silently | Complete 61-expression classification and companion corpus table | A classification requires reviewing its replacement; counts alone prove no semantics. |
| Account blocking has one frozen list and measured leaf bytes, not an expanded unmeasured allowance | Status readers, TCB membership/closure test and runtime digest sensitivity | A new measured digest does not authorize installation. |
| Twelve capability/scope-bound catalogue operations and three native reads are listed | Typed entries, capability-controller guard, row suites, native HTTP and omission census | Listing does not activate a signed release. |
| Academic bounds retain the written day and pass generated Prisma input validation | Date helpers, exact Date assertions, real-client closed-port oracle | No live database journey is certified. |
| Boarding counts actual departure; audit export requires explicit disclosure acknowledgement | Backend predicates and portal components/tests | No field-device/accessibility measurement is certified. |
| Invitation/MFA policy remains intact; pacing waits the full window on the same session | Local pacing helpers, helper suites and current-session mutation below | Local fixtures are not fresh retained staging-row observations. |
| Repeated full learner/operator journeys preserve retained rows | Historical capacity/pacing report | Those complete target journeys were not rerun here. |
| Refused platform issuance leaves its exact grantee's authority unchanged | Current source and BFF observation below | Still NOT_PROVEN; another principal's self-read is not target authority. |
| Canonical backend proof is reproducible on this candidate | Current-session canonical run/check only | Never substitute historical or focused test output for it. |
| Backup/restore cleanup repair works and tools/supabase root rows are closed | Independent owned-container backup run and complete gate 97 | Both reproduced below. |

Additional affected inputs include dependency compatibility, register-derived
profile counts, per-ID traceability, governance hash re-pins, source-inventory
citations and G3.4 census pins. Their component results do not certify full
all-gates parity, owner signature validity for changed packets, deployment,
production convergence, complete browser journeys or exact-grantee authority.

## Dev comparison

The new source-review command exits 0 and prints:

    B81_R8_BASELINE path=backend/release-catalogue-unmapped.baseline before=3083 after=3071 new_debt=0
    B81_R8_BASELINE path=scripts/tenancy-invariants-baseline.json before=207 after=161 new_debt=0
    B81_R8_GATE_FLOORS compared=213 lowered=0 removed=0 tightened=29

These claims cover two exact debt sets and the parsed literal Node floors, not
every numeric corpus. Changed census populations and the replacement of
role-label policy authority with current capability grants are named in the
diff. The unchanged unmeasured ceiling is not enlarged. No silent regression is
established by those comparisons; they are not a universal absence proof.

The assertion command `node scripts/b81-verdict-assertion-inventory.mjs --check`
exits 0:

    B81_ASSERTION_REVIEW_OK total=61 replaced by a stronger assertion=46; covered elsewhere=15; genuinely dropped=0
    B81_CURRENT_ASSERTIONS_OK total=2 suppressions=0 historical=61

`node --test --test-concurrency=1 docs/evidence/b81-assertion-refresh.check.mjs`
exits 0, `ℹ pass 8`, `ℹ fail 0`. This is batch 81; the file exists on this head,
so the batch-82-only instruction to skip an absent producer does not apply.

The tools review is now executable, not just recorded prose: gate 97 passes.
Its allowlist includes the CTO-reviewed tools row and the completed supabase
row. No root-layout detector exemption was added by this verifier.

## Current-session mutation

Temporarily change only `listASessionReadPause`'s last return from
`MAX_PAUSE_MS` to zero, as described in the diff's pacing evidence. Run:

    node --test --test-concurrency=1 apps/portal/e2e/throttle-pacing.check.ts

Expected exit 1, with the wrapper marker:

    ℹ pass 12
    ℹ fail 1
      0 !== 60000
    B81_R8_MUTATION exit=1

Restore the original return and run the same test, exit 0:

    ℹ pass 13
    ℹ fail 0
    B81_R8_RESTORED exit=0

`git diff --exit-code -- apps/portal/e2e/throttle-pacing.ts` also returns 0.
No server guard, rate policy, assertion or floor was edited for the mutation.
The mutation was restored before canonical verification started.

## Backup and layout reproduction

Command, exit 0:

    PATH=/opt/homebrew/opt/node@24/bin:/opt/homebrew/bin:$PATH TMPDIR=/Users/milton/.hermes/cache/scratch bash scripts/run-selfhost-backup-restore-proof.sh deploy/selfhost/tests/backup-restore.test.mjs

Result:

    # PASS Storage bind backup/restore: bytes matched
    # PASS Storage volume backup/restore: bytes+xattrs matched
    # pass 3
    # fail 0
    # skipped 0

The command owns its disposable database/container/storage resources; it does
not reset the shared Supabase stack. The diff removes duplicate filesystem
cleanup while retaining Docker cleanup assertions and all three cases.

Command, exit 0:

    PATH=/opt/homebrew/bin:$PATH python3 -B docs/evidence/b81-r6-selected-gates.py 97

Result:

    PASS (8/8, floor 8)
    PASS: repository root layout (70 tracked entries, all reviewed KEEP)
    B81_R6_GATE section=97 exit=0

## Authorized ordinary BFF observation, not a substituted proof

The explicitly authorized public staging CA was copied into the clone's ignored
certificate path. `node docs/evidence/b81-r7-subject-observation.mjs`, exit 1,
reads the expressly authorized seed credential file only in-process. It prints
no password, cookie or CSRF proof and sends no grant attempt:

    B81_R7_BFF_LOGIN principal=seeded-admin status=200
    B81_R7_BFF_STATUS principal=seeded-admin status=200
    B81_R7_AUTHORITY_OBSERVATION subject=5e1f000d-0000-4000-8000-000000000002 target=5e1f000d-0000-4000-8000-00000000000b subject_match=false status=403
    B81_R7_EXACT_GRANTEE_PROOF NOT_PROVEN seeded-admin self-read cannot observe the dedicated tenant-less grantee; no grant attempt sent

Actual body from that command (not an authorized target body or a before/after
pair):

    {"success":false,"data":null,"error":{"code":"MFA_REQUIRED","message":"Your school requires two-step sign-in. Enter a code from your authenticator app to continue.","message_key":"error.unregistered","correlation_id":"b8d99423-23ba-4934-9b1a-cb5fa4f96387","envelope_version":1,"retryable":false,"retryability":"never","reconciliation":"read_status_by_intent","client_transition":"unavailable","request_id":"b8d99423-23ba-4934-9b1a-cb5fa4f96387"},"meta":{"timestamp":"2026-12-21T14:30:24.447Z","path":"/api/v1/me/capabilities","method":"GET"}}

The source-review command binds GET `/api/v1/me/capabilities` to
`backend/src/ux-journeys/ux-journeys-capabilities.controller.ts` and the platform
POST to `backend/src/auth/role-grants/role-grants.controller.ts`. It prints:

    B81_R8_FINDING exact_grantee_observation=missing observer=teacherPage target=PLATFORM_GRANTEE route=/api/v1/me/capabilities self_read=true

`list-a-learners.spec.ts` passes `teacherPage` as observer and
`PLATFORM_GRANTEE` as target; the helper reads the observer's `/me` projection.
The seed says the dedicated principal never signs in and its random password is
not exported. Completing the school administrator's MFA would not turn that
administrator into this grantee. No account reset, authority-row edit, target
substitution or refused grant mutation was used to manufacture evidence.

## Bounded checks

All results below are current-session execution, not inherited receipts.
Jest uses at most three workers (canonical two), Vitest three, helper Node tests
one and Playwright at most two.

| Command | Exit / result |
| --- | --- |
| `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline` | 0; `Done in 1m 35.7s` |
| `python3 -B docs/evidence/b81-r6-focused-checks.py backend-root-eslint portal-root-eslint e2e-root-eslint portal-unit journey-helpers e2e-types backend-types` | 0; each child exit=0; portal `Tests  18 passed (18)`; helper `ℹ pass 91`; both typechecks exit=0 |
| `PATH=/opt/homebrew/bin:$PATH python3 -B docs/evidence/b81-r7-extra-checks.py changed-backend identity-portal g34-pglite journey-parser blueprint-catalogue` | 0; backend `Test Suites: 69 passed, 69 total`, `Tests:       2155 passed, 2155 total`; identity `Tests  19 passed (19)`; PGlite `ℹ pass 310`; parser `Ran 6 tests in 0.009s`; blueprint `Ran 2 tests in 2.042s` |
| `PATH=/opt/homebrew/bin:$PATH python3 -B docs/evidence/b81-r7-extra-checks.py changed-node-local changed-scripts-eslint` | 1; Node `ℹ tests 238`, `ℹ pass 234`, `ℹ fail 3`, `ℹ skipped 1`; changed scripts lint child exit=0 |

The changed-Node selector correctly excludes the credential-dependent invitation
staging proof. It runs backup tests bare, causing a skip for the database case;
the owned backup command above separately executes all three, with zero skips.
It also ran the built-artifact HTTP census before a fresh build. The source
requires building first (`scripts/release-artifact-http-census.test.mjs:5`). Its
three failures show old compiled populations, not an assertion to relax:

    2771 !== 2756
    134 !== 151

The compiled startup reported `release catalogue total: 136 bindings, 136 entries`.
A fresh build and standalone census retry resolved those failures. Command,
exit 0:

    NODE_OPTIONS=--max-old-space-size=8192 pnpm --filter backend build && node --test --test-concurrency=1 scripts/release-artifact-http-census.test.mjs

Result: `G5.5 typed answers: 503 RELEASE_AUTHORITY_UNAVAILABLE x151`, `ℹ pass 5`,
`ℹ fail 0`, `ℹ skipped 0`. This is the documented prerequisite correction,
not a branch fix. No census pin, assertion, floor or production source changed.

The full selected trailing batch exits 0:

    PATH=/opt/homebrew/bin:$PATH NODE_OPTIONS=--max-old-space-size=8192 python3 -B docs/evidence/b81-r6-selected-gates.py 85 87 88 86 89 90 91 92 93 94 95 96 99

Every listed section prints `B81_R6_GATE section=<label> exit=0`; each section's
original floor is retained. Final line: `B81_R6_GATE section=99 exit=0`.
Gate 94 says `mutation score: no allowlisted file changed`, not a new Stryker
score. Gate 99 says `security inventories: current`.

## Remaining results and attribution

Full package backend lint completed with exit 0:

    PATH=/opt/homebrew/bin:$PATH NODE_OPTIONS=--max-old-space-size=8192 pnpm --filter backend run lint:ci

The standalone full gate 84 also completed with exit 0:

    PATH=/opt/homebrew/bin:$PATH NODE_OPTIONS=--max-old-space-size=8192 python3 -B docs/evidence/b81-r6-selected-gates.py 84

Final output: `PASS: 7009 backend jest specs read only inside backend/ (INV-VERIFY-097)`
and `B81_R6_GATE section=84 exit=0`. Its complete section includes the original
repo-contract floor and subsequent focused checks, not only mount freshness.

The other selected batch completed sections 1, 2, 3, 5, 5a, 7, 7b, 7c, 9, 11,
24, 30, 33, 34, 34b, 36, 37, 39, 41, 42, 44, 78 and 57, with an individual
`B81_R6_GATE section=<label> exit=0` for each. In particular gate 57 now prints
`PASS: 31 maintenance/proposal paths are registered and shrink-only` and
`B81_R6_GATE section=57 exit=0`. That batch also selects gate 84; its separate
completion belongs to the final session output, not a presumed second pass.

First canonical command, exit 1:

    JEST_MAX_WORKERS=2 NODE_OPTIONS=--max-old-space-size=8192 node scripts/canonical-backend-verification.mjs run

It ended with:

    Jest: Coverage for statements (98.99%) does not meet "global" threshold (99%)
    Test Suites: 2 failed, 7007 passed, 7009 total
    Tests:       74775 passed, 74775 total
    FAIL: backend Docker test exited 1

The failed suites are `finance/mobile-money-settlement.queries.spec.ts` and
`tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts`; both report worker termination
with `signal=SIGKILL, exitCode=null`, not a mismatched assertion. This is a
runner-resource red with incomplete coverage, not a demonstrated content
regression or a passing canonical run. The first log is retained ignored at
`docs/evidence/b81-r8-canonical-first.log`. Immediate canonical `check` exited 1
with `FAIL: cannot read canonical backend receipt` and ENOENT for `backend.json`.
No failing run was converted into a receipt. A retry is permitted only as a
new actual run, retaining the same floors, two workers and the smaller heap;
its result and immediate check belong to the final session report.

A diagnostic host run of the two killed suites (not canonical evidence) used
`NODE_OPTIONS=--max-old-space-size=8192 pnpm --filter backend exec jest --runTestsByPath src/finance/mobile-money-settlement.queries.spec.ts src/tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts --maxWorkers=2 --silent`.
The foreground tool stopped it at 300 seconds, exit 124:
`[Command timed out after 300s]`. No pass is inferred from absent output.
The changed-backend battery above already passed the changed effect-fence suite;
that does not replace the failed canonical run. The finance query spec has no
diff from origin/dev. `node scripts/check-lock-release-age.mjs --selftest`
also ran here and printed `PASS: lock release-age selftest (4 cases)`, exit 0.

Branch proof/content bucket: subject-matched exact-grantee no-effect observation
is absent; historical complete staging journeys have no fresh rerun; exhaustive
whole-diff semantic review and full affected-gate completion are not certified.

Environment/invocation bucket: canonical worker SIGKILLs and incomplete
coverage; the initial standalone artifact census read inherited stale compiled
output because its fresh-build prerequisite was not run first (resolved by the
fresh build and 5/5 retry). Initial status contained untracked `w-devtip/`;
later status no longer did. This verifier neither removed nor hid that path,
and gate 57 actually passes, so the prior round's nested-checkout red is not
carried forward as a current failure.

Safety boundary, not an environment failure or a passing gate: gate 98's
provider-limiter bypass reproduction is not executed. Its ordinary defensive
unit components do not substitute for certification of the full section. No
before/after live grant claim is made. No whole local-gates script, migration
apply, shared-stack reset, hosted provider operation or owner signature occurs.

An audit-only commit changes HEAD and therefore invalidates any earlier
candidate-bound canonical receipt; a subsequent check must not be represented
as CURRENT unless it actually succeeds on that exact committed head. No receipt
or lifecycle state is manually rebound by this verifier.
