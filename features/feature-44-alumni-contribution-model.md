# Feature: Alumni Contribution Model

**Feature ID:** 44
**BrightPath feature:** BPB-ALUMNI-CONTRIBUTION-MODEL
**Branch pattern:** `feature/44-alumni-contribution-model`
**Status:** Draft
**Created:** 2026-10-09
**Input:** An alumnus can offer money, goods or service to the school, and the platform keeps those three lifecycles apart: money is only what the finance ledger settled, goods are only what a school actor accepted and valued, service is only what was evidenced as performed, and none of them is ever inferred from an offer.
**Graph tasks:** PRODUCT-D1-BPB-ALUMNI-CONTRIBUTION-MODEL (spec) · PRODUCT-D2..D5-BPB-ALUMNI-CONTRIBUTION-MODEL (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): BPB-ALUMNI-PROFILE-CONSENT (alumni identity, purpose grants and the current principal-to-alumnus relationship); the finance settlement and allocation operations BP-FIN-MANUAL-SETTLEMENT-001 and BP-PAYMENT-ALLOCATE-001 (graph features BPA-FINANCE-ADJUSTMENTS and BPA-FINANCE-COLLECTION); BPA-TENANT-ISOLATION (tenant plus leaf-school predicates). Sibling alumni features: BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION (restricted-fund allocation and non-financial acceptance workflow), BPB-ALUMNI-DIRECTORY-MENTORSHIP (mentorship engagement records).
**Related:** PRODUCT_SPEC requirements BP-BLUEPRINT-0695-001 to BP-BLUEPRINT-0699-001 (BLUEPRINT.md section 24.2 `alumni_contributions` and section 24.3 Contribution Workflow, candidates BP-CAND-0695 to BP-CAND-0699); ADR-005, ADR-006, ADR-007; owner decisions LB-04, LB-05, LB-07-FINANCE, LB-06-F19, OWNER-PROVIDER-001, LB-08; release profile FIRST_SCHOOL_PORTAL_V1 (all alumni rows are outside list A).

---

## User Stories

### US-44.1: Keep money, goods and service lifecycles separate
**As a** school finance or alumni-programme administrator  
**I want to** record a promised service or an in-kind offer without it ever counting as a completed contribution, and to see offer, receipt, acceptance, allocation and service-completion as separate dated events  
**So that** reports never claim settled money, accepted custody or performed service that nobody evidenced

**Priority:** P1  
**Independent test:** Create a service offer; the contribution index shows it as OFFERED with no completion, no monetary figure and no custody; no common "completed" status exists to be set.  
**Acceptance scenarios:** see ### US-44.1 under Acceptance Criteria

### US-44.2: One scoped contribution family per record
**As a** alumni-programme administrator  
**I want to** each contribution record to reference exactly one finance, in-kind or engagement aggregate and a current contributor relationship  
**So that** an ambiguous or stale-relationship record is rejected instead of silently merging lifecycles

**Priority:** P1  
**Independent test:** POST a contribution carrying both a finance settlement reference and a mentorship reference; the API returns 422 and writes nothing.  
**Acceptance scenarios:** see ### US-44.2 under Acceptance Criteria

### US-44.3: Monetary contributions come only from the finance ledger
**As a** finance approver  
**I want to** a donation to count as received money, and to produce a receipt, only when it resolves to an exact finance settlement or allocation of the same currency  
**So that** a typed amount can never inflate donation totals or issue a receipt

**Priority:** P1  
**Independent test:** Submit a donation with an amount but no settlement reference; donation totals are unchanged and no receipt number is issued; the claim is reported as unproved.  
**Acceptance scenarios:** see ### US-44.3 under Acceptance Criteria

### US-44.4: In-kind value and tax treatment need their own authority
**As a** school administrator accepting goods  
**I want to** record one versioned in-kind acceptance under the approved valuation policy and a separately evidenced completion  
**So that** an estimated value or a tax-deductible flag cannot stand in for accepted custody or a tax authority decision

**Priority:** P2  
**Independent test:** Send `tax_deductible: true` with an in-kind offer; the field is rejected as unknown, and acceptance without an approved valuation policy is refused.  
**Acceptance scenarios:** see ### US-44.4 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0695-001): The contribution model MUST keep three independent lifecycles (finance contribution, in-kind contribution, engagement contribution), each with its own state machine, versioned transitions, actor and authoritative instant. No shared "completed" or "received" status column may exist across families, and an offered service or in-kind item MUST NOT be projected as monetary settlement or as accepted custody. *Verified by:* BP-BLUEPRINT-0695-AC-001.
- **FR-002** (BP-BLUEPRINT-0695-001): The existing single-table shape (`alumni_contributions.status` defaulting to `received`, free-text `contribution_type`) MUST be replaced by a family discriminator plus family aggregates, with a migration that maps legacy rows to explicit `LEGACY_UNVERIFIED` state rather than to settled money. *Verified by:* BP-BLUEPRINT-0695-AC-001.
- **FR-003** (BP-BLUEPRINT-0696-001): Every contribution record MUST carry exactly one contribution-family reference (database CHECK that exactly one of the finance, in-kind and engagement references is non-null) and MUST bind tenant, leaf school (organization) and the current principal-to-alumnus relationship version at request and at every transition. *Verified by:* BP-BLUEPRINT-0696-AC-001.
- **FR-004** (BP-BLUEPRINT-0696-001): A request that supplies two family references, none, or a relationship version that is stale, withdrawn or belongs to another alumnus MUST be refused with a stable error code before any write, and the refusal MUST be audited without echoing protected identifiers. *Verified by:* BP-BLUEPRINT-0696-AC-001.
- **FR-005** (BP-BLUEPRINT-0697-001): A monetary contribution MUST be derived from an exact finance settlement or allocation record (manual cash/bank under BP-FIN-MANUAL-SETTLEMENT-001 in the first release; provider settlement only under a later profile). The alumni API MUST NOT accept a free-typed amount as received money. *Verified by:* BP-BLUEPRINT-0697-AC-001.
- **FR-006** (BP-BLUEPRINT-0697-001): Reported contribution currency, restricted allocation, recurring mandate and correction/refund references MUST resolve to the same authentic exact-money ledger and the same currency. A missing or incompatible reference leaves the claim unproved: it cannot raise donation totals, cannot create received money and cannot issue a receipt. *Verified by:* BP-BLUEPRINT-0697-AC-001.
- **FR-007** (BP-BLUEPRINT-0698-001): The projection MUST retain family-specific authoritative events distinctly: offer instant, receipt instant, acceptance instant, allocation instant and service-completion instant, each with the school-local value, timezone/calendar version and source. The offer instant MUST NOT be used as the accepted or completed time. *Verified by:* BP-BLUEPRINT-0698-AC-001.
- **FR-008** (BP-BLUEPRINT-0699-001): In-kind acceptance MUST be one versioned record created under an approved valuation/acceptance policy by a conflict-checked actor with the exact contribution capability, with independently evidenced completion and the actual custody outcome retained on correction. *Verified by:* BP-BLUEPRINT-0699-AC-001.
- **FR-009** (BP-BLUEPRINT-0699-001): No Boolean (such as `tax_deductible` or `tax_receipt_issued`) MAY assert tax treatment. Tax treatment is output of a separately approved valuation/tax authority; BrightPath computes no tax (LB-07-FINANCE). An offer, an estimated value or a flag MUST NOT establish tax treatment. *Verified by:* BP-BLUEPRINT-0699-AC-001.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0695-001`, `BP-BLUEPRINT-0696-001`, `BP-BLUEPRINT-0697-001`, `BP-BLUEPRINT-0699-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0698-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The alumni capability is not part of FIRST_SCHOOL_PORTAL_V1: every alumni row is in the FULL_SCOPE_PROPOSAL_UNAPPROVED set and the first cohort is staff-only (LB-04), so this feature produces specification, contracts and tests now and no reachable production success path.
- Feature BPB-ALUMNI-PROFILE-CONSENT supplies the alumni identity, purpose grants (fundraising is an independent, revocable grant) and the current principal-to-alumnus relationship version consumed here.
- Money authority is the finance ledger. In the first release only manual cash and bank settlement exists (OWNER-PROVIDER-001, LB-07-FINANCE); M-Pesa, MTN, Airtel, Stripe and international wire are disabled provider candidates and no claim of them is made.
- Restricted-purpose fund allocation (BP-BLUEPRINT-0710-FUND-ALLOCATE-001) and the non-financial acceptance/scheduling workflow (BP-BLUEPRINT-0711-001) belong to BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION; this feature only defines the family reference and lifecycle boundaries they plug into.
- Tax, valuation and receipt-form rules are jurisdiction values supplied by counsel and the school (LB-08, LB-07-FINANCE); none is invented here.

## Edge Cases

- A contribution references a settlement of one currency while the allocation is in another: refuse as incompatible; claim stays unproved.
- The finance settlement is later reversed or refunded: the alumni projection follows the corrected ledger state; the original contribution record is retained, never edited.
- The alumnus relationship is withdrawn between request and acceptance: the transition is refused as stale and the offer remains OFFERED.
- Two administrators accept the same in-kind offer concurrently: compare-and-swap on the offer version yields one acceptance and one 409 conflict.
- A lost response after acceptance: replay with the same intent_id returns the original acceptance, never a second custody record.
- Legacy rows with a typed amount and no settlement: reported as LEGACY_UNVERIFIED, excluded from received-money totals and receipts.
- A contribution in a leaf school other than the caller's: 404 (existence not disclosed), never 403.
- Service offer whose session is missed: remains accepted/scheduled-but-incomplete; it never becomes a completed contribution without independent evidence.

## Success Criteria

- **SC-001**: Every Gherkin scenario in this file has at least one named automated anchor in `features/anchors/BPB-ALUMNI-CONTRIBUTION-MODEL.json`, and `check_specs.py` exits 0 for this feature.
- **SC-002**: Zero contribution rows in the migrated schema carry more or fewer than one family reference (CHECK constraint proof plus a migration dry-run count of violating legacy rows reported, not silently coerced).
- **SC-003**: Donation totals in every alumni report equal the sum of exact-money settlement/allocation references for the requested scope; a seeded typed-amount canary changes no total in any report path.
- **SC-004**: No API response, report or export contains a tax-deductibility assertion or a receipt number that is not issued by the finance receipt operation; the grep gate for `tax_deductible` in alumni DTOs and responses finds none.
- **SC-005**: Cross-tenant and cross-leaf probes (two tenants, two sibling leaves) return 404 on every contribution read and transition.
- **SC-006**: The production signals contribution_family_invalid, finance_reference_unreconciled and valuation_review_age are emitted by a seeded negative case in the acceptance suite.

---

## Data Ownership & Isolation

Every contribution record, family aggregate and version is tenant-scoped and leaf-school-scoped (ADR-006): `tenant_id` and the leaf `organization_id` are required, server-derived and predicated on every read and write. The backend uses Prisma as `service_role`, which bypasses RLS, so RLS is independent defence and never repairs an unscoped query.

| Rule | Requirement |
|------|-------------|
| **Read scope** | A caller sees contribution records only for the tenant and leaf schools in its current authorization; a missing or malformed scope is denial, never a wildcard. |
| **Capability** | Reading, offering, accepting, valuing, allocating and acknowledging each require their own operation capability; the role labels `ADMIN` and `PRINCIPAL` used by today's controllers do not create authority (CLAUDE.md rule 10). |
| **Contributor relationship** | A contributor acts only through the current principal-to-alumnus relationship version; a stale relationship denies the transition. |
| **Money authority** | Only finance settlement/allocation operations move money; alumni operations hold references, never balances. |
| **Cross-object access** | Another tenant's or another leaf's record returns 404; denials are logged with opaque ids only. |
| **Delegation ceiling** | A grantor cannot delegate a contribution capability it does not hold; acceptance of an in-kind offer requires a conflict check against the offering alumnus (no self-acceptance). |

---

## Key Entities

- **AlumniContribution** (index): tenant, leaf school, alumni profile, relationship version, family discriminator and exactly one family reference.
- **FinanceContribution** (reference): points to one exact finance settlement and optionally one restricted-purpose allocation, with currency; carries no balance of its own.
- **InKindContribution** and **InKindContributionVersion**: offer, versioned acceptance under a valuation policy, completion evidence and custody outcome.
- **EngagementContribution**: mentorship or guest-service offer, acceptance, scheduling and independently evidenced completion.
- **ValuationPolicyVersion**: the approved in-kind valuation/acceptance policy (value supplied by the school and counsel, never by BrightPath).
- **ContributionTransition**: append-only provenance (actor, authority, operation id, intent id, instant, reason).

---

## API Requirements

All operations are NestJS operations with class-validator DTOs, Swagger decorators and generated TypeScript and Dart projections. They are classified into the operation catalogue; none is ENABLED in FIRST_SCHOOL_PORTAL_V1, so production answers 503/denied until a profile admits them.

| Method | Path | Purpose | Idempotency | Authorization predicate |
|--------|------|---------|-------------|-------------------------|
| `GET` | `/alumni/contributions` | Keyset-paged index (limit <= 100, default 25) filtered by family, state, alumnus, school-local period | n/a | tenant + leaf + `alumni.contribution.read` |
| `GET` | `/alumni/contributions/{id}` | One record with family-specific state and distinct event instants | n/a | tenant + leaf + record scope |
| `POST` | `/alumni/{alumniId}/contributions/offers` | Record a service or in-kind offer (no money field accepted) | `Idempotency-Key` + `intent_id` | current relationship version + `alumni.contribution.offer` |
| `POST` | `/alumni/contributions/{id}/accept` | Version an acceptance under the valuation policy (in-kind) or offer acceptance (engagement) | `intent_id`; CAS on `expected_version` | conflict-checked actor + `alumni.contribution.accept` |
| `POST` | `/alumni/contributions/{id}/complete` | Attach independent completion evidence | `intent_id`; CAS | `alumni.contribution.complete` |
| `POST` | `/alumni/contributions/finance-links` | Link a finance contribution to one settlement/allocation reference | `intent_id` | `alumni.contribution.link-finance` + finance read on the settlement |
| `POST` | `/alumni/contributions/{id}/corrections` | Append a linked correction (original retained) | `intent_id` | `alumni.contribution.correct` + reason |

Request DTOs forbid unknown properties (`forbidNonWhitelisted`): `amount`, `tax_deductible`, `tax_receipt_issued`, `status` and `receipt_*` are not accepted on alumni offer endpoints. Error responses use the platform error contract: 400 validation, 401, 403 (in-scope caller lacking the operation capability; the record's existence is already known to that caller), 404 (cross-tenant or cross-leaf, existence not disclosed), 409 (stale `expected_version`, stale relationship version or duplicate active transition), 422 (ambiguous family reference or incompatible currency), 429 (throttled, with `Retry-After`), 503 (operation not admitted by the release profile, from `ReleaseAdmissionGuard`). Writes carry their own abuse model (SECURITY_SPEC 1.2): offer, accept, complete, link and correct declare a named throttle keyed on the verified principal plus tenant, counters in the shared `PostgresThrottlerStorage`, fail-closed when the counter store is unavailable; provisional planning values until the enabling profile records its measurement: 20 writes per minute per principal and 300 per hour per tenant; reads use the global provisional throttlers; a replayed `intent_id` with different effect-defining content is a 409 conflict, never success. Existing routes (`POST /alumni/:alumniId/contributions`, `GET /alumni/donations`, `POST /alumni/donations/:donationId/thank-you`) are deprecated behind the release guard and re-pointed to the new operations.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7, `apps/portal/src/pages/alumni/`), staff roles only; nothing is routable unless the operation is admitted for the principal and profile.

- **Contributions list** (`AlumniDonations`): server-paged table with family tabs (Money, Goods, Service). Money rows show currency-qualified exact amounts and a "from settlement REF" link; goods and service rows show their own state chips (Offered, Accepted, Scheduled, Completed, Declined). No combined "Completed" column. States: loading (skeleton), empty (truthful cause and next authorized action), error (load failure is not empty), denied (no capability: action absent, not disabled-with-hint), offline (explicit "connection needed", nothing saved locally), stale (last confirmed time), indeterminate (status/reconcile action, no repeat button).
- **Offer / accept dialogs** (`AlumniDialogs`): the offer form has no amount field; the accept dialog shows the valuation policy version and requires evidence references; a conflict banner shows both versions on 409.
- **Unproved money claim**: a legacy typed amount renders as "Unverified (no settlement)" with a link to attach a settlement; it contributes nothing to totals.
- **Accessibility**: WCAG 2.2 AA, 48 px targets, status as text plus icon (never colour alone), focus returns to the triggering row after dialogs, live-region announcements for conflict and success, long names and multi-part currency formats without clipping.
- **Native Flutter**: no alumni contribution screen is specified for the first release; any later native journey needs its own wireframes and profile row.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migration `supabase/migrations/YYYYMMDDHHMMSS_alumni_contribution_families.sql` (name per CLAUDE.md rule 5; reversible; RLS enabled on every new table; `tenant_id` and leaf `organization_id` on every row).

| Table | Key columns | Constraints |
|-------|-------------|-------------|
| `alumni_contributions` (rebuilt as index) | `id`, `tenant_id`, `organization_id`, `alumni_profile_id`, `relationship_version_id`, `family` (`FINANCE`/`IN_KIND`/`ENGAGEMENT`), `finance_contribution_id`, `in_kind_contribution_id`, `engagement_contribution_id`, `description`, `created_at` | CHECK `num_nonnulls(finance_contribution_id, in_kind_contribution_id, engagement_contribution_id) = 1` and family matches the non-null column; composite FKs enforce same tenant and leaf |
| `alumni_finance_contributions` | `settlement_id`, `allocation_id` (nullable), `currency` (char 3), `mandate_id` (nullable) | FK to the finance settlement; currency must equal the settlement currency; no amount column |
| `alumni_in_kind_contributions` and `_versions` | `offer_version`, `state`, `valuation_policy_version_id`, `accepted_value_minor` + `currency` (nullable until accepted), `custody_outcome`, `accepted_by`, `accepted_at` | append-only versions; unique (`in_kind_contribution_id`, `version`); no tax column |
| `alumni_engagement_contributions` | `kind` (`MENTORSHIP`/`GUEST_SERVICE`), `state`, `scheduled_at`, `completion_evidence_ref` | completion requires evidence reference |
| `alumni_contribution_transitions` | `contribution_id`, `from_state`, `to_state`, `actor_id`, `intent_id`, `occurred_at`, `reason` | append-only; unique (`contribution_id`, `intent_id`) |

Legacy columns `amount`, `tax_deductible`, `tax_receipt_issued`, `receipt_issued`, `status = received`, `public_acknowledgment` default `true` and `anonymous` are retired by the migration: data is moved to `LEGACY_UNVERIFIED` rows with the original values preserved in a quarantined archive table and excluded from every total. Date columns that are `@db.Date` stay school-local dates; instants use `timestamptz` from the server clock. Money is stored as exact minor units plus currency (`@db.Decimal` serializes to a JSON string, so DTOs use the exact-money string type).

---

## Security, Privacy & Offline

**Threats.** Inflated or fabricated donations (typed amount), receipt forgery, ambiguous-family confusion, cross-tenant or cross-leaf reads, tax-claim misuse, unwanted solicitation inferred from donation history, replayed offers creating duplicate custody, and over-broad exports.

**PII and data classes.** Alumni identity and contribution description are personal data; donor-visible fields are minimized. Donation history never implies willingness to be solicited (purpose grants are independent). `public_acknowledgment` and `anonymous` flags become explicit recipient-purpose choices owned by BPB-ALUMNI-PROFILE-CONSENT; the current default `true` is a defect to remove.

**Audit and signals.** Every offer, acceptance, completion, link and correction writes an audit fact in the same transaction. Required redacted signals: `contribution_family_invalid`, `finance_reference_unreconciled`, `valuation_review_age`. Recovery: retain the original offer, reconcile the distinct ledger/custody/service evidence, and issue approved acceptance or correction rather than overwriting status.

**Offline.** Online-only. Contribution, payment, acceptance and acknowledgment effects require current server authorization (BLUEPRINT.md section 24 offline boundary); the portal offline queue is disabled for the first profile (LB-18) and no contribution write is cached or replayed. A lost response is recovered by replaying the same `intent_id`. No file attachments or exports in release 1 (OWNER-FILE-001, OWNER-EXPORT-001).

**Abuse controls.** Throttle offer, accept, complete, link and correct per principal and tenant (values in API Requirements); reject unknown fields; bound description (2000), reason and evidence-reference lengths; log denials without protected identifiers.

---

## Non-Functional Requirements

- **Performance.** No numeric latency, launch or data budget is approved yet (UX_SPEC section 9; OWNER-UX-001 Q1): thresholds are frozen from measurement, not from this draft. Measurement targets are the named low-end Android phone (Android Go class, at most 3 GB RAM, bought by 2026-11-06) over a profile no better than Lighthouse Slow 4G (about 1.6 Mbps, 150 ms round trip), and current Chrome/Edge on Windows 10/11 laptops. Until frozen, each acceptance run records the measured p95 of its operations as evidence; list endpoints are keyset paginated at 100 rows or fewer.
- **Scale.** Capacity-planning limits of the first profile are 1 tenant, 1 school, up to 1,500 enrolments and 150 staff accounts (FIRST_SCHOOL_PORTAL_V1 section 9); designs must not preclude group tenants with several sibling leaf schools (ADR-006) or the 54-country reach objective, and isolation is proved with two tenants and two sibling leaves.
- **Availability and RPO/RTO.** Online-only portal; the recovery point is every acknowledged server commit; unsaved device input is lost and the UI says so. This feature claims no RPO/RTO figure of its own and inherits the platform backup and restore evidence (LB-32).
- **Localisation.** English-only UI in release 1; school-local dates use the configured IANA timezone and calendar semantics (BP-GLOBAL-AC-006); money is exact minor units with an explicit currency; long, multi-part and non-Western names must not corrupt identity (UX-LOCALE-AC-001).
- **Accessibility.** WCAG 2.2 AA on every enabled screen, 48 x 48 px minimum targets, keyboard and screen-reader operability, state never conveyed by colour alone (BP-GLOBAL-AC-008).
- **Retention.** Retention periods are legal values supplied by counsel (LB-08); this specification fixes no period.
- **Feature-specific.** Contribution index pages and the donation totals report are read from ledger references with a scope-bounded query (tenant plus leaf, school-local period) and MUST NOT materialize unbounded sets; a report whose completeness cannot be proved says so instead of showing a partial total as complete.
- **Concurrency.** Acceptance and completion use compare-and-swap on `expected_version`; at most one acceptance wins under concurrent attempts.
- **Money.** Exact minor units with ISO currency; no floating point; rounding rules are the finance ledger's, never re-derived in the alumni layer.
- **Retention.** Contribution versions and transitions are append-only evidence; deletion or erasure follows the counsel-set schedule and keeps ledger-required records.

---

## Observability & Operations

- **Logs.** Structured and redacted: requestId, method, route template, status code, duration, release SHA and opaque tenantId/userId only (LB-26). No emails, IPs, tokens, free text, amounts or protected identifiers in log lines, error reports or metric labels; stable error codes replace raw exception text.
- **Audit.** Every protected mutation writes its audit fact in the same transaction (BP-AUDIT-WRITE-001); denial events are logged with opaque identifiers.
- **Telemetry limits.** Product analytics and session replay are off (LB-26); backend error diagnostics only after the seeded-canary scrub test passes; no browser telemetry provider.
- **Alerts and SLO impact.** Alert thresholds are owner values from OPS-ALERTING-001; this feature adds the named signals below to that list and no SLO of its own.
- **Signals.** `contribution_family_invalid`, `finance_reference_unreconciled`, `valuation_review_age` (counter plus age gauge, opaque ids only).
- **Metrics.** Count of contributions by family and state (no donor identity in labels); age of the oldest unreconciled finance link; count of `LEGACY_UNVERIFIED` rows remaining (migration progress).
- **Runbook entries.** (1) Reconcile an unresolved finance link: re-read the settlement, link or mark unproved; (2) correct an in-kind acceptance: append a linked correction; (3) quarantine a suspect legacy row. Support staff act only through catalogued operations with a recorded reason.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation and recovery |
|---------|-----------|------------------------|------------------------------|
| Network loss while recording an offer | request error / no receipt | explicit offline state; nothing saved locally | retry online with the same `intent_id`; server returns the original result |
| Lost response after acceptance | client timeout, server committed | status shows "checking" with a reconcile action, no repeat accept button | replay with `intent_id` returns the committed acceptance (idempotent) |
| Concurrent acceptance by two administrators | CAS mismatch on `expected_version` | 409 with both versions shown | the loser reviews the winner and may append a correction |
| Finance settlement later reversed or refunded | ledger correction event | contribution shows the corrected state and a history link | original record retained; projection follows the ledger |
| Finance reference does not resolve (deleted, wrong tenant, wrong currency) | `finance_reference_unreconciled` | claim shown as unproved, excluded from totals | attach a valid settlement or leave unproved; never create received money |
| Alumnus relationship withdrawn mid-flow | relationship version check | transition refused as stale | offer stays OFFERED; re-verify relationship (BPB-ALUMNI-PROFILE-CONSENT) |
| Access revoked mid-flow | next protected boundary denies | locked state before redirect | no partial write; re-authorize or abandon |
| Partial migration of legacy rows | row-count reconciliation job | none (feature disabled in V1) | resume or roll back; originals preserved in the quarantine archive |
| Provider outage (future settlement providers) | provider health signal | "settlement pending" never "failed" | indeterminate state until reconciled; no second charge |

---

## Rollout, Migration & Feature Flags

- **Release gating.** Every operation of this feature is classified in the operation catalogue and is absent from the ENABLED set of FIRST_SCHOOL_PORTAL_V1 unless the Release Status section says otherwise; an unadmitted operation answers through `ReleaseAdmissionGuard` and has no routable success path, navigation entry, job or deep link (BP-RELEASE-AC-001, ADR-007).
- **Migration order.** Expand (add tables/columns/constraints, RLS on) then backfill then contract, each step reversible; the contract step ships only after a revert-fail-restore-pass mutation proof of the new constraint. Generated OpenAPI, TypeScript and Dart projections are regenerated only through the pinned scripts and the whole diff reviewed.
- **Kill switch and rollback.** A per-capability flag fails closed (off means absent, not hidden); rollback disables the flag, leaves expanded schema in place and replays nothing; no data is deleted by rollback.
- **Profile row.** None of these operations is in list A; they enter a later profile only after BPB-ALUMNI-PROFILE-CONSENT, the finance link operations and the legal matrix (LB-08) are admitted.
- **Order.** (1) add family tables and the CHECK constraint, (2) dual-write nothing: old endpoints are guarded off, (3) backfill legacy rows to `LEGACY_UNVERIFIED` with the archive table, (4) switch portal pages to the new endpoints, (5) drop legacy columns after one release.
- **Import from existing systems.** None assumed; any legacy donation data is imported only as `LEGACY_UNVERIFIED` until a settlement is linked.
- **Flag.** `alumni.contributions.enabled` (server-evaluated from the signed profile, never a client flag).

---

## Dependencies, Risks & Open Questions

- **Upstream.** BPB-ALUMNI-PROFILE-CONSENT (relationship, purpose grants), finance settlement/allocation operations, BPA-TENANT-ISOLATION, the ADR-007 release authority (Proposed; TRUST-R2 not yet signed).
- **Downstream.** BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION (fund allocation, acceptance workflow, thank-you), BPB-ALUMNI-OUTCOMES-INTERNATIONAL (reporting), BPB-ALUMNI-DIRECTORY-MENTORSHIP (engagement records for mentorship).
- **Risks.** (1) Legacy data mis-read as settled money, mitigated by `LEGACY_UNVERIFIED` and the totals exclusion proof; (2) a future provider callback creating a contribution without a human relationship, mitigated by the relationship-version precondition; (3) ambiguous restricted-fund labels, mitigated by the allocation feature selecting no accounting purpose from sample labels.
- **Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (a) Which valuation policy and tax authority apply per school: owner/counsel, LB-08 legal matrix due 2026-11-13 (draft); (b) whether recurring mandates ever ship before a provider profile: owner, post-launch; (c) donor-recognition defaults: owner, with BPB-ALUMNI-PROFILE-CONSENT. (d) OPEN — the write-throttle values in API Requirements are provisional engineering defaults: owner, technical owner with the security owner, due with the measurement of the profile that first enables an alumni row; recommended default: keep 20 per minute per principal and 300 per hour per tenant.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **LB-34** (DECIDED-PENDING-EVIDENCE). Rate-limit calibration: every provisional per-operation throttle a spec introduces (04, 08, 24, 28, 29 FR-032, 44, 54, 59, 64, 68, 69 FR-012, 75, 84, 89) plus the live tiers. **Decided value:** Adopt each spec's stated value as the provisional planning value, implemented as a per-route @Throttle override read from configuration, on the shared PostgresThrottlerStorage across Vercel instances, fail-closed on counter-store failure, answering 429 with Retry-After and a neutral body. Live tiers stay short 5/1 s, medium 30/10 s, long 120/60 s. Calibration rule: after the LB-34 staging load run a value may be lowered freely and raised only by a recorded decision citing the measurement; final values are frozen in the release receipt. Named values: alumni writes 20/min per principal and 300/h per tenant (44); payroll 10/10/5 per principal per hour (29); LMS offline preload 10/h and renewals 30/h per principal (69); provider prompts 3 per payer per 10 min, 30 per tenant per min, payouts/mandates 10 per approver per hour (75); barcode lookups 60/min per principal (59). Evidence that changes it: the LB-34 staging load run (150 staff on one address, credential-stuffing test).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-44-2** (DECIDED). Recurring mandates and donor-recognition defaults (44). **Decided value:** No recurring mandates before a provider profile; donor recognition is private by default and public only with an explicit per-purpose consent grant from feature 50.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Pyramid.** Unit (Jest for backend helpers, services and DTOs; Vitest for portal components), integration against real PostgreSQL (the canonical backend battery runs in Docker: check `docker info` first, because a dead daemon makes the run exit 0 with an empty log, a false green), contract (OpenAPI regenerated with `cd backend && npm run swagger:export`; the `openapi-freshness` CI gate fails pull requests that change controllers or DTOs without regeneration; TypeScript and Dart projections regenerate only through the pinned scripts), end-to-end (Playwright, chromium, `apps/portal/e2e`) and device (Flutter `integration_test`) only for surfaces the profile enables, load/performance against the LB-33 and LB-34 calibration rather than invented thresholds, and security (authorization, IDOR, tenant and sibling-leaf isolation negative cases).
- **Canonical gates.** `node scripts/canonical-backend-verification.mjs run`, followed immediately before reporting by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the tsc gate (ts-jest is transpile-only, so unit tests alone do not catch type errors that break the deploy build); lint 0/0; `pnpm --filter @brightpath/portal test` for portal rows; `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true` for Dart rows.
- **Mutation proof.** Every new guard, constraint or filter is proved by revert, watch the named anchor fail, restore, watch it pass; that proof is the conformance proof for the clause (SDD loop VERIFY).
- **Size caps.** Backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal source <= 300, Flutter lib <= 200 (specs exempt); over the cap, extract a `-helper.ts`.
- **Unit and contract.** `alumni-contributions.controller.spec.ts` and `dto/alumni-dto-bounds.spec.ts` prove unknown-property rejection (`amount`, `tax_deductible`, `tax_receipt_issued`, `status`), bounded strings, exact-money and currency validators, and the 422/409/404 error contract.
- **Integration (real PostgreSQL).** (1) direct SQL insert with two family references violates the CHECK; (2) two concurrent `accept` calls leave one acceptance and one 409; (3) replay with the same `intent_id` returns the original result and a different body under the same key is a conflict; (4) the legacy-row migration dry-run counts violating rows and moves them to `LEGACY_UNVERIFIED` without changing any total; (5) donation totals equal the sum of linked settlement amounts for a generated set of settlements, refunds and corrections.
- **Isolation negatives.** Two tenants and two sibling leaves: every read and transition of another scope returns 404; stale relationship version denies.
- **Portal (Vitest).** Family tabs, no combined "Completed" column, "Unverified (no settlement)" label for legacy rows, offer form without an amount field, conflict banner on 409, error state distinct from empty; axe checks on the list and dialogs.
- **Not applicable.** No device or Playwright anchor for release 1 (feature disabled; portal-only profile); recorded as N/A with reason in the profile matrix.

---

## DevSecOps & Supply Chain

- **Standards mapping.** OWASP ASVS (V4 access control, V8 data protection, V13 API) and OWASP API Security Top 10 (API1 object-level authorization, API3 property-level authorization, API5 function-level authorization, API6 sensitive business flows) are mapped per operation in the STRIDE table below.
- **Static analysis.** Semgrep invariants in `.claude/semgrep/brightpath-invariants.yml` run as a ratchet (`scripts/semgrep-invariants-ratchet.sh`; `.semgrep-baseline` may never grow); new invariant checks are added there rather than as one-off scripts; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed.
- **Secrets.** Never in code, fixtures or logs; provider keys live only in the matching secret store with rotation owned by OPS-KEYS-001; supabase-js write results (`{ error }`, never thrown) are checked wherever loss would leave money, auth or entitlement state inconsistent.
- **Dependencies.** No new runtime dependency is planned unless stated below; any addition needs licence review, maintenance status, CVE policy (Dependabot monthly, at most 2), lockfile update and an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`).
- **Least privilege.** Prisma connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS is enabled on every new table as independent defence; clients make no direct Supabase business calls.
| Threat (STRIDE) | Operation | Control | Test |
|-----------------|-----------|---------|------|
| Spoofing a contributor relationship | offer, accept | current relationship version bound at request and transition | stale relationship returns 409 |
| Tampering with money | any alumni write | no amount field; finance link only; exact-money DTO | typed-amount canary changes no total |
| Tampering with tax claim | in-kind accept | no tax column; valuation policy version required | unknown-property rejection |
| Repudiation | all transitions | append-only transitions with actor, intent id, authority, instant | audit presence test |
| Information disclosure | list, report | donor identity minimized; per-purpose grants; 404 across scope | cross-scope probes |
| Denial of service | offer, link | per-principal throttle; bounded text; page <= 100 | throttle test |
| Elevation of privilege | accept, correct | capability not role label; conflict check (no self-acceptance) | self-accept denied |

OWASP API mapping: API1 (object scope on every id), API3 (property whitelist), API5 (separate capabilities per transition), API6 (donation flow cannot be abused to mint receipts). No new dependency; no secret introduced.

---

## Code Quality & Consistency

- **Layering.** controller (<= 150 lines) -> service (<= 200 lines) -> helper (`-helper.ts`, uncapped); DTOs validated with class-validator and documented with Swagger decorators; one error envelope with registered error codes; no raw exception text returned to clients.
- **Generated code.** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited.
- **Consistency.** Server-clock instants are `timestamptz`; school-local dates use the verified column type of the CORRECT model (`@db.Date` versus `@db.Timestamptz`); `@db.Decimal` serializes to a JSON string so money DTOs use the exact-money string type; every list is paginated at 100 or fewer.
- **Reuse.** Extend `alumni-contributions.controller.ts`, `alumni-stats.service.ts`, `alumni-contribution-acknowledgment.helper.ts` (reduce to flag-free acknowledgment reference), `alumni-organization-scope.helper.ts` / `alumni-route-scope.helper.ts` for leaf predicates, `IsExactMoney` and `IsCanonicalCurrencyCode` from `backend/src/common`, and the finance settlement services for references (read-only).
- **New helpers (names fixed).** `alumni-contribution-family.helper.ts` (exactly-one-family rule), `alumni-contribution-transition.helper.ts` (state machines and CAS), `alumni-contribution-projection.helper.ts` (distinct event instants).
- **Sibling consistency.** Same `intent_id`/`Idempotency-Key` and 404-across-scope behaviour as the other alumni features and the finance corrections; same error-code registry.
- **Portal.** Keep each file <= 300 lines by splitting `AlumniDonations` tabs into components.

---

## UX Content, Design System & Accessibility

- **Components and tokens.** MUI v7 `Tabs`, `DataGrid`-free server-paged `Table`, `Chip` (state), `Dialog`; theme tokens from the shared token set; no Tailwind.
- **Information architecture.** Alumni > Contributions with Money, Goods, Service tabs; the donation report is a separate report page with a "completeness" line.
- **Microcopy.** Plain language: "Offered", "Accepted", "Received into custody", "Completed (evidence attached)"; money rows: "From settlement R-0042"; legacy rows: "Unverified (no settlement). Link a settlement to count this." Errors say what to do: "This record points to two kinds of contribution. Keep one and try again."
- **Localisation and RTL.** English only in release 1; strings externalized; amounts always show the currency code; school-local dates; layout uses logical properties so RTL is possible later.
- **Responsive and low bandwidth.** Page size 25, no auto-refresh, no images; table collapses to cards under 600 px with all actions reachable.
- **WCAG 2.2 AA checks.** Keyboard-only run through offer, accept and correct; screen-reader announcement of 409 conflict and success; 4.5:1 contrast on chips in light and dark; 48 px targets; focus returns to the row after dialog close; automated axe plus manual NVDA/TalkBack pass recorded in the LB-24 state specs.

---

## Compliance & Data Governance

- **Data classes.** Alumni identity and contribution description (personal data, internal); finance references (financial, restricted); in-kind descriptions may reveal wealth; mentorship/guest-service records are personal data.
- **Minimisation and lawful basis.** Only the fields above; fundraising is a separate purpose grant (BPB-ALUMNI-PROFILE-CONSENT); donation history never implies willingness to be solicited; lawful basis per jurisdiction is a counsel output of LB-08.
- **Retention and deletion.** Ledger-required records are retained; alumni-layer records are retained or erased per the counsel schedule; erasure replaces identity with an opaque token while keeping ledger references.
- **Subject access and export.** An alumnus can request their contribution history through the school as controller (rights handled manually in V1, LB-08-RIGHTS-INCIDENT); no export operation in release 1.
- **Cross-border and processors.** No new processor; hosting regions follow the LB-08 transfer analysis; no payment provider data is stored.
- **Audit trail.** Append-only transitions plus audit facts; tax statements and receipts are issued only by the finance receipt operation with the school's paper receipt number (LB-06-F19).

---

## Documentation & Support

- Swagger/OpenAPI for the new operations and the deprecation notice for `POST /alumni/:alumniId/contributions`, `GET /alumni/donations`, `POST /alumni/donations/:donationId/thank-you`.
- Admin guide: "Record a donation: settle first, then link"; "Accept an in-kind gift with a valuation policy"; "Why a legacy amount is unverified".
- Runbook entries for the three signals (see Observability) and the legacy-migration rollback.
- Release notes per manifest revision with date; living references `docs/architecture/MULTI_SURFACE_BLUEPRINT.md` alumni notes and the data-model reference updated; support route: school administrator -> platform operator (manual handoff runbook).

---

## Blueprint Reconciliation

**Spans.** The candidate source spans are all in BLUEPRINT.md section 24.2 (the `alumni_contributions` sketch). Sections 24.1 (illustrative fundraising outcome), 24.3 Contribution Workflow (monetary and non-monetary), 24.8 contribution metrics and 24.9 international wire and M-Pesa candidates are read as context for the tensions below. Reconciliation candidates BP-CAND-0695 to BP-CAND-0699 (spans BP-SPAN-1194, BP-SPAN-1196, BP-SPAN-1197, BP-SPAN-1198, BP-SPAN-1199; all ACCEPTED in `BLUEPRINT_RECONCILIATION.json`). Decisions: `DECISION::BP-BLUEPRINT-0695-001` to `DECISION::BP-BLUEPRINT-0699-001` (APPROVED_REQUIREMENT in `BLUEPRINT_REQUIREMENT_DECISIONS.json`).

| # | Contradiction or tension | Resolution |
|---|--------------------------|------------|
| 1 | The live Prisma shape (`alumni_contributions` with `amount`, `status` default `received`, `tax_deductible`, `receipt_issued`, `public_acknowledgment` default true) contradicts BLUEPRINT.md section 24.2 and requirements 0695, 0697, 0699. | RESOLVED: the blueprint sketch and the PRODUCT_SPEC requirements govern; the live shape is recorded as non-conforming current state and is migrated per Data Model Requirements. |
| 2 | Contribution Workflow step 3 describes provider initiation/callback (M-Pesa). FIRST_SCHOOL_PORTAL_V1 section 8 sets Payments to None, manual cash and bank only. | RESOLVED: release profile and OWNER-PROVIDER-001 / LB-07-FINANCE govern; provider settlement stays a disabled candidate (BP-FIN-PROVIDER-SETTLEMENT-001) and the model is provider-neutral. |
| 3 | Workflow step 6 sends a thank-you message; OWNER-COMMS-001 (LB-07-COMMS) keeps messaging disabled and absent from the build. | RESOLVED: the thank-you is owned by BP-BLUEPRINT-0713-THANKS-001 (feature BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION), disabled in V1; the flag-only `markContributionAcknowledged` is not a delivery claim. |
| 4 | Section 24.1 lists fundraising as an institution outcome; LB-04 fixes the first cohort as a staff-only standalone day school with no alumni logins. | RESOLVED: capability is post-launch; no alumni row is in list A. |
| 5 | In-kind valuation and tax: the blueprint defers to a jurisdiction authority; LB-07-FINANCE says BrightPath computes no tax. | RESOLVED where consistent (no tax logic). OPEN: who the valuation/tax authority is for a given school and what valuation policy applies, owner decisions `OWNER-LEGAL-001` / LB-08 (legal and data-class matrix) and `OWNER-FINANCE-001` / LB-07-FINANCE (accounting and tax treatment; the school finance policy value set); until supplied, in-kind acceptance with a value is disabled. |
| 6 | Section 24.8 "Total donations by year" and "Recurring donors count" are listed as metrics; no metric is collected by default. | RESOLVED: metrics derive from ledger references only and need an approved event/source inventory before activation. |

---

## Acceptance Criteria (Gherkin)

### US-44.1 — Keep money, goods and service lifecycles separate

#### Scenario: A service or in-kind offer is not settlement or custody (AC BP-BLUEPRINT-0695-AC-001; requirement BP-BLUEPRINT-0695-001)
*   **Given** I am an authorized alumni-programme administrator with the offer capability for school A
*   **And** an alumnus has a current relationship version and a fundraising/engagement purpose grant
*   **When** I record a promised guest-lecture service offer
*   **And** I also record an in-kind offer of ten laptops
*   **Then** both records are created in state `OFFERED` with a family discriminator and no monetary field
*   **And** the index shows no completed state, no settled amount and no accepted custody
*   **And** no shared "completed" status exists that could be set for either record
*   **And** a report of received money is unchanged

#### Scenario: Offer time is never the accepted or completed time (AC BP-BLUEPRINT-0698-AC-001; requirement BP-BLUEPRINT-0698-001)
*   **Given** an in-kind offer made on 2026-03-01 and accepted on 2026-04-10
*   **And** a restricted allocation recorded on 2026-04-12
*   **When** I read the contribution projection
*   **Then** the offer, acceptance and allocation instants are each returned as separate fields with school-local value, timezone/calendar version and source
*   **And** the accepted time is 2026-04-10, never the offer time
*   **And** a service-completion instant is absent until evidenced
*   **And** changing the row `created_at` changes none of them

---

### US-44.2 — One scoped contribution family per record

#### Scenario: Ambiguous family or stale relationship is rejected (AC BP-BLUEPRINT-0696-AC-001; requirement BP-BLUEPRINT-0696-001)
*   **Given** an alumnus whose relationship version was withdrawn yesterday
*   **And** a request body that carries both a finance settlement reference and a mentorship reference
*   **When** I POST the contribution through the offer or link operation
*   **Then** the API refuses the double reference with a stable error code (proposed `contribution_family_invalid`, 422; final names by BPB-API-DTO-ERRORS)
*   **And** a separate request using the stale relationship is refused with its own stable code (proposed 409 `relationship_stale`)
*   **And** no row is written and an audit denial is recorded without the alumnus identifier
*   **And** the database CHECK rejects an insert that sets two family references even if the service layer is bypassed

---

### US-44.3 — Monetary contributions come only from the finance ledger

#### Scenario: A typed donation amount never becomes received money (AC BP-BLUEPRINT-0697-AC-001; requirement BP-BLUEPRINT-0697-001)
*   **Given** school A has donation totals derived from finance settlements
*   **And** a donation record exists with a typed amount of 5000.00 KES and no settlement or allocation reference
*   **When** I request the donation totals report and the receipt operation for that record
*   **And** the record references a settlement in another currency, or a restricted allocation, mandate or refund reference that does not resolve to the same ledger
*   **Then** the report total is unchanged and the claim is marked unproved
*   **And** no financial receipt is issued
*   **And** the incompatible-currency or unresolved-reference case leaves the corresponding claim unproved and creates no received money
*   **And** signal `finance_reference_unreconciled` is emitted once

---

### US-44.4 — In-kind value and tax treatment need their own authority

#### Scenario: Tax treatment needs an approved valuation and tax authority (AC BP-BLUEPRINT-0699-AC-001; requirement BP-BLUEPRINT-0699-001)
*   **Given** an in-kind offer exists
*   **And** an approved valuation/acceptance policy version is configured for school A
*   **When** a client sends `tax_deductible: true` with the offer
*   **And** an authorized, conflict-checked administrator then records one versioned acceptance and, later, independently evidenced completion
*   **And** the original acceptance is corrected after a custody change
*   **Then** the unknown property is rejected with 400 and nothing is stored
*   **And** the acceptance cites the policy version and an offer or estimated value does not establish tax treatment
*   **And** completion requires its own evidence reference
*   **And** the correction retains the original provenance and the actual custody outcome

---

## Test Coverage Map

One row per `ac_map` entry of every graph task, in `ac_map` order; the same rows are in `features/anchors/BPB-ALUMNI-CONTRIBUTION-MODEL.json`. D1 rows are specification-trace anchors. D2 to D5 anchors name cases to be authored in the listed spec file unless a case of that name already exists; no row claims present coverage. Files outside a task's declared write paths are listed in `new_paths` of the anchors file and join that task's write scope.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| A service or in-kind offer is not settlement or custody | PRODUCT-D1-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0695-001 | BP-BLUEPRINT-0695-AC-001 | `SPEC-CASE requirement-trace` |
| Ambiguous family or stale relationship is rejected | PRODUCT-D1-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0696-001 | BP-BLUEPRINT-0696-AC-001 | `SPEC-CASE requirement-trace` |
| A typed donation amount never becomes received money | PRODUCT-D1-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0697-001 | BP-BLUEPRINT-0697-AC-001 | `SPEC-CASE requirement-trace` |
| Offer time is never the accepted or completed time | PRODUCT-D1-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0698-001 | BP-BLUEPRINT-0698-AC-001 | `SPEC-CASE requirement-trace` |
| Tax treatment needs an approved valuation and tax authority | PRODUCT-D1-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0699-001 | BP-BLUEPRINT-0699-AC-001 | `SPEC-CASE requirement-trace` |
| A service or in-kind offer is not settlement or custody | PRODUCT-D2-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0695-001 | BP-BLUEPRINT-0695-AC-001 | `JEST-CASE backend/src/common/graph-alumni-contribution-model-policy-helper.spec.ts::graph-alumni-contribution-model policy BP-BLUEPRINT-0695-AC-001 A service or in-kind offer is not settlement or custody` |
| Ambiguous family or stale relationship is rejected | PRODUCT-D2-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0696-001 | BP-BLUEPRINT-0696-AC-001 | `JEST-CASE backend/src/common/graph-alumni-contribution-model-policy-helper.spec.ts::graph-alumni-contribution-model policy BP-BLUEPRINT-0696-AC-001 Ambiguous family or stale relationship is rejected` |
| A typed donation amount never becomes received money | PRODUCT-D2-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0697-001 | BP-BLUEPRINT-0697-AC-001 | `JEST-CASE backend/src/common/graph-alumni-contribution-model-policy-helper.spec.ts::graph-alumni-contribution-model policy BP-BLUEPRINT-0697-AC-001 A typed donation amount never becomes received money` |
| Offer time is never the accepted or completed time | PRODUCT-D2-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0698-001 | BP-BLUEPRINT-0698-AC-001 | `JEST-CASE backend/src/common/graph-alumni-contribution-model-policy-helper.spec.ts::graph-alumni-contribution-model policy BP-BLUEPRINT-0698-AC-001 Offer time is never the accepted or completed time` |
| Tax treatment needs an approved valuation and tax authority | PRODUCT-D2-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0699-001 | BP-BLUEPRINT-0699-AC-001 | `JEST-CASE backend/src/common/graph-alumni-contribution-model-policy-helper.spec.ts::graph-alumni-contribution-model policy BP-BLUEPRINT-0699-AC-001 Tax treatment needs an approved valuation and tax authority` |
| A service or in-kind offer is not settlement or custody | PRODUCT-D3-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0695-001 | BP-BLUEPRINT-0695-AC-001 | `JEST-CASE backend/src/alumni/alumni-contributions.controller.spec.ts::graph-alumni-contribution-model D3 contract BP-BLUEPRINT-0695-AC-001 A service or in-kind offer is not settlement or custody` |
| Ambiguous family or stale relationship is rejected | PRODUCT-D3-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0696-001 | BP-BLUEPRINT-0696-AC-001 | `JEST-CASE backend/src/alumni/dto/alumni-dto-bounds.spec.ts::graph-alumni-contribution-model D3 contract BP-BLUEPRINT-0696-AC-001 Ambiguous family or stale relationship is rejected` |
| A typed donation amount never becomes received money | PRODUCT-D3-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0697-001 | BP-BLUEPRINT-0697-AC-001 | `JEST-CASE backend/src/finance/payment-provenance-guard.spec.ts::graph-alumni-contribution-model D3 contract BP-BLUEPRINT-0697-AC-001 A typed donation amount never becomes received money` |
| Offer time is never the accepted or completed time | PRODUCT-D3-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0698-001 | BP-BLUEPRINT-0698-AC-001 | `JEST-CASE backend/src/alumni/alumni-contributions.controller.spec.ts::graph-alumni-contribution-model D3 contract BP-BLUEPRINT-0698-AC-001 Offer time is never the accepted or completed time` |
| Tax treatment needs an approved valuation and tax authority | PRODUCT-D3-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0699-001 | BP-BLUEPRINT-0699-AC-001 | `JEST-CASE backend/src/alumni/dto/alumni-dto-bounds.spec.ts::graph-alumni-contribution-model D3 contract BP-BLUEPRINT-0699-AC-001 Tax treatment needs an approved valuation and tax authority` |
| A service or in-kind offer is not settlement or custody | PRODUCT-D4-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0695-001 | BP-BLUEPRINT-0695-AC-001 | `VITEST-CASE apps/portal/src/tests/pages/alumni/AlumniDonations.test.tsx::graph-alumni-contribution-model D4 behaviour BP-BLUEPRINT-0695-AC-001 A service or in-kind offer is not settlement or custody` |
| Ambiguous family or stale relationship is rejected | PRODUCT-D4-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0696-001 | BP-BLUEPRINT-0696-AC-001 | `JEST-CASE backend/src/alumni/alumni.service.spec.ts::graph-alumni-contribution-model D4 behaviour BP-BLUEPRINT-0696-AC-001 Ambiguous family or stale relationship is rejected` |
| A typed donation amount never becomes received money | PRODUCT-D4-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0697-001 | BP-BLUEPRINT-0697-AC-001 | `JEST-CASE backend/src/alumni/alumni-stats.service.spec.ts::graph-alumni-contribution-model D4 behaviour BP-BLUEPRINT-0697-AC-001 A typed donation amount never becomes received money` |
| Offer time is never the accepted or completed time | PRODUCT-D4-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0698-001 | BP-BLUEPRINT-0698-AC-001 | `VITEST-CASE apps/portal/src/tests/pages/alumni/AlumniTabContent.test.tsx::graph-alumni-contribution-model D4 behaviour BP-BLUEPRINT-0698-AC-001 Offer time is never the accepted or completed time` |
| Tax treatment needs an approved valuation and tax authority | PRODUCT-D4-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0699-001 | BP-BLUEPRINT-0699-AC-001 | `JEST-CASE backend/src/alumni/alumni.service.spec.ts::graph-alumni-contribution-model D4 behaviour BP-BLUEPRINT-0699-AC-001 Tax treatment needs an approved valuation and tax authority` |
| A service or in-kind offer is not settlement or custody | PRODUCT-D5-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0695-001 | BP-BLUEPRINT-0695-AC-001 | `JEST-CASE backend/src/common/graph-alumni-contribution-model-acceptance.spec.ts::graph-alumni-contribution-model acceptance BP-BLUEPRINT-0695-AC-001 A service or in-kind offer is not settlement or custody` |
| Ambiguous family or stale relationship is rejected | PRODUCT-D5-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0696-001 | BP-BLUEPRINT-0696-AC-001 | `JEST-CASE backend/src/common/graph-alumni-contribution-model-acceptance.spec.ts::graph-alumni-contribution-model acceptance BP-BLUEPRINT-0696-AC-001 Ambiguous family or stale relationship is rejected` |
| A typed donation amount never becomes received money | PRODUCT-D5-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0697-001 | BP-BLUEPRINT-0697-AC-001 | `JEST-CASE backend/src/common/graph-alumni-contribution-model-acceptance.spec.ts::graph-alumni-contribution-model acceptance BP-BLUEPRINT-0697-AC-001 A typed donation amount never becomes received money` |
| Offer time is never the accepted or completed time | PRODUCT-D5-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0698-001 | BP-BLUEPRINT-0698-AC-001 | `JEST-CASE backend/src/common/graph-alumni-contribution-model-acceptance.spec.ts::graph-alumni-contribution-model acceptance BP-BLUEPRINT-0698-AC-001 Offer time is never the accepted or completed time` |
| Tax treatment needs an approved valuation and tax authority | PRODUCT-D5-BPB-ALUMNI-CONTRIBUTION-MODEL | BP-BLUEPRINT-0699-001 | BP-BLUEPRINT-0699-AC-001 | `JEST-CASE backend/src/common/graph-alumni-contribution-model-acceptance.spec.ts::graph-alumni-contribution-model acceptance BP-BLUEPRINT-0699-AC-001 Tax treatment needs an approved valuation and tax authority` |

**Anchor files added to task write scope (`new_paths`):**

- PRODUCT-D4-BPB-ALUMNI-CONTRIBUTION-MODEL: `apps/portal/src/tests/pages/alumni/AlumniDonations.test.tsx`, `apps/portal/src/tests/pages/alumni/AlumniTabContent.test.tsx`

---

## Agent implementation request

Copy this block when asking an agent to implement the feature (`@` this file and its anchors file):

```text
Implement feature 44 (Alumni Contribution Model) from features/feature-44-alumni-contribution-model.md on branch `feature/44-alumni-contribution-model`.

Layer order: (1) specification and traceability (PRODUCT-D1) -> (2) backend policy helper and domain rules (D2) ->
(3) generated contract: DTOs, OpenAPI, TypeScript and Dart projections (D3) -> (4) portal / native surface behaviour (D4) ->
(5) acceptance suite and evidence (D5). Do not start a layer before the previous one is green.
Implement every FR in order. For each row of the Test Coverage Map author the named case in the named file and run it in its canonical check
(`node scripts/canonical-backend-verification.mjs run` then `check` for backend rows; Vitest for portal rows; `flutter test` for Dart rows).
Honour CLAUDE.md: tenant plus school/resource predicate on every query (service_role bypasses RLS), validated DTOs with Swagger decorators,
pages of at most 100, durable idempotency on every effectful mutation, MUI v7 on web, native Flutter widgets on mobile, no direct Supabase business calls.
Do not implement behaviour that is not in this spec, and do not enable any operation that FIRST_SCHOOL_PORTAL_V1 does not list as ENABLED.
Record the round in scripts/masterpiece/state.json with spec_clauses; never hand-edit generated files.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-ALUMNI-CONTRIBUTION-MODEL.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-ALUMNI-CONTRIBUTION-MODEL`: `backend/src/alumni/alumni-contribution-model.controller.ts`, `backend/src/alumni/alumni-contribution-model.helper.ts`, `backend/src/alumni/dto/alumni-contribution-model.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated (`cd backend && npm run swagger:export`, then the pinned generators)
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong relationship, revoked grant, disabled operation)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] legacy `alumni_contributions` rows migrated to `LEGACY_UNVERIFIED`, with an excluded-from-totals proof and a reversible migration
- [ ] grep gate proves no `tax_deductible`, `tax_receipt_issued` or typed-amount property is accepted by any alumni DTO

---

## Out of Scope

- Restricted-fund allocation, event fees and the thank-you message: owned by `features/feature-48-alumni-onboarding-events-contribution.md` (BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION).
- Alumni identity, directory publication and purpose grants: BPB-ALUMNI-PROFILE-CONSENT and `features/feature-45-alumni-directory-mentorship.md`.
- Provider payments (M-Pesa, MTN MoMo, Airtel Money, Stripe, international wire), recurring-mandate execution and receipts generation: disabled provider candidates under the finance features.
- Tax computation, deductibility rulings and statutory receipt formats.
- Alumni analytics and reporting beyond ledger-derived totals (BPB-ALUMNI-OUTCOMES-INTERNATIONAL).
- Any native Flutter alumni journey, uploads/attachments and exports (OWNER-FILE-001, OWNER-EXPORT-001).

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|------|-----------------------------------|-------|
| Contribution index and family operations | **Disabled / absent** (not in list A; FULL_SCOPE_PROPOSAL_UNAPPROVED) | No reachable success path; `ReleaseAdmissionGuard` answers 503 once deployed (BP-RELEASE-AC-001). |
| Manual settlement referenced by a contribution | Finance rows 38 to 40 are proposed ENABLED (list A of the DRAFT, unapproved profile), but no alumni operation consumes them in V1 | The link operation is specified, not admitted. |
| Provider settlement | Disabled | OWNER-PROVIDER-001. |
| In-kind valuation/tax | **Waiting on owner/counsel decision** (LB-08, school finance policy) | OPEN item 5 in Blueprint Reconciliation. |
| Legacy table migration | Post-launch with the alumni profile | Must precede any activation; mutation proof required (revert, fail, restore, pass). |
| Native app and PWA | Out of profile (portal-only, PWA off) | |

**Activation blockers from the register (generated).** 5 of the 5 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answers below are falsifiable; where evidence is missing the item is open, not assumed.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- Reconciled sources: PRODUCT_SPEC rows BP-BLUEPRINT-0695-001 to 0699-001 (APPROVED_REQUIREMENT in the full-scope, unapproved set); BLUEPRINT.md 24.2 `alumni_contributions` and 24.3 Contribution Workflow (spans BP-SPAN-1194 to 1199, independent baseline review `docs/architecture/blueprint-reviews/2026-09-13/c-baseline.json`); FIRST_SCHOOL_PORTAL_V1 section 8 (Payments: none, manual only) and list A/B/C; owner decisions LB-04, LB-07-FINANCE, LB-06-F19, OWNER-PROVIDER-001, LB-07-COMMS.
- Current-state evidence read from the repository on 2026-10-09: `backend/prisma/schema.prisma` `alumni_contributions` (typed `amount`, `tax_deductible`, `status` default `received`, `public_acknowledgment` default true), `alumni-contributions.controller.ts` (role-label `@Roles(ADMIN, PRINCIPAL)`, typed amount accepted), `dto/alumni.dto.ts` `CreateContributionDto` (no settlement reference).
- Limits of the evidence: the owner decisions were made by the Claude Code session under delegation and are not owner-approved until PROFILE-R1/R2 and TRUST-R1/R2 receipts are signed; no school has used alumni fundraising, so workflow fit is design-derived, not observed.

Evidence that would prove this specification wrong (falsifiers) and what happens if one is observed:

- Counsel (LB-08) rules that donor records or in-kind valuation require a different legal structure, or that a school records donations only on paper with no ledger entry: the finance-reference rule must be re-specified.
- A real flow where money legitimately arrives with no alumnus relationship (anonymous or corporate donor): the "current contributor relationship" precondition needs an additional contributor class.
- The finance ledger exposes no stable settlement/allocation identifier for the link operation, or only provider-shaped records: the family reference shape must change.
- An inference in the acceptance data that a typed amount, flag or status can still move a total: the whole money model is wrong until fixed.

A falsifier returns the work to the earliest affected phase and repairs the clause before any test or code is made green against it.

### 2. Implementation conformance

Chain per requirement: requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control.

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----|----------|-------------------------|----------------------|-------------------|------------------|
| BP-BLUEPRINT-0695-001 | BP-BLUEPRINT-0695-AC-001 | `DECISION::BP-BLUEPRINT-0695-001` (BP-CAND-0695) | `backend/src/common/graph-alumni-contribution-model-policy-helper.ts`; `backend/src/alumni/alumni-contributions.controller.spec.ts`; `apps/portal/src/tests/pages/alumni/AlumniDonations.test.tsx` | `graph-alumni-contribution-model-acceptance.spec.ts` cases for BP-BLUEPRINT-0695-AC-001; `features/anchors/BPB-ALUMNI-CONTRIBUTION-MODEL.json` | contribution_family_invalid, finance_reference_unreconciled and valuation_review_age | Retain the original offer, reconcile the distinct ledger/custody/service evidence and issue approved acceptance or correction rather than overwriting status. |
| BP-BLUEPRINT-0696-001 | BP-BLUEPRINT-0696-AC-001 | `DECISION::BP-BLUEPRINT-0696-001` (BP-CAND-0696) | `backend/src/common/graph-alumni-contribution-model-policy-helper.ts`; `backend/src/alumni/dto/alumni-dto-bounds.spec.ts`; `backend/src/alumni/alumni.service.spec.ts` | `graph-alumni-contribution-model-acceptance.spec.ts` cases for BP-BLUEPRINT-0696-AC-001; `features/anchors/BPB-ALUMNI-CONTRIBUTION-MODEL.json` | contribution_family_invalid, finance_reference_unreconciled and valuation_review_age | Retain the original offer, reconcile the distinct ledger/custody/service evidence and issue approved acceptance or correction rather than overwriting status. |
| BP-BLUEPRINT-0697-001 | BP-BLUEPRINT-0697-AC-001 | `DECISION::BP-BLUEPRINT-0697-001` (BP-CAND-0697) | `backend/src/common/graph-alumni-contribution-model-policy-helper.ts`; `backend/src/finance/payment-provenance-guard.spec.ts`; `backend/src/alumni/alumni-stats.service.spec.ts` | `graph-alumni-contribution-model-acceptance.spec.ts` cases for BP-BLUEPRINT-0697-AC-001; `features/anchors/BPB-ALUMNI-CONTRIBUTION-MODEL.json` | contribution_family_invalid, finance_reference_unreconciled and valuation_review_age | Retain the original offer, reconcile the distinct ledger/custody/service evidence and issue approved acceptance or correction rather than overwriting status. |
| BP-BLUEPRINT-0698-001 | BP-BLUEPRINT-0698-AC-001 | `DECISION::BP-BLUEPRINT-0698-001` (BP-CAND-0698) | `backend/src/common/graph-alumni-contribution-model-policy-helper.ts`; `backend/src/alumni/alumni-contributions.controller.spec.ts`; `apps/portal/src/tests/pages/alumni/AlumniTabContent.test.tsx` | `graph-alumni-contribution-model-acceptance.spec.ts` cases for BP-BLUEPRINT-0698-AC-001; `features/anchors/BPB-ALUMNI-CONTRIBUTION-MODEL.json` | contribution_family_invalid, finance_reference_unreconciled and valuation_review_age | Retain the original offer, reconcile the distinct ledger/custody/service evidence and issue approved acceptance or correction rather than overwriting status. |
| BP-BLUEPRINT-0699-001 | BP-BLUEPRINT-0699-AC-001 | `DECISION::BP-BLUEPRINT-0699-001` (BP-CAND-0699) | `backend/src/common/graph-alumni-contribution-model-policy-helper.ts`; `backend/src/alumni/dto/alumni-dto-bounds.spec.ts`; `backend/src/alumni/alumni.service.spec.ts` | `graph-alumni-contribution-model-acceptance.spec.ts` cases for BP-BLUEPRINT-0699-AC-001; `features/anchors/BPB-ALUMNI-CONTRIBUTION-MODEL.json` | contribution_family_invalid, finance_reference_unreconciled and valuation_review_age | Retain the original offer, reconcile the distinct ledger/custody/service evidence and issue approved acceptance or correction rather than overwriting status. |

**Detect, contain, reverse.** Detection: `contribution_family_invalid`, `finance_reference_unreconciled`, `valuation_review_age` plus the totals-reconciliation job comparing report totals to ledger sums. Containment: `alumni.contributions.enabled` off by default; operations absent from the ENABLED set; legacy routes guarded by `ReleaseAdmissionGuard`; dormant admitted code stays in audit scope until independently verified or removed from the artifact (a containing guard is not conformance evidence). Reversal: expand/contract migration with the quarantined archive of legacy columns; rolling back disables the flag and leaves expanded schema; no data is deleted.

### 3. Completion path

| State | What makes this feature reach it |
|-------|----------------------------------|
| IMPLEMENTED | Policy helper, DTOs, services, migration and portal pages written and merged per the D2 to D5 tasks; all named anchors authored. |
| VERIFIED | Every anchor green in its canonical check on the exact tree (backend Docker battery `run` then `check`, coverage 99/99/99/81, Vitest for portal rows) with revert-fail-restore-pass mutation proof for the CHECK constraint, the typed-amount rejection and the tax-field rejection. |
| CODE-CONVERGED | Frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (INV-VERIFY, MASTERPIECE_WORKFLOW). |
| RELEASE-READY | Exact artifact, reversible migration, configuration, legacy-data archive, recovery and security evidence ready; the profile row admitted through the signed manifest (ADR-007 accepted, TRUST-R2) and the legal matrix (LB-08) covering donations and in-kind gifts. |
| PRODUCTION-COMPLETE | Deployed to a school that enabled alumni fundraising; the critical journey (settle, link, report, receipt) and the three signals healthy through the agreed observation window; follow-ups owned. Not reachable in FIRST_SCHOOL_PORTAL_V1. |

Owned follow-ups and FIXED-NOT-LIVE rules:

- FIXED-NOT-LIVE rule: repository work is never called deployed while the profile row, legal matrix or owner receipts are missing; owner actions: sign PROFILE-R1/R2 for a profile that includes alumni, supply the valuation/tax authority (LB-08), approve the provider decision if any.
- Owned: finance lead (ledger link operations), alumni-programme owner (valuation policy), platform operator (signals and runbook); due dates are set when a profile that enables alumni is proposed.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
