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

## Round 4 (capability conversion, helper wiring)

- Capabilities: `backend/src/common/capabilities/activities.capabilities.ts` holds
  the nine activity capability ids and their type (the only new shared file; no
  existing capability file was edited). `ACTIVITY_OPERATION_CAPABILITY` in
  `activities-capability-grants.port.ts` maps each operation id to one capability.
- The records, event-schedule, results and publications controllers no longer
  carry `@Roles(...ACTIVITIES_OPERATOR_ROLES)` or `RolesGuard`. Each handler
  resolves its leaf through `ActivitiesLeafScopeService.resolve(tenant, actor,
  operationId)`, which asks `ActivityCapabilityGrantPort`. The only provider is
  `DenyAllActivityCapabilityGrants` (OWNER-GRANT-001 open): every call answers 403
  `ACTIVITY.CAPABILITY.NOT_GRANTED` (registered in error-codes.ts) before any
  domain read. A grant source must implement the port and name the leaf.
- The legacy pre-feature controllers (activities, participation, sessions,
  sports, houses, house-points, session-actions) still use their role arrays;
  they are not feature-03 operations and were not converted in this round.
- `graph-activities-policy-helper.ts` and its spec moved from `src/common` to
  `src/activities`. The feature spec and `features/anchors/BPA-ACTIVITIES.json`
  still name the old `backend/src/common/...` path; the CTO reconciles those
  digest-bound declarations at PR time (not hand-edited here).
- Spec-helper exports: the CTO unwired scan matched `activities-behaviour.spec-helper.ts`
  only because its name ends in `helper.ts`. It holds test fixtures (ids, intents,
  `mockPrisma`, `grantingFacts`), not production helpers, so there is nothing to wire.
  It moved to `backend/src/activities/testing/activities-behaviour.fixtures.ts`
  (`src/**/testing/**` is already excluded from the build); the eight specs import it there.
- Spec-test coverage: `activities-capability.spec.ts` (FR-007 / OWNER-GRANT-001)
  and the FR-008 sibling-leaf tests in `activities-participation.behaviour.spec.ts`.

## Carried over

- Portal withdraw caller: no portal caller of the participation withdraw route
  exists (grep of apps/portal and packages/shared found none), so there is no
  per-attempt intent_id to send yet. Flutter is P4 and was not touched.
- Rows FR-008 and FR-010 were already wired and passing.

## Open questions

- Custody vocabulary: `none` is treated as resolved (an explicit recorded value
  of CustodyRights). Confirm `none` should resolve a participation.
- Custody scope: any guardian link with a null or unrecognised value blocks the
  learner, even if another link is recognised. This is the strict reading of
  "every other or unknown value blocks".
- Dashboard data source: GET /activities allows ACTIVITIES_READ_ROLES, which
  include student and parent. The portal page is staff-facing; the server gate
  is unchanged in this round.
- Legacy activity controllers keep role arrays until the CTO says whether the
  capability conversion extends to them.
- Which grant source replaces DenyAllActivityCapabilityGrants (OWNER-GRANT-001).

## Verification run in this session

- `npx jest --maxWorkers=3` (16 activity spec files): 447 passed.
- `npx vitest run --maxWorkers=3 src/pages/activities/ActivitiesDashboard.test.tsx`
  (apps/portal): 4 passed.
- `gitleaks git --staged --config .gitleaks.toml --no-banner` before each commit: no leaks.
- Prettier: run with the repo options minus `prettier-plugin-tailwindcss`, which is
  not installed in this worktree (see commit 421085b3e).
- No openapi, Dart SDK, migration or Prisma change was needed this round.

## US-03.1..US-03.6 (acceptance specs over the FR implementation, 2026-11-12)

Each user story now has a row-named acceptance spec in `backend/src/activities/`.
Every spec drives the real FR services end to end through
`testing/activities-us-acceptance.fixtures.ts`: an in-memory Prisma stand-in
(unique keys copied from schema.prisma, serialized transactions that roll back
their own writes, a log of every model read or written) plus programmable
consent/custody/eligibility/scan/corrector facts that are read fresh on every
call. The existing `activities-behaviour.fixtures.ts` was not edited. Written,
not run (owner order 2026-11-10: tests run after the whole platform is coded).

| Row | Acceptance spec | Scenario id | FR implementation exercised |
|---|---|---|---|
| US-03.1 | activities-us-03-1.acceptance.spec.ts | BP-ACTIVITY-PARTICIPATION-AC-001 | FR-001, FR-002 (activities-records.service.ts), FR-003 (activities-events.service.ts), FR-004 (activities-results.service.ts), FR-005 (activities-recognition.service.ts), FR-006 (activities-media.service.ts) |
| US-03.2 | activities-us-03-2.acceptance.spec.ts | BP-ACTIVITY-PARTICIPATION-RECORD-AC-001 | FR-002, FR-008, FR-009 (activities-records.service.ts, activities-participation-withdraw.helper.ts) |
| US-03.3 | activities-us-03-3.acceptance.spec.ts | BP-ACTIVITY-EVENT-SCHEDULE-AC-001 | FR-003, FR-009 (activities-events.service.ts, activities-event-window.helper.ts) |
| US-03.4 | activities-us-03-4.acceptance.spec.ts | BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001 | FR-004 (activities-results.service.ts, activities-result-correction.service.ts) |
| US-03.5 | activities-us-03-5.acceptance.spec.ts | BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001 | FR-004, FR-005 (activities-recognition.service.ts) |
| US-03.6 | activities-us-03-6.acceptance.spec.ts | BP-ACTIVITY-MEDIA-PUBLISH-AC-001 | FR-006 (activities-media.service.ts) |

No acceptance clause was found unmet by the implementation, so no service was
changed in this round. Notes from writing the specs:

- US-03.3 "notify only through separate admitted delivery": the schedule
  service emits no notification; the spec proves no notification, transport,
  consent or publication model is read or written. Delivery stays with
  BPA-COMMUNICATION-MODERATION.
- US-03.1 / US-03.5 consent re-read: recognition and media publication read
  consent at execution, immediately before the commit transaction (the facts
  port uses its own client, not the transaction client). The specs prove a
  revocation between review and publication denies. See open questions.
- Services are exercised directly; the controllers still answer 403
  ACTIVITY.CAPABILITY.NOT_GRANTED for every caller (OWNER-GRANT-001 open).

Open questions (US rows):

- US-03.1/US-03.5/US-03.6: should the consent re-read move inside the commit
  transaction (same snapshot as the publication insert), or is a read just
  before commit enough for "revocation between review and publication"?
- US-03.4: the feature spec says "correct it from a stale source" before the
  configured-actor correction, but CorrectResultDto requires base_version >= 1,
  so the spec proves staleness after a first correction. Confirm the intended
  order.
- US-03.3: which admitted delivery notifies affected people of a conflicted
  schedule change is not specified here; this feature emits nothing.
