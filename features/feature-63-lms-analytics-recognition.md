# Feature: LMS Analytics and Recognition

**Feature ID:** 63
**BrightPath feature:** BPB-LMS-ANALYTICS-RECOGNITION
**Branch pattern:** `feature/63-lms-analytics-recognition`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Show teachers and learners transparent, contestable participation indicators, human-reviewed support cues and separately approved badges, without inferring content quality, labelling anyone "at risk" automatically or ranking learners.
**Graph tasks:** PRODUCT-D1-BPB-LMS-ANALYTICS-RECOGNITION (spec) · PRODUCT-D2..D5-BPB-LMS-ANALYTICS-RECOGNITION (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-83](feature-83-security-privacy-telemetry.md) `PRODUCT-D3-BPB-SECURITY-PRIVACY-TELEMETRY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 64 — LMS Assignment Journey](feature-64-lms-assignment-journey.md) and [Feature 65 — LMS Assignment Model](feature-65-lms-assignment-model.md) (the participation facts); the consent and analytics-collection rows (`BP-ANALYTICS-EVENT-001`, `BP-PRODUCT-ANALYTICS-001`, LB-26 telemetry) which stay off in the first-school release
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0669-001`, `BP-BLUEPRINT-0670-001`, `BP-BLUEPRINT-0671-001`; BLUEPRINT.md "Tracking Student Engagement", "Teacher Dashboard", "Student Dashboard" (lines 6580-6615); ADR-005/006; owner decisions LB-26 (telemetry), LB-08 (legal/privacy), OWNER-OUTCOME-001

---

## User Stories

### US-63.1: Transparent, contestable participation indicators
**As a** teacher or school administrator reading engagement information  
**I want to** see participation indicators that are defined, versioned, sourced and complete-or-flagged, with a way to contest them  
**So that** nobody is judged on an inferred "quality" score computed from how much a learner writes

**Priority:** P1  
**Independent test:** Request a participation view for a class with a message-heavy and a message-light learner; every number shows its definition and source completeness, and no quality score or rank is present  
**Acceptance scenarios:** see ### US-63.1 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0669-001

### US-63.2: Human-reviewed support cues
**As a** teacher or pastoral lead  
**I want to** receive explainable low-engagement support cues that show their source limits and need my review  
**So that** an incomplete activity trace can never automatically make a learner "at risk" or trigger a high-impact decision

**Priority:** P1  
**Independent test:** Generate cues from a learner with incomplete activity; the cue lists missing sources, is state SUGGESTED, and no at-risk flag or downstream decision is created until a human confirms  
**Acceptance scenarios:** see ### US-63.2 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0670-001

### US-63.3: Separately approved, accessible, correctable recognition
**As a** school administrator approving recognition and teacher awarding it  
**I want to** publish a badge only under an approved accessible recognition rule with consent, correction and no manipulative ranking  
**So that** recognition cannot be switched on by a mutable optional flag, shame a learner or become a leaderboard

**Priority:** P2  
**Independent test:** Try to award through the legacy is_public flag (denied); award under an approved definition (published); correct it (prior award and audience history retained)  
**Acceptance scenarios:** see ### US-63.3 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0671-001

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0669-001): A participation indicator MUST be a named, versioned definition stating its inputs, window, formula and permitted use; the API MUST return the definition identifier, the values and a source-completeness block (which sources were present, missing or stale) with every value.
- **FR-002** (BP-BLUEPRINT-0669-001): The system MUST NOT compute, store or publish a "quality", "engagement quality", rank, percentile-of-peers or sentiment value from message quantity, message content or activity volume unless an approved, contestable model with retained evidence and bias evaluation exists; without it such a field is absent, not zero.
- **FR-003** (BP-BLUEPRINT-0669-001): Every indicator MUST be contestable: an authorized person can record a contest against a value, a human reviews it with an outcome, and the review never changes authoritative academic state (marks, attendance, enrolment) by itself.
- **FR-004** (BP-BLUEPRINT-0669-001): Collection MUST be minimised to an allowlist of fields; a non-allowlisted field is denied and counted (`analytics_field_denied`), and on policy withdrawal the affected collection and projections stop and copies are deleted or reconciled under policy.
- **FR-005** (BP-BLUEPRINT-0670-001): A support cue MUST carry explainable reason codes, the sources used, the source completeness and a limits statement; it starts in state `SUGGESTED` and moves through `UNDER_REVIEW` to `CONFIRMED_BY_HUMAN` or `DISMISSED` only by an authorized human action recorded with actor and time. The review outcome `NEEDS_INFO` keeps (or moves) the cue in `UNDER_REVIEW` and records the request; only `CONFIRM` reaches `CONFIRMED_BY_HUMAN` and only `DISMISS` reaches `DISMISSED`.
- **FR-006** (BP-BLUEPRINT-0670-001): Low or incomplete engagement MUST NOT automatically create an at-risk state, a high-impact decision input (suspension, grade change, placement, referral, fee action) or a notification to a learner or guardian; a cue is never the sole basis of a decision.
- **FR-007** (BP-BLUEPRINT-0670-001): The existing automatic risk labelling (`computeAtRiskStudents` producing `riskLevel`, `POST /analytics/risk/calculate-bulk` creating `risk_alerts`, `GET /analytics/advanced/students-at-risk`) MUST be replaced or relabelled so that no automatic output is presented as an at-risk finding; alerts become review-required cues.
- **FR-008** (BP-BLUEPRINT-0671-001): A badge or recognition MUST exist only as a separately approved definition (criteria, audience, alt text and accessible rendering, correction rule, privacy/consent contract, effective window). A mutable boolean such as `is_public` or an "optional" flag MUST NOT activate publication.
- **FR-009** (BP-BLUEPRINT-0671-001): Publishing a recognition MUST require a current approved definition and current consent for the exact audience; a manipulative ranking (leaderboard, streak shaming, public ordinal rank), stale consent or an unapproved rule MUST deny publication.
- **FR-010** (BP-BLUEPRINT-0671-001): Correction MUST append a new award version and retain the prior award and the history of audiences that were permitted to see it; deletion MUST NOT erase prior history unless a lawful erasure process says so.
- **FR-011** (BP-BLUEPRINT-0669-001, BP-BLUEPRINT-0670-001, BP-BLUEPRINT-0671-001): Every read and write MUST predicate tenant, school leaf and resource (class/offering/student) explicitly; staff see only learners in their own assignment; learners see only their own recognition; DTOs are validated and `backend/openapi.json` is regenerated; lists are paginated (max 100).
- **FR-012** (BP-BLUEPRINT-0669-001, BP-BLUEPRINT-0670-001): Analytics collection and cues are online-only server projections; there is no offline cache of cues, indicators or contests. Product analytics providers and session replay stay off (LB-26).
- **FR-013** (BP-BLUEPRINT-0669-001; engineering answer A2): Publishing a participation indicator definition MUST require, and drafting one currently also requires (stricter than A2, which names approval only; pending CTO confirmation), a person the school has named as approver for the closed family `analytics.participation_definition`; no role, rank or operator title confers it, and where no grant source is bound the answer is refusal. The refusal (`INDICATOR.DEFINITION.APPROVER_REQUIRED`) MUST happen before any read or write. The publisher MUST differ from the drafter (`INDICATOR.DEFINITION.SELF_APPROVAL`), and the database MUST also refuse a publication whose approver is its drafter.
- **FR-014** (BP-BLUEPRINT-0669-001; answers A1, A3): Every value of a definition (code, inputs, window, formula, permitted use, effective window) MUST be supplied by the school, with a non-blank reason, evidence reference and evidence provenance on the draft and again on the publication; the platform supplies no default. A draft with a blank field, duplicate inputs, a window outside the stored 1..366 day bound or an end not after its start is refused (`INDICATOR.DEFINITION.INVALID`), as is anything but the permitted raw-count formula and sources (FR-002).
- **FR-015** (BP-BLUEPRINT-0669-001; answers A3, A4): Publication MUST only append. A correction names the latest approved version of the same code in the same school as its base and takes effect later than it (`INDICATOR.DEFINITION.CONFLICT` otherwise); the prior version is retained. A publication whose effective start precedes its approval instant is refused (`INDICATOR.DEFINITION.LATER_EVALUATIONS_ONLY`). Drafts and publication receipts MUST NOT be updated, deleted or truncated, and direct `anon` and `authenticated` access to them MUST be refused.
- **FR-016** (BP-BLUEPRINT-0669-001; answer A3): Repeating a draft or publication intent with the same actor and content MUST return the first result without a second write; changed content is `INDICATOR.DEFINITION.CONFLICT`. Writers of one school are serialised. Each new draft and publication MUST write its audit record (`participation.definition.drafted`, `participation.definition.published`) in the same transaction, and a failed audit write fails the operation. FR-011 applies to every lookup and insert of this ceremony: another tenant's or school's draft, intent, base or version is never read, returned or written.
- **FR-017** (BP-BLUEPRINT-0669-001; FR-011): The ceremony MUST be reachable only through `POST` and `GET /analytics/participation/definition-drafts`, `POST /analytics/participation/definition-drafts/:draftId/publication` and `GET /analytics/participation/definition-versions`, each with a validated DTO. The tenant comes from the verified principal alone; `schoolId` is a selector that MUST name a school of that tenant (`404 INDICATOR.DEFINITION.SCHOOL_NOT_FOUND` otherwise) before any approver is asked. Authority fields in a body are refused. Both lists are approver-only, keyset-paginated with default 25 and at most 100, a cursor from outside the caller's school is refused, and each draft states whether it is `DRAFT` or `PUBLISHED`. A listed version carries its approver's id, or `null` where the record names none, never an empty value. Identifiers are compared case-insensitively, so a retry with the same intent stays the same intent. A release runtime refuses all four until they are admitted.
- **FR-018** (BP-BLUEPRINT-0669-001; answer A2): Where the school has named no approver for the family, every operation of the ceremony MUST answer `403 INDICATOR.DEFINITION.APPROVER_NOT_NAMED`, so a screen can prompt for one; where approvers exist and the caller is not one, `403 INDICATOR.DEFINITION.APPROVER_REQUIRED`. With no grant source bound the school counts as having named none.
- **FR-019** (BP-BLUEPRINT-0669-001): A tenant insight (`GET /analytics/insights`) MUST state its source: `AI`, `RULES` (the rule-based fallback) or `UNAVAILABLE`; the source is set by the server, never taken from a model reply. A rate with no records behind it (attendance, average score, fee collection) is unmeasured, not zero: it raises no finding and is not stated as a figure, and "on track" MUST NOT be said unless all three were measured. A count is named for what was counted: grade records below 50% are not stated as a number of learners.
- **FR-020** (BP-BLUEPRINT-0669-001; FR-011, FR-016): The database itself MUST refuse a definition draft whose correction base, and a definition publication whose definition, belongs to another school or tenant. It MUST refuse any update, delete or truncate of an approved definition (one with `approved_by`): a correction is a higher version. Removal of a whole tenant is the one exception to the delete refusal.
- **FR-021** (BP-BLUEPRINT-0670-001): While no published operation reads individual risk scores, a risk-score list or risk dashboard totals, the portal MUST report each as not available, MUST send no request for it, and MUST NOT substitute an empty list, a zero total or a browser-computed figure. *Verified by:* `apps/portal/src/tests/bindings-1/`.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0669-001`, `BP-BLUEPRINT-0671-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0670-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Participation facts come from the assignment, forum, material-progress and attendance records the platform already holds; this feature adds no tracking pixel, no session replay and no third-party analytics (LB-26: PostHog off).
- The set of permitted indicators and the cue thresholds are school policy values, not defaults; until a school names them the catalogue contains only raw counts that are labelled as counts.
- No model recommendation, scoring model or AI summary is enabled; any future model needs its own approved, contestable evidence (a separate model requirement with its own evidence) and is out of this feature.
- Recognition audiences are limited to the learner and authorized staff until guardian linking and consent rows exist; no public or cross-class audience is assumed.
- The learner is the data subject; learners may be minors, so minimum disclosure applies (LB-08 legal matrix is still open).

---

## Edge Cases

- A learner has no activity in a window: the indicator shows "no data" with the source list, never zero engagement and never a cue.
- Only one of two sources is available (forum data present, material progress missing): values are shown with `completeness: PARTIAL` and a cue, if any, states the missing source.
- A teacher confirms a cue, then the learner contests the underlying indicator: the cue moves to `UNDER_REVIEW` again and the confirmation stays in history.
- A badge definition expires while an award is pending publication: publication is denied and the award stays draft.
- Consent is withdrawn after publication: the recognition leaves the audience view but the award and prior audience history stay for the lawful record.
- The same badge is awarded twice by retry: one award (idempotent), same id returned.
- A staff member moves school: their access to previously visible cues ends with the assignment; existing review records stay.
- Class with one learner: aggregates that could re-identify that learner are suppressed (minimum cohort size is a policy value, no default invented).

---

## Success Criteria

- **SC-001**: All 3 acceptance-criterion entries have anchors for D1..D5 (15 anchor rows); every Gherkin scenario passes.
- **SC-002**: No API response, portal screen or export in this feature contains a quality score, rank or "at risk" label derived automatically (exhaustive response-shape test).
- **SC-003**: Every indicator value in the API response has a non-empty definition id and completeness block (contract test).
- **SC-004**: A recognition publication without an approved definition or without current audience consent is denied in 100 percent of negative tests, and a correction always preserves the prior version.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Scope** | Tenant + school leaf + class/offering/student. Reads of indicators and cues require a current staff assignment to the learner's class/offering (teachers) or a school-leaf grant (administrator); group-root users with no leaf grant see nothing operational. |
| **Learner view** | A learner sees only their own recognition and their own indicators (if the profile enables learner access); never peers' values, never rank. |
| **Cue review** | Only an actor with the review capability and the same leaf; the reviewer cannot be the only source of the confirmed finding for a high-impact decision. |
| **Contests** | The learner or an authorized representative can contest; a contest is visible to the reviewer assigned to that leaf only. |
| **Recognition definition** | Approved by a school-leaf administrator with the approve capability (separate from the awarding capability: separation of duties). |
| **Aggregates** | Cohort aggregates below the policy minimum size are suppressed so differencing cannot identify a learner. |
| **Denials** | Logged by operation id and denial class; never with learner names or values. |

---

## Key Entities

- **Participation indicator definition**: versioned, named, with inputs, window, formula, permitted use and limits.
- **Indicator value**: a computed number tied to a definition version, a learner, a window and a completeness block.
- **Source completeness**: which source feeds were present, missing or stale for a value.
- **Contest**: a recorded challenge to an indicator value or cue, with reviewer and outcome.
- **Support cue**: explainable suggestion with reason codes, limits and human-review state.
- **Recognition definition**: approved badge rule (criteria, audience, alt text, correction, consent contract, window).
- **Recognition award**: versioned award to one learner under one definition, with audience history.

---

## API Requirements

Existing read routes in `backend/src/analytics` (`GET /analytics/advanced/student-engagement`, `GET /analytics/advanced/students-at-risk`, `GET /analytics/engagement/metrics`, `GET /analytics/academic/top-performers`, `POST /analytics/risk/calculate/:studentId`, `POST /analytics/risk/calculate-bulk`, `POST /analytics/risk/alerts/:alertId/{acknowledge|resolve|dismiss}`) are reshaped; new operations are proposed (operation ids assigned by LB-09). Lists: `limit <= 100`, cursor. Mutations: durable idempotency (`Idempotency-Key` plus `intent_id`).

| Method | Path | Purpose | DTO / response | Errors |
|--------|------|---------|----------------|--------|
| `GET` | `/analytics/participation/indicators` | indicator definitions and values for a class/window | query `classId`, `from`, `to`, `limit`, `cursor`; rows `{ definitionId, version, value, completeness: { present[], missing[], stale[] } }` | `400`, `403`, `404` |
| `POST` | `/analytics/participation/indicators/:valueId/contests` | contest an indicator value | `{ intent_id, reason }`; `201` | `403`, `404`, `409` |
| `GET` | `/analytics/support-cues` | review queue of cues | rows `{ cueId, state, reasonCodes[], sources[], limits }` | `403` |
| `POST` | `/analytics/support-cues/:cueId/review` | human review outcome | `{ intent_id, outcome: 'CONFIRM' or 'DISMISS' or 'NEEDS_INFO', note }` | `403`, `404`, `409` |
| `POST` | `/recognition/definitions` | create/approve a badge definition | `{ criteria, audience, altText, correctionRule, consentRef, window }` | `400`, `403` |
| `POST` | `/recognition/awards` | award under an approved definition | `{ intent_id, definitionId, studentRef }`; `201 { awardId, version }` | `403`, `404`, `409 CONSENT_STALE`, `422 DEFINITION_NOT_APPROVED` |
| `POST` | `/recognition/awards/:awardId/corrections` | append a corrected version | `{ intent_id, reason }`; `201 { version }` | `403`, `404`, `409` |
| `GET` | `/recognition/students/:studentId` | audience-filtered awards | rows with version and correction markers | `403`, `404` |

Retired or relabelled: `GET /analytics/academic/top-performers` (ranking) is removed from learner-visible surfaces; `students-at-risk` returns cues, not risk levels. No endpoint accepts a tenant id, school id or audience list from the client as authority.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) in `apps/portal/src/pages/analytics/*` and `apps/portal/src/pages/lms/*`; native learner screens (Flutter, Material 3) only when a profile enables learner access.

- **Participation panel (teacher)**: table of indicators with a "How is this calculated?" popover (definition, window, sources), a completeness chip (Complete / Partial / No data) and a "Contest" action. Loading skeleton; empty state "No participation data for this window"; error alert; denied state; no rank column, no colour-only status.
- **Support cues tab** (reworked `AtRiskStudentsTab`): title "Support cues - need your review"; each cue shows reasons, sources and limits, with buttons "Confirm", "Dismiss", "Need more info"; a banner states cues are not decisions. Online-only message when offline.
- **Recognition (learner and staff)**: badge tile with text alternative and a description of the criterion; "Corrected" marker with history link; no leaderboard, no streak counters, no public rank. Reduced-motion respected; contrast at least 4.5:1.
- **Accessibility**: WCAG 2.2 AA; popovers are keyboard reachable; every state has a text label.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

New tables (migrations under `supabase/migrations/`; RLS on; `tenant_id` and school-leaf `organization_id` on each):

| Table | Key columns | Constraints |
|-------|-------------|-------------|
| `participation_indicator_definitions` | `id`, tenant, leaf, `code`, `version_no`, `inputs jsonb`, `window`, `formula_ref`, `permitted_use`, `approved_by`, `effective_from`, `effective_to` | `unique(tenant_id, organization_id, code, version_no)`; immutable once approved |
| `participation_definition_drafts` | `id`, tenant, leaf, `intent_id`, `created_by`, `code`, `inputs text[]`, `window_days`, `formula_ref`, `permitted_use`, `effective_from`, `effective_to`, `base_definition_id`, evidence | `inputs` is a list of input codes, validated by the server against the closed code list (`submissions_on_time`, `materials_opened`, `forum_posts`): a value that is not a list, an empty list or a code outside it is not stored; append-only |
| `participation_indicator_values` | `id`, tenant, leaf, `definition_id`, `student_id`, `window_start`, `window_end`, `value numeric`, `completeness jsonb` | `completeness` not null; no column named quality/rank/score |
| `participation_contests` | `id`, tenant, leaf, `value_id`, `raised_by`, `reason`, `state`, `reviewed_by`, `outcome` | state check constraint |
| `support_cues` | `id`, tenant, leaf, `student_id`, `reason_codes text[]`, `sources jsonb`, `limits text`, `state`, `reviewed_by`, `reviewed_at` | state in (`SUGGESTED`,`UNDER_REVIEW`,`CONFIRMED_BY_HUMAN`,`DISMISSED`); confirm requires `reviewed_by` not null |
| `recognition_definitions` | `id`, tenant, leaf, `code`, `version_no`, `criteria`, `audience`, `alt_text`, `correction_rule`, `consent_ref`, `approved_by`, `window` | `unique(tenant_id, organization_id, code, version_no)`; alt text not null; approval required before use; approver differs from any awarding actor |
| `recognition_awards` | `id`, tenant, leaf, `definition_id`, `student_id`, `version_no`, `supersedes_id`, `intent_id`, `state` | `unique(tenant_id, intent_id)`; append-only |
| `recognition_audience_history` | `award_id`, `audience`, `from`, `to` | append-only |

Existing: `risk_alerts` (no school column, boolean flags `is_acknowledged`/`is_resolved`) is migrated to `support_cues`; `student_achievements.is_public` (default `true`) and `points_earned` are not used as publication or ranking controls and are deprecated. Backfill is idempotent in batches; reversible until the contract step.

---

## Security, Privacy & Offline

- **Threats**: inferring and publishing a "quality" judgment; automatic at-risk labels causing stigma or discrimination; profiling of minors; re-identification through small-cohort aggregates; leaderboards causing social harm; a mutable flag publishing recognition; cross-school reads of cues; analytics providers receiving school data.
- **PII classes**: learner behavioural data (participation counts), derived cues (sensitive inference - treated as high-sensitivity student-record data), recognition awards. No health, disability or safeguarding context may be an input to a cue.
- **Audit events** (atomic): `participation.indicator.contested`, `support_cue.reviewed`, `recognition.definition.approved`, `recognition.award.published|corrected`, `analytics.field.denied`.
- **Offline**: none. Server projections, online-only; nothing cached on devices; signals: `analytics_field_denied`, `indicator_completeness_missing`, `recognition_correction_age`.
- **Recovery** (source candidate): stop affected collection and projections, delete or reconcile copies under policy and route contestable human review without changing authoritative academic state.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| **Performance (p95)** | Planning values pending measurement on the reference low-end Android phone and constrained network (UX_SPEC section 9, OWNER-UX-001); they are test targets, not approved budgets: indicator page (100 rows) under 600 ms; cue queue page under 400 ms; award publish under 400 ms. Aggregations run DB-side with bounded keyset pages (existing scan uses 500-row pages); no unbounded `findMany`. |
| **Data budget** | Planning values (same status as above): teacher panel under 40 KB gzipped per page; learner recognition view under 15 KB (phone, 3G). |
| **Scale** | Per school up to 1,500 learners; indicator recomputation is incremental per window and finishes within a nightly job; cues are bounded (top 100 per page, total count always disclosed). |
| **Availability / RPO / RTO** | Non-critical read projections; reviews and awards are durable at the acknowledged commit (RPO = last acknowledged transaction; platform restore targets per OWNER-OPS-001 proposed RPO 24 h / RTO 4 h); a failed projection never blocks assignment or grading journeys. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| **Localisation** | School-local time windows; labels in English first; numerals per locale; badge text alternatives translatable. |
| **Accessibility** | WCAG 2.2 AA; no information by colour alone; reduced motion. |
| **Retention** | Indicator values and cues follow a short school-set retention (default none invented); awards and corrections follow the student-record schedule (LB-08). |

---

## Observability & Operations

- **Logs**: redacted; indicator and cue ids, definition versions, counts; never learner names, free-text reasons or values.
- **Metrics**: `analytics_field_denied_total`, `indicator_completeness_missing_ratio`, `support_cue_review_age_seconds`, `recognition_correction_age_seconds`, `participation_contest_open_total`.
- **Alerts / SLO**: ticket when cues stay `SUGGESTED` longer than the school-set review window (OPEN, Open question 5; recommended default 5 school days); page on any non-zero count of responses containing forbidden fields (quality, rank, riskLevel), an invariant that MUST be 0. SLO (planning value until a profile records it, owner OWNER-OPS-001): indicator page p95 within budget for 99 percent of requests over 28 days.
- **Audit**: events above; searchable by operator and school administrator.
- **Runbook**: "Forbidden analytics field detected" - stop collection of the field, reconcile copies, record in the incident register.
- **Support tooling**: administrator review queue; no learner-level data in operator dashboards.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Recovery |
|---------|-----------|------------------------|----------|
| Source feed missing/stale | Completeness block | "Partial data" chip; cue states limits | Rerun when the feed recovers; value versioned, not overwritten |
| Duplicate award request | `unique(intent_id)` | Same award returned | None |
| Concurrent review of one cue | Version check | `409`, latest state shown | Reviewer reloads |
| Consent withdrawn mid-publish | Consent check at commit | Publication denied with typed reason | Award stays draft |
| Definition revoked after award | Definition state check | Award shown with "definition withdrawn" marker | Correction flow, history retained |
| Revoked reviewer access | Scope check | `403`, queue cleared | Reassign |
| Projection job crash | Job heartbeat | Last good projection with its observation time | Rerun idempotently by window |
| Provider outage | Not applicable (no provider) | None | None |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating**: all operations are new and disabled; analytics events, session replay and product analytics stay off in `FIRST_SCHOOL_PORTAL_V1`; reports use `BP-REPORT-VIEW-001` only. Existing `/analytics/*` routes remain denied by `ReleaseAdmissionGuard` in production until a profile enables them.
- **Migration order**: (1) add definition/value/cue/recognition tables; (2) migrate `risk_alerts` rows to `support_cues` with state `SUGGESTED` (never `CONFIRMED_BY_HUMAN`); (3) relabel API and UI; (4) remove `riskLevel`/rank fields; (5) drop automatic bulk calculation job. Reversible until step 4.
- **Data import**: none.
- **Flag / kill-switch**: profile row per operation; recognition publication has a separate kill row so it can be stopped without stopping indicators.
- **Rollback**: re-enable the previous read-only route behind the profile; no data is deleted by rollback.

---

## Dependencies, Risks & Open Questions

| Risk | Mitigation |
|------|------------|
| Schools want a single "at-risk" number | Provide cues with reasons and a documented human review; resist a composite score |
| Recognition drifts into ranking | Contract test forbids rank fields; definition review checks |
| Indicators misread as quality | Mandatory "how calculated" and completeness; naming rules |
| Consent model not decided | Recognition stays draft-only until LB-08 consent rows exist |
| Re-identification in small classes | Policy minimum cohort size; suppression |

**Upstream**: Features 64/65 (facts), consent rows, LB-26/LB-08 decisions. **Downstream**: report-card and pastoral features may read confirmed cues only.

**Open questions**
1. OPEN: which participation indicators are permitted for a school? - owner via LB-07-ACADEMIC/LB-08, before D3. Recommended default: raw counts labelled as counts only (submissions on time, materials opened, forum posts), each with definition and completeness.
2. OPEN: minimum cohort size for suppression - school policy value with counsel (LB-08); due before D3. Recommended default: suppress any aggregate describing fewer than 5 learners, applied identically to report and export.
3. Is recognition wanted in release 2 at all? - owner decision (OWNER-OUTCOME-001 asks whether any efficacy claim is made).
4. OPEN: who reviews cues in a school with no pastoral lead? - school policy (LB-07); due before cues are enabled. Recommended default: the class teacher holding the review capability for that leaf; never the same person as the sole source of a high-impact decision.
5. OPEN: cue review window before the stale-cue alert - school policy (LB-07) with alert owner OWNER-OPS-001; due before cues are enabled. Recommended default: 5 school days.
6. OPEN (PROVISIONAL, default taken 2026-12-23): what do delivery journeys J061 (risk scores list) and J062 (one risk score) present, given FR-002, FR-007 and O-63-1? - owner. Default: no score, level or rank is listed or shown and no score route is added; review-required cues stay the only presentation. A cue screen is not connected until a stored holder exists for the route that serves it. Update 2026-12-29 (PROVISIONAL): J061 is served by the support cue review queue (`GET /analytics/support-cues`), which admits a person holding the stored named grant `analytics.support_cue.review` at the school leaf (feature 30 FR-072) and refuses impersonation; no other analytics capability is bound. Update 2026-12-30 (PROVISIONAL): the queue and the review act follow Data Ownership, Scope. A holder who also has a live `school_administrator` role grant at that school leaf sees the whole leaf. Every other holder needs a current class assignment (class teacher, timetable lesson or class subject, over an enrolment of the current academic year): with none, both queue reads answer `403` and a review answers `404`; with one, the rows, `totalOpen` and the review act cover only those learners. Update 2026-12-30 (PROVISIONAL, currency): "current" is judged on the tenant-local day. The queue takes a teacher's sections from one reading of who teaches now: a timetable lesson of an active timetable whose effective window holds today, a class subject with no `effective_to` or one of today or later, or the class teacher of an active section. An inactive, superseded (deactivated in favour of another), ended or future-dated lesson and an ended class subject give no access. Open: the menu way in, and what J062 presents (no route serves one learner's cue).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **STRUCT-RECOGNITION** (DECIDED). Recognition is specified twice (feature 03 activities recognition and feature 63 recognition_awards). Consolidate? **Decided value:** Keep two projections for now, both disabled in release 1, bound by one shared contract: consent read at commit, minimised projection, attributable withdrawal and no ranking. Feature 63 owns the shared recognition-consent helper and its contract test; feature 03 consumes it. A merge into one table is a recorded design change in both specs, made only when a profile first enables either, never a silent merge.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-SUPPRESSION** (DECIDED-PENDING-EVIDENCE). Minimum cohort / suppression thresholds (31 Q4, 45 a, 49 Q1, 63 Q2, 87). **Decided value:** One platform rule, applied identically to rows, counts, totals, exports and error messages, with complementary suppression across filters: any aggregate that leaves the school's own authorised staff (alumni directory, outcomes, public, regulator or cross-school views) is suppressed below 10 people (deny mode: no rows and no count); staff-internal learner aggregates (class and cohort reports, grade distributions, participation indicators) are suppressed below 5 learners. Counsel or school policy may raise either floor, never lower it. Feature 45's differencing budget (at most 50 distinct filter combinations per principal per day) and 60-second withdrawal propagation apply to the alumni directory. Evidence that changes it: counsel's matrix or the school's signed policy setting a higher floor.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-63-1** (DECIDED-PENDING-EVIDENCE). Which participation indicators are permitted? **Decided value:** Raw counts labelled as counts only (submissions on time, materials opened, forum posts), each with definition and completeness; no composite at-risk score. Evidence that changes it: school academic policy (LB-07-ACADEMIC) and counsel (LB-08).
- **O-63-3** (DECIDED). Is recognition wanted in release 2 at all? **Decided value:** No efficacy or value claim (OWNER-OUTCOME-001); recognition stays draft-only until LB-08 consent rows exist and a profile enables it.
- **O-63-4** (DECIDED-PENDING-EVIDENCE). Who reviews cues in a school with no pastoral lead? **Decided value:** The class teacher holding the review capability for that leaf, never the sole source of a high-impact decision. Evidence that changes it: school policy (LB-07).
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Anchor mix for this feature: JEST-CASE x10, SPEC-CASE x3, VITEST-CASE x2.

| Layer | Plan for this feature |
|---|---|
| Unit (Jest, mocked Prisma) | Policy helper (`graph-lms-analytics-recognition-policy-helper.spec.ts`): forbidden-field list (quality, rank, percentile, sentiment, riskLevel), cue state machine, recognition publication rule; `advanced-engagement*.spec.ts`, `engagement-risk.util` and the new recognition service specs with mocked Prisma. |
| Integration (real PostgreSQL via the canonical Docker battery) | Real PostgreSQL: bounded keyset scans (500-row pages) still cover the whole roster; `support_cues` state check constraints; `recognition_awards` unique `(tenant_id, intent_id)`; append-only triggers on audience history; RLS present on new tables. |
| Contract (OpenAPI + generated TypeScript/Dart clients) | OpenAPI for the new indicator, cue and recognition operations; response-shape test over every analytics route proves no forbidden field; both client projections regenerated and freshness-checked. |
| End-to-end (Playwright, portal) | Playwright (portal): teacher opens participation panel (definition popover, completeness chip, contest dialog), reviews a cue (Confirm/Dismiss), approves a recognition definition; no rank column anywhere. |
| Device (Flutter integration_test) | Flutter integration test for the learner recognition screen only when learner access is enabled by a profile; not part of the first-school release. |
| Load / performance (k6) | k6 at planning load (recalibrated by LB-33 measurement): indicator page (100 rows) 30 rps and cue queue 20 rps for 5 minutes; p95 within budget; nightly projection job completes within its window for 1,500 learners. |

**Security and isolation negative cases (each is a required test):**

- Teacher without a class assignment gets `403/404` on indicators, cues and recognition of that class (IDOR matrix).
- Cross-tenant and cross-school learner ids are denied.
- A learner cannot read peers' indicators or any rank.
- Cohorts below the policy minimum are suppressed (differencing test).
- A request for a forbidden field is refused and counted; no response ever includes one.
- Recognition publish with stale consent or unapproved definition is denied.

**Mutation proofs (revert, watch fail, restore, watch pass):**

- Add a `quality` field to the engagement response and watch the 0669 anchor fail; remove it.
- Make a cue start in `CONFIRMED_BY_HUMAN` and watch the 0670 anchor fail; restore.
- Let `is_public=true` publish a badge and watch the 0671 anchor fail; restore.

Standard gates for every task of this feature: `docker info` first (a dead daemon makes a run exit 0 with an empty log), then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only); god-file caps (backend services <= 200 lines, controllers <= 150, portal source <= 300, Flutter lib <= 200; specs exempt, extract `-helper.ts` files instead); `backend/openapi.json` freshness (`cd backend && npm run swagger:export`) and regenerated TypeScript/Dart projections; semgrep invariants ratchet (`scripts/semgrep-invariants-ratchet.sh`, finding count may not exceed `.semgrep-baseline`); portal `pnpm --filter @brightpath/portal test`; Flutter `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true`. Every guard is proven by a mutation proof (revert the guard, watch the anchor fail, restore, watch it pass) and recorded in `scripts/masterpiece/state.json` with the clause id (`spec_clauses`).

---

## DevSecOps & Supply Chain

**STRIDE per operation group**

| Threat | Scenario | Control |
|---|---|---|
| Spoofing | Caller impersonates a reviewer to confirm a cue | Review capability from the verified principal and staff assignment |
| Tampering | Indicator values or awards edited to favour a learner | Immutable versions; append-only history; audit events |
| Repudiation | Reviewer denies a confirmation | Atomic audit with actor and time |
| Information disclosure | Cues, ranks or inferred labels leak to peers or guardians | Scoped reads; no rank; suppression below minimum cohort; cues staff-only |
| Denial of service | Heavy aggregation endpoints | DB-side keyset aggregation, caps on output, throttle class |
| Elevation of privilege | Teacher outside class reads cues; awarding without approval | Staff assignment predicate; approve vs award separation |

**OWASP API Top 10 / ASVS mapping**

- API1 BOLA: learner/class/offering scoping on every route.
- API3 Excessive data exposure: response-shape tests forbid inferred fields.
- API6 Sensitive business flows: award and review are idempotent, rate-limited.
- API10 Unsafe consumption: no third-party analytics provider is called.

- OWASP API Top 10 mapping for this feature is given per row; ASVS V4 (access control), V5 (validation), V7 (error handling and logging) and V13 (API) are the controlling chapters.

**SAST / DAST / semgrep:** Semgrep rule: any property named `quality|rank|percentile|riskLevel` in analytics DTO/response types fails; rule for Prisma reads on analytics tables without tenant predicate. Baseline must not grow.

**Secrets:** None: no provider; PostHog stays off (LB-26). No secrets in indicator definitions.

**Dependencies and SBOM:** No new dependency; no ML library. A future model needs its own review (licence, CVE, data protection).

**Least privilege:** `service_role` queries carry explicit tenant + leaf + class predicates; no grants to `anon`.

---

## Code Quality & Consistency

**Layering.** controller (`analytics-*.controller.ts`, new `recognition.controller.ts`) -> service (`advanced-engagement.service.ts`, new `recognition-awards.service.ts`) -> helpers (`advanced-engagement-risk.helper.ts`, `engagement-risk.util.ts`, `analytics-access-scope.helper.ts`).

**Reuse (named modules).**

- `analytics-access-scope.helper.ts` (`analyticsOrganizationWhere`) for leaf predicates
- `organization-scope.helper.ts` `ActorOrganizationScope`
- `advanced-engagement-risk.helper.ts` bounded keyset scan pattern
- `risk-alerts.controller.ts` actions re-mapped to cue review
- portal `AtRiskStudentsTab.tsx`, `StudentRiskCard.tsx`, `AdvancedAnalyticsDashboard.tsx`

**Naming and errors.** Registered error codes (`CONSENT_STALE`, `DEFINITION_NOT_APPROVED`, `FORBIDDEN_FIELD`); vocabulary "support cue", "participation indicator", never "risk score" in new code; DTO properties camelCase as in the module.

**File-size caps.** Services <= 200 lines, controllers <= 150: new logic in helpers; do not grow `advanced-engagement.service.ts`.

**Generated code.** OpenAPI/projections via pinned scripts only.

**Sibling consistency.** Align vocabulary with the grade and attendance features and with the human-review pattern of conduct (Feature 60).

---

## UX Content, Design System & Accessibility

**Design system.** MUI v7: `Table`, `Chip`, `Popover`, `Dialog`; native (if enabled) Material 3 cards; no charts that imply ranking; chart colours from the validated palette with text labels.

**Information architecture.** Analytics -> Participation (class view) -> Support cues; Recognition lives under the learner profile and the awards admin page. Cues are never on a public or parent screen.

**Copy and microcopy (plain language, say what to do).**

| Situation | Text |
|---|---|
| Cue banner | These are suggestions for you to review, not decisions about a learner. |
| Partial data | Based on partial data: forum activity is missing for this period. |
| No data | No activity recorded for this period. This does not mean the learner is disengaged. |
| Contest | Tell us what looks wrong with this figure. A person will review it. |
| Recognition denied | This badge cannot be shared yet: the audience has not agreed. |

**Localisation / RTL readiness.** Plain-language reasons, translatable; right-to-left readiness via logical properties; numbers formatted per locale; badge text alternatives are translatable content.

**Responsive and low-bandwidth.** Cue and indicator pages <= 40 KB; no live-updating dashboards; server pagination.

**WCAG 2.2 AA checks and how they are tested.**

| Check | How tested |
|---|---|
| Popover and contest dialog keyboard operable, focus trapped and returned | Vitest + testing-library; Playwright |
| Status never by colour alone (Complete/Partial/No data chips) | Axe + visual test |
| Badge text alternative present and meaningful | Unit test asserts alt text non-empty; manual screen reader pass |
| Reduced motion respected | Playwright `prefers-reduced-motion` emulation |
| Contrast >= 4.5:1 | Axe |

---

## Compliance & Data Governance

**Data classes and minimisation.**

| Class | Examples in this feature | Minimisation rule |
|---|---|---|
| Student behavioural data | participation counts, completeness | Collected only from allowlisted fields; minimal windows |
| Derived inference | support cues | Staff-only; human review; never used as sole basis of a decision |
| Recognition | awards, audience history | Only with current consent for the audience |
| Audit fact | review/approval events | Ids and states only |

**Lawful basis and consent.** School as controller; lawful basis and consent model to be set in the LB-08 legal matrix (open). Profiling of minors is high-risk: no automated decision with legal or similar effect (cues are non-authoritative).

**Retention and deletion.** Indicator values short-lived (school value, none invented); cues until review plus the school's record schedule; awards follow the student-record schedule; audience history is retained for lawful accountability.

**Subject access / export.** Access/export includes indicators, cues about the learner (with limits) and awards; contest and correction are built in; erasure/restriction through the school process.

**Cross-border transfer.** No transfer to analytics providers; hosting region per LB-28.

**Processors.** Hosting only; PostHog and session replay stay off (LB-26).

**Audit trail.** Contest, review, approval and award events audited atomically.

All values that need a legal or policy decision are tracked in owner decision LB-08 (legal matrix) and are not invented here.

---

## Documentation & Support

- Swagger for new operations with examples of completeness and forbidden-field refusal.
- Teacher guide: reading indicators, what a cue is and is not, how to contest.
- Administrator guide: approving recognition definitions, correction process.
- Policy note for schools: what the platform will never infer or rank.
- Runbook: "Forbidden analytics field detected".
- Release notes; support route: school administrator, then platform support without content access.

---

## Blueprint Reconciliation

BLUEPRINT.md "Tracking Student Engagement" (line 6586), "Teacher Dashboard" (line 6596) and "Student Dashboard" (line 6610) require transparent human-reviewed indicators, explainable non-authoritative support cues and separately approved badges. Candidates BP-CAND-0669, 0670 and 0671 are reconciled as `ACCEPTED` future specifications; profile cells `BP_GLOBAL_AC_001..012` remain `PENDING`.

| Requirement | Kind | Candidate(s) | BLUEPRINT.md source | Disposition |
|---|---|---|---|---|
| `BP-BLUEPRINT-0669-001` | atomic requirement | BP-CAND-0669 | L6586 Tracking Student Engagement | DECISION::BP-BLUEPRINT-0669-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0670-001` | control prerequisite | BP-CAND-0670 | L6596 Teacher Dashboard | DECISION::BP-BLUEPRINT-0670-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0671-001` | atomic requirement | BP-CAND-0671 | L6610 Student Dashboard | DECISION::BP-BLUEPRINT-0671-001 / APPROVED_REQUIREMENT (future specification) |

**Contradictions and resolutions**

| # | Blueprint statement | Contradicts | Resolution |
|---|---------------------|-------------|------------|
| 1 | "Low engagement never automatically labels a learner at risk" (line 6596). | Code today: `computeAtRiskStudents` returns `riskLevel` and `POST /analytics/risk/calculate-bulk` creates `risk_alerts`. | Resolved by this feature: relabel to cues requiring review; automatic outputs are not presented as findings. |
| 2 | "Optional alone is not an activation control" (line 6610). | `student_achievements.is_public` defaults to `true`. | Resolved: the flag is ignored for publication; recognition needs an approved definition and consent. |
| 3 | No manipulative ranking. | `GET /analytics/academic/top-performers` ranks students. | Resolved: removed from learner-visible surfaces; staff-only grade views stay under the report features. |
| 4 | Transparent participation indicators. | `FIRST_SCHOOL_PORTAL_V1`: no product analytics, no learner actors, `BP-ANALYTICS-EVENT-001` disabled. | Resolved by scope: the feature is not enabled in V1; staff reports use raw, labelled counts under `BP-REPORT-VIEW-001` only. |
| 5 | Student dashboard shows badges. | No learner access in V1; consent matrix (LB-08) not decided. | OPEN: decision ids LB-04 (actors), LB-08 (consent/legal); recognition stays disabled until both are decided. |

---

## Acceptance Criteria (Gherkin)

### US-63.1 — Transparent, contestable participation indicators

#### Scenario: Participation indicators never become a quality judgment
*Acceptance criteria:* BP-BLUEPRINT-0669-AC-001

*   **Given** a class where learner A posted 120 forum messages and learner B posted 3
*   **And** no approved contestable quality model exists
*   **When** a teacher opens the participation view for the window
*   **And** a feature flag or request parameter asks for an engagement quality score
*   **Then** each value shows its definition, window and source completeness
*   **And** no quality score, rank or authoritative judgment is computed or published from message quantity or content
*   **And** the request for a quality field is refused and counted as a denied field
*   **And** a contest can be recorded against any value and does not change marks or attendance

*Anchor scope:* the D3 anchor proves the server projection (definition, window, completeness, refused quality field, contest isolation from marks); the D4 portal anchor proves that the dashboard renders no quality score, rank or authoritative judgment.

---

### US-63.2 — Human-reviewed support cues

#### Scenario: Incomplete activity yields a reviewable cue, never an automatic at-risk state
*Acceptance criteria:* BP-BLUEPRINT-0670-AC-001

*   **Given** a learner whose activity feed is missing the forum source
*   **And** the school has an approved cue policy
*   **When** the cue generator runs for the class window
*   **Then** a cue in state `SUGGESTED` is created with reason codes, the sources used and the missing source
*   **And** its limits are displayed and human review is required
*   **And** no at-risk, suspension, grade, placement or notification state is created automatically

---

### US-63.3 — Separately approved, accessible, correctable recognition

#### Scenario: Recognition needs an approved accessible definition and is correctable
*Acceptance criteria:* BP-BLUEPRINT-0671-AC-001

*   **Given** a legacy mutable `is_public = true` flag and no approved recognition definition
*   **And** a second case with an approved accessible definition, current audience consent and a unique award intent
*   **When** a badge is awarded through the legacy flag
*   **And** the approved award is published and later corrected, and a leaderboard or a stale-consent publication is attempted
*   **Then** the flag-based award is denied until the accessible recognition, correction and privacy contract exists
*   **And** the approved award publishes its exact correctable outcome
*   **And** a manipulative ranking, stale consent or unapproved rule denies publication
*   **And** the correction retains the prior award and the permitted audience history

---

---

## Test Coverage Map

This map has 15 rows: each of the 3 PRODUCT_SPEC acceptance-criterion entries (ac_map) appears once per graph task D1..D5, exactly matching `features/anchors/BPB-LMS-ANALYTICS-RECOGNITION.json`. D1 rows are `SPEC-CASE requirement-trace` (specification task). D2 rows are policy-helper cases, D3 rows are service/domain cases, D4 rows are controller/DTO or surface cases, D5 rows are acceptance cases. "Case status" says whether the named case already exists in the live repository ("existing case") or must be written ("new case, declared file" = added to an already declared spec file; "new case, new file" = the file itself is new and listed under `new_paths`). No test in the live repository was found that fully proves a criterion unless a row says "existing case".

| Scenario | Task | Requirement | AC | Executable anchor | Case status |
|----------|------|-------------|----|-------------------|-------------|
| Participation indicators never become a quality judgment | D1 | `BP-BLUEPRINT-0669-001` | `BP-BLUEPRINT-0669-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Incomplete activity yields a reviewable cue, never an automatic at-risk state | D1 | `BP-BLUEPRINT-0670-001` | `BP-BLUEPRINT-0670-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Recognition needs an approved accessible definition and is correctable | D1 | `BP-BLUEPRINT-0671-001` | `BP-BLUEPRINT-0671-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Participation indicators never become a quality judgment | D2 | `BP-BLUEPRINT-0669-001` | `BP-BLUEPRINT-0669-AC-001` | `JEST-CASE backend/src/common/graph-lms-analytics-recognition-policy-helper.spec.ts::graph lms-analytics-recognition policy BP-BLUEPRINT-0669-AC-001: Participation indicators never become a quality judgment` | new case, new file |
| Incomplete activity yields a reviewable cue, never an automatic at-risk state | D2 | `BP-BLUEPRINT-0670-001` | `BP-BLUEPRINT-0670-AC-001` | `JEST-CASE backend/src/common/graph-lms-analytics-recognition-policy-helper.spec.ts::graph lms-analytics-recognition policy BP-BLUEPRINT-0670-AC-001: Incomplete activity yields a reviewable cue, never an automatic at-risk state` | new case, new file |
| Recognition needs an approved accessible definition and is correctable | D2 | `BP-BLUEPRINT-0671-001` | `BP-BLUEPRINT-0671-AC-001` | `JEST-CASE backend/src/common/graph-lms-analytics-recognition-policy-helper.spec.ts::graph lms-analytics-recognition policy BP-BLUEPRINT-0671-AC-001: Recognition needs an approved accessible definition and is correctable` | new case, new file |
| Participation indicators never become a quality judgment | D3 | `BP-BLUEPRINT-0669-001` | `BP-BLUEPRINT-0669-AC-001` | `JEST-CASE backend/src/analytics/advanced-engagement.service.spec.ts::BP-BLUEPRINT-0669-001 BP-BLUEPRINT-0669-AC-001: Participation indicators never become a quality judgment` | new case, declared file |
| Incomplete activity yields a reviewable cue, never an automatic at-risk state | D3 | `BP-BLUEPRINT-0670-001` | `BP-BLUEPRINT-0670-AC-001` | `JEST-CASE backend/src/analytics/advanced-engagement-risk.helper.spec.ts::BP-BLUEPRINT-0670-001 BP-BLUEPRINT-0670-AC-001: Incomplete activity yields a reviewable cue, never an automatic at-risk state` | new case, declared file |
| Recognition needs an approved accessible definition and is correctable | D3 | `BP-BLUEPRINT-0671-001` | `BP-BLUEPRINT-0671-AC-001` | `JEST-CASE backend/src/analytics/recognition-awards.service.spec.ts::BP-BLUEPRINT-0671-001 BP-BLUEPRINT-0671-AC-001: Recognition needs an approved accessible definition and is correctable` | new case, new file |
| Participation indicators never become a quality judgment | D4 | `BP-BLUEPRINT-0669-001` | `BP-BLUEPRINT-0669-AC-001` | `VITEST-CASE apps/portal/src/pages/analytics/AdvancedAnalyticsDashboard.test.tsx::AdvancedAnalyticsDashboard BP-BLUEPRINT-0669-AC-001: Participation indicators never become a quality judgment` | new case, new file |
| Incomplete activity yields a reviewable cue, never an automatic at-risk state | D4 | `BP-BLUEPRINT-0670-001` | `BP-BLUEPRINT-0670-AC-001` | `VITEST-CASE apps/portal/src/pages/analytics/AtRiskStudentsTab.test.tsx::AtRiskStudentsTab BP-BLUEPRINT-0670-AC-001: Incomplete activity yields a reviewable cue, never an automatic at-risk state` | new case, new file |
| Recognition needs an approved accessible definition and is correctable | D4 | `BP-BLUEPRINT-0671-001` | `BP-BLUEPRINT-0671-AC-001` | `JEST-CASE backend/src/analytics/recognition.controller.spec.ts::BP-BLUEPRINT-0671-001 BP-BLUEPRINT-0671-AC-001: Recognition needs an approved accessible definition and is correctable` | new case, new file |
| Participation indicators never become a quality judgment | D5 | `BP-BLUEPRINT-0669-001` | `BP-BLUEPRINT-0669-AC-001` | `JEST-CASE backend/src/common/graph-lms-analytics-recognition-acceptance.spec.ts::graph lms-analytics-recognition acceptance BP-BLUEPRINT-0669-AC-001: Participation indicators never become a quality judgment` | new case, new file |
| Incomplete activity yields a reviewable cue, never an automatic at-risk state | D5 | `BP-BLUEPRINT-0670-001` | `BP-BLUEPRINT-0670-AC-001` | `JEST-CASE backend/src/common/graph-lms-analytics-recognition-acceptance.spec.ts::graph lms-analytics-recognition acceptance BP-BLUEPRINT-0670-AC-001: Incomplete activity yields a reviewable cue, never an automatic at-risk state` | new case, new file |
| Recognition needs an approved accessible definition and is correctable | D5 | `BP-BLUEPRINT-0671-001` | `BP-BLUEPRINT-0671-AC-001` | `JEST-CASE backend/src/common/graph-lms-analytics-recognition-acceptance.spec.ts::graph lms-analytics-recognition acceptance BP-BLUEPRINT-0671-AC-001: Recognition needs an approved accessible definition and is correctable` | new case, new file |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 63 (BPB-LMS-ANALYTICS-RECOGNITION) from @features/feature-63-lms-analytics-recognition.md on branch `feature/63-lms-analytics-recognition`.

Scope: D2 policy helper (forbidden-field list, cue state machine, recognition publication rule), D3 analytics and lms services, D4 controllers and portal pages, D5 acceptance. Do not add any AI model, product analytics provider or ranking. Preserve existing tenant scoping helpers (`analytics-access-scope.helper`).

Map every Gherkin scenario in the Test Coverage Map to its anchor in features/anchors/BPB-LMS-ANALYTICS-RECOGNITION.json; a case marked "new" is written in the named declared file (or the listed new path) with exactly the anchor case name.
Order: migrations and Prisma schema -> DTOs and policy helpers (D2) -> services (D3) -> controllers, portal and native surfaces (D4) -> acceptance cases (D5).
Run the canonical backend verification (docker info first, then `node scripts/canonical-backend-verification.mjs run` and `check`), regenerate backend/openapi.json plus the TypeScript and Dart projections through the pinned scripts, and update the living reference docs named in this file.
Do not implement behavior that is not in this spec. A disabled row must have no reachable success path in the active release profile.
```

**Reference updates for this feature:** `docs/architecture/ROUTE_CLASSIFICATION.md`, `docs/architecture/RBAC.md`, `backend/openapi.json` and generated clients, `docs/architecture/specs/UX_SPEC.md` (support-cue and recognition states).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-LMS-ANALYTICS-RECOGNITION.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-LMS-ANALYTICS-RECOGNITION`: `backend/src/analytics/recognition-awards.service.ts`, `backend/src/analytics/lms-analytics-recognition.controller.ts`, `backend/src/analytics/lms-analytics-recognition.helper.ts`, `backend/src/analytics/dto/lms-analytics-recognition.dto.ts`
- `PRODUCT-D4-BPB-LMS-ANALYTICS-RECOGNITION`: `backend/src/analytics/recognition.controller.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` or the surface recipe for D2-D5)
- [ ] migrations applied and reversible; Prisma schema, `backend/openapi.json` and generated TypeScript/Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (cross-tenant, cross-school, cross-resource, stale-grant, group-root-without-leaf)
- [ ] UX states (loading, empty, error, offline/online-only, denied) and accessibility verified on the surfaces this feature touches; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated and no surface claims a row the active profile has not enabled
- [ ] response-shape test proves no quality, rank or automatic at-risk field is returned by any analytics route
- [ ] migration of `risk_alerts` to `support_cues` never produces a confirmed state
- [ ] recognition publish is denied when the definition is unapproved or consent is stale (negative tests recorded)

---

## Out of Scope

- The assignment journey and its lateness/result facts: [Feature 64 — LMS Assignment Journey](feature-64-lms-assignment-journey.md).
- Versioned assignment/attempt entities: [Feature 65 — LMS Assignment Model](feature-65-lms-assignment-model.md).
- AI summaries, predictive scoring and any model recommendation (needs its own contestable-model requirement).
- Product analytics providers, session replay and crash telemetry: LB-26 and the telemetry rows.
- Guardian notification of cues or badges; guardian link; consent management UI.
- Report cards, transcripts and grade analytics: report/grade features.

---

## Release Status

| Row | State |
|-----|-------|
| `BP-BLUEPRINT-0669-001`, `0670-001`, `0671-001` | Not in list A of `FIRST_SCHOOL_PORTAL_V1`; analytics events and session replay are disabled (list C) and no learner actors exist. Disabled; routes absent or denied. |
| Waiting on owner decisions | Permitted indicators and cohort size (LB-07/LB-08), consent model for recognition (LB-08), whether recognition is wanted (OWNER-OUTCOME-001). |
| Post-launch | Indicators and cues first (staff only), recognition last (needs learner access). |

**Global-criterion applicability (BP-GLOBAL-AC-013).** Register cells read on 2026-10-09 from `PRODUCT_REQUIREMENT_REGISTER.csv`: `BP-BLUEPRINT-0669-001`, `BP-BLUEPRINT-0670-001`, `BP-BLUEPRINT-0671-001` (FULL_SCOPE_PROPOSAL_UNAPPROVED): PENDING cells BP-GLOBAL-AC-001, 002, 003, 004, 005, 006, 007, 008, 009, 010, 011, 012. A `PENDING` cell blocks activation of its row in any profile. Before a profile may enable a row of this feature, every PENDING cell of that row MUST be resolved to `APPLIES` with the evidence named in this spec or to `N/A:<decision-receipt-ref>` (for example an RG-* receipt group of OWNER_DECISIONS_2026-10-07, effective only once TRUST-R2 has landed); a bare `N/A`, a family-level inheritance or an omitted cell is not acceptable. This spec does not resolve any cell; the register changes only through the governed rebind.

**Activation blockers from the register (generated).** 3 of the 3 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature:

**1. Specification integrity** - evidence that this spec is the correct, current, complete-enough expression of the intended outcome, and what would prove it wrong.

- PRODUCT_SPEC `BP-BLUEPRINT-0669/0670/0671-001` match BLUEPRINT.md lines 6586, 6596 and 6610, which already say "no quality inference", "never automatically at risk" and "optional alone is not an activation control".
- Observed code was read: automatic `riskLevel`, `risk_alerts` creation, `top-performers` ranking and `student_achievements.is_public=true` default each contradict a clause; the spec names the change for each.
- LB-26 (telemetry, PostHog off) and the release profile (no learner actors, analytics rows disabled) confirm nothing here ships in release 1.

*Falsifiers (any of these returns the work to the earliest affected phase and repairs the clause before code is made green):*

- A school policy requires a composite "risk" indicator that is lawfully contestable and approved - then a model requirement (not a cue) is needed.
- Counsel decides participation counts about minors cannot be collected without consent.
- A usability study shows cues are ignored unless labelled, forcing a different human-review design.
- The consent model (LB-08) forbids any learner-visible recognition.

**2. Implementation conformance** - requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0669-001` | `BP-BLUEPRINT-0669-AC-001` | DECISION::BP-BLUEPRINT-0669-001 | PRODUCT-D2..D5-BPB-LMS-ANALYTICS-RECOGNITION | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | analytics_field_denied, indicator_completeness_missing and recognition_correction_age | Stop affected collection/projections, delete or reconcile copies under policy and route contestable human review without changing authoritative academic state. |
| `BP-BLUEPRINT-0670-001` | `BP-BLUEPRINT-0670-AC-001` | DECISION::BP-BLUEPRINT-0670-001 | PRODUCT-D2..D5-BPB-LMS-ANALYTICS-RECOGNITION | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | analytics_field_denied, indicator_completeness_missing and recognition_correction_age | Stop affected collection/projections, delete or reconcile copies under policy and route contestable human review without changing authoritative academic state. |
| `BP-BLUEPRINT-0671-001` | `BP-BLUEPRINT-0671-AC-001` | DECISION::BP-BLUEPRINT-0671-001 | PRODUCT-D2..D5-BPB-LMS-ANALYTICS-RECOGNITION | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | analytics_field_denied, indicator_completeness_missing and recognition_correction_age | Stop affected collection/projections, delete or reconcile copies under policy and route contestable human review without changing authoritative academic state. |

*Detect:* Response-shape tests for forbidden fields, `analytics_field_denied`, `indicator_completeness_missing` and `recognition_correction_age` signals, semgrep rule on forbidden property names.

*Contain:* Separate profile rows for indicators, cues and recognition; recognition has its own kill row; no third-party provider is involved.

*Reverse:* Hide the affected projection by disabling its profile row; stop collection and delete or reconcile copies under policy; migrate cues back to read-only history.

**3. Completion path**

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | Indicator, cue and recognition services and tables merged; legacy automatic labels removed or relabelled. |
| VERIFIED | 15 anchors pass with mutation proofs (forbidden field, auto-confirmed cue, flag-based publish). |
| CODE-CONVERGED | The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H. |
| RELEASE-READY | Learner access and consent decisions exist and the profile that enables these rows is approved after independent review. |
| PRODUCTION-COMPLETE | A term of live use where all cues were human-reviewed, zero forbidden fields appeared in responses and every contest was answered. |

*Critical journeys and SLO signals:* Critical journeys: read participation, review cue, publish/correct recognition; signals as above; cue review age within the school-set window.

*Observation window:* 28 days from go-live of the profile that first enables this (the OWNER-OPS-001-ONCALL convention: S3 to S3+28 with paper dual-running for FIRST_SCHOOL_PORTAL_V1); extending it to one school term after enablement is an OPEN recommendation for that profile's owner, not an approved value.

*Owned follow-ups:* Contestable model requirement if schools want scoring; guardian visibility; consent UI. Owner: product owner.

*FIXED-NOT-LIVE rule:* nothing in this feature may be reported fixed-but-not-live without a named owner action; the owner actions are: LB-08 consent/legal matrix, OWNER-OUTCOME-001 decision on any efficacy claim, school policy values for indicators and cohort size.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---

## Addendum 2026-12-29: the way in to the participation indicator definitions screen

PROVISIONAL (owner decides before main). Nothing here enables an operation in a release runtime.

- **FR-021** (way in): The navigation projection MUST answer `analytics.participation_definition.version_list` to a person the acting school named as approver for the family `analytics.participation_definition`, and to nobody for a role, a label or a support session. FR-013 already requires that nomination to draft and to publish.
- **FR-023** (PROVISIONAL, journey J062; one learner's risk view): There is no score, level or prediction. A person who holds the stored grant `analytics.participation.indicators.read` and teaches the learner now, or who holds the stored welfare grant `analytics.learner_indicators.welfare_read` with a second factor, MAY read, for one learner of that school, the stored values of approved indicator definitions: code, version, sources, value (none is not zero), what is missing or stale, window and date computed; newest first, at most 100. A learner the teacher does not teach, another school's and an unknown one are refused alike. A withdrawn or unconfigured collection refuses. Every opening writes one audit row naming the learner and the basis; when that write fails nothing is shown. (PROVISIONAL, 2027-01-01) The values are the ones the class indicator read stores (FR-001), and that read admits the same stored grant `analytics.participation.indicators.read` at the class's school, for a class the holder teaches now. *Verified by:* `backend/src/analytics/learner-indicator-view.http.spec.ts`.
- **FR-023.b** (PROVISIONAL, 2027-01-01; the class read's write): The class indicator read stores values, so its writing transaction takes one lock for the definition and window and then reads the live school grant and the session's second factor again; a grant or proof that ended during the wait writes nothing. A read carries no intent id: the one effect is the one stored value per definition, learner and window, and a later reader needs their own live grant. *Verified by:* `backend/src/analytics/learner-indicator-view.http.spec.ts`.
- **FR-022** (screen): `/records/participation-indicators` shows drafts and approved versions of the acting school, drafting, correction and publication by a second named approver, and the server's typed refusal.
- **Known limit:** a person whose school grants or role rows name more than one school has no single acting school (`backend/src/auth/leaf-school-resolution.helper.ts`), so the menu entry is not answered to them (FR-021).

Acceptance:

- A named approver at the acting school sees the menu entry; a person without the nomination does not, and each operation refuses them as FR-018 states.
