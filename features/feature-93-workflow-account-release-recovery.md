# Feature: SaaS Lifecycle, Release Control and Recovery Contracts (renew, past-due, cancel, reactivate; unapproved controls stay unavailable)

**Feature ID:** 93
**BrightPath feature:** BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY
**Branch pattern:** `feature/93-workflow-account-release-recovery`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Subscription renewal, past-due, cancellation and reactivation are each their own atomic, money-conserving contract, and every account, link and release-control operation needs its own exact contract and authority: no family label, prototype module or feature flag can make an unapproved control reachable, and every controlling guard is proven by mutation.
**Graph tasks:** PRODUCT-D1-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY (spec) · PRODUCT-D2..D5-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-08](feature-08-cohort-profiles.md) `PRODUCT-D3-BPA-COHORT-PROFILES` (before this feature's D4/D5); [feature-18](feature-18-finance-adjustments.md) `PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS` (before this feature's D4/D5); [feature-24](feature-24-locale-policy.md) `PRODUCT-D3-BPA-LOCALE-POLICY` (before this feature's D4/D5); [feature-81](feature-81-security-operations-incidents.md) `PRODUCT-D3-BPB-SECURITY-OPERATIONS-INCIDENTS` (before this feature's D4/D5); [feature-83](feature-83-security-privacy-telemetry.md) `PRODUCT-D3-BPB-SECURITY-PRIVACY-TELEMETRY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [feature-94](feature-94-workflow-contract.md) (transition contract and identifiers); [feature-95](feature-95-workflow-files-offline-jobs.md) (lease-fenced jobs and versioned schedules for lifecycle triggers); BPA-TENANCY-LIFECYCLE and BPA-FINANCE-COLLECTION (collection intents, exact money); BPB-PROVIDER-MONEY-MESSAGES-IDENTITY (provider effects); BPA-SESSION-CUSTODY and BPA-AUTH-CEREMONIES (account/session contracts).
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0487-001`, `BP-BLUEPRINT-0488-001`, `BP-BLUEPRINT-0491-001`, `BP-SAAS-RENEW-001`, `BP-SAAS-PAST-DUE-001`, `BP-SAAS-CANCEL-001`, `BP-SAAS-REACTIVATE-001`, `BP-ENTITLEMENT-001`, `BP-TENANT-RESTRICT-001`, `BP-RELEASE-AC-001`, `BP-RELEASE-ACTIVATION-001`; BLUEPRINT.md sections 17.11 and 17.13; ADR-007 (PROPOSED), ADR-005; owner decisions OWNER-COMMERCIAL-001, LB-06-F05, OWNER-IDENTITY-001, LB-06-ACCOUNT-STATUS, OWNER-PROVIDER-001, OWNER-EXPORT-001, LB-10 trust decisions; FIRST_SCHOOL_PORTAL_V1 list C (rows disabled); `INV-AUTHZ-028`, `INV-MONEY-002`, `INV-VERIFY-013`.

---

## User Stories

### US-93.1: Distinct atomic contracts; no family label activates another operation
**As a** accountable product owner and release engineer  
**I want to** the SaaS, account/identity/session and signed release-control concerns each carried by their own exact atomic contract and separate authority  
**So that** approving or enabling "SaaS" can never activate an unrelated account-link or release operation

**Priority:** P1  
**Independent test:** Enable a SaaS family or plan label in a profile fixture and call an account-link and a release-activation operation; both stay denied until their own atomic row, authority and (after ADR-007) signed decision exist  
**Acceptance scenarios:** see ### US-93.1 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0487-AC-001`

### US-93.2: Prototype controls stay unavailable at authoritative boundaries
**As a** platform security reviewer  
**I want to** any control, route, job or effect without an accepted requirement, acceptance and ADR to be absent from navigation and denied by the server even though its module is present  
**So that** a prototype handler invoked directly in production cannot create an effect

**Priority:** P1  
**Independent test:** Call a prototype handler directly with a valid session in a production-like runtime without an approved operation; the server denies it, and the UI never shows the control  
**Acceptance scenarios:** see ### US-93.2 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0488-AC-001`

### US-93.3: Every controlling guard is proven by mutation
**As a** verification engineer  
**I want to** each controlling transition guard removed or weakened one at a time, with the invalid actor, state, key/body, version and crash cases replayed against it  
**So that** the corresponding acceptance test demonstrably fails when the guard is gone and passes when it is restored

**Priority:** P1  
**Independent test:** Remove one guard from the inventory, replay the invalid cases, watch the named anchor fail; restore it and watch it pass; the record names guard, mutation, failing test and restoring commit  
**Acceptance scenarios:** see ### US-93.3 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0491-AC-001`

### US-93.4: Renew exactly one subscription term
**As a** platform operator  
**I want to** renew one subscription for one explicit term only after approved billing and reconciliation  
**So that** concurrent schedulers, duplicate charges or callbacks, retries and a plan/price change create at most one term and one reconcilable collection intent

**Priority:** P2  
**Independent test:** Fire two schedulers and a duplicate provider callback for the same due renewal while the price version changes: one term and one collection intent exist  
**Acceptance scenarios:** see ### US-93.4 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-SAAS-RENEW-AC-001`

### US-93.5: Enter and leave past-due without fabricating settlement
**As a** school administrator and platform operator  
**I want to** a past-due state entered and left only by the owner-approved timing, notice, grace, appeal and access policy  
**So that** late or ambiguous payment, clock skew, a dispute or a provider outage never invents a settlement or removes minimum rights and recovery access

**Priority:** P2  
**Independent test:** Create an ambiguous payment during a provider outage near the period boundary with a skewed clock: no past-due transition and no settlement is fabricated, and recovery/export/dispute access stays available  
**Acceptance scenarios:** see ### US-93.5 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-SAAS-PAST-DUE-AC-001`

### US-93.6: Cancel future service with explicit effective time
**As a** school administrator (or operator on the school's behalf)  
**I want to** cancel future subscription service at an explicit effective time with stated billing consequences  
**So that** a concurrent renewal, a pending provider effect, a refund or dispute, or a lost response conserves exact money and never implies tenant deletion

**Priority:** P2  
**Independent test:** Cancel while a renewal collection is pending and the response is lost: one cancellation record at one effective time exists, money is conserved to the cent, and the tenant and its data remain  
**Acceptance scenarios:** see ### US-93.6 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-SAAS-CANCEL-AC-001`

### US-93.7: Reactivate only a still-eligible tenant under new terms
**As a** platform operator  
**I want to** reactivation blocked while the prior profile is stale, indeterminate effects are outstanding, legal/provider evidence has expired, quota is exceeded or artifacts are incompatible  
**So that** a reactivation never rewrites history and always runs under newly approved terms with dependency checks

**Priority:** P2  
**Independent test:** Attempt reactivation with a stale prior profile and an unresolved indeterminate provider effect: it is refused with the full blocker list, no state changes, and history is unchanged  
**Acceptance scenarios:** see ### US-93.7 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-SAAS-REACTIVATE-AC-001`

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0487-001`): The product MUST keep three separately owned groups of atomic contracts: (a) SaaS plan/trial/subscription creation, provider/manual billing, renewal, past-due/suspension/cancellation, grace, appeal, data access/export/retention and reactivation; (b) account/principal status, identity link/unlink/contact change, compromise, device/session inventory, multi-tenant selection, staff exit and minor/adult authority transition; (c) the signed release-manifest schema, keys/quorum, bootstrap boundary, artifact/surface selection, provenance, anti-rollback, tenant/cohort activation, old-client coexistence and emergency disable/recovery.
- **FR-002** (`BP-BLUEPRINT-0487-001`): Authority MUST be bound to the exact atomic operation: a SaaS family label, plan string, parent requirement, controller prefix, role or UI flag MUST NOT enable any operation of group (b) or (c); each operation needs its own `catalogue_operation_id`, requirement/acceptance row, actor authority and (once ADR-007 is accepted) signed profile decision.
- **FR-003** (`BP-BLUEPRINT-0488-001`): Until a requirement, its acceptance criteria and the governing ADR are accepted, the related control, route, job and effect MUST be unavailable at the authoritative boundary (NestJS guard/catalogue) and MUST NOT be advertised in navigation, discovery, OpenAPI or generated clients; module presence or a checked-in prototype handler MUST NOT make it reachable.
- **FR-004** (`BP-BLUEPRINT-0488-001`): In production-like runtimes `ReleaseAdmissionGuard` MUST remain the fail-closed containment (503 `RELEASE_AUTHORITY_UNAVAILABLE`) for every product operation except marked tenant-data-free probes; it MUST have no environment switch that enables business routes, and a feature flag or plan string MUST NOT fill the gap left by absent per-operation release authority.
- **FR-005** (`BP-BLUEPRINT-0491-001`): Every controlling transition guard (actor, tenant/school/resource scope, state/edge, authority freshness, key/body fingerprint, base version, entitlement, gate recheck) MUST be listed in a guard inventory derived from the transition contract, and each MUST have an acceptance anchor that fails when that guard alone is removed or weakened.
- **FR-006** (`BP-BLUEPRINT-0491-001`): For every transition the verification MUST replay: invalid edge, wrong actor/tenant/school/resource, stale or revoked authority/profile, same-key same/different payload, concurrency, reordered dependency, crash before commit, crash after commit before response, external timeout/late result, partial batch, correction/appeal and recovery; the mutation record MUST name guard, mutation, failing test(s) and the restoring change (revert, watch fail, restore, watch pass).
- **FR-007** (`BP-SAAS-RENEW-001`): A renewal MUST create exactly one explicit subscription term (start, end, price/plan version, currency) and exactly one reconcilable collection intent per term, keyed by `(subscription, term number)` and an idempotency key; concurrent schedulers, duplicate charges/callbacks and retries MUST converge on the same term and intent.
- **FR-008** (`BP-SAAS-RENEW-001`): Renewal MUST occur only after the approved billing/reconciliation condition for the tenant's terms (manual settlement or provider-confirmed collection, whichever the approved terms name); client requests, invoice creation or provider acceptance alone MUST NOT renew, and a plan or price change after the intent is created MUST NOT alter the already-created term.
- **FR-009** (`BP-SAAS-PAST-DUE-001`): Entry to and exit from past-due MUST be a recorded transition under a versioned owner-approved policy (timing, notice, grace, appeal, access) with evidence of non-collection; elapsed time alone, an ambiguous or pending payment, a disputed payment, a provider outage or clock skew MUST NOT enter past-due or fabricate settlement or non-settlement.
- **FR-010** (`BP-SAAS-PAST-DUE-001`): While past-due, suspended or disputed, the tenant MUST retain the minimum rights and recovery access named by policy (authentication and recovery, billing dispute, data access/export for the exit duty, safety/emergency communications, reconciliation); only mapped operations stop (`BP-SAAS-SUSPEND-001`), retained data is not deleted, and notices state the effective times.
- **FR-011** (`BP-SAAS-CANCEL-001`): Cancellation MUST stop only future service at an explicit effective instant, record billing consequences (nothing is refunded or forgiven unless an approved rule says so), and be one idempotent transition; a concurrent renewal, pending provider effect, refund, dispute or lost response MUST conserve exact money (exact decimal amounts with currency, no float arithmetic) and MUST NOT imply tenant archive or deletion.
- **FR-012** (`BP-SAAS-CANCEL-001`): A pending provider effect at cancellation MUST remain reconcilable to its own outcome; cancellation never erases or re-attributes it, and any refund is a separate approved row (`BP-PAYMENT-REFUND-001` disabled in release 1).
- **FR-013** (`BP-SAAS-REACTIVATE-001`): Reactivation MUST re-evaluate eligibility at request time and refuse, with an itemized blocker list and no state change, when: the prior profile is stale; any indeterminate effect is outstanding; legal/provider evidence is expired; quota (students, staff, storage) is exceeded under the new terms; or retained artifacts/data are incompatible with the target release.
- **FR-014** (`BP-SAAS-REACTIVATE-001`): A successful reactivation MUST run under newly approved terms as a new term/version and MUST append, never rewrite, the subscription, financial and audit history; it is idempotent by `intent_id`.

### Billing periods: provisional money rules

These five rules refine `BP-SAAS-RENEW-001` for school billing periods. They are provisional defaults: they admit, enable and activate nothing, and the owner may change any of them. Money is integer minor units or exact decimal, never float.

- **PBR-1** (FR-008, FR-011). `PROVISIONAL: awaiting the owner (supervisor ruling 2026-12-23)`. A term-billed school whose trial ends inside a term of its country's published calendar MUST be billed for the rest of that term, pro rata by days. The period starts at the trial end and ends at the term end. **Days:** a day is 24 hours counted back from the term end, and a part day counts as a whole day; `term days` covers the whole term and `billed days` covers the trial end to the term end. **Amount and rounding:** the whole-term amount (the higher of rate times learners and the minimum, so the minimum is pro-rated too) is multiplied by billed days, divided by term days and rounded to the nearest minor unit, a half going up. The period records the term start, both day counts and the whole-term amount, and the database refuses a pro-rated amount that does not follow from them. A trial that ends on a term start is billed the whole term. A trial that ends in no published term, and a school with no trial whose first period starts inside a term, stay refused `BILLING_TERM_CALENDAR_UNPUBLISHED`: this rule does not cover them.
- **PBR-2** (FR-008). `PROVISIONAL: awaiting the owner (supervisor ruling 2026-12-23)`. Preparing an early payment locks the learner count and price only when it is paid. Preparing MUST return a quote and MUST NOT create a period, invoice number, term or collection intent. A quote confers no access, and when no verified payment arrives the period is priced at the learner count and price in force when it is opened. A verified charge for a quote MUST be recorded before anything else is done with it; the period is then frozen with the quoted count and price. A charge that no longer matches the open period is kept as an excess charge and refused, never dropped. If canonical renewal refuses the term, nothing is frozen and the charge stays recorded against the quote.
- **PBR-3** (FR-007). `PROVISIONAL: awaiting the owner (supervisor ruling 2026-12-23)`. Each school of a tenant is billed on its own period, under the tenant's one subscription: its own periods, invoices, term chain, collection intents and standing. One school's payment never pays another school's period and never changes another school's billing standing, and one provider charge MUST NOT pay for two schools (`BILLING_PROVIDER_REF_REUSED`). Term numbers stay unique for each subscription. A school's next term MUST be contiguous with its own chain: the latest term that renews no other school's billing period, so a term that renews no billing period (such as an operator's) belongs to every chain. Two schools' requests for one term number MUST NOT converge on one term. The subscription's status and cancellation stay tenant-wide, and its paid-until date is the furthest end that any settled term reaches (PBR-4).
- **PBR-4** (FR-008, FR-014). `PROVISIONAL: awaiting the owner (supervisor ruling 2026-12-23)`. The paid-until date never moves back. Settling a term that ends on or before the subscription's current paid-until date MUST record the settlement and the transition and MUST leave the current period dates as they are. A cancellation with an earlier effective time (FR-011) MUST record that time and MUST leave the current period dates as they are; only a subscription with no paid-until date takes the effective time as one.
- **PBR-5** (FR-010). `PROVISIONAL: awaiting the owner (supervisor ruling 2026-12-23)`. A lapsed trial school that pays the current period regains access at once. Access returns with that payment, and a later missed renewal has the ordinary grace. Older unpaid periods stay recorded and unpaid; they no longer stop access. Paying only a period that has already ended does not count. **Once:** only the first payment that ends a school's lapse does this. A period left unpaid after that payment stops access like any missed renewal, even when a later period is paid.

### Billing: learner count and failed payment (roadmap P8 67, P8 68)

The orders quoted here were given by the supervising session on 2026-12-22 and are treated as the owner's. Each row is `PROVISIONAL: awaiting the owner`: where the quoted words do not settle a rule, the row states the default taken, which admits nobody and can be changed later. None of these rows enables billing.

- **BOR-1** (P8 67; "BILLING: count active students from the enrolment store."). `PROVISIONAL: awaiting the owner`. The billed count MUST be read from the enrolment store: the distinct learners of that tenant and school who at the cutoff hold an enrolment dated on or before it and not completed by it. **Default for "active":** the learner record is not deleted and its status is `active`; the enrolment is not deleted and its status is `enrolled`; dates are compared with the cutoff's UTC calendar date. Status is read as it is now, because the store keeps no status history. A failed read is an error, never a count of zero. **Open:** no reader implements this yet, so no period can be counted.
- **BOR-2** (P8 67; "Added students are charged from the next period."). `PROVISIONAL: awaiting the owner`. A period's count is taken for its start and frozen with it: a learner added later MUST NOT change that period's amount and is counted by the next period. **Default:** a learner who leaves during a period is not refunded.
- **BOR-3** (P8 68; "Failed payment: reminders, 14 days of full access, then read-only with export."). `PROVISIONAL: awaiting the owner`. A paid school that misses a renewal keeps full access for 14 days, then is read-only and may still export. **Defaults:** the 14 days run from the start of the unpaid period; a reminder is recorded in-app when the period falls due and no email is sent.
- **BOR-4** (P8 68; "Never delete data for non-payment."). `PROVISIONAL: awaiting the owner`. No billing path MAY delete or archive school data because a payment is missing or failed.
- **BOR-5** (P8 68; "Payments are idempotent, reconciled and audited."). `PROVISIONAL: awaiting the owner`. One provider charge pays at most once, only server-verified evidence pays, the canonical collection is reconciled, and each payment is recorded in append-only billing history.
- **BOR-6** (trial; "Every new school gets a 30-day free trial." "the school goes read-only with export, and no data is deleted. Paying reopens it at once, on server-verified payment only."). `PROVISIONAL: awaiting the owner`. A trial that ends unpaid gives no 14 days: the school is read-only with export until a verified payment (PBR-5).

### Plan catalogue and plan instance lifecycles (J108, J111 to J114)

`PROVISIONAL: awaiting the owner`. The unbuilt-product audit requires an owner decision on who creates these records and by what ceremony; these rows take the safest default. The routes admit, enable and activate nothing in a release-restricted runtime.

- **PLC-1** (`INV-AUTHZ-044`). Only a live platform-operator grant in the grant store admits a write or an operator list. A role label alone MUST NOT.
- **PLC-2** (J111 feature, J112 parameter, J113 add-on, J114 pricing rule). An entry is created **inactive**, so creating it offers no price to anyone. The caller names the entry's `id`: a repeat with the same content answers the stored entry, and the same `id` or key with other content is refused. Activate and deactivate are the only changes: an entry's key and price are never edited and no entry is deleted. At most one pricing rule of a `rule_type` is active.
- **PLC-3**. A price is an exact decimal string with at most two places, never a floating-point number. Parameter tiers MUST NOT overlap.
- **PLC-4** (J108). A plan instance is created only as `draft`, for an existing tenant and an active plan definition, with the same `id` replay rule. It confers no entitlement, has no billing date and MUST NOT be invoiced. The only change is `draft` to `cancelled`, and a cancelled instance MUST NOT be invoiced. No route activates an instance. **Open:** the backend invoice generator refuses them; the `generate-subscription-invoice` edge function does not yet.
- **PLC-5**. Operator lists are keyset-paginated by `id`: 25 by default, at most 100.
- **PLC-6** (ledger BM-242). Each operator route of these rows and of the billing period read has one release catalogue row citing its own pending requirement id (`BP-PLAN-*-001`, `BP-BILLING-PERIOD-READ-001`, each with `-AC-001`), on no release list; a release-restricted runtime refuses it. Listing enables nothing.
- **PLC-7** (J111 to J114 screen). The portal page `/platform-admin/plan-catalogue` lists, creates, activates and retires the four entry kinds with no typed identifier. Its menu entry and route open only where the capability projection admits `platform.plan.catalogue.entry.list`. A failed list read is shown as a failure with a retry, never as an empty list, and a creation the server did not confirm is retried with the same `id` and content.

Acceptance criteria:

| Criterion | Behaviour | Clause | Test |
|---|---|---|---|
| PLC-AC1 | a grant-only operator creates each of the four entry kinds, inactive, and it is offered only after activation | PLC-1, PLC-2 | `backend/src/plan-catalogue/plan-catalogue.route.spec.ts` |
| PLC-AC2 | no token, a role label without a grant and a revoked grant are refused and write nothing | PLC-1 | same |
| PLC-AC3 | a replay answers the stored entry; other content under the same id or key, and a second active rule of one type, are refused | PLC-2 | same |
| PLC-AC4 | a numeric price, three decimal places and overlapping tiers are refused | PLC-3 | same |
| PLC-AC5 | a draft instance is stored, replayed, listed and cancelled; it is refused for an unknown tenant or inactive definition | PLC-4, PLC-5 | `backend/src/plan-catalogue/plan-instances.route.spec.ts` |
| PLC-AC6 | neither a draft nor a cancelled instance can be invoiced | PLC-4 | same |
| PLC-AC7 | every operator route has one valid catalogue row with its own pending id | PLC-6 | `backend/src/plan-catalogue/plan-catalogue.release.spec.ts` |
| PLC-AC8 | a release-restricted runtime refuses every one of those routes | PLC-6 | same |
| PLC-AC9 | the operator's screen creates, lists, activates and retires each entry kind; a failed read is not an empty list; a person without the admitted operation is not offered it | PLC-7 | `apps/portal/src/tests/pages/platform/plan-catalogue.test.tsx` |

### Billing storage, term calendars and price reading

`PROVISIONAL: awaiting the owner (CTO rulings 2026-12-30)`. These refine the billing period rules above. They admit, enable and activate nothing.

**`billing_term_calendars` persistence contract.** The table is platform control-plane configuration. It has no `tenant_id` because a calendar belongs to a country, not to a tenant or school. Browser roles get nothing. `service_role` holds `SELECT` only: a calendar is published by a reviewed migration and by nothing else. A published row is immutable.

- Each `version` carries the country's whole calendar. A reader takes the current version first (the version whose rows were published last, ties broken by version text, none published after the reading instant) and only then matches the date. A date the current version does not cover is `BILLING_TERM_CALENDAR_UNPUBLISHED`, even if an older version covered it.
- `published_at` is the column default, so it comes from the database at the time the migration runs. A publishing migration MUST NOT supply it. (A database test may, to stage a future publication.)
- Within one country and version no two terms overlap (database exclusion constraint).
- The country is read from the school's own stored country profile selection in force. A school with none is refused `BILLING_SCHOOL_COUNTRY_UNRECORDED`; the country is never guessed from the tenant, the currency or a default.

**Billing evidence storage.** A period, a quote and a period event hold every fact that code reads in typed columns. No JSON column holds a billing fact.

**Provider charge ownership.** A charge is identified by provider, merchant account and provider reference. That identity is unique in `platform_billing_quote_charges` and among paid events, across all tenants, so one provider payment can never be credited to two schools. The database also refuses the same identity recorded for another school in any billing money table. The refusal is `BILLING_PROVIDER_REF_REUSED` and names no other tenant or school.

**Price reading (P8 66).** A period is priced from the approved price list and approved region map in force at the period's start (`effective_at` at or before it). A version with a later `effective_at` therefore applies from the next billing period, and a stored period never changes. With no approved version or an unpriced country the period is refused `BILLING_PRICE_UNAVAILABLE`; there is no default price.

### Billing periods: operator read

`PROVISIONAL: awaiting the owner (cloud builder default 2026-12-23)`. These clauses refine `BP-SAAS-RENEW-001` with the one read of stored billing periods. They admit, enable and activate nothing, and the route stays outside every release profile.

- **BPR-1** (FR-007; `INV-AUTHZ-044`). A platform operator who holds a live platform-operator grant in the grant store MAY read one school's stored billing periods at `GET /platform/tenants/{tenantId}/schools/{schoolId}/billing-periods`. The grant alone admits: a role label MUST NOT admit and MUST NOT be required. Without a live grant the request is refused before any billing row is read. No school-side reader is admitted, because no capability names one. The route writes nothing, bills nothing and computes no price.
- **BPR-2** (FR-006). Every read MUST predicate both the tenant and the school. A school that is not a school of that tenant is not found. The stored periods of a deactivated or archived school stay readable.
- **BPR-3** (FR-011, exact money; `INV-TRUTH-001`). An amount, rate or minimum is the stored integer number of minor units, sent as a decimal string with its currency; nothing is recomputed, rounded or defaulted. A stored period that lacks its amount, currency, rate, minimum, learner count or invoice number MUST fail the read. A school with no periods answers an empty list; a failed read is an error, never an empty list.
- **BPR-4** (FR-008). A period is reported paid only when its own recorded `paid` event exists.
- **BPR-5**. Periods are listed by start, ascending, keyset-paginated: 25 by default, at most 100. A larger limit or a malformed cursor is refused.

Acceptance criteria (test `backend/src/platform-billing/platform-billing-periods.route.spec.ts`):

| Criterion | Behaviour | Clause |
|---|---|---|
| BPR-AC1 | an operator whose grant the bootstrap ceremony wrote reads the periods the billing service stored, amounts exact, paid only where recorded | BPR-1, BPR-3, BPR-4 |
| BPR-AC2 | no token, a role label without a grant, and a revoked operator grant are refused with no billing row read | BPR-1 |
| BPR-AC3 | another tenant's school is not found and a sibling school's periods are not listed; a deactivated school's history stays readable | BPR-2 |
| BPR-AC4 | no periods is an empty list; an unreadable stored period or a failed read is an error | BPR-3 |
| BPR-AC5 | default 25, at most 100, keyset cursor; a larger limit or malformed cursor is refused | BPR-5 |

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0487-001`, `BP-BLUEPRINT-0488-001`, `BP-BLUEPRINT-0491-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-SAAS-CANCEL-001`, `BP-SAAS-PAST-DUE-001`, `BP-SAAS-REACTIVATE-001`, `BP-SAAS-RENEW-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 006..013 | 005 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 lists `BP-SAAS-CANCEL-001`, `BP-SAAS-PAST-DUE-001`, `BP-SAAS-REACTIVATE-001` and `BP-SAAS-RENEW-001` in list C (disabled): the first school is a manual, no-charge controlled-release agreement (OWNER-COMMERCIAL-001, LB-06-F05) activated once by `BP-SAAS-ACTIVATE-001`; exit is by agreement end and operator restriction (`BP-TENANT-RESTRICT-001`), never by `SubscriptionGuard` returning 402. This feature specifies the contracts for later profiles and for the control rows (0487/0488/0491) that the profile cites.
- Payments in release 1 are manual cash/bank recording only; no provider settlement (OWNER-PROVIDER-001). Provider-backed renewal/collection is specified provider-neutrally and exercised with fakes until a provider is named.
- All timing, grace, notice, appeal and access policy values are owner-approved versioned policy; none is invented here. The values currently in code (dunning day thresholds, hourly lifecycle cron) are prototype behaviour, not policy.
- ADR-007 (signed release authority) is PROPOSED; this feature makes the guard interfaces and inventory ready but does not claim signed-decision enforcement.
- Identifier, typed error and exact-money conventions of OWNER-API-001 and `INV-MONEY-002` apply; money is exact decimal with currency, serialized as a string.

## Edge Cases

- Two hourly cron instances select the same due renewal: the unique `(subscription, term number)` and idempotency key produce one term; the other converges.
- Provider callback arrives twice, out of order, or for the wrong tenant/merchant: it reconciles to the one collection intent or is rejected; it never creates a second term.
- Price/plan version changes after the term was created but before collection settles: the created term keeps its price version; the change applies to the next term.
- Payment is pending/ambiguous at the period boundary: state is `payment_pending`/`indeterminate`, not past-due, until reconciliation resolves it.
- Server clock skew across instances or an NTP step: lifecycle decisions use database time with a declared tolerance and the logical-fire key from feature 95.
- Provider outage spans the whole grace period: grace is extended by the declared outage rule or access is retained; non-collection is not inferred.
- Cancel and renew race: serialized on the subscription version; exactly one order wins; the loser returns the typed stale-version conflict and the money ledger shows one consequence.
- Cancel effective in the past: refused; effective now: allowed only if policy permits immediate stop; cancelling twice: second call returns the first record.
- Reactivate with a stale prior profile (the profile that governed the old term no longer exists): refused with blocker `PROFILE_STALE`; the operator selects new terms first.
- A prototype control (for example `POST /entitlements/subscription`) is called directly with a valid session: denied; its module being imported is irrelevant.
- A guard is weakened by a refactor and no test fails: the mutation drill is the detector; its absence blocks the feature from Shipped.

## Success Criteria

- **SC-001**: For each of the 7 ACs the D2-D5 anchors pass; for 0491 the recorded mutation drill shows every inventoried guard flips its anchor from pass to fail and back.
- **SC-002**: No lifecycle path (cron, API, callback) can leave two terms, two collection intents or two cancellation records for the same subscription key under 500 randomized concurrent runs.
- **SC-003**: Money conservation: after any interleaving of renew, cancel, refund-request and dispute fixtures, the sum of collection intents, settlements and consequences reconciles to the cent per currency.
- **SC-004**: In a production-like runtime, every non-probe operation without per-operation authority returns 503 `RELEASE_AUTHORITY_UNAVAILABLE`; zero prototype handlers reachable (route inventory test).
- **SC-005**: Past-due never occurs from elapsed time alone in the policy test matrix (ambiguous payment, outage, dispute, skew): 0 false transitions.

---

## Data Ownership & Isolation

Subscription and entitlement state is per tenant; cross-tenant operations (activate, restrict, reactivate) are control-plane operations in a closed catalogue class with server-derived scope and independent authorization (CLAUDE.md rule 5 and 8). Backend Prisma runs as `service_role` and bypasses RLS, so every tenant-scoped read/write carries explicit tenant (and school where relevant) predicates.

| Rule | Requirement |
|------|-------------|
| **Subscription scope** | One subscription per tenant (existing unique `tenant_id`); terms and collection intents carry `tenant_id` and are predicated on every read/write; a school actor sees only own-tenant state. |
| **Operator vs school** | The platform operator performs activation, renewal confirmation, reactivation and restriction with no school-content capability; a school administrator may request cancellation within the approved terms and views billing state only. |
| **Role labels grant nothing** | Plan strings, role names, feature flags and parent requirement ids never create authority (BP-AUTHZ-001, CLAUDE.md rule 10); the guard checks the catalogued operation and the grant. |
| **Release control** | Release-control and account operations belong to separate authorities (ADR-007 trust decisions LB-10); an SaaS-authorized actor has no implied power over them. |
| **Retained least-privilege paths** | During past-due/suspension/cancellation the minimum rights path (recovery, dispute, export duty, safety) is enforced by explicit allowlisted operations, audited, and scoped to the tenant. |
| **Denial logging** | Denials log operation class and tenant hash only; no payloads or amounts for other tenants. |

## Key Entities

- **Subscription**: per-tenant aggregate with version; state (`active`, `payment_pending`, `past_due`, `suspended`, `cancel_scheduled`, `cancelled`, `reactivation_pending`, plus draft/trial states from sibling rows) governed by the transition contract.
- **SubscriptionTerm**: one explicit term: number, start, end, price/plan version, currency, amount, status; unique per subscription and number.
- **CollectionIntent**: one reconcilable intent per term: amount, currency, method (manual or provider), status (`pending|settled|failed|indeterminate`), `effect_id`, evidence reference.
- **SubscriptionPolicy (versioned)**: owner-approved timing, notice, grace, appeal, access and outage rules; effective-dated.
- **CancellationRecord**: effective instant, billing consequences, actor, reason, `intent_id`; one per cancellation.
- **ReactivationRequest**: eligibility evaluation result with itemized blockers and the new terms reference.
- **GuardInventoryEntry / MutationRecord**: guard id, owning transition, anchor(s), mutation applied, failing test names, restoring commit.
- **ReleaseOperationBinding**: mapping of `catalogue_operation_id` to its atomic requirement/acceptance and authority; absence means unavailable.

---

## API Requirements

Existing prototype routes are listed with their disposition. Proposed names await `catalogue_operation_id`s (LB-09). Every mutating operation uses `intent_id`, `base_version` and an idempotency key; amounts are exact decimal strings with currency; lists are paged at most 100. Rate limits: cancellation and reactivation get a per-principal and per-tenant bucket on the application throttler with atomic shared counters (SECURITY_SPEC 1.2); `/platform/*` operator routes get a per-operator bucket; the cron trigger is authenticated by its secret and lease-fenced rather than throttled. Numeric values start from the provisional defaults in `backend/src/app.module.ts` and are calibrated by LB-34; a throttled mutation returns `429` with retry semantics and never a partial transition.

| Method | Endpoint | Auth / predicate | DTO and response | Errors, idempotency, limits |
|--------|----------|------------------|------------------|-----------------------------|
| `GET` | `/entitlements/subscription` | Tenant-scoped; any enabled role per profile | Current state, term, effective times, policy version, minimum-rights notice | Read NONE; typed errors |
| `POST` | `/entitlements/subscription` (existing prototype) | Disposition: unavailable in every profile that does not enable `BP-SAAS-ACTIVATE-001`/catalogue/trial; absent from OpenAPI and navigation | None until enabled | 503 `RELEASE_AUTHORITY_UNAVAILABLE` in production-like runtimes; profile denial otherwise |
| `POST` | `/entitlements/subscription/cancel` (existing; target `/subscription/cancellations`) | Operator or school administrator per approved terms; tenant predicate; re-check authority | Body: `intent_id`, `base_version`, `effective_at`, `reason`; returns CancellationRecord and billing consequences | 409 stale version; 422 effective time rules; idempotent by `intent_id`; effect ZERO_OR_ONE |
| `POST` | `/platform/subscriptions/:id/renewals` (proposed; trigger is a lease-fenced job) | Control-plane operator or scheduled job under policy | Creates/returns the one term + collection intent for the due term | Idempotent by `(subscription, term_no)`; wrong tenant/merchant callback rejected |
| `POST` | `/platform/subscriptions/:id/past-due` and `/past-due/clear` (proposed) | Control plane / scheduled job; evidence required | Body: policy version, evidence ref, `base_version` | Refuses when payment pending/indeterminate, disputed or outage flag set; no fabricated settlement |
| `POST` | `/platform/subscriptions/:id/reactivation` (proposed) | Platform operator | Body: `intent_id`, new terms reference; returns eligibility result or the new term | 409 with `blockers[]` (`PROFILE_STALE`, `INDETERMINATE_EFFECT`, `EVIDENCE_EXPIRED`, `QUOTA_EXCEEDED`, `ARTIFACT_INCOMPATIBLE`) |
| `GET` | `/internal/cron/subscription-lifecycle` (existing) | Cron secret; profile gate | Becomes a trigger for policy-driven transitions only (feature 95) | Clock-only transition removed; denied in profiles where the rows are disabled |
| `GET` | `/platform/release/operations` (proposed, read-only) | Platform operator | Lists catalogued operations with enabled/disabled per profile and the atomic row each maps to (no family-level entries) | Paged (<= 100); no write operation here |

**Current-state delta (verified):** `SubscriptionLifecycleService.handleExpiration` marks `ACTIVE` subscriptions with `current_period_end < now` as `PAST_DUE`, expires trials and cancelled subscriptions by clock, and `processDunning` escalates reminders and auto-suspends by day thresholds read from organization settings; `tenant_subscription` is one row per tenant with a free-text `status` and no term, policy or collection-intent entity; `POST /entitlements/subscription` and `/subscription/cancel` exist as prototype routes. The target replaces clock-only transitions with evidence- and policy-driven ones.
**Error codes (extend registry):** `SUBSCRIPTION.STALE_VERSION`, `SUBSCRIPTION.TERM_EXISTS`, `SUBSCRIPTION.REACTIVATION_BLOCKED`, `SUBSCRIPTION.PAYMENT_INDETERMINATE`, `RELEASE.OPERATION.DISABLED`, plus feature 94 codes.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Portal (MUI v7), `/portal/*` billing and `/platform/*`:** (1) tenant billing page: current term, effective dates, status chip with text, policy-derived notices, minimum-rights banner during past-due/suspended ("you can still sign in, dispute a charge, request your data and contact support"), cancel action with an explicit effective-time picker and a consequences summary (no refund implied), confirm dialog; (2) operator subscription console: renewals due, collection intents with indeterminate flag, **Reactivate** with the itemized blocker list; (3) release operations viewer (read-only): enabled vs disabled operations per profile.
**States:** loading skeleton; empty ("No subscription - contact BrightPath" - never an invented free plan); error; denied (control absent when not enabled in the profile); conflict (stale version: reload); indeterminate payment ("being confirmed" with next check time); offline: online-only banner, no queued write (profile is online-only).
**Native (Flutter):** no billing screens. Native auth screens (`apps/flutter/lib/features/auth/screens/*`) must not advertise any account/link/passkey control that is not enabled by the active profile; a disabled control is absent, not greyed.
**Accessibility:** WCAG 2.2 AA; dates with timezone and offset; amounts with currency and locale formatting from exact decimals; status never colour-only; focus management in dialogs.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

`subscription_terms` (new, tenant-scoped): `id`, `tenant_id`, `subscription_id`, `term_no int`, `starts_at`, `ends_at`, `plan_version_id`, `price_version_id`, `currency char(3)`, `amount numeric(20,6)` (serialized as string), `status`, `created_by`, `intent_id`; unique `(subscription_id, term_no)`; unique `(tenant_id, intent_id)`.
`collection_intents` (new): `id`, `tenant_id`, `term_id unique`, `amount`, `currency`, `method`, `status`, `effect_id uuid unique`, `evidence_ref`, `provider_ref`, `version`; reconciliation columns; RLS enabled, no browser grants.
`subscription_policies` (new, append-only versions): `tenant_id` (NULL only for a platform-default policy row, which is a declared control-plane closed catalogue class with operator-only writes, server-derived scope and independent review per CLAUDE.md rule 5; a tenant row always wins over the default and the default is never an implicit wildcard), timing, notice, grace, appeal, access, outage rules; `effective_at`, `reason`, `supersedes`, `approved_by`; RLS enabled; no UPDATE/DELETE.
`subscription_cancellations` and `subscription_reactivations` (new): immutable fact rows with `tenant_id`, `subscription_id`, `intent_id`, effective instants, blockers (jsonb), consequences; unique per subscription/intent.
`tenant_subscription` (existing): add `version integer not null default 1` and replace the free-text status with a check-constrained set; legacy rows backfilled with a baseline transition record; migrations expand-only first, named `YYYYMMDDHHMMSS_*.sql`, reversible.
`guard_mutation_records` is a repository artifact (JSON in `docs/audit` or the masterpiece state), not a database table: it records guard id, mutation, failing anchors and the restoring commit for reproducibility.

---

## Security, Privacy & Offline

**Threats:** plan-string or flag escalation, prototype-handler invocation, double-charge by duplicate callbacks, fabricated settlement or non-settlement, clock manipulation, cancel/renew races losing money, lock-out of a delinquent tenant from recovery or its own data, replay of reactivation, guard regression that no test catches. **Controls:** atomic operation binding, `ReleaseAdmissionGuard`, term uniqueness and idempotency keys, evidence-driven transitions, database time, minimum-rights allowlist, mutation drill.
**PII/financial classes:** billing contacts, amounts and provider references are financial data (no card or mobile-money data stored in release 1); logs carry ids and currency/amount class only; audit events: `subscription.renewed|past_due_entered|past_due_cleared|cancelled|reactivation_refused|reactivated` with ids only.
**Offline:** online-only. Billing and release-control operations have no offline-capable portion; the portal queue is disabled (LB-18); native clients never queue these operations. A lost response is reconciled by `intent_id`, not by local replay.
**Recovery/RPO:** all state is server-held; the acknowledged transition is durable; unsaved form input is lost with the tab. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.

---

## Non-Functional Requirements

Budgets and thresholds below are targets to be measured and versioned as profile evidence (CLAUDE.md rule 7); none is an invented guarantee. Reference device: a current, obtainable low-end Android phone (2-3 GB RAM) over a constrained 3G-class network for every phone-reachable journey; desktop budgets are measured on the portal in current Chrome/Edge.

- **Latency:** billing read p95 and operator console budgets are measured targets (OPEN, owner: release-profile approver under UX_SPEC section 9; recommended planning values until measured: billing read p95 <= 400 ms, cancellation/reactivation p95 <= 800 ms server-side, operator console page of 100 rows p95 <= 600 ms); lifecycle jobs run in bounded batches with per-tenant containment so one tenant's failure does not stop others.
- **Scale:** FIRST_SCHOOL_PORTAL_V1 is 1 tenant; design target is thousands of tenants with cursor-paged lifecycle scans (the existing 500-row page loop pattern) and per-tenant fairness (feature 95).
- **Money:** exact decimals with explicit currency and minor-unit scale; no floating point; rounding rules versioned; reconciliation to the cent is a test, not a hope.
- **Availability / RPO-RTO:** lifecycle triggers are retriable and idempotent; RPO/RTO targets from OWNER-OPS-001 (24 h / 4 h targets, not guarantees); a missed trigger delays but never mis-states entitlement. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** multiple currencies and tax rules are provider/policy data, not hard-coded; the first school has exactly one currency (LB-07); dates/timezones from the school profile; notices in the profile locale (English in V1).
- **Accessibility / retention:** WCAG 2.2 AA; subscription, term, intent and cancellation records are financial audit records retained per the LB-08 matrix.

---

## Observability & Operations

- **Logs/traces:** `tenant_hash`, `subscription_id`, `term_no`, `transition`, `policy_version`, `outcome`, `request_id`; no amounts of other tenants, no contact data.
- **Metrics:** `subscription_transition_total{transition,outcome}`, `collection_intent_indeterminate_open`, `past_due_entered_total`, `renewal_duplicate_converged_total`, `release_operation_denied_total`, `guard_mutation_survivors_total` (must be 0).
- **Alerts/SLO:** ticket on any collection intent `indeterminate` longer than the policy bound (recommended default until the owner sets it: 2 business days); page on any 503 `RELEASE_AUTHORITY_UNAVAILABLE` returned for an operation the active profile enables and on any duplicate term or collection intent for one `(subscription, term_no)` (invariant, must be 0); CI fails on any surviving guard mutation (`guard_mutation_survivors_total` must be 0). Thresholds and the on-call owner are confirmed under OPS-ALERTING-001 / OWNER-OPS-001 before a profile enables a SaaS lifecycle row.
- **Audit:** transition rows written in the same transaction (`BP-AUDIT-ATOMICITY-001`).
- **Runbooks:** "ambiguous payment", "provider outage during grace", "cancel/renew race", "reactivation blocked", "unexpected operation reachable" (contain via restrict + guard).
- **Support tooling:** operator console for control-plane facts only (state, terms, intents, blockers); no school content.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation and recovery |
|---------|-----------|------------------------|--------------------------------------------|
| Network loss during cancel | Client timeout | Shows "not confirmed"; page reload shows the record if committed | Same `intent_id` returns the one CancellationRecord; money unchanged by retry |
| Lost response on renewal collection | Intent stays `pending` | Shows "payment being confirmed" | Reconcile with provider/manual evidence; no second intent; term stays unique |
| Duplicate provider callback | Duplicate effect id | None | Converges to the same intent; audit notes duplicate |
| Provider outage near period end | Provider health signal / timeout | Notice that status is being confirmed; access retained | No past-due; policy outage rule extends grace; reconcile when provider returns |
| Concurrent cancel and renew | Version CAS conflict | Loser sees reload message | One order; ledger shows one consequence; no double charge |
| Revoked authority of the requesting admin | Re-check at commit | Denied generic | No effect; audit denial |
| Reactivation with outstanding indeterminate effect | Eligibility check | Blocker list shown | Operator reconciles the effect first; history untouched |
| Prototype handler invoked directly | Guard/catalogue denial or 503 | Generic unavailable | No effect; denial logged; route inventory test prevents reappearance |
| Guard silently weakened | Mutation drill / CI survivor count | None (caught before release) | Restore guard; add missing anchor; record mutation evidence |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** all four SaaS lifecycle rows are disabled in FIRST_SCHOOL_PORTAL_V1 (list C) and absent from the build/discovery there; they become reachable only through a later approved profile and signed decision. Rows 0487/0488/0491 are control prerequisites cited by the profile and enforced from day one.
- **Migration order (expand/contract):** (1) add `version` and new tables; (2) backfill baseline transition rows for the one existing subscription; (3) run lifecycle in report-only mode alongside clock logic and compare; (4) switch transitions to policy/evidence-driven; (5) remove clock-only updates and the prototype routes from non-enabled profiles. Reversible until step 5.
- **Data import:** none; the one controlled-release subscription is activated manually (`BP-SAAS-ACTIVATE-001`) with entitlement expiry 2027-06-30 and agreement end 2027-04-30 (LB-06-F05).
- **Flag / kill-switch:** the tenant restriction operation and removal of an operation from the active profile; server-side only.
- **Rollback:** additive schema; forward recovery re-evaluates terms from the append-only facts; no rollback rewrites money facts.

---

## Dependencies, Risks & Open Questions

- **Upstream:** provider(s) not yet named (OWNER-PROVIDER-001), ADR-007 acceptance and LB-10 trust decisions, policy values from the owner. **Downstream:** entitlement checks (`SubscriptionGuard`, 402), tenant restriction and archive rows.
- **Risk: money loss/double-charge** - mitigated by unique term/intent keys, idempotency and reconciliation tests. **Risk: locking out recovery access** - mitigated by the minimum-rights allowlist. **Risk: scope creep into provider integration** - mitigated by provider-neutral contracts and fakes.
- **Risk: mutation drill cost** - mitigated by deriving the inventory from the contract and automating revert-fail-restore.
- **OPEN question 1:** paid/self-serve commercial model, renewal term length, grace and appeal values - owner: product owner; decision id OWNER-COMMERCIAL-001 (DECIDED only for the manual no-charge release-1 agreement; renewal/past-due values not decided; proposed follow-up OWNER-SAAS-LIFECYCLE-001); due before any profile enables `BP-SAAS-RENEW-001` or `BP-SAAS-PAST-DUE-001` and in any case before the controlled-release agreement end (2027-04-30 under LB-06-F05, which moves by the same number of days if go-live S3 is later than 2027-02-05). Recommended default: no automatic renewal or past-due; renewal is an operator transition on manual settlement evidence, and grace/appeal values stay absent (so past-due cannot be entered) until the owner signs a policy version.
- **OPEN question 2:** which minimum-rights set applies during suspension (export duty vs OWNER-EXPORT-001 "no exports at launch") - owner: counsel + product; decision id LB-06-F12 / OWNER-EXPORT-001; due before any profile enables `BP-SAAS-SUSPEND-001` or `BP-SAAS-PAST-DUE-001`. Recommended default: sign-in and recovery, billing dispute, read-only access to the tenant's own records and the operator-assisted data-return procedure of LB-06-F12 stay available; nothing is deleted during suspension.
- **OPEN question 3:** alert thresholds and on-call owner for indeterminate intents, unexpected release-authority 503s and duplicate terms - owner: OWNER-OPS-001 / OPS-ALERTING-001; due before any profile enables a SaaS lifecycle row; recommended defaults are stated in Observability & Operations.

- **Write boundary (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared paths; the module and test paths named here are not yet enumerated in STRUCT-MODULE-PATH-WIDEN and need the same per-feature GRAPH-TASKS edit before the owning task starts; executed as governed GRAPH-TASKS edits, not yet landed):** the declared D3-D5 write ceilings of this feature cover only `backend/src/auth`, `backend/src/security-ops`, `backend/src/subscriptions` and seven `apps/flutter/lib` auth-screen files, plus the D2/D5 spec files named in `new_paths`. No task in `PRODUCT_DEVELOPMENT_TASKS.json` or `PRODUCT_TASK_BOUNDARIES.json` lists `supabase/migrations/**` or `backend/prisma/schema.prisma`, and generated contract files are tracked separately (`GENERATED_CONTRACT_PATHS.json`). The tables, columns and routes proposed in this spec (`subscription_terms`, `collection_intents`, policy and cancellation tables, `/platform/*` routes) therefore cannot be delivered inside the current boundary. Before D3 starts the engineering lead must either widen the ceiling or add a migration task for this feature, or reduce the data model to what the ceiling permits. Owner: engineering lead (graph lane); no owner-decision id exists (this is a boundary revision, not a queue item).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **STRUCT-PROPOSED-IDS** (DECIDED). Proposed decision ids not in the owner queue: OWNER-TVET-001, OWNER-TRANSCRIPT-001 (README), plus OWNER-SAAS-LIFECYCLE-001 (feature 93), OWNER-TRANSPORT-FAMILY-001 (feature 38), OWNER-SECURITY-FAMILY-001 (feature 33) and OWNER-NATIVE-SECURITY-001 (features 26, 34, 42). **Decided value:** Add all six to OWNER_DECISION_QUEUE.md as DEFERRED, each with its trigger: OWNER-TVET-001 and OWNER-TRANSCRIPT-001 when a tertiary or TVET profile is proposed (LB-04 reversal); OWNER-SAAS-LIFECYCLE-001 before any profile enables BP-SAAS-RENEW-001 or BP-SAAS-PAST-DUE-001 and before the 2027-04-30 agreement end; OWNER-TRANSPORT-FAMILY-001 before any transport row is proposed; OWNER-SECURITY-FAMILY-001 (security-operations section 5.1 responsible-owner family contract) before any security-operations row is proposed; OWNER-NATIVE-SECURITY-001 (native secure storage, key custody, compromise recovery) when a native profile is proposed (mandate D3.6). Their recommended defaults are the ones recorded in this decision set (O-90-1, O-91-1, O-92-1, O-93-1, O-38-3, O-33-4, OWNER-IDENTITY-001-NATIVE-CUSTODY). Specs stop labelling them 'proposed, not raised'.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **O-93-1** (DECIDED). SaaS commercial model, renewal, grace and appeal (proposed OWNER-SAAS-LIFECYCLE-001). **Decided value:** No automatic renewal or past-due in release 1: renewal is an operator transition on manual settlement evidence; grace and appeal values stay absent so past-due cannot be entered until the owner signs a policy version (due before the 2027-04-30 agreement end).
- **O-93-2** (DECIDED-PENDING-EVIDENCE). Minimum-rights set during suspension. **Decided value:** Sign-in and recovery, billing dispute, read-only access to the tenant's own records and the operator-assisted data-return procedure stay available; nothing is deleted during suspension; release 1 has no suspend row (exit is restrict and lift). Evidence that changes it: counsel's agreement terms.
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | Scope for this feature | Where | Gate |
|-------|------------------------|-------|------|
| Unit (pure policy) | decision functions for every AC, no I/O | `backend/src/common/graph-workflow-account-release-recovery-policy-helper.spec.ts` | JEST via canonical backend battery |
| Service / integration | domain behaviour, concurrency, scope predicates; real PostgreSQL for compare-and-set, uniqueness and Serializable cases (existing `*.integration.spec.ts` pattern) | D3 spec files named in the Test Coverage Map | canonical backend battery (Docker), coverage 99/99/99/81 (lines/stmts/funcs/branches) |
| Contract | DTO bounds, OpenAPI document, generated TypeScript (`packages/shared`) and Dart (`packages/dart-sdk`) clients | DTO specs, `backend/openapi.json`, SDK contract checks | CI `openapi-freshness` (`cd backend && npm run swagger:export`), `scripts/check-openapi-freshness.mjs` |
| Surface (portal / native) | screens and states, denied/empty/error/offline, accessibility | D4 anchors (Vitest `pnpm --filter @brightpath/portal test`; Playwright where named; Flutter `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test`) | portal and Flutter suites |
| Acceptance | every PRODUCT_SPEC acceptance criterion as one scenario | `backend/src/common/graph-workflow-account-release-recovery-acceptance.spec.ts` | graph D5 completion |
| Load / performance | list and batch endpoints at the profile limits on a constrained network profile | `k6/` and `load-tests/` scripts | calibrated by LB-33 / LB-34, not invented here |
| Security | wrong tenant / school / resource, stale or revoked authority, role-label-only claims, replay with changed payload, PII-in-logs scan | negative cases inside the D3/D4/D5 specs | `INV-AUTHZ-*` and `INV-VERIFY-*` clauses; semgrep ratchet |

**Mandatory gates before any "fixed" claim:** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; `bash scripts/ci-local-gates.sh` (includes the `tsc` gate, which matters because ts-jest is transpile-only); lint with zero warnings; god-file caps (service <= 200, controller <= 150, portal src <= 300, flutter lib <= 200 lines); `bash scripts/semgrep-invariants-ratchet.sh` (count may not exceed `.semgrep-baseline`); `node scripts/check-migration-only-ddl.mjs` for migrations; the mutation proof (revert, watch fail, restore, watch pass) is the conformance proof for each controlling guard.

---

## DevSecOps & Supply Chain

**STRIDE (per operation family):**

| Threat | Scenario | Control |
|--------|----------|---------|
| Spoofing | a caller claims a plan, role or flag that implies release-control or account authority | operation-bound authority; no family label; ADR-007 signed decision once accepted; grants checked per catalogued operation |
| Tampering | altered price version, duplicate callback or forged merchant/tenant in a collection event | term and intent uniqueness, signature/merchant/tenant verification in the provider lane, immutable facts |
| Repudiation | a cancellation, past-due entry or reactivation cannot be attributed | append-only fact rows with actor, intent id, policy version and evidence reference in the same transaction |
| Information disclosure | billing details or blocker lists leak across tenants | tenant predicates; operator console shows control-plane facts only; redacted logs |
| Denial of service | lifecycle scan starves tenants, or past-due wrongly locks a tenant out | cursor-paged bounded scans with fairness (feature 95); minimum-rights allowlist; evidence-driven transitions |
| Elevation of privilege | prototype handler or SaaS authority reaches account/release operations | `ReleaseAdmissionGuard` containment, absent routes, route inventory test, mutation-proven guards |

**OWASP mapping:** OWASP API Top 10 2023: API1 BOLA, API3 property authorization, API5 function-level authorization, API6 unrestricted access to sensitive business flows (renew/cancel/reactivate), API9 improper inventory management (prototype routes), API10 unsafe consumption of APIs (provider outcomes). ASVS V4 access control, V11 business logic, V13 API, V14 configuration.

- **SAST/DAST:** new invariants go into `.claude/semgrep/brightpath-invariants.yml` (never a one-off script) and are held by the ratchet; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed; any DAST pass uses the authorized pentest profile against a local/non-production target only.
- **Secrets:** none in code, tests or fixtures; keys, cron secret, mail and provider credentials live in environment/secret stores with rotation per OPS-KEYS-001; test fixtures use synthetic values; logs and audit rows carry ids, never secrets.
- **Dependencies:** no new runtime dependency is expected; if one is proposed it needs licence review, maintenance status, CVE check, exact pinned version and lockfile update (pnpm / backend lockfile) before merge.
- **SBOM / signed release:** no change to the SBOM shape expected; any new package, migration or generated artifact enters the artifact manifest (ADR-007) and the build provenance; hand-edited generated files fail the freshness gates.
- **Least privilege:** workers and controllers use the narrowest service role and explicit tenant/school predicates; browser roles have no table grants on the new tables; control-plane operations are operator-only with no school-content capability.

---

## Code Quality & Consistency

- **Layering:** controller (thin, DTO-validated, Swagger-decorated) -> service (<= 200 lines) -> helper/guard (uncapped, single responsibility); errors only through `DomainException` / the registered `ErrorCode` set and the typed envelope; no ad-hoc `HttpException` strings.
- **Reuse (named):** `SubscriptionLifecycleService`, `SubscriptionStatusService`, `SubscriptionCacheService`, `dunning-ladder`, `dunning-tenant-processor`, `dunning-dispatch.helper`, `SubscriptionGuard` (402), `ReleaseAdmissionGuard`, `evaluatePermissionCheck` (`permission-check.policy.ts`), `RolesGuard`, `MfaPolicyGuard`, exact-money decorators in `backend/src/common`, the `backend/src/financial` collection primitives (other lanes); lifecycle logic is split into helper files to keep the service under 200 lines.
- **Naming:** snake_case tables/columns (Prisma/PostgreSQL), kebab-case files, `*.helper.ts` / `*-guard.ts` for extracted logic, spec files beside the unit; operation ids follow the catalogue convention assigned by LB-09.
- **Generated code:** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited; regenerate through the pinned scripts and review the whole diff.
- **Consistency with siblings:** same idempotency, pagination (<= 100), error-envelope and audit-in-transaction patterns as the neighbouring features listed under Depends on; any intentional divergence is recorded in the PR.

---

## UX Content, Design System & Accessibility

- **Design system:** MUI v7 with `sx`/`styled()` on web (no Tailwind, no other UI kit); Material 3 / Cupertino on native; shared tokens (spacing, colour, typography) from the existing theme; no new colour used as the only carrier of meaning.
- **Billing page:** term card (dates in the school timezone with offset), status chip with text, "Minimum access while payment is being resolved" banner, cancel flow in two steps (choose effective time -> review consequences), no dark patterns, no countdown pressure.
- **Copy:** "Your payment is being confirmed. Your access is not affected." / "Cancellation takes effect on <date and time>. No refund is implied." / "Reactivation is blocked: <list of reasons>. Contact BrightPath support." / "This feature is not available."
- **Microcopy rules:** plain language, say what happened and what to do next, no internal ids or stack text, no blame; error text maps from the registered error code; destructive actions state their consequence before confirm.
- **Localisation / RTL:** strings externalised; English only in FIRST_SCHOOL_PORTAL_V1; layout uses logical properties so right-to-left scripts and long, multi-part names do not break; dates, numbers and currency formatted per locale from exact values.
- **Responsive / low bandwidth:** works at phone width with a 16px gutter and no horizontal page scroll; lists paged (<= 100); no large images; skeletons instead of spinners that block; data cost per screen measured on the reference constrained network.
- **WCAG 2.2 AA checks and how tested:** keyboard-only path through every action (Playwright/Vitest user-event), visible focus, focus return after dialogs, programmatic names and roles for icon buttons, status/error announced via live regions, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), no motion-only cues; automated axe pass in the component tests plus a manual screen-reader pass recorded in the PR.

---

## Compliance & Data Governance

- **Data classes:** tenant billing contacts, amounts, currencies, provider references and evidence references are financial data; no card number, mobile-money identifier or bank account number is stored in release 1 (FIRST_SCHOOL_PORTAL_V1 section 5).
- **Lawful basis / roles:** contract performance with the school; BrightPath is processor for school content and controller for its own billing records; billing records retained per legal retention (LB-08 matrix, counsel).
- **Retention / deletion:** terms, intents, cancellations and reactivations are append-only financial history and are not deleted with the tenant before the legal retention ends; deletion/return at exit follows LB-06-F12.
- **Subject access / export:** billing contact data is locatable by principal; export is the F12 increment, not a new endpoint here; cross-border transfer depends on the provider chosen later and the LB-08 matrix.
- **Cross-links:** legal matrix, minimum fields, lawful basis, DPO duties and retention are decided in LB-08 (OWNER-LEGAL-001) and are not invented here; telemetry limits follow LB-26; exports and data return follow OWNER-EXPORT-001 and the LB-06-F12 increment. Nothing in this feature claims legal compliance in any country (CLAUDE.md rule 7); the release profile names the one country and jurisdiction it supports.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every endpoint, regenerated `backend/openapi.json`, request/response examples with exact-money strings and error codes; living reference files listed under Agent implementation request.
- **Operator guide:** "Activating, restricting and (later) renewing a school", "Resolving an indeterminate payment", "Reactivation blockers"; **runbooks:** ambiguous payment, provider outage during grace, cancel/renew race, unexpected operation reachable.
- **Reference:** the guard inventory and the mutation records live under `docs/audit/` and are linked from `VERIFICATION.md`; the operation/profile matrix is generated from the catalogue.
- **Release notes / training / support:** a release-note entry per profile enablement; a one-page staff guide per enabled screen; support routes follow the OWNER-OPS-001 on-call decision (solo, school hours); runbook links are added to `docs/LAUNCH_RUNBOOK.md` when a runbook above is new.

---

## Blueprint Reconciliation

BLUEPRINT.md section 17.11 (Subscription/profile and account pending decisions) and 17.13 (Conformance proof) are the sources, reconciled through BP-CAND-0487, BP-CAND-0488 and BP-CAND-0491. The four `BP-SAAS-*` rows are `PILOT_TEMPLATE_UNAPPROVED` (list C: disabled in FIRST_SCHOOL_PORTAL_V1, parent `BP-ENTITLEMENT-001`); the three control rows are `FULL_SCOPE_PROPOSAL_UNAPPROVED`.

### Blueprint spans behind this feature

| Requirement | Register profile / source class | Candidate | Span | BLUEPRINT.md lines | Class |
|-------------|-------------------------------|-----------|------|--------------------|-------|
| `BP-BLUEPRINT-0487-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0487` | `BP-SPAN-0766` | 3929-3947 | NORMATIVE |
| `BP-BLUEPRINT-0488-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0488` | `BP-SPAN-0767` | 3947-3954 | NORMATIVE |
| `BP-BLUEPRINT-0491-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0491` | `BP-SPAN-0772` | 3969-3976 | NORMATIVE |
| `BP-SAAS-CANCEL-001` | PILOT_TEMPLATE_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0487` | `BP-SPAN-0766` | 3929-3947 | NORMATIVE |
| `BP-SAAS-PAST-DUE-001` | PILOT_TEMPLATE_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0487` | `BP-SPAN-0766` | 3929-3947 | NORMATIVE |
| `BP-SAAS-REACTIVATE-001` | PILOT_TEMPLATE_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0487` | `BP-SPAN-0766` | 3929-3947 | NORMATIVE |
| `BP-SAAS-RENEW-001` | PILOT_TEMPLATE_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0487` | `BP-SPAN-0766` | 3929-3947 | NORMATIVE |

### Contradictions and resolutions

| # | BLUEPRINT.md says | Conflicts with | Resolution |
|---|-------------------|----------------|------------|
| BR-01 | 3929-3947: SaaS "plan/trial/subscription creation, provider/manual billing, renewal, past-due/suspension/cancellation, grace, appeal, data access/export/retention and reactivation" are pending owner contracts | OWNER-COMMERCIAL-001 and LB-06-F05 decide only the manual no-charge controlled-release agreement; list C disables renew/past-due/cancel/reactivate | Resolved as sequencing: contracts are specified here, not enabled. OPEN for the paid model. Existing decision: OWNER-COMMERCIAL-001 (Option A, manual no-charge agreement; lifecycle rows beyond activation stay disabled); a paid lifecycle needs a successor, proposed as OWNER-SAAS-LIFECYCLE-001 and not yet in the owner queue. Until decided the rows stay disabled and absent. |
| BR-02 | 3947-3954: "the current production-mode NestJS guard provides only blanket containment" | ADR-007 per-operation authority not accepted | Consistent and unchanged: `ReleaseAdmissionGuard` stays the containment; per-operation authority is OPEN pending ADR-007-A1..A7 and LB-10. |
| BR-03 | 3929-3947: grace, appeal and data access/export/retention are part of the SaaS contract | OWNER-EXPORT-001: no exports at launch; exit return and deletion via the LB-06-F12 increment | Resolved: the minimum-rights set references the exit duty; the export mechanism is the F12 increment, not a new endpoint here. OPEN detail: decision id LB-06-F12. |
| BR-04 | 3969-3976: "A mutation removes or weakens each controlling guard and must make the acceptance test fail." | `stryker.conf.js` exists but whole-codebase mutation testing is not the proof mechanism required here | Resolved: the drill is bound to the guard inventory derived from the transition contract (feature 94); generic mutation tooling is supplementary evidence only. |
| BR-05 | 3947-3954: prototype routes/modules "exist in checked-in source" | Routes such as `POST /entitlements/subscription` remain in controllers | Resolved by FR-003/FR-004 and the route inventory test: absent from OpenAPI/navigation, 503 or profile-denied at the server. |
| BR-06 | 3929-3947: "account/principal status ... staff exit" listed as pending contract | LB-06-ACCOUNT-STATUS: `BP-ACCOUNT-STATUS-001` stays disabled; staff exit = grant revoke + session revoke | Consistent; recorded residual risk accepted conditionally (receipt PROFILE-R1 pending). Decision id: LB-06-ACCOUNT-STATUS. |

---

## Acceptance Criteria (Gherkin)

### US-93.1 — Distinct atomic contracts; no family label activates another operation

#### Scenario: A SaaS family label cannot activate unrelated account, link or release operations (`BP-BLUEPRINT-0487-AC-001`, requirement `BP-BLUEPRINT-0487-001`)
*   **Given** a profile fixture that enables the SaaS family label and a plan string
*   **When** a caller invokes an identity-link operation and a release-activation operation
*   **Then** both are denied because the SaaS label confers no authority over them and neither is enabled by its own atomic requirement/acceptance row, actor authority and (after ADR-007) signed decision
*   **And** the three groups (SaaS, account/session, release control) each keep a separate catalogue entry and authority
*   **And** after ADR-007 acceptance a valid signed decision is still required in addition

---

### US-93.2 — Prototype controls stay unavailable at authoritative boundaries

#### Scenario: A prototype control invoked directly in production stays denied despite module presence (`BP-BLUEPRINT-0488-AC-001`, requirement `BP-BLUEPRINT-0488-001`)
*   **Given** a production-like runtime with the prototype module compiled in and no approved operation
*   **When** an authenticated caller calls the prototype handler directly
*   **Then** the server answers 503 `RELEASE_AUTHORITY_UNAVAILABLE` (or the profile denial) and no effect occurs
*   **And** the control is absent from navigation, OpenAPI, generated clients and discovery

#### Scenario: A feature flag or plan string cannot fill the missing release authority (`BP-BLUEPRINT-0488-AC-001`, requirement `BP-BLUEPRINT-0488-001`)
*   **Given** a tenant with a plan string and a feature flag naming the control
*   **When** the control is requested
*   **Then** it remains unavailable because only an accepted per-operation authority can enable it

---

### US-93.3 — Every controlling guard is proven by mutation

#### Scenario: Removing one controlling guard makes its acceptance fail, and restoring it makes it pass (`BP-BLUEPRINT-0491-AC-001`, requirement `BP-BLUEPRINT-0491-001`)
*   **Given** the guard inventory derived from the transition contract and the invalid-case replay suite
*   **When** exactly one guard is removed or weakened
*   **Then** the corresponding acceptance anchor fails for the invalid actor, state, key/body, version or crash case
*   **And** restoring the guard makes the anchor pass
*   **And** the record names guard, mutation, failing test and restoring change; a surviving mutation fails the build

---

### US-93.4 — Renew exactly one subscription term

#### Scenario: Concurrent schedulers and duplicate callbacks create one term and one collection intent (`BP-SAAS-RENEW-AC-001`, requirement `BP-SAAS-RENEW-001`)
*   **Given** a subscription due for renewal and two scheduler instances
*   **When** both run, a duplicate provider callback arrives, the charge is retried and the price version changes
*   **Then** exactly one `SubscriptionTerm` and one reconcilable `CollectionIntent` exist
*   **And** the term keeps the price version it was created under
*   **And** client request, invoice creation or provider acceptance alone did not renew

---

### US-93.5 — Enter and leave past-due without fabricating settlement

#### Scenario: Ambiguous payment, skew, dispute and outage never fabricate settlement or remove minimum rights (`BP-SAAS-PAST-DUE-AC-001`, requirement `BP-SAAS-PAST-DUE-001`)
*   **Given** a payment that is pending or ambiguous near the period boundary, a skewed clock, a dispute and a provider outage
*   **When** the lifecycle evaluates past-due
*   **Then** no past-due transition and no settlement or non-settlement is fabricated
*   **And** the tenant keeps sign-in, recovery, dispute, data-access and safety paths
*   **And** only operations mapped by policy stop once past-due is legitimately entered, with notices stating effective times

---

### US-93.6 — Cancel future service with explicit effective time

#### Scenario: Cancel with a pending renewal and a lost response conserves money and keeps the tenant (`BP-SAAS-CANCEL-AC-001`, requirement `BP-SAAS-CANCEL-001`)
*   **Given** a subscription with a pending collection intent and a cancel request at a future effective time
*   **When** the response is lost and the request is retried while a renewal and a dispute are in flight
*   **Then** exactly one `CancellationRecord` exists at one effective time
*   **And** exact money is conserved to the cent and the pending provider effect stays reconcilable
*   **And** the tenant, its users and its data are not archived or deleted

---

### US-93.7 — Reactivate only a still-eligible tenant under new terms

#### Scenario: Reactivation is blocked with an itemized list and rewrites no history (`BP-SAAS-REACTIVATE-AC-001`, requirement `BP-SAAS-REACTIVATE-001`)
*   **Given** a cancelled tenant with a stale prior profile, an outstanding indeterminate effect, expired provider evidence, exceeded quota and incompatible artifacts
*   **When** the operator requests reactivation
*   **Then** it is refused with each blocker named and no state change
*   **And** existing subscription, financial and audit history is byte-identical

#### Scenario: A still-eligible tenant reactivates under new approved terms as a new version (`BP-SAAS-REACTIVATE-AC-001`, requirement `BP-SAAS-REACTIVATE-001`)
*   **Given** all blockers cleared and new terms approved
*   **When** reactivation is requested twice with the same `intent_id`
*   **Then** one new term/version is appended and the second call returns it
*   **And** nothing prior was rewritten

---

## Test Coverage Map

Every row below is one `ac_map` entry of one graph task, in `ac_map` order; the same anchors are machine-readable in `features/anchors/BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY.json`. D1 is the specification trace; D2 is the pure policy helper; D3 is backend domain behaviour; D4 is the surface (controller contract, portal, native) behaviour; D5 is the cross-cutting acceptance proof.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-93.1 A SaaS family label cannot activate unrelated account, link or release operations | `PRODUCT-D1-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-BLUEPRINT-0487-001` | `BP-BLUEPRINT-0487-AC-001` | `SPEC-CASE requirement-trace` |
| US-93.2 A prototype control invoked directly in production stays denied despite module presence | `PRODUCT-D1-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-BLUEPRINT-0488-001` | `BP-BLUEPRINT-0488-AC-001` | `SPEC-CASE requirement-trace` |
| US-93.3 Removing one controlling guard makes its acceptance fail, and restoring it makes it pass | `PRODUCT-D1-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-BLUEPRINT-0491-001` | `BP-BLUEPRINT-0491-AC-001` | `SPEC-CASE requirement-trace` |
| US-93.6 Cancel with a pending renewal and a lost response conserves money and keeps the tenant | `PRODUCT-D1-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-CANCEL-001` | `BP-SAAS-CANCEL-AC-001` | `SPEC-CASE requirement-trace` |
| US-93.5 Ambiguous payment, skew, dispute and outage never fabricate settlement or remove minimum rights | `PRODUCT-D1-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-PAST-DUE-001` | `BP-SAAS-PAST-DUE-AC-001` | `SPEC-CASE requirement-trace` |
| US-93.7 Reactivation is blocked with an itemized list and rewrites no history | `PRODUCT-D1-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-REACTIVATE-001` | `BP-SAAS-REACTIVATE-AC-001` | `SPEC-CASE requirement-trace` |
| US-93.4 Concurrent schedulers and duplicate callbacks create one term and one collection intent | `PRODUCT-D1-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-RENEW-001` | `BP-SAAS-RENEW-AC-001` | `SPEC-CASE requirement-trace` |
| US-93.1 A SaaS family label cannot activate unrelated account, link or release operations | `PRODUCT-D2-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-BLUEPRINT-0487-001` | `BP-BLUEPRINT-0487-AC-001` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-policy-helper.spec.ts::Graph workflow-account-release-recovery policy helper BP-BLUEPRINT-0487-AC-001 denies account link and release operations activated through a SaaS family label` |
| US-93.2 A prototype control invoked directly in production stays denied despite module presence | `PRODUCT-D2-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-BLUEPRINT-0488-001` | `BP-BLUEPRINT-0488-AC-001` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-policy-helper.spec.ts::Graph workflow-account-release-recovery policy helper BP-BLUEPRINT-0488-AC-001 keeps a directly invoked prototype handler denied despite module presence` |
| US-93.3 Removing one controlling guard makes its acceptance fail, and restoring it makes it pass | `PRODUCT-D2-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-BLUEPRINT-0491-001` | `BP-BLUEPRINT-0491-AC-001` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-policy-helper.spec.ts::Graph workflow-account-release-recovery policy helper BP-BLUEPRINT-0491-AC-001 fails the acceptance when one controlling guard is removed and passes when restored` |
| US-93.6 Cancel with a pending renewal and a lost response conserves money and keeps the tenant | `PRODUCT-D2-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-CANCEL-001` | `BP-SAAS-CANCEL-AC-001` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-policy-helper.spec.ts::Graph workflow-account-release-recovery policy helper BP-SAAS-CANCEL-AC-001 conserves exact money on concurrent renewal pending effect and lost response without deleting the tenant` |
| US-93.5 Ambiguous payment, skew, dispute and outage never fabricate settlement or remove minimum rights | `PRODUCT-D2-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-PAST-DUE-001` | `BP-SAAS-PAST-DUE-AC-001` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-policy-helper.spec.ts::Graph workflow-account-release-recovery policy helper BP-SAAS-PAST-DUE-AC-001 never fabricates settlement or removes minimum rights on ambiguous payment skew dispute or outage` |
| US-93.7 Reactivation is blocked with an itemized list and rewrites no history | `PRODUCT-D2-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-REACTIVATE-001` | `BP-SAAS-REACTIVATE-AC-001` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-policy-helper.spec.ts::Graph workflow-account-release-recovery policy helper BP-SAAS-REACTIVATE-AC-001 blocks reactivation on stale profile or indeterminate effects without rewriting history` |
| US-93.4 Concurrent schedulers and duplicate callbacks create one term and one collection intent | `PRODUCT-D2-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-RENEW-001` | `BP-SAAS-RENEW-AC-001` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-policy-helper.spec.ts::Graph workflow-account-release-recovery policy helper BP-SAAS-RENEW-AC-001 creates at most one term and one reconcilable collection intent under concurrent renewals` |
| US-93.1 A SaaS family label cannot activate unrelated account, link or release operations | `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-BLUEPRINT-0487-001` | `BP-BLUEPRINT-0487-AC-001` | `JEST-CASE backend/src/auth/permission-check.policy.spec.ts::permission check policy BP-BLUEPRINT-0487-AC-001 denies account link and release operations activated through a SaaS family label` |
| US-93.2 A prototype control invoked directly in production stays denied despite module presence | `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-BLUEPRINT-0488-001` | `BP-BLUEPRINT-0488-AC-001` | `JEST-CASE backend/src/auth/guard-precedence.spec.ts::global guard allowlist precedence BP-BLUEPRINT-0488-AC-001 keeps a directly invoked prototype handler denied despite module presence` |
| US-93.3 Removing one controlling guard makes its acceptance fail, and restoring it makes it pass | `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-BLUEPRINT-0491-001` | `BP-BLUEPRINT-0491-AC-001` | `JEST-CASE backend/src/auth/roles.guard.spec.ts::RolesGuard BP-BLUEPRINT-0491-AC-001 fails the acceptance when one controlling guard is removed and passes when restored` |
| US-93.6 Cancel with a pending renewal and a lost response conserves money and keeps the tenant | `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-CANCEL-001` | `BP-SAAS-CANCEL-AC-001` | `JEST-CASE backend/src/subscriptions/subscription.service.spec.ts::SubscriptionService cancellation BP-SAAS-CANCEL-AC-001 conserves exact money on concurrent renewal pending effect and lost response without deleting the tenant` |
| US-93.5 Ambiguous payment, skew, dispute and outage never fabricate settlement or remove minimum rights | `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-PAST-DUE-001` | `BP-SAAS-PAST-DUE-AC-001` | `JEST-CASE backend/src/subscriptions/subscription-lifecycle-dunning.service.spec.ts::SubscriptionLifecycleService dunning BP-SAAS-PAST-DUE-AC-001 never fabricates settlement or removes minimum rights on ambiguous payment skew dispute or outage` |
| US-93.7 Reactivation is blocked with an itemized list and rewrites no history | `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-REACTIVATE-001` | `BP-SAAS-REACTIVATE-AC-001` | `JEST-CASE backend/src/subscriptions/subscription.service.spec.ts::SubscriptionService reactivation BP-SAAS-REACTIVATE-AC-001 blocks reactivation on stale profile or indeterminate effects without rewriting history` |
| US-93.4 Concurrent schedulers and duplicate callbacks create one term and one collection intent | `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-RENEW-001` | `BP-SAAS-RENEW-AC-001` | `JEST-CASE backend/src/subscriptions/subscription.service.spec.ts::SubscriptionService BP-SAAS-RENEW-AC-001 creates at most one term and one reconcilable collection intent under concurrent renewals` |
| US-93.1 A SaaS family label cannot activate unrelated account, link or release operations | `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-BLUEPRINT-0487-001` | `BP-BLUEPRINT-0487-AC-001` | `JEST-CASE backend/src/auth/auth.controller.spec.ts::AuthController BP-BLUEPRINT-0487-AC-001 denies account link and release operations activated through a SaaS family label` |
| US-93.2 A prototype control invoked directly in production stays denied despite module presence | `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-BLUEPRINT-0488-001` | `BP-BLUEPRINT-0488-AC-001` | `DART-CASE apps/flutter/test/features/auth/screens/release_gated_controls_test.dart::release gated auth controls BP-BLUEPRINT-0488-AC-001 omits a control with no approved operation from native navigation instead of greying it` |
| US-93.3 Removing one controlling guard makes its acceptance fail, and restoring it makes it pass | `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-BLUEPRINT-0491-001` | `BP-BLUEPRINT-0491-AC-001` | `JEST-CASE backend/src/auth/mfa-policy.guard.spec.ts::MfaPolicyGuard BP-BLUEPRINT-0491-AC-001 fails the acceptance when one controlling guard is removed and passes when restored` |
| US-93.6 Cancel with a pending renewal and a lost response conserves money and keeps the tenant | `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-CANCEL-001` | `BP-SAAS-CANCEL-AC-001` | `JEST-CASE backend/src/subscriptions/subscription-cache.service.spec.ts::SubscriptionCacheService BP-SAAS-CANCEL-AC-001 conserves exact money on concurrent renewal pending effect and lost response without deleting the tenant` |
| US-93.5 Ambiguous payment, skew, dispute and outage never fabricate settlement or remove minimum rights | `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-PAST-DUE-001` | `BP-SAAS-PAST-DUE-AC-001` | `JEST-CASE backend/src/subscriptions/dunning-tenant-processor.spec.ts::dunning tenant processor BP-SAAS-PAST-DUE-AC-001 never fabricates settlement or removes minimum rights on ambiguous payment skew dispute or outage` |
| US-93.7 Reactivation is blocked with an itemized list and rewrites no history | `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-REACTIVATE-001` | `BP-SAAS-REACTIVATE-AC-001` | `JEST-CASE backend/src/subscriptions/subscription-status.service.spec.ts::SubscriptionStatusService BP-SAAS-REACTIVATE-AC-001 blocks reactivation on stale profile or indeterminate effects without rewriting history` |
| US-93.4 Concurrent schedulers and duplicate callbacks create one term and one collection intent | `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-RENEW-001` | `BP-SAAS-RENEW-AC-001` | `JEST-CASE backend/src/subscriptions/subscription-cron.controller.spec.ts::SubscriptionCronController BP-SAAS-RENEW-AC-001 creates at most one term and one reconcilable collection intent under concurrent renewals` |
| US-93.1 A SaaS family label cannot activate unrelated account, link or release operations | `PRODUCT-D5-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-BLUEPRINT-0487-001` | `BP-BLUEPRINT-0487-AC-001` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-acceptance.spec.ts::Graph workflow-account-release-recovery acceptance BP-BLUEPRINT-0487-AC-001 denies account link and release operations activated through a SaaS family label` |
| US-93.2 A prototype control invoked directly in production stays denied despite module presence | `PRODUCT-D5-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-BLUEPRINT-0488-001` | `BP-BLUEPRINT-0488-AC-001` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-acceptance.spec.ts::Graph workflow-account-release-recovery acceptance BP-BLUEPRINT-0488-AC-001 keeps a directly invoked prototype handler denied despite module presence` |
| US-93.3 Removing one controlling guard makes its acceptance fail, and restoring it makes it pass | `PRODUCT-D5-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-BLUEPRINT-0491-001` | `BP-BLUEPRINT-0491-AC-001` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-acceptance.spec.ts::Graph workflow-account-release-recovery acceptance BP-BLUEPRINT-0491-AC-001 fails the acceptance when one controlling guard is removed and passes when restored` |
| US-93.6 Cancel with a pending renewal and a lost response conserves money and keeps the tenant | `PRODUCT-D5-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-CANCEL-001` | `BP-SAAS-CANCEL-AC-001` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-acceptance.spec.ts::Graph workflow-account-release-recovery acceptance BP-SAAS-CANCEL-AC-001 conserves exact money on concurrent renewal pending effect and lost response without deleting the tenant` |
| US-93.5 Ambiguous payment, skew, dispute and outage never fabricate settlement or remove minimum rights | `PRODUCT-D5-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-PAST-DUE-001` | `BP-SAAS-PAST-DUE-AC-001` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-acceptance.spec.ts::Graph workflow-account-release-recovery acceptance BP-SAAS-PAST-DUE-AC-001 never fabricates settlement or removes minimum rights on ambiguous payment skew dispute or outage` |
| US-93.7 Reactivation is blocked with an itemized list and rewrites no history | `PRODUCT-D5-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-REACTIVATE-001` | `BP-SAAS-REACTIVATE-AC-001` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-acceptance.spec.ts::Graph workflow-account-release-recovery acceptance BP-SAAS-REACTIVATE-AC-001 blocks reactivation on stale profile or indeterminate effects without rewriting history` |
| US-93.4 Concurrent schedulers and duplicate callbacks create one term and one collection intent | `PRODUCT-D5-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-RENEW-001` | `BP-SAAS-RENEW-AC-001` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-acceptance.spec.ts::Graph workflow-account-release-recovery acceptance BP-SAAS-RENEW-AC-001 creates at most one term and one reconcilable collection intent under concurrent renewals` |

---

## Agent implementation request

Copy when asking an implementation agent to build this feature (`@` this file):

```text
Implement Feature 93 from @features/feature-93-workflow-account-release-recovery.md on branch `feature/93-workflow-account-release-recovery` (branch from current `dev`; PR to `dev` only).

Work graph tasks PRODUCT-D2..D5-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY in order. For each, make every anchor in the Test Coverage Map and in features/anchors/BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY.json real: write the failing test first at the named path and full name, watch it fail, then implement, then watch it pass. Never edit a generated file by hand (Supabase types/client, supabase/config.toml, generated OpenAPI clients); regenerate through the pinned scripts (`cd backend && npm run swagger:export`) and review the whole diff.
Respect CLAUDE.md: tenant plus school/resource predicates in every backend query (Prisma bypasses RLS), validated class-validator DTOs on every endpoint, pages of at most 100, MUI v7 only on web, Flutter Material 3/Cupertino native only, no direct Supabase business-data calls from any client, no queued arbitrary HTTP mutations, god-file caps (service <= 200 lines, controller <= 150, portal src <= 300; extract helpers).
Run the canonical backend verification (`docker info` first, then `node scripts/canonical-backend-verification.mjs run` and `check`) and the relevant portal/Flutter suites before claiming anything is fixed. Record the round in scripts/masterpiece/state.json with spec_clauses.
Do not implement behaviour not in this spec. A choice marked OPEN in Blueprint Reconciliation stays unimplemented (the operation stays absent or denied at the server) until its decision id is DECIDED.
```

**Reference updates for this feature** (existing reference homes only; there is no `features/reference/` directory and the series does not create one, cross-spec convention in `features/README.md`): `docs/architecture/RBAC.md` (operator vs school capabilities), `docs/architecture/ROUTE_CLASSIFICATION.md` (`/platform/*` routes) and `docs/architecture/specs/API_DESIGN_SPEC.md` (only if the contract rules change), `backend/openapi.json` and the generated TypeScript/Dart projections (regenerated through the pinned scripts, never hand-edited) (subscription, platform, release routes and error codes), `docs/database-schema.md` (terms, intents, policies, cancellations, reactivations), the behaviour rules kept in this file (past-due and money-conservation rules, release-control denials).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY`: `backend/src/subscriptions/workflow-account-release-recovery.controller.ts`, `backend/src/subscriptions/workflow-account-release-recovery.helper.ts`, `backend/src/subscriptions/dto/workflow-account-release-recovery.dto.ts`
- `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY`: `apps/flutter/lib/features/auth/screens/release_gated_controls.dart`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map and `features/anchors/BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY.json` implemented and passing in its canonical check (JEST via the canonical backend verification; VITEST/PLAYWRIGHT/DART as named)
- [ ] Backend, portal and native work implemented per this spec (every **FR-00N** satisfied); success criteria **SC-00N** met
- [ ] migrations applied and reversible (`supabase/migrations/YYYYMMDDHHMMSS_description.sql`, RLS enabled, `tenant_id` on tenant-scoped tables); OpenAPI (`backend/openapi.json`) and generated TypeScript/Dart clients regenerated and freshness-checked
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong resource, stale or revoked authority, role-label-only claim)
- [ ] UX states (loading, empty, error, offline or online-only, denied, conflict, stale) and accessibility (WCAG 2.2 AA) verified for every enabled screen; list pages capped at 100 rows
- [ ] each mutation of the listed transitions proven by the mutation drill: remove one controlling guard, watch the named anchor fail, restore, watch it pass
- [ ] docs and living reference updated (API, data model, behaviour) in the same PR
- [ ] graph product completion recorded for D2..D5; release-profile status updated (see Release Status); no release claim made beyond that status
- [ ] guard inventory and mutation records committed; every inventoried guard flips its anchor fail then pass; zero survivors
- [ ] route inventory test proves no prototype subscription/account/release handler is reachable in a production-like runtime outside the active profile
- [ ] money-conservation property test (renew/cancel/refund-request/dispute interleavings) passes with exact decimals

---

## Out of Scope

- Tenant provisioning, activation, archive, cancel and delete of the tenant itself (BPA-TENANCY-LIFECYCLE; `BP-TENANT-*`, `BP-SAAS-ACTIVATE-001`, `BP-SAAS-CATALOG-001`, `BP-SAAS-TRIAL-001`, `BP-SAAS-SUSPEND-001`).
- Payment provider integration, callbacks, refunds, chargebacks and reconciliation workers (BPB-PROVIDER-MONEY-MESSAGES-IDENTITY, BPB-PROVIDER-WEBHOOK-DELIVERY, BPA-FINANCE-COLLECTION).
- Account/principal status, identity link/unlink, contact change, device/session inventory, multi-tenant selection, minor/adult transition (BPA-IDENTITY-RELATIONSHIPS, BPA-SESSION-CUSTODY, BPA-AUTH-CEREMONIES, BPA-WEB-NATIVE-CREDENTIALS).
- Signed release manifest, boot policy, key custody and rollback (ADR-007; BPB-API-AUTHORITY / CANONICAL-CONTROLS and the release-authority lane).
- Public pricing, plan catalogue and trial design (`BP-SAAS-CATALOG-001`, `BP-SAAS-TRIAL-001`; OWNER-COMMERCIAL-001 forbids public prices in release 1).
- Transition contract mechanics: [feature-94](feature-94-workflow-contract.md). Lease/schedule mechanics for lifecycle triggers: [feature-95](feature-95-workflow-files-offline-jobs.md). Invitations and enrolment: [feature-96](feature-96-workflow-identity-enrolment.md).

---

## Release Status

- FIRST_SCHOOL_PORTAL_V1: `BP-SAAS-RENEW-001`, `BP-SAAS-PAST-DUE-001`, `BP-SAAS-CANCEL-001`, `BP-SAAS-REACTIVATE-001` are list C (disabled, absent from the build, denied at the server); `BP-SAAS-ACTIVATE-001` (list A #3) and `BP-TENANT-RESTRICT-001` (list A #2) carry the controlled-release lifecycle. The control rows 0487/0488/0491 are enforced and cited as evidence for `BP-RELEASE-AC-001`.
- Waiting on owner decisions: commercial model and lifecycle policy values (proposed OWNER-SAAS-LIFECYCLE-001), provider selection (OWNER-PROVIDER-001 deferral), ADR-007 acceptance and LB-10 trust decisions, PROFILE-R1/R2 receipts, LB-06-F12 exit/data-return increment.
- Post-launch: paid renewals, provider-backed collection, self-serve cancellation/reactivation, multi-tenant accounts.

**Global-criterion applicability (BP-GLOBAL-AC-013).** Register cells read on 2026-10-09 from `PRODUCT_REQUIREMENT_REGISTER.csv`: `BP-BLUEPRINT-0487-001`, `BP-BLUEPRINT-0488-001`, `BP-BLUEPRINT-0491-001` (FULL_SCOPE_PROPOSAL_UNAPPROVED): PENDING cells BP-GLOBAL-AC-001, 002, 003, 004, 005, 006, 007, 008, 009, 010, 011, 012; `BP-SAAS-CANCEL-001`, `BP-SAAS-PAST-DUE-001`, `BP-SAAS-REACTIVATE-001`, `BP-SAAS-RENEW-001` (PILOT_TEMPLATE_UNAPPROVED): PENDING cells BP-GLOBAL-AC-005. A `PENDING` cell blocks activation of its row in any profile. Before a profile may enable a row of this feature, every PENDING cell of that row MUST be resolved to `APPLIES` with the evidence named in this spec or to `N/A:<decision-receipt-ref>` (for example an RG-* receipt group of OWNER_DECISIONS_2026-10-07, effective only once TRUST-R2 has landed); a bare `N/A`, a family-level inheritance or an omitted cell is not acceptable. This spec does not resolve any cell; the register changes only through the governed rebind.

**Activation blockers from the register (generated).** 7 of the 7 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only together with the evidence, owner actions and observation window below; repository work alone ends at VERIFIED / CODE-CONVERGED and is reported as FIXED-NOT-LIVE where an owner action remains. This section claims nothing is implemented, enabled, lawful or healthy today.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**

- FRs cite the PRODUCT_SPEC requirement ids `BP-BLUEPRINT-0487-001`, `0488-001`, `0491-001`, `BP-SAAS-RENEW-001`, `BP-SAAS-PAST-DUE-001`, `BP-SAAS-CANCEL-001`, `BP-SAAS-REACTIVATE-001`; Gherkin scenarios cite acceptance ids; Blueprint span BLUEPRINT.md 3929-3976 and its candidates are listed in Blueprint Reconciliation.
- Current-state deltas (clock-only past-due, day-threshold auto-suspend, single-row subscription, prototype routes) were read from `subscription-lifecycle.service.ts`, `dunning-ladder.ts`, `schema.prisma` and the controllers on 2026-10-09.
- Scope claims (rows disabled in list C; manual no-charge agreement; entitlement expiry 2027-06-30) come from FIRST_SCHOOL_PORTAL_V1 and OWNER_DECISIONS_2026-10-07.md (OWNER-COMMERCIAL-001, LB-06-F05).

**Evidence that would prove the specification wrong (falsifiers):**

- A real school or provider flow needs a state the contracts do not allow (for example partial-term cancellation with proration) - the aggregate states or term model would be wrong.
- A guard that the mutation drill does not cover is found to be controlling (a surviving untested guard) - the inventory derivation from the contract is incomplete.
- An independent reviewer reaches an account, link or release operation through a SaaS family label, plan string or flag in a production-like runtime.
- Counsel rules that the minimum-rights set during past-due is wrong for the jurisdiction (LB-08).

### 2. Implementation conformance

Trace per requirement (approved outcome -> reviewed requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement | Acceptance criterion | Decision record | Implementation boundary | Independent evidence (D5 anchor) | Production signal | Recovery / containment |
|-------------|----------------------|-----------------|-------------------------|----------------------------------|-------------------|------------------------|
| `BP-BLUEPRINT-0487-001` | `BP-BLUEPRINT-0487-AC-001` | `DECISION::BP-BLUEPRINT-0487-001` | `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` / `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-acceptance.spec.ts::Graph workflow-account-release-recovery acceptance BP-BLUEPRINT-0487-AC-001 denies account link and release operations activated through a SaaS family label` | `subscription_transition_total`, `collection_intent_indeterminate_open`, `release_operation_denied_total`, `guard_mutation_survivors_total` = 0 | tenant restriction; append-only corrective fact; reconcile intent by `effect_id` |
| `BP-BLUEPRINT-0488-001` | `BP-BLUEPRINT-0488-AC-001` | `DECISION::BP-BLUEPRINT-0488-001` | `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` / `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-acceptance.spec.ts::Graph workflow-account-release-recovery acceptance BP-BLUEPRINT-0488-AC-001 keeps a directly invoked prototype handler denied despite module presence` | `subscription_transition_total`, `collection_intent_indeterminate_open`, `release_operation_denied_total`, `guard_mutation_survivors_total` = 0 | tenant restriction; append-only corrective fact; reconcile intent by `effect_id` |
| `BP-BLUEPRINT-0491-001` | `BP-BLUEPRINT-0491-AC-001` | `DECISION::BP-BLUEPRINT-0491-001` | `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` / `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-acceptance.spec.ts::Graph workflow-account-release-recovery acceptance BP-BLUEPRINT-0491-AC-001 fails the acceptance when one controlling guard is removed and passes when restored` | `subscription_transition_total`, `collection_intent_indeterminate_open`, `release_operation_denied_total`, `guard_mutation_survivors_total` = 0 | tenant restriction; append-only corrective fact; reconcile intent by `effect_id` |
| `BP-SAAS-CANCEL-001` | `BP-SAAS-CANCEL-AC-001` | `DECISION::BP-SAAS-CANCEL-001` | `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` / `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-acceptance.spec.ts::Graph workflow-account-release-recovery acceptance BP-SAAS-CANCEL-AC-001 conserves exact money on concurrent renewal pending effect and lost response without deleting the tenant` | `subscription_transition_total`, `collection_intent_indeterminate_open`, `release_operation_denied_total`, `guard_mutation_survivors_total` = 0 | tenant restriction; append-only corrective fact; reconcile intent by `effect_id` |
| `BP-SAAS-PAST-DUE-001` | `BP-SAAS-PAST-DUE-AC-001` | `DECISION::BP-SAAS-PAST-DUE-001` | `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` / `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-acceptance.spec.ts::Graph workflow-account-release-recovery acceptance BP-SAAS-PAST-DUE-AC-001 never fabricates settlement or removes minimum rights on ambiguous payment skew dispute or outage` | `subscription_transition_total`, `collection_intent_indeterminate_open`, `release_operation_denied_total`, `guard_mutation_survivors_total` = 0 | tenant restriction; append-only corrective fact; reconcile intent by `effect_id` |
| `BP-SAAS-REACTIVATE-001` | `BP-SAAS-REACTIVATE-AC-001` | `DECISION::BP-SAAS-REACTIVATE-001` | `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` / `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-acceptance.spec.ts::Graph workflow-account-release-recovery acceptance BP-SAAS-REACTIVATE-AC-001 blocks reactivation on stale profile or indeterminate effects without rewriting history` | `subscription_transition_total`, `collection_intent_indeterminate_open`, `release_operation_denied_total`, `guard_mutation_survivors_total` = 0 | tenant restriction; append-only corrective fact; reconcile intent by `effect_id` |
| `BP-SAAS-RENEW-001` | `BP-SAAS-RENEW-AC-001` | `DECISION::BP-SAAS-RENEW-001` | `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` / `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `JEST-CASE backend/src/common/graph-workflow-account-release-recovery-acceptance.spec.ts::Graph workflow-account-release-recovery acceptance BP-SAAS-RENEW-AC-001 creates at most one term and one reconcilable collection intent under concurrent renewals` | `subscription_transition_total`, `collection_intent_indeterminate_open`, `release_operation_denied_total`, `guard_mutation_survivors_total` = 0 | tenant restriction; append-only corrective fact; reconcile intent by `effect_id` |

**Detect, contain, reverse:** detect via the signals above and the route-inventory test; contain by tenant restriction or removing an operation from the active profile (server-side only); reverse by appending corrective money facts (never rewriting), restoring a guard from the mutation record, and rolling back lifecycle logic to report-only mode.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2-D5 code and migrations written on `feature/93-workflow-account-release-recovery`; every anchor exists at its named path and full name |
| VERIFIED | all anchors green on the exact tree under the canonical backend battery (and portal/Flutter suites where named); mutation drills recorded; coverage gate unchanged |
| CODE-CONVERGED | the content-addressed zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (`MASTERPIECE_WORKFLOW.md`); learning may change the contract only before the zero anchor |
| RELEASE-READY | the exact artifact, expand-only migrations, guard inventory with zero mutation survivors, route-inventory evidence, recovery rehearsal (ambiguous payment, outage) and security negatives are ready; the SaaS lifecycle rows themselves remain disabled for the controlled release |
| PRODUCTION-COMPLETE | for the controlled release: the control rows (0487/0488/0491) hold in production (503/denials observed on probes, zero reachable prototype handler) through the observation window; the SaaS lifecycle behaviour is production-complete only in a later paid profile |

**FIXED-NOT-LIVE rule:** any item below that needs an owner or provider action is listed with its owner and is never reported as deployed or closed until that action is evidenced:

- Approve or revise the exact atomic SaaS, account and release-control contracts and the lifecycle policy values - owner: accountable product owner (proposed OWNER-SAAS-LIFECYCLE-001).
- Name payment providers and sign the provider/legal evidence needed before any collection - owner: owner (OWNER-PROVIDER-001 successor).
- Accept ADR-007 and complete the LB-10 trust decisions and receipts - owner: accountable owner.
- Decide the exit/data-return mechanism for past-due and cancellation (LB-06-F12 increment) - owner: owner + counsel.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## PROVISIONAL 2026-12-29: subscription policy writer (J201)

- **FR-015** (PROVISIONAL, refines FR-009): A platform operator with second factor MAY draft a subscription policy (platform default or one tenant); a second operator publishes it as the next version, effective after the latest one. Versions are never edited; a change or an end is a superseding version. Lists hold 100 at most.
