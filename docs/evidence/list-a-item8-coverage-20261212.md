# Item 8 List-A web journey handoff — 2026-12-12

Rounds 1/2 base: aa367e682d, test/list-a-coverage-20261212. Round 3 replays the work onto batch 74 final (521312b738), on feature/i8-list-a-r2-on-b74-20261212. Local implementation and diagnostic checks only; no staging journey was executed by this worker. The CTO owns the staging-B runner and its resulting evidence. Run the complete specs below, not only a later test selected by grep: the session, academic setup and invitation journeys have serial prerequisites.

## Per-requirement acceptance state

- BP-PRINCIPAL-BIND-001: NOT_PROVEN pending the CTO staging run. Added seed-bound teacher identity/reload, a second authenticated identity's self-only lookup and disabled-link refusal, and an actual setup-only provider identity with tenantId=null that is refused school access before invitation acceptance. Acceptance must read back the SAME subject and one teacher grant. The general principal-bindings endpoint remains a refusing stub (backend/src/identity/identity-account.service.ts:66-73); its refusal is not proof of an implemented positive general linking ceremony.
- BP-ENROLMENT-CREATE-001: NOT_PROVEN pending the CTO staging run. Creates a fresh learner through the UI, authorizes its own EXISTING_LEARNER_RECORD prerequisite under the existing synthetic published policy, creates an active membership in this run's published calendar/cohort, then reloads and re-reads both persisted rows with the original body intent_id AND a fresh HTTP Idempotency-Key for EACH read-back. The original implementation reused the transport identity, so the global interceptor returned its completed response without entering the service; it did not prove persisted state and the prerequisite stayed consumed=false in that cached response. No membership GET or placement form exists. Domain-intent replay must return every original membership field and timestamp; independent prerequisite replay must show consumed=true. Transport retries remain separately cached. No consumed seed enrolment is reused.
- BP-AUDIT-WRITE-001: NOT_PROVEN on pre-batch-74 staging; requires #894's atomic searchable audit dual write. The current publication path has persistAuditWrite inside the same transaction as publication and TransitionRecord (backend/src/attendance/attendance-policy-transition.helper.ts:71-107). The journey requires draft absence, exactly one publication fact, and actor/resource/time/UI-row correlation.
- BP-AUDIT-SEARCH-001: NOT_PROVEN on pre-batch-74 staging; requires #894 and the CTO staging run. Uses the same publication/search journey, not an unrelated existing audit row.
- BP-ACADEMIC-LEVEL-001: NOT_PROVEN; owner-only AC-005/006 dispositions remain open (docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:97-104). Feature 24 STRUCT-GLOBAL-AC-PENDING forbids activation while these cells are pending (features/feature-24-locale-policy.md:350). Admission unchanged.
- BP-ACADEMIC-SUBJECT-001: NOT_PROVEN; the same owner-only AC-005/006 decisions remain open (docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:122-138; features/feature-24-locale-policy.md:350). Admission unchanged.
- Role boundaries: NOT_PROVEN pending the CTO staging run of apps/portal/e2e/list-a-attendance.spec.ts (teacher/operator), apps/portal/e2e/list-a-learners.spec.ts (school administrator), and apps/portal/e2e/list-a-role-boundaries.spec.ts (finance preparer/approver). Each of the five journeys now attempts the operation named in its title through the actual portal API client bundled from repository source and executed inside the role's page (same-origin /api, session cookie, client-derived CSRF). Teacher and operator attempt attendance-policy draft creation; both finance roles attempt a grade draft on the assigned teacher's seeded assessment; the school administrator attempts a PLATFORM grant to the teacher. Authorized observers compare policy versions, the complete grade cohort/version projection, or the recipient's complete capability projection before and after. Other denied screens in those journeys retain presentation-only coverage. The PLATFORM request is refused by the purpose guard (AUTH.ELEVATION.REQUIRED), which independently checks live operator authority and tenantless scope at use time; this is not evidence that the grant service was reached. No staging pass is claimed and NOT_PROVEN remains in every title.

## Why level/subject admission was not changed

`git log -S LOCALE_LEVEL_STRUCTURE -- backend/src/locale-policy/locale-policy-operations.catalogue.ts` identifies 34530645dc as the introduction; the catalogue still requires release receipts and fully dispositioned applicability cells (lines 11-14, 159-169). The release catalogue intentionally lists these bindings without enabling them (backend/src/release-catalogue/release-catalogue.entries.ts:2721-2724). The feature specification's owner-only decision and PROFILE-R2 items 11/12 explicitly retain the pending cells. PROFILE-R1 is design approval that enables nothing (PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:3); PROFILE-R2 remains DRAFT — NOT SIGNED (:3). This is an owner gate, not an accidental omitted sibling admission. No flag, gate, baseline, generated contract or backend implementation was changed.

## Exact specs and titles for the CTO runner

Use the repository staging-B runner with its existing credentials/fixtures and at most two Playwright workers. This worker has not invoked that runner. The files are:

    apps/portal/e2e/list-a-session.spec.ts
    apps/portal/e2e/list-a-recovery-acceptance.spec.ts
    apps/portal/e2e/list-a-learners.spec.ts
    apps/portal/e2e/list-a-attendance.spec.ts
    apps/portal/e2e/list-a-role-boundaries.spec.ts

The relevant exact test titles follow. Full-file execution retains earlier serial setup tests.

### apps/portal/e2e/list-a-session.spec.ts (declared in list-a-principal-binding.ts)

    BP-PRINCIPAL-BIND-001: the signed-in synthetic teacher is the seed-bound principal and remains that principal after a reload

    BP-PRINCIPAL-BIND-001: a second signed-in provider identity cannot read the teacher identity or change either session through the disabled linking endpoint (NOT_PROVEN for general linking: IdentityAccountService.bind is a refusing stub)


### apps/portal/e2e/list-a-recovery-acceptance.spec.ts (declared in list-a-recovery-acceptance.spec.ts)

    BP-PRINCIPAL-BIND-001 BP-INVITATION-ISSUE-001 BP-INVITATION-ACCEPT-001: a setup-only provider identity is refused school access and unapproved binding, then invitation acceptance binds that same subject to one teacher grant read back by the administrator


### apps/portal/e2e/list-a-learners.spec.ts (declared in list-a-enrolment.ts)

    BP-ENROLMENT-CREATE-001: an administrator authorizes a prerequisite for a fresh learner, places it in this run's published cohort and reads the same active membership back by durable intent replay


### apps/portal/e2e/list-a-attendance.spec.ts (declared in list-a-audit.ts)

    BP-AUDIT-WRITE-001 BP-AUDIT-SEARCH-001: draft has no audit fact; publication writes exactly one actor/resource/time-bound fact found by audit search (NOT_PROVEN on pre-batch-74 staging: requires #894 audit dual write)


### apps/portal/e2e/list-a-learners.spec.ts (declared in list-a-academic.ts)

    BP-ACADEMIC-LEVEL-001: NOT_PROVEN (owner-only AC-005/006 dispositions remain open: PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:97-104; feature-24-locale-policy.md:350 forbids activation). The level screen shows the release-disabled state

    BP-ACADEMIC-SUBJECT-001: NOT_PROVEN (owner-only AC-005/006 dispositions remain open: PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:122-138; feature-24-locale-policy.md:350 forbids activation). The subjects screen shows the release-disabled state


### apps/portal/e2e/list-a-attendance.spec.ts (policy role boundaries)

    BP-ATTENDANCE-POLICY-001 (backend refusal assertions added; staging NOT_PROVEN): the teacher is turned away from the attendance policy screen, the school access screen and the fee drafts screen

    BP-ATTENDANCE-POLICY-001 (backend refusal assertions added; staging NOT_PROVEN): the platform operator is turned away from school screens: attendance policy, learner onboarding, teacher grade entry and fee drafts

### apps/portal/e2e/list-a-learners.spec.ts (school administrator role boundary)

    BP-GRANT-ISSUE-001 (platform scope; backend refusal assertions added; staging NOT_PROVEN): the school administrator is turned away from the platform access screen that only the platform operator holds

### apps/portal/e2e/list-a-role-boundaries.spec.ts (finance role boundaries)

    BP-GRADE-DRAFT-001 (backend refusal assertions added; staging NOT_PROVEN): the finance preparer is turned away from teacher grade entry, attendance policy, school access and learner onboarding

    BP-GRADE-DRAFT-001 (backend refusal assertions added; staging NOT_PROVEN): the finance approver is turned away from teacher grade entry, attendance policy, school access and learner onboarding

## Local verification

- `pnpm --filter @brightpath/portal exec tsc --noEmit -p tsconfig.e2e.json`: PASS (run through nice after mem-guard reported OK).
- `pnpm --filter @brightpath/portal exec eslint --no-ignore --max-warnings=0` over all changed e2e files: PASS. The portal config normally ignores e2e; --no-ignore ensures these files were actually linted. The strict role config additionally passed for all changed e2e files except the invitation spec, which retains its existing OQ-96-MASK test.fixme and was linted with the portal rules instead; no rule was changed or suppressed.
- `pnpm --filter @brightpath/portal exec tsx --test --test-concurrency=1 e2e/enrolment-journey-evidence.check.ts e2e/attendance-policy-audit.check.ts e2e/roster-journey-input.check.ts`: 30 pass, 0 fail, 0 skipped. These are local unit fixtures/wiring checks, NOT staging web results.
- `git diff --check`: PASS before handoff.
- Targeted backend diagnostic: `pnpm --filter backend exec jest --runTestsByPath src/attendance/attendance-authoritative-audit.spec.ts --maxWorkers=3` passed twice (20 tests per run), with `NODE_PATH` pointing at the installed tslib@2.8.1 package as documented in CLAUDE.md. The first attempt failed before running tests with `Cannot find module 'tslib' from 'audit/audit-search.service.ts'`; the documented module-resolution fix was applied without changing files. The passing runs include deliberate audit-write failure cases. This is not a canonical whole-backend receipt.
- Round 1 did not change backend source, endpoints or DTOs; its checks above are historical diagnostic evidence, not the round-2 receipt below.

Existing invariants exercised: INV-VERIFY-003/005 (nonvacuous, product-bound evidence), feature 21 FR-023 (principal binding), feature 22 BP-ENROLMENT-CREATE-001 (separate authorized placement), feature 24 FR-008 / STRUCT-GLOBAL-AC-PENDING (owner admission), INV-TRUTH-036 (publication audit). Round 2 adds INV-VERIFY-161 for transport/domain replay and backend role-refusal evidence; no activation decision changes.

## Round 2 local verification and mutation evidence

The worker first ran `cd backend && ./node_modules/.bin/prisma generate` successfully.
After that, `NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 ./node_modules/.bin/tsc --noEmit -p tsconfig.build.json` printed `PASS: backend production type-check after prisma generate` (the PASS line was conditional on the compiler exiting zero).
`NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 node scripts/check-openapi-freshness.mjs` printed `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
No endpoint or DTO changed, so no generated client or contract file was edited.
The batch-74 principal-budget helper and spec are deliberately untouched (blockers b/c belong to CTO assembly).

Targeted backend regression (diagnostic, not canonical whole-backend evidence):

    NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" nice -n 10 ./node_modules/.bin/jest --runTestsByPath src/enrolment-create/enrolment-http-replay.spec.ts --maxWorkers=3

Test: `fresh transport identities read the consumed prerequisite and same membership through the services`.
Real HTTP controllers, enrolment services, locking helper and IdempotencyInterceptor run; persistence, audit delivery and authenticated grant discovery are fixtures.
The passing test printed `OWN_PREREQUISITE_REPLAY service_consumed=true http_consumed=true authorize_calls=2` and `Tests:       1 passed, 1 total`.
It also verifies that the original HTTP retry stays cached with consumed=false, fresh HTTP membership replay enters the service twice, and each domain row exists exactly once.
Mutation: reusing `idem-prerequisite-1` for the final read-back produced `Tests:       1 failed, 1 total`, with expected consumed=true / received consumed=false. The fresh transport identity was restored.

Portal checks:

    pnpm --filter @brightpath/portal exec tsx --test --test-concurrency=1 e2e/enrolment-http-replay.check.ts e2e/role-boundary-evidence.check.ts

The replay checks execute the actual BFF helper functions and inspect BOTH journey read-back call sites.
Mutation: reverting both fresh HTTP arguments failed with `AssertionError [ERR_ASSERTION]: replay must bypass the HTTP response cache`.
The role-evidence checks reject HTTP 200, changed authoritative state and unrelated ceremony/configuration refusals; they also check all five journey call sites.
Mutation: neutralizing the status comparison failed with `AssertionError [ERR_ASSERTION]: Missing expected rejection.` (expected `/HTTP 403/`). Neutralizing the before/after comparison independently failed with the same message (expected `/must not change/`). Both comparisons were restored.
The Chromium transport check runs the actual bundled portal API client against an explicitly synthetic loopback fixture server with an HttpOnly cookie, verifies the CSRF and idempotency headers and absence of Authorization, and receives an HTTP 403. It is NOT a staging/backend authorization result. Its initial malformed session fixture was corrected to the existing session wire contract; no production client code was weakened.

Restored verification: the two new portal check files plus `enrolment-journey-evidence.check.ts` reported `ℹ pass 15`, `ℹ fail 0`, `ℹ skipped 0`; the restored HTTP regression again reported `Tests:       1 passed, 1 total`. Portal e2e tsc, strict role-config lint over all changed e2e files, backend production tsc and backend regression lint all exited zero. Memory guard ran before heavy checks; nice and the requested worker/heap limits were used. These local results do not establish staging acceptance or canonical backend convergence.

The first spec-traceability run rejected uncollected portal check citations. Round 2 therefore wires the two new check files into existing gate [70] using the existing nonvacuous test-floor helper, with floors 2 and 3 (no existing floor changed). The actual helper and new section were executed in isolation, not the whole gate script: `PASS (2/2, floor 2)` and `PASS (3/3, floor 3)`. The next `node scripts/check-spec-traceability.mjs` run printed `PASS`; `bash -n scripts/ci-local-gates.sh` and `git diff --check` also passed. No staging spec is falsely cited as a CI-collected test.

The role journeys additionally require the authorized observer principals and `E2E_TEACHER_GRADE_ASSESSMENT_ID`. The existing gate reports missing prerequisites, never a passing undeclared journey. In round 3 run the complete attendance, learners and role-boundary specs on staging B with at most two workers; retain NOT_PROVEN until the CTO result is available.

## Round 3 administrator-session budget

Before and after the replay, the administrator sign-in files are exactly
`list-a-attendance.spec.ts`, `list-a-grades.spec.ts`, and `list-a-learners.spec.ts`.
The school administrator boundary stays in learners; teacher/operator policy
boundaries move to attendance, whose existing administrator session observes
the policy state. Finance boundaries remain in role-boundaries without an
administrator fixture. The unchanged harness enforces the three-file ceiling.
The role-evidence check now asserts exact wiring and NOT_PROVEN counts per
destination and rejects duplicate declarations/titles across list A specs.
Gate [70] and INV-VERIFY-161 retain both replay/refusal check entry points;
neither gate entry point moved. Earlier round-2 results above are historical,
not a round-3 verification receipt.

### Round 3 local verification (this replay)

Each heavy check ran after mem-guard returned OK, through `nice -n 10`.
The gate [70] environment was copied from `scripts/ci-local-gates.sh:2328-2332`;
the package's `e2e:roles:verify` runs `harness.check.ts` through
`e2e:roles:check`, then the roles typecheck and lint. Only this named section,
not the complete gate script, was run.

- `env CI=true NO_COLOR=1 FORCE_COLOR=0 VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_PUBLISHABLE_KEY=eyJhbG...ting VITE_SUPABASE_PROJECT_ID=local nice -n 10 pnpm --filter @brightpath/portal e2e:roles:verify`: `ℹ tests 305`, `ℹ pass 305`, `ℹ fail 0`, `ℹ skipped 0`; subsequent roles typecheck and lint exited zero.
- The same environment with `nice -n 10 pnpm --filter @brightpath/portal exec tsx --test --test-concurrency=1 e2e/harness.check.ts`: `ℹ pass 33`, `ℹ fail 0`, `ℹ skipped 0`.
- `nice -n 10 apps/portal/node_modules/.bin/tsx --test --test-concurrency=1 --test-reporter=tap apps/portal/e2e/role-boundary-evidence.check.ts`: `# pass 3`, `# fail 0`, `# skipped 0`. A temporary second teacher journey declaration made this check fail with `not ok 2 - all five role journeys wire their named operation to backend and state assertions` and `2 !== 1`. Removing the duplicate restored the passing result above.
- `nice -n 10 apps/portal/node_modules/.bin/tsx --test --test-concurrency=1 --test-reporter=tap apps/portal/e2e/enrolment-http-replay.check.ts`: `# pass 2`, `# fail 0`, `# skipped 0`.
- `nice -n 10 pnpm --filter @brightpath/portal e2e:roles:typecheck`: exit zero; conditional receipt `PASS: gate-70 portal roles e2e typecheck`.
- `nice -n 10 pnpm --filter @brightpath/portal exec tsc --noEmit -p tsconfig.e2e.json`: exit zero; conditional receipt `PASS: complete portal e2e typecheck`.
- `nice -n 10 pnpm --filter @brightpath/portal exec eslint --no-ignore --max-warnings=0` over all 18 e2e files changed relative to batch 74 final: exit zero, conditional receipt `PASS: portal-config ESLint over all 18 changed e2e files`. This is the portal configuration, not the separate role configuration; no rule/configuration was changed or suppressed. This fresh receipt supersedes the prior round's lint claims.
- `cd backend && NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" nice -n 10 npx jest src/enrolment-create/enrolment-http-replay.spec.ts --maxWorkers=3`: `Test Suites: 1 passed, 1 total`, `Tests:       1 passed, 1 total`; `OWN_PREREQUISITE_REPLAY service_consumed=true http_consumed=true authorize_calls=2`.
- `git diff --check && bash -n scripts/ci-local-gates.sh && node scripts/check-spec-traceability.mjs`: exit zero, final `PASS` (rerun from the repository root after an initial wrong-directory shell syntax check could not locate the script).

These are local diagnostic/static receipts, not staging journey acceptance,
a canonical whole-backend receipt, or full-CI convergence. Batch 74 final's
principal-budget helper/spec and operation catalogue remain outside this diff.
