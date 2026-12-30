# B81 independent verification R7 — FIX, partial

Verdict: FIX. The platform-grant no-effect proof still observes the wrong
principal. A real local BFF sign-in confirms that the seeded administrator is
not the dedicated tenant-less grantee; its capability read additionally requires
MFA. This is not a grant-handler regression finding. The canonical backend run
also did not produce a receipt: two workers were killed and incomplete statement
coverage fell below the unchanged floor. An inherited gate [71] backup-proof
cleanup defect was independently reproduced and repaired without deleting an
assertion or changing a floor. No release, owner admission or live-grant proof
is claimed.

## Candidate, requirements and review limits

The initial candidate is `89c35ac741deb7586f406cb0a319d74610c96674`, against
`origin/dev` at `e2e717ddeba53a419af68d88a2d973728ce6c23a`. Commands
`git diff --name-only origin/dev...HEAD`, then `git diff origin/dev...HEAD`,
preceded targeted production, gate, assertion, catalogue, manifest, profile and
fixture review. `git rev-list --count HEAD..origin/dev` returned `0`.
The full diff command acquired 272 changed files; its large output was truncated
in the tool display. Targeted source hunks, the complete assertion classification
and the prior reports were read separately. Acquisition is not a claim of
exhaustive semantic review of every historical evidence JSON byte.

The acceptance contract is the assigned independent-verifier task, the unchanged
verification floors and `docs/audit/VERIFICATION.md`. A mismatched observer, a
failing named check or a missing current receipt falsifies acceptance. This audit
changes no authority vocabulary, owner-bound packet, lifecycle state, debt
baseline or activation decision. Recovery for the test repair is to revert only
the backup test change; no database migration or live rollback is involved.

### Claims the builder/recent reports require the diff to carry

| Claim | Source/evidence inspected | Boundary not established by it |
| --- | --- | --- |
| Capacity suite is actually wired into [71], with ten cases and checked status | Literal discovery entry and `node_test_floor` call in `scripts/ci-local-gates.sh`; three wiring regressions in `scripts/r122-verification-wiring.test.mjs`; changed Node battery | Full [71] originally failed on the unrelated inherited cleanup defect below. |
| Historical assertions remain verbatim; current typed integration mocks have no casts | `node scripts/b81-verdict-assertion-inventory.mjs --check`, exit 0: `B81_CURRENT_ASSERTIONS_OK total=2 suppressions=0 historical=61`; refresh fixtures: `ℹ pass 8` | This validates two tagged current replacements, not an absence-of-casts claim over the entire repository. |
| Removed/changed assertions have replacement coverage, not silently lost obligations | Full classification and companion review; exact date equalities, tenant/recipient predicates, catalogue-row transitions and write/read effect splits inspected; `B81_ASSERTION_REVIEW_OK total=61 replaced by a stronger assertion=46; covered elsewhere=15; genuinely dropped=0` | The inventory is a source-bound review aid, not an independent semantic oracle. |
| Account-state blocking uses one measured leaf; no unmeasured ceiling increase | Changed status readers, fence membership, runtime frozen-list and byte-measurement test; named backend battery | A changed measured digest still requires normal owner admission for installation. |
| Catalogue adds twelve capability/scope-bound operations and three native attendance reads | Typed entries, controller guard change, native set, row suites and production omission census | Listing is not signed activation or target deployment evidence. |
| Calendar writes satisfy Prisma DateTime validation while retaining the written day | Changed helpers and real generated-client closed-port oracle; changed backend suites | This is not a live database write/read journey. |
| Boarding counts departure, not permission; exports require an explicit disclosure acknowledgement | Changed production predicates, portal components and named unit suites | No device/accessibility field measurement or live export is certified. |
| Invitation/MFA policies remain unchanged; pacing waits full windows on the same session | Changed local helper battery, `ℹ pass 91`; current-session pacing mutation below | Local helper fixtures are not retained staging-row observations. |
| Three complete 21/21 learner/operator runs and preserved retained rows | Historical `B81_CAPACITY_PACING_R2_1220.md` only | Not rerun here; the report is not fresh target evidence. |
| Refused platform issuance changes no authority of its exact grantee | Source inspection and the real BFF observation below | Still NOT_PROVEN: teacher/admin self-authority is not target authority. |
| Complete canonical backend coverage | Actual canonical run below | Failed; no passing receipt or substituted host result is claimed. |

Additional diff inputs reviewed include dependency override compatibility,
register-derived profile counts and generated traceability, governance checker
selftests, security-inventory line updates, bootstrap/owner-signature test
hermeticity and the changed G3.4 census. Their named component checks do not
establish all affected-gate completion, owner signature validity for a new
artifact, deployment or production convergence.

## Current-session mutation proof

Only `listASessionReadPause`'s final harness return was temporarily changed from
`MAX_PAUSE_MS` to zero, exactly as the diff's retained pacing evidence describes.
No policy value or assertion changed. Command:

    node --test --test-concurrency=1 apps/portal/e2e/throttle-pacing.check.ts

Expected mutation exit 1:

    ℹ pass 12
    ℹ fail 1
      0 !== 60000

After restoring the original return, the same test command exited 0:

    ℹ pass 13
    ℹ fail 0

`git diff --exit-code -- apps/portal/e2e/throttle-pacing.ts` also exited 0.
This mutation was completed before canonical verification started.

## Reproduced inherited [71] cleanup defect and repair

Original full [71] command:

    PATH=/opt/homebrew/bin:$PATH python3 -B docs/evidence/b81-r6-selected-gates.py 71

Exit 1:

    FAIL: self-host backup/restore proof (exit 1, 1/3, floor 3):
    B81_R6_GATE section=71 exit=1

The two Storage cases completed their byte/xattr checks, but their after hooks
attempted to remove directories already removed by the ownership helper:

    error: "ENOENT: no such file or directory, rmdir '/var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/bp-job-storage-proof-6YmHos'"

`git diff --exit-code origin/dev HEAD -- deploy/selfhost/tests/backup-restore.test.mjs scripts/test-temp-root.mjs scripts/run-selfhost-backup-restore-proof.sh`
followed by the status marker printed `BACKUP_PROOF_SOURCE_COMPARISON exit=0`.
The defect was therefore already present on dev, not introduced by this head.
A standalone retry using installed Node 24.23.0 and the session scratch directory
again returned `# pass 1`, `# fail 2`, exit 1. This is not merely a Node 26 or
system temporary-directory explanation.

Root cause: `scripts/test-temp-root.mjs` registers directory ownership/removal
and asserts absence in its after hook. The backup test registered a later after
hook that repeated file/directory removal with non-idempotent `rmdirSync`.
The repair leaves the Docker-container/volume assertions in that hook and lets
the existing ownership helper perform and verify directory cleanup once. A
sibling search found the other self-host `rmdirSync` calls in test bodies rather
than this duplicate-after-hook shape. No assertion or case was removed.

Repaired command, exit 0:

    PATH=/opt/homebrew/opt/node@24/bin:$PATH TMPDIR=/Users/milton/.hermes/cache/scratch bash scripts/run-selfhost-backup-restore-proof.sh deploy/selfhost/tests/backup-restore.test.mjs

    # pass 3
    # fail 0
    B81_R7_BACKUP_RESTORED exit=0

`pnpm exec eslint deploy/selfhost/tests/backup-restore.test.mjs --max-warnings=0`
and `git diff --check` returned `B81_R7_BACKUP_LINT_DIFF exit=0`.
The subsequent full [71] retry also exited 0, using
`PATH=/opt/homebrew/opt/node@24/bin:/opt/homebrew/bin:$PATH TMPDIR=/Users/milton/.hermes/cache/scratch python3 -B docs/evidence/b81-r6-selected-gates.py 71`:

    PASS: self-host browser policy trials (12/12 passed, no skips or retries)
    PASS (10/10, floor 10)
    PASS deploy/selfhost/tests/backup-restore.test.mjs (3/3, floor 3)
    PASS deploy/selfhost/tests/regression.sh (57 passed)
    B81_R6_GATE section=71 exit=0

The ten-case line is the literally wired list-A capacity suite; the gate also
completed its other literal suites and disposable Storage bootstrap proof. This
is a full section result, not a claim based only on the repaired three cases.

## Real local BFF observation: no subject substitution

The public staging CA was copied from the explicitly authorized staging-tree
path into the ignored evidence-local certificate path. The first ingress read
timed out (`STAGING_INGRESS http=000`); the retry returned
`STAGING_INGRESS_RETRY http=200`. No hosted provider was contacted.

`node docs/evidence/b81-r7-subject-observation.mjs`, exit 1, reads the authorized
seed credential file only in-process and prints no password, cookie, CSRF proof
or login response. It performs a normal seeded-administrator BFF login, protected
status and catalogue-listed self-capability read; it sends no grant attempt.
The first script invocation incorrectly expected the pre-principal login answer
to contain a principal. Source inspection corrected that verifier error to use
`GET /api/v1/auth/web-session/status`. The corrected invocation printed:

    B81_R7_BFF_LOGIN principal=seeded-admin status=200
    B81_R7_BFF_STATUS principal=seeded-admin status=200
    B81_R7_AUTHORITY_OBSERVATION subject=5e1f000d-0000-4000-8000-000000000002 target=5e1f000d-0000-4000-8000-00000000000b subject_match=false status=403
    B81_R7_EXACT_GRANTEE_PROOF NOT_PROVEN seeded-admin self-read cannot observe the dedicated tenant-less grantee; no grant attempt sent

The actual self-read body was:

    {"success":false,"data":null,"error":{"code":"MFA_REQUIRED","message":"Your school requires two-step sign-in. Enter a code from your authenticator app to continue.","message_key":"error.unregistered","correlation_id":"3cb281c6-1fc6-4301-bd07-eb916f965179","envelope_version":1,"retryable":false,"retryability":"never","reconciliation":"read_status_by_intent","client_transition":"unavailable","request_id":"3cb281c6-1fc6-4301-bd07-eb916f965179"},"meta":{"timestamp":"2026-12-21T12:35:04.831Z","path":"/api/v1/me/capabilities","method":"GET"}}

This body is neither an authorized target read nor a before/after pair. The
source still calls `expectPlatformGrantBackendDenied(page, teacherPage,
PLATFORM_GRANTEE)` and reads `recipientCapabilities(observer)`. The seed's
dedicated grantee has a random, unexported password and is explicitly not a
signing-in school account. No account reset, grant edit or substitution was
performed to manufacture target evidence. Completing MFA for the administrator
would not make that administrator the dedicated target.

The separate changed invitation integration test was included by the inherited
changed-Node-test selector. With the CA present, it stopped before network
activity with `AssertionError [ERR_ASSERTION]: seed-credentials file is missing; run seed.sh first`.
Its default clone-local credential path is absent. It is not the exact-grantee
proof and its one module failure is not reported as a passing integration test.

## Executed bounded checks

All counts below are current-session command output, not inherited receipts.
The file-backed runners print expanded commands and child exits. Jest was capped
at two or three workers, Vitest at three, Playwright at two, Node tests at one.

| Command | Exit / verbatim result |
| --- | --- |
| `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline` | 0; `Done in 1m 38.3s` |
| `python3 -B docs/evidence/b81-r6-focused-checks.py backend-root-eslint portal-root-eslint e2e-root-eslint portal-unit journey-helpers e2e-types backend-types` | 0; each named child printed `exit=0`; portal `Tests  18 passed (18)`; helper `ℹ pass 91` |
| `PATH=/opt/homebrew/bin:$PATH python3 -B docs/evidence/b81-r7-extra-checks.py changed-backend identity-portal g34-pglite journey-parser blueprint-catalogue` | 0; `Test Suites: 69 passed, 69 total`; `Tests:       2155 passed, 2155 total`; identity portal `Tests  19 passed (19)`; PGlite `ℹ pass 310`; parser `Ran 6 tests in 0.003s`; blueprint `Ran 2 tests in 1.823s` |
| `pnpm --filter backend build` | 0; `PASS: backend build artifact is complete (7983 source modules, 7983 emitted modules, 29497 local edges)` |
| `python3 -B docs/evidence/b81-r7-extra-checks.py changed-scripts-eslint` | 0; `B81_R7_CHECK name=changed-scripts-eslint exit=0` |
| Pinned Deno `bash scripts/test-edge-functions.sh supabase/functions/` | 0; `ok \| 2699 passed \| 0 failed (8m14s)` |
| `node scripts/b81-verdict-assertion-inventory.mjs --check` | 0; assertion-source/classification lines quoted above |
| `node --test --test-concurrency=1 docs/evidence/b81-assertion-refresh.check.mjs` | 0; `ℹ pass 8`; `ℹ fail 0` |
| `pnpm --filter backend exec jest --runTestsByPath src/auth/provider-internal-transport.helper.spec.ts src/auth/bff-web-session.runtime.spec.ts --maxWorkers=2 --silent` | 0; `Test Suites: 2 passed, 2 total`; `Tests:       16 passed, 16 total` |
| `node scripts/check-lock-release-age.mjs --selftest` | 0; `PASS: lock release-age selftest (4 cases)` |

The changed-backend run emitted a worker-teardown warning despite exit 0; it is
not claimed to be warning-free or canonical coverage. An initial programmatic
execution cell timed out before yielding a child result; no pass is inferred
from that attempt. The file-backed explicit runner replaced it.

The broad inherited scripts ESLint traversal failed on a disappearing concurrent
fixture directory:

    Error: ENOENT: no such file or directory, scandir '/Users/milton/Projects/BrightPath-runtime/work/w-vfy-919-r7/scripts/.sec-016-AVY8mI/.git/hooks'
    B81_R6_CHECK name=scripts-eslint exit=2

The explicit changed-file ESLint rerun above avoids traversing temporary fixture
repositories and passed without source/lint suppression changes. The changed
Node battery reported `ℹ tests 236`, `ℹ pass 235`, `ℹ fail 1`; its sole module
failure was the missing invitation-proof credential file, not a claimed green.

## Canonical first run: failed, no receipt

Command:

    JEST_MAX_WORKERS=2 NODE_OPTIONS=--max-old-space-size=8192 node scripts/canonical-backend-verification.mjs run

Exit 1. The retained `.git/brightpath-verification/backend.log` names two worker
terminations, not assertion mismatches:

    A jest worker process (pid=252) was terminated by another process: signal=SIGKILL, exitCode=null. Operating system logs may contain more information on why this occurred.
    A jest worker process (pid=275) was terminated by another process: signal=SIGKILL, exitCode=null. Operating system logs may contain more information on why this occurred.
    Jest: Coverage for statements (98.97%) does not meet "global" threshold (99%)

The affected suites were `finance/mobile-money-settlement.queries.spec.ts` and
`entitlements/entitlements.service.spec.ts`. The process's final line was:

    FAIL: backend Docker test exited 1

The retained summary was `Test Suites: 2 failed, 7007 passed, 7009 total` and
`Tests:       74745 passed, 74745 total`. The first-run raw log is preserved as
ignored `docs/evidence/b81-r7-canonical-first.log` before any retry overwrites the
runner's default log.

The immediate `node scripts/canonical-backend-verification.mjs check` exited 1
because `backend.json` did not exist. No failed run was converted into a receipt.
A diagnostic host retry of those two suites initially exhausted the default
heap. With `NODE_OPTIONS=--max-old-space-size=8192`, the same explicit paths and
`--maxWorkers=2 --silent` exited 0:

    Test Suites: 2 passed, 2 total
    Tests:       92 passed, 92 total

This supports separating runner-resource failure from an assertion regression;
it does not substitute for canonical coverage. Later retry results belong to
the actual final session evidence, not a retrospective passing rewrite of this
failed run. No memory, coverage or worker floor was loosened.

## Dev comparison and red attribution

`python3 -B docs/evidence/b81-r6-source-review.py`, exit 0:

    B81_R6_BASELINE path=backend/release-catalogue-unmapped.baseline before=3083 after=3071 new_debt=0
    B81_R6_BASELINE path=scripts/tenancy-invariants-baseline.json before=207 after=161 new_debt=0
    B81_R6_GATE_FLOORS compared=213 lowered=0 removed=0 tightened=29

This bounds the claim to those two exact debt sets and parsed literal Node
floors; it is not an unqualified proof over every numeric corpus or assertion.
The classified census changes name their altered population; the role-policy
change explicitly replaces label authority with current capability grants.

Branch proof/content bucket:

- Exact-grantee no-effect observation is still absent; source and real BFF subject
  mismatch are quoted above. A generic 403 and another principal's unchanged
  capabilities cannot close it.
- Historical complete target journeys and retained-row statements have no fresh
  current-session target run here. Local helper passes do not close that gap.

Pre-existing dev bucket:

- Backup proof duplicate cleanup: source equality to dev, reproduced twice and
  repaired as above.
- Gate [97] still says `FAIL: unreviewed tracked root entry: "tools"` and
  `B81_R6_GATE section=97 exit=1`. The unchanged tools tree is
  `fd2bfdabc10493320f0ce7010cabc83c5cfa0828`. The instructed review is recorded:
  `git ls-tree -r HEAD tools` showed only `tools/.gitignore`, added by
  `de33b580d5 fix(ci): clear stale runner bindings and prove daily Hobby schedules`.
  Per the explicit CTO answer this is reviewed, with no root-layout code change.
  Recording the review does not make the still-red executable gate a pass.

Environment/invocation bucket:

- Canonical SIGKILLs and resulting incomplete coverage; default-heap diagnostic
  crash; no current receipt from the failed canonical run.
- Missing clone-local invitation integration credentials; the authorized
  credentials file was used only inside the separate ordinary BFF observation.
- Initial ingress timeout (subsequent HTTP 200), scripts-lint fixture traversal
  race (explicit changed-file retry passes), execution-cell timeout and initial
  verifier-script pre-principal response mistake. These are not product fixes.

Safety boundary, not a green gate or an environment excuse: the full [98]
provider limiter test explicitly executes the historical vulnerable exchange and
identifier-rotating attack against a disposable provider. That reproduction was
not run. Only its two ordinary transport/runtime unit suites were run, 16/16;
this is not full gate [98] certification. No refused live platform-grant attempt
or replacement target account was used to fabricate missing evidence.

## Additional affected-gate results and limits

The first selected batch completed sections 1, 2, 3, 5, 5a, 7, 7b, 7c, 9,
11, 24, 30, 33, 34, 34b, 36, 37, 39, 41, 42, 44 and 78, each with an
actual `B81_R6_GATE section=<label> exit=0` marker. Its aggregate exit was 0.
The separate complete [84] invocation exited 0 with
`B81_R6_GATE section=84 exit=0`; no whole-backend host run was used.

The trailing batch completed 85, 87, 88, 86, 89, 90, 91, 92, 93, 94, 95,
96 and 99 with exit 0 per section, then stopped at the known [97] tools red.
Gate [98] remains excluded for the safety boundary already recorded above.

The further selected batches completed 18, 23, 25 and 26; and separately
29, 31, 35, 43, 45a, 46, 47, 49, 51, 52, 53, 54, 55 and 56, with exit 0
per section before the following reds. These are not successes for the sections
that their batch never reached.

Gate [27], command selecting 18 through 83, exited 1:

    FAIL: legacy Dart SDK contract freshness (exit 1):
    FAIL: uncovered generated Dart part: lib/src/model/learner_onboard_membership_dto.g.dart
    B81_R6_GATE section=27 exit=1

Its earlier mobile freshness/projection checks and seven routing tests passed,
but do not make the section pass. `git diff --exit-code origin/dev HEAD -- backend/openapi.json packages/dart-sdk packages/shared`
printed `LEGACY_SDK_INPUTS_DEV_COMPARISON exit=0`. Both named learner model
paths are absent from this checkout; the error arose in the isolated generated
surface. This is retained as a generated-tooling/pre-existing-input red, not a
proven branch contract regression. Its exact underlying generator cause was not
established, and no generated file or SDK checker was hand-edited outside the
authorized lanes.

Gate [57], in the separately resumed batch, exited 1:

    FAIL: ratchet-maintenance policy:
      unregistered maintenance or proposal path: w-devtip/scripts/assertion-free-spec-ratchet.sh
    B81_R6_GATE section=57 exit=1

The initial `git status --short` already reported `?? w-devtip/`. The scanner
walked that pre-existing nested checkout and found its duplicate maintenance
scripts. This is checkout contamination, not newly added debt. The nested tree
is outside the worker's allowed edit paths and was neither removed, moved nor
hidden with a new scanner exemption. The original check remains red.

A final separately resumed batch selected 62, 63, 64, 65, 67, 68, 70, 72,
73, 74, 82 and 83 and exited 0. Every listed section emitted its own
`B81_R6_GATE section=<label> exit=0`; in particular the final marker was
`B81_R6_GATE section=83 exit=0`. The inherited batch stops on failure, so these
explicit resumptions are necessary evidence, not inferred downstream passes.

No post-report canonical retry result is embedded into this source-bound audit.
All of this verifier's selected gate batches and focused backend commands had
ended before preparing its single commit. Any subsequent canonical retry/check
is recorded in the final session report against the committed head.

## Completion boundary

The complete local-gates script was never run, and no all-gates receipt is
claimed. Individual section results must be taken from the command log; an
unfinished batch or a passed component does not certify a section. Full affected
gate completion, fresh target learner/operator runs and subject-matched live
before/after authority bodies remain acceptance requirements. A final canonical
receipt, if obtained, must independently bind the final source/HEAD. This audit
is not graph admission, code convergence, release authorization or deployment.
