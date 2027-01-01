# Feature: Core-School Academic Structure: Grading Policy Versions and Assessment Definitions

**Feature ID:** 02
**BrightPath feature:** BPA-ACADEMIC-STRUCTURE
**Branch pattern:** `feature/02-academic-structure`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Let a school publish exact, versioned grading and assessment rules and define each assessment against a period, subject, cohort and policy version, so that every later grade is computed from authoritative versions with exact decimals and no client, default or tertiary parent can change its meaning.
**Graph tasks:** PRODUCT-D1-BPA-ACADEMIC-STRUCTURE (spec) · PRODUCT-D2..D5-BPA-ACADEMIC-STRUCTURE (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-01](feature-01-academic-publication.md) `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION` (before this feature's D4/D5); [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); [feature-89](feature-89-tertiary-timetable.md) `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 01, 05, 14, 15, 18, 19, 21, 30, 31, 36, 37, 39, 42, 52, 73. Functional context (informative, not graph edges): [feature-01-academic-publication.md](feature-01-academic-publication.md) (graph: PRODUCT-D3-BPA-ACADEMIC-PUBLICATION must be proved before this feature's D4/D5); graph tasks PRODUCT-D3-BPA-RECORD-BOUNDARIES (calendar, cohort, assignment, enrolment, attendance rows) and PRODUCT-D3-BPB-TERTIARY-TIMETABLE; GRAPH-SETUP and BLUEPRINT-SEMANTICS.
**Related:** PRODUCT_SPEC: BP-ASSESSMENT-POLICY-001, BP-ASSESSMENT-DEFINE-001, BP-BLUEPRINT-0172-001 (scenarios BP-CAND-0050, 0055, 0172, 0174, 0175, 0176, 0180). ADR-006, ADR-007. OWNER_DECISIONS_2026-10-07 LB-05, LB-07, LB-07-ACADEMIC (written school assessment policy due 2026-11-06). FIRST_SCHOOL_PORTAL_V1 list A rows 20 and 29.

---

## User Stories

### US-02.1: Publish or supersede a grading and assessment rule version
**As a** school administrator or principal  
**I want to** publish one grading and assessment rule version (scale, weights, rounding, status semantics) and later supersede it  
**So that** every grade is interpreted under exactly the version it was made under, weights never drift through binary floats, and a new version never republishes old grades

**Priority:** P1  
**Independent test:** Publish a policy with weights that overlap, then a valid one, use it, and supersede it while assessments are in use: invalid versions are refused, the valid one computes exact contributions (17 of 20 at weight 30 gives exactly 25.5), and old results keep their original interpretation.  
**Acceptance scenarios:** see US-02.1 under Acceptance Criteria

### US-02.2: Define or supersede an assessment against subject, cohort, period and policy
**As a** teacher or head of department with the assessment-definition capability  
**I want to** define an assessment bound to my school's subject, cohort, academic period, policy version and responsible actors  
**So that** invalid totals, weights, dates and collisions are rejected, stale policies cannot commit and a change to an in-use assessment keeps the historical interpretation

**Priority:** P1  
**Independent test:** Define assessments with a zero maximum, an out-of-range weight, a colliding date and a stale policy version: each is refused with a typed error; a valid definition succeeds once; editing it after grades exist creates a new version and leaves earlier grades interpretable.  
**Acceptance scenarios:** see US-02.2 under Acceptance Criteria

### US-02.3: Keep core-school semantics from enabling unrelated outcomes
**As a** product owner and release engineer  
**I want** the core-school academic parent to be unable to switch on course registration, GPA, rank, progression or competency output  
**So that** each of those outcomes needs its own atomic contract, source schema and release-profile entry

**Priority:** P2  
**Independent test:** Enable only the core-school rows in a test profile and call registration, GPA, rank, progression and competency operations: every one is absent or denied.  
**Acceptance scenarios:** see US-02.3 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-ASSESSMENT-POLICY-001): The platform MUST publish and supersede exactly one grading and assessment rule version at a time, as an immutable effective-dated version with a positive maximum, exact decimal weights in percentage points, a named rounding policy and explicit statuses for missing, absent, exempt, accommodated and not-assessed work. Invalid weights or ranges, floating-point error, a changed scale and in-use supersession MUST preserve the exact prior interpretation and MUST NOT republish grades; NestJS MUST recompute every result from the bound version and a client total MUST never override it.
  - Acceptance `BP-ASSESSMENT-POLICY-AC-001`: invalid weights/ranges, currency-like float error, changed scale and in-use supersession preserve exact prior interpretation and do not republish grades
  - Acceptance `BP-BLUEPRINT-0174-R02-AC-001`: Reject zero/negative maximum and out-of-range score; blank stays unentered, while absent/exempt/accommodated/not-assessed statuses follow explicit policy and never coerce to zero.
  - Acceptance `BP-BLUEPRINT-0175-R01-AC-001`: For score 17 of maximum 20 and weight 30 percentage points, retain exact 25.5 contribution before policy rounding; missing/overlapping weight definitions refuse calculation rather than silently normalize.
  - Acceptance `BP-BLUEPRINT-0176-R02-AC-001`: Tamper with a client-calculated total and submit exact source values: NestJS recomputes under the bound policy; binary-float rounding or client total cannot override result.
- **FR-002** (BP-ASSESSMENT-DEFINE-001): The platform MUST define and supersede an assessment as a versioned record bound to the school leaf, academic period, subject, cohort, grading-policy version, maximum score and unit, weight and responsible actors. Invalid total, weight or date, a collision, a stale policy and an in-use change MUST retain one valid definition and its historical interpretation; a blank score MUST never be zero, absent or complete by implication, and a stale roster, assignment, assessment or policy MUST fail before a grade commits.
  - Acceptance `BP-ASSESSMENT-DEFINE-AC-001`: invalid total/weight/date, collision, stale policy and in-use change retain one valid definition and historical interpretation
  - Acceptance `BP-BLUEPRINT-0174-R01-AC-001`: Reject zero/negative maximum and out-of-range score; blank stays unentered, while absent/exempt/accommodated/not-assessed statuses follow explicit policy and never coerce to zero.
  - Acceptance `BP-BLUEPRINT-0180-R02-AC-001`: Change roster, assignment, assessment or grading policy between draft and commit; CAS rejects stale base and retains both authored intent and current authorized version.
- **FR-003** (BP-BLUEPRINT-0172-001): The platform MUST NOT let a core-school parent identifier activate course registration, GPA, rank, progression or competency output; each proposed operation MUST select its own atomic contract and source schema. This control prerequisite grants no end-user capability by itself.
  - Acceptance `BP-BLUEPRINT-0172-AC-001`: A core-school parent ID cannot activate course registration, GPA, rank, progression or competency output; each proposed operation must select its own atomic contract and source schema.
- **FR-004** (INV-TENANCY-001, ADR-006): Every academic-configuration and assessment query and write MUST carry explicit `tenant_id` and the school leaf `organization_id` and resolve foreign references (period, subject, cohort, policy) inside the same scope; the live `assessments`, `grading_systems` and academic tables carry `tenant_id` only today, so the leaf MUST be added and backfilled before any new operation is enabled.
- **FR-005** (INV-CONC-019, INV-CONC-008): A change to roster, assignment, assessment or policy between draft and commit MUST be rejected by compare-and-set on a version, retaining both the authored intent and the current authorized version; `Idempotency-Key` and `intent_id` MUST bind the effect-defining digest.
- **FR-006** (INV-TRUTH-026, CLAUDE.md money/decimal rule): Weights, scores, maxima and contributions MUST be exact decimals (`@db.Decimal`, JSON strings on the wire) with a named rounding boundary; `max_marks` as a database integer and client-side float arithmetic MUST NOT remain authoritative.
- **FR-007** (BP-RELEASE-AC-001): Operations enabled by FIRST_SCHOOL_PORTAL_V1 (list A rows 20 and 29) MUST be reachable only through their catalogue operation ids; the school-supplied written assessment policy (LB-07-ACADEMIC) is configuration data, never a platform default, and no scale, weight, rounding rule, pass mark or quorum is invented.
### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-ASSESSMENT-DEFINE-001`, `BP-ASSESSMENT-POLICY-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |
| `BP-BLUEPRINT-0172-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The two atomic rows are list A (proposed ENABLED) in FIRST_SCHOOL_PORTAL_V1: `BP-ASSESSMENT-POLICY-001` and `BP-ASSESSMENT-DEFINE-001`. LB-05 and LB-07-ACADEMIC state that both leave the profile if the school's written assessment policy is not supplied by 2026-11-06 (the "eight grade rows"); this feature is specified in full either way.
- Policy values (scale, weights, rounding, pass marks, stages) come only from the school's signed written policy and are data configured through these rows; engineering builds and tests the generic policy-driven code against synthetic fixtures (LB-07).
- The graph feature's declared write footprint is the academic-configuration code (`backend/src/academic/**` including report cards, `backend/src/classes/**`) and five portal pages (`pages/academic/*`), while assessment rows themselves live in `backend/src/assessments/**` which is declared by BPA-ACADEMIC-PUBLICATION. Anchors here therefore test the policy-version, period/cohort binding and exact-arithmetic contract in the declared academic files, in two new spec files beside them (`assessment-policy-versions.spec.ts`, `assessment-definition-binding.spec.ts`) and in portal tests for two new components (`AssessmentPolicyManager`, `AssessmentDefinitionForm`) placed next to the five declared pages (all listed under `new_paths`). Feature 01 anchors the grade-level behaviour that shares candidates 0055, 0176 and 0180 (stale inputs and client totals at grade save and submit), but none of its 65 criteria is `BP-ASSESSMENT-DEFINE-001` or `BP-ASSESSMENT-POLICY-001`: those eight criteria are proved only by the anchors in this file, and the persistence code of the assessment rows (`backend/src/assessments/**`, declared by BPA-ACADEMIC-PUBLICATION, whose D3 the graph already requires before this feature's D4) must change under that footprint. This boundary is recorded as an open question.
- Live state is legacy: `assessments.max_marks` is an `Int` defaulting to 100, `weight` is `Decimal(5,2)`, there is no `organization_id` or version column, three overlapping state fields exist (`is_published`, `status`, `workflow_status`), `grading_systems` is unique per `(tenant_id, system_type)` with `grade_ranges Json` and no versions, edits use a status-and-scope compare-and-set (`assessment-edit-cas.ts`), and report-card letter grades are resolved from a JavaScript number percentage. The existing academic and classes spec files were listed; they cover legacy behaviour and, at most, fragments of the 8 criteria, and none is reused as an anchor.
- Academic calendar, level, subject, cohort and staff assignment rows are owned by other graph features (BPA-RECORD-BOUNDARIES owns calendar, cohort and assignment; BPA-LOCALE-POLICY owns level and subject); this feature consumes their versions and never redefines them.
- Capability names are working labels; `catalogue_operation_id` values come from the ADR-007 catalogue (LB-09).

---

## Edge Cases

- Weights that sum to more or less than the policy requires, or overlap, or are missing for a component: calculation is refused, never silently normalized to 100 (Blueprint 6.2).
- Score 17 of maximum 20 at weight 30 percentage points: the retained contribution is exactly 25.5 before any policy rounding; binary-float 25.499999... must never appear.
- Maximum zero, negative or non-numeric, or a score above the maximum: rejected; a blank score remains unentered and is neither zero nor absent.
- Absent, exempt, accommodated and not-assessed states: follow the explicit policy and never coerce to zero or to a pass.
- Policy superseded while assessments are in use: existing assessments keep the version they were defined under; new assessments take the new version; no grade is republished.
- Scale changed after a draft exists: the draft conflicts instead of silently rounding or defaulting (see feature 01 BP-BLUEPRINT-0317 scenario).
- Two actors define colliding assessments (same subject, cohort, period and component) at once: one succeeds, the other receives a typed collision; both attempts are audited.
- Roster, assignment or policy changes between draft and commit: compare-and-set rejects the stale base and keeps both authored intent and the current version.
- Assessment edited after grades exist: a new version is created; earlier grades remain interpretable under the earlier version.
- A client sends its own computed total or letter grade: ignored; NestJS recomputes under the bound policy and returns the authoritative result.
- Core-school parent id (`BP-ACADEMIC-SCHOOL-001`, `BP-GRADE-LIFECYCLE-001` and similar) used to request registration, GPA, rank, progression or competency: absent or denied; each needs its own atomic contract.
- Cross-tenant or cross-school ids for period, subject, cohort or policy: not found without confirming existence (INV-AUTHZ-025).

---

## Success Criteria

- **SC-001**: Every Gherkin scenario in this file has an executable anchor for each of PRODUCT-D1..D5-BPA-ACADEMIC-STRUCTURE (3 requirements, 8 acceptance criteria, 8 rows x 5 tasks = 40 rows).
- **SC-002**: For the fixture "score 17, maximum 20, weight 30 percentage points" the stored contribution equals exactly `25.5` as a decimal string in every API, report and export projection (mutation proof: convert to a JavaScript number and watch the D3 and D5 anchors fail).
- **SC-003**: No assessment can be defined, and no grade can commit, against a policy version that is not the one bound at definition time.
- **SC-004**: No endpoint accepts a client-calculated total or letter as authority (INV-SEC-004); a tampered total in a test request is overwritten by the recomputed value.
- **SC-005**: With only core-school rows enabled, the inventory test finds zero reachable registration, GPA, rank, progression or competency operations.
- **SC-006**: Second tenant and sibling-leaf actors cannot read, define or supersede any policy or assessment of the first (two tenants, two sibling leaves in test).

---

## Data Ownership & Isolation

Scope discriminant: **SCHOOL** scope (exact `tenant_id` plus the leaf `organization_id` of ADR-006) plus the academic-resource relationship (period, subject, cohort and staff assignment belong to that leaf). A tenant-wide actor never defines a school's assessment without the separately required school relationship (SCHOOL-SCOPE-AC-008).

| Rule | Requirement |
|------|-------------|
| Read scope | Staff read policy versions and assessment definitions for their school leaf; teachers read definitions for their assigned subject/cohort; unpublished grading detail is not part of this feature's read surface. |
| Write scope | `policy publish/supersede` and `assessment define/supersede` are separate capabilities; a teacher cannot publish policy; a policy publisher does not thereby define assessments; no role rank grants either (INV-AUTHZ-001, gate [37]). |
| Delegation ceiling | A delegator cannot grant policy-publish to anyone beyond their own scope or capability; an assessment definer must hold the live subject/cohort/period assignment at commit (INV-AUTHZ-018, INV-AUTHZ-022). |
| Separation of duties | Where the school policy requires it, the actor who prepares a policy draft is not the actor who publishes it (same pattern as the fee-policy default in LB-07-FINANCE). |
| Cross-scope access | Wrong tenant, wrong leaf, unknown id and unauthorized resource answer an identical not-found/denied body (INV-AUTHZ-025). |
| Implementation | One academic scope helper resolving period, subject, cohort and policy inside the leaf for every route (extend `program-organization-scope.helper.ts` and `class-organization-access.helper.ts`); equivalent routes share relationship authority (INV-AUTHZ-007). |

---

## Key Entities

- **AssessmentPolicyVersion**: immutable effective-dated rule version (scale, component weights in percentage points, rounding policy name, status semantics, letter/descriptor mapping as profile data).
- **AssessmentDefinition / DefinitionVersion**: school leaf, academic period, subject, cohort, policy version, maximum score and unit, weight, responsible actors, lifecycle.
- **AcademicPeriod, Subject, Cohort, StaffAssignment** (owned by BPA-RECORD-BOUNDARIES / BPA-LOCALE-POLICY; read-only inputs with versions).
- **ExactResult**: score, maximum, weight, normalized contribution and the retained denominator, cohort, exclusions, weights and policy/source versions (consumed by feature 01).
- **Audit fact** (required, atomic with each mutation).

---

## API Requirements

Proposed operations (`catalogue_operation_id` assigned by LB-09; the legacy `/assessments`, `/grades` and `/academic/**` routes stay behind the release gate and are not extended with these semantics). All mutations require `Idempotency-Key` plus a stable `intent_id`, declare `ZERO_OR_ONE` cardinality and write a required audit fact atomically.

| Method | Path (proposed) | Requirement | DTO / response | Notable errors |
|--------|-----------------|-------------|----------------|----------------|
| `POST` | `/academic/assessment-policies` | BP-ASSESSMENT-POLICY-001 | `PublishAssessmentPolicyDto` (weights as decimal strings, `rounding_policy`, status semantics) -> `AssessmentPolicyVersionDto` | 422 `WEIGHTS_OVERLAP`, `WEIGHTS_INCOMPLETE`, `RANGE_INVALID`; 409 intent conflict |
| `POST` | `/academic/assessment-policies/{id}/supersede` | BP-ASSESSMENT-POLICY-001 | `SupersedePolicyDto` (`base_version`, `effective_from`) | 409 `STALE_BASE_VERSION`; prior version kept |
| `GET` | `/academic/assessment-policies` | BP-ASSESSMENT-POLICY-001 | cursor pagination `limit` <= 100, `LIVE_KEYSET`, `has_more`, `next_cursor` | 400 bad cursor |
| `POST` | `/academic/assessments` | BP-ASSESSMENT-DEFINE-001 | `DefineAssessmentDto` (`period_id`, `subject_id`, `cohort_id`, `policy_version_id`, `max_score` decimal string, `unit`, `weight`) -> `AssessmentDefinitionDto` v1 | 422 `MAX_NOT_POSITIVE`, `WEIGHT_INVALID`, `DATE_INVALID`, `POLICY_STALE`; 409 `COLLISION` |
| `PUT` | `/academic/assessments/{id}` | BP-ASSESSMENT-DEFINE-001 | `ChangeAssessmentDto` with `base_version` -> `201` with the new `AssessmentDefinitionDto` version and `supersedes_version`; when grades already exist the body also carries `in_use: true` and `prior_version_retained: true` (a success that creates a new version is never reported as an error) | 409 `STALE_BASE_VERSION` (nothing written); 422 as for create |
| `GET` | `/academic/assessments/{id}/versions` | BP-ASSESSMENT-DEFINE-001 | read-only version history, cursor pagination `limit` <= 100 | not-found body identical for foreign and unknown ids |
| `GET` | `/academic/assessment-policies/{id}` | BP-ASSESSMENT-POLICY-001 | one policy version with effective range and actors | not-found body identical for foreign and unknown ids |
| `GET` | `/academic/assessments` | BP-ASSESSMENT-DEFINE-001 | cursor pagination `limit` <= 100 | 403 no scope |
| `GET` | `/academic/assessment-assignments` | BP-ASSESSMENT-DEFINE-001 or BP-GRADE-DRAFT-001 (school grant; no role label admits) | the caller's OWN live subject/cohort assignments of one school leaf with the periods of each; keyset pagination `limit` <= 100. PROVISIONAL (b1229) | 403 no grant; 404 (identical body) for a school outside the grant |
| `POST` | `/academic/assessments/{id}/preview` | BP-ASSESSMENT-POLICY-001 | `PreviewAssessmentDto` (exact source values as decimal strings) -> computed contribution labelled `preview: true`; no write, so no `Idempotency-Key`; never stored as authority | 422 decimal/range validation as for create; 404 identical body for foreign/unknown ids; 429 when the per-actor preview bucket is exhausted |

Authorization predicate for every row: authenticated principal, exact capability, `tenant_id` + leaf `organization_id`, live assignment for the subject/cohort/period (definition), then fresh policy/roster versions at commit. Rate limits: authenticated default with a per-actor bucket on publish/supersede and a separate per-actor bucket on preview (preview is compute-only but listed under DoS in STRIDE); bucket sizes are calibrated by LB-34 and are profile evidence, not values invented here; counters are atomic and shared across Vercel instances and fail closed on counter-store failure (SECURITY_SPEC 1.2). DTOs use class-validator with decimal-string validators; OpenAPI and generated clients are regenerated through the pinned scripts; money-like decimals serialize as strings.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) is the only surface of the draft profile. The five declared academic pages (`AcademicCalendarManager`, `AcademicDataManager`, `CourseCreditsPage`, `EnrollmentsManager`, `GradeLevelsManager`) are the configuration neighbours; the assessment policy editor and the definition form are two new components, `AssessmentPolicyManager` and `AssessmentDefinitionForm`, in `apps/portal/src/pages/academic/` (outside the five declared pages, recorded as a footprint question) and are mounted from the existing assessments management page declared under feature 01.

| Screen | States that MUST exist |
|--------|------------------------|
| Assessment policy editor | loading; empty ("No policy published"); validation errors per field (weights, ranges, rounding); preview of the 17-of-20-at-30 style worked example before publish; supersede confirmation showing "existing grades keep the version they were made under"; denied; conflict dialog for a stale base |
| Assessment definition form | loading (pickers show skeletons, submit disabled); empty ("You have no subject and cohort assignment for the current period" with no form fields, when the actor has no live assignment); period, subject, cohort and policy pickers limited to the user's assignments; positive-maximum and unit fields; collision error naming the clashing definition; "policy changed since you opened this" blocking error; in-use change confirmation ("Grades exist. Saving creates version N+1; existing grades keep version N."); denied (no capability: the route is not shown in navigation and a direct URL renders the permission-denied page); request error with retry; offline (online-only notice, submit disabled) |
| Version history | loading; empty ("Only one version exists"); read-only list of versions with effective dates and actors; no edit-in-place; denied and error states as above |
| Any numeric display | exact decimal strings, rounding boundary labelled; blank shown as "Not entered", never 0 |
| Offline | online-only notice; nothing saved locally (profile section 6) |

Accessibility: WCAG 2.2 AA, field errors associated with inputs and announced, no colour-only state, keyboard-complete dialogs, long and multi-part names.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only, RLS on every new table, `tenant_id` and leaf `organization_id` on each (school-scoped transactional data).

| Table (proposed) | Key columns and constraints |
|------------------|-----------------------------|
| `assessment_policy_versions` | `id`, `tenant_id`, `organization_id`, `version`, `effective_from`, `effective_to`, `rounding_policy`, `status_semantics jsonb`, `weights jsonb` (decimal strings), `created_by`; immutable; unique `(organization_id, version)`; one current version per school at a time (exclusion on overlapping effective ranges) |
| `assessment_definitions` / `assessment_definition_versions` | `period_id`, `subject_id`, `cohort_id`, `policy_version_id`, `max_score numeric(12,4) CHECK (> 0)`, `unit`, `weight numeric(7,4)`, `version`, `supersedes_version`; unique collision key `(organization_id, period_id, subject_id, cohort_id, component_key)` for the current version |

Legacy `assessments` (`max_marks Int`, three state fields, no leaf) and `grading_systems` (`grade_ranges Json`) are migrated forward by expand/contract: add the leaf and backfill unambiguously (failing closed on shared group scope), copy into versioned tables, switch reads, then contract once verification passes. Grades already issued stay bound to the version they used; no grade is republished by migration. Generated Prisma/Supabase types are never hand-edited.

---

## Security, Privacy & Offline

**Threats:** client-forged totals or letters, weight/rounding drift through binary floats, silent normalization of weights, policy supersession rewriting history, cross-school policy reuse by a group-wide actor, replayed definitions creating duplicates, stale-base overwrite, a core-school parent id activating tertiary or ranking outputs.

**PII classes:** none beyond actor ids in audit facts (this feature stores no learner data; scores are consumed in feature 01).

**Audit events (atomic, redacted):** policy published/superseded, definition created/changed, collision/stale refusals, preview calls (no storage). A missing audit write blocks the mutation (BP-AUDIT-WRITE-001).

**Offline:** none. Policy publication and definition are administrative, online-only, and revalidated at commit; a device draft of a definition is lost with the tab and the UI says so. Offline grade drafting that references a policy version is specified in feature 01 and conflicts, rather than rounds, when the scale changed.

---

## Non-Functional Requirements

Budgets are planning values; thresholds are versioned profile evidence measured on a current, obtainable low-end Android phone and a constrained mobile network (CLAUDE.md rule 7).

| Area | Requirement |
|------|-------------|
| Latency (server, p95) | Policy publish <= 500 ms; definition create/change <= 400 ms; list reads <= 300 ms at `limit=100`. |
| Portal budget | Policy and definition screens are lazy-loaded route chunks; no roster or grade data is fetched by these screens. Planning value (not an approved threshold, UX_SPEC section 9): each new route chunk adds <= 30 KB gzip of JavaScript beyond shared MUI/vendor chunks and a cold open transfers <= 100 KB of API JSON at `limit=100`; the measured values on the profile's representative device/network become the versioned threshold (UX-BUDGET-AC-001). |
| Scale | Planning ceiling per school: 20 policy versions retained, 2,000 assessment definitions per year, 10,000 definition versions; collision and listing queries are indexed on `(organization_id, period_id, subject_id, cohort_id)`. |
| Concurrency | Compare-and-set on `base_version`; exclusion constraint prevents overlapping policy effective ranges (INV-CONC-001, INV-TIME-006 gap-free half-open intervals). |
| Availability / RPO / RTO | Online-only administrative operations; acknowledged commits are durable in the primary database (a durability statement, not a platform RPO). Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | English-only UI in the draft profile; decimal separators follow the formatter but storage and API use plain decimal strings; letter/descriptor mappings are versioned profile data, not code defaults (Blueprint 6.2); no country grade table is assumed. |
| Accessibility | WCAG 2.2 AA. |
| Retention | Policy and definition versions are retained as history for the life of the grades that reference them; retention period is a counsel-set value (LB-08). |

---

## Observability & Operations

- **Logs:** structured, redacted; operation id, intent id, outcome code, tenant/leaf hashes; no learner data exists in this feature. Authorization denials log `catalogue_operation_id`, reason code (`NO_CAPABILITY`, `NO_ASSIGNMENT`, `OUT_OF_SCOPE`) and hashed scope only, never the requested period/subject/cohort/policy id or the request body (CLAUDE.md rule 8).
- **Metrics:** operation counts and latency; refusal counters by reason (`WEIGHTS_OVERLAP`, `MAX_NOT_POSITIVE`, `POLICY_STALE`, `COLLISION`, `STALE_BASE_VERSION`); number of assessments per policy version; preview-versus-commit divergence count (must be zero).
- **Traces:** spans for policy read, scope resolution and compare-and-set.
- **Alerts / SLO impact:** alert on any stored result whose recomputation differs from the stored value (exactness invariant breach), on audit-write failure, and on any assessment bound to a policy version outside its effective range; thresholds and runbook owner from OWNER-OPS-001, none invented.
- **Audit events:** as listed under Security; searchable by authorized audit search.
- **Runbook entries:** "wrong policy published" (supersede with a reasoned new version; never edit), "weights error discovered after grades" (new version, no republish, school decision on correction through feature 01), "collision backlog".
- **Support tooling:** read-only version history for one school; support staff see versions and actors, not learner data.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Network loss during publish/define | client timeout | "not confirmed", nothing queued | retry with same `intent_id`/key (INV-CONC-006) |
| Lost response after commit | retry with same key | original result shown | idempotency record returns the committed `effect_id` |
| Duplicate request / double click | unique key + single-flight | one version | second call replays (INV-CONC-010) |
| Concurrent definition or supersede | `base_version` mismatch / exclusion constraint | conflict dialog with both versions | author re-bases deliberately |
| Policy changed between draft and commit | policy version read at commit | `POLICY_STALE` | re-open with the current version; earlier intent retained |
| Roster/assignment removed mid-flow | live assignment check | denied with reason | no partial write |
| Capability revoked mid-flow | authorization snapshot (INV-AUTHZ-022) | denied on next call | no partial write |
| Audit write fails | atomic transaction | mutation fails closed | retry; no unaudited policy change |
| Migration backfill ambiguous | preflight | migration halts with diagnostics | operator-reviewed mapping; never guess (ADR-006 AC-007) |
| Float drift found in legacy results | recomputation alert | affected results flagged | recompute under exact decimals into new versions; originals retained |

---

## Rollout, Migration & Feature Flags

- **Gating:** `BP-ASSESSMENT-POLICY-001` and `BP-ASSESSMENT-DEFINE-001` are list A rows of FIRST_SCHOOL_PORTAL_V1 (draft) and enable only through ADR-007 catalogue operation ids and the profile; they leave the profile if the school's written policy is not supplied by 2026-11-06 (LB-07-ACADEMIC). Profile membership is the kill switch.
- **Migration order (expand / contract):** (1) add leaf `organization_id` to `assessments` and `grading_systems` and backfill; (2) add versioned policy/definition tables with RLS; (3) copy current `grading_systems` into a first policy version per school and current `assessments` into first definition versions, marked with their legacy origin; (4) dual-read through the new scope helper; (5) change `max_marks` consumers to the decimal maximum; (6) contract the three state fields into one lifecycle after verification. Each step additive first and reversible.
- **Import from existing systems:** none; the school's written policy is entered through the policy screen as data after sign-off.
- **Flags:** profile membership only.
- **Rollback:** disable the operations in the profile; keep tables and history; supersede forward with a reasoned version, never edit in place.

---

## Dependencies, Risks & Open Questions

| Item | Type | Mitigation / owner |
|------|------|--------------------|
| School's written assessment policy not yet supplied | owner fact | principal via LB-07-ACADEMIC; due 2026-11-06, else both rows leave the profile |
| Declared write footprint of this graph feature is academic-configuration code, while assessment rows live in `backend/src/assessments` (feature 01 footprint) | scope risk | graph maintainers decide whether to move footprint paths; until then the D3/D4 anchors are new spec and test files beside the declared academic files (listed under `new_paths`), and the assessment persistence code is delivered under feature 01's footprint (this feature's D4 already requires feature 01's D3) |
| Legacy float and integer assumptions (`max_marks Int`, JS-number percentages in letter lookup) | risk | migration step 5 and exactness alert; mutation proof on the 17-of-20 fixture |
| Upstream calendar/cohort/assignment versions (BPA-RECORD-BOUNDARIES) not yet proved | upstream dependency | typed read interface with contract-test fakes |
| Tertiary outputs (GPA, rank, registration) must not leak in via shared helpers | risk | boundary control scenario; separate atomic contracts |
| Does the rounding policy allow school-defined named policies or a closed catalogue? | open question | owner: product owner with the school via LB-07; default: closed catalogue of named policies, school selects |
| Does a letter/descriptor mapping belong to this feature or to BPA-LOCALE-POLICY? | open question | owner: product owner; default: mapping is versioned profile data referenced by the policy version |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-02-1** (DECIDED). Rounding policy: school-defined named policies or a closed catalogue (02)? **Decided value:** Closed, versioned catalogue of named rounding policies (exact decimal, defined tie rule); the school selects one in its signed assessment policy version. No school-defined free-form rounding expression.
- **O-02-2** (DECIDED). Does a letter/descriptor mapping belong to feature 02 or to locale policy (24)? **Decided value:** Feature 02: the mapping is versioned profile data referenced by the assessment policy version; feature 24 supplies only locale display labels.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Test pyramid for this feature. Anchor counts come from the Test Coverage Map: D1 8 `SPEC-CASE requirement-trace`; D2 8; D3 8; D4 8; D5 8 (one anchor per `ac_map` entry per task; no AC is closed by another task's evidence).

| Layer | Scope for this feature | Runner / gate |
|---|---|---|
| Unit | Exact-decimal arithmetic (17 of 20 at weight 30 -> 25.5), weight completeness/overlap validation, rounding-boundary function, status-semantics (blank/absent/exempt/accommodated/not-assessed), version compare-and-set, DTO decimal-string bounds (Jest in `backend/src/academic/**` and `backend/src/classes/**` plus the D2 policy-helper spec; Vitest for `AssessmentPolicyManager` and `AssessmentDefinitionForm`). | Jest (backend), Vitest (portal), `flutter test` (only where a Dart anchor exists) |
| Integration (real PostgreSQL) | Real PostgreSQL: exclusion constraint on overlapping policy effective ranges, `max_score > 0` check, collision unique key, immutable version tables, copy of legacy `grading_systems`/`assessments` into first versions, two-tenant and sibling-leaf isolation, audit row in the same transaction. | canonical backend verification in Docker (`node scripts/canonical-backend-verification.mjs run` then `check`) |
| Contract (OpenAPI / generated clients) | OpenAPI documents decimal-string fields and typed errors (`WEIGHTS_OVERLAP`, `MAX_NOT_POSITIVE`, `POLICY_STALE`, `COLLISION`, `STALE_BASE_VERSION`); generated TypeScript/Dart projections refreshed; no `number` type appears for score, maximum or weight. | `pnpm --filter backend swagger:export`; gates [25]-[27] (OpenAPI freshness, deterministic export, Dart SDK match); TypeScript projection typecheck gate [23] |
| End-to-end (Playwright) | Both rows are list A (proposed ENABLED), so the journey "publish policy -> define assessment -> supersede policy while in use" plus an axe pass on both screens is a RELEASE-READY precondition (not an anchor of this task set); it is added beside the existing portal e2e specs in the change that mounts the screens. | Playwright chromium against a fresh production build, gate [32] |
| Device (Flutter integration) | None: no native surface in the draft profile. | `flutter test` / integration_test; gate [40] and [58] when a Dart anchor exists |
| Load / performance | Policy publish p95 <= 500 ms; 50 concurrent definitions for one cohort produce exactly one winner per collision key. | measured against the profile budgets (CLAUDE.md rule 7), thresholds are profile evidence |
| Security (authz / IDOR / isolation negative) | IDOR across tenants/leaves for period/subject/cohort/policy ids; teacher denied policy publish; tampered client total overwritten; replay with changed body; core-school parent id used for tertiary outputs. | Jest negative suites with two tenants and two sibling leaves; semgrep ratchet gate [8]; gate [37] (role rank is never authorization) |

Anchor files (all new test names; an existing test is never reused as an anchor):

| File | Runner | Anchors by task | Status |
|---|---|---|---|
| `backend/src/common/graph-academic-structure-policy-helper.spec.ts` | jest | D2: 8 | declared write path |
| `backend/src/academic/assessment-definition-binding.spec.ts` | jest | D3: 3 | new file (declared in `new_paths`) |
| `backend/src/academic/assessment-policy-versions.spec.ts` | jest | D3: 2 | new file (declared in `new_paths`) |
| `backend/src/academic/report-cards/report-cards.service.spec.ts` | jest | D3: 2 | declared write path |
| `backend/src/academic/academic.module.spec.ts` | jest | D3: 1, D4: 1 | declared write path |
| `apps/portal/src/pages/academic/AssessmentDefinitionForm.test.tsx` | vitest | D4: 3 | new file (declared in `new_paths`) |
| `apps/portal/src/pages/academic/AssessmentPolicyManager.test.tsx` | vitest | D4: 3 | new file (declared in `new_paths`) |
| `backend/src/academic/report-cards/report-cards.controller.spec.ts` | jest | D4: 1 | declared write path |
| `backend/src/common/graph-academic-structure-acceptance.spec.ts` | jest | D5: 8 | declared write path |

**Coverage and mutation expectation.** Mutation proof: convert contribution to a JavaScript number, trust the client total, skip the policy-version check at commit, and let the core-school parent enable a tertiary output; each must make its D3 and D5 anchor fail, then restore and watch them pass. Backend coverage gate stays 99/99/99/81 (lines/statements/functions/branches); a test that cannot fail does not count (gates [11], [34], [34b] reject assertion-free and vacuous specs; gate [44] requires a behavioural proof for an invokable subject).

**Static and structural gates that must pass:** backend lint and the `tsc` build (ts-jest is transpile-only, so type errors are not caught by unit tests; gate [6]); god-file caps (gates [1]-[4]: backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200 - extract to `-helper.ts`/`-guard.ts`); no unbounded `findMany` (gate [5]); DTO runtime validation and column bounds (gates [42], [46], [54]); only applied-schema dependencies (gates [43], [52]); schema changes only via migrations (gate [55]); money and calendar semgrep rules (gates [8], [38]); spec-clause gate [41]. Run the whole mirror with `bash scripts/ci-local-gates.sh` before any claim of done.

**Canonical backend battery.** Check `docker info` first (a dead daemon gives an empty-log false green), then run the canonical backend verification and, immediately before reporting, its `check`; the receipt binds PASS to the exact HEAD and tracked/untracked backend inputs. Run the relevant section of `docs/audit/VERIFICATION.md` before marking any register entry closed.

---

## DevSecOps & Supply Chain

**STRIDE per operation group.** Rows below are the threats this feature adds beyond the platform baseline (SECURITY_SPEC, ADR-005 session boundary, ADR-006 scope).

| Operation group | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Policy publish / supersede | Non-administrator posing as policy publisher | Weights edited in place or normalized silently | Publisher denies a policy change | Policy of another school readable | Large weight tables causing slow validation | Teacher role escalating to policy-publish |
| Assessment define / supersede | Teacher defining outside assignment | Changing maximum after grades exist | No actor on a definition change | Definitions listing exposes other cohorts | Collision flood | Rank-only role defining assessments |
| Computation / preview | Client claims to be the authoritative calculator | Tampered client total | Disputed result with no retained inputs | Preview endpoint leaking other cohorts | Preview abuse | Preview result stored as authority |
| Core-school boundary | Parent id presented as a child operation | Profile edited to add tertiary rows | Unlogged enablement | Tertiary data visible in core-school views | n/a | Parent family activating GPA/rank outputs |

**OWASP mapping (API Security Top 10 2023 and ASVS 4.0).**

| Item | How this feature addresses it |
|---|---|
| API1 Broken object level authorization | Period, subject, cohort and policy ids resolved inside `tenant_id` + leaf with the live assignment; foreign ids answer the same not-found body. |
| API3 Broken object property level authorization | Totals and letters are response-only properties; request DTOs reject them (whitelist + forbidNonWhitelisted). |
| API4 Unrestricted resource consumption | Lists capped at 100; weight tables bounded by component count; per-actor buckets on publish/supersede. |
| API5 Broken function level authorization | Policy-publish and assessment-define are separate capabilities; no role rank (gate [37]). |
| API6 Unrestricted access to sensitive business flows | Policy supersession is versioned, reasoned and audited; no in-place edit exists. |
| ASVS V4 / V5 / V13 | Access control, input validation (decimal strings, bounds) and API schema validation with runtime DTOs. |

**SAST / DAST / semgrep.** Rules touched or relied on in `.claude/semgrep/brightpath-invariants.yml`: `brightpath-tenant-scope-on-service-id-lookups`, `brightpath-tenant-scope-on-skiproles-lookups`, `brightpath-no-success-false-200-in-controllers`, `brightpath-no-unguarded-console-log`, `brightpath-no-unlocked-count-then-cascade-delete`, `brightpath-no-float-money`, `brightpath-no-parsefloat-on-money` and `brightpath-no-ieee-money-conversion` (the same exact-decimal discipline applies to scores and weights). The finding count may never exceed `.semgrep-baseline` (gate [8]); new invariants are added as rules there, not as one-off scripts. DAST: authorized active scans only against an allowlisted non-production origin (INV-SEC-019).

**Secrets and keys.** No secret, token or provider credential in code, tests, fixtures, logs or migrations (INV-SEC-001, gate [16]); test data is synthetic; any new configuration is read from the environment through the validated config module, and rotation follows OWNER-OPS-001 / OPS-KEYS-001. No new secret.

**Dependencies and supply chain.** No new runtime dependency is introduced; any addition needs a licence check (INV-SEC-016), a pinned lockfile entry, CVE policy review, and appears in the SBOM (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`) / signed-release impact assessment of the release-trust work (ADR-007). Generated clients (`backend/openapi.json`, `packages/shared`, `packages/dart-sdk`) are regenerated only through the pinned scripts and never hand-edited.

**Least privilege.** The backend uses `service_role` and bypasses RLS, so least privilege is enforced in code: capability + tenant + school-leaf + resource predicates on every query, no caller-selected scope, no role-rank authority. New tables have RLS enabled and an INSERT-only grant for versions to the backend service role; no UPDATE/DELETE on version tables.

---

## Code Quality & Consistency

**Layering.** controller (thin: DTO binding, guards, capability decorator, Swagger) -> service (use case, transaction, idempotency, audit) -> helper/guard files (`-helper.ts`, `-guard.ts`, uncapped) -> Prisma with explicit `tenant_id` and school-leaf predicates. DTOs use class-validator with bounds that fit the columns they write (gate [42]) and every input binding is a runtime-validated class (gates [46], [54]). Errors use the shared error envelope and registered error codes (INV-TRUTH-009: a failed mutation has a visible outcome; no `success:false` with HTTP 200).

**Existing modules to reuse (extend, do not duplicate):**

- `backend/src/academic/report-cards/report-cards.helpers.ts` (already uses decimal arithmetic via `.div`/`.toNumber()` - extend, stop at the wire boundary)
- `backend/src/academic/report-cards/report-card-grading.helper.ts` and `backend/src/grades/grades-scale.helper.ts` (letter lookup - move to versioned policy input)
- `backend/src/academic/program-organization-scope.helper.ts` and `backend/src/classes/class-organization-access.helper.ts` (scope resolution; extend with the leaf predicate)
- `backend/src/assessments/assessment-edit-cas.ts` pattern (compare-and-set on scope) - generalise to `base_version`
- `backend/src/common/dto/pagination.dto.ts` (cursor lists capped at 100)

**Declared write-path footprint of the D3 task** (from `PRODUCT_DEVELOPMENT_TASKS.json`; nothing outside these paths may change): `backend/src/academic/` (51 files); `backend/src/academic/dto/` (11 files); `backend/src/academic/report-cards/` (8 files); `backend/src/classes/` (16 files); `backend/src/classes/dto/` (3 files).

**New code to add:**

- `backend/src/common/graph-academic-structure-policy-helper.ts` (D2): pure decision functions for weight validity, rounding boundary and policy-version binding, no I/O
- Typed error classes and registered error codes for each refusal reason
- Versioned policy/definition services split into `*-helper.ts` files to respect the 200-line service cap
- Decimal-string DTO validators shared with feature 01
- `apps/portal/src/pages/academic/AssessmentPolicyManager.tsx` and `AssessmentDefinitionForm.tsx` (MUI, one component per screen, each under the portal 300-line cap) with co-located Vitest tests
- `backend/src/academic/assessment-policy-versions.*` and `assessment-definition-binding.*` (service plus `-helper.ts`) with their spec files

**Naming and consistency.** Files are kebab-case with role suffixes (`*.controller.ts`, `*.service.ts`, `*-helper.ts`, `*.dto.ts`, `*.spec.ts`); DTO class names end in `Dto`; operation vocabulary is `catalogue_operation_id`, `intent_id`, `request_id`, `idempotency_key`, `effect_id` (never a bare `operation_id`); dates are school-calendar days resolved once from the tenant timezone; money (where present) is exact minor units. Web code uses MUI `sx`/`styled()` only (gate [49]); the portal uses `@brightpath/shared/api` and never calls Supabase for business data. Generated code (`backend/openapi.json`, `packages/*` generated files, `apps/portal/src/integrations/supabase/*`, `supabase/config.toml`) is never hand-edited.

- Tertiary program/course/research code in `backend/src/academic` is left untouched.

---

## UX Content, Design System & Accessibility

**Design system.** Web: MUI v7 components with `sx`/`styled()` and the portal theme tokens (spacing, palette, typography); no Tailwind in new web code. Native (later profile only): Flutter Material 3 / Cupertino, no WebView. Information architecture follows `docs/architecture/ROUTE_CLASSIFICATION.md`. Policy and definition screens live under the existing portal Academic and Assessments areas; policy publishing is a separate route behind its own capability and is not shown to teachers.

**Copy and microcopy.** Plain language, one idea per message, every error says what happened and what to do next, no blame, no internal codes in the visible text (codes appear only as a support reference). Registered messages for this feature:

| Situation | User-facing copy (English, draft profile) |
|---|---|
| Weights overlap | These weights overlap or leave gaps. Fix the weights so every component is counted exactly once. |
| Maximum not valid | The maximum score must be greater than zero. |
| Policy changed | The grading policy changed after you opened this. Reload to use the current version. |
| Collision | An assessment for this subject, cohort and period already exists. Open it or change the component. |
| Supersede confirmation | New grades will use this version. Grades already made keep the version they were made under. |
| Blank score | Not entered. A blank is not zero. |
| Preview label | Preview only. The saved result is calculated by the server. |
| Online only | You're offline. Nothing was saved. Reconnect and try again. |

**Localisation and RTL readiness.** The draft profile is English-only (OWNER-UX-001); all strings live in message catalogues keyed by id so later locales add translations without code changes; layouts use logical properties (`margin-inline`, `padding-inline`) so right-to-left scripts do not need a redesign; names, dates and numbers use locale-aware formatters with the school timezone; no string concatenation of sentence fragments. No language availability is claimed by this file.

**Responsive and low-bandwidth behaviour.** Forms are single-page with server-side validation, lists are cursor-paged at <= 100 rows and text-first, chunks are lazy; every submit is single-flight and a lost response shows "not confirmed" with a same-intent retry.

**WCAG 2.2 AA checks and how they are tested.**

- Weight tables are real tables with row/column headers; per-field errors are announced; the worked-example preview is text, not an image.
- Blank score cells read "Not entered" to screen readers, never "0".
- Keyboard-only walkthrough, visible focus, no focus traps in dialogs, logical tab order, target size >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), contrast >= 4.5:1 text and 3:1 UI, status never by colour alone, labels and error text programmatically associated, live regions for async outcomes; verified by Vitest + Testing Library role/label queries, an axe pass in the existing Playwright accessibility spec pattern (`apps/portal/e2e/accessibility.spec.ts`), and a manual screen-reader pass recorded as profile evidence (BP-GLOBAL-AC-008).

---

## Compliance & Data Governance

**Data classes and minimisation.** Collect only what the operation needs; a field absent from the approved data inventory is not collected (FIRST_SCHOOL_PORTAL_V1 section 5 lists what V1 does not collect).

| Data class | Fields | Lawful basis / consent | Retention and deletion | Subject access / export |
|---|---|---|---|---|
| Academic configuration | policy versions, weights, rounding policy, status semantics | School education purpose; school's signed policy | Retained for the life of referencing grades; counsel-set period | Through the school as controller |
| Assessment definitions | period, subject, cohort, maximum, weight, responsible actors | School education purpose | Retained as history; no cascade delete | Through the school |
| Actor identity | staff user ids in audit facts | Employment / school purpose | Per audit retention | Authorized audit search |
| Learner data | none stored by this feature | n/a | n/a | n/a |

**Lawful basis and consent.** Set by the legal and data-class matrix of the school's jurisdiction (LB-08, SECURITY_SPEC section 3); no basis, period or deadline is invented here and no real learner or staff data enters any environment, staging included, until the matrix exists. The school is the controller and BrightPath acts on its written instruction.

**Retention and deletion.** Periods are counsel-set planning values; history is retained by design (no cascading deletes of academic, financial, safeguarding or audit history); deletion periods must exceed the longest backup age-out or the procedure must purge backups on request (LB-08-RIGHTS-INCIDENT).

**Subject access, correction, restriction, erasure.** Handled manually through the school as controller in release 1 (BP-RIGHTS-* rows are list B, disabled), performed through an enabled product operation where one exists and otherwise by holding the record restricted; this is a planning assumption until counsel accepts it, not a legal conclusion.

**Cross-border transfer and processors.** Hosting regions and the subprocessor list are chosen once under LB-08-SUBPROCESSORS after counsel's transfer analysis; this feature adds no new processor.

**Audit trail.** Every protected mutation writes a required, redacted audit fact atomically with the effect (BP-AUDIT-WRITE-001); audit search is authorized and scope-limited (BP-AUDIT-SEARCH-001); audit retention is a counsel-set value.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every controller and DTO (`@ApiOperation`, `@ApiResponse` for each typed error); `backend/openapi.json` regenerated with `pnpm --filter backend swagger:export`; generated clients refreshed through the pinned scripts; operation entries carry the `catalogue_operation_id` once LB-09 assigns it.
- Administrator guide: writing and publishing a grading policy from the school's signed document; what supersede means.
- Teacher guide: defining an assessment and why blanks are never zero.
- Runbook: wrong policy published; weights error found after grades exist.
- Admin note: the rows are conditional on the school policy due 2026-11-06 (LB-07-ACADEMIC).
- **Release notes and living references:** release note entry stating the enabled/disabled state under the active release profile (never an availability claim beyond the profile); `docs/architecture/RBAC.md` and the route/operation inventory updated when capabilities or routes change; register cells changed only through the governed rebind.
- **Support routes:** the school administrator contacts the BrightPath operator through the controlled-release support channel defined with OWNER-OPS-001; operator runbooks above are the escalation path; support staff see operation metadata, never protected content.

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature are section 2.4 (L435-442, versioned academic configuration and capacity), section 2.6 (L468-474, assessment definitions and grade transitions), section 6 intro (L1496-1507, non-activatable core-school parents), section 6.1 (L1509-1516, effective-dated academic configuration), section 6.2 (L1524-1548, assessment semantics, exact decimal grading, client calculations are preview only) and section 6.3 (L1559-1560, stale inputs fail before commit). They are reconciled as candidates BP-CAND-0050, 0055, 0172, 0174, 0175, 0176 and 0180, all NORMATIVE and ACCEPTED. Canonical Blueprint admission (`INV-VERIFY-056`) is still pending, so nothing here is canonically approved.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirements in this feature |
|---|---|---|---|---|
| BP-CAND-0055 | Grades retain separate authoring, review, publication and appeal transitions. | BP-SPAN-0082 (BLUEPRINT.md L468-474, 2.6 Assessment, grade and report-card aggregates) | ACCEPTED | `BP-ASSESSMENT-DEFINE-001`, `BP-ASSESSMENT-POLICY-001` |
| BP-CAND-0174 | Assessment scoring distinguishes missing, absent and exempt states. | BP-SPAN-0290 (BLUEPRINT.md L1524-1530, 6.2 Assessment and exact grading semantics) | ACCEPTED | `BP-ASSESSMENT-DEFINE-001`, `BP-ASSESSMENT-POLICY-001` |
| BP-CAND-0180 | Stale academic inputs cannot commit a grade. | BP-SPAN-0297 (BLUEPRINT.md L1559-1560, 6.3 Grade lifecycle and separation of duties) | ACCEPTED | `BP-ASSESSMENT-DEFINE-001` |
| BP-CAND-0050 | Academic configuration and memberships preserve effective versions and capacity. | BP-SPAN-0075 (BLUEPRINT.md L435-442, 2.4 Learner and core-school academic aggregates); BP-SPAN-0287 (BLUEPRINT.md L1509-1516, 6.1 Versioned academic configuration) | ACCEPTED | `BP-ASSESSMENT-POLICY-001` |
| BP-CAND-0175 | Grade arithmetic retains exact source, weights and rounding. | BP-SPAN-0291 (BLUEPRINT.md L1530-1544, 6.2 Assessment and exact grading semantics) | ACCEPTED | `BP-ASSESSMENT-POLICY-001` |
| BP-CAND-0176 | Client calculations cannot become authoritative academic results. | BP-SPAN-0292 (BLUEPRINT.md L1544-1548, 6.2 Assessment and exact grading semantics) | ACCEPTED | `BP-ASSESSMENT-POLICY-001` |
| BP-CAND-0172 | Core-school semantics cannot enable tertiary or other unrelated outcomes. | BP-SPAN-0285 (BLUEPRINT.md L1496-1507, 6. Academic Operations) | ACCEPTED | `BP-BLUEPRINT-0172-001` |

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Blueprint 6.2: all arithmetic uses exact decimals and a named rounding policy; client calculations are preview only. | Live code: letter grades are resolved from a JavaScript number percentage (`calculateLetterGrade(percentage: number)`), report PDFs format with `toFixed(1)`, and `assessments.max_marks` is an `Int`. | Target: decimal-string storage and wire values; NestJS recomputes under the bound policy; legacy consumers are migrated (rollout step 5). The worked example (17 of 20 at weight 30 gives 25.5) is a normative conditional formula, not a default scale. | RESOLVED (design); implementation pending D3 |
| 2 | Blueprint 6.2: letter, descriptor and point mappings are versioned profile data; no country, curriculum or grade table is a default. | Live `grading_systems.grade_ranges Json` is one mutable row per tenant and system type. | Mappings become part of immutable policy versions; the school's signed policy supplies values. | RESOLVED (design) / OPEN: school policy values (LB-07-ACADEMIC) |
| 3 | Blueprint 6 intro: the core-school parents are non-activatable and tertiary registration, transcripts/GPA, rank, conduct and progression are separate capabilities. | Live `backend/src/academic` mixes core-school configuration with program/course enrolment and research projects (tertiary). | The control scenario proves a core-school profile cannot reach those outputs; tertiary code stays out of this profile and out of scope here. | RESOLVED (control) / OPEN: footprint split with graph maintainers |
| 4 | LB-05 names the "eight grade rows" including the policy and definition rows as conditional on the school's written policy by 2026-11-06. | FIRST_SCHOOL_PORTAL_V1 section 3 lists them unconditionally in list A. | This file specifies both rows in full and records the condition in Release Status; the profile table is amended by the governed rebind, not by this file. | RESOLVED (recorded) / OPEN: school fact due 2026-11-06 |
| 5 | Blueprint 2.4 says capacity is enforced from authoritative memberships under concurrency, not a mutable counter. | Not directly in this feature's two rows; capacity belongs to enrolment (BPA-RECORD-BOUNDARIES). | Referenced only as the consumer of cohort versions; no capacity logic here. | RESOLVED (scope) |
| 6 | BP-CAND-0055 is shared by two requirements and 0174 by both; each requirement owns its own criteria. | PRODUCT_DEVELOPMENT_PLAN: each phase requires its own evidence and cannot close another phase. | One scenario per AC with its own anchor in every task, even where the AC text repeats across requirements. | RESOLVED |

---

## Acceptance Criteria (Gherkin)

**AC-OWN-ASSIGNMENTS-CATALOGUE (own-assignment read, PROVISIONAL, ledger BM-296; owner confirms before main)**: `GET /academic/assessment-assignments` is the catalogued operation `academic.assessment_assignment.list_mine`. A release-restricted runtime MUST refuse it until an active manifest admits that exact id. It cites `BP-ASSESSMENT-ASSIGNMENT-MINE-LIST-001`, pending registration, so it is on no release list, and it states its keyset paging mode (INV-VERIFY-202). *Verified by:* `backend/src/release-catalogue/release-catalogue-last-piece-reads.spec.ts`.

### US-02.1 — Publish or supersede a grading and assessment rule version

#### Scenario: Assessment policy: invalid weights, float error, changed scale and in-use supersession keep the exact prior interpretation (`BP-ASSESSMENT-POLICY-AC-001`, `BP-ASSESSMENT-POLICY-001`)
*   **Given** a school administrator with the policy capability and a draft grading and assessment rule version in the school leaf scope
*   **When** the administrator publishes or supersedes the rule version, or a client submits its own computed total
*   **Then** invalid weights/ranges, currency-like float error, changed scale and in-use supersession preserve exact prior interpretation and do not republish grades

#### Scenario: Assessment policy: Assessment scoring distinguishes missing, absent and exempt states (`BP-BLUEPRINT-0174-R02-AC-001`, `BP-ASSESSMENT-POLICY-001`)
*   **Given** a school administrator with the policy capability and a draft grading and assessment rule version in the school leaf scope
*   **When** the administrator publishes a rule version with a zero, negative or out-of-range maximum and with status semantics for blank, absent, exempt, accommodated and not-assessed work, and a score is then entered against it
*   **Then** the system must reject zero/negative maximum and out-of-range score
*   **And** blank stays unentered, while absent/exempt/accommodated/not-assessed statuses follow explicit policy and never coerce to zero

#### Scenario: Assessment policy: Grade arithmetic retains exact source, weights and rounding (`BP-BLUEPRINT-0175-R01-AC-001`, `BP-ASSESSMENT-POLICY-001`)
*   **Given** a school administrator with the policy capability and a draft grading and assessment rule version in the school leaf scope
*   **When** a result is calculated from score 17 of maximum 20 at weight 30 percentage points, and from a weight set with a missing or overlapping definition
*   **Then** for score 17 of maximum 20 and weight 30 percentage points, retain exact 25.5 contribution before policy rounding
*   **And** missing/overlapping weight definitions refuse calculation rather than silently normalize

#### Scenario: Assessment policy: Client calculations cannot become authoritative academic results (`BP-BLUEPRINT-0176-R02-AC-001`, `BP-ASSESSMENT-POLICY-001`)
*   **Given** a school administrator with the policy capability and a draft grading and assessment rule version in the school leaf scope
*   **When** the following case is exercised: Tamper with a client-calculated total and submit exact source values
*   **Then** NestJS recomputes under the bound policy
*   **And** binary-float rounding or client total cannot override result

---

### US-02.2 — Define or supersede an assessment against subject, cohort, period and policy

#### Scenario: Assessment definition: invalid total, weight or date, collision, stale policy and in-use change keep one valid definition (`BP-ASSESSMENT-DEFINE-AC-001`, `BP-ASSESSMENT-DEFINE-001`)
*   **Given** a teacher or head of department holding the definition capability for a subject and cohort in the current academic period, and a published policy version
*   **When** the actor defines, changes or supersedes an assessment
*   **Then** invalid total/weight/date, collision, stale policy and in-use change retain one valid definition and historical interpretation

#### Scenario: Assessment definition: Assessment scoring distinguishes missing, absent and exempt states (`BP-BLUEPRINT-0174-R01-AC-001`, `BP-ASSESSMENT-DEFINE-001`)
*   **Given** a teacher or head of department holding the definition capability for a subject and cohort in the current academic period, and a published policy version
*   **When** the actor defines an assessment with a zero or negative maximum, and a score is then entered out of range, left blank, or marked absent, exempt, accommodated or not assessed
*   **Then** the system must reject zero/negative maximum and out-of-range score
*   **And** blank stays unentered, while absent/exempt/accommodated/not-assessed statuses follow explicit policy and never coerce to zero

#### Scenario: Assessment definition: Stale academic inputs cannot commit a grade (`BP-BLUEPRINT-0180-R02-AC-001`, `BP-ASSESSMENT-DEFINE-001`)
*   **Given** a teacher or head of department holding the definition capability for a subject and cohort in the current academic period, and a published policy version
*   **When** the following case is exercised: Change roster, assignment, assessment or grading policy between draft and commit
*   **Then** CAS rejects stale base and retains both authored intent and current authorized version

---

### US-02.3 — Keep core-school semantics from enabling unrelated outcomes

#### Scenario: Core-school boundary: a core-school parent id cannot activate tertiary or ranking outputs (`BP-BLUEPRINT-0172-AC-001`, `BP-BLUEPRINT-0172-001`)
*   **Given** a release profile that enables only core-school academic rows
*   **When** a parent family id is used to try to activate registration, GPA, rank, progression or competency output
*   **Then** a core-school parent ID cannot activate course registration, GPA, rank, progression or competency output
*   **And** each proposed operation must select its own atomic contract and source schema

---

---

## Test Coverage Map

One row per `ac_map` entry of every graph task (anchors are mirrored in `features/anchors/BPA-ACADEMIC-STRUCTURE.json`). `SPEC-CASE requirement-trace` is the only anchor kind allowed for the D1 specification task. Every D2-D5 anchor names a new test case that proves the whole criterion; the existing specs in the declared files cover legacy behaviour and, at most, fragments of a criterion, so none is reused as an anchor. Test name convention: `describe("<FID> <Dn>")` + `it("<AC id>: <scenario title>")`.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| Assessment definition: invalid total, weight or date, collision, stale policy and in-use change keep one valid definition | D1 | `BP-ASSESSMENT-DEFINE-001` | `BP-ASSESSMENT-DEFINE-AC-001` | `SPEC-CASE requirement-trace` |
| Assessment definition: Assessment scoring distinguishes missing, absent and exempt states | D1 | `BP-ASSESSMENT-DEFINE-001` | `BP-BLUEPRINT-0174-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Assessment definition: Stale academic inputs cannot commit a grade | D1 | `BP-ASSESSMENT-DEFINE-001` | `BP-BLUEPRINT-0180-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Assessment policy: invalid weights, float error, changed scale and in-use supersession keep the exact prior interpretation | D1 | `BP-ASSESSMENT-POLICY-001` | `BP-ASSESSMENT-POLICY-AC-001` | `SPEC-CASE requirement-trace` |
| Assessment policy: Assessment scoring distinguishes missing, absent and exempt states | D1 | `BP-ASSESSMENT-POLICY-001` | `BP-BLUEPRINT-0174-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Assessment policy: Grade arithmetic retains exact source, weights and rounding | D1 | `BP-ASSESSMENT-POLICY-001` | `BP-BLUEPRINT-0175-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Assessment policy: Client calculations cannot become authoritative academic results | D1 | `BP-ASSESSMENT-POLICY-001` | `BP-BLUEPRINT-0176-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Core-school boundary: a core-school parent id cannot activate tertiary or ranking outputs | D1 | `BP-BLUEPRINT-0172-001` | `BP-BLUEPRINT-0172-AC-001` | `SPEC-CASE requirement-trace` |
| Assessment definition: invalid total, weight or date, collision, stale policy and in-use change keep one valid definition | D2 | `BP-ASSESSMENT-DEFINE-001` | `BP-ASSESSMENT-DEFINE-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-policy-helper.spec.ts::BPA-ACADEMIC-STRUCTURE D2 BP-ASSESSMENT-DEFINE-AC-001: Assessment definition: invalid total, weight or date, collision, stale policy and in-use change keep one valid definition` |
| Assessment definition: Assessment scoring distinguishes missing, absent and exempt states | D2 | `BP-ASSESSMENT-DEFINE-001` | `BP-BLUEPRINT-0174-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-policy-helper.spec.ts::BPA-ACADEMIC-STRUCTURE D2 BP-BLUEPRINT-0174-R01-AC-001: Assessment definition: Assessment scoring distinguishes missing, absent and exempt states` |
| Assessment definition: Stale academic inputs cannot commit a grade | D2 | `BP-ASSESSMENT-DEFINE-001` | `BP-BLUEPRINT-0180-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-policy-helper.spec.ts::BPA-ACADEMIC-STRUCTURE D2 BP-BLUEPRINT-0180-R02-AC-001: Assessment definition: Stale academic inputs cannot commit a grade` |
| Assessment policy: invalid weights, float error, changed scale and in-use supersession keep the exact prior interpretation | D2 | `BP-ASSESSMENT-POLICY-001` | `BP-ASSESSMENT-POLICY-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-policy-helper.spec.ts::BPA-ACADEMIC-STRUCTURE D2 BP-ASSESSMENT-POLICY-AC-001: Assessment policy: invalid weights, float error, changed scale and in-use supersession keep the exact prior interpretation` |
| Assessment policy: Assessment scoring distinguishes missing, absent and exempt states | D2 | `BP-ASSESSMENT-POLICY-001` | `BP-BLUEPRINT-0174-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-policy-helper.spec.ts::BPA-ACADEMIC-STRUCTURE D2 BP-BLUEPRINT-0174-R02-AC-001: Assessment policy: Assessment scoring distinguishes missing, absent and exempt states` |
| Assessment policy: Grade arithmetic retains exact source, weights and rounding | D2 | `BP-ASSESSMENT-POLICY-001` | `BP-BLUEPRINT-0175-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-policy-helper.spec.ts::BPA-ACADEMIC-STRUCTURE D2 BP-BLUEPRINT-0175-R01-AC-001: Assessment policy: Grade arithmetic retains exact source, weights and rounding` |
| Assessment policy: Client calculations cannot become authoritative academic results | D2 | `BP-ASSESSMENT-POLICY-001` | `BP-BLUEPRINT-0176-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-policy-helper.spec.ts::BPA-ACADEMIC-STRUCTURE D2 BP-BLUEPRINT-0176-R02-AC-001: Assessment policy: Client calculations cannot become authoritative academic results` |
| Core-school boundary: a core-school parent id cannot activate tertiary or ranking outputs | D2 | `BP-BLUEPRINT-0172-001` | `BP-BLUEPRINT-0172-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-policy-helper.spec.ts::BPA-ACADEMIC-STRUCTURE D2 BP-BLUEPRINT-0172-AC-001: Core-school boundary: a core-school parent id cannot activate tertiary or ranking outputs` |
| Assessment definition: invalid total, weight or date, collision, stale policy and in-use change keep one valid definition | D3 | `BP-ASSESSMENT-DEFINE-001` | `BP-ASSESSMENT-DEFINE-AC-001` | `JEST-CASE backend/src/academic/assessment-definition-binding.spec.ts::BPA-ACADEMIC-STRUCTURE D3 BP-ASSESSMENT-DEFINE-AC-001: Assessment definition: invalid total, weight or date, collision, stale policy and in-use change keep one valid definition` |
| Assessment definition: Assessment scoring distinguishes missing, absent and exempt states | D3 | `BP-ASSESSMENT-DEFINE-001` | `BP-BLUEPRINT-0174-R01-AC-001` | `JEST-CASE backend/src/academic/assessment-definition-binding.spec.ts::BPA-ACADEMIC-STRUCTURE D3 BP-BLUEPRINT-0174-R01-AC-001: Assessment definition: Assessment scoring distinguishes missing, absent and exempt states` |
| Assessment definition: Stale academic inputs cannot commit a grade | D3 | `BP-ASSESSMENT-DEFINE-001` | `BP-BLUEPRINT-0180-R02-AC-001` | `JEST-CASE backend/src/academic/assessment-definition-binding.spec.ts::BPA-ACADEMIC-STRUCTURE D3 BP-BLUEPRINT-0180-R02-AC-001: Assessment definition: Stale academic inputs cannot commit a grade` |
| Assessment policy: invalid weights, float error, changed scale and in-use supersession keep the exact prior interpretation | D3 | `BP-ASSESSMENT-POLICY-001` | `BP-ASSESSMENT-POLICY-AC-001` | `JEST-CASE backend/src/academic/assessment-policy-versions.spec.ts::BPA-ACADEMIC-STRUCTURE D3 BP-ASSESSMENT-POLICY-AC-001: Assessment policy: invalid weights, float error, changed scale and in-use supersession keep the exact prior interpretation` |
| Assessment policy: Assessment scoring distinguishes missing, absent and exempt states | D3 | `BP-ASSESSMENT-POLICY-001` | `BP-BLUEPRINT-0174-R02-AC-001` | `JEST-CASE backend/src/academic/assessment-policy-versions.spec.ts::BPA-ACADEMIC-STRUCTURE D3 BP-BLUEPRINT-0174-R02-AC-001: Assessment policy: Assessment scoring distinguishes missing, absent and exempt states` |
| Assessment policy: Grade arithmetic retains exact source, weights and rounding | D3 | `BP-ASSESSMENT-POLICY-001` | `BP-BLUEPRINT-0175-R01-AC-001` | `JEST-CASE backend/src/academic/report-cards/report-cards.service.spec.ts::BPA-ACADEMIC-STRUCTURE D3 BP-BLUEPRINT-0175-R01-AC-001: Assessment policy: Grade arithmetic retains exact source, weights and rounding` |
| Assessment policy: Client calculations cannot become authoritative academic results | D3 | `BP-ASSESSMENT-POLICY-001` | `BP-BLUEPRINT-0176-R02-AC-001` | `JEST-CASE backend/src/academic/report-cards/report-cards.service.spec.ts::BPA-ACADEMIC-STRUCTURE D3 BP-BLUEPRINT-0176-R02-AC-001: Assessment policy: Client calculations cannot become authoritative academic results` |
| Core-school boundary: a core-school parent id cannot activate tertiary or ranking outputs | D3 | `BP-BLUEPRINT-0172-001` | `BP-BLUEPRINT-0172-AC-001` | `JEST-CASE backend/src/academic/academic.module.spec.ts::BPA-ACADEMIC-STRUCTURE D3 BP-BLUEPRINT-0172-AC-001: Core-school boundary: a core-school parent id cannot activate tertiary or ranking outputs` |
| Assessment definition: invalid total, weight or date, collision, stale policy and in-use change keep one valid definition | D4 | `BP-ASSESSMENT-DEFINE-001` | `BP-ASSESSMENT-DEFINE-AC-001` | `VITEST-CASE apps/portal/src/pages/academic/AssessmentDefinitionForm.test.tsx::BPA-ACADEMIC-STRUCTURE D4 BP-ASSESSMENT-DEFINE-AC-001: Assessment definition: invalid total, weight or date, collision, stale policy and in-use change keep one valid definition` |
| Assessment definition: Assessment scoring distinguishes missing, absent and exempt states | D4 | `BP-ASSESSMENT-DEFINE-001` | `BP-BLUEPRINT-0174-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/academic/AssessmentDefinitionForm.test.tsx::BPA-ACADEMIC-STRUCTURE D4 BP-BLUEPRINT-0174-R01-AC-001: Assessment definition: Assessment scoring distinguishes missing, absent and exempt states` |
| Assessment definition: Stale academic inputs cannot commit a grade | D4 | `BP-ASSESSMENT-DEFINE-001` | `BP-BLUEPRINT-0180-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/academic/AssessmentDefinitionForm.test.tsx::BPA-ACADEMIC-STRUCTURE D4 BP-BLUEPRINT-0180-R02-AC-001: Assessment definition: Stale academic inputs cannot commit a grade` |
| Assessment policy: invalid weights, float error, changed scale and in-use supersession keep the exact prior interpretation | D4 | `BP-ASSESSMENT-POLICY-001` | `BP-ASSESSMENT-POLICY-AC-001` | `VITEST-CASE apps/portal/src/pages/academic/AssessmentPolicyManager.test.tsx::BPA-ACADEMIC-STRUCTURE D4 BP-ASSESSMENT-POLICY-AC-001: Assessment policy: invalid weights, float error, changed scale and in-use supersession keep the exact prior interpretation` |
| Assessment policy: Assessment scoring distinguishes missing, absent and exempt states | D4 | `BP-ASSESSMENT-POLICY-001` | `BP-BLUEPRINT-0174-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/academic/AssessmentPolicyManager.test.tsx::BPA-ACADEMIC-STRUCTURE D4 BP-BLUEPRINT-0174-R02-AC-001: Assessment policy: Assessment scoring distinguishes missing, absent and exempt states` |
| Assessment policy: Grade arithmetic retains exact source, weights and rounding | D4 | `BP-ASSESSMENT-POLICY-001` | `BP-BLUEPRINT-0175-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/academic/AssessmentPolicyManager.test.tsx::BPA-ACADEMIC-STRUCTURE D4 BP-BLUEPRINT-0175-R01-AC-001: Assessment policy: Grade arithmetic retains exact source, weights and rounding` |
| Assessment policy: Client calculations cannot become authoritative academic results | D4 | `BP-ASSESSMENT-POLICY-001` | `BP-BLUEPRINT-0176-R02-AC-001` | `JEST-CASE backend/src/academic/report-cards/report-cards.controller.spec.ts::BPA-ACADEMIC-STRUCTURE D4 BP-BLUEPRINT-0176-R02-AC-001: Assessment policy: Client calculations cannot become authoritative academic results` |
| Core-school boundary: a core-school parent id cannot activate tertiary or ranking outputs | D4 | `BP-BLUEPRINT-0172-001` | `BP-BLUEPRINT-0172-AC-001` | `JEST-CASE backend/src/academic/academic.module.spec.ts::BPA-ACADEMIC-STRUCTURE D4 BP-BLUEPRINT-0172-AC-001: Core-school boundary: a core-school parent id cannot activate tertiary or ranking outputs` |
| Assessment definition: invalid total, weight or date, collision, stale policy and in-use change keep one valid definition | D5 | `BP-ASSESSMENT-DEFINE-001` | `BP-ASSESSMENT-DEFINE-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-acceptance.spec.ts::BPA-ACADEMIC-STRUCTURE D5 BP-ASSESSMENT-DEFINE-AC-001: Assessment definition: invalid total, weight or date, collision, stale policy and in-use change keep one valid definition` |
| Assessment definition: Assessment scoring distinguishes missing, absent and exempt states | D5 | `BP-ASSESSMENT-DEFINE-001` | `BP-BLUEPRINT-0174-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-acceptance.spec.ts::BPA-ACADEMIC-STRUCTURE D5 BP-BLUEPRINT-0174-R01-AC-001: Assessment definition: Assessment scoring distinguishes missing, absent and exempt states` |
| Assessment definition: Stale academic inputs cannot commit a grade | D5 | `BP-ASSESSMENT-DEFINE-001` | `BP-BLUEPRINT-0180-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-acceptance.spec.ts::BPA-ACADEMIC-STRUCTURE D5 BP-BLUEPRINT-0180-R02-AC-001: Assessment definition: Stale academic inputs cannot commit a grade` |
| Assessment policy: invalid weights, float error, changed scale and in-use supersession keep the exact prior interpretation | D5 | `BP-ASSESSMENT-POLICY-001` | `BP-ASSESSMENT-POLICY-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-acceptance.spec.ts::BPA-ACADEMIC-STRUCTURE D5 BP-ASSESSMENT-POLICY-AC-001: Assessment policy: invalid weights, float error, changed scale and in-use supersession keep the exact prior interpretation` |
| Assessment policy: Assessment scoring distinguishes missing, absent and exempt states | D5 | `BP-ASSESSMENT-POLICY-001` | `BP-BLUEPRINT-0174-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-acceptance.spec.ts::BPA-ACADEMIC-STRUCTURE D5 BP-BLUEPRINT-0174-R02-AC-001: Assessment policy: Assessment scoring distinguishes missing, absent and exempt states` |
| Assessment policy: Grade arithmetic retains exact source, weights and rounding | D5 | `BP-ASSESSMENT-POLICY-001` | `BP-BLUEPRINT-0175-R01-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-acceptance.spec.ts::BPA-ACADEMIC-STRUCTURE D5 BP-BLUEPRINT-0175-R01-AC-001: Assessment policy: Grade arithmetic retains exact source, weights and rounding` |
| Assessment policy: Client calculations cannot become authoritative academic results | D5 | `BP-ASSESSMENT-POLICY-001` | `BP-BLUEPRINT-0176-R02-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-acceptance.spec.ts::BPA-ACADEMIC-STRUCTURE D5 BP-BLUEPRINT-0176-R02-AC-001: Assessment policy: Client calculations cannot become authoritative academic results` |
| Core-school boundary: a core-school parent id cannot activate tertiary or ranking outputs | D5 | `BP-BLUEPRINT-0172-001` | `BP-BLUEPRINT-0172-AC-001` | `JEST-CASE backend/src/common/graph-academic-structure-acceptance.spec.ts::BPA-ACADEMIC-STRUCTURE D5 BP-BLUEPRINT-0172-AC-001: Core-school boundary: a core-school parent id cannot activate tertiary or ranking outputs` |

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 02 from @features/feature-02-academic-structure.md on branch `feature/02-academic-structure` for graph feature BPA-ACADEMIC-STRUCTURE.

Follow the graph task order: D2 (non-activating policy-input and target-contract boundary in backend/src/common/graph-academic-structure-policy-helper.ts) -> D3 (backend primitives under backend/src/academic and backend/src/classes, migrations, DTOs, regenerate backend/openapi.json and the client projections through the pinned scripts) -> D4 (joined journey: the two new portal components under apps/portal/src/pages/academic with the Vitest files listed under new_paths, plus the declared report-cards controller) -> D5 (acceptance in backend/src/common/graph-academic-structure-acceptance.spec.ts).
Create every test named in the Test Coverage Map with the exact fullName `<FID> <Dn> <AC id>: <scenario title>` (describe `<FID> <Dn>`, it `<AC id>: <scenario title>`). Run the canonical backend verification (docker-verify) and the portal Vitest suite before finishing.
All arithmetic is exact decimal with a named rounding policy; no client total is authority; every query predicates tenant_id and the school leaf organization_id; a stale policy, roster or assignment fails before commit; the core-school parent cannot enable tertiary outputs.
Do not invent any scale, weight, rounding rule, pass mark or quorum; those come only from the school's signed policy (LB-07-ACADEMIC).
Do not implement behaviour not in this spec. Update living references and the graph completion record in the same change.
```

**Reference updates for this feature:** `docs/architecture/RBAC.md` (policy and definition capabilities), `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` (only through the governed rebind).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-ACADEMIC-STRUCTURE.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-ACADEMIC-STRUCTURE`: `backend/src/academic/assessment-definition-binding.helper.ts`, `backend/src/academic/assessment-policy-versions.helper.ts`, `backend/src/academic/academic-structure.controller.ts`, `backend/src/academic/academic-structure.helper.ts`, `backend/src/academic/dto/academic-structure.dto.ts`
- `PRODUCT-D4-BPA-ACADEMIC-STRUCTURE`: `apps/portal/src/pages/academic/AssessmentDefinitionForm.tsx`, `apps/portal/src/pages/academic/AssessmentPolicyManager.tsx`, `apps/portal/src/routes/shared.routes.tsx`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (D1 trace; D2-D5 Jest and Vitest)
- [ ] migrations applied and reversible; `backend/openapi.json` and generated projections regenerated and freshness checks green; decimals serialize as strings
- [ ] isolation / authorization negative tests pass: second tenant, sibling leaf, role-rank-only actor, teacher publishing policy, revoked assignment
- [ ] mutation proof: convert the 17-of-20 fixture to a JavaScript number, accept a client total, drop the policy-version check at commit, and let the core-school parent enable a tertiary output; each makes its anchor fail and is restored
- [ ] UX states (loading, empty, validation, conflict, in-use confirmation, denied, error, online-only) and WCAG 2.2 AA verified on the policy, definition and version-history screens
- [ ] Playwright journey "publish policy -> define assessment -> supersede while in use" and its axe pass green before the rows are proposed for RELEASE-READY
- [ ] audit facts atomic with every mutation; no learner data in logs
- [ ] docs and living reference updated; graph product completion recorded; release-profile status updated (conditional on the school policy due 2026-11-06)

---

## Out of Scope

- Grade draft, submission, approval, publication, correction, withdrawal, moderation and appeal (feature-01-academic-publication).
- Academic calendar, cohort, staff assignment, enrolment, attendance policy and attendance rows (graph feature BPA-RECORD-BOUNDARIES; see its feature file in this series).
- Grade level and subject definitions and locale-specific descriptors (graph feature BPA-LOCALE-POLICY).
- Report-card issue and re-issue, transcripts, GPA, rank and progression (separate atomic contracts; BPB-TRANSCRIPT-GPA, BPB-TERTIARY-* features).
- Timetable draft/publish (graph feature BPB-TERTIARY-TIMETABLE; list B and deferred in the profile).
- Course registration, program enrolment and research projects in `backend/src/academic` (tertiary footprint).
- Native (Flutter) surfaces and offline queues; any country, curriculum or language availability claim.

---

## Academic structure record lifecycles (2026-12-22)

Added for audit items J084, J086, J094 and J115. Every operation below stays refused in a release runtime until the ADR-007 catalogue admits it. No value is seeded or defaulted, and no existing row is rewritten or imported.

### Subject core designation (J115)

School data (`tenant_id` plus the school `organization_id`). The canonical subject identity stays `subjects.code`; this record only says whether a school treats that subject as core. It is not a second subject store.

- **STRUCT-SUBJ-001 (draft)**: A staff member holding the subject-configuration capability and scoped to the school drafts one record: subject code, core or not core, and the version it is based on (`0` when none is published). Drafts are append-only. The write carries `Idempotency-Key`: the same key with the same content returns the first draft; with other content it answers `409 SUBJECT_CATALOGUE_KEY_REUSED`. An unknown or inactive subject answers `422 SUBJECT_CATALOGUE_SUBJECT_UNKNOWN`; a school outside the tenant answers `404 SUBJECT_CATALOGUE_SCHOOL_NOT_FOUND`.
- **STRUCT-SUBJ-002 (publish and supersede)**: Only a person the school named for the family `subject_catalogue` publishes, never the drafter. The naming port refuses by default. The drafter answers `403 SUBJECT_CATALOGUE_SELF_PUBLISH_REFUSED`; a person nobody named answers `403 SUBJECT_CATALOGUE_APPROVER_REQUIRED` with the prompt to invite and name an approver, so a one-person school is refused on this step only. A draft based on a version that is no longer current answers `409 SUBJECT_CATALOGUE_STALE_BASE`; a draft already published under another key answers `409 SUBJECT_CATALOGUE_ALREADY_PUBLISHED`. A later publication of the same code supersedes by a higher version. The database refuses any update or delete of a draft or a publication (removal of a whole tenant excepted), and refuses a publication whose publisher is its drafter.
- **STRUCT-SUBJ-003 (reader)**: Core-subject auto-enrolment reads, for the learner's tenant and school, the highest published version of each subject code. A code with no published version for that school keeps the designation it has today (`subject_catalog`). A draft is never read.
- **STRUCT-SUBJ-004 (routes)**: Every input is a validated DTO; the draft list is keyset paginated at 100 rows at most; a replayed write is applied once.
- **STRUCT-SUBJ-005 (PROVISIONAL, admission)**: The subject-configuration capability of STRUCT-SUBJ-001 is the school-issued grant `academic.subject.write`. The draft list is read by the holder of `academic.subject.read` or `academic.subject.write` at that school, or by the person the school named for the family `academic.subject_catalogue`, so the publisher can find a draft. A role name admits nothing.
  - PROVISIONAL J115: the same scoped list supplies active shared and own-school subject names and codes to the picker; refuse drafting if the choice list exceeds 100 rather than silently truncating it.
  - STRUCT-SUBJ-006 (PROVISIONAL J115): both writes require current session second-factor proof. Release keys only on known pre-write refusals. Serialize per school and subject; retrying identical content by the same author returns the newest still-open draft even with a fresh intent. Every accepted request id is bound, in the same transaction, to the draft it was answered with, so repeating it always answers that draft, also after a later correction or after the stored answer was cleaned up. Only that latest draft can be published.

#### PROVISIONAL J115 (b0101): core or optional per grade level and programme

These clauses narrow STRUCT-SUBJ-001..006 where they differ. A subject itself is created, changed and retired by BP-ACADEMIC-SUBJECT-001 (`/academic/subject-versions`, grant `academic.subject.write`), never by this record.

- **STRUCT-SUBJ-007 (PROVISIONAL, cohort and date)**: A new draft names exactly one of a grade level or a programme of the school, and an effective date. Both or neither answers `422 SUBJECT_CATALOGUE_COHORT_REQUIRED`; a cohort that is not an active record of that school answers `422 SUBJECT_CATALOGUE_COHORT_UNKNOWN`. Versions, the base version and "newest draft" are counted per school, subject code and cohort. A date earlier than the effective date of the newest publication of that series answers `409 SUBJECT_CATALOGUE_EFFECTIVE_DATE_BEFORE_CURRENT`. A school-wide record made before this clause stays, readable; a school-wide draft can no longer be published (`409 SUBJECT_CATALOGUE_STALE_BASE`). A person who drafted any draft of the series since its newest publication is an author and cannot publish it.
- **STRUCT-SUBJ-008 (PROVISIONAL, one reader)**: On the school's calendar date, the highest published version of a series whose effective date has arrived is in force. For one subject code the programme record governs, then the grade-level record, then the school-wide record, then `subject_catalog`.
- **STRUCT-SUBJ-009 (PROVISIONAL, consumers)**: Core-subject auto-enrolment uses the cohort of the learner's current class section and current programme. When the school has published a cohort record and the learner's cohort is unknown, it answers `422 LEARNER_COHORT_UNKNOWN` and enrols nothing. Auto-enrolment gives no learner a retired (inactive) subject. A subject option group cannot be drafted or published with a subject that is core for its cohort (`CORE_SUBJECT_NOT_OPTIONAL`). The class-section subject list and the assessment assignment list of a school carry `is_core` where the school has published a record for the cohort.
- **STRUCT-SUBJ-010 (PROVISIONAL, authority inside the write)**: Draft and publish take the school grant lock and then read the stored grant or nomination and the session's second factor again in the writing transaction.
- **STRUCT-SUBJ-011 (PROVISIONAL, pickers)**: The draft list also serves grade levels and programmes of the school, 100 at most per page, to the same readers.

### PROVISIONAL J081 — subject options (feature 24 AC1–AC4)

School data, never the legacy optional group pointer. The subject configuration grant drafts; publication also requires a separate named `academic.subject_catalogue` approver. A name within one school, year and grade or programme identifies a series. Record author, publisher, reason and publication time; a new version supersedes for future choices only. PROVISIONAL: use active, open academic subject versions and their live school-derived subject rows, not the separate catalogue. Inclusion by the named publisher makes the subject optional in this group. Display the school name of the subject alongside its code. Prerequisites require an active subject enrolment, not an inferred passing grade. Unknown membership or evidence refuses. Use the school enrolment creation grant for registration. Own-record proposals via the linked learner profile have no enrolment effect until independently confirmed. Confirm only the current version, once per intent, and refuse conflicting active subject ownership. Withdraw before renewing; preserve history and never withdraw locked or unrelated memberships.

J081-AC5: All five staff writes require fresh SCHOOL_DUTY before replay. Only live grade memberships in a canonical active status qualify at proposal, selection and confirmation. Serialize the newest draft check and publication per series at read committed. The linked learner menu and route are development/test only.

J081-AC6 (PROVISIONAL, supervisor ruling 2026-12-23 pattern; owner confirms before main): with no approver named at the school, publication answers the stable refusal `INVITE_AND_NAME_APPROVER` before anything is written, the screen shows the invitation, and the same request succeeds once after an approver is named. Where someone else is named the refusal stays a plain 403.

J081-AC7 (PROVISIONAL): the learner's entry and page follow the live learner link alone (`academic.options.mine`), never a role label; a person without a link sees neither. Where the session resolves no acting school (no role row and no grant), the linked record names it. Both stay development/test only; the address is ABSENT in a release build and is bound to no release operation.

J081-AC8 (PROVISIONAL): every write takes the school grant lock first, at read committed, then reads the stored grant and this session's SCHOOL_DUTY second factor again in the writing transaction. Each act stores its own intent (person, school, act, content) in that transaction: the same intent with the same content answers the same record, other content is refused `INTENT_REUSED`, with or without the header. A refusal before the first write, and a database conflict, carry `provenNoEffect`, so the key is free; an unknown failure keeps it. The acting school is the named organization on every read and write. A replay reads both halves of the second factor again, and a stored selection that has since been withdrawn is refused `SELECTION_WITHDRAWN`, never answered as done. The form sends its settled content (text trimmed, lists and fields in one order), so a lost answer, a step-up, a trimmed space or an undone edit keeps one intent; another school is another intent.

### Academic period used by course enrolment (J094)

School data. The canonical academic-period record already exists and belongs to [feature-88](feature-88-tertiary-registration.md) FR-002 (`tertiary_academic_period_versions`, append-only writer). `semesters` is legacy and gets no writer.

- **STRUCT-TERM-001 (reader)**: When a course enrolment names a term that is not a legacy semester of the tenant, it is bound to that academic-period version only if the version belongs to the learner's school and is the version in force for its period key on the school-local transaction date. A superseded, future or other-school version binds nothing, which is today's behaviour. Listing by a period version of the learner's school returns the enrolments bound to it.
- **STRUCT-TERM-003 (response)**: An enrolment bound to an academic-period version returns its id as `academic_period_version_id`; an enrolment with no binding returns no such field, as before. A second-person publish step for period versions is not built: the feature-88 writer (`backend/src/university/university-academic-period.service.ts`) creates a version that its own readers treat as in force at once, so a publication record kept outside that module would give two different answers to which period is in force.
- **STRUCT-TERM-002 (binding is permanent)**: An enrolment keeps the period version it was made under: the database refuses to change or clear a set binding, and refuses any update or delete of a period version (removal of a whole tenant excepted). Where the learner already has an enrolment of the same course with no binding and no legacy semester, that enrolment stays the answer exactly as before (returned, or reactivated if withdrawn) and no binding is written; whether to file such rows under a period is a reconciliation decision that is not made here. Where an active enrolment of the course is bound to another version, the request answers `409 ENROLMENT_ALREADY_ACTIVE` and writes nothing.

### Academic programmes (J084)

School data. Owner decision, 2026-12-22 12:11 CST: "use the academic-programmes record for programme identity". A programme is its `academic_programs` record (`id`); institution rules keep requiring that id. The school of a programme is the school of its department's faculty. Drafts and publications are new append-only records; the `academic_programs` row is inserted when a new programme is first published and is never updated afterwards.

- **STRUCT-PROG-001 (draft)**: A person holding the institution-rules capability `university.curriculum_rule.version` at the school drafts one version: department, code, name, type, duration, credits, description, entry requirements, whether the programme is offered, `effective_from`, and the version it is based on (`0` when none is published). Without `programme_id` the draft names a new programme and is given its id. A draft creates no `academic_programs` row. The write carries `Idempotency-Key`: the same key with the same content returns the first draft; with other content it answers `409 ACADEMIC_PROGRAMME_KEY_REUSED`. A department outside the school answers `404 ACADEMIC_PROGRAMME_DEPARTMENT_NOT_FOUND`; a `programme_id` that is not a programme of this school answers `404 ACADEMIC_PROGRAMME_NOT_FOUND`; another code or department for an existing programme answers `409 ACADEMIC_PROGRAMME_IDENTITY_CHANGE_REFUSED`; a new programme with a code the institution already uses answers `409 ACADEMIC_PROGRAMME_CODE_TAKEN`. No value is defaulted; accreditation and coordinator are left empty.
- **STRUCT-PROG-002 (publish and supersede)**: Only a person the school named for the family `academic_programme` publishes, never the drafter. The naming port refuses by default. The drafter answers `403 ACADEMIC_PROGRAMME_SELF_PUBLISH_REFUSED`; a person nobody named answers `403 ACADEMIC_PROGRAMME_APPROVER_REQUIRED` with the prompt to invite and name an approver. A draft of another school or tenant answers `404 ACADEMIC_PROGRAMME_DRAFT_NOT_FOUND`. A draft based on a version that is no longer current answers `409 ACADEMIC_PROGRAMME_STALE_BASE`; a draft already published under another key answers `409 ACADEMIC_PROGRAMME_ALREADY_PUBLISHED`. A published version is never edited: a later publication supersedes it by a higher version, and the database refuses any update or delete of a draft or a publication (removal of a whole tenant excepted), and a publisher who is the drafter. A programme that already has a record and no published version takes a first version that is effective at publication (`422 ACADEMIC_PROGRAMME_FIRST_VERSION_NOT_EFFECTIVE`), so publishing never hides a programme that is in use.
- **STRUCT-PROG-003 (readers)**: The version in force is the highest published version of the programme in that tenant and school whose `effective_from` is not after the transaction time. A draft is never read. A programme with no published version is read exactly as before. A programme whose published versions are all still to take effect is not yet in force: the curriculum-rule routes answer `404`, and the programme list shows no version for it. The programme list is keyset paginated at 100 rows at most.
- **STRUCT-PROG-004 (lookup for a new tertiary programme version)**: `requireOfferableProgramme(db, {tenantId, organizationId, programmeId})` is what the tertiary programme-version writer calls. A programme of another school or tenant, or an unknown id, answers `404 ACADEMIC_PROGRAMME_NOT_FOUND`; one with no version in force answers `422 ACADEMIC_PROGRAMME_NOT_PUBLISHED`; one whose version in force is not offered answers `422 ACADEMIC_PROGRAMME_NOT_OFFERED`. The writer itself (`backend/src/university`) is not yet changed to call it.
- **STRUCT-PROG-005 (existing rows)**: No existing row is mapped or rewritten. `tertiary_programme_versions` gains a nullable `academic_program_id` (same tenant); every earlier version keeps `NULL` and reads as before. Filing them under a programme record is the owner's reconciliation; the count query is in `docs/evidence/nb-academic-structure-r2-trace.md`.

### Not built here

- **J086 course enrolments**: registrations are written by the feature-88 aggregate (`tertiary_course_reservations`, offering ids). The timetable reader still matches legacy section ids. Mapping the two identities is held for the supervisor.

---

## Release Status

| Requirement | Register profile | FIRST_SCHOOL_PORTAL_V1 status |
|---|---|---|
| `BP-ASSESSMENT-DEFINE-001` | PILOT_TEMPLATE_UNAPPROVED | List A: proposed ENABLED in FIRST_SCHOOL_PORTAL_V1 (draft, unapproved). Conditional (LB-05, LB-07-ACADEMIC): leaves the list if the written policy is not supplied by 2026-11-06 |
| `BP-ASSESSMENT-POLICY-001` | PILOT_TEMPLATE_UNAPPROVED | List A: proposed ENABLED in FIRST_SCHOOL_PORTAL_V1 (draft, unapproved). Conditional (LB-05, LB-07-ACADEMIC): leaves the list if the written policy is not supplied by 2026-11-06 |
| `BP-BLUEPRINT-0172-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |

FIRST_SCHOOL_PORTAL_V1 (draft, unapproved) lists `BP-ASSESSMENT-POLICY-001` and `BP-ASSESSMENT-DEFINE-001` in list A (proposed ENABLED, rows 20 and 29). LB-05 and LB-07-ACADEMIC make both conditional on the school's written assessment and grading policy being supplied by 2026-11-06; otherwise the eight grade rows leave the profile before PROFILE-R1. `BP-BLUEPRINT-0172-001` is a control prerequisite that is never enabled. Rows waiting on owner decisions: the school's policy values and calendar (LB-07-ACADEMIC), the profile approval receipts (PROFILE-R1/R2), and the operation catalogue (LB-09). Post-launch: letter/descriptor catalogues for additional schools, and every tertiary or ranking outcome behind its own atomic contract.

**Activation blockers from the register (generated).** 3 of the 3 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The three parts below answer it; where the honest answer is "not in this release profile", that is stated rather than implied.

### 1. Specification integrity

What objective evidence shows this file is the correct, current, complete-enough expression of the approved outcome:

| Claim | Objective evidence |
|---|---|
| Requirement and AC text | 3 requirements and 8 acceptance-criterion rows copied from `PRODUCT_SPEC.md` by id (FR list, Gherkin and Test Coverage Map cite every id); their `APPROVED_REQUIREMENT` label is a preparer's label, not approval (independent review of the Blueprint reconciliation is still null, `INV-VERIFY-056`). |
| Blueprint basis | 8 NORMATIVE spans in 7 ACCEPTED candidates of `BLUEPRINT_RECONCILIATION.json`, listed with line ranges in Blueprint Reconciliation; contradictions are resolved or OPEN with a decision id. |
| Owner position | LB-05 and LB-07-ACADEMIC: the school's written assessment policy is the only source of scale, weights, rounding and pass marks (due 2026-11-06, else the eight grade rows leave); PRODUCT_SPEC rows 20 and 29 of the profile table and scenarios BP-CAND-0050/0055/0172/0174/0175/0176/0180 are the criterion sources. |
| Observed code reality | `assessments`, `grading_systems`, `report-card-grading.helper.ts`, `report-cards.helpers.ts`, `assessment-edit-cas.ts` and the academic/classes module layout were read in the live repo; exact-decimal arithmetic exists partly (report-card helpers) while letter lookup and PDFs use JavaScript numbers; no versioning or leaf scope exists. |
| Constraints | ADR-006, ADR-007, Blueprint 2.4/2.6/6/6.1/6.2/6.3, INV-TENANCY-001, INV-CONC-008/019, INV-TRUTH-026, INV-AUTHZ-001/025, INV-SEC-004. |

What would prove this specification wrong (falsifiers - any one returns the work to the earliest affected phase before code or tests are made green against it):

- The school's written policy cannot be expressed as named rounding policy + percentage-point component weights + explicit status semantics (for example weights as raw marks or curve grading).
- The school has no written policy by 2026-11-06 (both rows leave the profile; the spec stays valid but unscheduled).
- Teachers need to correct a policy mid-term without a new version (would contradict immutability; needs a reviewed requirement change).
- The independent Blueprint review re-classifies BP-CAND-0174/0175 or finds the 17-of-20 formula is an example rather than a normative conditional.
- Graph maintainers move assessment rows into this feature's footprint, which would change the anchor files (not the requirements).

### 2. Implementation conformance

Requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control, per reconciled candidate (the per-AC chain with executable anchors is the Test Coverage Map):

| Candidate | Requirements (acceptance criteria) | Decision | Implementation boundary and independent evidence | Production signal (detect) | Recovery control (reverse) |
|---|---|---|---|---|---|
| `BP-CAND-0055` | `BP-ASSESSMENT-DEFINE-001` (3 AC); `BP-ASSESSMENT-POLICY-001` (4 AC) | `DECISION-2c9919a724fa896b925a` | `PRODUCT-D3-BPA-ACADEMIC-STRUCTURE`, `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-structure-acceptance.spec.ts` | invalid transition/publication mismatch. | Withdraw current projection and issue reviewed correction. |
| `BP-CAND-0174` | `BP-ASSESSMENT-DEFINE-001` (3 AC); `BP-ASSESSMENT-POLICY-001` (4 AC) | `DECISION-2c9919a724fa896b925a` | `PRODUCT-D3-BPA-ACADEMIC-STRUCTURE`; D5 `backend/src/common/graph-academic-structure-acceptance.spec.ts` | invalid score/status. | Preserve draft and correct definition before submit. |
| `BP-CAND-0180` | `BP-ASSESSMENT-DEFINE-001` (3 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-ccbe95532e48f1cd59ff` | `PRODUCT-D3-BPA-ACADEMIC-STRUCTURE`, `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-structure-acceptance.spec.ts` | academic version conflict. | Authorized reconciliation uses current policy without overwriting intent. |
| `BP-CAND-0050` | `BP-ASSESSMENT-POLICY-001` (4 AC) | `DECISION-2c9919a724fa896b925a`, `BP-ACADEMIC-DECISION-RESOURCE-DEFINITION-001` | `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPA-ACADEMIC-STRUCTURE`, `PRODUCT-D3-BPA-LOCALE-POLICY`; D5 `backend/src/common/graph-academic-structure-acceptance.spec.ts` | capacity conflict and dangling version. | Reconcile reservations and restore prior config. |
| `BP-CAND-0175` | `BP-ASSESSMENT-POLICY-001` (4 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-c54fa8d327b27c7b4cea` | `PRODUCT-D3-BPA-ACADEMIC-STRUCTURE`; D5 `backend/src/common/graph-academic-structure-acceptance.spec.ts` | contribution/weight mismatch. | Block publication and recompute from versioned inputs. |
| `BP-CAND-0176` | `BP-ASSESSMENT-POLICY-001` (4 AC) | `DECISION-2c9919a724fa896b925a` | `PRODUCT-D3-BPA-ACADEMIC-STRUCTURE`, `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION`; D5 `backend/src/common/graph-academic-structure-acceptance.spec.ts` | preview/server discrepancy. | Show corrected preview and block stale commit. |
| `BP-CAND-0172` | `BP-BLUEPRINT-0172-001` (1 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-50d246a14576e28be463` | `PRODUCT-D3-BPA-ACADEMIC-STRUCTURE`; D5 `backend/src/common/graph-academic-structure-acceptance.spec.ts` | family-only/institution-mismatched mapping. | Return it to atomic specification. |

**Detect, contain, reverse.** Detect: the production signals above plus the feature's observability alerts. Contain: the release profile (policy and definition operations leave the profile if the school policy is absent), the per-operation profile entry as kill switch, and supersession by a reasoned forward version. Reverse: the recovery controls above; every mutation is reversible by a reasoned forward version or by the profile gate, never by deleting history.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | D2-D5 code merged on `feature/02-academic-structure` with every anchor of the Test Coverage Map present (verification may still be open). |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: canonical backend verification receipt current (`check`), portal/Dart suites where an anchor exists, OpenAPI and generated-client freshness, isolation and authorization negative tests, mutation proofs recorded. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H are valid for the whole contract (graph-level state; this file cannot declare it). |
| RELEASE-READY | The exact artifact, migrations (leaf backfill, versioned policy/definition tables, first-version copy of legacy rows), configuration, recovery runbooks (wrong policy published, float drift found), security review of the preview/commit boundary and operational alerts (recomputation mismatch) are ready. |
| PRODUCTION-COMPLETE | The artifact is deployed under FIRST_SCHOOL_PORTAL_V1, the school's signed policy is configured as a published version, the policy-to-definition journey is healthy through the 28-day observation window (zero recomputation mismatches, zero stale-policy commits, zero audit-write failures), and the follow-ups below are owned. |
| FIXED-NOT-LIVE | Repository work verified but a declared owner action remains: the school's written policy and calendar (LB-07-ACADEMIC), profile approval receipts (PROFILE-R1/R2) or the production deployment. Never reported as deployed or closed. |

**Critical journeys and SLO signals.** Critical journeys: publish a policy version; define an assessment against it; supersede the policy while assessments are in use. Signals: recomputation-versus-stored mismatches (must be zero), assessments bound to out-of-range policy versions (must be zero), refusal counters by reason, audit-write failure rate, p95 latency of publish/define.

**Owned follow-ups (nothing here may stay FIXED-NOT-LIVE without a named owner action):**

- Principal: supply the school's written assessment and grading policy and academic calendar, or confirm none exists (LB-07-ACADEMIC) - due 2026-11-06.
- Owner: sign PROFILE-R1 (2026-11-06 latest) and PROFILE-R2 (2026-11-20) so the rows can be enabled.
- Engineering: backfill the school leaf and migrate `max_marks`/`grade_ranges` to versioned decimal policy before enabling; keep the preview endpoint non-authoritative.
- Graph maintainers: decide whether the assessment-row footprint moves between features 01 and 02.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---
