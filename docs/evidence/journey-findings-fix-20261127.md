# Journey findings fix (2026-11-27): operator commercial offers refusal and the alumni screens

Branch `feature/journey-findings-fix-20261127`. Findings from the 2026-11-26 local staging re-record
(`docs/evidence/staging-journeys-20261126-rerecord.md`) and the independent verifier of commit `0742bd01a8`
(`docs/release/P7_ROUTE_ACCESS_FINDINGS.md`). Local unit/route evidence only; nothing was deployed and no live
system was touched. This is not release readiness.

## 1. `GET /api/v1/platform/commercial-offers` as the platform operator

### Specification followed

- features/feature-36-tenancy-lifecycle.md Release Status: "BP-SAAS-CATALOG-001 ... List C: disabled,
  Post-launch"; FR-008/FR-009 and the API row require `saas.catalog.manage`.
- The controller documents `@ApiForbiddenResponse({ description: 'LIFECYCLE.OPERATION.NOT_GRANTED or
  LIFECYCLE.STEP_UP.REQUIRED' })`; its siblings in `backend/src/tenancy-lifecycle/` refuse the same way
  (`SupabaseGuard, RolesGuard` + `@Roles(UserRole.PLATFORM_ADMIN)`, then `TenancyLifecycleAuthority`).
- Feature 36 UX: "denied state is neutral and reveals nothing" (`DENIED_COPY` in
  `apps/portal/src/pages/tenancy-lifecycle/lifecycle-screen-shared.ts`).

### What the recorded answers show (the finding's premise does not hold)

The verifier attributed the operator's 403 to `RolesGuard` with the unregistered fallback code `FORBIDDEN`. The
local staging backend log (`docker logs bp-v1-20261120-backend-1`, read-only) shows two different requests:

- 05:49:49 UTC, the school administrator (`userId ...0002`, tenant set; test 5 "a school administrator is refused
  the operator commercial offers read"): `RolesGuard {"event":"authz_denied","route":"GET
  /api/v1/platform/commercial-offers","reason":"ROLE_INSUFFICIENT"}`.
- 05:51:08 UTC, the operator (`userId ...0001`, `tenantId:null`, test 8): `statusCode 403`, `"error":"This
  lifecycle operation is not granted"`, `"errorCode":"LIFECYCLE.OPERATION.NOT_GRANTED"`.

So the operator already receives the registered code the specification and the controller document, from the same
guard pattern as its siblings, and the recorded page shows `This action is not available for your account.`
(artifacts-234620 error-context.md). No controller, guard or portal product code was changed for this item;
who may call the route, `RolesGuard` and the tenant/platform predicates are untouched.

### Tests added (pin the behaviour)

`backend/src/tenancy-lifecycle/commercial-offer.BP-SAAS-CATALOG-001.refusal.spec.ts`: real `RolesGuard` over the
seed's live rows, real `TenancyLifecycleAuthority`, real `RoleGrantTenancyLifecycleGrants` (the operator holds every
platform grant the resolver can answer), real `HttpExceptionFilter`:

| Caller | Status | `error.code` | `message_key` |
|---|---|---|---|
| (a) operator, every platform grant | 403 | `LIFECYCLE.OPERATION.NOT_GRANTED`, details `{capability: saas.catalog.manage}` | `error.lifecycle.operation.not_granted` |
| (b) school administrator (no platform role) | 403 | `FORBIDDEN` (RolesGuard, no code of its own) | `error.unregistered` |
| (b2) tenant user with no role row (added by the verifier) | 403 | `FORBIDDEN` (RolesGuard "No roles assigned to this user") | `error.unregistered` |
| (c) no credential (real `SupabaseGuard` + `SupabaseStrategy`) | 401 | `AUTH.SESSION.REQUIRED` | `error.auth.session.required` |

Mutation: removing `assertGranted(..., 'saas.catalog.manage')` from `list()` makes (a) fail (`Expected: 403`,
`Received: 200`).

`apps/portal/src/pages/tenancy-lifecycle/platform/__tests__/CommercialOffers.BP-SAAS-CATALOG-001.denied.test.tsx`:
`LIFECYCLE.OPERATION.NOT_GRANTED` renders the info (denied) alert with `DENIED_COPY`, no list, no empty state; an
unknown failure stays the error alert. Mutation: dropping `LIFECYCLE.OPERATION.NOT_GRANTED` from `isDenied` fails it.

### Not decided by the specification (stopped)

Case (b): `RolesGuard`'s bare 403 answers the filter fallback `FORBIDDEN`, which is unregistered, on every
role-gated route. Registering it (a `LEGACY_CODE_ALIASES` entry) or giving `RolesGuard` its own code is a global
error-contract decision outside this task ("do not touch RolesGuard globally").

## 2. `/alumni` offered to the school administrator

### Specification followed

- features/feature-50-alumni-profile-consent.md Assumptions: "Alumni is entirely outside the first-school profile:
  no alumni row is in list A of FIRST_SCHOOL_PORTAL_V1, `/admin/alumni` and `/support/alumni` are portal routes
  (ROUTE_CLASSIFICATION) that must be absent or denied in the V1 build".
- features 44-48 "Release gating": an unadmitted operation "has no routable success path, navigation entry, job or
  deep link (BP-RELEASE-AC-001, ADR-007)".
- Feature 46 API: "An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label";
  clients "discriminate by `code`". BP-ERROR-CONTRACT-001: an unregistered code reaching a client must be zero.

The specification says absent, so the screens were made absent rather than given a denied state.

### Changes

- Portal: every mounted alumni route (`/alumni`, `/alumni/dashboard`, `/alumni/donations`, `/alumni/directory`,
  `/alumni/mentorship/*`, `/alumni/success-stories`, `/alumni/outcomes/*`, `/alumni/journeys`,
  `/alumni/international`, `/admin/alumni`) is `ABSENT` in `apps/portal/src/routes/release-profile-routes.ts`
  and its registration is filtered through `routesInBuild` (the existing release-profile mechanism used for
  `/parent/*`, `/student/*` and `/departments`). No role check was added; the `admin` label's route-table entry
  stays but can no longer open a route that the release build does not register. Navigation was already empty
  for unbound entries (`filterNavigation`). As with the other ABSENT routes, development and test builds keep the
  screens so they stay verifiable.
- Backend: `ALUMNI.EVENT.CAPABILITY_REQUIRED` is now an `ErrorCode` (403) with a fail-safe registry row in
  `error-contract-v1-rows.ts` (reachable from the V1 build), listed in the reachable-codes spec; the guard emits it
  with a safe message. Ratchet: unregistered count unchanged at 1130 (the new value is registered).

### Before / after

| | Before | After |
|---|---|---|
| Release build, administrator opens `/alumni` | screen mounts, calls `GET /alumni/events`, shows "Failed to load" | no route matches; not-found page |
| `GET /api/v1/alumni/events` as administrator | 403 `ALUMNI.EVENT.CAPABILITY_REQUIRED`, `message_key: error.unregistered`, log `registry_unknown_code` | 403 `ALUMNI.EVENT.CAPABILITY_REQUIRED`, `message_key: error.alumni.event.capability_required`, message "This alumni event operation is not granted" |

### Tests

- `apps/portal/src/tests/routes/alumni-release-absent.test.tsx` (administrator: every mounted alumni route is
  ABSENT, the release table registers none, `/alumni` deep link renders not-found, the menu offers no alumni entry).
  Mutation: removing `"/alumni": "ABSENT"` fails 4 of 5.
- `apps/portal/src/tests/release/release-route-table.G5.5.test.tsx` now also sweeps the `:id` alumni path.
- `backend/src/alumni/alumni-event-capability.BP-ERROR-CONTRACT-001.spec.ts` (exact 403 body). Mutation: removing
  the registry row makes it fail with `message_key: error.unregistered`.

## Open questions

1. Register the `FORBIDDEN` fallback (or give `RolesGuard` a registered code) under BP-ERROR-CONTRACT-001?
2. The journey `full-commercial-platform.spec.ts` (outside this lane, `apps/portal/e2e/**`) can now pin
   `LIFECYCLE.OPERATION.NOT_GRANTED` for the operator, and the alumni journey must expect not-found in a release
   build (or keep the test-mode screen, where `/alumni` still mounts and the registered refusal is answered).
3. Feature 46 O-53-4: when the release authority enforces per-operation admission, the alumni events read should
   answer `404 RELEASE.OPERATION.DISABLED` before the capability guard; that is release-authority work.
