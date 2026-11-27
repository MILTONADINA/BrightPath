# Feature: Canonical Controls (Pilot Outcome Hypothesis Gate)

**Feature ID:** 97
**BrightPath feature:** CANONICAL-CONTROLS
**Branch pattern:** `feature/97-canonical-controls`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Keep the unapproved pilot outcome hypothesis `BP-PILOT-OUTCOME-001` visibly unapproved, claim-free and non-activating until its measurement protocol, independent recomputation and competent-owner approvals exist; the controlled V1 release makes no value, efficacy, adoption or time-saving claim
**Graph tasks:** PRODUCT-D1-CANONICAL-CONTROLS (spec) · PRODUCT-D2..D5-CANONICAL-CONTROLS (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): No other feature file must ship first. Graph prerequisites: `GRAPH-SETUP`, `BLUEPRINT-SEMANTICS`, and D1 before D2 to D5. Consumes decisions `OWNER-OUTCOME-001` (DECIDED) and `OWNER-PILOT-001` (superseded); reuses the existing fail-closed `ReleaseAdmissionGuard` (`INV-AUTHZ-028`)
**Related:** `BP-PILOT-OUTCOME-001` / `BP-PILOT-OUTCOME-AC-001` (`PRODUCT_SPEC.md` section 1.1), `BP-TRUTH-001` / `BP-TRUTH-AC-001`, `BP-GLOBAL-AC-001` to `BP-GLOBAL-AC-013`, `OWNER-OUTCOME-001`, `OWNER-UX-001` option N, `SHIPPING_SCOPE_DECISION.md`, `FIRST_SCHOOL_PORTAL_V1.md` (group C6, not referenced), `INV-TRUTH-017`, `INV-AUTHZ-028`, `INV-VERIFY-012`, `INV-VERIFY-024`, ADR-007 (Proposed)

> **What this feature is, and is not.** The graph bucket `CANONICAL-CONTROLS` owns exactly one requirement:
> the original, non-Blueprint control clause `BP-PILOT-OUTCOME-001` with its only criterion
> `BP-PILOT-OUTCOME-AC-001`. It is a `CONTROL_PREREQUISITE` with disposition `ROADMAP_CANDIDATE` and source class
> `INDEPENDENT_PRODUCT_HYPOTHESIS_PENDING_EVIDENCE`. It is **not an end-user feature**. It has no screen, no
> NestJS operation, no table and no migration. Its job is to make the absence of evidence a first-class, testable
> state: the hypothesis cannot become an `APPROVED_REQUIREMENT`, cannot justify implementation and cannot support
> a product claim until the evidence in `PRODUCT_SPEC.md` section 1.1 exists. Completing these graph tasks creates
> no product approval (`PRODUCT-D1-CANONICAL-CONTROLS::approved_spec`).

---

## User Stories

### US-97.1: The hypothesis stays unapproved until its protocol is complete
**As a** product owner
**I want** `BP-PILOT-OUTCOME-001` to stay `ROADMAP_CANDIDATE` while any measurement field is `TBD` or any approval is missing
**So that** no engineer, test, route or dashboard can stand in for evidence that the pilot study addresses a real user outcome

**Priority:** P1
**Independent test:** Feed the policy helper a protocol with one field `TBD`; it reports the exact blocker and never reports approval, claim permission or implementation justification
**Acceptance scenarios:** see US-97.1 under Acceptance Criteria

### US-97.2: The hypothesis can be falsified and stopped
**As a** product owner with research, privacy and safety participants
**I want** every predefined falsification trigger and adverse-stop condition to return the hypothesis to discovery or stop the study
**So that** a failed, harmful or uninferrable study is never rescued by a post-hoc success rule or by averaging a severe breach away

**Priority:** P1
**Independent test:** Present each of the five falsification triggers and each severe-breach condition to the policy helper; each yields a falsified or stopped disposition
**Acceptance scenarios:** see US-97.2 under Acceptance Criteria

### US-97.3: The controlled V1 release makes no outcome claim
**As a** school administrator and as the product owner
**I want** the first-school release, the marketing site and in-product status text to make no value, efficacy, adoption or time-saving claim
**So that** nothing the school or its guardians read is unsupported by evidence (`BP-TRUTH-AC-001`)

**Priority:** P1
**Independent test:** The release profile lists the hypothesis in no requirement row, cell, dependency or protocol (its only mention is the sentence recording that it is not referenced), no register row exists for it under the first-school profile, and no catalogue operation or route exists for outcome measurement
**Acceptance scenarios:** see US-97.3 under Acceptance Criteria

### US-97.4: Evidence is independently recomputable and privacy-bounded
**As an** independent reviewer
**I want** the baseline and thresholds to be recomputable from de-identified source data, with each competent owner approving their own fields
**So that** approval rests on checkable facts, not on the implementer's confidence

**Priority:** P2
**Independent test:** A protocol whose fields all have values but lacks an independent-recomputation receipt or a competent-owner receipt stays "awaiting approval"
**Acceptance scenarios:** see US-97.4 under Acceptance Criteria

### US-97.5: The control register stays traceable
**As an** engineering lead
**I want** the 13 applicability cells of the control row to keep their exact states and to change only with the spec in one reviewed change
**So that** a `PENDING` cell cannot silently become `APPLIES`, and a bare `N/A` cannot pass

**Priority:** P2
**Independent test:** The register row keeps 8 `PENDING` and 5 `APPLIES` cells and no `N/A`, and a mutated cell turns the acceptance suite red
**Acceptance scenarios:** see US-97.5 under Acceptance Criteria

### US-97.6: Choosing attendance as the instrument approves nothing
**As a** product owner
**I want** the use of attendance as the measurement instrument to remain a measurement choice only
**So that** it never approves a pilot, attendance statuses, a country, a cohort or a product claim

**Priority:** P3
**Independent test:** The policy helper has no input or output field that selects or approves an instrument, status set, country or cohort
**Acceptance scenarios:** see US-97.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-PILOT-OUTCOME-001): The hypothesis MUST remain `ROADMAP_CANDIDATE` and unapproved until the evidence and approvals of `BP-PILOT-OUTCOME-AC-001` all exist. Code, routes, tests, dashboards and previous green runs MUST NOT substitute for that evidence (`PRODUCT_SPEC.md` section 11).
- **FR-002** (BP-PILOT-OUTCOME-001): The measurement protocol MUST define and retain all nine fields: eligible unit and denominator; cohort and baseline; primary outcome; reconciliation outcome; human burden; record-quality guardrail; rights/safety guardrail; reliability guardrail; decision rule. `TBD` is a blocker, never a value an engineer may choose.
- **FR-003** (BP-PILOT-OUTCOME-001): Before implementation is justified by the hypothesis, retained discovery evidence MUST show that the measured journey and burden are real for the named actors.
- **FR-004** (BP-PILOT-OUTCOME-001): An independent reviewer MUST be able to recompute the baseline and the proposed thresholds from de-identified source data. The implementer MUST NOT certify their own independent review.
- **FR-005** (BP-PILOT-OUTCOME-001): The product owner MUST approve the protocol and the adverse-stop rules, and the privacy, accessibility, safeguarding, labor and legal owners MUST approve their relevant measurement fields. Each approval is a durable receipt consumed as evidence; the helper never fabricates one.
- **FR-006** (BP-PILOT-OUTCOME-001): The hypothesis MUST be falsified or returned to discovery when any of these holds: the predefined primary rule fails; a non-inferiority or safety guardrail fails; the sample or missingness invalidates inference; a segment is materially harmed; observed work shows the specified journey is not the outcome users need.
- **FR-007** (BP-PILOT-OUTCOME-001): A confirmed severe breach (cross-tenant, cross-school or cross-learner disclosure; custody or safeguarding breach; inaccessible exclusion; coercive monitoring; denial of a required correction or appeal path) MUST stop the pilot and MUST NOT be averaged away. Fabricated or silently lost acknowledged state has zero tolerance.
- **FR-008** (BP-PILOT-OUTCOME-001): The decision rule (effect size or non-inferiority rule, interval, minimum usable sample, segmentation, stop/extend/adopt decision maker) MUST be fixed before data is read. No post-hoc success rule is permitted.
- **FR-009** (BP-PILOT-OUTCOME-001): Retaining the hypothesis as `ROADMAP_CANDIDATE` MUST list its exact missing measurement, discovery and competent-owner prerequisites, make no efficacy or time-saving claim, not select a shipping pilot and not remove any full-scope obligation.
- **FR-010** (BP-PILOT-OUTCOME-001): Attendance is a measurement instrument only. The hypothesis MUST NOT approve the pilot, attendance statuses, a country, a cohort or a product claim.
- **FR-011** (BP-PILOT-OUTCOME-001): The controlled V1 release MUST make no outcome claim. `FIRST_SCHOOL_PORTAL_V1` MUST NOT reference the hypothesis as a requirement, dependency or measurement instrument and MUST NOT carry a register row, cells or measurement protocol for it (`OWNER-OUTCOME-001`); the single prose sentence in profile section 3 that records its absence ("is not referenced, because this release claims no outcome") is the only permitted mention. Release, marketing and school-facing material MUST make no value, efficacy, adoption or time-saving claim, and any testimonial or reference to the school MUST have the school's written consent (`BP-TRUTH-AC-001`).
- **FR-012** (BP-PILOT-OUTCOME-001): D2 MUST provide a nonactivating, versioned policy-input and target-contract boundary: a pure helper whose output domain contains no approval, no claim permission and no activation authority, and that fails closed on an unknown policy version or malformed input. It consumes competent facts only as verified evidence references.
- **FR-013** (BP-PILOT-OUTCOME-001): No NestJS operation, route, table, screen, feature flag, generated client operation or catalogue entry for outcome measurement MAY exist while the hypothesis is unapproved. In a deployed or production runtime the existing release-admission boundary MUST keep refusing every product operation except the two marked tenant-data-free probes. An "outcome-measurement route" is decided by one closed rule, applied to resolved route registrations (controller prefix plus handler path and decorators resolved by the existing type-checked AST scanner, or the Nest route/reflect metadata of the controller classes), never a raw substring match over file text: a registered route whose path segment, controller tag or handler decorator matches the closed denylist `pilot-outcome`, `outcome-measurement` or `efficacy`. The positive-control fixture carries exactly one of those markers.
- **FR-014** (BP-PILOT-OUTCOME-001): The register row MUST keep exactly one explicit state per global criterion (`BP-GLOBAL-AC-001` to `BP-GLOBAL-AC-013`): `PENDING` blocks, `APPLIES` creates an evidence obligation, and `N/A` is valid only as `N/A:<decision-receipt-ref>`. Any change to the row's disposition, cells or source class MUST update the register and `PRODUCT_SPEC.md` in the same reviewed change.
- **FR-015** (BP-PILOT-OUTCOME-001): This feature MUST NOT collect, store, transmit or derive any pilot measurement data. Any future collection needs its own approved data inventory, legal basis, consent where required, retention and telemetry decision (`OWNER-LEGAL-001`, `OWNER-TELEMETRY-001`), and measurement inputs MUST be de-identified and tenant/school scoped.
- **FR-016** (BP-PILOT-OUTCOME-001): Every controlling check in this feature MUST be proven able to fail by mutation, MUST assert it scanned or evaluated something non-vacuous, and MUST NOT rely on an implementation-authored assertion or a source-text match as sole proof (`BP-GLOBAL-AC-012`, `INV-VERIFY-012`, `INV-VERIFY-024`).

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-PILOT-OUTCOME-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |

---

## Assumptions

- `OWNER-OUTCOME-001` is `DECIDED`: no outcome claim in V1, and `BP-PILOT-OUTCOME-001` stays unreferenced by `FIRST_SCHOOL_PORTAL_V1`. This spec implements that posture; it does not reopen it.
- The register row for profile `PILOT_TEMPLATE_UNAPPROVED` remains in the full-scope register as a `ROADMAP_CANDIDATE`. Retention does not select a shipping pilot or narrow the full shipping scope (`SHIPPING_SCOPE_DECISION.md`).
- The graph write-path ceilings of D3 to D5 (auth, common, gdpr, subscriptions, and seven Flutter auth screens) are a shared ceiling for the bucket, not a mandate. This requirement cannot justify any edit there ("cannot justify implementation through this hypothesis"). The only new code is the D2 helper with its spec and the D5 acceptance spec; D3 and D4 reuse or extend an existing spec and change no product behavior.
- D3 reuses the existing `ReleaseAdmissionGuard` case as containment evidence, not as a pilot-specific proof: no pilot behaviour exists to test inside D3's write paths.
- Because no profile is approved (`INV-AUTHZ-028`), the existing `ReleaseAdmissionGuard` already refuses product traffic in production and Vercel runtimes; this feature adds no environment switch that could weaken it.
- Digest-bound receipts, the closed route denylist and the literal-`false` output flags are engineering controls proposed by this spec to make the section 1.1 requirements testable; `PRODUCT_SPEC.md` states the owner approvals and the unapproved posture, not these mechanisms. They need the same canonical semantic review as the helper names (OQ-2).
- The helper is pure TypeScript with no database, network, clock or environment dependency, so it is safe to run on every surface that may later import its types.
- The nine protocol fields, the five falsification triggers and the severe-breach list are quoted from `PRODUCT_SPEC.md` section 1.1. The helper's field identifiers and disposition names are engineering proposals and need canonical semantic review before D2 begins.

## Edge Cases

- One field is `TBD`, all others are defined: still blocked, naming that field.
- Every field is defined but the independent-recomputation receipt is absent: stays awaiting approval, never approved.
- A field carries a value but no verified evidence reference or owner receipt: treated as `TBD`.
- A receipt is present but its digest does not match the exact reviewed bytes: treated as absent (stale approval).
- An unknown policy version, an unknown field name, or a duplicate field: rejected fail-closed, no partial result.
- Two falsification triggers fire at once: the result is still one deterministic falsified disposition listing both.
- A severe breach and an otherwise passing primary rule: the breach wins; the study stops.
- Missing data for a guardrail: unknown stays unknown and is not read as zero or as pass (`INV-TRUTH-015`).
- An engineer supplies a target value to "unblock" a field: refused, since only the owner-approved protocol can define it.
- A cohort or country name appears in the helper input: not an accepted field; the helper approves no cohort.
- The register row is edited without the spec (or the reverse): the acceptance suite fails on the mismatch.
- A deployed runtime with no approved profile: every product route returns `503 RELEASE_AUTHORITY_UNAVAILABLE` except the two marked probes.

## Success Criteria

- **SC-001**: For every one of the 9 protocol fields, a `TBD` state yields a non-empty blocker list naming that field, and across all tested inputs the helper emits 0 approvals, 0 claim permissions and 0 activation authorizations.
- **SC-002**: Each of the 5 falsification triggers and each of the 5 severe-breach conditions yields a non-approved disposition in 100% of tested cases, and a confirmed severe breach is never offset by a passing metric.
- **SC-003**: The register row for `BP-PILOT-OUTCOME-001` keeps exactly 8 `PENDING` and 5 `APPLIES` cells and 0 `N/A` cells, and `FIRST_SCHOOL_PORTAL_V1` contains 0 references to the hypothesis as a requirement.
- **SC-004**: The route-registration scan finds 0 operations whose purpose is outcome measurement, and its positive control (a synthetic outcome route) is detected, proving the scan can fail.
- **SC-005**: Weakening each controlling check (TBD blocker, receipt requirement, falsification trigger, severe-breach stop, register mismatch, route scan) turns at least one named test red; each mutation is retained as revert, fail, restore, pass evidence.
- **SC-006**: Every Gherkin scenario has an executable anchor in the Test Coverage Map, and `check_specs.py` reports 0 problems for this feature.

---

## Data Ownership & Isolation

This feature owns no tenant data. There is no tenant, school or learner row to read or write. The rules below bind the policy helper now and bind any future measurement, which would need its own approved feature.

| Rule | Requirement |
|------|-------------|
| **Tenant data** | The helper accepts only protocol definitions, evidence references and receipt references. It accepts no learner, guardian, staff, attendance, fee or grade record. |
| **Scope of any future measurement** | Any approved measurement would read only through NestJS with explicit tenant and applicable school/resource predicates (`BP-TENANCY-001`, ADR-006). Service-role Prisma bypasses RLS, so RLS can never repair an unscoped measurement query. Pooling data across tenants or schools for a baseline would need its own reviewed class and server-derived scope. |
| **Roles and capabilities** | No role holds a capability for this feature. Approvals are owner and reviewer receipts held in governed documents, not runtime grants. Role rank never creates authority (`RBAC.md`). |
| **Delegation ceilings** | The product owner may approve the protocol, but the privacy, accessibility, safeguarding, labor and legal fields need their own competent owners. The implementer cannot certify their own independent review. |
| **Cross-tenant access** | There is no endpoint, so there is no cross-tenant path. Denials in the surrounding stack follow `404` or `403` rules defined by their own features and log without leaking identifiers. |

## Key Entities

- **Pilot outcome hypothesis (`BP-PILOT-OUTCOME-001`)**: the unapproved measurable-benefit hypothesis; disposition `ROADMAP_CANDIDATE`.
- **Measurement protocol**: the nine-field definition (see FR-002), each field `TBD` or `DEFINED` with an evidence reference.
- **Evidence reference**: a content-addressed pointer (`id`, `sha256`) to retained discovery or baseline evidence; never raw learner data.
- **Approval receipt**: a durable, digest-bound record naming the accountable approver and scope (product owner, independent reviewer, or a competent privacy, accessibility, safeguarding, labor or legal owner).
- **Falsification trigger**: one of the five conditions in FR-006.
- **Severe breach**: one of the conditions in FR-007.
- **Policy evaluation result**: `{ policyVersion, disposition, blockers[], claimsPermitted: false, implementationJustified: false, activationAuthorized: false }`. The three flags are literal `false` types: approval is a human act recorded in the governed register, never computed.
- **Register row**: the `PILOT_TEMPLATE_UNAPPROVED` / `CONTROL_PREREQUISITE` row with its 13 global-criterion cells.

## API Requirements

**None in V1, by design.** There is no NestJS operation, no `catalogue_operation_id`, no DTO, no OpenAPI path and no generated TypeScript or Dart client surface for this feature.

| Item | Requirement |
|------|-------------|
| Operations | None. A future measurement operation would need its own approved requirement, a `catalogue_operation_id`, validated DTOs (class-validator), pagination of at most 100, a declared idempotency contract, rate limits and an explicit tenant plus school/resource authorization predicate. |
| Registered routes | The controller graph MUST contain 0 routes for outcome measurement under the closed rule in FR-013 (D4 scan). |
| Release admission | In production or Vercel runtimes every product operation returns `503` with code `RELEASE_AUTHORITY_UNAVAILABLE`, except the two marked tenant-data-free liveness/readiness probes (`INV-AUTHZ-028`). |
| OpenAPI | `backend/openapi.json` MUST NOT change because of this feature. A diff there signals scope creep. |
| Error codes | The helper throws no HTTP errors; it returns a typed result and rejects malformed input with a typed validation failure. |

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**No screen, route, navigation item, dashboard card or deep link** is created for this feature (portal, PWA or native). An unapproved capability must not be presented as available (`BP-TRUTH-AC-001`, `INV-TRUTH-017`).

| State | Requirement |
|-------|-------------|
| Copy | The portal, marketing site, release notes and status documents state no pilot result, efficacy, adoption or time-saving figure (`BP-TRUTH-AC-001`, `INV-TRUTH-017`). A planned capability may appear only as an explicitly labelled roadmap candidate with no implication of availability, date or price. |
| Loading / empty / error | Not applicable: no screen. This is recorded rather than assumed. |
| Offline | Not applicable: no screen and no client data. |
| Denied | Not applicable to any screen. At the API edge, release admission applies as above. |
| Accessibility | Not applicable to a surface that does not exist. If a future measurement surface is approved, WCAG 2.2 AA and native equivalents apply (`BP-GLOBAL-AC-008`), and measurement must not become coercive monitoring of learners or staff. |

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

**No table, column, RLS policy or migration** is added. Nothing is created under `supabase/migrations/`. The protocol is a typed, versioned policy input held in code and governed documents, not business data.

| Item | Requirement |
|------|-------------|
| Persisted state | None. Approval receipts live in the governed documents and register, not in a tenant table. |
| `tenant_id` | Not applicable: no tenant-scoped transactional table exists. If a future approved feature stores measurement data, it needs `tenant_id`, RLS enabled and an explicit closed catalogue class, per project rule 5. |
| Register | `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` row `BP-PILOT-OUTCOME-001` keeps `schema_version 1`, `PILOT_TEMPLATE_UNAPPROVED`, `CONTROL_PREREQUISITE`, `ROADMAP_CANDIDATE`, cells `PENDING` for `BP_GLOBAL_AC_001` to `_006`, `_008`, `_009` and `APPLIES` for `_007`, `_010` to `_013`. |
| Reversibility | Nothing to migrate or roll back. Removing the helper, its specs and the extra test cases restores the prior state. |

## Security, Privacy & Offline

| Topic | Requirement |
|-------|-------------|
| Threats | (1) An engineer, test or dashboard fills a `TBD` field and presents it as approved. (2) A marketing or status surface claims an unproven outcome. (3) A measurement route is added without catalogue authority. (4) A severe breach is averaged into a passing metric. (5) A stale or forged receipt is accepted. (6) A cell is flipped from `PENDING` to `APPLIES` to pass a gate. |
| Controls | Typed helper output with literal-`false` approval flags; digest-bound receipts; route-registration scan with a positive control; register-versus-spec consistency check; release-admission fail-closed boundary; mutation proof of each control. |
| PII classes | None handled. Evidence references point to de-identified material only (`BP-GLOBAL-AC-007`). No learner, guardian or staff identifier enters the helper, logs, telemetry or test fixtures. |
| Audit events | None emitted at runtime. The approval trail is the governed receipt and register history. A future approved study would need audit-first, atomic state changes (`BP-AUDIT-ATOMICITY-001`, a separate control). |
| Telemetry | No outcome telemetry. Operational signals follow `BP-OPS-TELEMETRY-001` and its owning feature; product analytics and session replay stay off. |
| Offline | Online-only by absence: there is no client journey, queue or local intent, so `BP-GLOBAL-AC-005` has nothing to act on for the feature itself. Reason recorded here; the register cell stays `PENDING` until its decision receipt applies. No arbitrary HTTP mutation is ever queued. |
| Recovery | A wrong disposition is corrected by a reviewed register and spec change, never by editing history. A failed falsification review returns the hypothesis to discovery rather than closing it. |

## Non-Functional Requirements

This feature has no runtime endpoint or client surface, so most budgets are "none by construction". They are stated so that an addition later cannot slip in unmeasured.

| Dimension | Requirement |
|-----------|-------------|
| Latency | No operation, so no p95 budget. The policy helper is a synchronous pure function over at most 9 fields and a bounded receipt list; evaluation MUST complete in under 5 ms on the CI runner and MUST NOT perform I/O. |
| Bundle, data and memory | The helper is backend-only. It MUST NOT be imported by `apps/portal`, `apps/marketing`, `apps/flutter` or `packages/*`, so there is zero bundle, data-cost, cold-start or memory effect on a 2-3 GB RAM Android phone over 3G. Importing it into a client needs a new reviewed requirement. |
| Scale | No records per school or tenant. Input size is capped (maximum 9 protocol fields, maximum 64 receipts, evidence references of fixed shape) and over-limit input is rejected fail-closed (`BP-GLOBAL-AC-002`). |
| Availability, RPO, RTO | No effect. Nothing is persisted, so RPO is not applicable and the helper adds no dependency to any request path. The existing release-admission guard keeps its present behavior. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Blockers and dispositions are machine codes, not user-facing sentences. Any later user-facing wording goes through the locale review of `BP-AFR-LOCALE-001` and assumes no English or Western-format defaults (`BP-GLOBAL-AC-009`). |
| Accessibility | No UI. If a measurement surface is ever approved, WCAG 2.2 AA is the minimum (`BP-GLOBAL-AC-008`). |
| Data retention | No data retained. Approval receipts are governed documents kept with the register history. |
| Determinism | The same input and policy version MUST give the same output, with blockers in a stable, documented order, so independent reviewers can recompute it. |

## Observability & Operations

| Concern | Requirement |
|---------|-------------|
| Logs | The helper writes no logs. If a caller logs a result, it logs only the disposition code and blocker codes, never a protocol value, evidence content or personal data. Authorization denials elsewhere follow the project rule of logging without leaking protected identifiers. |
| Metrics and traces | No new metric, trace or high-cardinality label. A measured claim must come from its authority (`INV-TRUTH-017`), so no outcome figure is produced or displayed. |
| Alerts and SLO impact | None. This feature owns no SLO. A production signal for the user outcome (`BP-GLOBAL-AC-011`) applies only if a study is later approved; its threshold owner and runbook are then part of the protocol. |
| Audit | No runtime audit events. The approval trail is the receipt chain: product-owner protocol approval, independent recomputation receipt, competent-owner receipts, and register and spec history. |
| Runbook entries | One entry in the owner runbook: "A request to publish an outcome, efficacy or time-saving claim": answer is no until the section 1.1 evidence and `OWNER-OUTCOME-001`'s separate decision exist; escalate to the product owner. |
| Support tooling | None. Support staff have no tool to read or set the hypothesis state. |
| Verification evidence | Retained mutation logs (revert, fail, restore, pass) and the canonical backend verification receipt bound to the exact tree. A green CI run alone proves nothing about release status. |

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Network loss | Not applicable: pure function, no I/O | None | Not applicable | None needed |
| Provider outage | Not applicable: no provider | None | Not applicable | None needed |
| Partial write | Not applicable: no write | None | Not applicable | None needed |
| Duplicate or concurrent request | Not applicable: no request. The helper is referentially transparent, so repeats give identical output | None | Same input and version give the same output | None needed |
| Lost response | Not applicable | None | Not applicable | None needed |
| Revoked access mid-flow | Not applicable: no session or principal | None | Not applicable | None needed |
| Malformed or oversized input | Typed validation failure from the helper | Caller receives a rejection, never a partial result | Rejection is deterministic | Caller fixes the input |
| Unknown policy version | Version check fails closed | Rejection naming the unsupported version | None | Add the version through a reviewed change with its own tests |
| Stale or forged receipt | Digest mismatch against the reviewed bytes | Receipt counted as absent; blocker names it | None | Obtain a fresh receipt for the current bytes |
| Register cell flipped or edited alone | D5 register-versus-spec check | Suite fails naming the mismatched cell | None | Revert, or make the governed change to register and spec together |
| A check is neutered by a careless refactor | Mutation proof and non-vacuity assertions | CI red on the weakened check | None | Restore the check; keep the mutation log |
| Premature approval pressure (an outcome claim is requested) | Runbook entry, `BP-TRUTH-AC-001` review | The claim is not published | None | Escalate to the product owner; the claim waits for a separate reviewed decision |
| Falsification or severe breach occurs in a future study | Helper disposition "falsified" or "stopped" | The study stops or returns to discovery; no averaged success | The earlier verdict is immutable; a changed rule is a new protocol version | Reopen discovery; corrections follow the independently authorized restore path |

## Rollout, Migration & Feature Flags

| Topic | Requirement |
|-------|-------------|
| Release-profile gating | Not enabled in `FIRST_SCHOOL_PORTAL_V1`; it is group C6, not referenced. No profile row exists to enable. The helper is nonactivating and has no effect on any profile. |
| Migration order | None. No expand/contract step, backfill or schema change. No import from existing systems. |
| Flags and kill switch | No feature flag. A flag would imply the feature can be switched on, which the posture forbids, and a boolean is not a release profile. The kill switch is the absence of any route plus the release-admission boundary, which has no environment switch that enables business routes. |
| Order of landing | D1 specification review, then D2 helper and spec, then D3 reuse proof, then D4 route-scan case, then D5 acceptance spec. Each lands as its own reviewed change from a short-lived `feature/97-*` branch, returning through a pull request to `dev`. |
| Rollback | Revert the helper, the added test cases and the acceptance spec. There is no data to roll back and no client to un-ship. A mixed-version window is harmless because nothing is exposed. |
| Governed edits | Any change to the register row, `PRODUCT_SPEC.md` section 1.1 or `OWNER-UX-001` option N text happens in the single governed rebind (`PENDING-BOUND-EDITS`, R1 target 2026-11-13, R2 2026-11-20), not by hand edit. |

## Dependencies, Risks & Open Questions

**Upstream.** `GRAPH-SETUP` and `BLUEPRINT-SEMANTICS` graph nodes; D1 before D2 to D5. The existing `ReleaseAdmissionGuard` and `RELEASE_AUTHORITY_PROBE_KEY` decorator (`backend/src/common/guards/`); the route-registration scanner in `controller-contract-invariants.spec.ts`; `FIRST_SCHOOL_PORTAL_V1.md` and `PRODUCT_REQUIREMENT_REGISTER.csv` as read-only inputs to D5.

**Downstream.** None. No other feature consumes this one. Features that own the neighbouring controls (telemetry, analytics, release authority, attendance) are listed under Out of Scope.

**Owner decisions.** `OWNER-OUTCOME-001` (DECIDED, holds the V1 posture); `OWNER-PILOT-001` (superseded by `SHIPPING_SCOPE_DECISION.md`); `OWNER-UX-001` question 2 (portal attendance, which no longer cites this hypothesis after the governed edit); `OWNER-LEGAL-001` and `OWNER-TELEMETRY-001` (needed before any measurement data could be collected).

| # | Risk | Mitigation |
|---|------|------------|
| R-1 | A reader treats the D2 to D5 graph tasks as approval of the pilot | Header banner and FR-001; the plan states task completion creates no approval; the helper cannot output approval |
| R-2 | The helper's field identifiers drift from the nine fields in `PRODUCT_SPEC.md` section 1.1 | D5 compares the helper's field list with the spec table and fails on a mismatch |
| R-3 | A future change widens the D3 to D5 ceilings into auth or gdpr under this requirement's name | Assumptions and Out of Scope forbid it; review rejects an edit citing only this requirement |
| R-4 | The route scan passes vacuously | Non-vacuous count assertion plus a positive control that must be detected (`INV-VERIFY-002`, `INV-VERIFY-012`) |
| R-5 | A source-text assertion is mistaken for behavioral proof | The route case applies the closed rule to resolved route registrations (type-checked decorator/path resolution, not a substring match) and the helper tests invoke the helper (`INV-VERIFY-024`) |
| R-6 | Marketing or portal copy quietly gains an outcome claim | OPEN item 1 below; `BP-TRUTH-AC-001` review until a copy-scan owner is named |
| R-7 | The stale `OWNER-UX-001` option N text is read as live authority before R1 | Reconciliation row 2 records that it carries no authority; R1 removes it |

| # | Open question | Owner | Due | Decision id |
|---|---------------|-------|-----|-------------|
| OQ-1 | Which surface feature owns an executable copy scan for outcome, efficacy, adoption and time-saving claims on marketing and portal text (`BP-TRUTH-001` has no owning graph task)? | Engineering lead with the marketing and portal feature owners | Proposed: before rebind R1, 2026-11-13 | `OWNER-OUTCOME-001` |
| OQ-2 | Should the helper's disposition and field names, the receipt-digest binding and the closed route denylist (`pilot-outcome`, `outcome-measurement`, `efficacy`) be reviewed and renamed before D2 starts, since they are engineering proposals? | Independent semantic reviewer | Before D2 starts | none yet; D1 canonical semantic review |
| OQ-3 | If the owner later wants a value claim from the pilot, what sample, baseline, metrics, targets and stop rule apply? | Product owner with research, privacy and safety participants | Not scheduled; post-launch | `OWNER-OUTCOME-001` (reverses if) |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **O-12-3** (DECIDED). Who writes the owning NEW-CLAUSE (FR-006) in PLATFORM_INVARIANTS_SPEC.md, which is not a D2-D5 write path? **Decided value:** The D1 specification change of the feature writes the NEW-CLAUSE text, after the STRUCT-CATALOGUE-REBIND adds docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md to that D1 task's write paths (no task can write it today); D2 cites the clause id. The same rule applies to every feature whose spec needs a new or edited invariant clause (for example 73 INV-SEC-023, 79 INV-SEC-002 profile-driven, 97 copy scan): clause in D1 or in the same reviewed change as the fix, never after; until the path is admitted the fix that depends on the clause cannot start. Edits to the clause file serialize through the graph's scope-conflict rule and keep gate [41] and the UNENFORCED ratchet green.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **O-97-1** (DECIDED). Which feature owns an executable copy scan for outcome/efficacy/adoption/time-saving claims (BP-TRUTH-001)? **Decided value:** Extend the gate [21] public-claims vocabulary (INV-TRUTH-028, apps/marketing/src/lib/public-claims.ts) with outcome, efficacy, adoption and time-saving terms for marketing; feature 41 owns the same scan over portal copy. The clause edit lands with the change (gate [41] requires a citing clause).
- **O-97-2** (DECIDED). Review of helper disposition/field names and the closed route denylist before D2. **Decided value:** The D1 canonical semantic reviewer reviews and may rename them before D2; until then the engineering proposals stand as working names.
- **O-97-3** (DECIDED). Sample, baseline, metrics and stop rule if a pilot value claim is ever wanted. **Decided value:** Not scheduled; no outcome claim in V1. Any future claim needs a protocol approved by product, research, privacy and safety owners before data collection.
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.

## Testing Strategy & Quality Gates

| Layer | Scope for this feature | Where | Gate |
|-------|------------------------|-------|------|
| Unit (pure policy) | the nonactivating helper: TBD blockers, receipt/digest rules, falsification and severe-breach dispositions, literal-`false` output flags | `backend/src/common/graph-canonical-controls-policy-helper.spec.ts` | JEST via the canonical backend battery |
| Existing guard | `ReleaseAdmissionGuard` stays fail-closed in production; its spec is reused unchanged as the D3 proof | `backend/src/common/guards/release-admission.guard.spec.ts` | canonical backend battery (Docker), coverage 99/99/99/81 (lines/stmts/funcs/branches) |
| Route registration | the closed FR-013 rule over resolved route registrations, a non-vacuous count and a positive-control fixture | `backend/src/common/controller-contract-invariants.spec.ts` | canonical backend battery |
| Contract | no DTO, no OpenAPI diff and no generated-client diff may result | `backend/openapi.json` freshness | CI `openapi-freshness` (`cd backend && npm run swagger:export`) must show no change |
| Surface (portal / native) | none: no screen exists; a portal or Flutter diff under this requirement fails review | not applicable | review plus the route scan |
| Acceptance | register row states, profile non-reference, falsification and no-approval cases | `backend/src/common/graph-canonical-controls-acceptance.spec.ts` | graph D5 completion |
| Load / performance | none; the helper is a bounded synchronous function (< 5 ms) | not applicable | NFR table |
| Security | forged or stale receipt, `TBD` presented as defined, severe breach averaged away, cell flipped to pass a gate | negative cases inside the D2/D5 specs | `INV-AUTHZ-028`, `INV-VERIFY-012`, `INV-VERIFY-024`; semgrep ratchet |

**Mandatory gates before any "fixed" claim:** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; `bash scripts/ci-local-gates.sh` (includes the `tsc` gate, because ts-jest is transpile-only); lint with zero warnings; god-file caps (service <= 200, controller <= 150, portal src <= 300, flutter lib <= 200 lines; specs exempt); `bash scripts/semgrep-invariants-ratchet.sh` (count may not exceed `.semgrep-baseline`); and the mutation proof (revert, watch fail, restore, watch pass) for every controlling check, run through the registered check with full logs retained.

---

## DevSecOps & Supply Chain

**STRIDE (per control):**

| Threat | Scenario | Control |
|--------|----------|---------|
| Spoofing | a forged or copied receipt is presented as a competent-owner approval | receipts are digest-bound to the reviewed protocol; a mismatching digest is treated as absent |
| Tampering | a register cell is flipped from `PENDING` to `APPLIES`, or `N/A` is set without a decision receipt, to pass a gate | register-versus-spec consistency check; `N/A` valid only as `N/A:<decision-receipt-ref>`; one reviewed change updates both files |
| Repudiation | nobody can say who approved or rejected the protocol | the receipt chain and register history are the audit trail; the helper emits none |
| Information disclosure | measurement inputs carry personal data or a result leaks into logs | the helper takes only de-identified evidence references; logs carry codes, never values |
| Denial of service | oversized input stalls the evaluation | caps of 9 fields and 64 receipts, rejected fail-closed |
| Elevation of privilege | a route or flag makes the hypothesis operational, or engineering input approves it | no operation, flag or table may exist (FR-013); the output domain has no approval state; the release-admission guard refuses product traffic in production |

**OWASP mapping:** OWASP API Top 10 2023: API9 improper inventory management (the closed route scan keeps an unapproved operation from appearing silently), API5 function-level authorization (no new function exists). ASVS V1 architecture and V14 configuration (no environment switch enables business routes).

- **SAST/DAST:** if the route rule needs a repeatable pattern it goes into `.claude/semgrep/brightpath-invariants.yml` (never a one-off script) and is held by the ratchet; the PreToolUse guards are not bypassed; no DAST applies because nothing is exposed.
- **Secrets:** none; fixtures use synthetic values; no key, token or provider credential is read or written.
- **Dependencies:** no new runtime or dev dependency. The helper uses only the language standard library already in the backend; a proposed dependency needs licence review, CVE check, exact pinned version and lockfile update before merge.
- **SBOM / signed release:** no SBOM change expected; the helper enters the build as ordinary backend source. ADR-007 (Proposed) is not extended and no artifact-manifest entry is created.
- **Least privilege:** the helper holds no database, network, clock or environment access; it cannot read the register itself. The D5 spec reads the register and profile as read-only repository inputs.

---

## Code Quality & Consistency

- **Layering:** a single pure helper file (`*-policy-helper.ts`, uncapped by the god-file rule) beside its spec; no controller, service, DTO or module wiring is added. Errors, if any, use the registered `ErrorCode` set; the helper returns blocker codes rather than throwing for ordinary input.
- **Reuse (named):** `ReleaseAdmissionGuard` and the `RELEASE_AUTHORITY_PROBE_KEY` decorator (`backend/src/common/guards/`), the type-checked route-registration scanner in `controller-contract-invariants.spec.ts`, and the register parsing already used by other graph acceptance specs. Nothing is duplicated; the guard is not modified.
- **Naming:** kebab-case files, `graph-canonical-controls-*` prefix matching the graph bucket, literal-typed output names (`claimsPermitted: false`, `implementationJustified: false`, `activationAuthorized: false`).
- **Generated code:** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited; this feature changes none of them.
- **Consistency with siblings:** the same test-title convention ("<bucket> acceptance (<AC id>) ...") as other feature files; any intentional divergence is recorded in the PR.

---

## UX Content, Design System & Accessibility

- **Design system:** none applies, because no screen, component or copy surface is created. The rules remain MUI v7 on web and Material 3 / Cupertino on native for any later surface.
- **Copy constraint (the only UX obligation):** release notes, marketing and school-facing text MUST NOT state a value, efficacy, adoption or time-saving result, and MUST NOT name the school in a testimonial without written consent (`BP-TRUTH-AC-001`). Reviewers apply the banned-claim list: "saves X hours", "improves outcomes", "proven", "adopted by N schools" and equivalents.
- **Microcopy:** where status text must mention the topic, it says plainly that no outcome has been measured or claimed. The helper's blocker and disposition codes are machine strings and are not shown to end users.
- **Localisation / RTL:** not applicable now; any later user-facing wording goes through `BP-AFR-LOCALE-001` review and assumes no English or Western-format defaults.
- **Responsive / low bandwidth:** not applicable; nothing ships to a client.
- **WCAG 2.2 AA:** not applicable because no UI exists; if a measurement surface is ever approved, WCAG 2.2 AA is the minimum and keyboard, screen-reader, contrast and touch-target checks become part of that new feature's tests.

---

## Compliance & Data Governance

- **Data classes:** none handled. The feature collects, stores, transmits and derives no pilot measurement data (FR-015). Evidence references point to de-identified material only.
- **Lawful basis / roles:** not engaged. A future study would need its own data inventory, lawful basis, consent where required (minors included), and a decision on who is controller and processor, decided under `OWNER-LEGAL-001`; nothing here assumes one.
- **Retention / deletion:** no data to retain. Approval receipts are governed documents kept with the register history.
- **Subject access / export:** nothing to locate or export; exports remain disabled in release 1 (`OWNER-EXPORT-001`).
- **Cross-border transfer:** none, because nothing is transmitted.
- **Audit trail:** the receipt chain and register history; no runtime audit events.
- **Cross-links:** the legal matrix, lawful basis and retention are decided in LB-08 (`OWNER-LEGAL-001`); telemetry limits follow LB-26 (`OWNER-TELEMETRY-001`). Nothing in this feature claims legal compliance in any country (CLAUDE.md rule 7); the release profile names the one country and jurisdiction it supports.

---

## Documentation & Support

- **API documentation:** none to add; no endpoint exists and the OpenAPI document must not change. The living reference is `PRODUCT_SPEC.md` section 1.1, the register row and this file.
- **Admin / teacher guides:** none; there is no user-facing capability to explain.
- **Runbook:** one owner-runbook entry, "A request to publish an outcome, efficacy or time-saving claim", whose answer is no until the section 1.1 evidence and a separate owner decision exist (see Observability & Operations). Link it from `docs/LAUNCH_RUNBOOK.md` if the entry is new.
- **Release notes:** a standing line that the controlled release makes no outcome claim; no per-feature note otherwise.
- **Training / support:** support staff are told there is no measurement tool and no claim to quote; escalation goes to the product owner (OWNER-OPS-001 solo, school hours).

---

## Blueprint Reconciliation

`BLUEPRINT.md` (3.0-draft.5) contains **no span that states `BP-PILOT-OUTCOME-001`**. The reconciliation ledger has 0 hits for the identifier, the register classes it `INDEPENDENT_PRODUCT_HYPOTHESIS_PENDING_EVIDENCE`, and the plan states its scenario source as "original non-Blueprint product/control clause". D1 therefore reviews it "by its exact existing source; never pretend the Blueprint stated them". No candidate id is attached.

Compatible Blueprint context (read, not authority):

| Blueprint span | Reading | Status |
|----------------|---------|--------|
| 12.2 Research and evidence (line ~2608) | Assumptions are hypotheses until supported by retained, dated evidence from representative users; one urban school cannot prove a continental need. Consistent with FR-003. | Compatible |
| 13.1 Evidence before interface (line ~2791) | Requires representative research, measurable time/error/completion criteria, privacy-approved event definitions. Consistent with FR-002 and FR-015. | Compatible |
| Document header (lines ~13 to 25) | A section-ending "supports/completes" statement is scope intent, not evidence. Consistent with FR-001. | Compatible |
| 17.11 (line ~3927) "Before pilot release, accountable owners must approve..." | Reads as a narrow-pilot gate. Superseded as a shipping prerequisite by `SHIPPING_SCOPE_DECISION.md` and `OWNER-PILOT-001`; any optional study still needs its own authority. | RESOLVED by `OWNER-PILOT-001` |
| 24.5 mentorship tracking (line ~7175) | "Separately approved programme-outcome measures" is a different, alumni-programme concept. Not this hypothesis. | Not applicable; owned by the alumni features |

Contradictions with `PRODUCT_SPEC`, owner decisions and the release profile:

| # | Contradiction | Resolution |
|---|---------------|------------|
| 1 | `OWNER-OUTCOME-001` says "no register row, no cells" while the register holds a row with 8 `PENDING` and 5 `APPLIES` cells | RESOLVED: different profiles. The decision binds `FIRST_SCHOOL_PORTAL_V1`; the row belongs to `PILOT_TEMPLATE_UNAPPROVED` and is retained as a roadmap candidate. No row is added for the first-school profile. |
| 2 | `OWNER-UX-001` option N cites the hypothesis as the pilot's measurement instrument | RESOLVED by `OWNER-OUTCOME-001`: the text is removed in the governed edit (`PENDING-BOUND-EDITS`, item 7, rebind R1 targeted 2026-11-13). Until it lands, the stale text carries no authority. |
| 3 | `PRODUCT_SPEC` section 11: the pilot hypothesis "does not gate full-scope engineering" versus graph tasks D2 to D5 that must complete | RESOLVED: the tasks record a nonactivating boundary and test evidence only. Their completion approves nothing and gates nothing in the full-scope plan. |
| 4 | D3 to D5 write ceilings span auth, gdpr, subscriptions and Flutter auth screens although the hypothesis "cannot justify implementation" | RESOLVED: the ceilings are shared bucket limits. This feature changes none of those files; any edit there needs another requirement's justification (see Assumptions). |
| 5 | Section 6 says `PENDING` blocks approval and activation of "the named profile" while the row's disposition is already `ROADMAP_CANDIDATE` | RESOLVED: no contradiction. `ROADMAP_CANDIDATE` is an engineering retention disposition; the `PENDING` cells keep blocking `APPROVED_REQUIREMENT` and any activation. |
| 6 | `BP-TRUTH-AC-001` requires that marketing and status text make only supported claims, but no graph task lists `BP-TRUTH-001` as an owned requirement, so no executable copy scan is assigned | **OPEN** (`OWNER-OUTCOME-001`, the claim-scope decision). This spec records the obligation (FR-011) and covers it with D1 requirement-trace plus the D4 route scan. A copy-scan owner for marketing and portal text must be named by the surface features; returned as an open item. |

## Acceptance Criteria (Gherkin)

Every scenario below traces to `BP-PILOT-OUTCOME-AC-001`, with the global criterion it also exercises named where relevant.

### US-97.1 — The hypothesis stays unapproved until its protocol is complete

#### Scenario: A TBD measurement field blocks approval (BP-PILOT-OUTCOME-AC-001)
*   **Given** a measurement protocol in which the "primary outcome" field is `TBD`
*   **When** the policy helper evaluates it
*   **Then** the result lists "primary outcome" as a blocker
*   **And** `claimsPermitted`, `implementationJustified` and `activationAuthorized` are all `false`
*   **And** the disposition stays `ROADMAP_CANDIDATE`

#### Scenario: Every field defined but a required receipt absent (BP-PILOT-OUTCOME-AC-001)
*   **Given** all nine fields are defined with evidence references
*   **And** the independent-recomputation receipt is absent
*   **When** the policy helper evaluates it
*   **Then** the disposition is "evidence complete, awaiting approval"
*   **And** the blocker list names the missing receipt
*   **And** no approval is emitted

#### Scenario: A value with no verified evidence is treated as TBD (BP-PILOT-OUTCOME-AC-001, BP-GLOBAL-AC-002)
*   **Given** a field carries a target value but no evidence reference and no owner receipt
*   **When** the policy helper evaluates it
*   **Then** the field is reported as `TBD`
*   **And** the value is not echoed as an accepted target

#### Scenario: Absent evidence retains the hypothesis without a claim (BP-PILOT-OUTCOME-AC-001)
*   **Given** no discovery, baseline or protocol evidence exists
*   **When** the hypothesis is evaluated
*   **Then** it is retained as `ROADMAP_CANDIDATE`
*   **And** the result lists the exact missing measurement, discovery and competent-owner prerequisites
*   **And** the result carries no efficacy, adoption or time-saving statement

---

### US-97.2 — The hypothesis can be falsified and stopped

#### Scenario: A falsification trigger returns the hypothesis to discovery (BP-PILOT-OUTCOME-AC-001)
*   **Given** a protocol with evidence reporting that the predefined primary rule failed
*   **When** the policy helper evaluates it
*   **Then** the disposition is "falsified, returned to discovery"
*   **And** the same holds for a failed non-inferiority or safety guardrail, an invalid sample or missingness, a materially harmed segment, or evidence that the journey is not the outcome users need

#### Scenario: A severe breach stops the pilot and is not averaged (BP-PILOT-OUTCOME-AC-001, BP-GLOBAL-AC-003)
*   **Given** a confirmed cross-school disclosure
*   **And** every other metric passes
*   **When** the policy helper evaluates it
*   **Then** the disposition is "stopped"
*   **And** the passing metrics do not offset the breach
*   **And** the same holds for each of a custody or safeguarding breach, an inaccessible exclusion, coercive monitoring, and denial of a required correction or appeal path

#### Scenario: Fabricated or silently lost acknowledged state has zero tolerance (BP-PILOT-OUTCOME-AC-001, BP-GLOBAL-AC-004)
*   **Given** evidence of one fabricated mark or one silently lost server-acknowledged commit
*   **When** the policy helper evaluates it
*   **Then** the disposition is "stopped" regardless of any tolerance or sample size

#### Scenario: No post-hoc success rule (BP-PILOT-OUTCOME-AC-001)
*   **Given** a decision rule fixed in the protocol before any data
*   **When** a later input attempts to replace the rule after results are known
*   **Then** the helper treats the changed rule as a new protocol version that restarts approval and never accepts it as a pass for the earlier version
*   **And** the earlier verdict is not rewritten

---

### US-97.3 — The controlled V1 release makes no outcome claim

#### Scenario: The first-school profile does not reference the hypothesis (BP-PILOT-OUTCOME-AC-001)
*   **Given** the `FIRST_SCHOOL_PORTAL_V1` profile and the owner decision `OWNER-OUTCOME-001`
*   **When** the acceptance suite reads the profile and the register
*   **Then** the profile lists no requirement row, cell or protocol for `BP-PILOT-OUTCOME-001`
*   **And** the `PILOT_TEMPLATE_UNAPPROVED` row remains `ROADMAP_CANDIDATE`

#### Scenario: No operation exists for outcome measurement (BP-PILOT-OUTCOME-AC-001, BP-GLOBAL-AC-003)
*   **Given** the backend controller graph
*   **When** the route-registration scan runs
*   **Then** it finds 0 registered routes whose path segment, controller tag or handler decorator matches the closed denylist `pilot-outcome`, `outcome-measurement`, `efficacy` (FR-013)
*   **And** the scan reports a non-vacuous count of controllers inspected
*   **And** a synthetic route carrying one of those markers in a fixture controller is detected, proving the scan can fail

#### Scenario: Production refuses product traffic while no profile is approved (BP-PILOT-OUTCOME-AC-001, BP-GLOBAL-AC-010)
*   **Given** a runtime with `NODE_ENV=production`
*   **And** a route that is not an explicitly marked probe
*   **When** a request reaches the release-admission guard
*   **Then** the guard responds `503` with code `RELEASE_AUTHORITY_UNAVAILABLE`
*   **And** only a marked tenant-data-free probe is allowed

#### Scenario: Public text makes no outcome claim (BP-PILOT-OUTCOME-AC-001, BP-TRUTH-AC-001)
*   **Given** the release notes, marketing copy and status documents of the V1 release
*   **When** the reviewer traces each statement to the applicable profile and current evidence
*   **Then** there is no value, efficacy, adoption or time-saving claim
*   **And** any reference to the school or a testimonial has written consent
*   **And** a planned capability is labelled as a roadmap candidate with no availability implication

---

### US-97.4 — Evidence is independently recomputable and privacy-bounded

#### Scenario: Baseline recomputed by an independent reviewer (BP-PILOT-OUTCOME-AC-001)
*   **Given** a protocol citing de-identified source data for its baseline and thresholds
*   **When** an independent reviewer recomputes them
*   **Then** the recomputation receipt records the reviewer, the data digest and the matching result
*   **And** the helper treats the baseline as defined only with that receipt

#### Scenario: Each competent owner approves their own fields (BP-PILOT-OUTCOME-AC-001, BP-GLOBAL-AC-007)
*   **Given** a protocol whose human-burden field has a labor-owner receipt but whose privacy field has none
*   **When** the policy helper evaluates it
*   **Then** it names the privacy approval as the blocker
*   **And** the labor approval does not stand in for it

#### Scenario: A stale receipt is treated as absent (BP-PILOT-OUTCOME-AC-001)
*   **Given** an approval receipt whose digest does not match the current reviewed protocol bytes
*   **When** the policy helper evaluates it
*   **Then** the receipt is counted as absent
*   **And** the blocker names the stale approval

#### Scenario: The feature collects no pilot data (BP-PILOT-OUTCOME-AC-001, BP-GLOBAL-AC-007)
*   **Given** the shipped helper and its tests
*   **When** their inputs and fixtures are inspected
*   **Then** they contain no learner, guardian or staff identifier and no personal data
*   **And** no network, database or telemetry call exists in the helper

---

### US-97.5 — The control register stays traceable

#### Scenario: Register cells keep their exact states (BP-PILOT-OUTCOME-AC-001, BP-GLOBAL-AC-013)
*   **Given** the register row for `BP-PILOT-OUTCOME-001`
*   **When** the acceptance suite parses it
*   **Then** it has exactly one cell for each of the 13 global criteria
*   **And** 8 are `PENDING` and 5 are `APPLIES`
*   **And** none is a bare `N/A`

#### Scenario: A register edit without the matching spec change fails (BP-PILOT-OUTCOME-AC-001, BP-GLOBAL-AC-012)
*   **Given** a mutated register copy in which one `PENDING` cell is `APPLIES`
*   **When** the acceptance suite compares it with `PRODUCT_SPEC.md`
*   **Then** the suite fails naming the mismatch
*   **And** restoring the cell makes it pass

#### Scenario: Controlling checks can fail (BP-PILOT-OUTCOME-AC-001, BP-GLOBAL-AC-012)
*   **Given** each controlling check in this feature
*   **When** it is weakened in a retained mutation run
*   **Then** at least one named test turns red
*   **And** restoring the check turns it green

---

### US-97.6 — Choosing attendance as the instrument approves nothing

#### Scenario: The instrument choice approves no pilot, status, country or cohort (BP-PILOT-OUTCOME-AC-001)
*   **Given** a protocol that names attendance as the measurement instrument
*   **When** the policy helper evaluates it
*   **Then** the result approves no pilot, attendance status set, country or cohort
*   **And** the helper's input type has no field for any of them

## Test Coverage Map

Anchors (one row per `ac_map` entry of every graph task; the same list is in `features/anchors/CANONICAL-CONTROLS.json`). Each task has exactly one `ac_map` entry, `BP-PILOT-OUTCOME-001` / `BP-PILOT-OUTCOME-AC-001`.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Requirement and criterion trace is complete and unapproved (all US-97.1 to US-97.6 scenarios traced) | PRODUCT-D1-CANONICAL-CONTROLS | BP-PILOT-OUTCOME-001 | BP-PILOT-OUTCOME-AC-001 | `SPEC-CASE requirement-trace` |
| A TBD measurement field blocks approval | PRODUCT-D2-CANONICAL-CONTROLS | BP-PILOT-OUTCOME-001 | BP-PILOT-OUTCOME-AC-001 | `JEST-CASE backend/src/common/graph-canonical-controls-policy-helper.spec.ts::canonical controls policy helper (BP-PILOT-OUTCOME-001) keeps the pilot outcome hypothesis unapproved and claim-free while any measurement field is TBD` |
| Production refuses product traffic while no profile is approved | PRODUCT-D3-CANONICAL-CONTROLS | BP-PILOT-OUTCOME-001 | BP-PILOT-OUTCOME-AC-001 | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::ReleaseAdmissionGuard (INV-AUTHZ-028) denies every unmarked operation in a production NODE_ENV` |
| No operation exists for outcome measurement | PRODUCT-D4-CANONICAL-CONTROLS | BP-PILOT-OUTCOME-001 | BP-PILOT-OUTCOME-AC-001 | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::controller query and route-registration invariants registers no operation for the unapproved pilot outcome measurement` |
| A falsification trigger returns the hypothesis to discovery, and no engineering input approves it | PRODUCT-D5-CANONICAL-CONTROLS | BP-PILOT-OUTCOME-001 | BP-PILOT-OUTCOME-AC-001 | `JEST-CASE backend/src/common/graph-canonical-controls-acceptance.spec.ts::canonical controls acceptance (BP-PILOT-OUTCOME-AC-001) returns the hypothesis to discovery on a falsification trigger and never approves it from engineering input` |

Scenario-level plan inside those files (names are the intended Jest titles; implementers add them and may not drop one without editing this spec):

| Story | Scenario | Planned file | Planned test title |
|-------|----------|--------------|--------------------|
| US-97.1 | A TBD measurement field blocks approval | D2 helper spec | `keeps the pilot outcome hypothesis unapproved and claim-free while any measurement field is TBD` |
| US-97.1 | Every field defined but a required receipt absent | D2 helper spec | `stays awaiting approval when every field is defined but an owner or reviewer receipt is absent` |
| US-97.1 | A value with no verified evidence is treated as TBD | D2 helper spec | `refuses a field value that carries no verified evidence reference or owner receipt` |
| US-97.1 | Absent evidence retains the hypothesis without a claim | D2 helper spec | `names every missing prerequisite exactly and invents no value for a TBD field` |
| US-97.2 | A falsification trigger returns the hypothesis to discovery | D2 helper spec, D5 acceptance spec | `returns the hypothesis to discovery on each predefined falsification trigger` |
| US-97.2 | A severe breach stops the pilot and is not averaged | D2 helper spec | `treats a confirmed severe rights or safety breach as a stop, not an average` |
| US-97.2 | Fabricated or silently lost acknowledged state has zero tolerance | D2 helper spec | `treats fabricated or silently lost acknowledged state as zero tolerance` |
| US-97.2 | No post-hoc success rule | D2 helper spec | `treats a changed decision rule as a new protocol version that restarts approval` |
| US-97.3 | The first-school profile does not reference the hypothesis | D5 acceptance spec | `keeps FIRST_SCHOOL_PORTAL_V1 free of any outcome hypothesis row or reference` |
| US-97.3 | No operation exists for outcome measurement | D4 route-scan case | `registers no operation for the unapproved pilot outcome measurement` plus positive control `detects a synthetic outcome-measurement route` |
| US-97.3 | Production refuses product traffic while no profile is approved | D3 existing case | `denies every unmarked operation in a production NODE_ENV` (the 503 and `RELEASE_AUTHORITY_UNAVAILABLE`); the sibling case `allows only an explicitly marked tenant-data-free probe in production` covers the probe exception |
| US-97.3 | Public text makes no outcome claim | D1 requirement-trace (documentary) | review receipt; copy-scan owner is OPEN item 6 |
| US-97.4 | Baseline recomputed by an independent reviewer | D2 helper spec | `treats a baseline as defined only with an independent recomputation receipt` |
| US-97.4 | Each competent owner approves their own fields | D2 helper spec | `names the missing competent-owner approval and lets no other owner stand in` |
| US-97.4 | A stale receipt is treated as absent | D2 helper spec | `treats a receipt whose digest does not match the reviewed protocol as absent` |
| US-97.4 | The feature collects no pilot data | D2 helper spec | `never emits an approved disposition, claim permission or activation authority from any input` (output domain) plus a pure-module import check |
| US-97.5 | Register cells keep their exact states | D5 acceptance spec | `keeps the register row ROADMAP_CANDIDATE with 8 PENDING and 5 APPLIES cells and no bare N/A` |
| US-97.5 | A register edit without the matching spec change fails | D5 acceptance spec | `fails when a register cell differs from the reviewed specification` |
| US-97.5 | Controlling checks can fail | D5 mutation run | retained revert, fail, restore, pass evidence |
| US-97.6 | The instrument choice approves nothing | D2 helper spec | `accepts no instrument, status set, country or cohort field` |

## Agent implementation request

Copy when asking an implementation agent to build this feature (`@` this file):

```text
Implement Feature 97 (CANONICAL-CONTROLS) from @features/feature-97-canonical-controls.md on branch `feature/97-canonical-controls`.

Scope is deliberately small. BP-PILOT-OUTCOME-001 is an UNAPPROVED ROADMAP_CANDIDATE control. Do not add a screen, endpoint,
table, migration, feature flag or OpenAPI change. Do not edit files outside the declared write paths of the graph tasks.
Do not change product behavior in auth, gdpr or subscriptions; those paths are a shared ceiling, not a mandate.

Layer order:
1. D1 (specification): confirm the spec, register row and requirement trace agree; make no disposition change. Document task
   completion approves nothing.
2. D2 (backend/src/common/graph-canonical-controls-policy-helper.ts and its .spec.ts): a pure, versioned, nonactivating helper.
   Input: policy version, nine protocol fields (TBD or DEFINED with an evidence reference), receipts with digests, falsification
   and severe-breach evidence. Output: { policyVersion, disposition, blockers[], claimsPermitted: false,
   implementationJustified: false, activationAuthorized: false } with literal false types. No approval state exists in the
   output domain. Unknown version or malformed input fails closed. No clock, env, network, database or personal data.
3. D3 (existing specs): keep ReleaseAdmissionGuard unchanged and its spec green; do not add an environment switch.
4. D4: add the route-registration case to controller-contract-invariants.spec.ts with its non-vacuous count and a positive
   control (a synthetic outcome-measurement route must be detected). Apply the closed FR-013 rule to resolved route registrations
   (type-checked decorator and path resolution from the existing scanner, or Nest route metadata); do not rely on a raw
   source-text match as the only proof (INV-VERIFY-024).
5. D5 (backend/src/common/graph-canonical-controls-acceptance.spec.ts): register row 8 PENDING / 5 APPLIES / no bare N/A,
   FIRST_SCHOOL_PORTAL_V1 does not reference the hypothesis, falsification and no-approval acceptance, register-versus-spec
   mismatch fails.

Map every Gherkin scenario in the Test Coverage Map and keep the planned test titles. Prove each controlling check by
mutation (revert, watch it fail, restore, watch it pass) through the registered check, keeping full logs.
Run the canonical backend verification (docker info first, then scripts/canonical-backend-verification.mjs run and check).
Do not claim any outcome, efficacy or time-saving result anywhere. Do not mark the hypothesis APPROVED_REQUIREMENT.
```

**Reference updates for this feature:** `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` only if a governed rebind is authorized; `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` if the mutation work shows a clause is missing (record as `NEW-CLAUSE` first).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/CANONICAL-CONTROLS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- None: every file this feature edits is already a declared write path, and its new tests are listed under `new_paths`.

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated (here: no migration and no OpenAPI diff, both proven absent)
- [ ] isolation / authorization negative tests pass (release-admission refusal, no outcome route, no cross-tenant path)
- [ ] UX states + accessibility verified; docs and living reference updated (here: no screen exists; public text reviewed for outcome claims)
- [ ] graph product completion recorded; release-profile status updated (profile still does not reference the hypothesis)
- [ ] all 16 FR items satisfied and all 6 SC items met
- [ ] each controlling check proven by retained mutation evidence, with full logs
- [ ] the helper output contains no approved state, claim permission or activation authority, enforced by type and by test
- [ ] OQ-1 / OPEN item 6 (copy-scan owner) is either assigned or still visibly open in the return
- [ ] `python3 -B features/check_specs.py <root> CANONICAL-CONTROLS` exits 0

## Out of Scope

- Approving the pilot, the cohort, the country, the attendance statuses or any product claim; defining any `TBD` value; choosing targets or thresholds (owner decisions).
- Running a study: recruiting, consent capture, baseline collection, instrumentation, dashboards, A/B or other experimentation, and any outcome analytics.
- Any value, efficacy, adoption or time-saving claim in release notes, marketing or the portal. A later claim needs a separate reviewed owner decision with its own 8 cells (`OWNER-OUTCOME-001`).
- Attendance capture and commit behavior: owned by the features that carry `BP-ATTENDANCE-CAPTURE-001` (graph feature `BPA-ACADEMIC-PUBLICATION`) and `BP-ATTENDANCE-COMMIT-001` (`BPA-RECORD-BOUNDARIES`), under `OWNER-ATTENDANCE-001`.
- Telemetry and privacy controls: `BP-OPS-TELEMETRY-001` and `BP-PRIVACY-RIGHTS-001` (`BPB-SECURITY-PRIVACY-TELEMETRY`), `BP-PRODUCT-ANALYTICS-001` (`BPA-ADMISSIONS`), `BP-SESSION-REPLAY-001` (`BPA-WEB-NATIVE-CREDENTIALS`), `BP-CRASH-DIAGNOSTICS-001` (`BPB-PROVIDER-DATA-EXCHANGE`).
- Release authority: `BP-RELEASE-ACTIVATION-001` (`BPA-DURABLE-PROCESS`) and `BP-RELEASE-MANIFEST-001` (`BPA-TYPED-OFFLINE`); ADR-007 stays Proposed. This feature reuses the existing fail-closed guard and extends nothing.
- The other 31 pilot-template controls, native controls (portal-only profile, D3.6), file and export controls, and every Blueprint-derived requirement.
- Edits to auth, gdpr, subscriptions and the Flutter auth screens in the D3 to D5 write ceilings.
- Implementing the owner-gated governed rebind (`PENDING-BOUND-EDITS`) itself.

## Release Status

| Row | State |
|-----|-------|
| Enabled (or proposed ENABLED) in the draft `FIRST_SCHOOL_PORTAL_V1` | None. The hypothesis is group C6, "not referenced"; the controlled release claims no outcome. The release-admission guard and the unchanged profile are the only V1-facing effects. |
| Register row | `PILOT_TEMPLATE_UNAPPROVED`, `CONTROL_PREREQUISITE`, `ROADMAP_CANDIDATE`; 8 `PENDING` and 5 `APPLIES` cells. |
| Waiting on owner decisions | `OWNER-OUTCOME-001` holds the V1 posture. A claim-bearing study would need the discovery sample, baseline, primary and guardrail metrics, targets, confidence and missingness rule, and falsification and stop rule, approved first. `PENDING-BOUND-EDITS` rebind R1 (target 2026-11-13) removes the stale `OWNER-UX-001` option N text. |
| Post-launch | Possible only through a separate reviewed owner decision with its own cells, after the evidence in `PRODUCT_SPEC.md` section 1.1 exists. Nothing here selects a shipping pilot or narrows the full shipping scope. |
| Open items | OPEN 6: no graph task owns an executable copy scan for `BP-TRUTH-001` on marketing and portal text (decision id `OWNER-OUTCOME-001`). |

**Activation blockers from the register (generated).** 1 of the 1 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: for this control the "outcome" is the continued, visible absence of an approved pilot claim, so it is reached by evidence that nothing was approved and nothing activated, together with the owner actions below; repository work alone ends at VERIFIED / CODE-CONVERGED and is reported as FIXED-NOT-LIVE where an owner action remains. This section claims nothing is implemented, enabled, lawful or healthy today.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**

- FRs cite `BP-PILOT-OUTCOME-001`; every scenario cites `BP-PILOT-OUTCOME-AC-001`; the nine protocol fields, the falsification triggers and the severe-breach list are copied from `PRODUCT_SPEC.md` section 1.1.
- The posture is the DECIDED `OWNER-OUTCOME-001` (no outcome claim in the controlled V1) and `SHIPPING_SCOPE_DECISION.md`; `FIRST_SCHOOL_PORTAL_V1.md` was read and lists the hypothesis only as "not referenced".
- `BLUEPRINT.md` (3.0-draft.5) states no span for this identifier (ledger: 0 hits), and the compatible spans (12.2, 13.1, 17.11, 24.5) are dispositioned in Blueprint Reconciliation; contradiction 6 is OPEN with a decision id.
- Current-state facts (the existing fail-closed `ReleaseAdmissionGuard` and its production-denial case, the route-registration scanner) were read from the live repository on 2026-10-09.

**Evidence that would prove the specification wrong (falsifiers):**

- The owner decides to make a value claim from the pilot (`OWNER-OUTCOME-001` "reverses if"), which would make the unapproved posture obsolete and require a new protocol and its eight cells.
- The independent semantic reviewer finds that the helper's disposition names, receipt-digest binding or route denylist are wrong or too narrow (OQ-2).
- A route, flag, table or screen for outcome measurement is found already registered, or the route scan cannot detect its own positive control.
- A review shows that a register cell or the profile references the hypothesis in a way the spec forbids.

### 2. Implementation conformance

Trace per requirement (approved outcome -> reviewed requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement | Acceptance criterion | Decision record | Implementation boundary | Independent evidence (D5 anchor) | Production signal | Recovery / containment |
|-------------|----------------------|-----------------|-------------------------|----------------------------------|-----------|------------------------|
| `BP-PILOT-OUTCOME-001` | `BP-PILOT-OUTCOME-AC-001` | `OWNER-OUTCOME-001` (DECIDED) | `PRODUCT-D2-CANONICAL-CONTROLS` to `PRODUCT-D5-CANONICAL-CONTROLS` (helper, existing guard, route scan, acceptance spec) | `JEST-CASE backend/src/common/graph-canonical-controls-acceptance.spec.ts::canonical controls acceptance (BP-PILOT-OUTCOME-AC-001) returns the hypothesis to discovery on a falsification trigger and never approves it from engineering input` | no runtime signal by design; the release-admission refusal (503, `RELEASE_AUTHORITY_UNAVAILABLE`) for product traffic and a zero count of outcome routes in the scan | reviewed register and spec revert; delete the helper and added cases; no data or client to unship |

**Detect, contain, reverse:** detect through the route scan, the register-versus-spec check and the copy review (OPEN item 6); contain through the release-admission boundary and the absence of any flag, route or profile row; reverse by reverting the helper, the added cases and the acceptance spec, because nothing is persisted or exposed.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2 to D5 code and specs written on `feature/97-canonical-controls`; every anchor exists at its named path and full name; no screen, route, table, migration, flag or OpenAPI diff |
| VERIFIED | all anchors green on the exact tree under the canonical backend battery; mutation drills recorded with full logs; coverage gate unchanged |
| CODE-CONVERGED | the content-addressed zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (`MASTERPIECE_WORKFLOW.md`); learning may change the contract only before the zero anchor |
| RELEASE-READY | the exact artifact ships with the unchanged profile; the guard refusal re-proved in the production-like environment; the stale `OWNER-UX-001` option N text removed by the governed rebind R1 |
| PRODUCTION-COMPLETE | PRODUCTION-COMPLETE here means: the first school's release runs through its observation window with zero outcome routes, no claim in public text and no register or profile drift, with the copy-scan owner named |

**FIXED-NOT-LIVE rule:** any item below that needs an owner or provider action is listed with its owner and is never reported as deployed or closed until that action is evidenced:

- Name an owner for the executable copy scan of marketing and portal text (OPEN item 6 / OQ-1) - owner: engineering lead with the surface feature owners.
- Land the governed rebind R1 (target 2026-11-13) that removes the stale `OWNER-UX-001` option N text - owner: product owner.
- Independent semantic review of the helper's names, digest binding and route denylist (OQ-2) - owner: independent reviewer lane.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
