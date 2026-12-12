# Item 8 List-A web journey handoff — 2026-12-12

Base: aa367e682d, test/list-a-coverage-20261212. Local implementation and diagnostic checks only; no staging journey was executed by this worker. The CTO owns the staging-B runner and its resulting evidence. Run the complete specs below, not only a later test selected by grep: the session, academic setup and invitation journeys have serial prerequisites.

## Per-requirement acceptance state

- BP-PRINCIPAL-BIND-001: NOT_PROVEN pending the CTO staging run. Added seed-bound teacher identity/reload, a second authenticated identity's self-only lookup and disabled-link refusal, and an actual setup-only provider identity with tenantId=null that is refused school access before invitation acceptance. Acceptance must read back the SAME subject and one teacher grant. The general principal-bindings endpoint remains a refusing stub (backend/src/identity/identity-account.service.ts:66-73); its refusal is not proof of an implemented positive general linking ceremony.
- BP-ENROLMENT-CREATE-001: NOT_PROVEN pending the CTO staging run. Creates a fresh learner through the UI, authorizes its own EXISTING_LEARNER_RECORD prerequisite under the existing synthetic published policy, creates an active membership in this run's published calendar/cohort, then reloads and re-reads both persisted rows by same-intent command replay. No membership GET or placement form exists. Replay must return every original membership field and timestamp; independent prerequisite replay must show consumed=true. No consumed seed enrolment is reused.
- BP-AUDIT-WRITE-001: NOT_PROVEN on pre-batch-74 staging; requires #894's atomic searchable audit dual write. The current publication path has persistAuditWrite inside the same transaction as publication and TransitionRecord (backend/src/attendance/attendance-policy-transition.helper.ts:71-107). The journey requires draft absence, exactly one publication fact, and actor/resource/time/UI-row correlation.
- BP-AUDIT-SEARCH-001: NOT_PROVEN on pre-batch-74 staging; requires #894 and the CTO staging run. Uses the same publication/search journey, not an unrelated existing audit row.
- BP-ACADEMIC-LEVEL-001: NOT_PROVEN; owner-only AC-005/006 dispositions remain open (docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:97-104). Feature 24 STRUCT-GLOBAL-AC-PENDING forbids activation while these cells are pending (features/feature-24-locale-policy.md:350). Admission unchanged.
- BP-ACADEMIC-SUBJECT-001: NOT_PROVEN; the same owner-only AC-005/006 decisions remain open (docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:122-138; features/feature-24-locale-policy.md:350). Admission unchanged.
- Role boundaries: NOT_PROVEN pending the CTO staging run of apps/portal/e2e/list-a-role-boundaries.spec.ts. Its five existing journeys are unchanged and prove presentation-route refusals only, not backend authorization refusals.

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


### apps/portal/e2e/list-a-role-boundaries.spec.ts (declared in list-a-role-boundaries.spec.ts)

    BP-ATTENDANCE-POLICY-001 (route guard only; backend refusal NOT_PROVEN here): the teacher is turned away from the attendance policy screen, the school access screen and the fee drafts screen

    BP-GRANT-ISSUE-001 (platform scope; route guard only, backend refusal NOT_PROVEN here): the school administrator is turned away from the platform access screen that only the platform operator holds

    BP-GRADE-DRAFT-001 (route guard only; backend refusal NOT_PROVEN here): the finance preparer is turned away from teacher grade entry, attendance policy, school access and learner onboarding

    BP-GRADE-DRAFT-001 (route guard only; backend refusal NOT_PROVEN here): the finance approver is turned away from teacher grade entry, attendance policy, school access and learner onboarding

    BP-ATTENDANCE-POLICY-001 (route guard only; backend refusal NOT_PROVEN here): the platform operator is turned away from school screens: attendance policy, learner onboarding, teacher grade entry and fee drafts

## Local verification

- `pnpm --filter @brightpath/portal exec tsc --noEmit -p tsconfig.e2e.json`: PASS (run through nice after mem-guard reported OK).
- `pnpm --filter @brightpath/portal exec eslint --no-ignore --max-warnings=0` over all changed e2e files: PASS. The portal config normally ignores e2e; --no-ignore ensures these files were actually linted. The strict role config additionally passed for all changed e2e files except the invitation spec, which retains its existing OQ-96-MASK test.fixme and was linted with the portal rules instead; no rule was changed or suppressed.
- `pnpm --filter @brightpath/portal exec tsx --test --test-concurrency=1 e2e/enrolment-journey-evidence.check.ts e2e/attendance-policy-audit.check.ts e2e/roster-journey-input.check.ts`: 30 pass, 0 fail, 0 skipped. These are local unit fixtures/wiring checks, NOT staging web results.
- `git diff --check`: PASS before handoff.
- Targeted backend diagnostic: `pnpm --filter backend exec jest --runTestsByPath src/attendance/attendance-authoritative-audit.spec.ts --maxWorkers=3` passed twice (20 tests per run), with `NODE_PATH` pointing at the installed tslib@2.8.1 package as documented in CLAUDE.md. The first attempt failed before running tests with `Cannot find module 'tslib' from 'audit/audit-search.service.ts'`; the documented module-resolution fix was applied without changing files. The passing runs include deliberate audit-write failure cases. This is not a canonical whole-backend receipt.
- Backend source, endpoints and DTOs are unchanged; no generation or whole-backend-suite result is claimed.

Existing invariants exercised: INV-VERIFY-003/005 (nonvacuous, product-bound evidence), feature 21 FR-023 (principal binding), feature 22 BP-ENROLMENT-CREATE-001 (separate authorized placement), feature 24 FR-008 / STRUCT-GLOBAL-AC-PENDING (owner admission), INV-TRUTH-036 (publication audit). This change adds journey coverage, not a new invariant or an activation decision.
