# University panels build evidence — 2026-12-22

verdict: PARTIAL — refusal boundary only; J016/J017 lifecycles and shared wiring remain unbuilt.
base: 6260fbb9ddc872518091235970770d3698b9e831

## Scope and decision disposition

The assigned decision page university-20261222.md Q3:24-28 marks both J016
and J017 `owner`; its remaining blockers:62-63 retain panel appointer and
independent capability bootstrap/delegation/revocation authority. The task
brief:42-44 says not to build anything depending on an owner-marked decision,
and to provide explicit stable-code refusals instead of placeholder success.
The later A2 answer:240-243 supplies the engineering rule (school-named
approver, no role-based or self authority), but is not itself a persisted
authorization grant or permission to invent a self-authorizing bootstrap.
No issuer, appointment, capability or policy value has been created here.

This is not a completed lifecycle, release admission, route or screen delivery.
The new service is an explicit unavailable boundary for the integration owner;
it is not called by the application's existing controllers yet.

## Requirements and existing patterns

- Controlled design input: BLUEPRINT.md:5491-5518 separates research authorities
  and requires configured, reasoned panel decisions; examples activate nothing.
- features/feature-77-research-supervision.md:131-135 (FR-001..005), :152
  (FR-022), :154 (FR-024): authority separation, current scoped panels, explicit
  school/resource relationship, and data-purpose grants distinct from research
  capability issuance. Feature:169 excludes tertiary from the first-school profile.
- Existing refusal/readiness pattern: backend/src/grades/transcript-authority-readiness.helper.ts:35-56.
- Existing deny-unbound-authority pattern: backend/src/university/university-tertiary-ports.ts:4-16,40-43,48-67.
- Appointment facts do not grant authority:
  backend/src/university/university-appointments.service.ts:43-47.
- Existing scoped current capability reader:
  backend/src/university/university-research-capability.service.ts:21-44.
- Existing scoped current panel reader:
  backend/src/university/university-research-review.helper.ts:90-112.
- Existing invariant reused, not changed: INV-AUTHZ-001, rank is not authority.
  No new invariant, endpoint, DTO, Prisma query or catalogue binding is added.

## Upstream writer trace

Searched repository references to both physical/model names. Relevant runtime
references are the two readers above; schema and migrations create the tables,
indexes, RLS policies and capability CHECK vocabulary. The capability vocabulary
comment at backend/src/common/capabilities/research-supervision.capabilities.ts:6-8
also states that no grant source exists yet. Test fixtures and migration test
SQL are not production issuers. This is a static trace, not a statement about
live database contents. No hosted provider or credentials were accessed.

## Job order, implementation and limits

J016: added panelAvailability() and requirePanelLifecycle() in
backend/src/university/panels/research-governance-availability.service.ts:11-22.
The answer names both appointment and ending as unavailable; mutations throw
ServiceUnavailableException (503) with stable code
RESEARCH_PANEL_LIFECYCLE_NOT_AVAILABLE. Neither an empty membership list nor
an office role is represented as appointment authority.

J017: added capabilityAvailability() and requireCapabilityLifecycle() in the
same file:24-35. The answer names independent bootstrap/delegation approval;
issue/revoke refuse with 503 and RESEARCH_CAPABILITY_LIFECYCLE_NOT_AVAILABLE.
The existing research.grant.issue data-purpose capability is not reused as a
bootstrap. Revocation is not claimed to be implemented.

Both guards are intentionally unconditional while the owner-marked decision is
unresolved. They take no caller-selected authority input and have no database
or provider dependency; no protected identities are reflected in the refusal.
Readiness responses are fresh objects, so changing one cannot admit another
request. No records are moved, rewritten, deleted or seeded.

## Executed verification

Prerequisite command (root):
CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
Output: Lockfile is up to date, resolution step is skipped
Last line: Done in 1m 33.2s

### Break-and-restore proof — both jobs

Mutation: temporarily remove `throw` from both guard methods, retaining the
exception construction. No assertion was removed or narrowed.

Command (from root):
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && cd backend && NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 pnpm exec jest --runTestsByPath src/university/panels/research-governance-availability.service.spec.ts --maxWorkers=3

Expected failing evidence:
Tests:       2 failed, 4 passed, 6 total
Received constructor: Error
Last line: Ran all test suites within paths "src/university/panels/research-governance-availability.service.spec.ts".
The failed assertions specifically require ServiceUnavailableException instead
of allowing execution to continue. Both guards were then restored.

Restored command (backend cwd, following a successful memory guard):
NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 pnpm exec jest --runTestsByPath src/university/panels/research-governance-availability.service.spec.ts --maxWorkers=3 --coverage --coverageDirectory="$TMPDIR/cov-university-panels-1222" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='university/panels/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Test Suites: 1 passed, 1 total
Tests:       6 passed, 6 total
Statements   : 100% ( 8/8 )
Branches     : 100% ( 0/0 )
Functions    : 100% ( 4/4 )
Lines        : 100% ( 6/6 )
Last line: Ran all test suites within paths "src/university/panels/research-governance-availability.service.spec.ts".

Coverage JSON read: all eight statement counters and four function counters
are positive. Uncovered changed source lines: none. Scope is ONLY panels/;
whole-university base/current coverage comparison was not run and is not claimed.
The base has no panels/ source. Whole-backend canonical coverage remains an
integration-owner follow-up, not proven by this diagnostic run.

Changed-file lint (backend cwd, following successful memory guard):
nice -n 10 pnpm exec eslint src/university/panels/research-governance-availability.service.ts src/university/panels/research-governance-availability.service.spec.ts --max-warnings=0
First attempt: 1 error, 0 warnings (prettier line wrapping in the test).
Wrapped the Error constructor and reran the same check successfully.
Final output: PASS: panels changed-file ESLint (2 files)

Isolated type check (backend cwd, following successful memory guard):
nice -n 10 pnpm exec tsc --noEmit --incremental false --skipLibCheck --strict --experimentalDecorators --emitDecoratorMetadata --module commonjs --moduleResolution node --target ES2023 --esModuleInterop src/university/panels/research-governance-availability.service.ts src/university/panels/research-governance-availability.service.spec.ts
Final output: PASS: panels isolated TypeScript check (2 files; not whole-backend proof)

Root command: node scripts/check-backend-jest-mount-scope.mjs
Last line: PASS: 7072 backend jest specs read only inside backend/ (INV-VERIFY-097)

Root command: node --test scripts/script-tests-registered.test.mjs
Output: ℹ pass 15
Output: ℹ fail 0
Last line: ℹ duration_ms 151.264791

No database write or migration is added, so persistence replay and the
Postgres regression are not applicable to this diff. No new process handoff,
route or DTO exists, so contract generation/route-census changes are not needed.
No Docker, shared stack, whole suite or whole-project type check was run.

## Integration handoff

jobs_built: [] — only explicit unavailable responses, not either lifecycle.
rows_not_built:
- J016: governed panel appointment/end lifecycle awaits the Q3 owner-marked
  appointer/issuer ceremony. No appointment record producer built.
- J017: governed capability issue/revoke lifecycle awaits independently
  authorized bootstrap, delegation and revocation issuer ceremony. No grant
  record producer built.

catalogue_entries_needed:
- None introduced by this diff. Future panel appointment/end and capability
  issue/revoke operations need owner-catalogued identifiers and independent
  admission; these names describe work, not invented catalogue IDs.

module_registration_needed:
- backend/src/university/university.module.ts, UniversityModule.providers:
  register ResearchGovernanceAvailabilityService from panels/ when wiring the
  refusal projection. Existing app.module.ts registration need not change.

wiring_needed:
- backend/src/university/university-research-authority.service.ts,
  UniversityResearchAuthorityService.status: integrate lifecycle availability
  only after its existing access and project-scope checks; do not replace the
  existing per-action authority verdicts with this lifecycle status.
- backend/src/university/university-research-authority.controller.ts,
  UniversityResearchAuthorityController.status, and its response DTO in
  dto/university-research-authority.dto.ts: the integration owner must design
  and publish the availability projection and regenerate contracts. This diff
  deliberately does not alter their public response shape.
- The portal integration owner must render the two unavailable messages in
  the relevant research management surface. No matching existing authority
  status caller was found in portal source; no screen delivery is claimed.
- After lifecycle authorization is approved, research review and capability
  readers must consume appended end/revocation facts with immediate rechecks.
  This diff does not revoke or alter historical/live rows.

migrations: []
follow_ups:
- Resolve Q3's persisted school-named research issuer source; follow A2 (no
  implicit administrator/platform authority and no self-appointment).
- Build append-only decision facts with reason, actor, effective window,
  evidence/provenance and supersession; preserve in-flight policy versions.
- Integrate and verify generated-contract client handoff and visible refusal.
- Run equal-selector university base/current coverage and canonical gates at
  the integration boundary. No local partial result establishes release status.

## LESSONS

- Owner-marked recommendation mistaken for authority | keep both writers
  absent and add explicit refusal | task prompt:42-44 and Q3:24-28 distinguish
  direction from authority | guard tests assert actual exception/status/body |
  removing both throws fails two tests; restoring passes all six.
- Formatting not checked before a passing test run | wrap the test's Error
  constructor | backend/eslint.config.mjs:45 enforces Prettier | changed-file
  ESLint | first lint failed, restored format passed.
- Terminal cwd persists into file tools | use absolute paths for subsequent
  edits | terminal tool's cwd contract | failed patch is atomic and requires
  reread | restore patch first failed with backend/backend path, then full
  source reread and absolute patch restored both guards before passing tests.
- Terminal TMPDIR differed from advertised Hermes scratch | move only this
  job's coverage artifacts into Hermes scratch | terminal environment was
  observed with printf | read exact coverage-final.json after relocation |
  all source statement/function counters were positive.
- Persistent Python tool kernel was evicted | re-import read_file explicitly |
  execute_code reports state_lost | explicit import before tool calls | the
  retried batch completed; no code or evidence was invented from missing state.

## R2 continuation — A2 answers applied

Continuation base: b8896fb3f69ba71d383be1b1800074b3430665c1.
The preceding round is historical evidence, not this round's authority decision.
The continuation brief explicitly supersedes the Q3 owner classification:
schools/institutions name independent approvers; no implicit administrator or
platform power and no self decision. The absence of an issuer no longer stops
the lifecycle implementation. The original availability service and its stable
503 refusals are retained unchanged.

verdict: PARTIAL. Both in-lane lifecycle providers are implemented and locally
tested; neither a reachable public lifecycle nor release readiness is claimed.
Shared reader wiring MUST precede any writer exposure: legacy readers do not
yet consume the appended ending facts.

### Job order and implementation

J016: ResearchGovernanceService.decide with action appoint creates the scoped
research_panel_members row and its attributed governance fact in one Serializable
transaction. Action end appends a reasoned, effective-dated fact linked to the
original decision/resource. It never edits/deletes the original membership.
Panel staff is resolved server-side from the named subject's tenant/school;
project school is derived through enrolment/programme, not a nonexistent project
organization column. A missing subject, project or staff returns the same code.

J017: the same provider's issue action creates research_capability_grants only
for the existing closed research capability vocabulary. Revoke appends a linked
ending with the same subject, capability, scope and original effective end.
ResearchGovernanceEndingService.isEnded provides the tenant/school/resource
predicate for immediate reader rechecks, including scheduled effective endings.
An ending remains terminal; it never revives the original row after valid_to.

Both paths require an exact independently issued access_grants operation at
the leaf school, ACTIVE status, a current window and no effective revocation.
MFA-conditioned grants cannot be used without their separate ceremony (only
NONE qualifies here). No role label grants approval. Self decisions are denied
before reading grants. Decisions require reason, evidence, provenance and an
explicit finite window; backdating is refused. The exact request and actor are
bound to tenant-scoped intents; changed replay conflicts. Concurrent uniqueness
or serialization failures return RESEARCH_GOVERNANCE_RETRY, never fake success.
Successful writes reuse writeAuditWithFact, transactionally; authorization
denials emit a payload-free warning. No institution policy values are invented.

Patterns: backend/src/auth/role-grants/role-grant-issue.helper.ts:29-37,95-124
(school-named grant facts and independent issuance), schema.prisma:21623-21672
(effective grants and appended revocations), university-research-progress-rule.service.ts:58-89
(append-new-version plus shared chained audit), and
university-research-project-scope.helper.ts:37-59 (project scope through enrolment).
Requirements remain feature 77 FR-001/002/005/007/022 and standing answers A2/A3/A4/A6;
BLUEPRINT.md:5491-5518 is design input only, not activation authority.
Existing INV-AUTHZ-001, INV-TENANCY-001/002 and append-only history requirements
are applied; no new platform-invariant clause or policy value is introduced.

Changed source files are the six new research-governance command, authority,
write, service, ending-service and service-spec files under panels/. Prisma
receives an additive research_governance_decisions model only. The new migration
creates only its own table, index, function and triggers; tenant/school composite
FK, subject/actor inequality, effective-window/shape checks, unique intent and
unique supersession, RLS and denied direct client privileges protect the facts.
There is no data rewrite, migration of existing rows, or altered existing object.

### Executed R2 receipts

Prerequisite (root): CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
Output: Lockfile is up to date, resolution step is skipped
Last line: Done in 27.6s
Prisma generation used DOTENV_CONFIG_PATH=/dev/null on the subsequent explicit run.

Mutation proof, both jobs: replace the final missing/revoked-approver throw in
requireGovernanceApprover with return 'mutation-approver'. No assertion changed.
Backend command (after the memory guard):
NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 pnpm exec jest --runTestsByPath src/university/panels/research-governance.service.spec.ts --maxWorkers=3
Expected output: Tests:       3 failed, 40 passed, 43 total
Specific failure: Received promise resolved instead of rejected
Failures: appointment without grant, issuance without grant, revoked approver.
The throw was restored before any passing coverage run.

Restored focused run (backend, after memory guard):
NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 pnpm exec jest src/university/panels --maxWorkers=3 --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/cov-university-panels-r2 --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='university/panels/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
Output: Tests:       49 passed, 49 total
Statements   : 100% ( 101/101 )
Branches     : 98.03% ( 100/102 )
Functions    : 100% ( 15/15 )
Lines        : 100% ( 93/93 )
Last line: Ran all test suites matching src/university/panels.
After this diagnostic run, payload-free denial logging and its assertion were
added; the final whole-module run below covers that final source.

Final current module command (backend, after memory guard):
NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 pnpm exec jest src/university --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/cov-university-panels-r2-current --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='university/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.repo-contract.test.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
Statements   : 98.96% ( 11060/11176 )
Branches     : 86.63% ( 4635/5350 )
Functions    : 99.94% ( 1696/1697 )
Lines        : 99.28% ( 10290/10364 )
Test Suites: 277 passed, 277 total
Tests:       2464 passed, 2464 total
Last line: Ran all test suites matching src/university.

Base: git archive b8896fb3f6 backend into
/Users/milton/.hermes/cache/scratch/panels-base.WpDB4R with dependency symlinks.
The first pnpm invocation attempted a standalone automatic install (not a valid
locked comparison): Error: ERR_PNPM_IGNORED_BUILDS. Its coverage is not relied on.
Canonical root dependencies were repaired with:
CI=true DOTENV_CONFIG_PATH=/dev/null timeout 300 pnpm install --frozen-lockfile --prefer-offline
Output: Lockfile is up to date, resolution step is skipped
Output: backend postinstall: ✔ Generated Prisma Client (v7.10.0) to ./../node_modules/.pnpm/@prisma+client@7.10.0_prisma@7.10.0_@types+node@25.9.9_@types+react-dom@19.3.0_@types+react@1_jgt2ec5ikmjl3xeal464snldqi/node_modules/@prisma/client in 94.69s
Last line: Done in 1m 58.9s

Final base command (scratch backend, after memory guard; direct Jest avoids the
standalone pnpm auto-install; identical selector/collection/exclusions):
NODE_PATH=/Users/milton/Projects/BrightPath-runtime/work/w-bld-module-build-university-panels-1222/node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 node ./node_modules/jest/bin/jest.js src/university --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/cov-university-panels-r2-base --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='university/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.repo-contract.test.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
Statements   : 98.95% ( 10965/11081 )
Branches     : 86.4% ( 4531/5244 )
Functions    : 99.94% ( 1685/1686 )
Lines        : 99.27% ( 10201/10275 )
Test Suites: 276 passed, 276 total
Tests:       2421 passed, 2421 total
Last line: Ran all test suites matching src/university.

Coverage JSON verification (root):
node docs/evidence/module-build-university-panels-coverage-proof.mjs /Users/milton/.hermes/cache/scratch/cov-university-panels-r2-base/coverage-final.json /Users/milton/.hermes/cache/scratch/cov-university-panels-r2-current/coverage-final.json
PASS: university statements base 10965/11081 -> current 11060/11176; no decrease
PASS: all 95 new source statements and 11 new functions covered; uncovered changed lines: none
No new source statement depends solely on a database integration spec.
This diagnostic module comparison does not replace canonical backend coverage.

Persistence command (root, after memory guard):
nice -n 10 node docs/evidence/module-build-university-panels-persistence.mjs
PASS: whole-chain PGlite replay (736 migrations, zero failures)
PASS: appoint/end and issue/revoke persist linked reasoned facts; original grants unchanged
PASS: self-decision, missing reason, unknown capability, duplicate ending, invalid window and reused intent refused
PASS: UPDATE, DELETE and TRUNCATE refuse append-only history
Last line: PASS: RLS enabled and authenticated business-data access refused
The probe performs actual SQL writes/readbacks on the replayed schema; provider
unit tests separately exercise the production Prisma calls and shared audit
writer binding. It is not a Prisma-to-Postgres concurrency or transport proof.

Final lint/type checks (backend, after memory guard):
nice -n 10 pnpm exec eslint src/university/panels/research-governance*.ts --max-warnings=0
PASS: panels changed-file ESLint
NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm exec tsc --noEmit --incremental false --skipLibCheck --strict --experimentalDecorators --emitDecoratorMetadata --module commonjs --moduleResolution node --target ES2023 --esModuleInterop src/university/panels/research-governance*.ts
Last line: PASS: panels isolated TypeScript (not whole-backend proof)

Root gate receipts:
node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs
selftest OK: 38 probe and ratchet cases hold
tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9298 tenant-scoped calls scanned
node scripts/security-inventories.mjs --check
Last line: security inventories: current
node scripts/check-backend-jest-mount-scope.mjs
Last line: PASS: 7073 backend jest specs read only inside backend/ (INV-VERIFY-097)
node --test scripts/script-tests-registered.test.mjs
Output: ℹ pass 15
Output: ℹ fail 0
Last line: ℹ duration_ms 236.048209
node --check on both new evidence .mjs files and git diff --check: exit 0, no output.

### Integration handoff / remaining work

jobs_built:
- J016: in-lane appointment/end provider and persisted decision facts; tests in
  panels/research-governance.service.spec.ts (shared 43 behaviour cases).
- J017: in-lane capability issue/revoke provider and persisted decision facts;
  same spec, plus real SQL persistence/append-only/RLS probe.

rows_not_built:
- J016/J017 reachable endpoints and clients: shared wiring/contract/catalogue
  ownership is outside this lane, not an unanswered Q3 decision.
- Existing-row ending/import/reconciliation: no legacy row is rewritten or
  assigned invented provenance. Ending requires a decision this provider wrote.

catalogue_entries_needed:
- Panel appointment/end and capability issue/revoke operations; exact approval
  operation strings in the grant check are research.panel.appoint,
  research.panel.end, research.capability.issue, research.capability.revoke.
  Catalogue owner supplies typed release bindings before route admission.

module_registration_needed / wiring_needed:
- backend/src/university/university.module.ts UniversityModule.providers:
  register ResearchGovernanceService and ResearchGovernanceEndingService;
  keep ResearchGovernanceAvailabilityService's refusal boundary.
- backend/src/university/university-research-review.helper.ts findLivePanelRow:
  reject effective endings with ResearchGovernanceEndingService.isEnded before
  returning authority. Its review, correction, proposal-version and access-helper
  callers must retain exact project/version/relationship scope.
- backend/src/university/university-research-capability.service.ts holdsCapability:
  exclude effectively revoked grant resource IDs using the ending service on
  every boundary. Do not expose writers until both reader changes are tested.
- Shared university authority status/controller/DTO plus approved web/native
  callers: publish lifecycle transport and loading/empty/error/refusal states,
  generate projections canonically and prove exact wire fields. No route, DTO,
  client or release-catalogue file was changed here.

migrations:
- supabase/migrations/20261222151000_research_governance_decisions.sql

follow_ups:
- approver_grant_issuer: existing access_grants is the school-named store, but
  the first-school role issuer's closed catalogue does not issue these four
  research approval operations. Supply the independently administered research
  family issuer; seeded grants in tests do not constitute that product issuer.
- Migration owner regenerates review declarations/restore notes and inventories;
  no canonical declaration or generated contract was hand-edited here.
- Run real-Postgres regression/concurrency and canonical production-build gates
  in the integration lane. scripts/run-r124-finance-postgres-regression.sh was
  NOT run: it creates Docker containers, explicitly forbidden by this job's
  no-Docker pre-flight restriction. No Docker/stack/migration deployment used.

### LESSONS (R2)

- Standalone scratch pnpm auto-install | repaired root frozen dependencies and
  reran base via direct Jest | scratch lacks workspace/lock context | direct
  runner plus identical selector | invalid attempted install is retained above;
  final base/current JSON comparison passes with the canonical install restored.
- Incomplete real-schema fixture | supply legacy public.users and the leaf
  schools profile | baseline staff_user_id_fkey references public.users, while
  organization/school pairing is deferred | whole-chain persistence probe |
  first runs refused the missing FK/profile; final probe persists all four facts.
- Ambient SQL timezone | explicitly SET TIME ZONE UTC in the synthetic probe |
  bare SQL dates used host-zone instants | exact unchanged valid_to assertion |
  initial actual 2027-01-23T06:00:00.000Z versus expected midnight; assertion
  unchanged, explicit fixture timezone makes final probe pass.
- Ambient restricted-role search_path | schema-qualify authenticated probe |
  unqualified name hid the table instead of testing ACLs | require permission
  denied, not any error | initial relation-does-not-exist refused by assertion;
  final schema-qualified privilege proof passes.
- Long-line file preview is not complete JSON | coverage-proof.mjs parses real
  coverage files | file reader reports truncated_lines despite total_lines |
  assert every new source counter and rational coverage comparison | preview
  parse failed; final executable JSON analysis reports no uncovered changed lines.
- Patch against formatted text | reread and patch actual context | automatic
  formatting changed wrapping | tool patch is atomic | failed patch changed
  nothing; restored authorization was tested before final receipts.
