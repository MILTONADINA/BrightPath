# RolesGuard refuses with a registered error code (feature 25, BP-ERROR-CONTRACT-001)

Date: 2026-11-27. Branch: `feature/gate-s-rolesguard-code-20261127`.
Local evidence only: this does not establish release readiness or canonical
backend closure (the canonical runner was not run in this job).

## Defect

When `RolesGuard` (`backend/src/auth/roles.guard.ts`) refused a signed-in
caller whose role was not allowed, it threw a bare `ForbiddenException`.
`HttpExceptionFilter` then fell back to `fallbackCodeForStatus(403)`, which is
the unregistered `FORBIDDEN`. The filter stamped it `message_key:
error.unregistered` and logged `registry_unknown_code`. Feature 25 says (FR-002) that every error code must be bound in the
registry, and its Alerts section says the number of unregistered codes reaching
a client must be zero.

## Code chosen and why

The specs do not name a code for a role refusal. `features/feature-25-*.md`,
`docs/product/PRODUCT_SPEC.md` (BP-ERROR-CONTRACT-001/AC-001) and
`docs/architecture/specs/API_DESIGN_SPEC.md` set three requirements:

- Each product state needs a stable registered code. A forbidden/non-disclosing
  lookup keeps its own status and code (FR-004).
- Failures must not carry existence or authorization distinctions (FR-003).
- Authorization/not-found policy must not enumerate (AC-001).

The registry already holds a generic 403 capability-refusal code:
`OPERATION.NOT_PERMITTED` (`error-contract-v1-rows.ts`, `fail_safe` binding,
status 403 from `ERROR_STATUS_MAP`, next action `REQUEST_ACCESS`). Capability
guards already answer with it, for example `ict-admin-capability.guard.ts`,
`api-provider-observability-capability.guard.ts`,
`alumni-outcomes-activation.guard.ts` and
`durable-process-release-comms.capabilities.ts`. Portal and Flutter classifiers
already recognise it.

With this code, a role refusal looks exactly like a capability refusal. The
status stays 403, the message is unchanged and there are no details. RolesGuard
runs before any resource read, so the code tells the caller nothing about
whether a resource exists.

Rejected alternatives:

- `AUTH.ROLE.INSUFFICIENT`: an ErrorCode with no registry entry, so it is still
  unregistered.
- `AUTH.CAPABILITY.DENIED`: registered, but only the auth-ceremony snapshot uses
  it and no client maps it.
- Aliasing `FORBIDDEN` in `LEGACY_CODE_ALIASES`: this would register every bare
  403 in the platform, not only role refusals.

## Change

- `backend/src/auth/roles.guard.ts`: added a single `roleRefusal(message)` helper
  that throws `ForbiddenException({ statusCode: 403, error: 'Forbidden', code:
  'OPERATION.NOT_PERMITTED', message })`. It is used in both role-refusal
  branches: "Insufficient permissions. Required: …" and "No roles assigned to
  this user". Same exception class, status and message. No per-route edits. The
  decision logic is untouched.
- Not changed, still on the `FORBIDDEN` fallback:
  - the no-`@Roles()` policy refusal (a server misconfiguration)
  - "Tenant context mismatch"
  - "Unable to verify permissions"
- Portal: 24 classifier files mapped the literal `FORBIDDEN` with no status fallback
  for a 403 that carries a code. Each one now maps `OPERATION.NOT_PERMITTED` to
  the same state it gave `FORBIDDEN`. The central `error-envelope-mapping.ts`
  path is unaffected: it follows the server-stamped `client_transition`, which
  is `unavailable` for both the unregistered fallback and the `fail_safe`
  binding.

## Client inventory (403 / FORBIDDEN branches)

Changed (code-only `FORBIDDEN` mapping):

- `components/assessments/lms-quiz/lmsQuizApi.ts`
- `components/boarding/custody/custody-request.ts`
- `components/lms/discussion/discussionErrors.ts`
- `components/lms/topics/lmsDiscussionErrors.ts` (the existing neutral
  `unavailable` state)
- `lib/api/alumni-event-ops.ts`
- `lib/api/auditEvidence-errors.ts`
- `lib/api/boarding/intent.ts`
- `lib/api/comm-safety.ts`
- `lib/api/learner-membership/transfers.ts`
- `lib/api/lmsAssignmentModel-errors.ts`
- `lib/api/platform-tenant-lifecycle.ts` together with
  `pages/platform/tenant-lifecycle/tenant-lifecycle-copy.ts`
- `lib/api/saas-lifecycle/errors.ts`
- `lib/api/tenant-isolation-errors.ts`
- `lib/api/tertiary-attendance-casework-api.ts`
- `lib/api/tertiary-attendance-decisions-api.ts`
- `lib/domain-persistence/envelope.ts`
- `pages/admin/document-upload-status.tsx`
- `pages/admissions/components/admissions-errors.ts` (including
  `isAuthorityRefusal`)
- `pages/clinical/emergency/clinicalActionShared.ts`
- `pages/hr/work-leave/assessments/workLeaveErrors.ts`
- `pages/staff/payroll/payrollErrors.ts`
- `pages/staff/recruitment/components/recruitment-error.ts`
- `pages/tertiary/graduation/graduation-api.ts`

Unchanged because a 403 status fallback already yields the denied state:

- `lib/api/validationFailure.ts`
- `lib/api/lms/lms-quiz.fetch.ts`
- `lib/api/library/library-request.ts`
- `pages/conduct/conduct-error.ts`
- `pages/employment/employmentErrors.ts`
- `pages/tvet/placement/placementErrors.ts`
- `pages/finance/payment-operations/payment-operations-api.ts`

Unchanged because the classifier already lists `OPERATION.NOT_PERMITTED`:

- `components/ict-support/ict-errors.ts`
- `lib/api/alumni-outcomes.ts`
- `lib/api/identity/identity-error-map.ts`
- `lib/clinical/clinical-errors.ts`
- `pages/platform/coverage-census/coverage-census-api.ts`

`lib/errors/ApiError.ts` uses `FORBIDDEN` only as the portal's own legacy enum.

Not edited (outside this job's scope):

- `packages/shared/src` has no `FORBIDDEN` branch.
- `packages/dart-sdk` mentions it only in generated doc comments.
- Flutter `offline/typed_outbox_sender.dart` already locks on
  `OPERATION.NOT_PERMITTED`.
- Flutter `features/auth/typed_failure_messages.dart` falls back to `403 → denied`.
- The other Flutter 403 checks (`sync_api_error.dart`, `intent_transport.dart`,
  security/timetable screens) branch on status.

## Proof

- Decision table (`backend/src/auth/roles-guard-registered-code.spec.ts`): 15
  rows of allowed and refused roles. Each refusal also checks the exact
  unchanged message. All 15 rows pass on the unchanged guard (`8 skipped, 15
  passed, 23 total`) and again after the change.
- Before the change, all 7 code assertions fail with `Received: "FORBIDDEN"`.
  After it, they pass.
- Mutation: with the guard change reverted, the spec fails `7 failed, 16
  passed, 23 total`. With it restored, it passes.
- These suites pass, `14 passed`, `267 passed`:
  - guard specs: `roles.guard.spec.ts`, the new spec, the cross-tenant spec and
    the organization-scope spec
  - error-contract registry specs and the ratchet
  - `http-exception.filter.spec.ts`
  - role-gated controller specs from different modules: finance payments,
    platform release readiness, auth roles, and TVET instructor access
- Unregistered-code ratchet: 1130 of 1353 both before and after. It counts
  `ErrorCode` values and `FORBIDDEN` is not one, so the count did not move and
  the baseline is unchanged.
- OpenAPI: guard responses are not documented by code, so nothing was
  regenerated. `check-openapi-freshness.mjs` reports an exact match and
  `check-openapi-breaking.mjs` reports backward compatible, with no new
  exception.
- Portal:
  - `src/tests/lib/errors/rolesguard-registered-code.test.ts` checks that every
    classifier above gives the same state for a 403 with `OPERATION.NOT_PERMITTED`
    as for one with `FORBIDDEN`.
  - `us-37-1-audit-search.test.tsx` renders `state-denied` for the new code.
  - Both fail (29 failed) when the portal source edits are reverted, and pass
    with them (36 passed).
  - Portal typecheck PASS. Backend `tsc --noEmit` exit 0.
- eslint `--max-warnings=0` is clean on the changed backend files and on the
  changed portal files except `pages/admin/document-upload-status.tsx`. That
  file has three `react-refresh/only-export-components` warnings on export
  lines this change does not touch; they come from the file exporting functions
  next to a component.
- `vitest related` over the changed portal sources: 1407 passed and 2 failed.
  The failures are timeouts in `AssessmentsManagement.test.tsx` and
  `us-09.2-moderation-workspace.test.tsx`. Both also time out with the portal
  source reverted to HEAD, so they predate this change.
