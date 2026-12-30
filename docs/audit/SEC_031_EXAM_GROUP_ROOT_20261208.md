# SEC-031 — Exam records cannot select a group root as their school

## Requirement and bounded implementation

Authority: ADR-006 decisions 2–5; INV-TENANCY-009 (operational leaf),
INV-TENANCY-013 (uniform refusal), INV-TENANCY-034 (exam scope), and
INV-VERIFY-013 (class sweep). The existing INV-TENANCY-009 clause is clarified
with the general transactional-record rule; no new clause or exemption is added.

A named `organizations.type = 'group'` must never become a slot's school,
including for a tenant-wide caller or a caller with a grant covering that group.
The slot resolver now predicates the candidate read on tenant, ID and non-group
type before its existing scope assertion. Group, missing and foreign-tenant
schools answer the same `404 School not found`. The same read also protects a
group candidate obtained from a single scoped grant without an explicit name.

The sweep found a second exams write: session creation ignores the body school
but the shared actor resolver can still return a group. The session create
helper now checks the resolved organization is non-group, with the existing
unknown-organization wording (`404 Organization not found`). It does not change
the ignored-body-field contract or select a different school on the caller's
behalf. The shared resolver itself is not changed for unrelated modules.

## INV-VERIFY-013 exams create/update sweep

| Boundary                       | Source                                                                                                                                                           | Result                                                                                                                         |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Slot create                    | `backend/src/exams/exam-timetable-slots.controller.ts:79`, `backend/src/exams/exam-slot-request.helper.ts:21`, `backend/src/exams/exam-slot-scope.helper.ts:100` | Only slot create consumes an explicit request school as the new row's school; non-group candidate predicate added.             |
| Slot update                    | `backend/src/exams/exam-timetable-slots.service.ts:156`                                                                                                          | Explicit field allowlist has no school reassignment; the slot supplies its school.                                             |
| Session create                 | `backend/src/exams/dto/exams.dto.ts:32`, `backend/src/exams/exams-create.helper.ts:45`                                                                           | Body organization is ignored; shared actor resolver could yield a group anyway. Added non-group validation before persistence. |
| Session update                 | `backend/src/exams/exams-sessions.controller.ts:108`, `backend/src/exams/dto/exams.dto.ts:84`                                                                    | HTTP update DTO has no organization field. No named-school reassignment.                                                       |
| Timetable entry create         | `backend/src/exams/exams-create.helper.ts:90`, `backend/src/exams/exam-tenant-guard.ts:70`                                                                       | Session ID is resolved in tenant/caller scope; school is inherited, not selected by organization ID. No entry-update route.    |
| Seating generate/replace       | `backend/src/exams/exams-seating.service.ts:86`, `backend/src/exams/exams-seating-students.helper.ts:15`                                                         | Entry/session own the school; roster is matched to that exact school before replacement. No organization selector.             |
| Invigilator assignment         | `backend/src/exams/exams-invigilation.helper.ts:31`, `backend/src/exams/exam-tenant-guard.ts:94`                                                                 | Entry and staff IDs are scoped; no named organization is persisted. No assignment-update route.                                |
| Slot invigilator create/update | `backend/src/exams/exam-slot-scope.helper.ts:58`                                                                                                                 | Staff is checked against the slot's school; no independent organization selector.                                              |
| Practice result recording      | `backend/src/exams/practice-test-results.service.ts:36`                                                                                                          | Learner ID is scoped; no named organization field. No result-update route.                                                     |
| Practice catalogue             | `backend/src/exams/practice-tests.service.ts:37`                                                                                                                 | Read-only tenant curriculum content; no create/update route or school column.                                                  |

This sweep concerns selection of a school for new transactional records, not a
migration or repair of previously group-filed sessions, slots, learners or
staff. Inherited legacy parent data is not reclassified here. No database was
inspected or changed. The tests use the existing evaluating Prisma double, not
PostgreSQL, provider authentication, or production HTTP admission.

## Other modules: retained source-local findings (not changed)

These helpers do not themselves reject a group when passed its organization ID.
They are source-local gaps, not claims that every caller or currently enabled
release route is exploitable. Endpoint admission and any stronger upstream
checks still require separate verification. Group-aware administrative helpers
must not be globally converted into school-only guards without caller review.

| Location                                                            | Observation                                                                                                                                                                                                   |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/src/common/organization-tenant-guard.ts:40`                | `assertOrganizationInTenant` checks tenant and actor scope but selects no type. `assertOrganizationAccessibleToActor` delegates at line 77. Used by transport, library, academic, boarding and other modules. |
| `backend/src/common/organization-tenant-guard.ts:111`               | `resolveActorCapabilityOrganizationId` accepts a single scoped group; its tenant-wide candidate query at line 118 also has no type predicate. Exams now independently validate its result.                    |
| `backend/src/assets/asset-inventory-scope.helper.ts:87`             | Named stock-school lookup checks ID and tenant only, then scope.                                                                                                                                              |
| `backend/src/maintenance/maintenance-scope.helper.ts:94`            | Named work-order-school lookup checks ID and tenant only, then scope.                                                                                                                                         |
| `backend/src/lab/lab-equipment-operations.helper.ts:55`             | Named lab-school lookup checks ID and tenant only, then scope.                                                                                                                                                |
| `backend/src/finance/fee-structure-organization-scope.helper.ts:39` | Shared fee create/update target check has no type predicate (called at lines 76 and 90).                                                                                                                      |
| `backend/src/academic/program-organization-scope.helper.ts:15`      | Named program-school branch delegates to the common guard with no additional type validation.                                                                                                                 |
| `backend/src/lms/lms-material-create.helper.ts:12`                  | Named/resolved target is returned without a type read; stronger anchor validation, if any, is the caller's responsibility.                                                                                    |
| `backend/src/students/student-create-organization.helper.ts:28`     | Explicit target is returned as-is under the documented caller-validation precondition. This helper alone is not a leaf validator.                                                                             |
| `backend/src/auth/authorization-snapshot.helper.ts:367`             | Generic named-organization resolution accepts groups. Tenant-wide snapshot admission returns before that lookup at line 407. Authorization scope coverage is not school-topology validation.                  |

Reviewed helpers which already exclude groups:

- `backend/src/common/organization-tenant-guard.ts:143`: legacy tenant default
  has a non-group predicate.
- `backend/src/common/operational-school-scope.helper.ts:13`: excludes groups
  and checks active paired school topology.
- `backend/src/auth/leaf-school-resolution.helper.ts:112`: rejects a group leaf.
- `backend/src/auth/role-grants/school-capability-grants.helper.ts:49`: requires
  active, unarchived type `school`.
- `backend/src/auth/role-grants/role-grant-rules.helper.ts:114`: school-grant
  writes reject a non-school organization.

## Verification and limits

Permanent regressions:

- `backend/src/exams/exam-slot-group-root.spec.ts`: original independent probe,
  each slot-write role with scoped and tenant-wide authority, group/missing/
  foreign uniform refusal, unchanged rows and zero writes, positive named leaf,
  and unnamed single-grant group refusal.
- `backend/src/exams/exam-session-group-root.spec.ts`: every session-create
  role, tenant-wide group-only tenant, zero-write refusal, and a valid leaf
  caller whose ignored body selector still cannot retarget the session.

The original independent probe and both permanent regression files were run
before their respective fixes. No existing test assertion or fixture was
changed. The original probe logged
`GROUP_SLOT_PROBE result=created group_root_slots=1 writes=exam_timetable_slots.create`
and exited 1. The permanent slot spec failed 10 tests (2 positive tests passed)
before the fix. The session sweep spec failed 3 tests (1 positive test passed)
before its fix.

Mutation proof: remove only the slot candidate's `type: { not: 'group' }`
predicate, then run
`NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest --runTestsByPath src/exams/exam-slot-group-root.spec.ts --maxWorkers=3`
from `backend/`. The mutated run again logged the created group slot and
reported `Tests:       10 failed, 2 passed, 12 total` with exit 1. Restoring the
predicate and running both new regression files reported
`Tests:       16 passed, 16 total` with exit 0.

The restored full exams module run used
`NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest --runTestsByPath src/exams/*.spec.ts src/exams/dto/exams.dto.spec.ts --maxWorkers=3`:
`Test Suites: 23 passed, 23 total`, `Tests:       564 passed, 564 total`,
exit 0.
`NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`
ran in the background with a log and exited 0. Prettier and zero-warning ESLint
on all four changed backend files exited 0. Spec traceability, tenancy
invariants, OpenAPI breaking and OpenAPI response-schema checks each exited 0
without any baseline or exception changes.
`node scripts/check-openapi-freshness.mjs` also exited 0 and printed
`PASS: backend/openapi.json exactly matches a fresh deterministic export`. No
controller, DTO or wire schema changed, so there is no OpenAPI or generated
client projection change to regenerate.

The bounded exams suite and backend typecheck are diagnostic implementation
checks, not the canonical full-backend receipt, code convergence, release
approval, or live evidence. No deployment or migration is part of this task.
