# Train repository-contract Jest cause fixes — 2026-12-09

> Integration note (2026-12-09): part A's fixture change described below was NOT
> taken onto the combined branch. The release-control merge already carries the
> equivalent fix for the same fixture (real-shaped provider session ids with no
> deadline), and with it all 21 cases of the release-authority contract test
> pass. Only part B (erasure replay) from this report is on the branch.

Scope: worker source base `3e0cb84def`, branch `fix/train-20261209`. This is
local diagnostic evidence, not a canonical backend receipt, graph admission,
release approval or live-system verification.

## A — fixture conformance and clock independence, not a product freshness defect

The baseline targeted command was:

`cd backend && npx jest --config jest.repo-contract.config.js --runTestsByPath src/release-authority/release-auth-p2-gap2-admin-leaf.repo-contract.test.ts src/gdpr/gdpr-erasure-case-replay.repo-contract.test.ts --maxWorkers=2`

It returned exit 1, `Tests:       13 failed, 10 passed, 23 total`. Eleven
failures were A's unexpected 401s. On this exact source the supplied wall-clock
explanation is not reproducible: the authentication stand-in passed
`session-${subject}`, not a provider session UUID.

`provider-session-liveness.helper.ts:26` immediately returns `REVOKED` for that
identifier. `assertProductionProviderSessionLiveBeforeScope` maps it to 401
before the snapshot reads scope. This production requirement arrived in
`410c936532`; it is separate from INV-SEC-166's generation-pair comparison.
SECURITY_SPEC section 1.2.1 requires verified subject AND session UUID before
scope. No production authentication/freshness/recovery fence was changed.

The direct production-adapter probe executed the original fixture identifier at
real time, +1 hour, +1 day and +400 days. Its actual output included:

    A_ORIGINAL_FIXTURE clock=real state=REVOKED database_reads=0
    A_ORIGINAL_FIXTURE clock=+1h state=REVOKED database_reads=0
    A_ORIGINAL_FIXTURE clock=+1d state=REVOKED database_reads=0
    A_ORIGINAL_FIXTURE clock=+400d state=REVOKED database_reads=0
    A_CAUSE_PROBE_EXIT=0

Thus a real provider-issued, live session is not shown to become spuriously
stale after a measured interval. The actual time-dependent provider check is
`not_after.getTime() <= Date.now()` at line 46: expiry denies when the
provider's own session deadline is reached, not after an authority-cache age.
The original fake supplied no `not_after` at all; its generic raw-query answer
was a boot-clock row. There is no fixed session timestamp to blame for these
401s on this tree.

The fake now holds UUID sessions bound to their exact subjects, gives them a
one-hour TEST deadline relative to the test clock, and answers only the matching
provider-session lookup. Synthetic signed TEST selection windows are also minted
relative to the test clock. Generated practice state stays DISABLED. Every one
of the original 21 cases and every status/code assertion is retained, including
the platform-revoked principal's exact 503 and `EXECUTION_IDENTITY_UNRESOLVED`
gate reason. No refusal-layer assertion changed.

The real-time file returned `Tests:       21 passed, 21 total`, exit 0. The
entire same file was separately run under Jest's global fake Date at
`Date.now() + 3600000`, `Date.now() + 86400000`, and
`Date.now() + 400 * 86400000`; timers/I/O were not faked. Each returned
`Tests:       21 passed, 21 total`, with respectively `A_PLUS_1_HOUR_EXIT=0`,
`A_PLUS_1_DAY_EXIT=0`, `A_PLUS_400_DAYS_EXIT=0`. No machine clock was changed.
These are fresh test worlds at those clocks, not a claim that one expired
provider session survives 400 days.

Reproduction: load `jest.repo-contract.config.js`, add
`fakeTimers: { enableGlobally: true, now: Date.now() + OFFSET, doNotFake: ['hrtime', 'nextTick', 'performance', 'queueMicrotask', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] }`,
pass that JSON to `--config`, and run the same A `--runTestsByPath` with
`--maxWorkers=2`.

## B — product erasure idempotency and post-erasure receipt authorization

This is not a missing fixture profile. The fixture already seeds both a subject
profile in the tenant/school and a tenant role. The baseline stack fails at the
SECOND `erase()` call, after the first has completed successfully.

History commands run in this session included
`git log -S 'assertErasureSubjectInTenant' -- backend/src/gdpr`,
`git log -S 'profiles' -- backend/src/gdpr/gdpr-erasure-case-replay.repo-contract.test.ts`,
and
`git log -p -S 'tenant_id: null' -- backend/src/gdpr/gdpr-identity-erasure.helper.ts`.

The guard originated in `5d03c3b7ec`; `1868c5d56a` moved authority inside the
transaction. `93f6958cfb` added the replay proof (including its tenant profile)
and `c35cdf3d7b` added the restriction-export proof. The mismatch was introduced
by `ae4e8042d1`: global erasure now clears the profile tenant/organization in
addition to deleting roles and unlinking the learner. The guard then correctly
finds no live tenant membership, but incorrectly prevents reaching the already
recorded case outcome. The export's organization guard has the same problem.

Feature 83's Failure Modes requires lost-response idempotent replay to return
the same decision; FR-013 preserves immutable audit facts without continued
content access; FR-015 / US-83.8 requires the restricted-copy receipt. The fix
keeps both live subject guards unchanged:

- A missing-membership replay requires an existing completion keyed by exact
  tenant, subject AND case. The case is locked and its approval, subject and
  current caller school scope are revalidated before returning recorded counts.
  If the locked read has no recorded result it still refuses; it cannot start
  fresh erasure work from historical provenance.
- An export without live membership needs completion provenance for that exact
  tenant/subject, and every referenced approved case must fit current scope. It
  returns restriction receipts only, with null profile and empty content
  categories. It never reattaches anonymized learner ids.
- Added assertions prove live membership really disappeared after the first
  erasure, exact replay/audit equality, receipt-only export, and exact refusals
  for other schools, subjects and tenants. Existing assertions were not removed.
  The existing completion-query assertion gained an explicit subject predicate.

The strengthened whole-chain test failed before the product change:
`Tests:       3 failed, 3 total`, `B_FAILING_FIRST_EXIT=1`. With the
approved-case check temporarily removed from historical receipt admission, the
new school-boundary assertion failed with
`Received promise resolved instead of rejected` and
`B_MUTATION_WITHOUT_RECEIPT_SCOPE_GUARD_EXIT=1`. After restoration the combined
A/B command returned `Tests:       24 passed, 24 total`,
`RESTORED_TARGETED_EXIT=0`.

## Whole-config and module results

The whole repository-contract config ran once, unsharded, with `--maxWorkers=2`
and JSON output; command exit 1. Actual parsed result:

    REPO_CONTRACT_FINAL: 356/373 passed (floor 346), 17 failed, 0 pending; exit=1

The floor is exceeded, but this is NOT a passing full-config result. A (21) and
B (3) both passed. The extra B case accounts for the denominator increasing from
372 to 373; no floor was changed.

All normal-config suites discovered under `src/auth`, `src/release-authority`
and `src/gdpr` ran via explicit `--runTestsByPath` and `--maxWorkers=2`:

    NORMAL_MODULE_FINAL: 411/411 suites, 5457/5457 tests, 0 failed, 0 pending; exit=0

The database-admission tests are not a substitute for their separate owned
PostgreSQL legs. Full backend/portal/native suites and the merge battery were
NOT RUN (orchestrator). Dependencies were already prepared; the final task
instruction explicitly said not to reinstall.

## Remaining failure — already on dev, not fixed by this bounded change

`src/release-catalogue/adr007-unregistered-route.practice.repo-contract.test.ts`
has 17 cases with one identical setup error:

    Error: Nest can't resolve dependencies of the HealthController (PrismaService, CacheService, ?). Please make sure that the argument Symbol(CRON_AUTHENTICATION_HEALTH) at index [2] is available in the RootTestModule module.

The file was rerun alone: `Tests:       17 failed, 17 total`, exit 1.
`git fetch origin` succeeded; `git merge origin/dev` returned
`Already up to date.`. Dev remained `2e456586982a3d591b2623a23ca203b8b59878e3`.
`git diff --exit-code origin/dev -- backend/src/common/health.controller.ts backend/src/release-catalogue/adr007-unregistered-route.practice.repo-contract.test.ts`
returned `GAP3_AND_HEALTH_MATCH_DEV_EXIT=0`. The required injection was
introduced by `d2e2d760b5`. This is not ALREADY-FIXED-ON-DEV: the defect is
still present there, so it is reported, as the task requests for pre-existing
failures.

Every remaining failed case (same setup error above):

1. gap 3 signed TEST baseline/cohort fixtures (not generated practice state) the
   TEST policy is distinct and the build left the finance reads out
2. gap 3 signed TEST baseline/cohort fixtures (not generated practice state)
   allowed: the good profile serves the admitted read to the cohort member
3. gap 3 signed TEST baseline/cohort fixtures (not generated practice state)
   build-absent routes and a never-existing path answer one 404
   RELEASE.OPERATION.DISABLED; nothing runs
4. gap 3 signed TEST baseline/cohort fixtures (not generated practice state) a
   signed-out caller is refused 401 only on a mounted route; on an absent one
   the answer does not change
5. gap 3 signed TEST baseline/cohort fixtures (not generated practice state) a
   client-supplied tenant or school does not admit a non-member
6. gap 3 signed TEST baseline/cohort fixtures (not generated practice state) a
   client-supplied other tenant or school does not change what the member is
   served
7. gap 3 signed TEST baseline/cohort fixtures (not generated practice state) an
   operation outside the signed profile (compiled) keeps its registered refusal
8. gap 3 signed TEST baseline/cohort fixtures (not generated practice state) a
   unsigned profile serves nothing; absent routes keep the same disabled answer
9. gap 3 signed TEST baseline/cohort fixtures (not generated practice state) a
   tampered profile serves nothing; absent routes keep the same disabled answer
10. gap 3 signed TEST baseline/cohort fixtures (not generated practice state) a
    expired profile serves nothing; absent routes keep the same disabled answer
11. gap 3 signed TEST baseline/cohort fixtures (not generated practice state) a
    wrong-key profile serves nothing; absent routes keep the same disabled
    answer
12. gap 3 signed TEST baseline/cohort fixtures (not generated practice state) an
    emergency-disable row refuses the product route 503; an absent route still
    answers the disabled 404
13. gap 3 signed TEST baseline/cohort fixtures (not generated practice state)
    the refusal is the feature-39 guard denial of a compiled uncatalogued
    handler
14. gap 3 generated practice target without an owner receipt refuses service
    with the registered 503 and keeps the absent-route registered 404
15. gap 3 on the practice root: an unmarked stack (boot refused) installs
    nothing and serves nothing; absent routes keep the same disabled answer
16. gap 3 on the practice root: a staging environment name (boot refused)
    installs nothing and serves nothing; absent routes keep the same disabled
    answer
17. gap 3 on the practice root: a tampered boot policy (boot refused) installs
    nothing and serves nothing; absent routes keep the same disabled answer

## Other verification and self-check

- Production build type check:
  `NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit -p tsconfig.build.json`,
  background process, `BACKEND_TYPECHECK_EXIT=0`.
- `npm run lint:ci`: `BACKEND_LINT_CI_EXIT=0`.
- Changed TypeScript files: Prettier check and explicit ESLint both exit 0.
- `python3 scripts/code-quality-subgates.py god-files`: exit 0,
  `PASS: 8195 source files scanned with four per-tree floors`.
- Spec traceability, tenancy invariants, behavioural proofs and ratchet
  maintenance policy: each exit 0.
- Gate-floor check and `node --test scripts/r122-verification-wiring.test.mjs`:
  exit 0 (48 wiring tests passed).
- OpenAPI backward compatibility, response-schema check and isolated freshness
  export: each exit 0. No controller/DTO/projection/migration changed.
- Same-shape sweep: only the erasure and export paths call these live subject
  guards in production; both now handle completed-erasure provenance. The
  original malformed session template had only the A occurrence. No remaining
  matching production caller was left unhandled.
- Self-check found zero forbidden cast/suppression additions in this worker's
  diff. The inherited `origin/dev...HEAD` literal scan has two matches, both in
  prose in `docs/evidence/gate-execution-plan-5ffa0132fd.md` and
  `docs/evidence/preflight-g5-8-verifier-fixes-r2-20261207.md`; these predate
  the worker. They were not rewritten to hide the inherited result.
- No new test file, script or migration was added; the extra behavioural case
  stays in the existing repository-contract file and gate. No registry or
  baseline change was needed.

## Decisions taken

1. Retain production session UUID/liveness and generation freshness checks;
   repair A's test world rather than alter authentication or accept any refusal.
2. Treat B as a product defect, not permission to restore erased membership in a
   fixture. Authorize completed-case receipts without restoring data access.
3. Leave the unrelated, dev-identical gap-3 fixture failure reported rather than
   silently broaden this task. Its error and all case identities are retained.
4. Use the prepared environment and one final commit, following the final
   environment/commit instructions in the task. Never push.
