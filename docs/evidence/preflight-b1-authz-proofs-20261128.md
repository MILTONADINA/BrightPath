# Preflight section B, part 1: rows G5.5, G3.3, G2.5, G6.3 (2026-11-28)

Tree: branch `feature/batch34-preflight-a-gap2-gate56-20261128`, base
`0b8568a74a` (batch 34 tree with the section A results). Local unit-level
proofs only: no deployed build, no HTTP ingress against a running artifact, no
canonical backend receipt. Commands ran from `backend/` after
`npx prisma generate` with `NODE_PATH` set to the pnpm tslib directory, jest
capped at `--maxWorkers=2`. This file proposes evidence-cell and gap-list text;
it does not edit `docs/release/V1_PREFLIGHT_EVIDENCE.md` or
`docs/release/V1_PREFLIGHT_GAPS.md`.

Re-measure of the cited specs on this tree (before any change):

    npx jest src/common/tenancy/G6.3.two-tenant-sibling-school.spec.ts \
      src/auth/public-surface-allowlist.G25.spec.ts \
      src/auth/public-surface-effects.G25.spec.ts \
      src/common/guards/release-enforce-answers.e2e.spec.ts --maxWorkers=2
    Test Suites: 4 passed, 4 total
    Tests:       76 passed, 76 total

Shared test helper (new): `backend/src/common/testing/app-module-routes.spec-helper.ts`
walks the REAL `AppModule` graph (imports, dynamic modules, forwardRefs) by
reflection and returns every compiled HTTP route keyed by its exact catalogue
binding. `fullSurface` loads the graph the way the offline OpenAPI export does
(`SWAGGER_EXPORT=true`), which also registers the env-switched BFF web-session
and ceremony controllers, so it is the widest graph any runtime builds.

## G5.5 / 137

Before: PARTIAL. Server-side rejection was proven only for four routes
(`release-enforce-answers.e2e.spec.ts`: payroll x3 and the legacy report-card
route); "server-side/old-client rejection for every disabled operation" open.

Built: `backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts`
(6 tests). Every compiled binding of the full AppModule graph (3218) is run
through the real global `ReleaseOperationGuard`, the real
`ReleaseCatalogueGateService` and `RELEASE_CATALOGUE_ENTRIES` with
`NODE_ENV=production`:

- 3127 non-catalogued bindings each answer `404 RELEASE.OPERATION.DISABLED`
  (exact count pinned; any other outcome is listed and fails);
- the 89 compiled typed catalogue bindings only defer (to the ADR-007
  `ReleaseAdmissionGuard`, registered immediately before it, asserted), and the
  2 release probes pass;
- the 5 legacy generic-sync bindings (old clients) answer 404 although they are
  catalogued;
- `VERCEL=1` with `NODE_ENV=development` enforces the same 404;
- under an in-force emergency disable every binding except the 5 exempt ones
  (2 health probes, release-control receipts and emergency-disable,
  reconciliation read) answers `503 RELEASE.AUTHORITY.UNAVAILABLE`.

Commands and result lines:

    npx jest src/common/guards/release-operation-disabled.census.G5.5.spec.ts --maxWorkers=2
    Tests:       6 passed, 6 total

Mutation proof (deny-only check removed: `isCompiledTypedOperation(context) || true`
in `release-operation.guard.ts`, then restored; `git status` showed no diff to
the guard afterwards):

    Tests:       3 failed, 3 passed, 6 total     (guard mutated)
    Tests:       6 passed, 6 total               (restored)

Proposed evidence cell (status PARTIAL):

> 2026-11-28 (`docs/evidence/preflight-b1-authz-proofs-20261128.md`): server-side
> rejection census `backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts`
> (6 tests, mutation-proved): every compiled binding of the full AppModule graph
> (3218) through the real ReleaseOperationGuard and closed catalogue in a
> release-restricted runtime; 3127 non-catalogued bindings answer
> 404 RELEASE.OPERATION.DISABLED, the 89 typed entries only defer to
> ReleaseAdmissionGuard (which refuses every product route under the production
> uninstalled boot source, release-enforce-answers.e2e.spec.ts), legacy
> generic-sync old-client bindings answer 404, the emergency disable answers 503
> on all but 5 exempt bindings. Still open: guard-level census, not HTTP against
> a built artifact; signed projection end to end; revoked scope is proven at the
> guard layer in G3.3 only; `/departments`-style modules beyond the profile's
> ABSENT list (portal). Closer: ENG (artifact-level HTTP run), then the release
> receipt.

Gap list: replace the G5.5 "Next:" with
"Next: run the same census as HTTP requests against the built release artifact
(`dist/`) with the production boot source; then the signed projection end to end."

## G3.3 / 78

Before: PARTIAL. RolesGuard refusal codes and INV-TENANCY-013 by-id 404s
existed; per-operation positive/negative proofs for every enabled operation,
revocation-between-requests and a Gate [28] receipt were open. No census over
`RELEASE_CATALOGUE_ENTRIES` existed (G2.6's `v1-effect-fence.G2-6.spec.ts`
covers effectful routes only, live/revoked grant only).

Built: `backend/src/common/tenancy/G3.3.catalogue-scope-census.spec.ts`
(10 tests). The set is derived: every BUSINESS_HTTP catalogue entry of scope
TENANT_SCHOOL_RESOURCE (75), each resolved to exactly one compiled handler in
the full AppModule graph. Per handler:

- not `@Public`, not a release probe, `SupabaseGuard` present (all 75);
- the authority decider is pinned (no route without one): SchoolCapabilityGuard
  23, FinanceAdjustmentsAdmissionGuard 23, FinanceCollectionCapabilityGuard 19,
  LocalePolicyCapabilityGuard 5, in-handler current-grant reads: role-grants
  helpers 2, `admitAcademicOperation` 2 (published/history grade reads, whose
  only route guard is SupabaseGuard), legacy refund delegation 1
  (`POST /finance/refunds`: route guards SupabaseGuard, RolesGuard,
  LegacyFinanceWriterGuard; the grant read is inside
  `LegacyRefundDelegationService`);
- for the 23 SchoolCapabilityGuard handlers, the real guard over a grant store
  that applies the real Prisma `where`: a live grant at A1 admits and sets the
  request scope to exactly `[A1]` in tenant A; refused 403 for no grant, a
  role lacking the declared capability, a named sibling A2 (query, body and
  `x-school-id` header), a same-principal grant in tenant B, a supplied
  `x-tenant-id` of tenant B, an impersonated subject; on the SAME guard and
  store, a revocation fact or an expiry between two requests refuses the next;
- for all 75, the real AuthorityGenerationGuard admits and then refuses the
  next request after a committed principal revocation
  (`AUTHORITY_GENERATION_STALE`).

Commands and result lines:

    npx jest src/common/tenancy/G3.3.catalogue-scope-census.spec.ts --maxWorkers=2
    Tests:       10 passed, 10 total

Mutation proof (`assertNamedSchoolsGranted` skipped in
`school-capability.guard.ts`, then restored):

    Tests:       1 failed, 9 passed, 10 total    (sibling-school test fails)
    Tests:       16 passed, 16 total             (restored; run with the G5.5 census)

Proposed evidence cell (status PARTIAL):

> 2026-11-28 (`docs/evidence/preflight-b1-authz-proofs-20261128.md`):
> `backend/src/common/tenancy/G3.3.catalogue-scope-census.spec.ts` (10 tests,
> mutation-proved) derives the 75 BUSINESS_HTTP TENANT_SCHOOL_RESOURCE catalogue
> operations, resolves each to its one compiled handler, proves each
> authenticates and is not public, and pins its authority decider (no route
> without one). For the 23 SchoolCapabilityGuard operations the real guard
> proves the positive scope (exactly the granted school) and refuses no grant,
> wrong role, sibling school, foreign-tenant grant, supplied foreign tenant,
> impersonation, and revocation or expiry between requests. For all 75 the
> real AuthorityGenerationGuard refuses the next request after a principal
> revocation. Still open: the same positive/negative matrix for the 52
> operations decided by the finance, locale-policy and in-handler grant reads;
> the resource and relationship predicate inside each service for every
> operation (G6.3 covers a subset); purpose binding per operation; a Gate [28]
> canonical receipt. Closer: ENG (matrix extension, canonical run).

Gap list: replace the G3.3 "Next:" with
"Next: extend `G3.3.catalogue-scope-census.spec.ts` with the same matrix for
FinanceAdjustmentsAdmissionGuard and FinanceCollectionCapabilityGuard (42
operations); then the canonical receipt for Gate [28]."

## G2.5 / 64

Before: PARTIAL. 43 `@Public()` routes pinned; no-tenant-effect proven for 9;
NOT_PROVEN ledger at 34 (`public-surface-allowlist.G25.spec.ts`). Re-measure:
the cited specs pass (see the re-measure block above).

Scope note: the five TOKEN_BOUND routes in the pin are the token-bound
pre-principal routes. Invitation ACCEPTANCE is not public:
`grep -c "@Public" src/identity/identity-invitations.controller.ts` printed `0`
(the controller is `@UseGuards(SupabaseGuard, RolesGuard)`), and the legacy
`POST /onboarding/invitation/accept` answers the registered disabled refusal.

Built: `backend/src/auth/public-surface-token-bound.G25.spec.ts` (11 tests),
through the real controllers and services over a Prisma double that records
every model, operation and `where`:

- `GET /onboarding/invitation/:token`: answers RELEASE.OPERATION.DISABLED; the
  controller has no constructor dependency;
- `POST /onboarding/invitation/preview`: a forged token makes one lookup by the
  keyed digest (the raw token is in no call), writes nothing, generic body; a
  valid token reads only its invitation and that invitation's school under
  the invitation's own `tenant_id`, returns no full address, writes nothing;
- `GET /auth/signup-intents/:token`: one lookup, 404 for an unknown token,
  no write; `signup_intents` has no tenant/school/organization column (schema);
- `POST /auth/signup-intents/send-resume`: unknown email: one lookup, no write,
  no email; pending intent: exactly one write, `signup_intents.updateMany`
  `{id, status: 'pending'}` with data `updated_at` only, one email to the row's
  own address;
- `GET /tertiary/certificates/:hash/verification`: a non-address hash reads
  nothing; an unknown address makes one scoped read; a known certificate is
  assessed through `tertiary_*` reads only, each carrying the certificate
  scope; no write.

`public-surface-allowlist.G25.spec.ts`: TOKEN_BOUND joins the proven classes,
so the NOT_PROVEN ledger assertion tightens from 34 to 29 (it was not removed).
Class counts in the pin (python count over `PUBLIC_SURFACE`): IDENTITY_CEREMONY 21,
MACHINE_CALLBACK 8, TOKEN_BOUND 5, GLOBAL_REFERENCE_READ 5, DISABLED_IN_V1 3,
ANONYMOUS_TELEMETRY 1.

Commands and result lines:

    npx jest src/auth/public-surface-token-bound.G25.spec.ts --maxWorkers=2
    Tests:       11 passed, 11 total
    npx jest src/auth/public-surface-token-bound.G25.spec.ts \
      src/auth/public-surface-allowlist.G25.spec.ts \
      src/auth/public-surface-effects.G25.spec.ts --maxWorkers=2
    Tests:       29 passed, 29 total

Mutation proof (`tenant_id: invitation.tenant_id` removed from the preview's
school lookup in `invitation-preview-body.service.ts`, then restored):

    Tests:       1 failed, 10 passed, 11 total   (mutated)
    Tests:       29 passed, 29 total             (restored, three G2.5 specs)

Proposed evidence cell (status PARTIAL):

> 2026-11-28 (`docs/evidence/preflight-b1-authz-proofs-20261128.md`):
> `backend/src/auth/public-surface-token-bound.G25.spec.ts` (11 tests,
> mutation-proved) proves the 5 TOKEN_BOUND public routes write no
> tenant-scoped model (the only write is the tenant-less signup_intents resend
> stamp of the matched pending row), a forged secret reads only its one lookup,
> the raw invitation token reaches no query, and tenant reads carry the bound
> row's own tenant. The pin's NOT_PROVEN ledger is now 29 (from 34): 21
> identity ceremonies and 8 machine callbacks. Still open: no approved
> public/pre-auth enumeration to compare against (OWNER-SIGNATURE); the
> no-tenant-effect property for the 29 ceremony and machine routes;
> release-authority meta-control operations; an HTTP-ingress run. Closer: ENG
> for the remaining classes, OWNER-SIGNATURE for the approved enumeration.

Gap list: replace the G2.5 line's "34 public routes" with "29 public routes
(identity ceremonies and machine callbacks)" and its "Next:" with
"Next: an effects spec for the 8 MACHINE_CALLBACK routes (bearer/signature
refused before any write, settlement only inside the bound tenant)."

## G6.3 / 155

Before: PARTIAL. `G6.3.two-tenant-sibling-school.spec.ts` had 19 tests (passing
in the re-measure block above); grade upsert writes and grant issue were among
the uncovered paths.

Built (the row's "Next:"): 8 tests added to
`backend/src/common/tenancy/G6.3.two-tenant-sibling-school.spec.ts` (now 27),
using the spec's fake that APPLIES the real `where` to seeded tenant-A/A1,
sibling A2 and tenant-B rows (the fake gained `create` and `$executeRaw`):

- grade upsert (`PUT /academic-publication/grades/drafts/:assessmentId/:learnerId`,
  `GradeDraftService.saveDraft`): the A1 actor resolves its own A1 assessment
  (control); sibling A2 and tenant-B assessment ids (present in both the
  definition and the legacy `assessments` tables) answer
  `GRADE_ASSESSMENT_NOT_FOUND` with only `findFirst` reads and no
  `grade_versions` access; both target reads carry `tenant_id` A and
  `organization_id` A1;
- grant issue (`POST /access/role-grants`, `issueRoleGrant`): an A1 school
  administrator grants a tenant-A teacher at A1 (control: grant, ISSUED event
  and audit row written); naming sibling A2 answers
  `ACCESS_GRANT_CEILING_EXCEEDED`; naming tenant B (where the same principal
  administers B1) is refused; a tenant-B grantee answers
  `ACCESS_GRANT_NOT_FOUND`; a revoked A1 administrator grant no longer
  authorizes; no refused case writes anything.

Commands and result lines:

    npx jest src/common/tenancy/G6.3.two-tenant-sibling-school.spec.ts --maxWorkers=2
    Tests:       27 passed, 27 total

Mutation proof (`organization_id: actor.organizationId` removed from the
definition-target scope in `grade-target.helper.ts`, then restored):

    Tests:       2 failed, 25 passed, 27 total   (mutated)
    Tests:       27 passed, 27 total             (restored)

Proposed evidence cell (status PARTIAL):

> 2026-11-28 (`docs/evidence/preflight-b1-authz-proofs-20261128.md`): the
> isolation slice now also covers grade upsert (`GradeDraftService.saveDraft`:
> sibling and tenant-B assessments answer not-found before any write, both
> target reads carry tenant and leaf school) and grant issue (`issueRoleGrant`:
> sibling school, foreign tenant, foreign grantee and a revoked administrator
> grant are refused with no write); 27 tests, mutation-proved on the grade
> target predicate. Not covered: invoice/payment service-level reads, the
> attendance bulk write, grant ACCEPT, and the concurrency, retry, failure,
> migration, old-client and recovery axes, and fresh candidate/environment
> receipts. Status stays PARTIAL.

Gap list: replace the G6.3 line with
"G6.3 (PARTIAL) — invoice/payment service reads, attendance bulk write, grant
accept and the concurrency/retry/failure/migration/old-client/recovery axes are
missing. Closer: ENG. Next: add grant accept and the attendance bulk write to
`G6.3.two-tenant-sibling-school.spec.ts`; then a concurrency/retry run against
real Postgres (Gate [17])."

## Not engineering (named, not done here)

- G2.5 approved public/pre-auth enumeration: OWNER-SIGNATURE.
- G3.3 / G6.1 canonical receipts (Gate [28], canonical backend battery):
  ENG on an unloaded runner; not run here (the host runs a merge bar).
- Independent review of the census classifications (deciders, effect classes):
  REVIEW.

## Correction

The G2.5 section committed in `2ef6d08e08` first named "23 identity ceremonies
and 6 machine callbacks"; a count over `PUBLIC_SURFACE` gives 21 and 8. The
text above is corrected in this commit.
