# University registration policy lifecycles — 2026-12-22

Status: PARTIAL. The six in-lane lifecycle producers are implemented and locally exercised, but no route, shared reader, grant issuer or client is wired or activated. This is not release admission, code convergence or a production claim.

## Authority and scope

Base: 6260fbb9ddc872518091235970770d3698b9e831.
Decision: university-20261222.md Q4, supplemented by the worker brief's A1–A6. Institution-supplied values only; independently school-named publishers; no administrator/platform default authority; append-only corrections; later evaluations only. No legacy row is imported, edited, deleted or retrospectively governed.

Requirement anchors: BLUEPRINT.md:4269-4276,4320-4339,4373-4388,4398-4419,4432-4434; features/feature-88-tertiary-registration.md:115-135 (FR-003/004/009/015/017/018/021/022). Existing invariant clauses are reused, not extended: INV-TENANCY-001/002, INV-AUTHZ-022, INV-TRUTH-036 and INV-CONC-001.

Patterns: backend/src/university/university-catalogue-publication.service.ts:127-180 (independent reviewed publication and atomic audit), backend/src/university/university-research-progress-rule.service.ts:58-75 (append a new immutable version). The role-based catalogue publisher condition is explicitly not reused.

Authority source: backend/prisma/schema.prisma:21623-21673 (school-scoped access_grants plus append-only revocations); backend/src/auth/role-grants/role-grant-issue.helper.ts:29-37,77-85 (school-named issuer, no self-grant). The closed first-school role issuer does not yet issue these tertiary policy authorities; that missing shared issuer binding is not replaced by an invented bootstrap.

The original six models and their migration constraints were read. Backend runtime references before this change were readers; the new projection writer supplies all six .create paths. Existing compatibility projections are preserved; draft/publication/withdrawal history lives in a new sidecar ledger, never an ALTER of those existing tables.

## Jobs, in assigned order

All six use policy-lifecycle.service.ts, policy-change.helper.ts, policy-authority.helper.ts, policy-contract.ts, policy-projection.helper.ts and policy-read.helper.ts under backend/src/university/registration-policies/, plus the additive schema/migration below.

| Job | Implemented producer slice | Focused case in policy-lifecycle.spec.ts | Real persistence proof |
| --- | --- | --- | --- |
| J152 | Workload limits, immutable drafts, independent publication/replacement/withdrawal | workload drafts, independently publishes, replays, supersedes and withdraws without altering history | PASS workload: real draft -> independent publication -> exact projection -> response-loss replay; immutable history |
| J153 | Programme section policy; existing learner_choice / administrator_placement vocabulary only | section drafts, independently publishes, replays, supersedes and withdraws without altering history | PASS section: real draft -> independent publication -> exact projection -> response-loss replay; immutable history |
| J154 | Programme browse categories without invented categories | browse drafts, independently publishes, replays, supersedes and withdraws without altering history | PASS browse: real draft -> independent publication -> exact projection -> response-loss replay; immutable history |
| J157 | Programme waitlist expiry policy, no automatic enrolment | waitlist drafts, independently publishes, replays, supersedes and withdraws without altering history | PASS waitlist: real draft -> independent publication -> exact projection -> response-loss replay; immutable history |
| J158 | Explicit registration load-kind limits and explicit nullable accommodation authority | registration drafts, independently publishes, replays, supersedes and withdraws without altering history | PASS registration: real draft -> independent publication -> exact projection -> response-loss replay; immutable history |
| J159 | Explicit late drop/swap kinds, notation and separate notice/refund decisions, no penalty | late_transition drafts, independently publishes, replays, supersedes and withdraws without altering history | PASS late_transition: real draft -> independent publication -> exact projection -> response-loss replay; immutable history |

Each focused case tests replay, absence before effectiveness, expiry, foreign-tenant absence, independent publication, replacement with historical bindings retained and withdrawal without fallback. Additional cases refuse absent/revoked/future/expired/cross-school/cross-tenant/self-issued/MFA-inadequate/impersonated/out-of-scope authority and group/archived schools; malformed inputs; stale bases; self-review; audit failure with transaction rollback; and Prisma serialization/uniqueness conflicts. Response loss reconciles an already committed intent only after current authority is rechecked.

The host-only repo-contract test spawns policy-persistence.runner.mjs, replays the entire committed migration chain plus this migration in PGlite, drives the real service through PrismaPg over a loopback PostgreSQL transport, and checks the exact fields in all six projection tables. It reuses the real legacy-plus-chained audit writer. SQL UPDATE, DELETE and TRUNCATE are refused; authenticated access is refused. No test-only INSERT substitutes for the lifecycle creator (only prerequisite identity/programme/grants are seeded).

## Verification receipts

Dependency prerequisite:
`CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`
Output: `Lockfile is up to date, resolution step is skipped` and `Done in 1m 54.2s`.
Prisma generation was run after the additive schema change with `pnpm --filter backend exec prisma generate` (v7.10.0); no dependency was added.

Focused first passing diagnostic:
`pnpm --filter backend exec jest src/university/registration-policies/policy-lifecycle.spec.ts --maxWorkers=3 --coverage --coverageDirectory="$TMPDIR/cov-registration-policies" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='university/registration-policies/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --coverageThreshold='{}'`
Output: `Tests:       21 passed, 21 total`. Additional negative cases were subsequently added and run in the final module battery below.

Mutation, applicable to every assigned family: inverted the stored-draft-author separation condition in policy-change.helper.ts, then ran:
`pnpm --filter backend exec jest src/university/registration-policies/policy-lifecycle.spec.ts --maxWorkers=3 -t 'drafts, independently publishes'`
EXPECTED output: `Tests:       6 failed, 15 skipped, 21 total` and `Received promise resolved instead of rejected`.
The six failing tests were exactly workload, section, browse, waitlist, registration and late_transition. Skipped here means Jest's name selector, not a committed skip. Restored the original equality condition. The restored passing evidence is the final full module battery, not the failing mutation run.

Host-only persistence command:
`pnpm --filter backend exec jest -c jest.repo-contract.config.js src/university/registration-policies/policy-persistence.repo-contract.test.ts --maxWorkers=3`
Output: `PASS whole-chain replay: 736 migrations, zero failures`.
Output: `PASS persistence: 12 immutable lifecycle facts and 12 atomic audit facts; authenticated access refused`.
Output: `Tests:       1 passed, 1 total`.
Last line: `Ran all test suites matching src/university/registration-policies/policy-persistence.repo-contract.test.ts.`

Identical baseline/current module selector (both *.spec.ts and *.repo-contract.test.ts; no config or threshold was edited):
`jest src/university --testRegex '.*\.(spec|repo-contract\.test)\.ts$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --maxWorkers=3 --coverage --coverageDirectory=<scratch-output> --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='university/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.repo-contract.test.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'`

Baseline command ran through ./node_modules/.bin/jest in an archived copy of the exact base, with the same installed dependencies. Current command ran through pnpm --filter backend exec jest in this checkout. Both heavy runs were preceded by mem-guard and prefixed nice -n 10. Outputs now reside under /Users/milton/.hermes/cache/scratch/ (baseline tree university-policy-base-1222; cov-university-policy-base-1222; cov-university-current-1222).

Base:
`Statements   : 98.95% ( 10957/11073 )`
`Branches     : 86.4% ( 4531/5244 )`
`Functions    : 99.94% ( 1681/1682 )`
`Lines        : 99.27% ( 10195/10269 )`
`Test Suites: 275 passed, 275 total`
`Tests:       2415 passed, 2415 total`

Current/restored:
`Statements   : 98.97% ( 11148/11264 )`
`Branches     : 86.82% ( 4725/5442 )`
`Functions    : 99.94% ( 1708/1709 )`
`Lines        : 99.29% ( 10373/10447 )`
`Test Suites: 277 passed, 277 total`
`Tests:       2438 passed, 2438 total`
Last line: `Ran all test suites matching src/university.`

A Node calculation over current coverage-final.json reported:
`PASS changed policy statements: 191/191; uncovered changed lines: none`
No changed line relies only on an unexecuted integration spec. These are local module diagnostics, not the canonical whole-backend receipt.

Scoped compilation (not a forbidden whole-project typecheck):
`NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm --filter backend exec tsc --noEmit --incremental false --strict --skipLibCheck --experimentalDecorators --emitDecoratorMetadata --esModuleInterop --target ES2023 --module commonjs --moduleResolution node src/university/registration-policies/policy-lifecycle.service.ts src/university/registration-policies/policy-read.helper.ts`
Output marker after successful compiler exit: `PASS scoped policy typecheck`.
An initial InputJsonObject/JsonValue mismatch was repaired at the validator boundary and compilation was rerun successfully.

`pnpm --filter backend exec eslint src/university/registration-policies/*.ts --max-warnings=0` plus `node --check backend/src/university/registration-policies/policy-persistence.runner.mjs`:
`PASS policy lint and runner syntax`.
Initial lint findings (unsafe canonical JSON indexing and unused extraction imports) were repaired and the checks rerun.

`node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs && node scripts/security-inventories.mjs --check`:
`selftest OK: 38 probe and ratchet cases hold`
`tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9308 tenant-scoped calls scanned`
`security inventories: current`

`node scripts/check-backend-jest-mount-scope.mjs`:
`PASS: 7072 backend jest specs read only inside backend/ (INV-VERIFY-097)`
`node --test scripts/script-tests-registered.test.mjs`:
`ℹ pass 15`, `ℹ fail 0`.
`git diff --check`: `PASS whitespace check` marker after successful exit.

## Integration handoff (not built)

Do not expose this service merely by registering a route: the existing readers currently ignore ledger effectiveness, withdrawal and expiry. The owning wiring job must atomically bind readers to the ledger before enabling the lifecycle. In particular late-transition projections have no effective_from column, and the current offering-publication workload read does not filter by effective date.

### catalogue_entries_needed

For each family workload, section, browse, waitlist, registration and late_transition:
- tertiary.policy.<family>.draft
- tertiary.policy.<family>.publish
- tertiary.policy.<family>.withdraw

These 18 operation names are grant-check vocabulary only, not admitted release catalogue entries. Routes, validated public DTOs, response projection, release guards, generated contracts and independent profile admission belong to the shared owner. No new endpoint, DTO class or catalogue entry was added here; no OpenAPI/client regeneration is claimed.

### module_registration_needed

backend/src/university/university.module.ts: UniversityModule.providers must register UniversityPolicyLifecycleService. Future controller registration must also participate in the existing family admission middleware. No change to backend/src/app.module.ts is necessary if the service remains under UniversityModule.

### wiring_needed

- backend/src/university/university-lecturer-assignment.helper.ts: currentWorkloadRule -> currentPublishedPolicy, then exact projection revision.
- backend/src/university/university-offering-publication-write.helper.ts: writeOfferingPublication workload lookup -> the exact version used for the validated publication, not unfiltered latest.
- backend/src/university/university-registration-draft.service.ts: UniversityRegistrationDraftService section policy lookup -> currentPublishedPolicy.
- backend/src/university/university-section-allocation.helper.ts: section policy lookup -> currentPublishedPolicy in the allocation transaction.
- backend/src/university/university-offering-browse.service.ts: UniversityOfferingBrowseService.browse -> currentPublishedPolicy; bind freshness to its revision.
- backend/src/university/university-waitlist.helper.ts: waitlistPolicy -> currentPublishedPolicy; preserve the chosen policy in offer/response evidence.
- backend/src/university/university-course-draft.helper.ts: registration-policy read -> currentPublishedPolicy.
- backend/src/university/university-registration-sources.helper.ts: loadRegistrationSources policy read -> currentPublishedPolicy; bind fact id/revision to the existing consistent validation snapshot.
- backend/src/university/university-registration-late-override.helper.ts: exact permission policy lookup must check the ledger for new evaluations while retaining the permission's exact version; never substitute latest.
- backend/src/auth/role-grants/first-school-role.catalogue.ts and the existing authorized issuer: approver_grant_issuer for these separate school-named policy families; no office default or self-appointment.
- Portal/native policy management and unavailable UX: consume generated NestJS contracts only after cataloguing. Surface TERTIARY_POLICY_NOT_AVAILABLE with the service's institutional-publication message; provide loading/empty/error/refusal states and accessibility coverage. These clients are outside this job's lane.

### rows_not_built

- J152: workload-unit vocabulary and versioned override issuance/consumption beyond the current course/credit projection; reader integration and public ceremony above.
- J153: cohort placement is absent from the existing database CHECK and reader vocabulary. It is explicitly rejected, not treated as administrator placement. Extending existing objects is not authorized here; no stored mode is rewritten.
- J154: stage/category governance beyond the existing categories projection and client integration above.
- J157: fairness/tie-break/accommodation/load/response/appeal rule execution beyond the existing expiry projection. Unknown fields refuse TERTIARY_POLICY_INVALID; no implicit fairness or automatic-enrolment default is manufactured.
- J158: prerequisite/repeat/progression/waiver policy schemas beyond the existing load limits/accommodation authority projection, exact-snapshot reader integration and client ceremony above.
- J159: appeal/permission issuance and separately authorized finance/notice workflows beyond the existing late-policy projection; no penalty or refund effect is invented.
- All six: arbitrary sub-day/timezone-specific publication windows are not projected by this slice. Drafts explicitly refuse non-midnight-UTC bounds rather than silently truncate the existing DATE projection. The later wiring owner must supply approved school-timezone conversion and exercise it before availability.
- All six: legacy policy rows are not imported or mapped into the new lifecycle; no old registration/offer/assignment is re-evaluated.

### migrations

supabase/migrations/20261222153000_tertiary_policy_lifecycle.sql — creates tertiary_policy_facts, scoped identity/revision/intent constraints, unique head and draft-publication indexes, deny-direct RLS and UPDATE/DELETE/TRUNCATE refusal triggers. No existing object is altered; the Prisma addition is a new model only. Review declarations and restore notes must be generated by the owner job, as required by the brief.

### follow_ups

- Run the real-Postgres r124 regression and concurrency battery in the authorized owner lane. It was not run here: this brief explicitly prohibits Docker. PGlite proof does not substitute for independent PostgreSQL contention proof.
- Complete the wiring, issuer, catalogue and surfaces above, including stable indeterminate transport/reconciliation responses, before claiming full job completion.
- Run canonical backend/release and route-wide censuses after the shared owner adds the public contract; full CI, whole-backend testing and whole-project tsc were intentionally not run here.
- Preserve no-policy/withdrawn/expired unavailability and exact historical bindings when replacing direct projection reads.

## LESSONS

- PGlite fixture initially hit `non-group organization must have exactly one school profile` | seeded the organization and school profile together in a transaction | cause: assuming an organization row alone satisfied ADR-006; canonical constraint is assert_organization_school_pair | full-chain persistence probe is the earliest class check | failing initial probe, then passing real service chain.
- PGlite fixture then hit `Foreign key constraint violated on the constraint: `audit_logs_user_id_fkey`` | seeded the prerequisite legacy public.users identity as well as provider identity/profile | cause: the reused writer correctly retains the baseline audit_logs FK to public.users (20260117000000_baseline.sql:11025) | real atomic audit insert in the persistence probe | initial failed repo-contract run, then passing probe and module battery; no audit bypass.
- Shell TMPDIR differed from the session's advertised scratch directory | moved only this job's archive/coverage outputs to /Users/milton/.hermes/cache/scratch and exported TMPDIR there | cause: environment snapshot mismatch | explicit path receipt before subsequent runs | `PASS scratch scope corrected: /Users/milton/.hermes/cache/scratch`.
- Broad JSON validation lost the precise family-specific output type | added a validated family-indexed overload rather than casts or duplicated unreachable guards | cause: parser boundary typing | scoped tsc plus all malformed-field cases | compiler and lint reruns pass; 191/191 changed statements covered.
