# Row proofs: grades approval, auth ceremony lifetimes, counselling, API sync, canonical controls (2026-11-27)

Scope: spec 01 FR-014, spec 05 FR-013, spec 10 FR-007 and FR-009, spec 57
FR-029, spec 97 FR-011. Measured with
`row-gaps-v2.py 01 05 10 57 97` on `feature/rows-c-mixed-20261127` (base
`115999edb9`). Result: no row is credited by this change. Each row below records
why, so the next owner starts from the exact blocker. Nothing was built, because
every blocker is either a requirement-id decision, a surface outside this lane
or an open owner decision. Building behaviour for a row that cannot be credited,
or adding an id that would let another feature's test credit the row, would be
an overclaim.

## Spec 01 FR-014 (LB-07-ACADEMIC): no single requirement id

- Row: the submitter MUST NOT approve their own grade; publication is an
  explicit act to authorized staff only; a published grade is corrected or
  withdrawn only by appending a reasoned version; no scale, weight, rounding,
  pass mark or quorum is invented.
- Id source: the row carries only the owner decision `LB-07-ACADEMIC`, which
  appears in neither `BLUEPRINT_RECONCILIATION.json` nor `BLUEPRINT.md`. The
  row is a summary over four requirements, so several fit and the spec does not
  choose: `BP-GRADE-APPROVE-001` (FR-008, self-approval), `BP-GRADE-PUBLISH-001`
  (FR-009, staff-only audience), `BP-GRADE-CORRECT-001` (FR-010) and
  `BP-GRADE-WITHDRAW-001` (FR-011).
- No id was added. Needs a decision: which requirement owns the row, or split
  the row by clause.
- Current code: the revision decision refuses the requester
  (`backend/src/grades/grades-revision-decision.helper.ts:57`,
  `revision.requested_by === args.userId`).

## Spec 05 FR-013 (AUTH-CEREMONY-LIFETIMES, OWNER-IDENTITY-001): no single requirement id

- Row: release-1 ceremony values come only from the approved profile (recovery
  link 1800 s, setup link 259200 s, 3 issuances per account and purpose per
  3600 s, 3 claim attempts, 3 verifications per 900 s). They are configuration,
  never code defaults.
- Id source: both labels are owner decisions. The values appear only in
  `docs/product/owner-decisions/` (`OWNER_DECISIONS_2026-10-07.md`
  the decision named AUTH-CEREMONY-LIFETIMES there, and in `OWNER-INVITE-001.md`). Several requirements fit:
  `BP-IDENTITY-RECOVERY-001` (recovery link and budgets), and the setup-link
  ceremony, which serves `BP-IDENTITY-PASSWORD-001` and invitation acceptance.
- No id was added. Needs a decision on the owning requirement.
- Current code: `backend/src/auth-ceremonies/fr-013-ceremony-lifetimes.spec.ts`
  and `fr-003-setup-link-issuance.spec.ts` already prove that the values are
  configuration with no code default. No ceremony code was changed and no limit
  was weakened.

## Spec 10 FR-007: no single requirement id; role-list routes remain outside the module

- Id source: this is a cross-cutting row with no id. Candidates are all six
  counselling requirements (`BP-COUNSEL-CASE-NOTE-001`, `-CASE-PRIVACY-001`,
  `-REFERRAL-001`, `-SUPPORT-PLAN-001`, `-DISCLOSE-001`,
  `-SAFEGUARDING-EVIDENCE-001`). Conflict row C1 cites
  `BP-COUNSEL-CASE-NOTE-AC-001` as the authority. Peer cross-cutting rows
  (feature-09 FR-024, the employment FR-020) also have no id. No id was added.
- Inside `backend/src/counseling/`, the role list is gone: the
  `FR-007.capability-plus-assignment.spec.ts` suite passes. Outside the module,
  `COUNSELING_ROLES` still authorizes counselling operations by role label:
  `backend/src/disciplinary/disciplinary-counseling.controller.ts:60,74`
  (`POST/GET /disciplinary/counseling`) and
  `backend/src/students/students-profile.controller.ts:57,102`
  (`/students/counseling/sessions`). Those directories are outside this lane.
  Until they move to capability plus assignment, "every counseling operation" is
  false. Even after an id is chosen, the row stays NOT_PROVEN until then.

## Spec 10 FR-009: one candidate id, but adding it would create a false credit

- Id source: house style across 16 feature specs gives profile-disabled rows
  `BP-RELEASE-AC-001`, which is defined in `docs/product/PRODUCT_SPEC.md`. It is
  the only fitting id.
- Collision: the credit counter (`p5-credit-rows.py`) matches titles across all
  backend specs, not per feature. The existing clinical title
  `backend/src/clinic-visits/clinical-release.FR-009.spec.ts:403`
  (`'BP-RELEASE-AC-001 FR-009: no clinical operation has a reachable success path...'`)
  carries no NOT_PROVEN. As soon as counselling FR-009 carried
  `BP-RELEASE-AC-001`, that title would credit the counselling row. I tried the
  edit, found the collision and reverted it, together with the NOT_PROVEN
  counselling title written for it.
- The row is also not met: `AppModule` imports `CounselingModule`
  unconditionally (`backend/src/app.module.ts:271`), and `backend/openapi.json`
  lists its paths. Routes, SDK operations and portal navigation therefore ship
  in the production artifact. The two role-list routes above also bypass
  `CounselingProfileGuard`. Inside the module, the guard denies every
  compiled-but-not-enabled operation (`FR-009.release-profile-denial.spec.ts`
  passes).
- Needs: (1) the clinic-visits owner adds a feature qualifier to that title, or
  the counter scopes titles per feature, before the id is added; (2) removal of
  the counselling routes from the production artifact. Removing them is an
  OpenAPI-breaking change, and the portal and SDK halves are outside this lane.

## Spec 57 FR-029: stays NOT_PROVEN (portal surface outside this lane)

- The ids are on the row. Every crediting title is `NOT_PROVEN (portal
  disable/purge of useOffline and stale service worker untested; three helper
  mutations survive)`. `apps/portal/src/hooks/useOffline.ts` still exists. The
  missing half is portal code and portal tests under `apps/portal/**`, which
  this job may not change. Unchanged.

## Spec 97 FR-011: stays NOT_PROVEN (owner decision OWNER-OUTCOME-001 open)

- The id `BP-PILOT-OUTCOME-001` is on the row. The release, marketing and
  school-facing copy-scan scope is OPEN under `OWNER-OUTCOME-001`
  (feature-97 open item 6), so the no-outcome-claim obligation is owner copy
  review, not backend behaviour. The existing NOT_PROVEN titles are honest.
  Unchanged.

## Mutation proofs

None. No row gained a crediting title, so there is no crediting assertion to
mutate.

## Part 2: CTO decisions applied (2026-11-27)

Decisions: summary rows carry every id they restate; dry-run census enrich
only; the counter scopes a title to the spec it names; counselling authorized
by a role list outside the module is a defect. Commits on
`feature/rows-c-mixed-20261127`: `dfc928a0f6` (ids), `fe99c1c8a2` (FR-007
fix), `0c4a0afe0b` and `1aa4b20285` (10 FR-009), `645b5f7e1e` (05 FR-013),
`dbdc32c254` (01 FR-014).

### Census enrich dry run (no `--apply`)

`census-req-enrich.py <roadmap/p0> features` would add:

- `01 FR-014 | BP-GRADE-APPROVE-001,BP-GRADE-CORRECT-001,BP-GRADE-DRAFT-001,BP-GRADE-PUBLISH-001,BP-GRADE-WITHDRAW-001`
- `05 FR-013 | BP-IDENTITY-RECOVERY-001`
- `10 FR-007 | BP-COUNSEL-CASE-NOTE-001,BP-COUNSEL-CASE-PRIVACY-001,BP-COUNSEL-DISCLOSE-001,BP-COUNSEL-REFERRAL-001,BP-COUNSEL-SAFEGUARDING-EVIDENCE-001,BP-COUNSEL-SUPPORT-PLAN-001`
- `10 FR-009 | BP-RELEASE-AC-001`

No existing title carries any of these id sets together with the row label, so
no row flips on an old title (title search over `backend/src`, portal and
Flutter tests; the only earlier `BP-RELEASE-AC-001 FR-009` title is the
clinical one, which names no feature 10 path).

### 10 FR-007: CREDITABLE (one sentence, all six ids)

- Mapping. The row is one sentence: "every counseling operation MUST be
  authorized by an explicit capability plus a current case assignment or
  purpose, never by a role label". It restates the authorization clause of all
  six counselling requirements: FR-001 "only under the assigned counseling
  purpose" (CASE-NOTE), FR-002 referrer projection (CASE-PRIVACY), FR-003
  authorized disclosure (DISCLOSE), FR-004 referrer projection (REFERRAL),
  FR-005 "its own restricted purpose" (SAFEGUARDING-EVIDENCE), FR-006
  withdrawal when "case assignment changes" (SUPPORT-PLAN). No sentence is
  unmapped.
- Callers of the legacy routes: portal `src/lib/api/disciplinary/hearings.ts`
  (`/disciplinary/counseling` GET/POST/PATCH), `src/lib/api/students/core.ts`
  (`/students/counseling/sessions` GET/POST) and the generated Dart SDK
  (`disciplinary_api.dart`, `students_api.dart`). No path, DTO or response
  shape changed; `check-openapi-freshness.mjs` PASS without regeneration.
- Change (authorization only):
  - `disciplinary-counseling.controller.ts`: class guard is `SupabaseGuard`
    only. POST/GET `/disciplinary/counseling`, PATCH `/disciplinary/counseling/:id`
    and GET `/disciplinary/students/:studentId/summary` run
    `@UseGuards(CounselingProfileGuard, CounselingCapabilityGuard)` with
    `CounselingLegacyRoute(<operation>, <capability>)` (operation
    `counseling.sessions` / `counseling.queries`, capability
    `counseling.session.write` / `.read`, plus the module's
    `CounselingDenialAuditFilter`). `GET /disciplinary/stats` keeps
    `@UseGuards(RolesGuard)` + `DISCIPLINE_MANAGE_ROLES` (not counselling).
  - `students-profile.controller.ts`: class guard `SupabaseGuard`; both
    `/students/counseling/sessions` handlers get the same two guards and
    metadata; `/students/:id/courses-count` keeps
    `RolesGuard, StudentSchoolScopeGuard, ParentChildGuard` in the same order.
  - Assignment and scope predicates in the queries:
    `DisciplinaryCounselingService` uses `CounselingLegacyAccessService`
    (`ownCounselor` for create/list, `requireOwnSession` + `ownCounselor` for
    update) and `counselingSessionScopeWhere` (tenant + learner school in the
    capability scope) plus `counselor_id = own staff row` in every read/write;
    the summary requires the counselling scope and counts only the caller's
    own sessions; the students handlers pass the capability scope and the
    caller's own staff id to the existing list/create helpers. The unused
    `resolveCounselorStaffId` (null counselor for callers without a staff row)
    was removed.
  - `CounselingAuthorityModule` provides `CounselingCapabilityService` and
    `CounselingLegacyAccessService` to the disciplinary and students modules and
    declares no controller, so it adds no counselling route to the module graph.
  - Operation catalogue: only the derived `guards` field of the six routes
    changed (RolesGuard[/StudentSchoolScopeGuard] → CounselingCapabilityGuard,
    CounselingProfileGuard; SupabaseGuard kept), regenerated with
    `node scripts/generate-operation-catalogue.mjs`; no admission field changed.
- Existing assertions that asserted the role list (`disciplinary.controller.spec.ts`,
  `students-profile.controller.spec.ts`) were replaced, not deleted: each now
  asserts no role metadata, the two counselling guards, the declared capability
  and operation, and still that TEACHER is not admitted.
- Proof: `backend/src/counseling/FR-007.legacy-doors.spec.ts`, real HTTP app
  (controllers, guards, filter, validation, services; fakes only for
  authentication, the grant source and an in-memory Prisma that evaluates the
  where predicates). Table per route: profile disabled → 404
  `RELEASE.OPERATION.DISABLED` before any read; COUNSELOR role label without
  capability → 403 + `role_denied` audit; capability without staff row → 403
  (404 for PATCH); capability + own assignment → 201/200; another counselor's
  session invisible, PATCH 404, `counselorId` of another 403; cross-school and
  cross-tenant refused or empty. Crediting title: `BP-COUNSEL-CASE-NOTE-001 …
  BP-COUNSEL-SUPPORT-PLAN-001 FR-007: every legacy counseling door admits only
  the declared capability plus the caller's own counselor assignment, …`.
- Mutation: restoring `@Roles(...COUNSELING_ROLES)` and class `RolesGuard` on
  POST `/disciplinary/counseling` → `Tests: 11 failed, 13 passed, 24 total`
  (the crediting title among them); restored → `Tests: 24 passed, 24 total`.
  Dropping `counselor_id` from the list predicate → 2 failed (crediting title
  among them).

### 10 FR-009: NOT_PROVEN

- Mapping: one sentence pair, both under `BP-RELEASE-AC-001`.
- After the FR-007 fix every compiled counselling door (module and the six
  legacy doors) runs `CounselingProfileGuard`, so the "guard MUST still deny"
  half holds.
- Missing (the absence half): the release artifact is measured from the
  compiled AppModule graph (`release-artifact-graph.ts`, INV-AUTHZ-047) and
  that graph registers `CounselingModule` (imported unconditionally) and the
  disciplinary/students controllers carrying the six legacy doors; their
  OpenAPI paths, SDK operations and portal navigation ship. The release gate
  would refuse such an artifact against the FIRST_SCHOOL_PORTAL_V1 allowlist;
  no release-profile build that omits them exists. Title (under
  `backend/src/counseling/`): `BP-RELEASE-AC-001 FR-009 NOT_PROVEN (feature 10:
  …)`.

### 05 FR-013: NOT_PROVEN (new finding)

- Mapping: every value and the "configuration, never code defaults" sentence
  map to `BP-IDENTITY-RECOVERY-001` (the spec's recovery scenarios cover
  "recovery or setup link"; `fr-003-setup-link-issuance.spec.ts` issues the
  setup link through the recovery ceremony).
- No existing title would credit the row (none carries
  `BP-IDENTITY-RECOVERY-001` with `FR-013`).
- New test `fr-013-ceremony-values-row.spec.ts` drives the real
  `RecoveryService`/`RecoveryCompletionService`: 3 recovery issuances per
  account per 3600 s then refusal, a separate 3 per 3600 s for the setup
  purpose, link lifetimes 1800 s and 259200 s (= 72 h), 3 verifications per
  900 s, claim attempt limit 3; other configured values are applied as given
  and an empty environment is unavailable.
- Missing: the BFF web-ceremony path (`backend/src/auth/web-ceremonies/`,
  `ceremony-link.store.ts`, `ceremony-budget.store.ts`) reads the same five
  values from the frozen code constant `CEREMONY_LIMITS`
  (`ceremony-catalogue.ts:82`). That is a code default; moving it to
  configuration changes ceremony behaviour, which decision 8 forbids here. The
  values equal the profile (asserted), so no limit is weaker.

### 01 FR-014: NOT_PROVEN

- Mapping: S1 self-approval → BP-GRADE-APPROVE-001; S2 explicit staff-only
  publication → BP-GRADE-PUBLISH-001; S3 append-only reasoned correction and
  withdrawal → BP-GRADE-CORRECT-001, BP-GRADE-WITHDRAW-001; S4 nothing
  invented → BP-GRADE-DRAFT-001 (scale, totals under the bound policy, no
  rounding/default) with quorum also under BP-GRADE-APPROVE-001 (configured
  separation of duties, no auto-approved stage). "Pass mark" is mapped to
  BP-GRADE-DRAFT-001 only through "no default scores under the bound policy";
  a second reader may disagree.
- Test `academic-publication/fr-014.summary-row.spec.ts` exercises every
  sentence through the real grade services and scans the grade sources for any
  weight, rounding, pass-mark or quorum constant (none).
- Missing: S2 also says no learner or guardian sees a grade in the first
  profile. Legacy grade reads still declare STUDENT and PARENT (for example
  `GET /api/v1/grades/student/:studentId` and `/card`,
  `grades-student-report.controller.ts`); their refusal under
  FIRST_SCHOOL_PORTAL_V1 is not exercised, so the title is NOT_PROVEN.

### 57 FR-029: NOT_PROVEN (unchanged)

- The portal half already exists and passes:
  `apps/portal/src/tests/features/feature-57/FR-029.portal-offline-purge.test.ts`
  (legacy queue purge, stale worker unregister, no offline enqueue/replay) and
  `useOffline.ts` reports connectivity only.
- Not done: the "three helper mutations" named by the backend NOT_PROVEN titles
  are not identified in any retained record (`git show 4dd7e4e75e` only adds
  the titles), so they cannot be killed; and whether activation must also
  delete caches of a non-legacy worker is undecided (the portal test's own
  NOT_PROVEN). No portal file was changed.

### 97 FR-011

Untouched (OWNER-OUTCOME-001 open).

### Gates (this session)

- Pre-existing failures, identical on a clean export of the base commit:
  `check-spec-traceability.mjs` (INV-STORAGE-010 runbook citation and four
  uncited workflow tests) and `check-cross-surface-source-proofs.mjs` (three
  Flutter debt lines).
- Passing here: backend jest `src/counseling src/disciplinary src/students
  src/grades src/auth-ceremonies src/common/validation` (450 suites, 4582
  tests), `src/academic-publication` (41 suites), `tsc -p tsconfig.build.json
  --noEmit` (exit 0), `check-openapi-freshness.mjs` (PASS, no regeneration),
  `operation-catalogue.test.mjs` (23/23), `features/test_check_specs.py` (OK;
  `check_specs.py .` reports the same 19 problems as the base tree),
  `blueprint_reconciliation.py --structure` (PASS),
  `check-behavioural-proofs.mjs` (PASS), portal vitest for the FR-029 purge
  test and `useOffline.test.ts` (9 passed).
- Not obtained: `semgrep-invariants-ratchet.sh` refused both runs because
  semgrep timed out on files this change does not touch while the host was
  loaded ("Semgrep scan errors: 3 (baseline 0)", then 289); it never reached
  the findings comparison. It must be rerun on a quiet host.

