# Assessment: what a `platform_admin` role row reaches without a live grant

Assessor run of 2026-12-23. Commit read and measured: `5e4c37e8127165ac0093d06c53676dcf546e93a7`
(`origin/dev`, Merge of #934). Own checkout:
`<MAC>/Projects/BrightPath-runtime/work/w-assess-platform-label-1223`.
No product code changed, nothing committed or pushed. Route list:
`assessment-platform-admin-label-routes.json` (same folder).

## Verdict

**High.** The reported defect is real and measured. Revoking or expiring a platform operator grant
changes nothing on 128 routes. Containment today is the blanket release refusal and the fact that no
product path creates the role row for someone who does not already hold one. Dev, test and local
staging are exposed.

| | Routes | Change data | Name or span other schools (of which change) | Platform-wide settings (of which change) |
|---|---|---|---|---|
| All with `platform_admin` (59 controllers) | 144 | 78 | 78 (39) | 41 (28) |
| GRANT_CHECKED | 16 | 13 | 16 (13) | 0 |
| LABEL_ONLY (52 controllers) | 128 | 65 | 62 (26) | 41 (28) |
| LABEL_ONLY with no other control refusing it in dev/test/staging ("guard-admitted") | 76 | 29 | 40 (13) | 26 (16) |
| of those, answered 2xx in a probe (handler effect proven) | 59 | 16 | | |

A guard-admitted route that answered 400 or 404 passed authorization; what its handler then does is
read from code, not proven. The other 52 LABEL_ONLY routes are stopped for everyone, or for a
tenant-less caller, by another control: 28 disabled operations, 16 deny-by-default capability or
evaluator, 4 need a tenant, 2 have no allowed lifecycle edge, 1 retired, 1 answers 401 to every
caller. They have no live-grant check; they would open if that other control were enabled. Scope,
money, identity and provisioning columns are my judgement; the rest is measured or cited.

## How it was measured

- Route list: compiled metadata of the real `AppModule` graph
  (`backend/src/common/testing/app-module-routes.spec-helper.ts`), not grep.
- GRANT_CHECKED: a TypeScript call graph from each handler to `livePlatformRoleGrants` and its
  siblings, plus route guards. A second `user_roles` read, MFA, release admission or a role-derived
  capability does not count.
- Behaviour: the real `AppModule`, all global guards, route guards, interceptors, pipes and services,
  over PGlite holding the whole `supabase/migrations` chain. Callers present signed tokens through the
  repository's own `AUTH_JWKS_VALIDATION=dual` test path with a random throwaway secret. No guard is
  mocked. Replaced: the throttler's counter store; outbound fetch (blocked; canned answer for the
  absent local search engine); one shared Prisma client (PGlite serves one connection).
- Every caller had a verified factor and a current step-up row (a label holder can enrol their own),
  so MFA policy is satisfied.
- Channel: native Bearer. The BFF cookie channel was not driven.

Commands (from `<checkout>/backend`), with their last result lines:

| Command | Result |
|---|---|
| `npx jest src/common/zz-assess-enumerate.spec.ts --maxWorkers=2` | `Tests: 1 passed, 1 total` |
| `node callgraph.js <backend> routes-raw.json callgraph.json` | `routes 144 errors 0 grantReach 13` (+3 by `PlatformOperatorGrantGuard`) |
| `npx jest -c jest.repo-contract.config.js src/zz-assess-sweep --maxWorkers=2 --forceExit` | `Tests: 1 passed, 1 total` / `Time: 77.688 s` |
| same, `src/zz-assess-writes` | `Tests: 1 passed, 1 total` / `Time: 43.214 s` |
| same, `src/zz-assess-contain` | `Tests: 1 passed, 1 total` / `Time: 35.074 s` |
| same, `src/zz-assess-impersonation` | `Tests: 1 passed, 1 total` / `Time: 72.764 s` |

A "passed" probe means it recorded what it saw; the findings are in the recorded values. The probe
specs are left untracked in my checkout (`backend/src/zz-assess*`, `backend/src/common/zz-assess-enumerate.spec.ts`);
their scripts are in the session scratchpad
`/private/tmp/claude-501/s/613042728385/scratchpad/w-assess-platform-label-1223/`. All were run one
at a time with `nice -n 10`, before the CTO's load rule arrived; nothing heavy was run after it.

## 1. How a principal gets the role

**Read.** `backend/src/auth/request-authorization-snapshot.helper.ts:243-250` reads `user_roles` by
`user_id` and the live profile's tenant (`NULL` for a tenant-less profile).
`backend/src/auth/roles.guard.ts:209-236` authorizes from those rows. Token claims are never read.
`super_admin` and any letter case normalize to `platform_admin` (`app-roles.ts:291`, `:357-374`).

**A tenant-scoped row is enough.** A school user holding `platform_admin` with their own `tenant_id`
is admitted: 42 routes answered 200, including the tenant list, and it changed ANOTHER school's plan
and raised an invoice against it. No handler requires the row or the principal to be global.
`crossTenantTargetProven` (`authorization-snapshot.helper.ts:198-212`) is the only place that does.

**Writers of `user_roles`** (all found by Prisma, raw SQL, edge-function and nested-write search):

| Writer | Can it write `platform_admin`? |
|---|---|
| `users/user-role-grant.helper.ts:101`, `users/user-role-set-replacement.helper.ts:151` | only if the actor already has a `platform_admin` row: `auth/role-grant-scope.helper.ts:79-88` delegates to `auth/role-mutation-policy.ts:23-39` (`onboarding/invitation-role-ceiling.ts:112-122`). The routes (`POST /user-roles`, `PUT /user-roles/:id`, `.../account`) admit only admin, principal, owner, org_admin, so the holder also needs one of those rows |
| `auth/role-context-scope.helper.ts:122`, `role-context-update.helper.ts:51` | no: actor rows are filtered to ADMIN (`inviter-authorizing-roles.ts:54-56`) |
| `onboarding/onboarding-invitation-acceptance.service.ts:164` | no: only owner, org_admin, principal (`custom-invitation-role.policy.ts:10-23`) |
| `organization/organization-init.steps.ts:119-127`, `principal/principal-hod-assignment.helper.ts:66`, `owner/owner-principal-assign.helper.ts:103`, `auth/principal-transfer-role.helper.ts:92`, `guardians/guardian-import.helper.ts:226` | no: fixed or closed role values |
| `tenancy-lifecycle/staff-transfer.helper.ts:278` | no: moves the school only |
| `auth/auth-dev.controller.ts:63-71` | no: refuses platform_admin and vendor; dev/test only |
| `supabase/functions/bulk-create-users/index.ts:459` | only for a caller already holding a platform row in the tenant: `_shared/scoped-provisioning-authz.ts:26-65` applies `canInviteRole` (`_shared/invitation-roles.ts:300-`) per role row. Here the label row alone is enough |
| Signup SQL functions (`20261208010000_profile_tenant_binding_guard.sql:96-98, 157-159`) | no: `admin` or `owner` |
| PostgREST as `authenticated` | no: write privileges revoked (`20260817011500_close_department_postgrest_bypass.sql:6`) |
| Seeds: `deploy/selfhost/seed/synthetic-seed.sql:359` (operator at `:51`), `scripts/dev-seed/test-users.local.sql:233-235` | yes, by hand-run seed |
| Product operator bootstrap (`platform-operator-bootstrap.helper.ts`, `backend/scripts/bootstrap-hosted-operator.mjs:124-131`) | writes NO role row; the hosted script refuses a subject that has one |

**So a tenant user, school administrator or self sign-up cannot obtain the row through any path I
found.** It comes from a seed, a manual or legacy database write, or an existing holder (who can give
it to others inside their tenant, through the two writers above). I did not look at any hosted
database, so I cannot say whether such rows exist there. The writer analysis is from code; no
escalation attempt by a non-holder was run.

**Removal.** Every product `deleteMany` on `user_roles` is predicated on a non-null `tenant_id`; I
found no product path that removes a tenant-less `platform_admin` row. Grant revocation
(`role-grants/platform-grant-revoke.helper.ts:150-168`) writes a revocation fact and ends elevations;
it does not touch `user_roles`. Disabling the profile does stop the holder (401).

**The reverse defect.** A principal shaped as the hosted bootstrap creates it (live grant, no row)
was refused on all 144 routes (403 "No roles assigned", or 404/401). The real operator cannot use
these routes; a label holder with no grant can. This matches INV-AUTHZ-173.

## 2. The routes

Full list with file, line, roles, guards, catalogue ids, class, observed status per caller and
release-restricted status is in the JSON. GRANT_CHECKED are the 16:

- `PlatformOperatorGrantGuard`: tenant create, update, delete (`platform/platform-tenants.controller.ts`).
- `TenancyLifecycleAuthority` in the handler: commercial offers (3), deletion plans (3), lifecycle
  timeline, cancellation, restriction and lift, suspension and lift, trial start.

Three of the 16 refuse even a live operator (`LIFECYCLE.OPERATION.NOT_GRANTED`: commercial-offer
list, deletion-plan read, lifecycle timeline); I infer their capability is not in the list A map
(`role-grants/role-grant-module-adapters.ts:179-181`), and did not check the map entry by entry.

**Behavioural control is partial for this class.** The three guard-checked tenant routes are proven
(label refused, live admitted). For the 10 handler-checked POST routes every caller got 400 on the
empty body before the handler ran, so their GRANT_CHECKED class rests on the call graph and code.

The 29 LABEL_ONLY routes that change data today: currency rate upsert; feature flags (create, update,
override set and remove); finance institution removal; platform invoice update and resend; tenant
invoice create; subscription plan delete and upsert; add-on create; contract overrides (create,
update, delete); plan templates (create, update, duplicate); scheduled job update; principal transfer
review (writes `user_roles`); bulk plan and bulk feature; platform settings (put, item put, item
delete); diagnostics kill switch; SMS budget; job schedule disable and new version.

## 3. Proof by behaviour

Callers: (a) role row, no grant; (b) role row with a revoked grant, and one with an expired grant;
(c) role row with a live grant.

| Route (family) | none | (a) | (b) revoked | (b) expired | (c) live |
|---|---|---|---|---|---|
| `GET /platform/tenants` (tenant directory) | 403 | 200 | 200 | 200 | 200 |
| `GET /platform/stats` (cross-school figures) | 403 | 200 | 200 | 200 | 200 |
| `PATCH /platform/tenants/:id` (GRANT_CHECKED control) | 403 | 403 | 403 | 403 | 200 |

On all 128 LABEL_ONLY routes, (a), (b) revoked and (b) expired got identical answers, and the same
status as (c).

Writes by the REVOKED operator, confirmed in the database (14 answered 2xx), for example:

- `POST /finance/tenants/:tenantId/invoices` -> 201, pending invoice of 999999.00 against the victim school.
- `POST /platform/bulk/plan` -> 200, victim school `subscription_tier` = `enterprise`.
- `POST /platform/bulk/feature` -> 200, feature written on the victim school.
- `PUT /currency-rates` -> 200, USD to KES = 1.
- `POST /admin/contract-overrides`, `/platform/subscription-plans`, `/plan-templates`, `/finance/subscription-addons`,
  `PUT /platform/settings/:key`, `POST /sms/budget/tenants/:tenantId` -> 2xx.

Writes were driven by the revoked and tenant-row callers only; for callers (a) and expired the proof
is the identical status on every route.

Where the harness could not prove a family: routes whose minimal body was rejected by validation, or
that need fixtures I did not build (transfer review, invoice resend, job schedules), show guard
admission only; their class rests on the call graph.

## 4. Containment today

- `ReleaseAdmissionGuard` (`common/guards/release-admission.guard.ts:95-128`). Measured with
  `VERCEL=1` set, label and live callers alike: 143 routes `503 RELEASE_AUTHORITY_UNAVAILABLE`,
  1 route `404 RELEASE.OPERATION.DISABLED`. This is the UNCONFIGURED baseline: no release authority
  or manifest was installed, and the HS256 test tokens are not accepted in a restricted runtime (the
  refusal comes before authentication). It is not a proof about an admitted operation.
- ADR-007 release catalogue (`release-catalogue.entries.ts`), which a manifest would admit by: 7 of
  the 144 have an entry; a restricted runtime refuses the rest as unmapped
  (`common/guards/release-operation.guard.ts:100-109`). Two restriction routes
  (`BP-TENANT-RESTRICT-001`, list A row 2) are GRANT_CHECKED. Five release-control routes
  (`BP-RELEASE-TCB-001`, a control prerequisite, "never enabled") are LABEL_ONLY but refused by the
  empty `TYPED_OFFLINE_GRANTS` (`common/capabilities/typed-offline.capabilities.ts:21-23`). Their
  `releaseControlRoute` mark (receipts, emergency disable) only exempts them from the
  emergency-disable refusal (`release-operation.guard.ts:71-85`).
- Feature 93 operation catalogue (`subscriptions/release/release-operation-catalogue.ts:49-168`), a
  second table: 10 of the 144 (all LABEL_ONLY). Nine SaaS lifecycle routes are **list C** (disabled)
  rows; `release.operations.list` is a full-scope row. All ten answer 404 in every runtime because
  `ACTIVE_RELEASE_PROFILE` enables nothing (`:192-195`).
- **So no LABEL_ONLY route is on list A or B; 9 are on list C (disabled); 5 are control
  prerequisites; 1 is full-scope disabled; 113 are in neither catalogue.** The only profile document,
  `FIRST_SCHOOL_PORTAL_V1`, is a draft; I found no manifest. **On code, catalogue and the draft
  profile, no LABEL_ONLY route is reachable in a release-restricted runtime today.**
- Reachable only outside release restriction: the 76 (29 changing) above, in development and test,
  and in the self-hosted staging stack, which runs `NODE_ENV=development`
  (`deploy/selfhost/docker-compose.staging.yml:12-16, 65`). `docker-compose.yml` and the
  practice-release overlay run production and refuse.
- **Not covered by this containment and not assessed:** Edge functions that admit on the
  `platform_admin` label run outside NestJS (for example `get-platform-stripe-settings`,
  `generate-subscription-invoice`, `store-integration-credentials`), and database RLS helpers
  (`is_platform_admin()`, `app_private.can_manage_role_scope`,
  `20260822010000_...sql:238-260`) read the same label for PostgREST reads.

## 5. Do services re-check a grant after the guard?

No, except the 13 handler checks above. The call graph finds no grant read below any LABEL_ONLY
handler, and the writes in section 3 succeeded. Two service "platform" checks re-read the label
itself, in ANY tenant: `finance/credit-note-apply.helper.ts:122-142`, used by
`finance-platform-writes.service.ts:101` and `finance-platform-invoice-actions.service.ts:32`.
Release control checks a capability derived from the role label
(`release-control/release-control-capability.helper.ts:37-44`).

## 6. Proposed fix (proposal only)

**Containment fix, narrowing only.** In `buildRequestAuthorizationSnapshot`
(`request-authorization-snapshot.helper.ts:225-270`), keep a `platform_admin`/`super_admin` row only
when the principal is tenant-less, the row has no tenant and no organization, AND
`livePlatformRoleGrants` (the reader `PlatformOperatorGrantGuard` uses,
`platform-operator-grant.guard.ts:24`) returns a grant. Filtering the snapshot, rather than only
adding a test in `RolesGuard`, covers in one place `authorizedRoles`, `userRoles`, `roleRows`,
`crossTenantTargetProven`, the release-control and job capability checks, and mixed-role routes
(other roles still admit). The extra read happens only when such a row exists.

In the same change, move the direct label readers to the same helper: `assertPlatformAdminCaller`,
`impersonation-authority.helper.ts:104`, `impersonation-context.helper.ts:78`, and the role-mutation
actor rows (`users/user-role-admin-authority.helper.ts:26-40`). Edge functions and the RLS helpers
need their own change.

**Second decision (owner/architecture).** To make the bootstrap operator able to work, the grant must
become the only source of platform authority, per operation (INV-AUTHZ-173,
`ROLE_CAPABILITIES.platform_operator`). That widens what a grant holder reaches, so it should not be
folded into the containment fix.

**What it breaks.** Any fixture or seed with the label and no grant: `scripts/dev-seed/test-users.local.sql`,
portal e2e platform principals, a self-host stack that never ran the operator bootstrap. The staging
operator has both (seed plus `deploy/selfhost/seed.sh:95-`, development mode only) and keeps working.
124 backend spec files name the role (static count; I did not run them against a fix); those that
drive the real guards with a label alone must seed a grant, and snapshot fakes need `access_grants`
and `platform_grant_revocations`. The hosted bootstrap is unchanged (no row, still refused). The
first-administrator invitation routes are already grant-based.

**Test that keeps the class closed.** A table over every compiled route whose roles include
`platform_admin` (from `compiledRoutesOf`, with a floor of 140 so it cannot pass empty): a caller
with the row and no grant, a revoked grant, an expired grant or a tenant-scoped row is refused on
sole-role routes and loses `platform_admin` from `authorizedRoles` on mixed routes; a live grant is
admitted (positive control). Plus a source rule that no non-test code selects `user_roles` by a
platform role outside that one helper.

## 7. Impersonation: who, how authorised, how recorded

- **Nobody can start it through the API in this build.** `AuthImpersonationController` is not
  registered (`auth/auth.module.ts:125-126`, O-05-2 "absent from the release-1 build"); the probe got
  404 on `POST /auth/impersonation/start`. `BrowserSupportElevationController` is not registered
  either (`auth/browser-support-elevation.controller.ts:38`).
- **The honouring path is still live.** `auth/supabase.strategy.ts:283-306` resolves an
  `x-impersonation-token` against `impersonation_logs`; the BFF runtime does the same for web-only
  rows (`bff-web-session.runtime.ts:120`, `browser-support-elevation-context.helper.ts:26-70`). A row
  can only come from a direct database write (the two writers are the unmounted services).
- **Authorisation if mounted.** Native start: `@Roles(ADMIN, OWNER)`
  (`auth-impersonation.controller.ts:98-99`), so its global-platform branch can never be true there;
  an admin/owner row covering the target's school (`impersonation-authority.helper.ts:100-112`) and a
  rank ceiling (`impersonation.service.ts:26-45`). Browser variant: `@Roles(PLATFORM_ADMIN)` and a
  tenant-less `platform_admin` ROW, **no live grant**. Neither has a step-up or second approver
  (no `RecentReauthGuard`, not in `elevation-purpose-routes.ts`). The per-request recheck
  (`impersonation-context.helper.ts:55-84`) reads role rows, so revoking a grant would not end a
  session. O-05-2 already requires own capability, second approver and step limits before it returns.
- **Recording.** The session row holds both ids; each honoured request writes an
  `impersonation.request` audit row with the actor as `user_id` and the target in `changes`
  (`impersonation-context.helper.ts:135-152`; 26 rows measured). **The domain write records only the
  target**: after the quarantine below, `stock_movements.created_by` and the write's audit `user_id`
  were the store keeper. The impersonator appears only in the separate request row.
- **Can an impersonated request do what the impersonator could not?** Behind `RolesGuard`, no, today:
  the global guards snapshot the actor, `RolesGuard` then finds `sub` is the target and refuses
  "Unable to verify permissions" (`roles.guard.ts:345-352`). This is a side effect, not a stated
  refusal. Behind `SupabaseGuard` alone, yes for at least one read: `GET /auth/roles` answered as the
  target (1 of 18 parameterless GETs tried; 2 gave the same answer, 15 did not answer 200). There are
  65 `SupabaseGuard`-only routes, 40 of them not GET; **those writes were not tested.**

## 8. The 33 operations

The 33 (13 timetable, 7 locale, 6 offline recovery, 5 release control, asset alerts, expired-lot
quarantine) match the compiled guard metadata. Measured through the whole app with a hand-written
session, a school owner impersonating a school admin (store keeper for the quarantine):

| Runtime | Result |
|---|---|
| development/test | 0 admitted: 25 answered `403` (the snapshot mismatch), 8 answered `404 RELEASE.OPERATION.DISABLED` (locale 7, asset alerts 1) |
| release-restricted (`VERCEL=1`) | 0 admitted: all 33 `503` |
| staging | same code as development; also needs a hand-written row. Not run against the staging stack |

Per operation (requirement, list, what refuses today; also `impersonation_33` in the JSON). In a
release-restricted runtime every one is refused by `ReleaseAdmissionGuard` (503, unconfigured
baseline). In development and test:

| Operations | Requirement, list | Refused today by |
|---|---|---|
| `academic.level_structure.in_force`, `.create`, `.supersede` | `BP-ACADEMIC-LEVEL-001`, **A row 16** | release/disable control, 404. **No `RolesGuard`** |
| `academic.subject.in_force`, `.create`, `.archive`, `.supersede` | `BP-ACADEMIC-SUBJECT-001`, **A row 17** | same 404. **No `RolesGuard`** |
| `asset.alert.list` | `BP-BLUEPRINT-0761-001`, full scope, disabled | same 404. **No `RolesGuard`** |
| `timetable.draft.create`, `.read`, `version.list`, `version.exceptions_read` | `BP-TIMETABLE-DRAFT-001`, B | subject mismatch, 403 |
| `timetable.draft.publish`, `version.deliveries_read` | `BP-TIMETABLE-PUBLISH-001`, B | 403 |
| `timetable.version.withdraw` | `BP-TIMETABLE-WITHDRAW-001`, B | 403 |
| `timetable.version.current_read`, `.student_projection_read` | `BP-TIMETABLE-VIEW-001`, B | 403 |
| `timetable.policy.current_read`, `.create`, `version.exception_record`, `utilization.read` | `BP-BLUEPRINT-0514/0515/0516-001`, full scope, disabled | 403 |
| 5 offline recovery `legacy.sync.*` | `BP-RELEASE-OPERATIONS-001`, control | 403 |
| `sync.reconciliation.conflict_read` | `BP-RELEASE-TCB-001`, control | 403 |
| 5 `release.control.*` | `BP-RELEASE-TCB-001`, control | 403 |
| `asset.stock.lot.quarantine_expired` | `BP-BLUEPRINT-0764-001`, full scope, disabled | 403 (message confirmed) |

The 403 cause is confirmed by message on the quarantine and inferred for the other 24 (same code,
same chain). The seven locale operations are the ones to watch: they are on list A and have no
`RolesGuard`, so enabling their admission removes today's only refusal.

So **none of the 33 is reachable with impersonation in any runtime over Bearer.** The builder's
"admitted" is what each route guard answers when run alone. Two latent ways it becomes true: the
locale and asset-alert guards have no `RolesGuard`, so enabling their release admission removes the
only refusal; and the BFF path carries the TARGET's snapshot, so a web-only session would pass
`RolesGuard` (read from code, not measured). Release control would still be refused: a
`platform_admin` cannot be a target under the rank ceiling, and its capability table is empty.

**`asset.stock.lot.quarantine_expired`, behaviour:**

- Owner as themselves: `403 OPERATION.NOT_PERMITTED`, ledger unchanged.
- Owner impersonating the store keeper, whole app: `403 FORBIDDEN "Unable to verify permissions"`,
  ledger unchanged.
- Same in a release-restricted runtime: `503 RELEASE_AUTHORITY_UNAVAILABLE`.
- Handler called directly with an impersonated principal (past the guard chain, so this is what a
  change in that chain would expose): executed; lot `L1`, 5 units, moved `ON_HAND` to `QUARANTINED`
  (`TRANSFER_OUT` -5, `TRANSFER_IN` +5), both legs and the audit row attributed to the store keeper.

**Does the role-row fix close impersonation?** Only the platform-label part (the dormant browser start
and the recheck, if they use the same helper). Tenant admin/owner impersonation is untouched. Separate
small fix, matching O-05-2: refuse `x-impersonation-token` and web-only support sessions outright in
this release (`supabase.strategy.ts:283-306`, `bff-web-session.runtime.ts:120`), with a test that a
hand-written session row plus header is refused on every route. Impersonation severity: **Low** today
(cannot be started, refused where it matters), **Medium** if mounted without that work.

## Seen in passing

- Over native Bearer, `PATCH /platform/tenants/:id` with a live grant answered 200 with no purpose
  step-up: the elevation stage covers only the BFF channel by design (`purpose-elevation.guard.ts:84`).

## Not determined

- Whether any hosted database holds `platform_admin` rows (no hosted system was touched).
- Whether any hosted runtime has an enabled release manifest or boot authority installed.
- BFF cookie-channel behaviour for these routes and for web-only support sessions.
- Edge functions and RLS/PostgREST reads under the label.
- Handler effects of routes where my request was rejected by validation or lacked fixtures.
- Impersonated writes on `SupabaseGuard`-only routes.
- No mutation proof: nothing was changed.

## Lessons

- anomaly: a PGlite harness with several `PrismaService` instances answered 503 on every request |
  instance fix: override `PrismaService` with one client | tool cause:
  `release-authority-pglite.fixtures.ts:41-43` sets one connection and does not say a full `AppModule`
  builds several clients | class check: none added (assessment only); proposed: a comment and override
  helper in that fixture | proof: same request answered 200/403 after the override.
- anomaly: my first route join read one of the two operation catalogues and reported 7 catalogued
  routes instead of 17 | instance fix: joined `catalogue_operation_id` metadata and recounted | tool
  cause: two tables both called a release catalogue
  (`release-catalogue/release-catalogue.entries.ts`, `subscriptions/release/release-operation-catalogue.ts:49`)
  | class check: none added (assessment only); proposed: a census asserting every
  `@CatalogueOperation` route is listed beside its ADR-007 entry state | proof: recount 5+10+113 = 128.
- Line appended to `agent-lessons.jsonl`.
