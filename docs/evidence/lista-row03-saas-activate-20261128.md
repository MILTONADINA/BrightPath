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
   (Closed the same day by the CTO decision: yes; see "Follow-up" below.)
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

## Follow-up (same day): activation creates the subscription the product reads

Open question 1 above is closed by the CTO, under authority the owner delegated
on 2026-11-28: **the owner decision governs.** `OWNER_DECISIONS_2026-10-07.md:2541`
(J-G1) says "No tenant_subscription row exists until BP-SAAS-ACTIVATE-001
creates it with the end date: SubscriptionGuard reads tenant_subscription
(absent means 402) and never consults tenants.subscription_status". The code
and `subscription-activation.FR-006.spec.ts:50` said the opposite; the test now
asserts the owner decision and cites that line in a comment.

### Where the end date comes from (deny by default)

No document says whether the entitlement end is an offer term, an activation
input or the offer's `valid_to`: the decision record gives only the decided
value ("entitlement expiry 2027-06-30 (LB-06-F05)", `OWNER_DECISIONS_2026-10-07.md:498`;
the same date at `features/feature-36-tenancy-lifecycle.md:165` and `:344`).
So nothing was picked. Activation requires the offer to carry an explicit term
and refuses an offer without one:

- Migration `supabase/migrations/20261128200000_commercial_offers_entitlement_term.sql`
  (timestamp later than every migration in the tree) adds
  `commercial_offers.entitlement_ends_at timestamptz NULL` with
  `CHECK (entitlement_ends_at IS NULL OR entitlement_ends_at > valid_from)`.
  NULL is "no term". No backfill. RLS, scope (`tenant_id`) and the
  immutability trigger are unchanged; the trigger compares whole rows through
  `to_jsonb`, so the new column is frozen on an approved offer.
- `offerTermsDigest` (backend) and its portal mirror bind the new term, so a
  presented offer whose term was altered is `manipulated`. Portal parity test:
  `OfferTermsDigest.BP-SAAS-ACTIVATE-001.test.ts` (expected digests computed by
  the backend helper).
- `activationEntitlementEnd` / `requireEntitlementEnd`
  (`subscription-entitlement.helper.ts`): NULL refuses as
  `SAAS.OFFER.UNAVAILABLE` reason `no_entitlement_term`; a term at or before
  now refuses with reason `entitlement_ended`. `valid_to`, a client input or a
  default is never used. The activation-offers read applies the same rule, so a
  term-less offer is never listed as a choice.
- `POST /platform/commercial-offers` accepts an optional `entitlement_ends_at`
  (validated date-time, after `valid_from`), so an operator-authored offer can
  carry the term. That route stays list C (catalogue disabled in the profile).

### What activation now does

`SubscriptionActivationService.activate`, inside the one existing
`$transaction` after `lockTenantRow`:

1. replay check first: a replay of the same intent and body returns the first
   terms row plus a read-only view of the subscription and writes nothing; the
   same intent with a different body is refused
   (`LIFECYCLE.INTENT.CONFLICT`) and writes nothing;
2. offer verdict (unchanged), then the entitlement term (above);
3. refusal if the tenant already has active or pending terms (unchanged);
4. the terms row (unchanged);
5. **new:** for `active` terms, `setTenantSubscriptionFromTerms` creates the
   tenant's `tenant_subscription` row, or sets the existing one (tenant_id is
   unique): `status 'active'`, `current_period_start` now,
   `current_period_end` the offer's `entitlement_ends_at`,
   `cancel_at_period_end false`, `trial_ends_at`/`cancelled_at` cleared,
   `version` incremented. `plan_id` is left unchanged: no document maps an
   offer's `plan_code` to a `plan_catalog` row. `pending_evidence` terms create
   no subscription; the conclusive FR-007 callback creates or sets it from the
   same offer term in its own transaction;
6. the one audit fact (`SAAS_ACTIVATE`), now carrying
   `subscription: { subscription_id, from_status, to_status, current_period_end }`.

The answer is the terms row plus `subscription: { id, status,
current_period_end }` (null for pending evidence). The controller then clears
SubscriptionGuard's per-tenant 60 s snapshot (`SubscriptionCacheService`,
provided in `TenancyLifecycleModule`), so an earlier 402 snapshot on this
instance is not served after activation. Another serverless instance can still
serve its own negative snapshot for at most 60 s (the guard's existing TTL;
not changed here).

Unchanged: admission is `TenancyLifecycleAuthority.assert(actor,
'saas.activate', req)` (live PLATFORM grant of `BP-SAAS-ACTIVATE-001` plus the
PLATFORM_TENANT_LIFECYCLE step-up); the `platform_admin` role label admits
nothing by itself; the path tenant is server-validated (`TENANT.NOT_FOUND`);
the audit fact is in the same transaction.

### Tests

`backend/src/tenancy-lifecycle/subscription-activation-entitlement.FR-006.spec.ts`
(13 cases, each titled `BP-SAAS-ACTIVATE-001 FR-006/FR-007: ...`):

- creates the row active until the offer term, with one audit fact naming it;
- an existing (lapsed or seeded) row is set, never duplicated, prior status kept
  in the audit fact;
- atomicity: a failure injected right after each write (terms, subscription,
  audit fact) leaves no terms, no subscription and no audit fact; a failure
  after setting an existing row leaves that row exactly as it was (the fixture's
  `$transaction` double now rolls back like PostgreSQL);
- replay returns the first result and writes nothing; a different body under
  the same intent is refused and writes nothing;
- an offer without a term is refused, writes nothing and is not listed; a term
  already ended is refused;
- a principal without a live `saas.activate` grant (carrying the
  `platform_admin` label) is refused before any offer read or write;
- a tenant whose terms are already active is refused and its subscription is
  not touched again;
- pending evidence creates no subscription; the conclusive callback creates it;
- the real `SubscriptionGuard` answers 402 before activation and admits the
  tenant right after activation through the controller (cache cleared).

Mutation proofs (each restored from a byte copy, `cmp` confirmed):

1. `activationEntitlementEnd` returning `valid_to` for a NULL term: 1 case
   fails ("an approved offer without an entitlement term is refused (deny by
   default) ...").
2. The subscription write removed from `activate`: 8 cases fail across
   `subscription-activation-entitlement.FR-006.spec.ts` and
   `subscription-activation.FR-006.spec.ts`.

Portal: `SubscriptionActivation.FR-006.test.tsx` gains a case that each
activation choice names "entitlement ends <date>"; the choice label shows it.

### Seed

`deploy/selfhost/seed/synthetic-seed.sql`: the synthetic offer now carries
`entitlement_ends_at = now() + 210 days` (SYNTHETIC, relative, after its
180-day window; not the decided 2027-06-30) and the closing check requires a
future term. The pre-seeded zero-cost `tenant_subscription` stays, because the
other list A journeys run as tenant members before or alongside row 3; the
activation now sets that row. Insert-only: a stack seeded before migration
20261128200000 keeps its term-less v1 offer and activation refuses it, so
reseed fresh. The seed was not executed in this job.

### Journey (`apps/portal/e2e/list-a-platform.spec.ts`, row 3)

The row 3 test now also takes `gradeApproverPage` (the synthetic school's
independent administrator, its own browser context; the describe declares
`['operator', 'gradeApprover']`) and asserts, from the server's answers:

- the activation read's chosen offer carries `entitlement_ends_at`;
- the `POST .../subscriptions` answer has `subscription.status` `active`, a
  subscription id, and `current_period_end` equal to the chosen offer's
  `entitlement_ends_at` (the discriminating check: the pre-seeded row runs to
  now + 1 month, so only activation can produce this value);
- as the tenant member, the learner list's `GET /api/v1/students` (a
  subscription-guarded read; SubscriptionGuard is global) answers 200.

It compiles (`tsc -p tsconfig.e2e.json`). It was not run; the inventory row is
NOT marked PROVEN.

**What the next staging run must show** (fresh seed.sh then
e2e-principals.mjs, with the `SYNTH_GRADE_APPROVER_*` principal present,
otherwise the whole platform describe is not declared):

1. `GET .../activation-offers` 200 with the seeded offer and a non-null
   `entitlement_ends_at`;
2. `POST /api/v1/platform/tenants/5e1f0001-0000-4000-8000-000000000001/subscriptions`
   201 with `data.state` `active`, `data.subscription.status` `active` and
   `data.subscription.current_period_end` equal to that `entitlement_ends_at`;
3. the grade approver's `GET /api/v1/students` 200 (never 402
   `SUBSCRIPTION.INACTIVE`);
4. after reload, the second activation refused with
   `SAAS.TERMS.ALREADY_ACTIVE` as before.

### Contract change (for the CTO, regenerated at integration)

- `TenancyLifecycleActivationOfferDto.entitlement_ends_at` (date-time, new
  required field of the activation read), `TenancyLifecycleCreateOfferDto.entitlement_ends_at`
  (optional), and the `POST .../subscriptions` 201 description (the body now
  carries `subscription`). `backend/openapi.json`, `packages/shared/**`,
  `packages/dart-sdk/**` and `backend/operation-catalogue.json` were not
  regenerated (outside this job's lanes). No route was added.
- `src/common/validation/openapi-projected-response.spec.ts` is red only for
  that reason (it was already red on this branch for
  `TenancyLifecycleActivationOffersDto`, see "Contract change" above).
- `node scripts/check-restore-note-dependencies.mjs --check` is red only
  because the generator (`--write`) appends `20261128200000_commercial_offers_entitlement_term`
  to the revert-first list of `20261110124452_36_tenancy_lifecycle.sql` and to
  `scripts/migration-review-declarations.json`. This job may not edit an
  existing migration and `scripts/**` is outside its lanes, so the generated
  edit was reverted by hand; run `node scripts/check-restore-note-dependencies.mjs --write --check`
  then `node scripts/add-migration-review-declarations.mjs` at integration.

## For the owner

1. **Where the entitlement end date lives.** No owner decision or feature
   spec says whether the end date J-G1 requires is an offer term, an activation
   input or the offer's `valid_to`; until decided, activation requires an
   explicit `entitlement_ends_at` on the approved offer and refuses an offer
   without one.
2. **What the first school's agreement grants.** No document lists the
   entitlement keys of the first-school agreement; the synthetic offer keeps
   `entitlements` empty (`{}`) and no key was invented.
3. **OWNER-COMMERCIAL-001 status is inconsistent across three records** (not
   edited here): `docs/product/owner-decisions/OWNER-COMMERCIAL-001.md:7` says
   `Status | OPEN`; `docs/product/owner-decisions/OWNER_DECISION_QUEUE.md:51`
   says "**DECIDED**, Option A"; `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:496`
   says "Status: **DECIDED, AMENDED by ...**".

### Checks run in this job (follow-up)

- `npx tsc --noEmit -p tsconfig.build.json` (backend, 8 GB heap: the default
  4 GB heap ran out of memory on this host): exit 0.
- `npx jest --maxWorkers=3 src/tenancy-lifecycle src/subscriptions/subscription-cache src/common/guards/subscription src/common/validation src/common/security-content`:
  96 of 97 suites pass, 1256 of 1257 tests; the one failure is
  `openapi-projected-response.spec.ts` (openapi.json not regenerated, above).
- Portal `npx vitest run --maxWorkers=3 src/pages/tenancy-lifecycle src/components/tenancy-lifecycle`:
  20 files, 99 tests pass. `npx tsc --noEmit -p tsconfig.e2e.json`: exit 0.
- prettier and `eslint --max-warnings=0` on the changed backend files and the
  changed portal `src` files: clean. (`e2e/**` is eslint-ignored; the portal
  prettier config needs `prettier-plugin-tailwindcss`, which is not installed,
  and the touched portal files were already not prettier-clean at HEAD.)
- `check-tenancy-invariants`, `check-endpoint-dto-binding`,
  `check-migration-rls`, `check-migration-review`: pass.
  `check-restore-note-dependencies --check`: 1 problem (lane-blocked, above).
- Section [17] alone: FAIL. Its portable suite fails 2 of 867 tests, both the
  restore-note dependency tests (`restore_note_dependencies.test.mjs`, the same
  lane-blocked revert-first entry). Its real-PostgreSQL finance proof fails 2 of
  21 cases of `finance-writer-callgraph.postgres.integration.spec.ts` with
  Prisma "A commit cannot be executed on an expired transaction" (10 s
  interactive timeout exceeded). Rerun alone
  (`bash scripts/run-r124-finance-postgres-regression.sh`) it failed the same 2
  cases the same way (14-15 s) at a host load average above 30; that file
  touches no offer, subscription or tenancy-lifecycle code. Not proven here
  either way; the canonical runner must rerun it.
- `scripts/portal-vacuous-test-ratchet.sh` and
  `scripts/assertion-free-spec-ratchet.sh`: PASS at baseline.
