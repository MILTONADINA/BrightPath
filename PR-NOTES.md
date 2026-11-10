# PR notes: feature-03 activities, continuation round (2026-11-10)

## Spec test run on HEAD (FR-001..FR-008, FR-010)

Command: `npx jest --maxWorkers=3` over the 16 activity spec files that carry
the FR rows (run from `backend/`). Result: 447 passed, 447 total.

| Row | Spec test files (tests named after the row) | Result |
|---|---|---|
| FR-001 | activities-results.behaviour.spec.ts | pass |
| FR-002 | activities-participation.behaviour.spec.ts, activities-custody-fail-closed.spec.ts | pass (custody fixed this round) |
| FR-003 | activities-events.behaviour.spec.ts | pass |
| FR-004 | activities-results.behaviour.spec.ts | pass |
| FR-005 | activities-publication.behaviour.spec.ts | pass |
| FR-006 | activities-publication.behaviour.spec.ts | pass |
| FR-007 | activities-operation.guard.spec.ts, activities-operation.route.spec.ts | pass |
| FR-008 | activities-participation.behaviour.spec.ts | pass |
| FR-009 | activities-effect-intent.spec.ts, activities-withdraw-idempotency.spec.ts | pass (withdraw idempotency test added) |
| FR-010 | activities-redaction.helper.spec.ts | pass |

No row failed its named spec, so no fix was needed for FR-001..FR-008 or FR-010
beyond the custody fail-closed change under FR-002.

## Changes this round

- FR-009: `activities-withdraw-idempotency.spec.ts` drives
  `POST participations/:id/withdraw` over HTTP with the shared
  IdempotencyInterceptor. Same key and body replays; same key and different
  body returns 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST.
- FR-002: custody reads fail closed. Only `full`, `partial` or `none`
  (guardians CustodyRights) count as resolved. Null, disputed, unknown,
  case variants and unrecognised values block.
- Portal D4: `apps/portal/src/pages/activities/ActivitiesDashboard.tsx` rebuilt
  in MUI over `backendApi` (GET /activities). No publish, withdraw or media
  control. Legacy test under `src/tests/pages/activities` removed (superseded).
  Vitest: 4 passed.

## Not done in this round

1. Capability conversion (CTO 09:10: replace ACTIVITIES_OPERATOR_ROLES with
   per-capability checks in the ONE backend capability catalogue). Not done.
   There is no single backend capability catalogue in the code:
   `docs/architecture/RBAC.md` says ADR-007's catalogue is not accepted, and
   the role-to-capability maps are per feature (for example
   ASSIGNMENT_READ_CAPABILITY_ROLES, BROADCAST_ADMIN_CAPABILITY_ROLES). Where
   the catalogue lives is an open question for the CTO. ACTIVITIES_OPERATOR_ROLES
   is still used in activities-leaf.helper.ts, activities-participation.service.ts,
   activities-participation.controller.ts, activities-participation-page.helper.ts,
   activities-records.controller.ts and activities-sports.controller.ts.
2. CTO review list of `activities-behaviour.spec-helper` exports (OTHER_LEAF,
   ACTIVITY_ID, mockPrisma, grantingFacts and others). These are test-only
   fixtures. They are imported only by spec files, which is their purpose. No
   production caller is meaningful. Not closed; the CTO needs to decide whether
   they stay as spec fixtures.
3. Portal withdraw caller. There is no portal caller of the participation
   withdraw route (grep of apps/portal and packages/shared found none), so
   nothing was updated. Per-attempt intent_id on the portal side is therefore
   not applicable yet. Flutter is P4 and was not touched.
4. Rows FR-008 and FR-010 were already wired and passing; no further change.

## Open questions

- Custody vocabulary: `none` is treated as resolved (an explicit recorded value
  of CustodyRights). Confirm `none` should resolve a participation.
- Custody scope: any guardian link with a null or unrecognised value blocks the
  learner, even if another link is recognised. This is the strict reading of
  "every other or unknown value blocks".
- Dashboard data source: GET /activities allows ACTIVITIES_READ_ROLES, which
  include student and parent. The portal page is staff-facing; the server gate
  is unchanged in this round.
- Capability catalogue placement (see item 1).

## Verification run in this session

- `npx jest --maxWorkers=3` (16 activity spec files): 447 passed.
- `npx vitest run --maxWorkers=3 src/pages/activities/ActivitiesDashboard.test.tsx`
  (apps/portal): 4 passed.
- `gitleaks git --staged --config .gitleaks.toml --no-banner` before each commit: no leaks.
- Prettier: run with the repo options minus `prettier-plugin-tailwindcss`, which is
  not installed in this worktree (see commit 421085b3e).
- No openapi, Dart SDK, migration or Prisma change was needed this round.
