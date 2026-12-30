# B81 independent verification R9 — FIX, partial

Verdict: FIX. The exact-grantee no-effect proof remains unproved. The current
journey observes teacherPage's own capabilities but addresses PLATFORM_GRANTEE.
An ordinary seeded-administrator BFF observation identifies another subject and
receives MFA_REQUIRED, not an authorized observation of that grantee. This is a
proof/content defect, not evidence that the platform-grant handler regressed.
Canonical backend coverage now reproduces on the reviewed candidate. This audit
is not graph admission, code convergence, release approval or deployment.

## Candidate and independent review

`python3 -B docs/evidence/b81-r8-source-review.py`, exit 0:

    B81_R8_CANDIDATE head=97a804599f76fd05cc0efaa978983ccfe2c76196 base=e2e717ddeba53a419af68d88a2d973728ce6c23a
    B81_R8_DIFF changed_files=279 dev_commits_missing=0

`git diff --name-only origin/dev...HEAD` preceded `git diff origin/dev...HEAD`.
The full diff command exited 0; the tool retained the complete output but
truncated its display. Separate focused diffs reviewed backend production
predicates, the status-list extraction and measured TCB membership, catalogue
entries, capability-controller change, calendar-date input conversion, boarding
semantics, portal export disclosure, invitation acceptance, E2E helpers and
pacing, seed changes, gate wiring, dependency manifests, profile counts,
traceability generation, assertion tooling and lifecycle re-pins. The complete
assertion-classification record and its companion quantified-corpus discussion
were read. This is not an assertion that every historical evidence, generated
inventory or lockfile byte received exhaustive semantic review.

The assigned verification contract supplies the outcome and falsifiers: an
incorrect observer, unsubstantiated passing claim, weakened dev obligation or
failed named check prevents acceptance. No owner decision, production policy,
release packet, migration or lifecycle state is changed by this audit. Recovery
of this audit-only addition has no database effect.

## Claims the builder and preceding reports require the diff to carry

| Claim | Required boundary and proof | Acceptance limit |
| --- | --- | --- |
| Capacity suite is literally registered at gate 71 with ten cases and status propagation | ci-local-gates.sh, r122-verification-wiring and capacity suite | Components do not certify full gate 71. |
| Current typed integration mocks are cast-free while historical quotations remain verbatim | Assertion inventory and refresh fixtures | Source classification is not a semantic oracle. |
| No changed assertion obligation disappears silently | Complete expression classification plus quantified-corpus review | Changed expected populations must be reviewed, not just counted. |
| Account-disabled status has one frozen list and measured leaf bytes | Status readers, TCB closure and digest-sensitivity tests | A new digest is not owner admission. |
| Twelve catalogue operations and three native reads have declared scope/gates | Typed entries, execution registry, row suites and native HTTP census | Catalogue listing is not signed activation. |
| Academic bounds preserve the written day and satisfy generated Prisma input validation | Calendar helpers, Date assertions and real-client validation suite | Not a live-database journey receipt. |
| Boarding counts observed departure; audit download requires disclosure acknowledgement | Backend predicates and portal suites | Not field-device or accessibility certification. |
| Invitation/MFA limits remain intact; pacing waits the full window on the same session | Pacing helpers and current-session mutation below | Local helper fixtures are not retained staging-row observations. |
| Repeated learner/operator journeys preserve retained records | Capacity and historical journey evidence | Complete target journeys were not rerun in this report. |
| Refused platform issuance leaves the exact recipient's authority unchanged | Subject-matched authorized before/after readbacks | Still NOT_PROVEN; another principal's self-read cannot establish this. |
| Canonical backend evidence reproduces | Current-session canonical runner and checker | Receipt identity is exact HEAD plus tracked state. |
| Backup cleanup repair and tools/supabase layout reviews are effective | Owned backup/restore proof and gate 97 | Reproduced below. |

Other changed inputs require dependency compatibility, profile-register count,
per-ID traceability, source-inventory, governance re-pin and G3.4 census checks.
Neither their passing component tests nor the canonical backend suite certify
owner signatures, full target browser journeys, every affected gate or the
missing exact-grantee proof. The tools row is the explicitly reviewed local
runner-artifact holder; the layout detector was not exempted or weakened here.

## Dev comparison and assertions

`python3 -B docs/evidence/b81-r8-source-review.py`, exit 0:

    B81_R8_BASELINE path=backend/release-catalogue-unmapped.baseline before=3083 after=3071 new_debt=0
    B81_R8_BASELINE path=scripts/tenancy-invariants-baseline.json before=207 after=161 new_debt=0
    B81_R8_GATE_FLOORS compared=213 lowered=0 removed=0 tightened=29
    B81_R8_REVIEW_LIMIT parsed_literal_floors_and_two_debt_sets_only=true exhaustive_semantic_review=false

The comparison covers two exact debt sets and literal Node test floors, not
all semantic obligations. The diff names the role-label-to-current-capability
policy change and the changed census populations. No universal absence of
regression is inferred from these counts.

`node scripts/b81-verdict-assertion-inventory.mjs --check`, exit 0:

    B81_ASSERTION_REVIEW_OK total=61 replaced by a stronger assertion=46; covered elsewhere=15; genuinely dropped=0
    B81_CURRENT_ASSERTIONS_OK total=2 suppressions=0 historical=61

`node --test --test-concurrency=1 docs/evidence/b81-assertion-refresh.check.mjs`,
exit 0:

    B81_CURRENT_SOURCE_PROOF historical-verbatim rc=0; omitted-current rc=1; current-cast rc=1; refresh-cast rc=1; restored rc=0
    ℹ pass 8
    ℹ fail 0

This is batch 81 and the producer exists on this candidate. The batch-82-only
instruction to skip an absent producer does not apply. No regeneration was
necessary: the source-bound checker passed without changing its record.

## Current-session mutation

Temporarily replace only the final MAX_PAUSE_MS return of
listASessionReadPause with zero, as in the diff's pacing proof. Run
`node --test --test-concurrency=1 apps/portal/e2e/throttle-pacing.check.ts`.
Expected exit 1:

    ℹ pass 12
    ℹ fail 1
      0 !== 60000

Restore the original return and rerun the same command, exit 0:

    ℹ pass 13
    ℹ fail 0

`git diff --exit-code -- apps/portal/e2e/throttle-pacing.ts` then exits 0.
No server guard, policy, floor or assertion was modified for this mutation.

## Backup, layout and maintenance reproduction

`PATH=/opt/homebrew/opt/node@24/bin:/opt/homebrew/bin:$PATH bash scripts/run-selfhost-backup-restore-proof.sh deploy/selfhost/tests/backup-restore.test.mjs`,
exit 0:

    # PASS Storage bind backup/restore: bytes matched
    # PASS Storage volume backup/restore: bytes+xattrs matched
    # pass 3
    # fail 0
    # skipped 0

The proof owns disposable resources; it does not reset the shared Supabase
stack. Its database restore and both Storage mount forms actually executed.

`PATH=/opt/homebrew/bin:$PATH python3 -B docs/evidence/b81-r6-selected-gates.py 57 97`,
exit 0:

    PASS: 31 maintenance/proposal paths are registered and shrink-only
    B81_R6_GATE section=57 exit=0
    PASS (8/8, floor 8)
    PASS: repository root layout (70 tracked entries, all reviewed KEEP)
    B81_R6_GATE section=97 exit=0

## BFF observation and unresolved content defect

`node docs/evidence/b81-r7-subject-observation.mjs`, exit 1, reads the explicitly
authorized seed credential file in-process and prints no credential, session
cookie or CSRF proof. It sends no platform-grant attempt:

    B81_R7_BFF_LOGIN principal=seeded-admin status=200
    B81_R7_BFF_STATUS principal=seeded-admin status=200
    B81_R7_AUTHORITY_OBSERVATION subject=5e1f000d-0000-4000-8000-000000000002 target=5e1f000d-0000-4000-8000-00000000000b subject_match=false status=403
    B81_R7_EXACT_GRANTEE_PROOF NOT_PROVEN seeded-admin self-read cannot observe the dedicated tenant-less grantee; no grant attempt sent

Actual self-read body (not the target's authority and not a before/after pair):

    {"success":false,"data":null,"error":{"code":"MFA_REQUIRED","message":"Your school requires two-step sign-in. Enter a code from your authenticator app to continue.","message_key":"error.unregistered","correlation_id":"ddb04166-44c2-493c-8c73-da491cb54e51","envelope_version":1,"retryable":false,"retryability":"never","reconciliation":"read_status_by_intent","client_transition":"unavailable","request_id":"ddb04166-44c2-493c-8c73-da491cb54e51"},"meta":{"timestamp":"2026-12-21T16:56:10.215Z","path":"/api/v1/me/capabilities","method":"GET"}}

The source-review command independently prints:

    B81_R8_CATALOGUE method=GET path=/api/v1/me/capabilities source=backend/src/ux-journeys/ux-journeys-capabilities.controller.ts
    B81_R8_FINDING exact_grantee_observation=missing observer=teacherPage target=PLATFORM_GRANTEE route=/api/v1/me/capabilities self_read=true

The controller derives userId from its authenticated request; it is a self
projection, not a target-selectable read. Completing the administrator's MFA
would not change that subject. The dedicated grantee's seed deliberately
exports no password. No account reset, grant-row edit, caller substitution or
invented authority-read route was used to manufacture evidence. A subject-
matched approved observation mechanism is still required.

## Completed bounded checks at this audit snapshot

All results are current-session output. Node helpers use one test process,
Vitest at most three workers, Jest at most three (canonical two).

| Command | Exit and verbatim evidence |
| --- | --- |
| CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline | 0; `Done in 2m 29.8s` |
| PATH=/opt/homebrew/bin:$PATH NODE_OPTIONS=--max-old-space-size=8192 python3 -B docs/evidence/b81-r6-focused-checks.py portal-root-eslint e2e-root-eslint portal-unit journey-helpers e2e-types backend-types | 0; `B81_R6_CHECK name=backend-types exit=0`; portal `Tests  18 passed (18)`; helpers `ℹ pass 91`; each child prints exit=0 |
| PATH=/opt/homebrew/bin:$PATH NODE_OPTIONS=--max-old-space-size=8192 pnpm --filter backend run lint:ci | 0; package command `> NODE_OPTIONS="${NODE_OPTIONS:-} --max-old-space-size=8960" eslint "{src,apps,libs,test}/**/*.ts" --max-warnings=0` |
| PATH=/opt/homebrew/bin:$PATH NODE_OPTIONS=--max-old-space-size=8192 python3 -B docs/evidence/b81-r7-extra-checks.py identity-portal g34-pglite journey-parser blueprint-catalogue changed-scripts-eslint | 0; `B81_R7_CHECK name=changed-scripts-eslint exit=0`; identity `Tests  19 passed (19)`; G3.4 `operations=169` |
| node --test --test-concurrency=1 deploy/selfhost/tests/list-a-capacity.test.mjs deploy/selfhost/tests/seed-platform-grantee.test.mjs deploy/selfhost/tests/first-school-smoke.test.mjs deploy/selfhost/tests/setup-grant-contract.test.mjs scripts/r122-verification-wiring.test.mjs | 0; `ℹ pass 98`; `ℹ fail 0`; `ℹ skipped 0` |
| NODE_OPTIONS=--max-old-space-size=8192 pnpm --filter backend exec jest --runTestsByPath src/auth/provider-internal-transport.helper.spec.ts src/auth/bff-web-session.runtime.spec.ts --maxWorkers=2 --silent | 0; `Test Suites: 2 passed, 2 total`; `Tests:       16 passed, 16 total` |
| /Users/milton/Projects/BrightPath-runtime/tools/py-tools-venv/bin/python3 -B -m pytest -q docs/product/release-profiles/k14-tools/test_atomic_register.py | 0; `27 passed in 0.30s` |
| node scripts/check-lock-release-age.mjs --selftest | 0; `PASS: lock release-age selftest (4 cases)` |

Root ESLint is not misrepresented as package coverage: backend uses its full
lint:ci command, portal source uses its own configuration from its package,
and changed E2E helpers use their dedicated roles configuration.

The provider transport pair is only the defensive unit component of gate 98,
not certification of the full gate. The provider-limiter attack reproduction
is not executed. This is a safety boundary, not an environment failure or a
passing result. No live refused-mutation proof is claimed.

## Canonical candidate proof

`JEST_MAX_WORKERS=2 NODE_OPTIONS=--max-old-space-size=8192 node scripts/canonical-backend-verification.mjs run`,
exit 0:

    Test Suites: 7009 passed, 7009 total
    Tests:       74837 passed, 74837 total
      lines:      99.4% (216985/218291)
      statements: 99.03% (236168/238458)
      functions:  99.5% (37621/37807)
      branches:   87.97% (120555/137038)
    CANONICAL_BACKEND_VERIFICATION PASS head=97a804599f76fd05cc0efaa978983ccfe2c76196 tracked=51ffd1dce0743e61b4f0ef19abad1cd64881b719f9e57dfa8cd5a00f1cfaef2e

Immediate `node scripts/canonical-backend-verification.mjs check`, exit 0:

    CANONICAL_BACKEND_RECEIPT CURRENT head=97a804599f76fd05cc0efaa978983ccfe2c76196 tracked=51ffd1dce0743e61b4f0ef19abad1cd64881b719f9e57dfa8cd5a00f1cfaef2e suites=7009/7009 tests=74837/74837

This is a new run at this worker's candidate, not a copied receipt. The prior
round's SIGKILLs are not this run's outcome; no retry or floor reduction was
needed here. Adding this audit commit necessarily invalidates that receipt.
Any final-head current claim requires another actual run and check after the
commit; its output belongs in the session's final evidence, not a hand-rebound
receipt or a self-referential edit to this document.

## Completion boundary

The affected-gate batches (84–96/99 and selected earlier sections) and a fresh
backend-build/artifact census were launched in this session. Their final
results are intentionally not asserted here before they finish. Consult the
session's final command evidence for individual results. No whole-local-gates
PASS is asserted, and full affected-gate coverage is not certified by this
snapshot. No result is inferred from a running process or a wait-window timeout.

Content/proof bucket: exact-grantee before/after authority remains missing;
complete target journey reruns and exhaustive semantic review remain uncertified.
Environment bucket: the ordinary BFF read is reachable but its MFA_REQUIRED
answer is not an authorized target read. No canonical environment red occurred
in the passing candidate run. Gate 98's unexecuted attack reproduction is
separately a safety limit, not a fabricated runner error.
