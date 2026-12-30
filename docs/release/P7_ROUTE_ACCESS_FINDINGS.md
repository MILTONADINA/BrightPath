# P7 route access findings: the "admin capability gap" and the operator 403

Scope: the denials recorded by the P7 staging journey runs (test-mode portal build, local staging stack) for the
seeded school administrator (`synthetic.admin@example.org`, `user_roles` label `admin`, seed/synthetic-seed.sql
step 9) and the seeded platform operator (label `platform_admin` plus the live PLATFORM grant seed.sh bootstraps).
This is source analysis at the branch head; the staging stack was not started, called or re-run (the CTO reruns
the journeys). The portal route table is presentation only; NestJS authorizes every call.

Sources used:

- Portal route table: `apps/portal/src/hooks/useCapabilities/roles-*.ts`, matched by
  `capabilityRouteOwnsPath` (`capability-route-policy.ts`). `ProtectedRoute` checks the concrete URL and logs the
  `route_access` denial; `RBACRoute` checks the mounted route pattern.
- Grant source: `backend/src/auth/role-grants/first-school-role.catalogue.ts` (OWNER-GRANT-001 Option A, the
  CLOSED list A catalogue; the only roles a grant can carry are `platform_operator`, `school_administrator`,
  `teacher`, `finance_preparer`, `finance_approver`). Grants are issued only through `POST /api/v1/access/role-grants`
  (school) and the platform grant route, and only for list A operation ids.
- `docs/architecture/RBAC.md` ("a route, UI control, role label or feature name is not permission";
  "Changing authorization safely").

## Route table

Ownership column = the role labels whose route entry admits the path at HEAD (probe of `capabilityOwnersForRoute`
over the mounted route tree, before the fix below).

| Route (journey) | Spec citation | Expected principal per spec | Owners at HEAD | Cause class | Fix or reason |
|---|---|---|---|---|---|
| `/transport/routes` (`full-school-ops-b-transport.ts`, BP-TRANSPORT-ROUTE-001) | features/feature-38-transport.md US-38.2 ("As a transport officer"), Data Ownership "Capabilities" (`transport.route.publish` etc. are independent capabilities), Navigation ("portal Transport section, absent unless the capability is held"), Assumptions/Release Status (all seven rows NOT_LISTED in FIRST_SCHOOL_PORTAL_V1, "disabled and denied at the server") | A principal holding `transport.route.publish` (transport officer). No grant source defines it: list A has no transport row, so nobody can hold it | `driver` only (bare `/transport` root) | (i) correct for the administrator: NOT_PROVEN, grant undecided. Plus a (ii) defect on the same route: the `driver` label's `/transport` prefix root owned the officer management screens | (ii) fixed: driver narrowed to `/transport/dashboard` (feature 38 "Read scope": drivers read only their assigned trip manifest). Administrator stays denied; the journey must stay NOT_PROVEN until a profile admits a transport row and OWNER-TRANSPORT-FAMILY-001 / a grant source exists |
| `/transport/custody` (`full-school-ops-b-transport.ts`) | feature-38 US-38.6 ("As a school administrator" keeps custody transitions authorized), FR-007/FR-008, same capability and release rows | Administrator is the named actor, but by capability (`transport.handover.resolve` and custody capabilities), which no grant source defines | `driver` only | (i) NOT_PROVEN (+ same (ii) driver over-grant, fixed) | Same as above. A role label never admits it (RBAC.md) |
| `/admin/asset-journeys` (`full-school-ops-b-assets.ts`, BP-BLUEPRINT-0758-001) | features/feature-58-asset-stock-journeys.md US-58.2 ("asset officer"), "Authorization predicate per operation" (stage capabilities `asset.assignment.reserve`, `asset.handover.create` ...; "a role label or rank grants none of them"; names are working labels until LB-09), Release Status ("Not in list A, B or C ... Disabled; routes absent or denied") | Holder of the asset stage capability; no grant source defines one | none | (i) correct: NOT_PROVEN, grants undecided | Keep deny-by-default. Adding a role label would contradict feature 58. The journey cannot pass with any seeded principal |
| `/admin/inventory/stock/:itemId` (`full-school-ops-b-assets.ts`) | feature-59 (stock model); same release status (not listed) | Capability holder (undecided) | `admin`, `school_admin` (via legacy `/admin/inventory` root) | Not denied by the route table | No change; a failure here is the server's release denial, not the portal |
| `/it/dashboard` (`full-school-ops-b-ict.ts`, BP-ICT-SUPPORT-TICKET-001) | features/feature-20-ict-support.md FR-005 (rows NOT enabled by FIRST_SCHOOL_PORTAL_V1; "routes, navigation and jobs are absent or denied at the server, and an installed route, role label or client flag never enables it"), FR-009, CAPABILITY-NAMES decision ("feature 20 stays disabled in release 1") | ICT support technician holding `ict.*` capabilities; no grant source | none | (i) correct: the route is absent to every label | Keep deny-by-default. The journey's "proven here only" part (the dashboard's `ict-denied` state) is unreachable for any seeded principal because the screen is absent before the server is asked; see "Journey changes" |
| `/alumni` and `/alumni/dashboard` (`full-commercial-platform.spec.ts`, features 44-50) | feature-50 Assumptions ("Alumni is entirely outside the first-school profile ... must be absent or denied in the V1 build ... non-activating"); feature-45 FR-002 (directory is an explicit capability; a role name MUST NOT be a universal audience); feature-44 "Capability" (labels ADMIN/PRINCIPAL create no authority) | No principal in release 1; later a capability holder | `admin`, `school_admin` | NOT a route-table denial at HEAD: the table admits the `admin` label (see test) | No change. The recorded bounce is not reproduced from the source at this head; the CTO rerun should capture which path the `route_access` log names. Separately, the `admin` label's `/alumni` prefix also owns `/alumni/directory` and `/alumni/donations`, which feature 45 FR-002 says a role name must not open (open question 1) |
| `/settings/billing?upgrade=true` (`full-commercial-platform.spec.ts`, feature 93 alias) | features/feature-93 FR-009/FR-010 (standing); `admin.routes.tsx` alias `/settings/billing` -> `/finance/subscription-billing` (query preserved) | School administrator reaches the alias target | `/settings/billing`: `admin`, `school_admin`, `org_admin`; `/finance/subscription-billing`: `admin`, `school_admin` | NOT a route-table denial at HEAD | No change. Same as the alumni row: not reproduced from source; rerun needed with the logged path |
| `GET /platform/commercial-offers` as operator (`full-commercial-platform.spec.ts`, expects 200) | features/feature-36-tenancy-lifecycle.md FR-008/FR-009, API row (`saas.catalog.manage`; approval by a second operator with `saas.catalog.approve`), Release Status ("BP-SAAS-CATALOG-001 ... List C: disabled, Post-launch") | An operator holding `saas.catalog.manage`; no grant source defines it in release 1 | portal screen `/platform-admin/commercial-offers`: `platform_admin` | (i) correct behaviour: NOT_PROVEN | See "Operator 403" below. No seed change is possible or allowed |

## Operator 403 on `GET /platform/commercial-offers`

- `backend/src/tenancy-lifecycle/commercial-offer.controller.ts`: `@Roles(UserRole.PLATFORM_ADMIN)` (the operator's
  label passes), then `authority.assertGranted(actor, 'saas.catalog.manage')`.
- The grant port is bound to `RoleGrantTenancyLifecycleGrants`
  (`backend/src/auth/role-grants/role-grant-module-adapters.ts`), whose closed map `TENANCY_LIFECYCLE_LIST_A` admits
  only `tenant.restrict`, `tenant.restrict.lift` (BP-TENANT-RESTRICT-001) and `saas.activate`
  (BP-SAAS-ACTIVATE-001). `saas.catalog.manage` is unmapped, so `isGranted` answers false for every principal and the
  read refuses `LIFECYCLE.OPERATION.NOT_GRANTED`, mapped to 403 (`backend/src/common/errors/error-codes.ts`).
- The missing-PLATFORM-scope note (PR #679 era, commit `a66da9d252` added the PLATFORM scope class; `fbbb5b75be` made
  the portal read the tenant-less operator's projection) is not the cause: the operator's live PLATFORM grant carries
  the `platform_operator` catalogue, and that catalogue has no BP-SAAS-CATALOG-001 operation. A correct PLATFORM
  grant still cannot admit the read.
- Specified path to obtain the scope: none. BP-SAAS-CATALOG-001 is List C (disabled, post-launch); adding it to the
  catalogue or the closed map would widen release admission and is an owner act (OWNER-GRANT-001, PROFILE-R1).
- Proof: `backend/src/auth/role-grants/role-grant-module-adapters.spec.ts` "non-list-A lifecycle capabilities stay
  denied even for the operator" (asserts `saas.catalog.manage` is false for the seeded operator).

## Seed (deploy/selfhost/seed/e2e-principals*.mjs)

No seed change. For every route above the owning spec defines no grant: transport, asset, ICT and alumni
capabilities have no grant source, and `saas.catalog.manage` is outside list A. The grant mechanism the seed uses
(`POST /api/v1/access/role-grants`, `issueSchoolGrants`) can only issue the four list A school roles, none of which
carries any of these operations, so there is no grant the seed could issue through the product route, and none
may be written by SQL.

## Code change

- `apps/portal/src/hooks/useCapabilities/roles-extended.ts`: `driver.routes` changed from
  `['/dashboard', '/transport']` to `['/dashboard', '/transport/dashboard']`. The bare root owned
  `/transport/routes`, `/transport/fleet`, `/transport/custody` and the `/transport` management dashboard, which
  contradicts feature 38 "Read scope". The existing assertion "driver has transport view access"
  (`/transport/dashboard`) still holds.
- `apps/portal/src/hooks/useCapabilities/p7-route-access.test.ts`: pins each row above. NOT_PROVEN cases assert
  the current fail-closed behaviour. Mutation proof: with the old driver root restored, the two transport cases
  fail (`expected [ 'driver' ] to deeply equal []`); with the fix, all 6 pass.

## Journey changes recommended (outside this job's lanes: `apps/portal/e2e/**`)

1. `full-commercial-platform.spec.ts`, "feature 36 FR-009: commercial offers ... operator": the `toBe(200)`
   expectation contradicts feature 36 Release Status. Retitle it
   `NOT_PROVEN: BP-SAAS-CATALOG-001 saas.catalog.manage has no grant source (List C, disabled)` and assert the
   current 403 `LIFECYCLE.OPERATION.NOT_GRANTED`; keep the no-invented-plan check.
2. Transport and asset journeys: keep NOT_PROVEN until a profile admits the rows and a grant source exists; with the
   administrator they correctly land on the dashboard.
3. ICT journey: its "proven here only" part needs a principal that can open `/it/dashboard`; no label may
   (FR-005), so the case can only prove the client denial (redirect away from `/it/dashboard`).
4. Alumni and billing: rerun and record the path that `route_access` names; the table at this head admits both.

## Journey changes applied (2026-11-27, test and seed side only)

Driven by the 2026-11-26 re-record on dev d069a2e2a2 (class (b) failures). No product code changed.

- Transport (`full-school-ops-b-transport.ts`), asset journeys and stock advisories (`full-school-ops-b-assets.ts`)
  and ICT (`full-school-ops-b-ict.ts`): titled `NOT_PROVEN`; each asserts the user is sent to `/admin/dashboard`
  without the product screen, and the server refusal (`e2e/not-proven-refusal.ts`). Asset journey reads answer
  404 `RELEASE.OPERATION.DISABLED` in every runtime (AssetJourneyAdmissionGuard). Transport and ICT reads are
  asserted to answer the registered disabled response the specs name; a runtime whose release gate only reports an
  unlisted binding serves them, and that run fails the server half (the enforcing-gate item handled elsewhere).
- Operator commercial offers (`full-commercial-platform.spec.ts`): `NOT_PROVEN: BP-SAAS-CATALOG-001`, asserts 403.
  The re-record logged the 403 from `RolesGuard` (`ROLE_INSUFFICIENT`), before the `saas.catalog.manage` check this
  document traced; either way no operator holds the read in release 1.
- Alumni: the re-record answered recommendation 4 above. No `route_access` denial: the route table admits `admin`, and the
  bounce is the server's events capability refusal (403 `ALUMNI.EVENT.CAPABILITY_REQUIRED`). The journey is
  `NOT_PROVEN: BP-BLUEPRINT-0700-001` and pins what the user sees. Portal finding (not fixed, product code):
  `apps/portal/src/pages/alumni/AlumniManager.tsx:47-55` shows the generic "Failed to load" error state for that
  refusal, with a retry that cannot succeed, instead of a clear denied state; the code is also unregistered in the
  error envelope (`backend/src/alumni/alumni-event-capability.guard.ts:94`, logged as `registry_unknown_code`).
- Announcements and message edit/retract (`full-communication.spec.ts`): `NOT_PROVEN`; the administrator's publish
  and history reads answer 404 `RELEASE.OPERATION.DISABLED` (DurableProcessAdmissionGuard, no comms operation is
  admitted); the teacher is sent to `/teacher/home`.
- Seed: `deploy/selfhost/seed/e2e-principals-p7.sql` kinds 40-44 add conduct, library, transport, asset and stock
  fixtures (data only: still no grant, role, purpose grant or capability is written, as "Seed" above requires).
  The conduct case list shows only leaves where the caller holds a conduct purpose grant (feature 60 FR-008) and no
  product route issues one to the administrator, so the conduct journeys are declared but are expected to find no
  case until that grant source is decided.

## Open questions

1. Feature 45 FR-002 / feature 50: the `admin` and `school_admin` labels own the whole `/alumni` tree (directory,
   donations, mentorship, outcomes). Which staff capability opens the alumni manager is undecided. Narrowing it now
   would change the alumni journey's expected access, so it is left for the owner.
2. The `driver` label still owns `/transport/dashboard` (the transport officer dashboard). Feature 38 gives drivers
   only their trip manifest; an existing test keeps this access, so it is left as it is pending a decision.
