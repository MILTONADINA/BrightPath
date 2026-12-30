# Feature: Counseling Case Confidentiality

**Feature ID:** 10  
**BrightPath feature:** BPA-COUNSELING  
**Branch pattern:** `feature/10-counseling`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** Counseling referral, confidential case notes, support plans, disclosure and safeguarding evidence are separate partitions with minimum-status projections, so no role label, referrer or hidden risk score can reach professional case content.  
**Graph tasks:** PRODUCT-D1-BPA-COUNSELING (spec) · PRODUCT-D2..D5-BPA-COUNSELING (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 14 — Domain Persistence](feature-14-domain-persistence.md); [Feature 15 — Durable Process](feature-15-durable-process.md); [Feature 13 — Department Policy](feature-13-department-policy.md); [Feature 12 — Department Acceptance](feature-12-department-acceptance.md)
**Related:** PRODUCT_SPEC requirements BP-COUNSEL-CASE-PRIVACY-001, BP-COUNSEL-REFERRAL-001, BP-COUNSEL-CASE-NOTE-001, BP-COUNSEL-SUPPORT-PLAN-001, BP-COUNSEL-DISCLOSE-001, BP-COUNSEL-SAFEGUARDING-EVIDENCE-001 (source scenario BP-CAND-0162); BLUEPRINT.md sections 5.1 to 5.3 (`BP-DEPT-COUNSEL-001`); ADR-006 (school scope), ADR-007 (release authority); FIRST_SCHOOL_PORTAL_V1 section 2 (counsellors out of V1); owner decisions LB-04, LB-06-F15, LB-08; CLAUDE.md rules 3 and 8

---

## User Stories

### US-10.1: Refer a learner with minimum data and see status only
**As a** class teacher (referrer)  
**I want to** submit a counseling referral that carries only the minimum fields and then see a permitted status projection  
**So that** a learner gets professional attention without my seeing, or being able to infer, anything from the confidential case

**Priority:** P1  
**Independent test:** Create a referral twice with the same intent; one referral exists and the referrer response contains status only (no notes, no risk label)  
**Covers:** `BP-COUNSEL-CASE-PRIVACY-001`, `BP-COUNSEL-REFERRAL-001`  
**Acceptance scenarios:** see US-10.1 under Acceptance Criteria

### US-10.2: Keep a confidential professional case note with preserved amendments
**As an** assigned counsellor  
**I want to** create and amend a case note under my assigned counseling purpose  
**So that** the original wording is preserved, only assigned professionals read it, and administrators and referrers cannot

**Priority:** P1  
**Independent test:** Amend a note; both versions exist; an administrator without the case capability receives a denial that reveals neither note existence nor content  
**Covers:** `BP-COUNSEL-CASE-NOTE-001`  
**Acceptance scenarios:** see US-10.2 under Acceptance Criteria

### US-10.3: Share a support plan with recipient-specific boundaries
**As an** assigned counsellor  
**I want to** create or revise a support plan and share only a recipient-specific action with a teacher  
**So that** the teacher can act without receiving confidential case detail, and a change of consent or assignment removes the view without blocking safety action

**Priority:** P2  
**Independent test:** Share one action with teacher T; T sees the action only; revoke consent and T no longer sees it while a safety action still succeeds  
**Covers:** `BP-COUNSEL-SUPPORT-PLAN-001`  
**Acceptance scenarios:** see US-10.3 under Acceptance Criteria

### US-10.4: Authorize one minimum counseling disclosure
**As a** disclosure authorizer (a separately authorized professional)  
**I want to** authorize a disclosure by naming reason, recipient, lawful basis and exact fields  
**So that** an emergency label never releases a complete case and a rejected disclosure leaves the case private

**Priority:** P1  
**Independent test:** Submit an emergency-labelled disclosure with no lawful basis; it is rejected and the case projection for the recipient is unchanged  
**Covers:** `BP-COUNSEL-DISCLOSE-001`  
**Acceptance scenarios:** see US-10.4 under Acceptance Criteria

### US-10.5: Preserve safeguarding evidence under its own purpose
**As a** safeguarding lead  
**I want to** hold safeguarding evidence under a distinct restricted purpose and retention authority  
**So that** ordinary note editing can never destroy or expose held evidence

**Priority:** P1  
**Independent test:** Place a hold, then edit and attempt to delete the ordinary note; the held evidence version is intact and unreadable by the referrer  
**Covers:** `BP-COUNSEL-SAFEGUARDING-EVIDENCE-001`  
**Acceptance scenarios:** see US-10.5 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-COUNSEL-CASE-NOTE-001`): The platform MUST create or correct a confidential case note only under the assigned counseling purpose, preserve every prior version on amendment, and deny read to referrers and ordinary administrators. Proven by 1 acceptance criterion: `BP-COUNSEL-CASE-NOTE-AC-001`.
- **FR-002** (`BP-COUNSEL-CASE-PRIVACY-001`): The platform MUST keep referral minimums, professional notes, safeguarding evidence and disclosure as separate partitions; a referrer MUST receive only an authorized status projection and no grade, attendance, health or finance value MAY become a hidden risk score. Proven by 1 acceptance criterion: `BP-COUNSEL-CASE-PRIVACY-AC-001`.
- **FR-003** (`BP-COUNSEL-DISCLOSE-001`): The platform MUST authorize a counseling disclosure only with recorded reason, recipient, lawful basis and exact field list; an emergency label alone MUST NOT release a complete case, and a rejected disclosure MUST leave the case private. Proven by 1 acceptance criterion: `BP-COUNSEL-DISCLOSE-AC-001`.
- **FR-004** (`BP-COUNSEL-REFERRAL-001`): The platform MUST create one minimum-data referral per referral intent (duplicate submission yields one referral) and expose to the referrer only the authorized status projection; attendance or grade data MUST NOT classify a learner as at risk. Proven by 1 acceptance criterion: `BP-COUNSEL-REFERRAL-AC-001`.
- **FR-005** (`BP-COUNSEL-SAFEGUARDING-EVIDENCE-001`): The platform MUST preserve safeguarding evidence under its own restricted purpose with explicit expiry or legal-hold treatment; ordinary note editing MUST NOT destroy or expose held evidence. Proven by 1 acceptance criterion: `BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001`.
- **FR-006** (`BP-COUNSEL-SUPPORT-PLAN-001`): The platform MUST create or revise a support plan with explicit per-recipient disclosure boundaries; a shared action MUST exclude confidential case detail and MUST be withdrawn from a recipient when consent or case assignment changes, without suppressing necessary authorized safety action. Proven by 1 acceptance criterion: `BP-COUNSEL-SUPPORT-PLAN-AC-001`.

### Cross-cutting Requirements

- **FR-007** (`BP-COUNSEL-CASE-NOTE-001`, `BP-COUNSEL-CASE-PRIVACY-001`, `BP-COUNSEL-DISCLOSE-001`, `BP-COUNSEL-REFERRAL-001`, `BP-COUNSEL-SAFEGUARDING-EVIDENCE-001`, `BP-COUNSEL-SUPPORT-PLAN-001`): Every counseling operation MUST be authorized by an explicit capability plus a current case assignment or purpose, never by a role label such as COUNSELOR, PRINCIPAL, SENIOR_MASTER or ADMIN (CLAUDE.md rule 8; `docs/architecture/RBAC.md`). Named grant binding (PROVISIONAL, O-10-5). `CounselingCapabilityService` answers from the one reader of feature 30 FR-072, grant store only. The school capability catalogue lists exactly these counseling ids, with the second-factor condition of the OWNER-GRANT-001 provisional table: `case.read`, `disclose.authorize`, `note.read`, `plan.write`, `safeguarding.hold`, `safeguarding.read`, `safety.act` (REQUIRED) and `disclose.request`, `note.write`, `referral.create` (NONE). The other eleven counseling ids MUST stay refused. An impersonated request MUST be refused (403) before any grant is read. No counseling route passes a proven second factor yet, so a REQUIRED id admits nobody: the school-scoped form answers `SECURITY.STEP_UP.REQUIRED`, and the single-school form answers no, so that FR-007 case refusals stay one existence-hiding 404. A grant admits no operation to a release (FR-009). Proven by `backend/src/counseling/FR-007.named-grant.spec.ts`.
- **FR-008**: Every counseling read, write and denial MUST emit an audit fact that carries category, scope and purpose but no note text, risk label or learner free text (INV-AUTHZ audit minimization; `BP-AUDIT-WRITE-001`).
- **FR-009** (`BP-BLUEPRINT-0160-001`, `BP-BLUEPRINT-0171-001`, `BP-RELEASE-AC-001`): Until an accepted release profile enables a counseling operation, its routes, navigation, SDK operations and jobs MUST be absent from the production artifact (owner decision LB-06-F15), and the guard MUST still deny a compiled-but-not-enabled operation.

  Requirement mapping is conjunctive (`req_all`), per CTO-PLAN100-RULINGS-001:
  `BP-BLUEPRINT-0160-AC-001` owns the family admission/direct-invocation boundary;
  `BP-BLUEPRINT-0171-AC-001` owns the complete unavailable/unadvertised surface
  pending atomic admission. The exclusion proof is
  `backend/src/counseling/FR-009.release-artifact-absence.spec.ts` together with
  `apps/portal/src/tests/release/counseling-artifact.FR-009.test.ts` and the
  existing counselor-entry bundle/development controls. It proves exclusion
  for FIRST_SCHOOL_PORTAL_V1, not a full-platform counseling success path,
  requirement admission, profile approval or release readiness.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-COUNSEL-CASE-NOTE-001`, `BP-COUNSEL-DISCLOSE-001`, `BP-COUNSEL-REFERRAL-001`, `BP-COUNSEL-SAFEGUARDING-EVIDENCE-001`, `BP-COUNSEL-SUPPORT-PLAN-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-COUNSEL-CASE-PRIVACY-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- No counselor, referral or case workflow is enabled in FIRST_SCHOOL_PORTAL_V1 (profile section 2: counsellors and specialist staff are out; LB-04 chose a staff-only cohort without them). This feature therefore specifies the full-scope target and its proofs; activation needs a later profile.
- The accountable professional owner, confidentiality exceptions, mandatory-reporting duties and retention periods are jurisdiction policy owned by counsel and the school (BLUEPRINT.md 5.1; LB-08). This feature supplies the mechanism and refuses to invent the values.
- The existing `/counseling` module is an unreleased prototype: its presence is implementation inventory, not conformance (BLUEPRINT.md 5.3).
- Case content is always staff-entered; a learner or guardian never authors or reads counseling records in this feature.
- A risk or priority label, if one is ever offered, is entered by a human professional; no model or rule derives it from attendance, grades, health or finance.

## Edge Cases

- A referrer resubmits after a lost response: the same referral identity is returned and no second case is created.
- A referral names a learner outside the caller's school or tenant: `404` with no existence signal.
- An amendment is submitted against a stale base version: `409`, nothing is overwritten.
- An administrator holds the legacy `COUNSELOR`, `PRINCIPAL` or `ADMIN` role but has no case assignment: the note, plan and evidence reads are denied and audited as denials.
- A support-plan share is queued, then the teacher's assignment to the learner ends: the delayed effect re-checks authority and is suppressed.
- A disclosure request carries a lawful-basis value that the school policy version does not list: rejected, case stays private.
- A safeguarding hold exists and the retention period elapses: expiry follows the approved contract and is blocked while a legal hold is active.
- The counselor leaves the school: cases are reassigned by an authorized human decision, never implicitly inherited by the administrator role.
- A list endpoint is called with `limit=1000`: the response is capped at 100 rows with a stable cursor.

## Success Criteria

- **SC-001**: A referrer cannot retrieve any note, plan content, evidence or risk indicator by any API path (direct id, list, search, export, audit read); verified by a negative test per path.
- **SC-002**: Duplicate referral submission with one `intent_id` results in exactly one referral row across 50 concurrent replays.
- **SC-003**: After an amendment the original note version is still readable by an assigned professional and the audit chain links both versions.
- **SC-004**: No disclosure completes without all four recorded elements (reason, recipient, lawful basis, exact fields); rejection leaves the recipient projection unchanged.
- **SC-005**: No code path derives a risk label from attendance, grade, health or finance data; verified by a static check and a data-flow test.

- **SC-006**: All 6 acceptance criteria owned by the five graph tasks (see Test Coverage Map) are reachable from a passing executable anchor, and a mutation that removes the guarded predicate fails that anchor.

---

## Data Ownership & Isolation

Counseling data is the most sensitive staff-entered class in the platform. Scope is enforced by NestJS predicates; the service role used by Prisma bypasses RLS, so RLS is defense in depth only (CLAUDE.md rule 8).

| Rule | Requirement |
|------|-------------|
| **Tenant scope** | Every counseling row carries `tenant_id`; every query predicates `tenant_id` taken from the verified principal, never from the body. |
| **School scope** | Every row carries the owning leaf `organization_id` (ADR-006 decision 5). A caller outside the leaf receives `404`. |
| **Resource scope** | Reads and writes of case content require a current *case assignment* (professional, learner, case, effective interval). A learner id alone is not a predicate. |
| **Purpose partitions** | Referral, case note, support plan, disclosure and safeguarding evidence are separate resources with separate capabilities. Holding one never implies another. |
| **Referrer projection** | A referrer may read only `{referral_id, status, last_status_at}` for referrals they created. |
| **Role labels** | `COUNSELOR`, `PRINCIPAL`, `SENIOR_MASTER`, `ADMIN` confer no case access; capability grants are issued under OWNER-GRANT-001 with delegation ceilings (a grantor cannot grant more than held). |
| **Delegation** | Case reassignment is a separate capability and is audited; the assignee gains exactly the minimum case data for the assignment interval. |
| **Emergency access** | There is no break-glass by label. Emergency disclosure is the `BP-COUNSEL-DISCLOSE-001` operation under its own `counseling.disclose.authorize` capability (a separately authorized purpose, `BP-COUNSEL-CASE-PRIVACY-AC-001`), with recorded reason, recipient, basis and exact fields. Whether the authorizer must also be a different person from the requester is a separation-of-duty condition of the approved policy version (BLUEPRINT.md 5.1), not a default invented here. |
| **Denials** | Denials are logged with operation id and scope class only, without learner identifiers or payloads. |

---

## Key Entities

- **CounselingReferral**: minimum-data request from a referrer (learner reference, category code, optional short reason, `intent_id`); owns a status that the referrer may see.
- **CounselingCase**: the confidential case opened from a referral; holds assignment, lifecycle state and partition handles. Never exposed to referrers.
- **CaseNoteVersion**: immutable, append-only professional note version linked to its predecessor; amendment adds a version.
- **SupportPlan / SupportAction**: professional plan with discrete actions; each action has a recipient-specific disclosure boundary and a consent reference.
- **DisclosureDecision**: authorized minimum disclosure with reason, recipient, lawful basis, exact field list, decision and decider.
- **SafeguardingHold**: restricted evidence preservation with purpose, retention authority, expiry, legal-hold flag.
- **CaseAssignment**: professional-to-case interval that is the resource predicate for reads and writes.
- **PolicyVersion (counseling)**: versioned school policy values (lawful bases, retention, reporting duties) supplied by competent authority; absent means the dependent operation stays disabled.

---

## API Requirements

Paths below are relative to the global `/api/v1` prefix set in `backend/src/app-setup.ts` (the portal reaches them through the same-origin `/api` BFF of ADR-005).

All operations are NestJS-only, DTO-validated (class-validator), documented in OpenAPI, and published to clients only through the generated projections. Every list is paginated (default 25, max 100, keyset cursor). Mutations are effectful and require the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`; Postgres `idempotency_keys`, 24 h dedup horizon, tenant-bound key) plus a body `intent_id` bound to the caller and operation (ADR-006 point 6, OWNER-API-001). The header is the request contract; the per-table unique index on `intent_id` is the database backstop that keeps one logical effect after the 24 h horizon. The same `intent_id` replayed with different effect-defining content returns `409 COUNSELING.INTENT.CONFLICT`, never a second effect or a silent success. Auth failures return `401`; missing capability or scope returns `404` where existence must not leak, otherwise `403`; stale base returns `409`; policy/lawful-basis failure returns `422`.

| Method | Path | DTO | Response | Authorization predicate |
|--------|------|-----|----------|--------------------------|
| `POST` | `/counseling/referrals` | `CreateReferralDto {learner_id, category_code, reason_short?, intent_id}` | `201 ReferralStatusDto {id, status, status_at}` | capability `counseling.referral.create` plus caller has a current relationship to the learner (class teacher or equivalent); tenant+school predicate |
| `GET` | `/counseling/referrals/mine` | `PageQueryDto` | `200 Page<ReferralStatusDto>` | referrer-owned referrals only; status projection only |
| `GET` | `/counseling/cases/{caseId}` | none | `200 CaseSummaryDto` (minimum assigned data) | capability `counseling.case.read` plus current `CaseAssignment`; tenant+school+case predicate |
| `POST` | `/counseling/cases/{caseId}/notes` | `CreateCaseNoteDto {body, base_version?, intent_id}` | `201 CaseNoteVersionDto` | capability `counseling.note.write` plus assignment; append-only |
| `GET` | `/counseling/cases/{caseId}/notes` | `PageQueryDto` | `200 Page<CaseNoteVersionDto>` | `counseling.note.read` plus assignment |
| `POST` | `/counseling/cases/{caseId}/support-plan/actions` | `ShareSupportActionDto {action, recipient_principal_id, consent_ref, intent_id}` | `201 SupportActionDto` (no case detail) | `counseling.plan.write` plus assignment plus recipient relationship |
| `DELETE` | `/counseling/cases/{caseId}/support-plan/actions/{actionId}/share` | none | `204` | `counseling.plan.write`; also invoked by the consent/assignment-change job |
| `POST` | `/counseling/cases/{caseId}/disclosures` | `RequestDisclosureDto {reason, recipient, lawful_basis_code, fields[], intent_id}` | `201 DisclosureRequestDto {id, state: PENDING}` or `422` (missing element, unlisted basis, emergency label without basis) | `counseling.disclose.request` plus current assignment (requesting never authorizes; the decision row below needs the distinct `counseling.disclose.authorize`); the active policy version must list the basis and states whether requester and authorizer must differ (OPEN, LB-08) |
| `POST` | `/counseling/referrals/{referralId}/case` | `OpenCaseDto {assignee_principal_id, intent_id}` | `201 CaseSummaryDto` | `counseling.case.open` (triage capability, not a role label); one case per referral (`409` on a second open) |
| `POST` | `/counseling/cases/{caseId}/assignments` | `ReassignCaseDto {from_principal_id, to_principal_id, reason_code, intent_id}` | `201 CaseAssignmentDto` | `counseling.case.reassign`; closes the prior interval and opens the new one in one transaction; never inherited by an administrator role |
| `PUT` | `/counseling/cases/{caseId}/support-plan` | `UpsertSupportPlanDto {goals[], base_version?, intent_id}` | `200 SupportPlanDto` | `counseling.plan.write` plus assignment; stale `base_version` returns `409` |
| `POST` | `/counseling/cases/{caseId}/safety-actions` | `SafetyActionDto {action_code, recipient_principal_id, intent_id}` | `201 SafetyActionDto` | `counseling.safety.act` plus assignment; not suppressed by consent or share revocation (FR-006), audited |
| `POST` | `/counseling/cases/{caseId}/disclosures/{disclosureId}/decision` | `DecideDisclosureDto {decision: APPROVE\|REJECT, policy_reason_code, intent_id}` | `200 DisclosureDecisionDto` | `counseling.disclose.authorize`; decided record is immutable; `decided_by <> requested_by` when the policy version requires separation of duty |
| `GET` | `/counseling/cases/{caseId}/safeguarding-holds` | `PageQueryDto` | `200 Page<HoldDto>` | `counseling.safeguarding.read` plus assignment; referrers and administrators receive `404` |
| `POST` | `/counseling/cases/{caseId}/safeguarding-holds` | `PlaceHoldDto {purpose, retention_authority_ref, intent_id}` | `201 HoldDto` | `counseling.safeguarding.hold` plus assignment |
| `POST` | `/counseling/cases/{caseId}/safeguarding-holds/{holdId}/release` | `ReleaseHoldDto {authority_ref}` | `200` | `counseling.safeguarding.release`; denied while a legal hold exists |

Rate limits (enforced by `AppThrottlerGuard`, `429` with `Retry-After`): referral creation 20/min per principal; note, plan, safety-action and assignment writes 60/min per principal; disclosure request and decision 10/min per principal; hold place/release 10/min per principal; every `GET` 120/min per principal. There is no note `DELETE` or `PATCH` route: note versions are append-only, so a delete attempt returns `404`/`405` from the router and is audited as a denial when it reaches the guard.

Error codes are registered in `backend/src/common/errors/error-codes.ts` (no counseling code exists there today) before use: enum members with `DOMAIN.CATEGORY.SPECIFIC` values: `COUNSELING.CASE.NOT_FOUND` (404, existence-hiding), `COUNSELING.VERSION.CONFLICT` (409), `COUNSELING.INTENT.CONFLICT` (409), `COUNSELING.DISCLOSURE.INCOMPLETE` (422), `COUNSELING.LAWFUL_BASIS.UNLISTED` (422), `COUNSELING.POLICY.ABSENT` (422, dependent operation disabled), `COUNSELING.LEGAL_HOLD.ACTIVE` (409), `COUNSELING.SEPARATION_OF_DUTY.VIOLATED` (403). Legacy `/counseling/sessions`, `/counseling/welfare-records` and `/counseling/statistics` are NOT part of this contract and MUST be absent from a release artifact unless re-specified (see Blueprint Reconciliation C1 and C4).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (React 18 + MUI v7, `sx`/`styled` only, no Tailwind) under `/portal/counseling/*`; there is no native counseling screen in this feature. No screen is shown unless the operation is enabled by the release profile and the principal holds the capability.

- **Referral form** (teacher): learner picker limited to the teacher's assigned learners, category select, optional short reason (max 280 chars, help text states that clinical detail must not be entered). States: loading (skeleton), empty (no learners assigned), error (plain-language, no blame), denied (`404`-equivalent page), offline (banner "Online required; nothing is saved on this device"), success (status chip).
- **My referrals** (teacher): table with status chip only; no notes column, no risk icon.
- **Case workspace** (assigned professional): tabs Notes, Support plan, Disclosures, Safeguarding. Notes tab shows version history with author and time; amend creates a new version. Each tab has its own denied state.
- **Disclosure dialog**: required reason, recipient, lawful basis (select from the active policy version), field checklist; submit disabled until all four are present. Rejected state shows the stated policy reason without any case content.
- **Accessibility**: WCAG 2.2 AA; status is conveyed by text and icon, not color alone; focus returns to the trigger after dialogs; error summary is announced; touch targets at least 48 x 48 CSS px (UX_SPEC section 7); screen-reader labels for every icon action. English only for V1-style profiles; text expansion for other locales must not clip.
- **Performance**: list views are paginated at 25 rows; no case content is prefetched or cached in the service worker or IndexedDB.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

New tables are created only through `supabase/migrations/YYYYMMDDHHMMSS_*.sql`, each with `tenant_id uuid not null`, `organization_id uuid not null`, RLS enabled with `USING` and `WITH CHECK` policies written for non-bypass roles, required indexes, and a rollback/restore path (BP-BLUEPRINT-0037-AC-001). Existing `counseling_sessions` and `welfare_records` stay legacy inventory and are not extended.

| Table | Key columns | Constraints |
|-------|-------------|-------------|
| `counseling_referrals` | `id`, `tenant_id`, `organization_id`, `learner_id`, `referrer_principal_id`, `category_code`, `reason_short_encrypted`, `status`, `intent_id`, `created_at` | unique `(tenant_id, organization_id, referrer_principal_id, intent_id)`; FK to learner in same school; status check constraint |
| `counseling_cases` | `id`, `tenant_id`, `organization_id`, `referral_id`, `lifecycle_state`, `policy_version_id` | one case per referral |
| `counseling_case_assignments` | `case_id`, `professional_principal_id`, `effective_from`, `effective_to`, `assigned_by` | no overlap per (case, professional); closed by reassignment |
| `counseling_case_note_versions` | `id`, `case_id`, `version`, `prev_version_id`, `author_principal_id`, `body_encrypted`, `created_at` | append-only (no UPDATE/DELETE grant); unique `(case_id, version)` |
| `counseling_support_actions` | `id`, `case_id`, `recipient_principal_id`, `action_text`, `consent_ref`, `shared_until`, `revoked_at` | action text never copies note content |
| `counseling_disclosures` | `id`, `case_id`, `reason`, `recipient`, `lawful_basis_code`, `fields jsonb`, `decision`, `decided_by`, `requested_by` | decision requires all four elements; both `decided_by` and `requested_by` are always recorded, and the service enforces `decided_by <> requested_by` when the policy version requires separation of duty (value OPEN, LB-08) |
| `counseling_safeguarding_holds` | `id`, `case_id`, `purpose`, `retention_authority_ref`, `expires_at`, `legal_hold boolean`, `released_at` | release blocked while `legal_hold` |
| `counseling_policy_versions` | `id`, `tenant_id`, `organization_id`, `lawful_bases`, `retention_rules`, `reporting_duties`, `approved_by_ref` | immutable once approved |

Note bodies, support-action text and the referral short reason are stored encrypted with the existing `EncryptionService` (AES-256-GCM, one platform key derived from `ENCRYPTION_KEY` by PBKDF2; it is **not** per-tenant today, and per-tenant key separation is an OPEN item in Dependencies). Every new non-assignment table (`counseling_cases`, `counseling_case_assignments`, `counseling_case_note_versions`, `counseling_support_actions`, `counseling_disclosures`, `counseling_safeguarding_holds`) also carries `tenant_id` and `organization_id` so that each query predicates scope without a join; Decimal, date and timestamp column types follow the `schema.prisma` of the new models (verify `@db.Date` versus `@db.Timestamptz` on the correct model before any date predicate).

---

## Security, Privacy & Offline

**Threats and controls**

| Threat | Control |
|--------|---------|
| Role-title confusion (administrator reads notes) | Capability plus assignment; legacy role arrays removed from counseling routes. |
| Referrer inference of risk | Projection allowlist; no derived label; static check that counseling code imports no attendance/grade/health/finance reader. |
| IDOR on case/note ids | Resource predicates on tenant, school, case assignment; foreign UUID returns `404`. |
| Replay/duplicate referral | Durable `intent_id` uniqueness; replay returns the stored outcome. |
| Note destruction | Append-only versions; no DELETE grant; hold prevents purge. |
| Over-broad emergency disclosure | Four-element decision; separate authorizer; field allowlist. |
| Log leakage | Audit and operational logs carry operation id, scope class, outcome; no note/plan text or learner names. |

**PII classes**: counseling content is the highest staff-entered class; learners are minors. Referral reason is short free text and may contain special-category data, so it is encrypted at rest and excluded from logs, telemetry, search and exports.

**Audit events** (each atomic with the business write per `BP-AUDIT-WRITE-001`): `counseling.referral.created`, `counseling.case.read.denied`, `counseling.note.version.appended`, `counseling.plan.shared`, `counseling.plan.share.revoked`, `counseling.disclosure.requested`, `counseling.disclosure.decided`, `counseling.hold.placed`, `counseling.hold.released`.

**Offline**: online-only. Counseling content is never stored in Drift/SQLite, the service worker, IndexedDB or localStorage; a first native counseling profile needs its own threat model (shared devices, device loss) and an explicit profile row before any local copy is allowed. Unsaved typed text is lost on tab loss and the UI says so.

**Retention**: periods and legal-hold rules come only from the approved `counseling_policy_versions` row; absent policy keeps the dependent operation disabled.

---

## Non-Functional Requirements

Numbers below are **provisional engineering targets**; OWNER-UX-001 sets no numeric budget now and the thresholds are frozen from measurement on the selected low-end Android phone (at most 3 GB RAM) over a profile no better than Lighthouse "Slow 4G" (LB-24). A target missed at measurement time is a finding, not a waiver.

| Area | Requirement |
|------|-------------|
| Latency (server, p95) | `POST /counseling/referrals` <= 400 ms; `GET /counseling/referrals/mine` <= 300 ms; `GET /counseling/cases/{id}` <= 400 ms; note append <= 500 ms (includes in-transaction audit write); disclosure decision <= 500 ms. |
| Pagination and size | Lists <= 100 rows per page (default 25); response bodies for list views <= 30 KB gzip; note body limit 20,000 characters. |
| Portal data budget | Referral form and My referrals screens add <= 60 KB gzip of route-split JavaScript over the shell; no case content is prefetched. |
| Phone browser (2-3 GB RAM Android, 3G-class link) | Referral form interactive within the frozen LB-24 budget; no layout shift on error states; forms must remain usable at 200% text scale. |
| Scale | Per school: up to 1,500 learners, 5,000 referrals and 50,000 note versions retained; per tenant 10x that. Query plans use the `(tenant_id, organization_id, ...)` indexes; no sequential scan on case or note tables at that size. |
| Concurrency | 50 concurrent replays of one referral intent produce one row; concurrent amendments of one note serialize on `(case_id, version)` and the loser receives `409`. |
| Availability, RPO/RTO | Inherits OWNER-OPS-001 (RTO 4 h, RPO 24 h). Counseling writes are acknowledged only after commit; an unacknowledged write is retried by the client with the same intent id. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | English first. Case notes are stored as entered (UTF-8, any script, RTL preserved); validation never assumes first/last names (BP-LOCALE-NAMES-001). Dates are school-local civil dates versus instants (BP-BLUEPRINT-0033-AC-001). Enabled additional locales require reviewed critical and recovery content. |
| Accessibility | WCAG 2.2 AA; keyboard-complete dialogs; no color-only status; error messages in plain language that do not blame the referrer or learner. |
| Data retention | Only per approved `counseling_policy_versions`; no default retention period is invented; legal hold overrides expiry. |

---

## Observability & Operations

- **Structured logs** (redacted): `catalogue_operation_id`, `request_id`, `intent_id`, `tenant_id`, `organization_id`, outcome code, decision-reason category, duration. Never note text, plan text, reason text, learner name or free-text fields; the PII mask utility is applied at the logger.
- **Metrics**: `counseling_access_without_assignment_total` (case-content read that reached a service without a current assignment; must stay 0), `counseling_referral_created_total`, `counseling_denied_total{operation,reason_category}`, `counseling_note_version_conflicts_total`, `counseling_disclosure_decisions_total{decision}`, `counseling_hold_active_gauge`, request latency histograms per operation.
- **Traces**: one span per operation with the transaction boundary; audit write is a child span so an audit failure is visible.
- **Alerts and SLO impact**: page on any non-zero `counseling_access_without_assignment_total` (must be zero by construction); ticket when one principal accrues >= 20 counseling denials within 10 minutes (probe pattern) or a school's denials exceed 3x its trailing 7-day median for one hour and on audit-write failure rate > 0; availability SLO inherits the platform critical-journey definition when a profile enables the journey.
- **Audit events**: those listed under Security, each atomic with the business write; search is restricted to the school administrator for operation metadata only and never returns case content.
- **Runbook entries**: wrong-recipient disclosure; mistaken referral; case reassignment after a professional leaves; hold release request under legal hold; suspected unauthorized read (containment, access-log review by a separate authority).
- **Support tooling**: support staff can see operation outcomes and ids but have no read of case content; any exceptional disclosure to support is itself audited by a separate authority.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation and recovery |
|---------|-----------|------------------------|------------------------------|
| Network loss while submitting a referral | client timeout; no response | "Not confirmed. Retry sends the same request." Nothing is stored locally. | Retry with the same `intent_id` returns the stored referral; never a second referral. |
| Duplicate or concurrent referral submit | unique `(tenant, school, referrer, intent_id)` | Same status returned | One row; replay is idempotent. |
| Partial write (note appended, audit insert fails) | transaction error | Operation fails with a retryable error | Business, audit, outbox and idempotency rows roll back together (`BP-AUDIT-WRITE-001`). |
| Concurrent amendment of one note | `409` on `(case_id, version)` | "Someone else changed this note; review and re-apply." | Client reloads the latest version; the original is preserved. |
| Lost response after disclosure decision | client cannot confirm | Pending notice | Retry with the same `intent_id` returns the stored decision; no second disclosure effect. |
| Revoked assignment or consent mid-flow | per-request predicate; delayed job rechecks | Denied or view removed | Delayed share effect is suppressed; authorized safety action remains possible by the safety capability. |
| Provider outage (email for notices) | provider error | No case content is ever sent by email; notice is "action needed in portal" | Notice outbox retried with the same operation identity; no blind resend after an indeterminate result. |
| Worker death during hold expiry job | lease expiry | None | Another instance claims only the expired generation, rechecks legal hold and policy, and completes once. |
| Accidental disclosure | audit review or report | Incident ticket | Revoke recipient access at next boundary; record non-recallable exposure honestly; privacy-incident runbook (LB-08). |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating**: the six operations have no catalogue operation id until LB-09/ADR-007 assign them; they are `NOT_LISTED` and absent from the production artifact (LB-06-F15). Enabling needs a signed profile, written owner receipt per transition (LB-10-D10-8), and the counsel policy values.
- **Migration order (expand/contract)**: (1) add new tables with RLS and indexes (expand); (2) deploy code that writes only new tables; (3) leave legacy `counseling_sessions` and `welfare_records` untouched and unreferenced by release routes; (4) after a retention decision, a separate reviewed migration may archive them. Every migration is reversible or has a documented restore path.
- **Data import from existing systems**: none automatic. Legacy prototype rows are not migrated into the new partitions because their provenance and purpose are unknown; any import is a separate owner-approved task with counsel review.
- **Flag and kill switch**: per-operation profile flag plus the platform emergency disable path (`BP-RELEASE-RECOVERY-001`); disabling stops new effects and keeps existing records and audit history.
- **Rollback**: roll back the artifact to the prior profile-compatible set; new tables stay (additive); no data is deleted by rollback.

---

## Dependencies, Risks & Open Questions

**Upstream/downstream**: depends on [Feature 14](feature-14-domain-persistence.md) (schema, RLS, civil dates), [Feature 15](feature-15-durable-process.md) (audit atomicity, durable jobs, idempotency), capability issuance in [Feature 30](feature-30-principal-capabilities.md); informs [Feature 7 — clinical](feature-07-clinical.md) and [Feature 6 — boarding](feature-06-boarding.md) for shared confidential-welfare rules.

| Risk | Mitigation |
|------|------------|
| Prototype role arrays leak into the new design | Static check forbids `COUNSELING_ROLES` imports in new code. |
| Jurisdiction-specific duties (mandatory reporting) are unknown | Policy-version inputs; dependent operations stay disabled until counsel supplies values. |
| Referral free text contains clinical detail | UI help, length limit, encryption, exclusion from logs and search. |
| Over-collection through referral category codes | Closed code list approved with the policy version. |

| Open question | Owner | Due |
|---------------|-------|-----|
| Which confidentiality exceptions and mandatory-reporting duties apply in the first school's jurisdiction? | Counsel via owner (LB-08) | before any counseling profile; matrix target 2026-11-13 |
| Who is the accountable professional owner for case work (a named human)? OWNER-DOC-001-Q1 is already decided but names only the accountable *product* owner, so this question has no decision id yet | Product owner, through the profile row that adds counseling (decision id to be assigned there) | before activation |
| Is a school-level counselor role needed at all in the first specialist profile? | Product owner | profile planning after V1 |
| Retention and legal-hold periods for notes and safeguarding evidence | Counsel and school | with the matrix |
| OPEN: per-tenant (or per-school) encryption key separation for counseling content. `EncryptionService` derives one platform key from `ENCRYPTION_KEY`; key separation, rotation and crypto-shredding on tenant exit need an ADR. Recommended default: platform key now with an `encryption_key_version` column on every encrypted table so a later per-tenant envelope key can re-encrypt in place; no counseling profile activates before the ADR decides | Security owner (ADR, with OPS-KEYS-001) | before any counseling profile |
| OPEN: retention of operational logs and denial audit facts that reference counseling operations (they carry no content, but carry tenant/school ids). Recommended default: follow the platform audit retention, never shorter than the case retention the counsel matrix sets | Counsel and security owner (LB-08) | with the matrix |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-10-2** (OWNER-ONLY). Who is the accountable professional owner for counseling case work, and for employment workflows (10, 16)? **Decided value:** Not decided here: the owner names a qualified human through the profile row that first adds counseling or HR (decision ids assigned there). No counseling or HR profile activates without that named person. Stays open, owner-only.
- **O-10-3** (DECIDED). Is a school-level counselor role needed in the first specialist profile? **Decided value:** Deferred to the specialist profile planning after release 1; no counseling role or capability exists in release 1.
- **O-10-4** (DECIDED). Per-tenant encryption key separation for restricted content (counseling 10, staff case bodies 16, alumni contact partition 50). **Decided value:** Now: the platform envelope with key ids (feature 80 step 2) and an encryption_key_version column on every encrypted table, decrypt only inside the capability-checked service path, never in logs or exports. Before any counseling, HR-case or alumni profile activates, an ADR with OPS-KEYS-001 decides tenant-scoped data keys and crypto-shredding on tenant exit; tables re-encrypt in place. ENCRYPTION_KEY itself is not rotated until a re-encryption procedure exists (OPS-KEYS-001-CUSTODY).
- **O-10-5** (PROVISIONAL, 2026-12-29; the owner or CTO decides). Which counseling capabilities may a school administrator grant by name? **Default taken:** the ten rows of the `addendum-counseling` section of `OWNER-GRANT-001-PROVISIONAL-20261223.md` (table head `a43d35e025`, dev only), bound as the FR-007 named grant binding states. The other eleven counseling ids have no row and stay refused. Still open: O-10-3 says release 1 has no counseling role or capability, and no counseling operation is enabled; `case.open` and `case.reassign` have no row, so no product route creates the case assignment the assignment-bound ids also need. `safeguarding.counselling.read` is a feature 24 capability and is not read as any counseling id.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Test pyramid for this feature. Every acceptance criterion has at least one executable anchor (see Test Coverage Map and `features/anchors/BPA-COUNSELING.json`); an anchor is re-pointed to an existing test only when that test is shown to prove the criterion.

| Layer | What is proven here | Where | Canonical check |
|-------|--------------------|-------|-----------------|
| Unit | D2 helper validates the non-activating counseling policy-input schema (lawful bases, retention rules, reporting duties) and the capability/partition catalogue; DTO specs for referral, note, plan, disclosure and hold bodies; pure projection function tests (referrer status allowlist). | D2 policy-helper spec; DTO specs; pure helpers | `pnpm --filter backend test -- <file>` |
| Integration (real PostgreSQL) | Real-PostgreSQL cases: unique referral `intent_id`; append-only note versions (UPDATE/DELETE refused); `decided_by <> requested_by` on disclosures when the policy version requires it; hold release blocked while `legal_hold`; RLS policies under a non-bypass role; transactional rollback of business+audit+idempotency rows. | D3 service specs plus the Docker-backed canonical run | `node scripts/canonical-backend-verification.mjs run` |
| Contract (OpenAPI / generated clients) | Every new or changed operation appears in `backend/openapi.json`; the TypeScript and Dart projections regenerate with no unexplained diff; a DTO change without regeneration fails. | `backend/openapi.json`, `packages/shared`, `packages/dart-sdk` | `npm run swagger:export` and the `openapi-freshness` CI gate |
| End-to-end (Playwright) | No Playwright journey in the first profile (operations disabled and absent). When enabled: teacher referral and status view; counsellor note amend; administrator denied on case URL; disclosure rejected without lawful basis. | `apps/portal/e2e` (only when the operation is enabled in a profile) | `pnpm --filter @brightpath/portal exec playwright test --project=chromium <spec>` |
| Device (Flutter integration) | Not applicable: no native screen and no offline portion; recorded as `NOT_APPLICABLE` with the reason. | `apps/flutter/integration_test` | `cd apps/flutter && flutter test integration_test` |
| Load / performance | k6: 50 concurrent replays of one referral intent; 100 concurrent note reads by assigned professionals; p95 per Non-Functional section, frozen after LB-24 measurement. | k6 scripts under `k6/` or `load-tests/` | `k6 run <script>`; thresholds frozen from LB-24 measurement |
| Security (authz, IDOR, isolation negatives) | Referrer cannot reach note/plan/evidence/risk by any path (id, list, search, export, audit); foreign tenant/sibling school ids return `404`; legacy role holder without assignment denied; log/metric scan for note text; static check that counseling code imports no attendance/grade/health/finance reader. | D5 acceptance spec plus D3/D4 negative cases | canonical backend run; pentest profile on a non-production target only |

**Coverage and mutation expectations**

- Mutation targets: remove the case-assignment predicate; widen the referrer projection by one field; allow note UPDATE; drop the four-element disclosure check; let hold release ignore `legal_hold`; add a derived risk label. Each must fail a named anchor.
- Coverage: touched files meet 99/99/99/81 with explicit branch coverage of each denial path.
- Every authorization predicate (tenant, school, resource, relationship, capability) has a negative test that fails when the predicate is removed; a superset test never clears an adverse module on its own.
- Every status-code and error-code branch named in API Requirements has a test; error codes are registered in `ErrorCode` before use.

**Gates that must pass before the feature is reported done**

1. `docker info` shows a live daemon (a dead daemon makes the backend run exit 0 with an empty log); then `node scripts/canonical-backend-verification.mjs run` followed immediately by `... check`. Coverage gate 99/99/99/81 (lines/statements/functions/branches).
2. `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only, so unit tests do not catch deploy-build type errors) and the structural gates (god-file caps: service <= 200 lines, controller <= 150, portal src <= 300, Flutter lib <= 200).
3. OpenAPI freshness: `cd backend && npm run swagger:export`, then regenerate the TypeScript and Dart projections through the pinned scripts and review the whole diff (CI gate `openapi-freshness`).
4. Semgrep invariants ratchet: `bash scripts/semgrep-invariants-ratchet.sh` (finding count may not exceed `.semgrep-baseline`).
5. Portal (when a portal file changes): `pnpm --filter @brightpath/portal test` and the type check of every touched portal file.
6. Specification contract: `python3 -B features/check_specs.py <repo-root> BPA-COUNSELING` exits 0.
7. Mutation proof recorded per guard (revert the guard, watch the anchor fail, restore, watch it pass) and the round entry in `scripts/masterpiece/state.json` carries the `spec_clauses` the feature satisfies.

---

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-----------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| Create referral | Forged referrer id: identity from principal | Altering category after submit: new status event only | Teacher denies referring: audit fact with intent id | Reason text leaks: encrypted, excluded from logs | Referral flood: 20/min/principal | Teacher reads case: projection allowlist |
| Append / read note | Impersonating counsellor: capability + assignment | Edit history: append-only | Disputed authorship: author + version in audit | Admin reads note: denied | Large notes: 20k char limit | Role-label read: capability required |
| Share / revoke support action | Spoofed recipient: recipient bound to consent ref | Action text copied from note: DTO forbids case fields | Disputed share: audit | Case detail leak: recipient projection | Queue of stale shares: job rechecks | Teacher escalates to case view: separate capability |
| Disclosure and safeguarding hold | Fake authorizer: dedicated disclose capability, plus requester/authorizer separation where the policy version requires it | Editing decided disclosure: immutable | Denied/approved dispute: decision record | Over-broad fields: exact allowlist | Hold-release spam: rate limit | Emergency label bypass: label has no effect |

**OWASP mapping**

- ASVS V4 access control (V4.1 least privilege, V4.2 operation-level), V8 data protection, V7 logging without sensitive data, V13 API.
- API Top 10 2023: API1 BOLA (case/note ids), API3 property-level authorization (referrer projection), API5 function-level authorization (capability per operation), API6 sensitive business flows (disclosure).

**SAST / DAST / Semgrep**

- Semgrep: tenant/school-predicate rule applies to every new query; add a rule forbidding imports of attendance, grade, health or finance readers inside the counseling module (ratcheted).
- Pentest profile against a non-production target before any enablement (IDOR and projection leaks).

**Secrets, dependencies and release integrity**

- No secret in code, tests, fixtures, logs or OpenAPI examples; test identities are isolated fixtures (INV-SEC rules). Keys and tokens live only in the matching secret store and rotate on the OPS-KEYS-001 cadence; this feature adds no new secret class unless stated in the feature-specific bullets above.
- No new runtime dependency is expected. If one is proposed it needs a recorded licence check, maintenance status, CVE review against the CVE policy, an exact pinned lockfile entry, and an SBOM line (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`); the portal uses MUI only (no Tailwind), and no WebView or desktop Flutter target is added.
- SBOM and signed release: the change ships inside the exact artifact set bound by the release manifest (ADR-007); it adds no unsigned artifact, and a disabled operation is absent from the artifact (LB-06-F15).
- Least privilege: backend `service_role` is used only through tenant/school/resource-scoped queries; any new database role or grant is listed in the migration and reviewed; browser code receives no provider token (ADR-005).

---

## Code Quality & Consistency

**Layering**: controller (thin; DTO validation by class-validator, capability guard, idempotency interceptor, throttler) -> service (business rules, explicit tenant+school+resource predicates, transaction) -> helper (pure or query helpers, uncapped files named `*-helper.ts` / `*.helper.ts` / `*-guard.ts`). Errors are thrown as `DomainException` with a registered `ErrorCode` (DOMAIN.CATEGORY.SPECIFIC) and rendered through the shared exception filter; no ad-hoc error shapes.

**Reuse (do not re-implement)**

- `common/organization-scope.helper.ts` for leaf scope; `common/interceptors/idempotency.interceptor.ts`; `common/guards/app-throttler.guard.ts`; `common/guards/release-admission.guard.ts`.
- `common/errors` (`DomainException`, `ErrorCode`) and the shared exception filter.
- `common/encryption.service.ts` and `common/pii-mask.util.ts`.
- `AuditService` (atomic with the write per Feature 15). The existing `counseling.access.ts` audit helper is the pattern for access-logging but its role array is not reused.

**Conventions**

- Names follow the sibling modules; files stay under the god-file caps (extract rather than grow); generated files (`apps/portal/src/integrations/supabase/*`, `supabase/config.toml`, generated OpenAPI clients) are never hand-edited.
- Migrations: `YYYYMMDDHHMMSS_description.sql`, RLS on, `tenant_id` on tenant-scoped tables; no schema change outside `supabase/migrations/`.
- Web uses MUI v7 with `sx` or `styled()` only; Flutter (if ever added) uses Material 3/Cupertino; no cross-surface code sharing beyond generated contracts.
- Counseling services must stay under 200 lines: split note, plan, disclosure and hold into separate services with `-helper.ts` extractions (the prototype `counseling-sessions.service.ts` family shows the existing split style).

**Consistency with sibling features**

- Same append-only version and assignment-predicate pattern as [Feature 16 — Employment Protected Decisions](feature-16-employment-protected-decisions.md).
- Same department-family admission rules as [Feature 13](feature-13-department-policy.md) and evidence gate as [Feature 12](feature-12-department-acceptance.md).

---

## UX Content, Design System & Accessibility

Counseling screens are used by teachers who want to help without knowing case detail, and by professionals who must be sure the right people see the right things. The interface must never display case content to a referrer, and must make the privacy boundary visible and boring.

**Design system and information architecture**

- Navigation: `Counseling > Refer a learner` and `My referrals` for teachers; `Counseling > Cases` only for professionals with an assignment; no item otherwise.
- Components: MUI `Tabs` for case partitions, `Chip` for status (text + icon), `Dialog` for disclosure with a required-field list, `Alert` for policy reasons; tokens from the shared MUI theme.
- Patterns: status-only lists for referrers; version history list for notes; confirm dialogs restate what will be shared and with whom.

**Copy and microcopy** (plain language; every error says what happened and what to do next; never blames the user)

| Situation | Copy |
|-----------|------|
| Referral form help | "Tell us only what a counsellor needs to start. Do not write medical or private family details here." |
| Referral sent | "Referral sent. You will see its status here. Counsellors do not share case details with referrers." |
| Disclosure rejected | "This disclosure was not approved: a lawful basis is required. The case stays private." |
| Offline | "You are offline. Nothing was saved. Reconnect and try again." |
| Denied | "You do not have access to this page." |
| Stale note | "This note changed while you were editing. Review the latest version, then add your change." |

**Localisation, responsive and low-bandwidth**

- English is the only enabled UI language in the first profile (OWNER-UX-001); strings live in translation keys so that additional locales (including right-to-left Arabic with mirrored layout, Ethiopic and Latin font coverage, plural/number/date formats) are added only with human review (BLUEPRINT.md 12.3). Text expansion of 40% must not clip.
- Responsive from a 360 px phone width to desktop; route-level code splitting; no image or font beyond the shell; list views paginate at 25; the service worker is off for the first profile so no content is cached on the device.

**WCAG 2.2 AA verification** (how each is tested)

| Check | How |
|-------|-----|
| Keyboard operability and visible focus | Vitest + Testing Library keyboard walk; Playwright tab order when e2e exists |
| Screen reader names, roles, live regions | axe checks in Vitest; manual NVDA and TalkBack pass on the main flow |
| Contrast and non-color meaning | token contrast table check; status always has text or icon |
| Touch targets >= 48 x 48 CSS px (UX_SPEC section 7; WCAG 2.2 SC 2.5.8 floor of 24 px only as a recorded exception) | component spec assertion; manual check on the selected low-end Android phone |
| Text scaling to 200% and reflow at 320 px | Playwright viewport tests |
| Error identification and recovery | scenario tests assert message text and focus placement |

---

## Compliance & Data Governance

- **Data classes and minimisation**: learner counseling content (minor, special-category-adjacent), referral minimum fields, consent references, disclosure records, safeguarding evidence. No attendance, grade, health or finance values are copied in; risk labels are never derived.
- **Lawful basis and consent**: basis for counseling processing, confidentiality exceptions and mandatory-reporting duties are jurisdiction-specific counsel deliverables (LB-08 legal matrix); consent references for support-plan sharing are explicit and revocable. No default basis is invented.
- **Retention and deletion**: per approved `counseling_policy_versions`; safeguarding holds follow their own retention authority and legal hold; deletion respects tombstone rules (LB-06-F12).
- **Subject access and export**: access by a learner or guardian is not in scope (no such actors in the first profile); any future access request flows through `BP-RIGHTS-ACCESS-001` and counsel guidance (`docs/legal/CHILD_DATA_GUIDANCE.md`).
- **Cross-border transfer**: stored only in the regions selected by the LB-08 transfer analysis; no case text to any model or analytics provider.
- **Processor obligations**: Supabase and Vercel under the data-processing addendum; no new subprocessor.
- **Audit trail**: events listed under Security, atomic with the write; audit read is restricted and separately audited.
- **Links**: LB-08, LB-08-RIGHTS-INCIDENT, LB-06-F12. OWNER-DOC-001-Q1 names the accountable product owner only; the accountable counseling professional is a separate, still-open appointment.

---

## Documentation & Support

Updated in the same change set (a feature is not done while any item is stale):

- `docs/architecture/RBAC.md`: counseling capabilities and assignment predicate.
- `docs/architecture/ROUTE_CLASSIFICATION.md`: counseling routes classified portal-only and unreleased.
- `docs/admin-guide.md`: counsellor and referrer guides in plain language once an operation is admitted.
- `docs/incident-response.md`: wrong-recipient disclosure and suspected unauthorized read runbooks.
- Training note for referrers: what to write, what you will and will not see.
- `backend/openapi.json` and the Swagger summaries/descriptions for every operation; error codes listed per operation.
- Release notes entry that states the profile status truthfully (disabled/absent versus enabled) and never claims capability the profile does not enable.

---

## Blueprint Reconciliation

BLUEPRINT.md chapter 5 lists eight department families as discovery inputs only; `BP-DEPT-COUNSEL-001` names its gate (professional ownership, confidentiality exceptions, mandatory reporting, emergency and retention policy). Section 5.2 fixes the counseling safety boundary and 5.3 requires adverse-case evidence before activation. PRODUCT_SPEC converts that into six requirement rows (disposition `APPROVED_REQUIREMENT` is a preparer label; `canonical_blueprint_admission` is false and the reconciliation `independent_review` is still null, so nothing here is approved).

### BLUEPRINT.md spans behind this feature

| Candidate | Requirements | BLUEPRINT.md lines and heading | Reviewed outcome |
|-----------|--------------|--------------------------------|------------------|
| `BP-CAND-0162` | `BP-COUNSEL-CASE-NOTE-001`, `BP-COUNSEL-CASE-PRIVACY-001`, `BP-COUNSEL-DISCLOSE-001`, `BP-COUNSEL-REFERRAL-001` … | L1419 (5. Candidate Department Outcomes); L1456-1459 (5.2 Family-specific safety boundaries) | Counseling referral reveals minimum status while professional notes remain confidential. |

### Contradictions and their resolution

| # | BLUEPRINT.md / prototype says | PRODUCT_SPEC / owner decision / profile says | Resolution |
|---|-------------------------------|-----------------------------------------------|------------|
| C1 | Prototype `COUNSELING_ROLES = [ADMIN, COUNSELOR, PRINCIPAL, SENIOR_MASTER]` gates every counseling route (`backend/src/counseling/counseling.access.ts`). | `BP-COUNSEL-CASE-NOTE-AC-001`: ordinary administrators cannot read the note; BLUEPRINT.md 5: "a familiar department or job title never creates authority". | Resolved by this spec: capability plus assignment replaces role arrays (FR-007). Legacy routes stay unreleased. |
| C2 | BLUEPRINT.md chapter 5: families are "discovery inputs only"; no accepted atomic requirement. | PRODUCT_SPEC lists six counseling rows as `APPROVED_REQUIREMENT`. | OPEN until the independent reconciliation review lands (`BLUEPRINT_RECONCILIATION.json` `independent_review` null; owner decision LB-06 subset review). The spec stays Draft. |
| C3 | BLUEPRINT.md 5.1 requires an approved versioned contract with mandatory-reporting, confidentiality-exception and retention values. | The values are jurisdiction policy; none exists. LB-08 engages counsel for the school's jurisdiction. | OPEN, owner decision LB-08 and a later counseling profile. This spec keeps lawful-basis and retention as policy-version inputs; no default is invented. |
| C4 | Prototype `counseling_sessions.notes` is one text column with a `confidential` boolean; `welfare_records.reported_by` is a free string. | BLUEPRINT.md 5.2: referral minimums, notes, safeguarding evidence and disclosure are separate partitions. | Resolved: new partitioned tables (Data Model Requirements); prototype tables are not extended and are excluded from any release artifact. |
| C5 | Prototype read endpoints `/counseling/statistics` and `/counseling/students/:id/history` aggregate sessions. | BLUEPRINT.md 5.2 and `BP-COUNSEL-CASE-PRIVACY-AC-001`: no hidden risk score from academic/health/money data. | Resolved: not carried forward; aggregates, if ever needed, are a separate operation with its own AC. |
| C6 | FIRST_SCHOOL_PORTAL_V1 section 2 lists counsellors as "No" and `LB-04` makes the cohort staff-only without specialists. | This feature specifies counseling workflows. | Resolved by scope: Release Status is "disabled and absent" (LB-06-F15); no V1 claim is made. |
| C7 | The declared D3 to D5 write paths list only existing prototype counseling files (controllers, services, helpers, DTOs and their specs) plus the new D2/D5 specs and one portal test; none lists `supabase/migrations`, `backend/prisma/schema.prisma`, `backend/openapi.json`, `packages/*` or new referral, disclosure and hold service files, yet this spec requires partitioned tables, models, DTOs and regenerated clients. | The task catalogue is the graph's authority; D1 cannot rewrite it. | OPEN: write-path reconciliation by the engineering lead (same mechanism as [Feature 15](feature-15-durable-process.md) C1) before D3 starts. Until then each anchor sits in the nearest declared prototype file (for example `counseling.access.spec.ts`), which is placement and not evidence that the prototype satisfies the criterion. |

---

## Acceptance Criteria (Gherkin)

**Background** (applies to every scenario below)

*   **Given** tenant A with a standalone school S1, and tenant B with a group root and two sibling leaf schools S2 and S3, exist for isolation tests (ADR-006)
*   **And** a teacher T (class teacher of learner L in S1), a counsellor C assigned to case K, an administrator M with legacy ADMIN role but no case capability, and a disclosure authorizer D are authenticated
*   **And** the counseling operations are enabled for the test profile and the active counseling policy version lists the lawful bases used by the scenarios
*   **And** every protected mutation writes its audit fact in the same transaction

### US-10.1 — Refer a learner with minimum data and see status only

#### Scenario: BP-COUNSEL-CASE-PRIVACY-AC-001: A referrer may create a minimum referral and see permitted status
*   **Covers:** `BP-COUNSEL-CASE-PRIVACY-001` / `BP-COUNSEL-CASE-PRIVACY-AC-001`
*   **Given** referral minimums, notes, safeguarding evidence and disclosure are separate partitions and teacher T has created a minimum referral for learner L
*   **When** teacher T lists her referrals and requests case K's notes, a risk indicator and a case summary, and an emergency disclosure is attempted without the separate disclosure purpose
*   **Then** a referrer may create a minimum referral and see permitted status but cannot read counseling notes or infer a risk score from grades/finance/health
*   **And** emergency disclosure requires separately authorized purpose

#### Scenario: BP-COUNSEL-REFERRAL-AC-001: A teacher referral cannot reveal professional notes or unrelated
*   **Covers:** `BP-COUNSEL-REFERRAL-001` / `BP-COUNSEL-REFERRAL-AC-001`
*   **Given** teacher T submits a referral for learner L with an `intent_id`
*   **When** teacher T submits the same referral twice with one `intent_id` and reads the returned projection while learner L's attendance and grades trend downward
*   **Then** a teacher referral cannot reveal professional notes or unrelated health/finance data
*   **And** duplicate submission yields one referral and false-risk classifications never arise from attendance or grades

---

### US-10.2 — Keep a confidential professional case note with preserved amendments

#### Scenario: BP-COUNSEL-CASE-NOTE-AC-001: Referrers and ordinary administrators cannot read the note
*   **Covers:** `BP-COUNSEL-CASE-NOTE-001` / `BP-COUNSEL-CASE-NOTE-AC-001`
*   **Given** counsellor C holds an assignment to case K and administrator M and teacher T do not
*   **When** teacher T and administrator M each request note N of case K, counsellor C appends an amendment to N, and an unassigned professional requests the case
*   **Then** referrers and ordinary administrators cannot read the note
*   **And** amendments preserve the original version and authorized professionals see only assigned minimum case data

---

### US-10.3 — Share a support plan with recipient-specific boundaries

#### Scenario: BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case
*   **Covers:** `BP-COUNSEL-SUPPORT-PLAN-001` / `BP-COUNSEL-SUPPORT-PLAN-AC-001`
*   **Given** counsellor C has a support plan on case K with a teacher-visible action and recorded consent
*   **When** counsellor C shares one support action with teacher T, consent is then revoked (and in a second run T's assignment to learner L ends), and an authorized professional submits a safety action
*   **Then** a support action shared with a teacher excludes confidential case detail
*   **And** changed consent or case assignment removes the inappropriate view without suppressing necessary authorized safety action

---

### US-10.4 — Authorize one minimum counseling disclosure

#### Scenario: BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case
*   **Covers:** `BP-COUNSEL-DISCLOSE-001` / `BP-COUNSEL-DISCLOSE-AC-001`
*   **Given** a disclosure to an external recipient is requested for case K
*   **When** a disclosure labelled emergency is submitted with no lawful basis, and a second one is submitted with a stated reason, recipient, lawful basis and exact field list and is rejected by the authorizer
*   **Then** an emergency label alone cannot release a complete case
*   **And** reason, recipient, lawful basis and exact fields are recorded and a rejected disclosure leaves the case private

---

### US-10.5 — Preserve safeguarding evidence under its own purpose

#### Scenario: BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it
*   **Covers:** `BP-COUNSEL-SAFEGUARDING-EVIDENCE-001` / `BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001`
*   **Given** case K holds safeguarding evidence under a restricted hold and ordinary notes exist beside it
*   **When** counsellor C edits and attempts to delete ordinary note N while the hold exists, teacher T requests the held evidence, and the retention period elapses while a legal hold is active
*   **Then** ordinary note editing cannot destroy held evidence or expose it to a referrer
*   **And** access and expiry/legal hold follow the independently approved safeguarding contract

---

## Test Coverage Map

One row per ac_map entry of every graph task (6 entries x 5 tasks = 30 rows). Anchors are the machine-readable copy in `features/anchors/BPA-COUNSELING.json`. D1 rows are proven by the requirement-trace of this specification; D2 to D5 rows name the Jest or Vitest case that the owning task authors in its declared file. Each name is a target title: the case is added to the existing declared spec (or to a listed new file) and was not matched against titles already in the live repository, so placement in a prototype spec is not evidence that the prototype satisfies the criterion; if the owning task finds an existing test that already proves the criterion it re-titles or re-points to it. New files: `backend/src/common/graph-counseling-policy-helper.spec.ts`, `apps/portal/src/pages/counseling/CounselingDashboard.test.tsx`, `backend/src/common/graph-counseling-acceptance.spec.ts`. A `VITEST-CASE` anchor (D4) proves only the visible projection of its criterion (what the screen shows, hides, disables and denies); the server-side clauses of the same criterion are proven by that criterion's D3 and D5 `JEST-CASE` anchors, and the criterion is VERIFIED only when all of its anchors pass.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| BP-COUNSEL-CASE-NOTE-AC-001: Referrers and ordinary administrators cannot read the note | PRODUCT-D1-BPA-COUNSELING | `BP-COUNSEL-CASE-NOTE-001` | `BP-COUNSEL-CASE-NOTE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COUNSEL-CASE-PRIVACY-AC-001: A referrer may create a minimum referral and see permitted status | PRODUCT-D1-BPA-COUNSELING | `BP-COUNSEL-CASE-PRIVACY-001` | `BP-COUNSEL-CASE-PRIVACY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case | PRODUCT-D1-BPA-COUNSELING | `BP-COUNSEL-DISCLOSE-001` | `BP-COUNSEL-DISCLOSE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COUNSEL-REFERRAL-AC-001: A teacher referral cannot reveal professional notes or unrelated | PRODUCT-D1-BPA-COUNSELING | `BP-COUNSEL-REFERRAL-001` | `BP-COUNSEL-REFERRAL-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it | PRODUCT-D1-BPA-COUNSELING | `BP-COUNSEL-SAFEGUARDING-EVIDENCE-001` | `BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case | PRODUCT-D1-BPA-COUNSELING | `BP-COUNSEL-SUPPORT-PLAN-001` | `BP-COUNSEL-SUPPORT-PLAN-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COUNSEL-CASE-NOTE-AC-001: Referrers and ordinary administrators cannot read the note | PRODUCT-D2-BPA-COUNSELING | `BP-COUNSEL-CASE-NOTE-001` | `BP-COUNSEL-CASE-NOTE-AC-001` | `JEST-CASE backend/src/common/graph-counseling-policy-helper.spec.ts::graph counseling policy helper BP-COUNSEL-CASE-NOTE-AC-001: Referrers and ordinary administrators cannot read the note` |
| BP-COUNSEL-CASE-PRIVACY-AC-001: A referrer may create a minimum referral and see permitted status | PRODUCT-D2-BPA-COUNSELING | `BP-COUNSEL-CASE-PRIVACY-001` | `BP-COUNSEL-CASE-PRIVACY-AC-001` | `JEST-CASE backend/src/common/graph-counseling-policy-helper.spec.ts::graph counseling policy helper BP-COUNSEL-CASE-PRIVACY-AC-001: A referrer may create a minimum referral and see permitted status` |
| BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case | PRODUCT-D2-BPA-COUNSELING | `BP-COUNSEL-DISCLOSE-001` | `BP-COUNSEL-DISCLOSE-AC-001` | `JEST-CASE backend/src/common/graph-counseling-policy-helper.spec.ts::graph counseling policy helper BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case` |
| BP-COUNSEL-REFERRAL-AC-001: A teacher referral cannot reveal professional notes or unrelated | PRODUCT-D2-BPA-COUNSELING | `BP-COUNSEL-REFERRAL-001` | `BP-COUNSEL-REFERRAL-AC-001` | `JEST-CASE backend/src/common/graph-counseling-policy-helper.spec.ts::graph counseling policy helper BP-COUNSEL-REFERRAL-AC-001: A teacher referral cannot reveal professional notes or unrelated` |
| BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it | PRODUCT-D2-BPA-COUNSELING | `BP-COUNSEL-SAFEGUARDING-EVIDENCE-001` | `BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001` | `JEST-CASE backend/src/common/graph-counseling-policy-helper.spec.ts::graph counseling policy helper BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it` |
| BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case | PRODUCT-D2-BPA-COUNSELING | `BP-COUNSEL-SUPPORT-PLAN-001` | `BP-COUNSEL-SUPPORT-PLAN-AC-001` | `JEST-CASE backend/src/common/graph-counseling-policy-helper.spec.ts::graph counseling policy helper BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case` |
| BP-COUNSEL-CASE-NOTE-AC-001: Referrers and ordinary administrators cannot read the note | PRODUCT-D3-BPA-COUNSELING | `BP-COUNSEL-CASE-NOTE-001` | `BP-COUNSEL-CASE-NOTE-AC-001` | `JEST-CASE backend/src/counseling/counseling.access.spec.ts::counseling server primitives BP-COUNSEL-CASE-NOTE-AC-001: Referrers and ordinary administrators cannot read the note` |
| BP-COUNSEL-CASE-PRIVACY-AC-001: A referrer may create a minimum referral and see permitted status | PRODUCT-D3-BPA-COUNSELING | `BP-COUNSEL-CASE-PRIVACY-001` | `BP-COUNSEL-CASE-PRIVACY-AC-001` | `JEST-CASE backend/src/counseling/counseling.access.spec.ts::counseling server primitives BP-COUNSEL-CASE-PRIVACY-AC-001: A referrer may create a minimum referral and see permitted status` |
| BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case | PRODUCT-D3-BPA-COUNSELING | `BP-COUNSEL-DISCLOSE-001` | `BP-COUNSEL-DISCLOSE-AC-001` | `JEST-CASE backend/src/counseling/counseling.helpers.spec.ts::counseling server primitives BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case` |
| BP-COUNSEL-REFERRAL-AC-001: A teacher referral cannot reveal professional notes or unrelated | PRODUCT-D3-BPA-COUNSELING | `BP-COUNSEL-REFERRAL-001` | `BP-COUNSEL-REFERRAL-AC-001` | `JEST-CASE backend/src/counseling/welfare-records.service.spec.ts::counseling server primitives BP-COUNSEL-REFERRAL-AC-001: A teacher referral cannot reveal professional notes or unrelated` |
| BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it | PRODUCT-D3-BPA-COUNSELING | `BP-COUNSEL-SAFEGUARDING-EVIDENCE-001` | `BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001` | `JEST-CASE backend/src/counseling/counseling-sessions.w008.spec.ts::counseling server primitives BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it` |
| BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case | PRODUCT-D3-BPA-COUNSELING | `BP-COUNSEL-SUPPORT-PLAN-001` | `BP-COUNSEL-SUPPORT-PLAN-AC-001` | `JEST-CASE backend/src/counseling/counseling-session-actions.service.spec.ts::counseling server primitives BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case` |
| BP-COUNSEL-CASE-NOTE-AC-001: Referrers and ordinary administrators cannot read the note | PRODUCT-D4-BPA-COUNSELING | `BP-COUNSEL-CASE-NOTE-001` | `BP-COUNSEL-CASE-NOTE-AC-001` | `JEST-CASE backend/src/counseling/counseling.controller.spec.ts::counseling joined journey BP-COUNSEL-CASE-NOTE-AC-001: Referrers and ordinary administrators cannot read the note` |
| BP-COUNSEL-CASE-PRIVACY-AC-001: A referrer may create a minimum referral and see permitted status | PRODUCT-D4-BPA-COUNSELING | `BP-COUNSEL-CASE-PRIVACY-001` | `BP-COUNSEL-CASE-PRIVACY-AC-001` | `VITEST-CASE apps/portal/src/pages/counseling/CounselingDashboard.test.tsx::CounselingDashboard referral status projection BP-COUNSEL-CASE-PRIVACY-AC-001: A referrer may create a minimum referral and see permitted status` |
| BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case | PRODUCT-D4-BPA-COUNSELING | `BP-COUNSEL-DISCLOSE-001` | `BP-COUNSEL-DISCLOSE-AC-001` | `JEST-CASE backend/src/counseling/counseling.controller.spec.ts::counseling joined journey BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case` |
| BP-COUNSEL-REFERRAL-AC-001: A teacher referral cannot reveal professional notes or unrelated | PRODUCT-D4-BPA-COUNSELING | `BP-COUNSEL-REFERRAL-001` | `BP-COUNSEL-REFERRAL-AC-001` | `VITEST-CASE apps/portal/src/pages/counseling/CounselingDashboard.test.tsx::CounselingDashboard referral status projection BP-COUNSEL-REFERRAL-AC-001: A teacher referral cannot reveal professional notes or unrelated` |
| BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it | PRODUCT-D4-BPA-COUNSELING | `BP-COUNSEL-SAFEGUARDING-EVIDENCE-001` | `BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001` | `JEST-CASE backend/src/counseling/counseling.controller.spec.ts::counseling joined journey BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it` |
| BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case | PRODUCT-D4-BPA-COUNSELING | `BP-COUNSEL-SUPPORT-PLAN-001` | `BP-COUNSEL-SUPPORT-PLAN-AC-001` | `JEST-CASE backend/src/counseling/counseling-actions.controller.spec.ts::counseling joined journey BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case` |
| BP-COUNSEL-CASE-NOTE-AC-001: Referrers and ordinary administrators cannot read the note | PRODUCT-D5-BPA-COUNSELING | `BP-COUNSEL-CASE-NOTE-001` | `BP-COUNSEL-CASE-NOTE-AC-001` | `JEST-CASE backend/src/common/graph-counseling-acceptance.spec.ts::counseling acceptance BP-COUNSEL-CASE-NOTE-AC-001: Referrers and ordinary administrators cannot read the note` |
| BP-COUNSEL-CASE-PRIVACY-AC-001: A referrer may create a minimum referral and see permitted status | PRODUCT-D5-BPA-COUNSELING | `BP-COUNSEL-CASE-PRIVACY-001` | `BP-COUNSEL-CASE-PRIVACY-AC-001` | `JEST-CASE backend/src/common/graph-counseling-acceptance.spec.ts::counseling acceptance BP-COUNSEL-CASE-PRIVACY-AC-001: A referrer may create a minimum referral and see permitted status` |
| BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case | PRODUCT-D5-BPA-COUNSELING | `BP-COUNSEL-DISCLOSE-001` | `BP-COUNSEL-DISCLOSE-AC-001` | `JEST-CASE backend/src/common/graph-counseling-acceptance.spec.ts::counseling acceptance BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case` |
| BP-COUNSEL-REFERRAL-AC-001: A teacher referral cannot reveal professional notes or unrelated | PRODUCT-D5-BPA-COUNSELING | `BP-COUNSEL-REFERRAL-001` | `BP-COUNSEL-REFERRAL-AC-001` | `JEST-CASE backend/src/common/graph-counseling-acceptance.spec.ts::counseling acceptance BP-COUNSEL-REFERRAL-AC-001: A teacher referral cannot reveal professional notes or unrelated` |
| BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it | PRODUCT-D5-BPA-COUNSELING | `BP-COUNSEL-SAFEGUARDING-EVIDENCE-001` | `BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001` | `JEST-CASE backend/src/common/graph-counseling-acceptance.spec.ts::counseling acceptance BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it` |
| BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case | PRODUCT-D5-BPA-COUNSELING | `BP-COUNSEL-SUPPORT-PLAN-001` | `BP-COUNSEL-SUPPORT-PLAN-AC-001` | `JEST-CASE backend/src/common/graph-counseling-acceptance.spec.ts::counseling acceptance BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case` |

---

## Agent implementation request

Copy when asking Cursor or Claude Code to implement this feature (`@` this file):

```text
Implement Feature 10 from @features/feature-10-counseling.md on branch `feature/10-counseling`.

Work the graph tasks in order: PRODUCT-D2-BPA-COUNSELING (non-activating policy-input helper), D3 (server primitives), D4 (joined portal journey), D5 (acceptance and adverse cases). For each row of the Test Coverage Map and @features/anchors/BPA-COUNSELING.json, author or re-point the named test in its declared file; the new files are listed in the map.
Layer order: migrations (RLS, tenant_id, organization_id) -> Prisma models -> DTOs with class-validator and Swagger -> services with explicit tenant+school+assignment predicates -> controllers (capability guards, idempotency, rate limits) -> `pnpm --filter backend swagger:export` -> generated TypeScript and Dart projections -> portal (MUI) -> tests.
Do not extend `counseling_sessions` or `welfare_records`; do not authorize by role label; keep every counseling route unreleased until a profile enables it. Respect god-file caps (service <= 200 lines, controller <= 150, portal src <= 300).
Run the canonical backend verification (`node scripts/canonical-backend-verification.mjs run` then `check`) and prove each guard by mutation (revert, watch fail, restore, watch pass). Do not implement behavior not in this spec.
```

**Reference updates for this feature:** `docs/architecture/RBAC.md` (counseling capabilities), `docs/architecture/ROUTE_CLASSIFICATION.md` (counseling routes: unreleased), `backend/openapi.json`.

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-COUNSELING.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-COUNSELING`: `backend/src/counseling/counseling.helper.ts`, `backend/src/counseling/dto/counseling.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] a static check proves no counseling module imports an attendance, grade, health or finance reader
- [ ] legacy `/counseling/sessions`, `/counseling/welfare-records` and `/counseling/statistics` are absent from any release artifact OpenAPI
- [ ] counsel-supplied policy values are present (or the dependent operations remain disabled and documented as such)
- [ ] the OPEN write-path reconciliation recorded in Blueprint Reconciliation (C7) is closed by the engineering lead before D3 starts, or the affected anchors stay labelled as placement in declared files

---

## Out of Scope

- Clinical or medical records, medication and health screening (see [Feature 7 — BPA-CLINICAL](feature-07-clinical.md)).
- Boarding welfare and dormitory confidential-welfare policy (see [Feature 6 — BPA-BOARDING](feature-06-boarding.md)).
- Conduct and discipline due process (a separate family; do not reuse counseling partitions for sanctions).
- Learner or guardian self-referral and any guardian-facing counseling view (needs guardian identity and consent decisions, LB-08).
- Native (Flutter) counseling screens and any offline copy of case content.
- Mandatory-reporting automation to external authorities (human escalation only; values from counsel).
- Role, grant and delegation mechanics themselves (see [Feature 30 — BPA-PRINCIPAL-CAPABILITIES](feature-30-principal-capabilities.md)).
- Employment safeguarding reports about staff (see [Feature 16 — BPA-EMPLOYMENT-PROTECTED-DECISIONS](feature-16-employment-protected-decisions.md)).

---

## Release Status

| Row | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|-----|----------------------------------|-------|
| `BP-COUNSEL-CASE-PRIVACY-001`, `BP-COUNSEL-REFERRAL-001`, `BP-COUNSEL-CASE-NOTE-001`, `BP-COUNSEL-SUPPORT-PLAN-001`, `BP-COUNSEL-DISCLOSE-001`, `BP-COUNSEL-SAFEGUARDING-EVIDENCE-001` | **Disabled and absent** (not in list A, B or C; full-scope proposal rows) | Counsellors and specialists are out of the profile (section 2); operations are absent from the artifact per LB-06-F15. |
| Activation | Waiting on owner decisions | LB-08 (counsel: confidentiality exceptions, reporting, retention), a later specialist-staff profile, ADR-007 acceptance and the LB-06 subset review. |
| Post-launch | Full-scope target | Native counseling surfaces and guardian-facing status are separate later rows. |

**Activation blockers from the register (generated).** 6 of the 6 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature: **only for the scope the release profile enables**; every other row ends at `VERIFIED` or `FIXED-NOT-LIVE` with a named owner action, and nothing below manufactures approval, deployment or production evidence.

### 1. Specification integrity

**Evidence that this spec is the correct, current, complete-enough expression of the intended outcome** (read on 2026-10-09 from the working copy):

- Owner decisions: LB-04 (staff-only cohort without counsellors), LB-06-F15 (disabled rows absent from the artifact), LB-07-COMMS and LB-08 (counsel, legal matrix) were read; no decision enables counseling in the first profile.
- PRODUCT_SPEC rows `BP-COUNSEL-*` (six requirements, six acceptance criteria) and the register class `FULL_SCOPE_PROPOSAL_UNAPPROVED` were read.
- BLUEPRINT.md chapter 5 (5.1 shared contract, 5.2 counseling boundary, 5.3 evidence before activation; lines 1410 to 1491) and the reconciled candidate `BP-CAND-0162` with its two normative spans (BP-SPAN-0262, BP-SPAN-0274) were read.
- Observed implementation: `backend/src/counseling` (role-array gating, single `notes` column, legacy statistics), Prisma models `counseling_sessions` and `welfare_records`, and `apps/portal/src/pages/counseling/CounselingDashboard.tsx` were inspected as inventory only.
- Trace completeness: 6 PRODUCT_SPEC requirements, 6 acceptance criteria and 1 reviewed Blueprint candidate are all reachable from a story, a functional requirement, a Gherkin scenario and five anchor rows (the checker `features/check_specs.py` verifies ids, anchors and write-path membership).
- Status honesty: `canonical_blueprint_admission` is false for every requirement decision and `independent_review` is null in `BLUEPRINT_RECONCILIATION.json`, so this spec is `Draft`; it does not approve the requirements it traces.

**Falsifiers** (evidence that would prove this specification wrong, each with the action it triggers)

- If counsel states that referrers may lawfully see more than a status, FR-004 and the projection allowlist are wrong and return to specification.
- If a school's written policy requires administrators to read case notes, FR-001 conflicts with that policy; the conflict is an owner decision, not a code choice.
- If an observed teacher workflow shows referrers cannot act without knowing the reason category, the closed category-code list must be reconsidered with the owner.
- If the first specialist profile includes a counsellor who is not an assigned professional (for example a head of pastoral care), the assignment model is incomplete.
- Any contradiction row marked OPEN in Blueprint Reconciliation that is resolved against this text returns the work to the earliest affected phase (specification) before any anchor is made green.

### 2. Implementation conformance

Requirement to recovery chain (decision ids from `BLUEPRINT_REQUIREMENT_DECISIONS.json`; signals and recovery controls from the source scenarios in `PRODUCT_DEVELOPMENT_PLAN.md`):

| Requirement | ACs | Decision | Implementation boundary (D3/D4) | Independent evidence (D5 anchor file) | Production signal | Recovery control |
|-------------|-----|----------|----------------------------------|----------------------------------------|-------------------|------------------|
| `BP-COUNSEL-CASE-NOTE-001` | 1 | `DECISION::BP-COUNSEL-CASE-NOTE-001` | `backend/src/counseling/counseling.access.ts` | `backend/src/common/graph-counseling-acceptance.spec.ts` | confidential projection denial or case age | Restrict case access and use professional manual escalation |
| `BP-COUNSEL-CASE-PRIVACY-001` | 1 | `DECISION::BP-COUNSEL-CASE-PRIVACY-001` | `backend/src/counseling/counseling.access.ts` | `backend/src/common/graph-counseling-acceptance.spec.ts` | confidential projection denial or case age | Restrict case access and use professional manual escalation |
| `BP-COUNSEL-DISCLOSE-001` | 1 | `DECISION::BP-COUNSEL-DISCLOSE-001` | `backend/src/counseling/counseling.helpers.ts` | `backend/src/common/graph-counseling-acceptance.spec.ts` | confidential projection denial or case age | Restrict case access and use professional manual escalation |
| `BP-COUNSEL-REFERRAL-001` | 1 | `DECISION::BP-COUNSEL-REFERRAL-001` | `backend/src/counseling/welfare-records.service.ts` | `backend/src/common/graph-counseling-acceptance.spec.ts` | confidential projection denial or case age | Restrict case access and use professional manual escalation |
| `BP-COUNSEL-SAFEGUARDING-EVIDENCE-001` | 1 | `DECISION::BP-COUNSEL-SAFEGUARDING-EVIDENCE-001` | `backend/src/counseling/counseling-sessions.service.ts` | `backend/src/common/graph-counseling-acceptance.spec.ts` | confidential projection denial or case age | Restrict case access and use professional manual escalation |
| `BP-COUNSEL-SUPPORT-PLAN-001` | 1 | `DECISION::BP-COUNSEL-SUPPORT-PLAN-001` | `backend/src/counseling/counseling-session-actions.service.ts` | `backend/src/common/graph-counseling-acceptance.spec.ts` | confidential projection denial or case age | Restrict case access and use professional manual escalation |

**Detect, contain, reverse if wrong**

- **Detect**: `counseling_denied_total` and `counseling_access_without_assignment_total` (page on non-zero), audit-write failure rate, note version conflict rate.
- **Contain**: per-operation release-profile gate (operations absent from the artifact until admitted); platform emergency disable (`BP-RELEASE-RECOVERY-001`); revoking a capability or assignment takes effect on the next request and suppresses queued shares.
- **Reverse**: roll back to the prior compatible artifact; tables are additive; wrong disclosure is handled by revoking recipient access at the next boundary and recording non-recallable exposure honestly.
- Mutation proof per guard (revert, watch the anchor fail, restore, watch it pass) is recorded in the round entry of `scripts/masterpiece/state.json` with its `spec_clauses`; a superset check never clears an adverse module on its own.
- Convergence follows the workflow: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H: ledger integrity, a current Tier A receipt bound to H, and zero open critical-category hypotheses. Repeat counts and zero-finding sweeps are not stopping conditions; learning may change this contract only before the frozen zero anchor.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | All D2 to D5 tasks merged with their declared files; migrations applied to staging; OpenAPI and generated clients regenerated. |
| VERIFIED | All 30 anchors green on the exact tree through the canonical backend battery; mutation proofs recorded; negative tests for every projection and denial path. |
| CODE-CONVERGED | Frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H with no new finding in the counseling module. |
| RELEASE-READY | Counsel policy values present, accountable professional owner named, exact artifact, migration, configuration, recovery and security evidence ready, and a signed profile that lists the six operations. Not achievable under FIRST_SCHOOL_PORTAL_V1. |
| PRODUCTION-COMPLETE | Deployed under an enabling profile; referral and case-access journeys healthy through the observation window (OWNER-OPS-001-ONCALL); denial and case-age signals owned. Not applicable to the first profile. |

**Owned follow-ups (nothing is `FIXED-NOT-LIVE` without a named owner action)**

- Owner/counsel (LB-08): confidentiality exceptions, mandatory-reporting duties, retention and legal-hold periods for the first specialist profile.
- Product owner (through the future counseling profile row; OWNER-DOC-001-Q1 covers only the product owner): name the accountable professional owner for case work.
- Product owner: decide whether and when a counseling profile is added after FIRST_SCHOOL_PORTAL_V1; until then the status is `FIXED-NOT-LIVE`-equivalent only for the specification, and no counseling success path is claimed.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
