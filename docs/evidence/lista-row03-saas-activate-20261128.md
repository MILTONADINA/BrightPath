# List A row 3 — `BP-SAAS-ACTIVATE-001` made drivable (FIRST_SCHOOL_PORTAL_V1)

Branch `feature/lista-row03-saas-activate-20261128`, cut from the dev tip
`f1f8335526`. Local engineering record only: it does not mark the inventory row
PROVEN, admit an operation to a release profile or establish release readiness.

## Kind of gap: (c) — partly missing engineering, partly unspecified

- **(a) Built.** The two stated blockers of row 3 (the offer choice needed
  `saas.catalog.manage`, which no list A row grants; and no approved offer was
  seeded) are missing engineering that the documents specify. Nothing here
  needs a signature, a provider account or a new owner decision.
- **(b)/(open) Not built.** Whether activation must also create or set the
  `tenant_subscription` row that `SubscriptionGuard` reads, and where its end
  date comes from, is stated by an owner decision but contradicted by the
  current code and its test, and the source of the end date is not specified.
  Recorded under "Open questions"; nothing pre-empts it.

## Sentences relied on

| File:line | Sentence (verbatim or exact excerpt) | Used for |
| --- | --- | --- |
| `docs/release/V1_LIST_A_INVENTORY.md:38` | "Title carries NOT_PROVEN: the offer catalogue read needs saas.catalog.manage, which no list A row grants, and no approved offer is seeded." | The gap |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:89` | "Operator activates the one agreed subscription from approved terms (otherwise `SubscriptionGuard` answers 402)" | Row outcome |
| `docs/product/owner-decisions/OWNER-COMMERCIAL-001.md:19` | "The operator activates the one subscription from those terms (`BP-SAAS-ACTIVATE-001`); no catalogue, trial, renewal or payment operation is needed" | Activation must not depend on the catalogue operation |
| `docs/product/owner-decisions/OWNER_DECISION_QUEUE.md:51` | "**DECIDED**, Option A: no-charge controlled-release agreement; agreement end 2027-04-30 and entitlement expiry 2027-06-30 (LB-06-F05)" | Commercial form is decided (the per-decision file at line 7 still says `Status | OPEN`; the queue and `OWNER_DECISIONS_2026-10-07.md:498` say DECIDED) |
| `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:498` | "**Decision.** Option A: a no-charge controlled-release agreement for a fixed term, drafted by counsel; no public prices" | Seeded synthetic offer is no-charge, billing period `agreement` |
| `features/feature-36-tenancy-lifecycle.md:82` | "**FR-006** (BP-SAAS-ACTIVATE-001): A subscription MUST activate only from approved terms and any required conclusive collection outcome; a client request, invoice creation, provider acceptance, UI selection or plan text alone MUST NOT activate it" | The read lists exactly what activation accepts; selecting grants nothing |
| `features/feature-36-tenancy-lifecycle.md:85` | "**FR-009** (BP-SAAS-CATALOG-001): Absence of an approved offer MUST read as \"unavailable\", never as an invented free or default plan" | Empty read, no default |
| `features/feature-36-tenancy-lifecycle.md:163` | "FIRST_SCHOOL_PORTAL_V1 enables only BP-TENANT-RESTRICT-001 and BP-SAAS-ACTIVATE-001 from this feature (list A) … disables CANCEL, CATALOG, SUSPEND and TRIAL (list C)" | The catalogue stays disabled; `saas.catalog.manage` is NOT added to list A |
| `features/feature-36-tenancy-lifecycle.md:388` | "**O-36-6** (DECIDED) … with a solo operator, the written OWNER-COMMERCIAL-001 terms are the approval record and the offer row cites them." | Seeded offer's `terms_ref` cites the terms |
| `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:3707` | "A holder of a live grant for a list-A operation MAY read only the reference choices required by that operation's input and the read-back of that operation's own effect … These supporting reads MUST be additive admissions bound to that operation's capability … bounded, deterministic reference lists (at most 100 per list) that report truncation rather than silently dropping rows." | The new read is admitted by `saas.activate` only |

`BLUEPRINT.md` was not needed: the feature spec and decisions answer every
behaviour question above.

No release-authority, release-catalogue or `*.catalogue.ts` admission file was
changed. `TENANCY_LIFECYCLE_LIST_A` (role-grant-module-adapters.ts) already maps
`saas.activate` to `BP-SAAS-ACTIVATE-001`; the new read reuses that one mapping
and widens nothing.

## What was built

Backend (`backend/src/tenancy-lifecycle/`):

- `GET /platform/tenants/:tenantId/activation-offers` on
  `TenantSubscriptionTermsController` (`activationChoices`). Admission is
  `TenancyLifecycleAuthority.assertGranted(actor, 'saas.activate')`: a live
  PLATFORM grant of `BP-SAAS-ACTIVATE-001` through the role-grant resolver. No
  step-up (a read changes nothing; the POST keeps its PLATFORM_TENANT_LIFECYCLE
  step-up). Impersonation is refused by `requestGrantPrincipalId` before any
  grant or offer read. A denial is logged as
  `Activation offer read denied: saas.activate not held` with no actor, tenant
  or offer identifier.
- Validated query DTO `TenancyLifecycleActivationOffersQueryDto` (`limit` 1-100)
  and response DTO `TenancyLifecycleActivationOffersDto` bound with
  `@ProjectedResponse`, so the wire body is projected onto the declared keys
  (no `intent_id`/`request_digest`).
- `ActivationOffersService.listForActivation`: tenant must exist (otherwise
  `TENANT.NOT_FOUND`), one query predicated on `eligible_tenant_id` (column
  `tenant_id`) and `state = 'approved'`, newest version per key first, at most
  100 rows plus one to report `truncated`. Each candidate is kept only if
  `evaluateOfferAsTerms` (the activation's own rule) accepts it unaltered, so a
  choice is exactly an offer `POST .../subscriptions` would accept. Offers carry
  no school; the scope is the path tenant, server-validated.
- `backend/operation-catalogue.json` regenerated with
  `node scripts/generate-operation-catalogue.mjs` (one new route).

Portal (`apps/portal/src/pages/tenancy-lifecycle/platform/`):

- `fetchActivationOffers(tenantId)` in `platform-lifecycle-shared.ts` through
  the existing `backendApi` client (same-origin BFF), and
  `OfferChoiceField source="activation"` used by `SubscriptionActivationDialog`.
  The trial dialog keeps the catalogue read (trial is list C). The empty state
  is the feature 36 copy; a truncated read says so.

Seed (`deploy/selfhost/seed/synthetic-seed.sql`): one approved, no-charge,
SYNTHETIC offer `synthetic-staging-no-charge` v1 (id `pg_temp.bp_uuid(46, 1)`)
addressed to the synthetic tenant, KE/KES, `agreement`, `EXEMPT` 0, empty
entitlements, window `now() - 1 day` to `now() + 180 days`, author a fixed
synthetic non-account id and approver the synthetic operator (the
second-person CHECK holds), plus a closing check. Insert-only (approved offers
are immutable), so a rerun keeps the first row.

Journey (`apps/portal/e2e/list-a-platform.spec.ts`): the NOT_PROVEN title is
replaced by `BP-SAAS-ACTIVATE-001: the platform operator chooses the approved
no-charge terms from the activation read, activates them under the step-up
ceremony, and the server records them active`.

## Contract change (for the CTO)

New operation `GET /api/v1/platform/tenants/:tenantId/activation-offers`
(`TenantSubscriptionTermsController_activationChoices`, query
`TenancyLifecycleActivationOffersQueryDto`, 200
`TenancyLifecycleActivationOffersDto`). `backend/openapi.json`,
`packages/shared/**` and `packages/dart-sdk/**` were NOT regenerated here, so
`src/common/validation/openapi-projected-response.spec.ts` fails on this branch
until `pnpm --filter backend swagger:export` runs at integration (it reports
`TenancyLifecycleActivationOffersDto` missing from `components.schemas`). The
portal calls the route by path through `backendApi`, like the neighbouring
lifecycle screens, so no generated client is needed before regeneration.

For a release-restricted runtime the route is UNMAPPED in
`release-catalogue.entries.ts` (as are the existing row 2 and row 3 routes), so
admitting it is part of the signed profile/catalogue work, not this change.

## Tests

- `backend/src/tenancy-lifecycle/activation-offers.BP-SAAS-ACTIVATE-001.spec.ts`
  (12 cases): the listed choice activates unaltered through
  `SubscriptionActivationService`; another tenant's offer never listed and the
  query carries the explicit tenant predicate; a sibling school id in the path
  answers `TENANT.NOT_FOUND` with no offer read; drafts, retired, expired,
  not-yet-valid, superseded, cohort, wrong-country, wrong-currency and unpriced
  offers excluded; empty read, no default; bounded at 100 with truncation; a
  live row 3 grant admits the read without step-up while the POST still needs
  one; a principal without `saas.activate` refused with nothing read and the
  denial logged without identifiers; a catalogue-only grant never admits;
  impersonation refused; Decimal terms serialize as exact strings; the
  projected body keeps every digest term and nothing undeclared.
- Mutation proofs: removing the `assertGranted` call fails 3 cases (including
  "a principal without saas.activate is refused …"); bypassing the
  `evaluateOfferAsTerms` filter fails the exclusion case. Both restored.
- Portal `SubscriptionActivation.FR-006.test.tsx`: two new cases (the dialog
  reads `/platform/tenants/:id/activation-offers` with `limit: 100` and never
  `/platform/commercial-offers`; a truncated read says so).
- Seed: the offer insert and closing check ran twice on PGlite against the
  migration's own `commercial_offers` DDL, guard and trigger (scratch script,
  not committed: `deploy/selfhost/tests/**` is outside this job's lanes).

## What the next staging run must show

On a freshly seeded stack (seed.sh, then e2e-principals.mjs), in
`list-a-platform.spec.ts`, run after the two restriction journeys:

1. The lifecycle screen opens; the activation dialog's
   `GET /api/v1/platform/tenants/5e1f0001-0000-4000-8000-000000000001/activation-offers`
   answers 200 with `data.items` containing `5e1f002e-0000-4000-8000-000000000001`
   only for that tenant, `data.truncated` false, and no
   "This action is not available for your account." alert.
2. Choosing `synthetic-staging-no-charge v1`, typing the literal and
   confirming the step-up yields `POST .../subscriptions` 201 with
   `data.state` `active`, `data.offer_id` the seeded id, `offer_version` 1, and
   the notice "Terms are active.".
3. After reload, a second activation is refused with
   "This tenant already has active or pending terms. Review the lifecycle
   timeline before changing them." (`SAAS.TERMS.ALREADY_ACTIVE`).

A rerun on a non-fresh stack answers step 2 with that refusal; reseed first.

## Open questions

1. **Does BP-SAAS-ACTIVATE-001 create the `tenant_subscription` row?**
   `OWNER_DECISIONS_2026-10-07.md:2541` says "No tenant_subscription row exists
   until BP-SAAS-ACTIVATE-001 creates it with the end date: SubscriptionGuard
   reads tenant_subscription (absent means 402)". Today activation writes only
   `tenant_subscription_terms`, and
   `subscription-activation.FR-006.spec.ts:50` asserts
   `expect(db.subscriptionWrites).not.toHaveBeenCalled()`. The staging seed
   masks this with a pre-seeded zero-cost `tenant_subscription`. Question:
   should activation write `tenant_subscription` (status `active`,
   `current_period_end` = the entitlement expiry), and is that end date an
   offer term (no column today), an activation input, or the offer's
   `valid_to`? Each answer needs a different DTO/migration; none is built.
2. **Entitlement keys.** No document lists the `entitlements` object for the
   first-school agreement; the synthetic offer uses `{}`.
3. **OWNER-COMMERCIAL-001.md status.** The per-decision file still says
   `Status | OPEN` while the queue and the decision record say DECIDED; a
   documentation owner should reconcile it.
4. **Release admission** of the new read for the production profile (see
   "Contract change").
