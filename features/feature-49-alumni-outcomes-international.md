# Feature: Alumni Outcomes, Geography, Mobile and International Claims

**Feature ID:** 49
**BrightPath feature:** BPB-ALUMNI-OUTCOMES-INTERNATIONAL
**Branch pattern:** `feature/49-alumni-outcomes-international`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Alumni metrics, employment and salary outcomes, geography, chapters, regulator submissions, mobile access and international money are each reported or enabled only with an approved denominator, lawful basis, consent, exact journey and provider evidence, never by default and never by implication
**Graph tasks:** PRODUCT-D1-BPB-ALUMNI-OUTCOMES-INTERNATIONAL (spec) · PRODUCT-D2..D5-BPB-ALUMNI-OUTCOMES-INTERNATIONAL (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 50 — Alumni Profile and Consent](feature-50-alumni-profile-consent.md) (field and purpose grants, coarse location grants); [Feature 44](feature-44-alumni-contribution-model.md), [Feature 45](feature-45-alumni-directory-mentorship.md), [Feature 46](feature-46-alumni-event-model.md), [Feature 47](feature-47-alumni-jobs-community.md), [Feature 48](feature-48-alumni-onboarding-events-contribution.md) (operations whose recovery proofs are verified here); [Feature 55 — API Provider Observability](feature-55-api-provider-observability.md); [Feature 56 — API Replay](feature-56-api-replay.md); [Feature 52 — API Cohort and Export](feature-52-api-cohort-export.md) (scoped totals, exports)
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0726-001` to `BP-BLUEPRINT-0733-001` and their acceptance criteria; BLUEPRINT.md 24.8 (analytics and reporting) and 24.9 (African context for alumni), candidates BP-CAND-0726 to BP-CAND-0733; OWNER-OUTCOME-001 (DECIDED: no outcome claim in V1; `BP-PILOT-OUTCOME-001` unreferenced); OWNER-PROVIDER-001 (no payment, SMS, WhatsApp or push provider in release 1); OWNER-FILE-001, OWNER-EXPORT-001; LB-08 (legal and privacy matrix); LB-26 (telemetry); BP-GLOBAL-AC-005, -006, -007; FIRST_SCHOOL_PORTAL_V1 (alumni outside list A)

---

## User Stories

### US-49.1: No metric is collected or called complete without its basis
**As a** school leadership and the people the metrics describe  
**I want to** every alumni measure to be collected only after an approved event inventory, purpose, population, denominator, nonresponse rule, window, retention, minimum cohort, correction route and kill switch exist  
**So that** a dashboard can never present an unsupported number as complete, and missing authority means no collection

**Priority:** P1  
**Independent test:** Enable an alumni dashboard with no event inventory or denominator rule; no metric is collected or labelled complete, and a missing source or nonresponse rule withholds the complete label; a correction withdraws the unsupported claim  
**Acceptance scenarios:** see ### US-49.1 under Acceptance Criteria

### US-49.2: Employment and salary outcomes use honest denominators
**As a** registrar, researcher or regulator reader  
**I want to** employment and salary outcomes to include nonrespondents in the approved denominator, report nonresponse separately and suppress identifying salary aggregates  
**So that** an outcome figure cannot hide who did not answer or identify one person

**Priority:** P1  
**Independent test:** Include nonrespondents in an employment cohort; the report shows nonresponse distinctly, uses the approved denominator, suppresses an identifying salary aggregate and binds cohort, period, provenance and selection-bias limits  
**Acceptance scenarios:** see ### US-49.2 under Acceptance Criteria

### US-49.3: Geography is coarse, consented and cohort-protected
**As a** alumnus and chapter organizer  
**I want to** only consented coarse location to be used, with a minimum cohort, and a regional chapter to need its own approval and grant  
**So that** no map reveals where an individual lives and no chapter is created by inference

**Priority:** P1  
**Independent test:** Build a precise-person map from consented country data; the unsupported precision is refused and a suppressed projection cannot silently create chapter membership or claim chapter implementation  
**Acceptance scenarios:** see ### US-49.3 under Acceptance Criteria

### US-49.4: Mobile and provider claims need the exact journey and provider evidence
**As a** product owner reading release claims  
**I want to** an alumni journey to be called mobile-ready, native, PWA, M-Pesa, SMS or WhatsApp only when the exact admitted journey and provider evidence exist, and international wire settlement to stay disabled without compliance and recovery inputs  
**So that** a responsive page or a chapter setting never becomes a payment or messaging capability

**Priority:** P1  
**Independent test:** Mark alumni mobile-ready only because the portal is responsive: refused. Allow international chapters, then initiate a wire for an unknown country, account or currency: denied, while any possible prior effect stays reconcilable  
**Acceptance scenarios:** see ### US-49.4 under Acceptance Criteria

### US-49.5: Regulator submissions are versioned and nonresponse is not unemployment
**As a** institution submitting outcomes to a regulator and marketing staff  
**I want to** a regulator submission to use that regulator's current minimum dataset, schema and exact authority with retained correction receipts, and marketing use only valid aggregate claims  
**So that** a NITA-shaped file is not sent to another regulator and nobody is counted unemployed for not answering

**Priority:** P2  
**Independent test:** Submit NITA-formatted outcomes for another regulator, or classify nonresponse as unemployment: rejected; correction receipts retained; marketing claims need a methodology and period and carry no identifiable profile  
**Acceptance scenarios:** see ### US-49.5 under Acceptance Criteria

### US-49.6: Availability and completion claims follow real evidence
**As a** owner and independent reviewer  
**I want to** populated screens and donation prototypes never to count as completion without actual consent, privacy, money and release evidence, and each enabled journey to carry its own outcome and recovery proof  
**So that** a demo is never mistaken for a lawful, working capability

**Priority:** P1  
**Independent test:** Populate alumni screens and a donation prototype; completion remains unsupported. For an enabled journey, exercise withdrawal, intersecting filters, identity replay, capacity races, refund ambiguity, moderation appeal and device loss and observe the defined denial, signal, containment and recovery for each  
**Acceptance scenarios:** see ### US-49.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0726-001): No alumni metric MUST be collected by default; each activated measure MUST bind an approved event and source inventory, purpose and legal basis, subject population, denominator and nonresponse semantics, effective window, retention and deletion, minimum-cohort disclosure, access, correction and kill switch, and absence of any of these MUST deny collection.
- **FR-002** (BP-BLUEPRINT-0726-001): A metric MUST NOT be labelled complete when its source or nonresponse evidence is missing; a correction MUST withdraw an unsupported claim (the claim is revoked, not silently edited), and existing zero placeholders such as `mentors: 0` and `publicProfiles: 0` MUST NOT be presented as measurements.
- **FR-003** (BP-BLUEPRINT-0727-001): An employment or salary report MUST bind the exact research or regulatory cohort, period, provenance and nonresponse or selection-bias limits; nonrespondents MUST be included in the approved denominator and reported distinctly, and no denominator may be fabricated.
- **FR-004** (BP-BLUEPRINT-0727-001): Salary figures MUST be published only under a lawful, minimized collection purpose and an approved disclosure threshold; identifiable salary aggregates MUST be suppressed; industries and achievements MUST use their separately authorized fields; an unsupported complete-population claim MUST NOT publish.
- **FR-005** (BP-BLUEPRINT-0728-001): Only consented, coarsened alumni geography MAY be used and only when audience, purpose, minimum cohort threshold and field-specific consent permit it; a precise-person map MUST be refused, and minimum-cohort controls MUST apply to every geographic projection.
- **FR-006** (BP-BLUEPRINT-0728-001): A regional chapter MUST be separately approved and use only the required consented coarse location plus a cohort and purpose grant; a suppressed or unavailable geography projection MUST NOT silently create chapter membership, reveal a precise-person map or claim chapter implementation.
- **FR-007** (BP-BLUEPRINT-0729-001): Alumni mobile readiness MUST NOT be claimed merely because the portal is responsive; a native or PWA surface, and any M-Pesa donation, SMS reminder or WhatsApp or community link, MUST require the exact admitted journey and separate provider, merchant, consent, privacy and recovery evidence in the approved release profile.
- **FR-008** (BP-BLUEPRINT-0730-001): International chapters, virtual events and international wire settlement MUST be separately scoped and evidenced; wire settlement MUST remain independently disabled until exact approved account ownership, country and currency, applicable sanctions/AML or other compliance, fees and FX, authentic callback and reconciliation, refund and recovery inputs exist.
- **FR-009** (BP-BLUEPRINT-0730-001): Missing or stale wire inputs MUST deny any new effect while preserving reconciliation of a possible prior effect; chapter or coarse abroad-location consent MUST supply no wire authority; an unknown country, account or currency MUST deny.
- **FR-010** (BP-BLUEPRINT-0731-001): A regulator submission MUST use that regulator's current minimum lawful dataset, schema and exact submission authority and MUST retain authentic correction receipts; a schema built for one regulator (for example NITA) MUST NOT be reused for another, and each regulator schema is versioned.
- **FR-011** (BP-BLUEPRINT-0731-001): Nonresponse MUST NEVER be converted into unemployment; marketing use MUST require statistically valid, sufficiently aggregated, authorized claims with methodology and period and MUST NOT include identifiable profile data.
- **FR-012** (BP-BLUEPRINT-0732-001): Alumni availability and completion claims MUST stay tied to actual consent, privacy, money and release evidence: populated screens and donation prototypes MUST NOT make a capability complete, and the Blueprint chapter is a capability target, not evidence of implementation.
- **FR-013** (BP-BLUEPRINT-0733-001): Each enabled alumni journey MUST explicitly select connected-only operation or an approved bounded signed cached projection; a directory, contact, contribution, payment, capacity, application or communication effect without current server authority MUST refuse unless that exact typed offline operation is independently admitted, and cache possession MUST NOT supply authority.
- **FR-014** (BP-BLUEPRINT-0733-001): For each enabled alumni journey the verification matrix MUST cover field withdrawal, intersecting filters, identity replay, cross-school and direct-object lookup, stale relationships, duplicate or swapped identities, consent withdrawal, event-capacity races, lost provider responses during contribution, refund and correction, abusive posting and moderation appeal, device loss and backup restore, each with expected denial or result, observable signal, containment and recovery.
- **FR-015** (BP-BLUEPRINT-0733-001): Wrong scope or revoked access MUST be denied without person-presence leakage; identity, disclosure and inference denials MUST signal and reverify identity or propagate the approved restriction across lookup, count, export, cache and queued communication; a capacity or settlement conflict MUST retain one authorized reservation or exact-money operation with an explicit indeterminate state and reconcile the original identity without another charge or fabricated attendance; restore MUST NOT resurrect revoked grants or claim unsynced bytes recovered.
- **FR-016** (BP-BLUEPRINT-0726-001 .. BP-BLUEPRINT-0733-001; `BP-GLOBAL-AC-013`): Every row of this feature carries register cells `BP_GLOBAL_AC_001` to `012` = `PENDING` and `013` = `APPLIES`; each `PENDING` cell blocks activation of its row in any profile until the LB-06 review records `APPLIES` or `N/A:<decision-receipt-ref>`. The implementation MUST nevertheless meet AC-001 to AC-012 (in particular AC-003 isolation, AC-004 one `intent_id` per submission/activation/wire attempt, AC-006 exact single-currency money, AC-007 minimisation and redaction, AC-011 signals with owner and runbook, AC-012 mutation proof).
- **FR-017** (BP-BLUEPRINT-0727-001, BP-BLUEPRINT-0728-001): Report and geography reads MUST be rate-limited per verified principal through the shared `PostgresThrottlerStorage` (provisional: 20 report reads per principal per minute on top of the global tiers, calibrated by LB-34), and repeated differencing queries over overlapping cohorts by one principal within 24 hours MUST be detected (`alumni_report_differencing_suspected_total`) so the minimum-cohort rule cannot be defeated by many small requests.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0726-001`, `BP-BLUEPRINT-0729-001`, `BP-BLUEPRINT-0730-001`, `BP-BLUEPRINT-0732-001`, `BP-BLUEPRINT-0733-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0727-001`, `BP-BLUEPRINT-0728-001`, `BP-BLUEPRINT-0731-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Alumni is outside the first-school profile (no alumni row in list A) and OWNER-OUTCOME-001 is DECIDED: no value, efficacy or adoption claim in V1, and `BP-PILOT-OUTCOME-001` stays unreferenced. This feature is non-activating and its outcome measures are a candidate set, not a plan to collect.
- This feature does not create alumni data, grants or operations; it constrains how outcomes, geography, claims and cross-operation recovery are specified and proven, consuming the grants of Feature 50 and the operations of Features 44 to 48.
- No regulator schema is approved: NITA is a Kenya-specific candidate named in the Blueprint; its dataset, authority and correction receipts are legal and regulatory facts to be supplied by the competent owner, and no other regulator is assumed.
- No payment, SMS, WhatsApp, push or bank provider exists in release 1 (OWNER-PROVIDER-001: Resend email only). M-Pesa, SMS and WhatsApp are candidates in the Blueprint, not availability claims (CLAUDE.md rule 7).
- Minimum-cohort thresholds, suppression rules, retention periods and kill-switch owners are policy values owned by LB-08 and the profile; none is invented here.
- The existing `AlumniStatsService` reports counts by decade and donation aggregates (with currency grouping); these are administrative counts, not outcome claims, and stay unlabelled as outcomes.

## Edge Cases

- Dashboard enabled with no denominator rule: nothing is collected; the screen shows "Not measured" rather than zero.
- Employment cohort where 60% did not respond: nonresponse is shown as its own category; the rate uses the approved denominator; a selection-bias note is attached.
- Salary cell with fewer respondents than the disclosure threshold: suppressed; complementary suppression prevents derivation by subtraction.
- Geography filter combined with industry filter shrinks a cohort below the minimum: the combination is suppressed, not just the single filters (intersecting-filter inference).
- Alumnus consented to country only; a map request at city level: refused.
- A chapter is configured in settings but no member consented to location: no members are inferred; the chapter shows no implementation claim.
- International chapter created, then a wire initiated for an unknown currency: denied; an earlier possible wire effect remains reconcilable.
- Marketing asks for "90% of alumni are employed": refused without methodology, period and valid aggregation; nonresponse never counted unemployed.
- Regulator submission corrected after acceptance: correction receipt retained; original unchanged.
- Event at capacity with two simultaneous registrations: one reservation retained, the other explicit conflict; no fabricated attendance.
- Contribution response lost during refund: one exact-money operation with indeterminate state; reconcile to the original identity.
- Device lost: no unsynced bytes claimed recovered; revoked grants not resurrected on restore.

## Success Criteria

- **SC-001**: With no approved inventory or denominator rule, an alumni dashboard collects zero events and labels zero metrics complete (100% of tested configurations).
- **SC-002**: Every employment or salary report includes nonrespondents in the approved denominator and shows them separately; no identifying salary cell is published; zero reports claim complete-population coverage without evidence.
- **SC-003**: No geography projection finer than the consented coarse level or below the minimum cohort is produced, including intersecting-filter combinations; a suppressed projection never creates chapter membership.
- **SC-004**: No release claim of mobile-readiness, native, PWA, M-Pesa, SMS or WhatsApp exists without the exact journey and provider evidence record; international wire initiation is denied for every missing-input variant while reconciliation of a prior effect stays available.
- **SC-005**: A regulator submission built for another regulator's schema is rejected and a nonresponse-as-unemployment classification is rejected, in 100% of seeded variants.
- **SC-006**: For each enabled alumni journey the matrix of withdrawal, intersecting filters, identity replay, capacity race, refund ambiguity, moderation appeal and device loss is executed with expected denial or result, signal, containment and recovery recorded.
- **SC-007**: Reverting any one control (denominator rule, nonresponse separation, suppression, coarse-geography limit, provider-evidence requirement, wire disablement) fails at least one anchor (mutation proof).

---

## Data Ownership & Isolation

Outcome reporting is aggregate disclosure about people; scope and cohort rules protect individuals.

| Rule | Requirement |
|------|-------------|
| **Tenant and leaf scope** | Every metric, cohort and dataset predicates tenant and the applicable leaf school inside the query; group-root views reach a leaf only through ADR-006 relationships; totals count only authorized rows (Feature 52). |
| **Purpose partition** | Research, regulator, marketing and administrative uses are separate purposes with separate grants and separate cohorts; a grant for one does not feed another. |
| **Minimum cohort** | Every disclosed aggregate has a minimum cohort and complementary suppression across filters; the rule is applied identically to results, counts, exports and caches (feature 45 consumes it). |
| **Subject grants** | Employment, salary and location enter a metric only if the alumnus granted the corresponding field and purpose (Feature 50); a withdrawn grant removes the person from future projections. |
| **Provider and money** | Any contribution, payment or wire effect is a separate operation with its own authority; chapter or location consent supplies no payment authority. |
| **No presence leakage** | A denied or nonexistent person returns the same outcome; counts reveal no hidden individual. |
| **Denial logging** | Denials log route template and reason code only, without names or protected identifiers. |

---

## Key Entities

- **Metric definition**: approved measure with event/source inventory, purpose, legal basis, population, denominator, nonresponse rule, window, retention, minimum cohort, access, correction route and kill switch.
- **Outcome cohort**: the exact research or regulatory population and period, with provenance and selection-bias limits.
- **Nonresponse category**: distinct reported group, never merged into an outcome.
- **Salary disclosure threshold**: approved minimum and suppression rule.
- **Coarse geography projection**: consented country or region level with minimum cohort.
- **Chapter**: separately approved regional group using only consented coarse location and a purpose grant.
- **Journey evidence record**: exact admitted journey (connected-only or signed cached projection) with provider evidence where applicable.
- **Regulator schema**: versioned minimum dataset, schema, submission authority and correction receipts.
- **Wire prerequisites**: country, currency, account ownership, compliance, fees and FX, callback and reconciliation, refund and recovery inputs.
- **Recovery proof**: for an enabled operation, the expected denial or result, signal, containment and recovery.

---

## API Requirements

No new endpoint is approved for the first-school profile. For a later alumni profile, outcome reads are scoped report views and administrative operations; today's alumni statistics and donation aggregate routes (`GET /alumni/statistics`, `GET /alumni/donations/stats`, `GET /alumni/stats/overview`) become explicit report views.

| Method | Path (proposed) | Purpose | Notes |
|--------|-----------------|---------|-------|
| `GET` | `/alumni/outcomes/metrics/:metricId` | Read one approved metric with denominator, nonresponse, window, cohort and completeness label | Returns `NOT_MEASURED` when the definition lacks any required element |
| `POST` | `/alumni/outcomes/metrics` | Activate a metric definition | Platform/administrator capability; requires all definition elements; kill switch available |
| `POST` | `/alumni/outcomes/metrics/:id/withdraw` | Withdraw an unsupported claim after correction | Revocation, not edit |
| `GET` | `/alumni/outcomes/employment` | Employment/salary report for an approved cohort | Nonrespondents separate; salary suppressed below threshold |
| `GET` | `/alumni/outcomes/geography` | Coarse geography projection | Refuses finer precision; applies minimum cohort |
| `POST` | `/alumni/chapters` | Create a regional chapter | Separate approval and purpose grant; no inferred members |
| `POST` | `/alumni/outcomes/regulator-submissions` | Submit to one regulator schema | Versioned schema, authority, correction receipts |
| `GET` | `/alumni/journeys` | Read journey evidence records (reviewer) | Shows connected-only or cached projection and provider evidence |
| `POST` | `/alumni/international/wires` | Initiate an international wire | Disabled; denies on any missing prerequisite; reconciliation read stays available |

Errors (typed, names OPEN, LB-11): `ALUMNI.METRIC.NOT_MEASURED`, `ALUMNI.COHORT.TOO_SMALL`, `ALUMNI.GEOGRAPHY.PRECISION_REFUSED`, `ALUMNI.REGULATOR.SCHEMA_MISMATCH`, `ALUMNI.WIRE.PREREQUISITE_MISSING`, `ALUMNI.JOURNEY.NOT_ADMITTED`. Pagination: report lists keyset at most 100, scoped before count with page and cohort totals labelled (Feature 52). Idempotency: submissions and metric activation are `STATE_TRANSITION`/`CREATE` classes; wires are `PROVIDER_EFFECT` with reconcile-before-retry (Feature 56). Rate limits: expensive reports carry budgets (Feature 55). Authorization predicate: capability per purpose plus tenant/leaf predicate.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) for staff only; no alumni-facing screen in V1 (alumni disabled).

- **Alumni dashboard** (`AlumniDashboard.tsx`): each tile shows the measure, denominator, nonresponse, window, as-of and completeness label; a tile without a definition shows **Not measured** with the missing element named for administrators; counts of administrative records are labelled "Records", not "Outcomes".
- **Employment outcomes report**: cohort, period, provenance, selection-bias note, nonresponse bar with text label, suppressed cells shown as "Hidden (fewer than N people)".
- **Geography view**: coarse regions only, suppressed regions greyed with text, no markers for individuals; chapter cards show "Not active" until approved.
- **Journey evidence page** (reviewer): lists admitted journeys, connected-only vs cached projection, provider evidence status.
- **International money**: a disabled state "International transfers are not available" with the missing prerequisite list for administrators.
- **States**: loading, empty, error, offline (explicit; nothing saved locally), denied are distinct.
- **Accessibility**: WCAG 2.2 AA; charts have text tables, not color alone; keyboard operable; 24 CSS px targets.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only; RLS enabled; `tenant_id` on tenant-scoped tables; control-plane tables follow a closed catalogue class.

| Table | Fields and rules |
|-------|------------------|
| `alumni_metric_definitions` | id, tenant_id, school/leaf, name, purpose, legal_basis_ref, event_inventory_ref, population, denominator_rule, nonresponse_rule, window, retention, min_cohort, correction_route, kill_switch, state, version; activation requires all non-null |
| `alumni_metric_values` | metric_id, as_of, cohort_digest, numerator, denominator, nonresponse_count, completeness enum, suppressed boolean, provenance; no person ids |
| `alumni_outcome_cohorts` | id, tenant_id, scope (research/regulatory), period, selection rule, snapshot ref, row count, digest |
| `alumni_geography_projection` | tenant_id, region level, count, suppressed, as_of; no person rows |
| `alumni_chapters` | id, tenant_id, region, approval ref, purpose grant ref, state; members derived only from consented coarse location and a cohort grant |
| `alumni_regulator_submissions` | id, tenant_id, regulator, schema_version, authority_ref, dataset_digest, state, correction_receipt_ids |
| `alumni_journey_evidence` | journey id, surface, mode (`CONNECTED_ONLY`, `SIGNED_CACHE`), provider evidence refs, admitted_in_profile |
| `alumni_wire_prerequisites` | account ownership, country, currency, compliance ref, fees/FX ref, callback and reconciliation ref, refund and recovery ref; all required for enablement |

Constraints: values never contain person identifiers; `completeness = COMPLETE` requires non-null denominator and nonresponse; cohort size check against `min_cohort`. Money columns use exact decimal minor units and a single currency per figure (BP-GLOBAL-AC-006); verify `@db.Decimal` string serialization and date column types on the correct models. Down-migrations drop only added objects.

Stored shape of evidence (feature 14 FR-008). A publication is a record: it freezes its values in typed columns of its own append-only row (metric `numerator`, `denominator`, `nonresponse_count`; geography `level`, `filter_key`, `region_codes` with `region_counts`; `journey`, `surface`, `mode`, `admitted_in_profile`, `cache_max_age_seconds`), so no later edit of another table changes a published answer. A metric publication names its metric by `subject_key`; a wire publication holds no value of its own (its prerequisite row does). A wire prerequisite draft keeps country, currency, verification instant and expiry in typed columns. Its only JSON, `alumni_evidence_submissions.payload` version 1, holds the five reference texts (`account_ownership_ref`, `compliance_ref`, `fees_fx_ref`, `callback_reconciliation_ref`, `refund_recovery_ref`): free text, never looked up as an id.

---

## Security, Privacy & Offline

| Threat | Control |
|--------|---------|
| Re-identification through small cohorts, intersecting filters or subtraction | Minimum cohort, complementary suppression, identical rule across results, counts, exports and caches |
| Fabricated or biased outcome claims | Denominator and nonresponse semantics required; selection-bias note; no complete claim without evidence |
| Salary disclosure | Lawful purpose, threshold, suppression of identifiable aggregates |
| Precise location leakage | Coarse level only; consent per field; no person map |
| Misuse of chapter or location consent as payment authority | Separate authority for wire; wire disabled by default |
| Cross-regulator schema reuse / nonresponse as unemployment | Versioned regulator schema; rejection rules |
| Cache or offline treated as authority | Typed offline operations only; cache possession grants nothing |
| Money duplication on lost provider response | Exact-money operation with indeterminate state and reconcile (Features 44, 56) |

- **PII classes**: employment, salary, location, contact, contribution history; special categories excluded; aggregates contain no identifiers.
- **Audit events**: `alumni.metric.activated|withdrawn`, `alumni.report.read`, `alumni.geography.read`, `alumni.regulator.submitted|corrected`, `alumni.chapter.created`, `alumni.wire.denied`; reads of salary or small-cohort reports are audited; no values in logs.
- **Offline**: online-only in V1. Each enabled journey states connected-only or a bounded signed cached projection; any cached projection has an as-of identity, expiry and revocation behavior, and cache possession never supplies authority (BP-BLUEPRINT-0733).

---

## Non-Functional Requirements

| Dimension | Requirement |
|-----------|-------------|
| Latency | Metric and report reads p95 under 800 ms on precomputed aggregates; no request-time scan of person rows for dashboards. Provisional until LB-33. |
| Data budget | Dashboard payload under 50 KB gzip (aggregates only); no maps tiles of individuals; usable on 3G on a 2-3 GB RAM phone. |
| Scale | Per school tens of thousands of alumni over time; aggregates recomputed in bounded batches; first-school profile has none. |
| Availability, RPO, RTO | Aggregates are derivable from source records; loss of a projection is recoverable by recomputation; metric definitions and submissions are in the primary database. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Country/region names localised via the school profile; single currency per figure; number, date and name formats per profile (`BP-GLOBAL-AC-006`, `-009`); RTL-ready charts. |
| Accessibility | WCAG 2.2 AA, chart data tables, no color-only encoding. |
| Data retention | Per metric definition (retention and deletion required); regulator submission records per the regulator's rules (competent owner); no person-level outcome store beyond grants. |

---

## Observability & Operations

| Concern | Requirement |
|---------|-------------|
| Logs | Request id, route template, report class, outcome and reason code; never names, salaries, locations or cohort members. |
| Metrics | `alumni_metric_not_measured_total`, `alumni_report_suppressed_total` by reason, `alumni_geography_refused_total`, `alumni_regulator_rejected_total`, `alumni_wire_denied_total` by prerequisite; bounded cardinality. |
| Alerts | Any disclosure below the minimum cohort (must be zero; page immediately and trip the metric kill switch); an activated metric whose source evidence reference no longer resolves at the nightly check (warning within 24 hours); any wire initiation attempt (warning, since wire is disabled); `alumni_report_differencing_suspected_total` above 0 for one principal in 24 hours (warning). |
| SLO impact | None in V1 (not enabled). |
| Audit | See Security. |
| Runbook | "Metric claim withdrawn after correction", "Small-cohort disclosure detected" (contain: kill switch on the metric), "Regulator submission correction", "Wire attempt detected". |
| Support tooling | Reviewer sees definitions, evidence and suppression decisions; no tool can lower a minimum cohort for one report. |
| Verification evidence | Definition-completeness tests, suppression matrix including intersecting filters, wire prerequisite matrix, matrix of recovery proofs per enabled journey, mutation proofs, canonical battery receipt bound to the tree. |

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Network loss | Client error | Explicit offline state; nothing stored locally | Reads are repeatable | Retry |
| Provider outage (payment, SMS) | Provider health signal | Journey shows degraded; no new effect | Prior effect reconcilable | Operator reconciles |
| Partial write of a metric activation | Definition completeness check | Metric stays inactive | Activation is CAS on version | Retry |
| Duplicate submission to a regulator | Same dataset digest | Same receipt | Idempotent by (regulator, schema version, digest) | None |
| Concurrent source edits during a report | Cohort digest mismatch | Frozen cohort or typed conflict | Cohort frozen at request | Re-run |
| Lost provider response on contribution, refund or correction | Timeout | Indeterminate with reconciliation reference | One exact-money operation; original identity reconciled; no second charge | Reconcile |
| Revoked access / withdrawn grant | Read-time evaluation | Person removed from future projections | Projections recompute | Recompute |
| Capacity race | Reservation uniqueness | One reservation; other conflict | No fabricated attendance | Retry with new registration |
| Device loss / restore | Restore check | Revoked grants stay revoked; no recovery claim for unsynced bytes | Discrepancy signalled | Authorized appeal, revalidation, correction |
| Abusive posting / moderation appeal | Moderation state | Unsafe content unavailable; minimum appeal preserved | Lawful history kept | Appeal and correction |

---

## Rollout, Migration & Feature Flags

| Topic | Requirement |
|-------|-------------|
| Release-profile gating | Not enabled in FIRST_SCHOOL_PORTAL_V1; alumni rows are outside list A and the alumni and analytics-alumni routes are absent or denied. A later profile enables each outcome, chapter, mobile or provider capability individually with its own evidence. |
| Migration order | Expand: add definition, value, cohort, projection, chapter, submission, journey-evidence and wire-prerequisite tables with nothing activated; contract: retire administrative counts presented as outcomes. Reversible until contract. |
| Data import | None; no historical outcomes are imported or inferred. |
| Flags and kill switch | Each metric has its own kill switch; no global flag enables collection. Wire stays disabled unless every prerequisite exists. |
| Order of landing | D2 nonactivating policy (definition completeness, suppression, evidence requirements), D3 primitives in `alumni`, `analytics`, `integrations`, D4 joined dashboards and journey evidence, D5 matrix acceptance. |
| Rollback | Revert routes; definitions and values remain inert; claims withdrawn rather than edited. |

---

## Dependencies, Risks & Open Questions

**Upstream.** [Feature 50](feature-50-alumni-profile-consent.md) (grants), [Features 44-48](feature-45-alumni-directory-mentorship.md) (operations), Features 51, 52, 55, 56, LB-08, LB-26, OWNER-OUTCOME-001, OWNER-PROVIDER-001, `GRAPH-SETUP`, `BLUEPRINT-SEMANTICS`.

**Downstream.** Marketing claims (LB-27), regulator reporting, school leadership dashboards, any international or mobile alumni profile.

**Owner decisions.** OWNER-OUTCOME-001 (DECIDED), OWNER-PROVIDER-001 (DECIDED), LB-08 (OPEN), OWNER-UX-001 (OPEN for devices and surfaces), OWNER-FILE-001, OWNER-EXPORT-001. Alumni rows are `FULL_SCOPE_PROPOSAL_UNAPPROVED`.

| # | Risk | Mitigation |
|---|------|------------|
| R-1 | An administrative count is presented as an outcome | Label rule, `NOT_MEASURED` state, tests |
| R-2 | Small cohorts or filter combinations re-identify people | Minimum cohort with complementary suppression across filters |
| R-3 | Regulator schema reused across regulators | Versioned schema, authority and rejection tests |
| R-4 | Wire or mobile claims enabled by implication | Evidence-record requirement and disabled-by-default wire |
| R-5 | Recovery proofs left to sibling features and never run | The matrix is a D5 anchor here |

**Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (1) Minimum cohort and salary threshold values (LB-08, counsel); recommended default until decided: minimum cohort 10 for every disclosed aggregate and salary cell, with complementary suppression, matching the copy "Hidden: fewer than 10 people"; nothing is disclosed before the decision. (2) Which regulator, if any, applies to the first alumni profile (NITA is Kenya-specific; owner supplies the fact). (3) Whether any alumni journey is admitted for native or PWA (OWNER-UX-001). (4) PATH-GAP: D4 lists nineteen portal analytics and alumni pages but declares no portal test file; two existing alumni tests are added through `new_paths`.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-SUPPRESSION** (DECIDED-PENDING-EVIDENCE). Minimum cohort / suppression thresholds (31 Q4, 45 a, 49 Q1, 63 Q2, 87). **Decided value:** One platform rule, applied identically to rows, counts, totals, exports and error messages, with complementary suppression across filters: any aggregate that leaves the school's own authorised staff (alumni directory, outcomes, public, regulator or cross-school views) is suppressed below 10 people (deny mode: no rows and no count); staff-internal learner aggregates (class and cohort reports, grade distributions, participation indicators) are suppressed below 5 learners. Counsel or school policy may raise either floor, never lower it. Feature 45's differencing budget (at most 50 distinct filter combinations per principal per day) and 60-second withdrawal propagation apply to the alumni directory. Evidence that changes it: counsel's matrix or the school's signed policy setting a higher floor.
- **LB-04-FACTS** (OWNER-ONLY). Which real school pilots first and in which country (11, 28 Q1, 29 Q1, 62 Q2, 74, 49 Q2, 24)? **Decided value:** Owner-only fact: name the school's country by 2026-10-16 and its legal identity by 2026-10-23. Everything else (timezone, currency, language, jurisdiction, regulator) derives from it or comes from the principal. Until then no production cohort, and LB-07, LB-08, LB-29 and the cohort fields cannot finish. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-49-3** (DECIDED). Is any alumni journey admitted for native or PWA? **Decided value:** No.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | What this feature requires |
|-------|----------------------------|
| Unit | Definition completeness validator, denominator/nonresponse calculator, suppression and complementary suppression, coarse-geography limiter, regulator schema check, wire prerequisite check, journey-evidence validator. |
| Integration (real PostgreSQL) | Aggregates with mixed authority across two tenants and sibling leaves; intersecting-filter inference cases; idempotent regulator submission; capacity and lost-response recovery with the sibling features. |
| Contract (OpenAPI / generated clients) | Report DTOs with denominator, nonresponse, completeness and as-of fields; typed errors; freshness gate green. |
| Portal component (Vitest) | Dashboard shows "Not measured" and never a zero placeholder (`AlumniDashboard.test.tsx`); donations screen shows no completion claim (`AlumniDonations.test.tsx`). Both anchored through D4 `new_paths`. |
| End-to-end (Playwright) | Suppressed cells and the geography view. Not anchorable (PATH-GAP); verified manually when enabled. |
| Device (Flutter integration) | None in V1; native alumni journeys need exact admission. |
| Load / performance | Aggregate reads at tens of thousands of alumni; recompute batches. |
| Security | Cross-school and direct-object lookups, stale relationships, duplicate or swapped identities, consent withdrawal, small-cohort and subtraction attacks. |
| Mutation proof | Revert denominator rule, nonresponse separation, suppression, geography limit, provider-evidence requirement and wire disablement one at a time; each fails an anchor. |

**Gates that must pass:** backend tests with coverage 99/99/99/81, `tsc --noEmit`, lint 0/0, god-file caps (services at most 200 lines, controllers at most 150; analytics services are large, extract helpers), `openapi-freshness`, `bash scripts/ci-local-gates.sh`, semgrep ratchet, canonical battery (`docker info` first, then `node scripts/canonical-backend-verification.mjs run` and `check`).

---

## DevSecOps & Supply Chain

| STRIDE | Threat and control |
|--------|--------------------|
| Spoofing | Capabilities from the canonical principal; regulator submission authority checked. |
| Tampering | Frozen cohorts, versioned definitions and schemas, content-addressed datasets. |
| Repudiation | Audit of activation, report reads of sensitive classes, submissions and corrections. |
| Information disclosure | Minimum cohort, suppression, coarse geography, no person rows in aggregates. |
| Denial of service | Precomputed aggregates, budgets on expensive reports. |
| Elevation of privilege | Chapter or location consent cannot start a wire; research cohort cannot feed marketing. |

**OWASP mapping.** API Top 10: API1 BOLA, API3 property level, API4 resource consumption, API6 sensitive business flows (wire, bulk reports). ASVS V4, V8, V11, V13. Privacy: purpose limitation and data minimisation (BP-GLOBAL-AC-007).

**SAST/DAST/semgrep.** Rules: raw `SELECT` over alumni person rows in dashboards; response objects containing person identifiers in aggregate routes; `percentage` computed without a stated denominator in alumni code. Count never above `.semgrep-baseline`. DAST: subtraction and inference probes in staging when enabled (LB-34).

**Secrets.** Any provider or bank credential (future) stays in the secret store; none in code or logs. **Dependencies.** No new dependency; a charting library change needs licence, maintenance and CVE review. **SBOM / signed release.** Regulator schema versions are part of the artifact set bound by the release decision (ADR-007, proposed). **Least privilege.** Aggregate jobs use a read-only role for source tables and a write role only for aggregate tables.

---

## Code Quality & Consistency

- **Layering.** controller -> service (`alumni-stats.service.ts`, analytics services) -> helpers (new definition-completeness, suppression, geography and journey-evidence helpers) ; integrations via `integrations-country-config.service.ts`.
- **Error envelope.** Typed outcome codes via `DomainException`; no free-text 400s in new code.
- **Reuse.** Existing: `alumni/alumni-stats.service.ts` (currency grouping), `analytics/analytics-authorization-scope`-style helpers, `analytics/report-dataset-access.helper.ts`, `common/organization-scope.helper.ts`, `common/keyset-pagination.helper.ts`, `common/exact-money.decorator.ts`.
- **Naming.** `*_definitions`, `*_values`, `*_projection`; spec files beside units.
- **File-size caps.** Services at most 200 lines, controllers at most 150; the analytics module is large and must not grow existing capped files.
- **Generated code.** OpenAPI and projections only via pinned scripts.
- **Consistency with siblings.** Grant vocabulary from [Feature 50](feature-50-alumni-profile-consent.md); scoped totals from [Feature 52](feature-52-api-cohort-export.md); DTO style from [Feature 53](feature-53-api-dto-errors.md).

---

## UX Content, Design System & Accessibility

- **Components.** Portal (MUI v7, `sx`/`styled()`, no Tailwind): `Card` tiles with explicit labels, `Table` fallback for every chart, `Chip` status with text, `Alert` for "Not measured"; native (later): Material 3 equivalents.
- **Information architecture.** One **Alumni outcomes** area separate from the alumni records area; definitions and evidence for reviewers under it.
- **Copy.** "Not measured: no denominator rule has been approved." "62 of 200 responded (31%). The other 138 did not respond. Results may not represent them." "Hidden: fewer than 10 people." Never "unemployed" for non-response; never "complete" unless evidenced.
- **Localisation and RTL.** Keyed copy, English only in V1; region names localised; numbers and currency per profile; RTL-ready charts.
- **Responsive and low bandwidth.** Aggregates only; no map tiles of individuals; lazy chart loading; usable on 3G.
- **WCAG 2.2 AA checks.** Every chart has a text table, no color-only meaning, keyboard-focusable tiles, contrast 4.5:1, 24 CSS px targets, live-region updates. Tested with axe and a screen-reader pass; automated anchors for the remaining states wait on PATH-GAP.

---

## Compliance & Data Governance

| Topic | Position |
|-------|----------|
| Data classes and minimisation | Aggregates only for outcomes; salary and location are optional, consented, purpose-bound inputs; no person rows in reports. |
| Lawful basis and consent | Per metric and purpose (research, regulator, marketing, administrative); consent or another basis named by counsel; nonresponse is never a basis for inference (LB-08). |
| Retention and deletion | Per metric definition; withdrawal removes the person from future projections; regulator records per the regulator's rules. |
| Subject access / export | Handled manually through the school in V1 (counsel); exports follow Feature 52. |
| Cross-border transfer | Diaspora alumni abroad are served from the project region; abroad-location is a coarse consented projection; international wire is disabled and needs its own compliance analysis (sanctions/AML, FX) before any enablement. |
| Processor obligations | No new processor in V1; any payment or messaging provider needs processor terms and a transfer analysis first. |
| Audit trail | Activation, sensitive-class reads, submissions and corrections audited. |
| Links | LB-08, LB-26, OWNER-OUTCOME-001, OWNER-PROVIDER-001, LB-27 (public claims). |

---

## Documentation & Support

- **API documentation.** Swagger for outcome reports with denominator, nonresponse, completeness and as-of fields and the suppression behavior.
- **Guides.** "Defining an alumni measure" checklist (inventory, purpose, population, denominator, nonresponse, window, retention, minimum cohort, correction, kill switch); "Reading outcome reports honestly" for leadership; marketing claim guide (methodology and period required).
- **Runbooks.** Claim withdrawal, small-cohort disclosure, regulator correction, wire attempt detected.
- **Release notes.** State that alumni outcomes are not part of release 1 and that no outcome claim is made (OWNER-OUTCOME-001).
- **Training and support.** Staff are told what each label means; support never lowers a threshold for one report.

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature: 24.8 "Alumni Analytics & Reporting" (`BP-CAND-0726` span `BP-SPAN-1244`, line 7279; `BP-CAND-0727` span `BP-SPAN-1246`; `BP-CAND-0728` span `BP-SPAN-1248`), 24.9 "African Context for Alumni" (`BP-CAND-0729` span `BP-SPAN-1250`, line 7318; `BP-CAND-0730` span `BP-SPAN-1252`; `BP-CAND-0731` span `BP-SPAN-1254`, line 7336) and the chapter's closing availability and acceptance boundary (`BP-CAND-0732` span `BP-SPAN-1256`, line 7345; `BP-CAND-0733` span `BP-SPAN-1257`, line 7349). All candidates are `ACCEPTED`; every requirement is `APPROVED_REQUIREMENT` under `FULL_SCOPE_PROPOSAL_UNAPPROVED` with all twelve profile cells `PENDING` (`BP-BLUEPRINT-0727-001` and `-0728-001` and `-0731-001` are atomic requirements).

| # | Blueprint statement | Counter-evidence or conflicting source | Resolution |
|---|---------------------|----------------------------------------|------------|
| 1 | "No metric below is collected by default" | Live `AlumniStatsService` computes counts by decade, donation totals and returns `mentors: 0, publicProfiles: 0` as if measured | RESOLVED as a requirement (FR-001, FR-002); the live counts are administrative records and are relabelled; zero placeholders become `NOT_MEASURED` |
| 2 | "Engagement: active alumni portal users" and other engagement metrics | LB-26 allows no product analytics (PostHog off), no browser telemetry in V1; alumni logins do not exist | RESOLVED in favor of LB-26: engagement metrics are not collectable in V1; any later one needs an event inventory and a telemetry decision |
| 3 | "Average contribution amount" and "Total donations by year" | `AlumniStatsService` currency tests prove grouping by currency and unknown historical currency; money must be exact decimal in one currency (BP-GLOBAL-AC-006) | RESOLVED: figures state currency and cohort; averages are labelled as such; contributions are owned by feature 44 |
| 4 | "Salary distribution ... avoid exposing identifiable averages" | No salary field exists in `alumni_employment` today | RESOLVED: no salary collection exists; adding one requires an approved purpose and threshold (open decision LB-08) |
| 5 | "NITA is one Kenya-specific regulator candidate" | FIRST_SCHOOL_PORTAL_V1 names no country in the draft; Kenya is a candidate, not a fact (LB-04) | OPEN, decision LB-04/LB-08: which regulator, if any, applies; no schema assumed |
| 6 | "M-Pesa donations, SMS reminders and WhatsApp/community links only through the separately approved provider ... gates" | OWNER-PROVIDER-001: Resend only; payment and messaging providers disabled; CLAUDE.md rule 7: provider names are candidates | RESOLVED in favor of OWNER-PROVIDER-001: no such capability exists in release 1; claims need evidence |
| 7 | "International wire transfer is a disabled provider/settlement candidate" | No bank or wire code exists; `payment_gateways` config is per-country mobile money | RESOLVED: remains disabled; FR-008 and FR-009 define prerequisites |
| 8 | Chapter 24 "is not evidence that the capability is implemented, enabled, or production-ready" | Portal pages for alumni exist (`AlumniDashboard.tsx`, `AlumniDonations.tsx`, ...) and look functional | RESOLVED: pages do not count as completion (FR-012); in V1 they are absent or denied |
| 9 | OWNER-OUTCOME-001: any value or efficacy claim by the controlled release | Alumni outcome claims are a separate class from the pilot hypothesis | RESOLVED: no outcome claim in V1; alumni outcomes are non-activating specifications only |
| 10 | Offline boundary: connected-only or signed cached projection per journey | V1 is online-only; no alumni journey enabled | RESOLVED as not applicable to V1; kept as FR-013 for a later profile |
| 11 | PATH-GAP: D4 lists 19 portal pages (`AlumniDashboard.tsx`, analytics pages, `GoogleSSOSetup.tsx`) but declares no portal test file | Graph grammar admits an anchor only in a declared write path; existing portal tests `AlumniDashboard.test.tsx` and `AlumniDonations.test.tsx` exist under `apps/portal/src/tests/pages/alumni/` | PARTLY RESOLVED: those two files carry the D4 anchors for `BP-BLUEPRINT-0726-AC-001` and `BP-BLUEPRINT-0732-AC-001` through D4 `new_paths`; the other analytics and alumni page states stay OPEN, owner: graph catalogue reconciliation, and are verified manually |

No contradiction with FIRST_SCHOOL_PORTAL_V1 or the owner decisions of 2026-10-07: alumni is outside list A, OWNER-OUTCOME-001 and OWNER-PROVIDER-001 keep outcome and provider claims out of release 1. Neighbouring existing cases: `alumni-stats.service.spec.ts` (currency grouping, unknown historical currency never defaulted to KES), `alumni-employment.controller.spec.ts`, `alumni-contributions.controller.spec.ts`, `analytics-scope-and-money.spec.ts`, `integrations-country-config.service.spec.ts`.

---

## Acceptance Criteria (Gherkin)

### US-49.1 — No metric is collected or called complete without its basis

#### Scenario: Alumni dashboard enabled without inventory, denominator or nonresponse rule (BP-BLUEPRINT-0726-AC-001; requirement BP-BLUEPRINT-0726-001)
*   **Given** an alumni dashboard with no lawful event inventory and no denominator or nonresponse rule
*   **When** I enable it
*   **And** I activate a measure with a missing source or nonresponse element
*   **And** I issue a correction
*   **Then** no metric is collected or labelled complete
*   **And** each activated measure binds its approved population, window, retention and deletion, minimum-cohort access, correction and kill switch
*   **And** missing authority denies collection
*   **And** missing source or nonresponse evidence prevents a complete label
*   **And** the correction withdraws the unsupported claim

### US-49.2 — Employment and salary outcomes use honest denominators

#### Scenario: Employment cohort with nonrespondents and identifying salary aggregates (BP-BLUEPRINT-0727-AC-001; requirement BP-BLUEPRINT-0727-001)
*   **Given** an employment cohort in which some alumni did not respond
*   **When** I include nonrespondents in the cohort
*   **And** I request salary figures
*   **Then** nonresponse is reported distinctly and the approved denominator is used
*   **And** identifying salary aggregates are suppressed
*   **And** the report binds the exact cohort, period, provenance and nonresponse or selection-bias limits
*   **And** industries and achievements use their separately authorized fields
*   **And** an unsupported complete-population claim does not publish

### US-49.3 — Geography is coarse, consented and cohort-protected

#### Scenario: Precise-person map from consented country data and a regional chapter (BP-BLUEPRINT-0728-AC-001; requirement BP-BLUEPRINT-0728-001)
*   **Given** alumni who consented to country-level location only
*   **When** I build a precise-person map
*   **And** a separately approved regional chapter uses the coarse location and a cohort and purpose grant
*   **And** the geography projection is suppressed or unavailable
*   **Then** the unsupported precision is refused
*   **And** minimum-cohort controls apply
*   **And** a suppressed or unavailable projection cannot silently create chapter membership
*   **And** it cannot reveal a precise-person map or claim chapter implementation

### US-49.4 — Mobile and provider claims need the exact journey and provider evidence

#### Scenario: Mobile-ready claim because the portal is responsive (BP-BLUEPRINT-0729-AC-001; requirement BP-BLUEPRINT-0729-001)
*   **Given** a responsive alumni portal
*   **When** I mark the alumni experience mobile-ready, native, PWA, M-Pesa, SMS or WhatsApp
*   **Then** the claim is refused
*   **And** native or PWA and provider claims require the exact admitted journeys and provider evidence

#### Scenario: International chapters allowed, then a wire for an unknown country, account or currency (BP-BLUEPRINT-0730-AC-001; requirement BP-BLUEPRINT-0730-001)
*   **Given** international chapters are allowed
*   **When** I initiate a wire under an unknown country, account or currency
*   **And** an approved input becomes stale while an earlier wire may have taken effect
*   **Then** wire settlement stays independently disabled without authoritative compliance and recovery evidence
*   **And** a missing or stale input denies a new effect
*   **And** reconciliation of a possible prior effect is preserved
*   **And** chapter or coarse abroad-location consent supplies no wire authority

### US-49.5 — Regulator submissions are versioned and nonresponse is not unemployment

#### Scenario: NITA-formatted outcomes for another regulator and nonresponse classified as unemployment (BP-BLUEPRINT-0731-AC-001; requirement BP-BLUEPRINT-0731-001)
*   **Given** outcomes prepared in the NITA format
*   **And** nonrespondents in a cohort
*   **When** I submit them to another regulator
*   **And** I classify nonresponse as unemployment
*   **And** marketing requests an outcome claim
*   **Then** the schema and denominator assumption are rejected
*   **And** lawful correction receipts are retained
*   **And** a regulator submission uses only its current minimum lawful dataset, schema and exact submission authority
*   **And** a marketing claim needs valid authorized aggregation with methodology and period and shows no identifiable profile

### US-49.6 — Availability and completion claims follow real evidence

#### Scenario: Populated alumni screens and donation prototypes (BP-BLUEPRINT-0732-AC-001; requirement BP-BLUEPRINT-0732-001)
*   **Given** alumni screens populated with sample data and a donation prototype
*   **When** I assess completion
*   **Then** completion remains unsupported
*   **And** it needs actual consent, privacy, money and release evidence

#### Scenario: Per-journey disclosure, identity, capacity, payment, moderation and recovery matrix (BP-BLUEPRINT-0733-AC-001; requirement BP-BLUEPRINT-0733-001)
*   **Given** an enabled alumni journey that is explicitly connected-only or uses a bounded signed cached projection
*   **When** I exercise field withdrawal, intersecting filters, identity replay, cross-school and direct-object lookup, stale relationships, duplicate or swapped identities and consent withdrawal
*   **And** I race event capacity and lose provider responses during contribution, refund and correction
*   **And** I submit an abusive job posting, challenge moderation on appeal, lose a device and restore a backup
*   **Then** each enabled operation has its own exact outcome and recovery proof
*   **And** an effect without current server authority is refused unless that exact typed offline operation is independently admitted and cache possession supplies no authority
*   **And** wrong scope or revoked access is denied without person-presence leakage
*   **And** identity, disclosure and inference denials signal and reverify identity or propagate the restriction across lookup, count, export, cache and queued communication
*   **And** one authorized reservation or exact-money operation is retained with an explicit indeterminate state and reconciled without another charge or fabricated attendance
*   **And** unsafe disclosure stays unavailable, minimum appeal and lawful history are preserved, revoked grants are not resurrected and missing unsynced bytes are not claimed recovered
*   **And** moderation, custody and restore discrepancies are signalled with authorized appeal, revalidation and correction

---

## Test Coverage Map

One row per ac_map entry of every graph task. Anchors are the graph grammar; the same list is in `features/anchors/BPB-ALUMNI-OUTCOMES-INTERNATIONAL.json`. D1 is a specification task and uses only `SPEC-CASE requirement-trace`. D2 and D5 use the new files `backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts` and `backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts`; D3 and D4 use files declared in their write paths. Existing portal test files named in the D4 anchors (`apps/portal/src/tests/pages/alumni/AlumniDashboard.test.tsx`, `apps/portal/src/tests/pages/alumni/AlumniDonations.test.tsx`) are not in the D4 write paths; they are listed in `new_paths` for D4, as the other lanes do, pending catalogue reconciliation. Every other UI state has no declared test path and is recorded as PATH-GAP (see Blueprint Reconciliation).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Alumni dashboard enabled without inventory, denominator or nonresponse rule | D1 | `BP-BLUEPRINT-0726-001` | `BP-BLUEPRINT-0726-AC-001` | `SPEC-CASE requirement-trace` |
| Employment cohort with nonrespondents and identifying salary aggregates | D1 | `BP-BLUEPRINT-0727-001` | `BP-BLUEPRINT-0727-AC-001` | `SPEC-CASE requirement-trace` |
| Precise-person map from consented country data and a regional chapter | D1 | `BP-BLUEPRINT-0728-001` | `BP-BLUEPRINT-0728-AC-001` | `SPEC-CASE requirement-trace` |
| Mobile-ready claim because the portal is responsive | D1 | `BP-BLUEPRINT-0729-001` | `BP-BLUEPRINT-0729-AC-001` | `SPEC-CASE requirement-trace` |
| International chapters allowed, then a wire for an unknown country, account or currency | D1 | `BP-BLUEPRINT-0730-001` | `BP-BLUEPRINT-0730-AC-001` | `SPEC-CASE requirement-trace` |
| NITA-formatted outcomes for another regulator and nonresponse classified as unemployment | D1 | `BP-BLUEPRINT-0731-001` | `BP-BLUEPRINT-0731-AC-001` | `SPEC-CASE requirement-trace` |
| Populated alumni screens and donation prototypes | D1 | `BP-BLUEPRINT-0732-001` | `BP-BLUEPRINT-0732-AC-001` | `SPEC-CASE requirement-trace` |
| Per-journey disclosure, identity, capacity, payment, moderation and recovery matrix | D1 | `BP-BLUEPRINT-0733-001` | `BP-BLUEPRINT-0733-AC-001` | `SPEC-CASE requirement-trace` |
| Alumni dashboard enabled without inventory, denominator or nonresponse rule | D2 | `BP-BLUEPRINT-0726-001` | `BP-BLUEPRINT-0726-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL policy input BP-BLUEPRINT-0726-AC-001 requires a metric definition to carry inventory, purpose, population, denominator, nonresponse, window, retention, minimum cohort, correction and kill switch` |
| Employment cohort with nonrespondents and identifying salary aggregates | D2 | `BP-BLUEPRINT-0727-001` | `BP-BLUEPRINT-0727-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL policy input BP-BLUEPRINT-0727-AC-001 binds an outcome cohort period provenance and nonresponse limits and forbids a fabricated denominator` |
| Precise-person map from consented country data and a regional chapter | D2 | `BP-BLUEPRINT-0728-001` | `BP-BLUEPRINT-0728-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL policy input BP-BLUEPRINT-0728-AC-001 limits geography to a consented coarse level with a minimum cohort and no chapter inference` |
| Mobile-ready claim because the portal is responsive | D2 | `BP-BLUEPRINT-0729-001` | `BP-BLUEPRINT-0729-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL policy input BP-BLUEPRINT-0729-AC-001 requires the exact admitted journey and provider evidence record before a mobile native pwa or provider claim` |
| International chapters allowed, then a wire for an unknown country, account or currency | D2 | `BP-BLUEPRINT-0730-001` | `BP-BLUEPRINT-0730-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL policy input BP-BLUEPRINT-0730-AC-001 lists the wire prerequisites and denies a new effect when any is missing or stale while preserving reconciliation` |
| NITA-formatted outcomes for another regulator and nonresponse classified as unemployment | D2 | `BP-BLUEPRINT-0731-001` | `BP-BLUEPRINT-0731-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL policy input BP-BLUEPRINT-0731-AC-001 versions each regulator schema and minimum dataset and rejects nonresponse as unemployment` |
| Populated alumni screens and donation prototypes | D2 | `BP-BLUEPRINT-0732-001` | `BP-BLUEPRINT-0732-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL policy input BP-BLUEPRINT-0732-AC-001 ties availability and completion claims to consent privacy money and release evidence` |
| Per-journey disclosure, identity, capacity, payment, moderation and recovery matrix | D2 | `BP-BLUEPRINT-0733-001` | `BP-BLUEPRINT-0733-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL policy input BP-BLUEPRINT-0733-AC-001 requires each enabled journey to select connected-only or a signed cached projection with its own recovery proof` |
| Alumni dashboard enabled without inventory, denominator or nonresponse rule | D3 | `BP-BLUEPRINT-0726-001` | `BP-BLUEPRINT-0726-AC-001` | `JEST-CASE backend/src/alumni/alumni-stats.service.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL primitive BP-BLUEPRINT-0726-AC-001 collects nothing and labels no metric complete when the definition lacks inventory, denominator or nonresponse rule and withdraws an unsupported claim on correction` |
| Employment cohort with nonrespondents and identifying salary aggregates | D3 | `BP-BLUEPRINT-0727-001` | `BP-BLUEPRINT-0727-AC-001` | `JEST-CASE backend/src/alumni/alumni-employment.controller.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL primitive BP-BLUEPRINT-0727-AC-001 reports nonresponse distinctly uses the approved denominator and suppresses identifying salary aggregates` |
| Precise-person map from consented country data and a regional chapter | D3 | `BP-BLUEPRINT-0728-001` | `BP-BLUEPRINT-0728-AC-001` | `JEST-CASE backend/src/alumni/alumni-list.helper.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL primitive BP-BLUEPRINT-0728-AC-001 refuses a precise person map from consented country data and applies minimum cohort controls including intersecting filters` |
| Mobile-ready claim because the portal is responsive | D3 | `BP-BLUEPRINT-0729-001` | `BP-BLUEPRINT-0729-AC-001` | `JEST-CASE backend/src/integrations/integrations-messaging-test.service.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL primitive BP-BLUEPRINT-0729-AC-001 refuses a mobile ready or provider claim without the exact admitted journey and provider evidence` |
| International chapters allowed, then a wire for an unknown country, account or currency | D3 | `BP-BLUEPRINT-0730-001` | `BP-BLUEPRINT-0730-AC-001` | `JEST-CASE backend/src/integrations/integrations.service.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL primitive BP-BLUEPRINT-0730-AC-001 keeps international wire settlement disabled without country currency account ownership compliance fees callback refund and recovery inputs` |
| NITA-formatted outcomes for another regulator and nonresponse classified as unemployment | D3 | `BP-BLUEPRINT-0731-001` | `BP-BLUEPRINT-0731-AC-001` | `JEST-CASE backend/src/analytics/report-datasets.service.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL primitive BP-BLUEPRINT-0731-AC-001 rejects a regulator submission built for another regulator schema and any classification of nonresponse as unemployment` |
| Populated alumni screens and donation prototypes | D3 | `BP-BLUEPRINT-0732-001` | `BP-BLUEPRINT-0732-AC-001` | `JEST-CASE backend/src/alumni/alumni.module.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL primitive BP-BLUEPRINT-0732-AC-001 keeps completion unsupported for populated screens and donation prototypes without consent privacy money and release evidence` |
| Per-journey disclosure, identity, capacity, payment, moderation and recovery matrix | D3 | `BP-BLUEPRINT-0733-001` | `BP-BLUEPRINT-0733-AC-001` | `JEST-CASE backend/src/alumni/alumni-events.service.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL primitive BP-BLUEPRINT-0733-AC-001 races event capacity and retains one authorized reservation with an explicit conflict and no fabricated attendance` |
| Alumni dashboard enabled without inventory, denominator or nonresponse rule | D4 | `BP-BLUEPRINT-0726-001` | `BP-BLUEPRINT-0726-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/alumni/AlumniDashboard.test.tsx::BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey BP-BLUEPRINT-0726-AC-001 an alumni dashboard without an approved definition shows not measured and never a zero placeholder or a complete label` |
| Employment cohort with nonrespondents and identifying salary aggregates | D4 | `BP-BLUEPRINT-0727-001` | `BP-BLUEPRINT-0727-AC-001` | `JEST-CASE backend/src/analytics/analytics-scope-and-money.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey BP-BLUEPRINT-0727-AC-001 an employment report binds cohort period provenance and selection bias limits and never claims complete population coverage` |
| Precise-person map from consented country data and a regional chapter | D4 | `BP-BLUEPRINT-0728-001` | `BP-BLUEPRINT-0728-AC-001` | `JEST-CASE backend/src/alumni/alumni.controller.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey BP-BLUEPRINT-0728-AC-001 a suppressed geography projection cannot create chapter membership or claim chapter implementation` |
| Mobile-ready claim because the portal is responsive | D4 | `BP-BLUEPRINT-0729-001` | `BP-BLUEPRINT-0729-AC-001` | `JEST-CASE backend/src/integrations/integrations-test.service.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey BP-BLUEPRINT-0729-AC-001 a responsive portal alone never marks the alumni experience mobile ready` |
| International chapters allowed, then a wire for an unknown country, account or currency | D4 | `BP-BLUEPRINT-0730-001` | `BP-BLUEPRINT-0730-AC-001` | `JEST-CASE backend/src/integrations/integrations-credentials.service.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey BP-BLUEPRINT-0730-AC-001 chapter or abroad location consent supplies no wire authority and a possible prior effect stays reconcilable` |
| NITA-formatted outcomes for another regulator and nonresponse classified as unemployment | D4 | `BP-BLUEPRINT-0731-001` | `BP-BLUEPRINT-0731-AC-001` | `JEST-CASE backend/src/analytics/report-dataset-access.helper.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey BP-BLUEPRINT-0731-AC-001 correction receipts are retained and a marketing claim needs methodology period and valid aggregation` |
| Populated alumni screens and donation prototypes | D4 | `BP-BLUEPRINT-0732-001` | `BP-BLUEPRINT-0732-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/alumni/AlumniDonations.test.tsx::BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey BP-BLUEPRINT-0732-AC-001 a populated donations screen and a donation prototype show no completion or availability claim without consent privacy money and release evidence` |
| Per-journey disclosure, identity, capacity, payment, moderation and recovery matrix | D4 | `BP-BLUEPRINT-0733-001` | `BP-BLUEPRINT-0733-AC-001` | `JEST-CASE backend/src/alumni/alumni-contributions.controller.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey BP-BLUEPRINT-0733-AC-001 a lost provider response during contribution or refund retains one exact money operation with an indeterminate state and reconciles the original identity` |
| Alumni dashboard enabled without inventory, denominator or nonresponse rule | D5 | `BP-BLUEPRINT-0726-001` | `BP-BLUEPRINT-0726-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL acceptance BP-BLUEPRINT-0726-AC-001 an enabled dashboard without inventory or denominator collects no event and labels no metric complete` |
| Employment cohort with nonrespondents and identifying salary aggregates | D5 | `BP-BLUEPRINT-0727-001` | `BP-BLUEPRINT-0727-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL acceptance BP-BLUEPRINT-0727-AC-001 nonrespondents are included in the denominator and identifying salary cells are suppressed` |
| Precise-person map from consented country data and a regional chapter | D5 | `BP-BLUEPRINT-0728-001` | `BP-BLUEPRINT-0728-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL acceptance BP-BLUEPRINT-0728-AC-001 a precise person map is refused and a suppressed projection never creates chapter membership` |
| Mobile-ready claim because the portal is responsive | D5 | `BP-BLUEPRINT-0729-001` | `BP-BLUEPRINT-0729-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL acceptance BP-BLUEPRINT-0729-AC-001 no mobile native pwa mpesa sms or whatsapp claim exists without journey and provider evidence` |
| International chapters allowed, then a wire for an unknown country, account or currency | D5 | `BP-BLUEPRINT-0730-001` | `BP-BLUEPRINT-0730-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL acceptance BP-BLUEPRINT-0730-AC-001 wire initiation is denied for every missing input variant while reconciliation of a prior effect stays available` |
| NITA-formatted outcomes for another regulator and nonresponse classified as unemployment | D5 | `BP-BLUEPRINT-0731-001` | `BP-BLUEPRINT-0731-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL acceptance BP-BLUEPRINT-0731-AC-001 another regulator schema and nonresponse as unemployment are rejected and correction receipts are retained` |
| Populated alumni screens and donation prototypes | D5 | `BP-BLUEPRINT-0732-001` | `BP-BLUEPRINT-0732-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL acceptance BP-BLUEPRINT-0732-AC-001 populated screens and donation prototypes never count as completion` |
| Per-journey disclosure, identity, capacity, payment, moderation and recovery matrix | D5 | `BP-BLUEPRINT-0733-001` | `BP-BLUEPRINT-0733-AC-001` | `JEST-CASE backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts::BPB-ALUMNI-OUTCOMES-INTERNATIONAL acceptance BP-BLUEPRINT-0733-AC-001 every enabled journey passes the withdrawal inference identity capacity refund moderation and device loss matrix` |

**Existing cases reused (verified present in the live repository when this spec was written):**

- none; every D3/D4 anchor names a new case to be added to a declared spec file

All other anchors are new cases to be written; the existing neighbours that cover part of the behavior are cited in the Blueprint Reconciliation section.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 49 from @features/feature-49-alumni-outcomes-international.md on branch `feature/49-alumni-outcomes-international`.

Work layer by layer in graph order: D2 policy-input boundary (nonactivating), D3 server primitives, D4 joined journey, D5 acceptance. Do not start a phase before its predecessor evidence exists.
Map every Gherkin scenario to its anchors in the Test Coverage Map and in features/anchors/BPB-ALUMNI-OUTCOMES-INTERNATIONAL.json; every anchor must exist and pass in its canonical check. Reuse the existing cases listed there.
Respect CLAUDE.md: tenant plus school/resource predicates inside the query, DTO validation, OpenAPI regeneration, MUI on web, Flutter native, no direct Supabase calls from clients, no new feature activation without a signed release profile.

Do not implement behavior not in this spec. Anything marked OPEN stays denied or disabled until its decision id is answered.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-ALUMNI-OUTCOMES-INTERNATIONAL.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- None: every file this feature edits is already a declared write path, and its new tests are listed under `new_paths`.

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] every FR (FR-001 to FR-017, and FR-018 at the end of this file) is satisfied and every Success Criterion (SC-001 to SC-007) is met, with retained evidence
- [ ] mutation proof (revert, watch fail, restore, watch pass) is retained for each control named in the Success Criteria
- [ ] every OPEN item has a recorded decision id or stays denied/disabled; nothing here is claimed ENABLED or released
- [ ] no alumni metric is collected and no outcome, regional, mobile or international claim is made in the V1 build; `/admin/alumni` and `/support/alumni` are absent or denied

---

## Out of Scope

- Enabling any alumni operation, metric, chapter, regulator submission, mobile or provider capability in release 1 — alumni rows are outside list A; OWNER-OUTCOME-001 forbids outcome claims in V1; OWNER-PROVIDER-001 allows email only.
- Alumni profile, consent, field and purpose grants — [Feature 50](feature-50-alumni-profile-consent.md).
- Directory search, minimum-cohort filtering and mentorship — [Feature 45](feature-45-alumni-directory-mentorship.md); contributions — [Feature 44](feature-44-alumni-contribution-model.md); events and capacity — [Feature 46](feature-46-alumni-event-model.md); jobs, newsletters and community links — [Feature 47](feature-47-alumni-jobs-community.md); onboarding — [Feature 48](feature-48-alumni-onboarding-events-contribution.md). This feature verifies their recovery proofs across journeys but does not implement their operations.
- Provider contracts for M-Pesa, MTN MoMo, Airtel Money, SMS gateways, WhatsApp and bank wires — provider features; named providers are candidates, not availability claims.
- Regulator schemas and legal wording (NITA or any other) — competent owner and counsel; no schema is assumed here.
- Product analytics, session replay and portal telemetry — kept off by LB-26.
- Scoped totals, exports and retrieval — [Feature 52](feature-52-api-cohort-export.md); provider callbacks and abuse budgets — [Feature 55](feature-55-api-provider-observability.md); replay semantics — [Feature 56](feature-56-api-replay.md).
- Native or PWA alumni journeys and offline cached projections (V1 is online-only) and the remaining portal test files (PATH-GAP); any activation or release claim.

---

## Release Status

| Row / control | Status |
|---------------|--------|
| `BP-BLUEPRINT-0726-001` to `BP-BLUEPRINT-0733-001` (alumni outcomes, geography, mobile, international, regulator, claims, recovery) | `FULL_SCOPE_PROPOSAL_UNAPPROVED`; outside the 46 list-A rows; disabled in FIRST_SCHOOL_PORTAL_V1. All twelve profile cells `PENDING`; wait on LB-06, LB-08 and owner approval. |
| Alumni dashboards and routes | Absent or denied in the V1 build (`BP-RELEASE-AC-001`). |
| Outcome and efficacy claims | None in V1 (OWNER-OUTCOME-001, DECIDED). |
| M-Pesa, SMS, WhatsApp, push, native, PWA, international wire | Disabled; require exact journey and provider evidence in a later profile (OWNER-PROVIDER-001). |
| Regulator submission (for example NITA) | Waiting on the owner's fact about the applicable regulator and on counsel. |
| Alumni engagement analytics | Not collectable in V1 (LB-26: no product analytics). |

**Activation blockers from the register (generated).** 8 of the 8 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only when all three parts below hold on the exact artifact; this document alone produces none of them.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- Requirement text is `BP-BLUEPRINT-0726-001` to `BP-BLUEPRINT-0733-001` with eight acceptance criteria; BLUEPRINT.md 24.8 and 24.9 spans `BP-SPAN-1244` to `BP-SPAN-1257` are quoted, including the chapter caveat that it is a capability target, not evidence.
- It agrees with OWNER-OUTCOME-001, OWNER-PROVIDER-001, LB-26 and FIRST_SCHOOL_PORTAL_V1 (alumni outside list A); conflicts with the live statistics placeholders and the Blueprint metric list are recorded.
- The starting point was checked against code: `AlumniStatsService` and its currency cases, the alumni employment controller, the country config service and the portal alumni pages.

Evidence that would prove it wrong (falsifiers):

- A metric collected or labelled complete without an approved definition, or a zero placeholder shown as a measurement, falsifies FR-001 and FR-002.
- A report with nonrespondents merged into an outcome, a fabricated denominator or an identifying salary cell falsifies FR-003 and FR-004.
- A precise-person map, a sub-minimum cohort disclosure or an inferred chapter member falsifies FR-005 and FR-006.
- A mobile, native, PWA or provider claim without the exact journey and provider evidence, or a wire initiated with a missing input, falsifies FR-007 to FR-009.
- A regulator schema reused across regulators, or nonresponse counted as unemployment, falsifies FR-010 and FR-011.
- A cache or offline copy used as authority, or a recovery case with no defined result, falsifies FR-013 and FR-014.

### 2. Implementation conformance

Chain per requirement (requirement, acceptance criterion, decision, implementation boundary, independent evidence, production signal, recovery control). Signal, recovery and verification wording is taken from the graph plan for `PRODUCT-D1-BPB-ALUMNI-OUTCOMES-INTERNATIONAL`:

- **Production signal (plan):** outcome_denominator_missing, small_cohort_suppressed and international_operation_denied
- **Recovery control (plan):** Withdraw unsupported reports/claims, reconcile source/correction requests and contain wire effects under authentic account-specific recovery.
- **Verification recipe (plan):** Compute employment outcomes with nonresponse/small cohorts, request precise geography and initiate an unapproved international wire; assert truthful denominators, coarse authorized data and independent provider gates.

| Requirement | Acceptance criteria | Decision | Implementation boundary | Independent evidence |
|-------------|---------------------|----------|-------------------------|----------------------|
| `BP-BLUEPRINT-0726-001` | `BP-BLUEPRINT-0726-AC-001` | `DECISION::BP-BLUEPRINT-0726-001` | `backend/src/alumni/**`, `backend/src/analytics/**` and `backend/src/integrations/**` (definitions, reports, suppression, evidence, wire gate); alumni and analytics portal pages in the D4 set | `backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0727-001` | `BP-BLUEPRINT-0727-AC-001` | `DECISION::BP-BLUEPRINT-0727-001` | `backend/src/alumni/**`, `backend/src/analytics/**` and `backend/src/integrations/**` (definitions, reports, suppression, evidence, wire gate); alumni and analytics portal pages in the D4 set | `backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0728-001` | `BP-BLUEPRINT-0728-AC-001` | `DECISION::BP-BLUEPRINT-0728-001` | `backend/src/alumni/**`, `backend/src/analytics/**` and `backend/src/integrations/**` (definitions, reports, suppression, evidence, wire gate); alumni and analytics portal pages in the D4 set | `backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0729-001` | `BP-BLUEPRINT-0729-AC-001` | `DECISION::BP-BLUEPRINT-0729-001` | `backend/src/alumni/**`, `backend/src/analytics/**` and `backend/src/integrations/**` (definitions, reports, suppression, evidence, wire gate); alumni and analytics portal pages in the D4 set | `backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0730-001` | `BP-BLUEPRINT-0730-AC-001` | `DECISION::BP-BLUEPRINT-0730-001` | `backend/src/alumni/**`, `backend/src/analytics/**` and `backend/src/integrations/**` (definitions, reports, suppression, evidence, wire gate); alumni and analytics portal pages in the D4 set | `backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0731-001` | `BP-BLUEPRINT-0731-AC-001` | `DECISION::BP-BLUEPRINT-0731-001` | `backend/src/alumni/**`, `backend/src/analytics/**` and `backend/src/integrations/**` (definitions, reports, suppression, evidence, wire gate); alumni and analytics portal pages in the D4 set | `backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0732-001` | `BP-BLUEPRINT-0732-AC-001` | `DECISION::BP-BLUEPRINT-0732-001` | `backend/src/alumni/**`, `backend/src/analytics/**` and `backend/src/integrations/**` (definitions, reports, suppression, evidence, wire gate); alumni and analytics portal pages in the D4 set | `backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0733-001` | `BP-BLUEPRINT-0733-AC-001` | `DECISION::BP-BLUEPRINT-0733-001` | `backend/src/alumni/**`, `backend/src/analytics/**` and `backend/src/integrations/**` (definitions, reports, suppression, evidence, wire gate); alumni and analytics portal pages in the D4 set | `backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-outcomes-international-policy-helper.spec.ts`; D3/D4 cases above |

**Detect, contain, reverse.**

- **Detect.** `alumni_metric_not_measured_total`, `alumni_report_suppressed_total`, `alumni_geography_refused_total`, `alumni_regulator_rejected_total`, `alumni_wire_denied_total`, small-cohort disclosure alert (must be zero).
- **Contain.** Release admission denies alumni operations; per-metric kill switch; wire disabled unless every prerequisite exists; no global collection flag.
- **Reverse.** Revert routes; definitions and values remain inert; claims are withdrawn by revocation, not edited; regulator corrections are new receipts.

### 3. Completion path

| State | What makes it true for this feature |
|-------|-------------------------------------|
| IMPLEMENTED | Every D2 to D5 anchor in `features/anchors/BPB-ALUMNI-OUTCOMES-INTERNATIONAL.json` is written and the code has landed through short-lived `feature/49-*` branches into `dev` by pull request; D2 first, then D3, D4 and D5, each from current `dev`. |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: backend battery run then check (Docker daemon verified first), coverage gate 99/99/99/81, `tsc --noEmit`, lint, OpenAPI freshness, the semgrep ratchet, and the retained revert-fail-restore-pass mutation log for each guard named in the Success Criteria. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H are valid (MASTERPIECE_WORKFLOW); the sweep counter proves this state only. |
| RELEASE-READY | Not applicable to release 1 (alumni disabled, no outcome claim). For a later alumni profile: LB-08 matrix and regulator facts supplied, thresholds set, journeys admitted with provider evidence where relevant, exact artifact smoke-tested in staging, recovery-proof matrix green. |
| PRODUCTION-COMPLETE | Not claimable in release 1. For a later profile it is reached when enabled journeys run in production with zero sub-minimum disclosures, zero unsupported completeness labels and every recovery case defined and observed through an observation window of at least 28 days from that profile's activation (the OWNER-OPS-001 convention), with follow-ups owned. |

**Owned follow-ups and FIXED-NOT-LIVE.** Nothing here may be called FIXED-NOT-LIVE without a named owner action:

- Regulator applicability and schema facts (for example NITA): owner Milton Adina with counsel; LB-04/LB-08.
- Minimum cohort, salary threshold and retention values: LB-08.
- Admission of any native, PWA or provider journey: OWNER-UX-001 and OWNER-PROVIDER-001 for a later profile.
- Relabelling or removing live administrative counts presented as outcomes: alumni module; FIXED-NOT-LIVE until done.
- PATH-GAP catalogue reconciliation for portal test paths: graph lane.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---

## Governed wire prerequisite lifecycle (FR-018)

- **FR-018** (BP-BLUEPRINT-0730-001; narrows FR-008 and FR-009): A wire prerequisite MUST be data entered through a two-person lifecycle and MUST never be seeded, defaulted or invented.
  1. **Draft.** A person holding the module capability drafts every element (country, currency, the five references, verification time, validity end, policy version and reason). A draft supplies no wire authority. A draft replayed under the same intent is applied once; a different request under that intent is refused.
  2. **Publish.** A different person whom the school has named as a `WIRE_PREREQUISITE` approver publishes the exact draft. The default approver binding refuses. The drafter is refused, and the refusal tells the screen to invite and name an approver; drafting is not affected.
  3. **Versions.** A publication is append-only and versioned per school, country and currency. A published prerequisite is never edited or deleted; a correction is a new draft naming the version in force that it supersedes.
  4. **Reading.** Wire initiation uses only the latest published version, read in the attempt's transaction. A lapsed latest version is reported stale and no older version takes its place. A draft, a row without a publication and another school's or tenant's version are never used. With no published version the denial is the one given when no prerequisite exists (`UNKNOWN_COUNTRY`, `UNKNOWN_ACCOUNT`).
  5. **Release.** Draft, publish and list refuse until release admission is bound and the operation is catalogued. Settlement stays independently disabled (FR-008) whatever is published.
  6. **School proof.** The school named by the request is proven by the server. Draft, publish and list MUST refuse, before any read or write of this lifecycle, an organization id that is not an operational school of the caller's tenant (INV-TENANCY-009), however wide the caller's role scope, with `ALUMNI.EVIDENCE.UNAVAILABLE`: the answer publish gives for a draft that is not there, so a refusal never tells whether that school holds one. A refused draft stores nothing. The approver check of point 2 is a separate question (who may publish) and does not replace this proof.

---

## Stored holders of the outcome operations (PROVISIONAL, ledger BM-242)

The empty role table is retired (cloud defaults 20 and 21): a role label admits nobody. Each act below is held only through a named school grant the school's administrator issues, and is admitted only for the school of the record. PROVISIONAL: the owner confirms before main. Clause: INV-AUTHZ-613.

- `alumni.outcomes.metric.activate`: activate a metric definition, and submit or publish governed evidence; second factor.
- `alumni.outcomes.metric.read`: read a metric and metric value evidence.
- `alumni.outcomes.metric.withdraw`: withdraw a metric claim; second factor.
- `alumni.outcomes.metric.kill_switch`: engage a metric kill switch; second factor.
- `alumni.outcomes.cohort.freeze`: freeze an outcome cohort.
- `alumni.chapters.approve`: approve a chapter another person created; second factor.
- `alumni.chapters.read`: list the chapters of the school.
- `alumni.journeys.read`: read journey evidence.

The employment report, the geography report and reads, and regulator submit and correct stay refused: their ids were retired (feature 30 FR-089) and are not issued again. Wire initiation, wire reconciliation and the wire prerequisite lifecycle stay refused in every runtime (FR-008, FR-018). The `BP_GLOBAL_AC` register cells stay `PENDING` (FR-016): a release-restricted runtime answers the disabled-operation response, and release admission of governed evidence stays closed there; only a runtime that is not release-restricted admits the stored holder.

---

## Evidence receipts from the school's own records (FR-019, PROVISIONAL)

- **FR-019** (BP-BLUEPRINT-0727-001, BP-BLUEPRINT-0728-001; narrows FR-003, FR-005 and FR-011): The receipt that metric values or geography evidence is published from MUST be computed by the server from the school's own recorded outcome data, entered by one person and verified by another. A client supplies no figure.
  1. **Entry.** A holder of `alumni.outcomes.metric.activate` for the school picks a metric definition of that school whose collection is allowed, whose purpose is `RESEARCH` and which is still in force. The server reads the cohort and stores the receipt with a digest of what it read. A cohort under the minimum size, or over 5000 people, is refused.
  2. **Consent.** Only records the alumnus lets staff read for that purpose count: `EMPLOYER` for employment, `COUNTRY` for geography. A current job counts as employed, only ended jobs as not employed, and no record as nonresponse, never as unemployment.
  3. **Verification.** A person other than the one who entered it, and other than the author of the definition, whom the school has named as approver for that family, verifies the newest receipt by its reviewed digest.
  4. **Use.** Submission and publication read only a verified receipt whose data still matches its digest. The publisher is neither the enterer nor the definition's author. A snapshot older than 90 days is stale.
  5. **Acts.** Each entry, verification, submission and publication stores one intent with the person, school, act and content in the writing transaction. The live grant and second factor are read again there, and on a replayed answer.
  6. **Journey evidence** is a separate record (FR-021). Wire prerequisites (FR-018) and settlement are unchanged.

## Screens, picked lists and containment acts (FR-020, PROVISIONAL)

- **FR-020** (BP-BLUEPRINT-0726-001 .. 0728-001): Chapter approval, metric withdrawal and the metric kill switch MUST each carry one intent id, store it with person, school, act and content in the writing transaction, and read the live grant and second factor again there and on a replayed answer. The same intent with other content MUST be refused. Chapter approval MUST carry the digest of the version the approver reviewed and MUST refuse a changed one.
- Metric definitions and frozen cohorts are picked from paged lists (at most 100) under `alumni.outcomes.metric.read` and `alumni.outcomes.cohort.freeze`. The cohort list carries no cohort size. The employment report, whose id is retired, stays refused.
- The chapter, metric, cohort and journey screens open from the alumni outcomes section. No role label decides what they offer.
- Not yet met: chapter creation, metric activation and cohort freeze keep one intent per content but do not re-read the grant and second factor inside the writing transaction.

## Journey evidence records (FR-021, PROVISIONAL)

- **FR-021** (BP-BLUEPRINT-0729-001; narrows FR-007): A journey MUST be published only from a stored record that carries a consent, a privacy and a recovery evidence statement, entered by one person and verified by another.
  1. **Entry.** A holder of `alumni.outcomes.metric.activate` for the school enters one record for one journey of the closed list, with a validity end. A later record for the same journey supersedes the earlier one.
  2. **Verification.** Another person, whom the school has named as `JOURNEY` approver, verifies the newest record by its reviewed digest.
  3. **Use.** Submission and publication read only a verified record that carries all three statements, has not ended and has no evidence ended or withdrawn. The publisher is never the enterer. A published journey whose record has an evidence ended or withdrawn is no longer shown.
  4. **Claims.** The record names the portal only, connected only. It carries no provider or merchant evidence, so it supports no provider, native, offline or mobile claim.
  5. **Acts.** Each entry, verification and ending stores one intent and reads the live grant and second factor again in the writing transaction.

