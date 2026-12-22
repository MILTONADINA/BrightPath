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
