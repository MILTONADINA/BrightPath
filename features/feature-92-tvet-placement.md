# Feature: TVET Industry Placement (site and plan approval, attributable log attestations, reasoned outcomes, bounded offline evidence)

**Feature ID:** 92
**BrightPath feature:** BPB-TVET-PLACEMENT
**Branch pattern:** `feature/92-tvet-placement`
**Status:** Draft
**Created:** 2026-10-09
**Input:** A TVET institution places learners with industry sites only after current lawful-work, safety and safeguarding evidence, runs the placement as versioned conflict-checked transitions with attributable log attestations, and publishes a reasoned, appealable outcome that is never inferred from dates, timestamps or an example weighting.
**Graph tasks:** PRODUCT-D1-BPB-TVET-PLACEMENT (spec) · PRODUCT-D2..D5-BPB-TVET-PLACEMENT (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-57](feature-57-api-sync.md) `PRODUCT-D3-BPB-API-SYNC` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [feature-94](feature-94-workflow-contract.md) (transition contract, identifiers, typed errors); [feature-95](feature-95-workflow-files-offline-jobs.md) (leases and schedules for reminders/expiry); [feature-96](feature-96-workflow-identity-enrolment.md) (learner and staff identity); [feature-91](feature-91-tvet-competency.md) (competency evidence and award rules the outcome feeds); BPA-ACADEMIC-STRUCTURE (programme/accreditor versions), BPB-API-FILE-ISSUANCE (quarantined purpose-bound attachments), BPA-OFFLINE-RECOVERY and BPA-TYPED-OFFLINE (offline intent), BPB-RESEARCH-SUPERVISION (shared verification family 0624). Graph `requires` edge: [Feature 57 — API sync](feature-57-api-sync.md) (PRODUCT-D3-BPB-API-SYNC must be proved before this feature's D4/D5, because the offline log authoring uses its allowlisted generated operation records), plus GRAPH-SETUP and BLUEPRINT-SEMANTICS; the features above are informational inputs without a graph edge.
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0617-001` .. `BP-BLUEPRINT-0624-001` (including `BP-BLUEPRINT-0623-FRESH021-AC-002`, owner `BP-BLUEPRINT-0620-001`), `BP-FILE-ATTACH-001`, `BP-OFFLINE-INTENT-001`, `BP-OFFLINE-SEND-001`, `BP-OFFLINE-CONFLICT-001`, `BP-OFFLINE-REPAIR-001`; BLUEPRINT.md section 22 (TVET) lines 5690-5771 and section 17.8-17.9; FIRST_SCHOOL_PORTAL_V1 section 1 (TVET out of profile) and section 5 (no competency records); owner decisions OWNER-FILE-001, OWNER-UX-001, LB-04; ADR-006; `INV-VERIFY-013`.

---

## User Stories

### US-92.1: Approve sites and plans only against current evidence
**As a** TVET placement coordinator (institution)  
**I want to** propose a placement and see exactly which site or plan evidence is missing (lawful work status, health and safety, insurance, safeguarding, accessibility, effective supervision, data/IP/confidentiality, complaints and emergency contacts, conflict and exploitation controls)  
**So that** an unsafe or unlawful placement cannot start, and the exact authority gap is visible to everyone who must fix it

**Priority:** P1  
**Independent test:** Propose a placement whose site has no current insurance and whose plan lacks emergency contacts: approval and start are both blocked and each missing item is listed with the evidence that would clear it; a programme that does not require attachment never creates the requirement  
**Acceptance scenarios:** see ### US-92.1 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0617-AC-001`

### US-92.2: Record a conflict-checked, idempotent placement approval
**As a** authorized approver (configured authority, not the proposer)  
**I want to** record one reasoned approval bound to the exact base version and operation identity  
**So that** stale evidence or a conflicted approver is rejected and no workflow step ever writes "approved" directly

**Priority:** P1  
**Independent test:** Approve from a stale base version, then as the proposer, then retry a valid approval: the first two are refused with typed codes, the retry returns the same decision  
**Acceptance scenarios:** see ### US-92.2 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0618-AC-001`

### US-92.3: Begin a placement only after revalidating authority
**As a** placement coordinator and learner  
**I want to** the placement to start as an immutable transition bound to the approved duration, attendance and evidence obligations only if current authority still holds  
**So that** a site whose approval was revoked before the planned start cannot host a learner and the review is visible

**Priority:** P1  
**Independent test:** Revoke the site approval then reach the planned start date: the start transition is refused, the placement shows "under review", and no start effect exists  
**Acceptance scenarios:** see ### US-92.3 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0619-AC-001`

### US-92.4: Attributable, versioned log attestations
**As a** learner and site/institution supervisor  
**I want to** submit log entries at the approved frequency with minimum evidence and have each learner and supervisor attest the exact entry version  
**So that** a timestamped photo or an elapsed week is a claim to be attested, never proof that work occurred, and supervisor replacement or site suspension changes who may attest

**Priority:** P1  
**Independent test:** Submit a timestamped photo as the only evidence: it is stored as an attributable unverified claim; attestation requires the exact version; during an employer outage entries stay pending; replacing the supervisor stops old-authority attestations  
**Acceptance scenarios:** see ### US-92.4 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0620-AC-001`, `BP-BLUEPRINT-0623-FRESH021-AC-002`

### US-92.5: Assess through approved assessor roles and schemas
**As a** industry supervisor and institution assessor  
**I want to** record placement assessments in the schema the accreditor approved, with the independently required assessor roles  
**So that** a 0-100 supervisor score applied to an accreditor with different components is refused instead of silently averaged

**Priority:** P1  
**Independent test:** Submit a single 0-100 supervisor score to a programme whose accreditor requires three components and a second assessor: the schema refuses it and lists the required components and roles  
**Acceptance scenarios:** see ### US-92.5 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0621-AC-001`

### US-92.6: Publish a reasoned, appealable placement outcome
**As a** authorized outcome authority  
**I want to** record completion, incomplete, suspended or terminated with reason and evidence; never infer completion from the end date  
**So that** disputed evidence at the planned end date produces no automatic "completed" and no default grade, and only a published appealable result reaches the award/grade projection

**Priority:** P1  
**Independent test:** Let the planned end date pass with disputed log evidence: status stays under review, no 50/50 grade exists; record each of the four outcomes with reason and evidence and replay one: no second outcome is created  
**Acceptance scenarios:** see ### US-92.6 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0622-AC-001`

### US-92.7: Bounded offline evidence with unsafe-site and device-loss recovery
**As a** learner on a phone with poor connectivity and supervisors  
**I want to** author bounded log entries offline with stable identity and provenance, have supervisors sign the exact version later, and recover cleanly from supervisor change, unsafe site or lost device  
**So that** only exact-version authorized attestations count and permissible evidence survives, with truthful loss states where it cannot

**Priority:** P2  
**Independent test:** Author logs offline, change the supervisor, then sync: only attestations by the authorized supervisor of the exact entry version count; a lost device before sync is shown as an explicit loss, not as success  
**Acceptance scenarios:** see ### US-92.7 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0623-AC-001`

### US-92.8: Independent verification of custody, independence, revocation and recovery
**As a** verification engineer  
**I want to** the placement, competency and research families each verified with their own custody, independence, revocation and recovery cases  
**So that** no family borrows another's acceptance evidence and an employer outage, unsafe site, duplicate/disputed attestation or early exit can never create completion

**Priority:** P1  
**Independent test:** Run the placement adversarial set (outage, unsafe-site suspension, duplicate and disputed attestation, early exit, offline capacity, key interruption, device loss): none yields completion, and each routes to emergency, transfer, review or an explicit incomplete outcome  
**Acceptance scenarios:** see ### US-92.8 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0624-AC-001`

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0617-001`): A placement MUST be required only by the exact programme/accreditor version; where required, a site and a plan MUST each carry current evidence for: lawful work status, safeguarding, health and safety, insurance, accessibility, effective supervision, data/IP/confidentiality, complaints and emergency contacts, and conflict/exploitation controls.
- **FR-002** (`BP-BLUEPRINT-0617-001`): Each omitted evidence class MUST independently block approval and start, MUST identify the missing evidence and its owner, and MUST expire when its validity ends (an expired insurance record blocks as if absent); no site flag such as `is_active` or an MOU link substitutes for the evidence set.
- **FR-003** (`BP-BLUEPRINT-0618-001`): A placement approval MUST be one reasoned, versioned transition by a configured, conflict-checked authority (not the proposer, not a conflicted party), bound to the exact placement base version, site/plan evidence versions and operation identity; no code path MAY set `status = approved` directly.
- **FR-004** (`BP-BLUEPRINT-0618-001`): A retried approval MUST return the original decision; an approval from stale base evidence, a changed site/plan version, or a conflicted actor MUST be refused with a typed code and change nothing; the decision MUST be audited in the same transaction.
- **FR-005** (`BP-BLUEPRINT-0619-001`): Placement start MUST revalidate current authority (site approval, plan, supervisor, insurance and safeguarding evidence, learner eligibility) and then record an immutable start transition bound to the exact approved duration, attendance and evidence obligations; a revoked or expired approval MUST refuse the start and expose a review item.
- **FR-006** (`BP-BLUEPRINT-0619-001`): Duration, attendance and evidence obligations MUST come from the approved plan; the Blueprint's "three-to-six months" is a non-normative example and MUST NOT be a default, cap or fallback.
- **FR-007** (`BP-BLUEPRINT-0620-001`): The approved plan MUST define log-entry frequency and minimum evidence; each learner and site/institution supervisor attestation MUST be an attributable, immutable, versioned record bound to the exact entry version, signer authority at the time, server time, content digest and signature/attestation components.
- **FR-008** (`BP-BLUEPRINT-0620-001`): A timestamp, a photo or a count of days MUST be stored as a claim and MUST NOT mark work as verified or complete; attachments MUST use the quarantined, purpose-bound file contract and a wrong-purpose or quarantined attachment MUST NOT satisfy minimum evidence; a later correction MUST append a superseding entry and retain the prior attribution.
- **FR-009** (`BP-BLUEPRINT-0620-001`): During an employer outage entries and claims MUST stay pending and unverified; a disputed attestation MUST NOT become approved by timeout; replacing a supervisor or terminating/suspending a site MUST stop new attestations under the old authority, keep prior versions attributable, and route unsafe activity to explicit emergency or transfer recovery (`BP-BLUEPRINT-0623-FRESH021-AC-002`).
- **FR-010** (`BP-BLUEPRINT-0621-001`): Placement assessment MUST use the competency/evaluation schema and assessor roles approved for the programme/accreditor (components, scales, weights and required second assessment are data); a 0-100 score is an example only, and an institution-assessor visit or second assessment occurs only when the approved rule requires it.
- **FR-011** (`BP-BLUEPRINT-0621-001`): Each required assessor role MUST be independently authorized and recorded as an immutable component outcome; a submission that does not satisfy the configured schema or required independence MUST be refused with the missing components named; no hard-coded average of two scores MAY decide an outcome.
- **FR-012** (`BP-BLUEPRINT-0622-001`): A configured authority MUST record placement completion, incomplete, suspended or terminated as an idempotent, versioned transition with reason, evidence, operation id and base version; ending a date range MUST NOT assign `completed`; the exact approved rule derives the outcome and a 50/50 weighting is non-normative.
- **FR-013** (`BP-BLUEPRINT-0622-001`): Only a published, appealable result version MAY enter the separately governed award/grade projection; replay MUST NOT create another outcome; history MUST be immutable with supersession links.
- **FR-014** (`BP-BLUEPRINT-0623-001`): Authorized learners MAY create bounded offline/online entries with stable identity, device/sequence provenance and attachment quarantine; each supervisor sees only the placement and evidence needed for their purpose and signs the exact version; server time, content digest and signature/attestation are evidence components and a timestamp alone is not verification.
- **FR-015** (`BP-BLUEPRINT-0623-001`): Employer outage, changed supervisor, unsafe placement, disputed entry, duplicate sync, physical device loss and early termination MUST each have an explicit state and recovery (emergency, transfer, review, explicit incomplete or truthful loss); duplicate or out-of-order sync returns the same version or an explicit conflict, never duplicate work evidence (`BP-BLUEPRINT-0623-FRESH021-AC-001`).
- **FR-016** (`BP-BLUEPRINT-0624-001`): Verification MUST exercise TVET/placement cases (unassessed vs not-yet-competent semantics, rule/version change before decision, assessor independence, employer outage, unsafe-site suspension, duplicate/disputed attestation, early exit, offline capacity exhaustion, schema/key interruption, device loss) and MUST NOT borrow acceptance evidence from the research family or vice versa.
- **FR-017** (`BP-BLUEPRINT-0624-001`): Each case MUST define the authoritative result or denial, the observable signal, containment and the operator/user recovery; unsafe activity MUST be stopped and routed to emergency, transfer, review or an explicit incomplete outcome under current authority; no elapsed interval or external claim MAY create completion.
- **FR-018** (`BP-BLUEPRINT-0618-001`): A placement reporting record MUST be published only through the feature 91 FR-017 creator request and independent review (family `placement_records`), as an appended version that names one attachment placement of the same leaf school and one industry partner of the same tenant, or withdraws that placement from the report. It restates no date, status or score of the attachment; the learner concerned MUST NOT draft or decide it; a partner that contradicts the site partner already on the attachment, a foreign source or a stale base version MUST be refused; versions are never updated or deleted.
- **FR-019** (`BP-BLUEPRINT-0618-001`): The placements list MUST stay exactly as before for a school with no record version in force at the transaction time. For a school with one, it MUST list that school's in-force, not withdrawn records (the latest version effective by then, not a draft, rejected or future version) with dates and status read from the attachment, under the same tenant and school student scope, keyset paged at most 100, and MUST NOT also list that school's legacy rows; no legacy row is changed, mapped or imported. A partner that any record version names MUST NOT be deleted.
- **FR-020** (`BP-BLUEPRINT-0618-001`, PROVISIONAL, J085): drafting a placement record is the stored school capability `placement.record.draft` with a proven second factor, and no role label; publication stays with the school's named approver of family `placement_records`, never the drafter. Both act only at the acting school, and the live grant or nomination and the second factor MUST be read again in the writing transaction after the school lock, and before a stored answer is repeated. Only the newest draft of an attachment may be published, by the version the approver reviewed (409 `PRODUCER.VERSION.CONFLICT` otherwise). The evidence reference of a draft or a decision MUST name stored evidence of that attachment (a logbook item that is not rejected, or a plan evidence record), picked from a paged list and never typed. Industry partners are tenant records (FR-018); attachments and evidence are those of the acting school.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0617-001`, `BP-BLUEPRINT-0618-001`, `BP-BLUEPRINT-0619-001`, `BP-BLUEPRINT-0620-001`, `BP-BLUEPRINT-0621-001`, `BP-BLUEPRINT-0622-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0623-001`, `BP-BLUEPRINT-0624-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- TVET and placement are outside FIRST_SCHOOL_PORTAL_V1 (one primary/secondary day school; TVET out of profile; competency records not collected). All nine rows here are `FULL_SCOPE_PROPOSAL_UNAPPROVED`; this spec is the target contract for a later TVET release profile.
- The accreditor/programme rule versions (placement required or not, plan structure, minimum evidence, frequency, assessor roles and schemas, appeal policy) are versioned data supplied per institution by BPA-ACADEMIC-STRUCTURE; none is invented here. Examples in the Blueprint (three-to-six months, 0-100, 50/50) are non-normative.
- Evidence attachments use the quarantined, purpose-bound file lifecycle. OWNER-FILE-001 disables all `BP-FILE-*` rows in release 1, so until a files profile exists placements may use typed reference fields for evidence and photo attachments are unavailable.
- Safety-critical rows (unsafe site, safeguarding) stop dependent effects first and recover second; a human authority, not an automation, decides emergency transfer.
- The institution is one tenant with one or more leaf schools (ADR-006); every placement belongs to exactly one leaf school and programme version.

## Edge Cases

- Programme/accreditor version does not require attachment: no placement requirement, no blocking, and creating a placement is optional.
- Insurance expires the day before the planned start: start is refused; the approval stays recorded but not "current" (the evidence version is stale, the approval is not rewritten).
- Proposer is also the only available approver: refused for conflict; the approval waits for a configured alternate authority.
- Two approvers act concurrently on the same base version: one decision is recorded, the other receives the stale-version conflict.
- Learner submits two entries for the same day from phone and desktop: stable entry identity and sequence resolve to one version or an explicit conflict; the supervisor signs a specific version.
- Supervisor is replaced after the entry was authored offline but before it syncs: the old supervisor cannot attest; the new supervisor attests the exact version if authorized; prior attributions stay visible.
- Employer is unreachable for the whole reporting week: entries remain pending/unverified; the institution assessor may record an explicit incomplete or extension decision; no timeout approves anything.
- Site is terminated mid-placement: new attestations stop, the learner is routed to transfer or emergency recovery by a human authority, the outcome is `suspended` or `terminated` with reason, not `completed`.
- Appeal lodged against a published outcome: the award/grade projection reads the superseding version once published; the original stays immutable.
- Rule/version of the evaluation schema changes between assessment and decision: stale adjudication is refused; previous attempts are retained for reassessment or appeal.
- Learner drops out early (early exit): the outcome is `incomplete` or `terminated` with reason; hours observed so far are retained, not rounded up.
- Device storage full or key lost on a native device: entry is not claimed saved; truthful state shown; permissible evidence preserved or its loss declared.

## Success Criteria

- **SC-001**: For each of the nine acceptance criteria D2-D5 anchors pass; every PRODUCT_SPEC acceptance case is a named Gherkin scenario and a Test Coverage Map row.
- **SC-002**: No code path sets a placement to approved, ongoing or completed except through its named transition; a static check over the TVET module finds zero direct status writes outside the transition helper.
- **SC-003**: A 1,000-case randomized suite over (evidence omission x authority state x concurrency) never starts a placement with a blocking gap and never approves from a stale base.
- **SC-004**: Zero automatic completions: the suite with planned end dates in the past and disputed or missing evidence produces no `completed` outcome and no default grade.
- **SC-005**: Offline duplicate/out-of-order sync of the same entry yields exactly one version or an explicit conflict in 100% of the cases.

---

## Data Ownership & Isolation

Every placement, site-evidence record, log entry, attestation and outcome belongs to one tenant, one leaf school (ADR-006; a campus is a separate scope only where it has its own leaf organization) and one programme version. NestJS predicates tenant plus leaf-school plus resource on every query (Prisma bypasses RLS) and checks the actor's relationship (assigned instructor, supervisor of record, learner themself) rather than a role label (CLAUDE.md rules 8 and 10).

| Rule | Requirement |
|------|-------------|
| **Learner** | reads and authors only their own placement and entries; sees supervisor attestations of their entries; cannot approve, assess or publish. |
| **Institution placement coordinator / approver** | acts only within their leaf school and programme; conflict-checked (not the proposer, not a related party); delegation ceiling set by the grant. |
| **Industry supervisor (external)** | a scoped external principal limited to the placements and exact entry versions assigned to them; sees only the evidence needed for that purpose; authority ends when the assignment or site approval ends. |
| **Institution assessor / instructor** | assigned to the unit/placement; independence rule enforced (the assessor of record cannot also be the sole independent assessor of the same component). |
| **Cross-school access** | a placement id belonging to another leaf school or tenant answers the same generic not-found; wrong-school evidence references are refused at write. |
| **Platform operator** | no school-content capability; sees control-plane facts only. |
| **Denial logging** | authorization denials are logged without learner names, site identifiers or evidence payloads. |

## Key Entities

- **Placement (aggregate)**: learner, programme version, site, plan, supervisors, planned dates, state (`proposed|evidence_gap|approved|under_review|started|suspended|completed|incomplete|terminated`), version; transitions governed by the contract.
- **SiteApproval**: site-level approval with evidence set versions and validity windows; revocable; one current version per site and purpose.
- **SiteEvidenceItem**: typed evidence (lawful work, safeguarding, health and safety, insurance, accessibility, supervision, data/IP, complaints/emergency, conflict/exploitation): reference, issuer, validity window, version.
- **PlacementPlan (versioned)**: duration, attendance and evidence obligations, log frequency, minimum evidence, assessor roles, schema reference; derived from the programme/accreditor version.
- **PlacementApproval**: immutable decision: approver, base version, evidence versions, reason, operation id.
- **LogEntry / LogEntryVersion**: learner-authored entry with stable identity, device/sequence provenance, content digest, server time, claim status (`claimed|attested|disputed|superseded`).
- **Attestation**: immutable, signed/attributable statement by a learner or supervisor on an exact entry version with signer authority snapshot.
- **PlacementAssessment / ComponentOutcome**: immutable component outcomes by independently authorized assessors in the accreditor vocabulary.
- **PlacementOutcome**: published, appealable result version (completion, incomplete, suspended, terminated) with reason, evidence, supersession link.
- **RecoveryCase**: emergency, transfer or device-loss case with human owner, state and resolution.

---

## API Requirements

Existing TVET routes are listed with their target change; new names are proposed until LB-09 assigns `catalogue_operation_id`s. All DTOs are class-validator DTOs with Swagger decorators; lists are paged at most 100; every mutating call carries `intent_id`, `base_version` and an idempotency key; the generated TypeScript/Dart clients are regenerated, never hand-edited.

| Method | Endpoint | Auth / predicate | DTO and response | Errors, idempotency, limits |
|--------|----------|------------------|------------------|-----------------------------|
| `POST` | `/tvet/attachments` (existing; proposes a placement) | Learner or coordinator within leaf school + programme version; relationship check | Creates `proposed` with plan reference; response lists evidence gaps | 409 duplicate active placement; typed `PLACEMENT.EVIDENCE.GAP` list; idempotent by `intent_id` |
| `PUT`/`POST` | `/tvet/sites/:siteId/evidence` (proposed) | Placement coordinator for the leaf school | Adds or supersedes a typed evidence item with validity window | Wrong-school reference refused; versioned; audit event |
| `POST` | `/tvet/attachments/:id/approve` (existing) | Configured approver, conflict-checked; re-reads site/plan evidence | Body: `intent_id`, `base_version`, `reason`; returns the PlacementApproval | 409 `WORKFLOW.VERSION.STALE`; 403 `PLACEMENT.ACTOR.CONFLICTED`; retry returns same decision; no direct status write |
| `POST` | `/tvet/attachments/:id/start` (existing) | Coordinator; revalidates authority at start | Records immutable start bound to the approved plan obligations | 409 `PLACEMENT.AUTHORITY.REVOKED` with review item; idempotent |
| `POST` | `/tvet/attachments/:attachmentId/logbook` and `/tvet/logbook-entries` (existing) | Learner (own placement) ; offline replay through an allowlisted generated operation only | Creates entry with stable id, device sequence and digest; status `claimed` | Duplicate/out-of-order returns same version or explicit conflict; attachment limited to quarantined, purpose-bound references |
| `POST` | `/tvet/logbook/:id/attest` (proposed; replaces the approve-by-comment stamp) | Learner or supervisor of record for the exact entry version | Body: `entry_version`, `intent_id`; returns Attestation | 409 stale version; 403 authority ended; disputed state supported |
| `POST` | `/tvet/attachments/:id/assessments` (proposed; replaces `/grade`) | Required assessor roles, independently authorized | Body: schema reference + component outcomes; returns component outcome ids | 422 `PLACEMENT.SCHEMA.MISMATCH` listing missing components/roles |
| `POST` | `/tvet/attachments/:id/outcomes` (proposed; replaces `/complete`) | Configured outcome authority | Body: outcome kind, reason, evidence refs, `base_version`, `intent_id`; returns PlacementOutcome version | Idempotent; replay returns same outcome; appeal supersedes, never overwrites |
| `GET` | `/tvet/attachments` and `/attachments/:id` and `/placements` (existing) | Relationship-scoped reads; tenant + school predicate | Paged (<= 100); returns state, evidence gaps, attestation status per entry | Total completeness claim only on a stable snapshot (`BP-PAGE-COMPLETENESS-001`) |
| `POST` | `/tvet/attachments/:id/recovery` (proposed) | Coordinator / safeguarding authority | Opens emergency/transfer/device-loss case | Stops unsafe activity first; human owner required |

**Current-state delta (verified in the live repo):** placements are `industry_attachments` rows with a free-text `status` (`pending` -> `approved` -> `ongoing` -> `completed`) changed by `transitionAttachmentStatus`; each transition is already an atomic compare-and-set on the expected source status (409 on a concurrent flip), a pattern this feature keeps as the base-version guard; but `approveAttachment` sets `status: approved` directly with no site/plan evidence set and no approver-conflict check in the service; `startAttachment` flips `approved` -> `ongoing` with no revalidation; `completeAttachment` writes `final_score` and `status: completed`; `gradeAttachment` computes `final_score` as the plain average of `industry_supervisor_score` and `institution_assessor_score` (a 50/50 rule) and completes in the same step. Logbook "approval" is a stamp prepended to `supervisor_comments` because `attachment_logbooks` has no approver/status columns. `industry_partners.country` defaults to "Kenya" and `max_attachment_slots` to 5. A second, parallel placement model `attachment_placements` (its own `status`, `approved_by`, `final_grade` and evaluation-score columns) feeds the placements reporting list and the partner/trade deletion guards, so two placement representations coexist and the contract step must retire one.
**Error codes (extend registry; three-part `DOMAIN.CATEGORY.SPECIFIC` form used by `backend/src/common/errors/error-codes.ts`):** `PLACEMENT.EVIDENCE.GAP`, `PLACEMENT.ACTOR.CONFLICTED`, `PLACEMENT.AUTHORITY.REVOKED`, `PLACEMENT.SCHEMA.MISMATCH`, `PLACEMENT.ENTRY_VERSION.STALE`, `PLACEMENT.OUTCOME.EXISTS`, plus `WORKFLOW.*`.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Portal (MUI v7), TVET area (`TVETDashboard`, `IndustryAttachments`, `CreateAttachmentDialog`, `AttachmentLogbooks`):** (1) Placement detail with a stepper (Proposed -> Evidence -> Approved -> Started -> Outcome) and an **Evidence checklist** table listing each evidence class, issuer, validity end, status (Current, Expiring, Missing, Expired) and the action to fix it; approve and start buttons are disabled with a visible reason, never hidden; (2) Logbook view with each entry's claim state chip (Claimed, Attested by learner, Attested by supervisor, Disputed, Superseded) and a version selector; (3) Supervisor view limited to assigned placements and the exact version being signed; (4) Outcome dialog with reason, evidence selection and a note that the decision is appealable.
**States:** loading skeleton; empty ("No placements yet"); error with retry; denied; conflict (stale version: reload); under review (revoked approval); offline: the portal view is online-only; native authoring shows saved-locally / pending / synced / conflicted per entry.
**Native (Flutter, Material 3):** learner log authoring with a bounded local queue of allowlisted generated operations only (never arbitrary HTTP), per-entry state, storage-full and device-loss messages; supervisors attest from the portal or a scoped mobile surface; no TVET screen exists in the app today and one is added only under the later profile.
**Accessibility:** WCAG 2.2 AA; state chips have text; the checklist is a real table with headers; dialogs trap and return focus; photos need text alternatives; touch targets >= 48 dp on native (UX_SPEC section 7).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

`placement_site_evidence` (new, tenant + leaf-school scoped): `id`, `tenant_id`, `organization_id`, `site_id`, `evidence_class` (check-constrained set), `reference`, `issuer`, `valid_from`, `valid_to`, `version`, `status`, `created_by`; unique `(tenant_id, site_id, evidence_class, version)`; RLS enabled.
`placements` (new aggregate replacing mutable `industry_attachments.status` reads): `id`, `tenant_id`, `organization_id`, `student_id`, `enrollment_id`, `programme_version_id`, `site_id`, `plan_version_id`, `state` (check), `version bigint`, timestamps; every state change is a row in `transition_records` (feature 94). `industry_attachments` becomes a read projection until contracted.
`placement_approvals`, `placement_starts`, `placement_outcomes` (immutable fact tables): ids, `placement_id`, `base_version`, `actor_id`, `reason`, `evidence_versions jsonb`, `intent_id` unique per placement (bound to `catalogue_operation_id`), `supersedes uuid null`.
`placement_log_entries` and `placement_log_attestations`: entry `id`, `placement_id`, `author_id`, `device_id`, `device_seq`, `content_digest`, `server_received_at`, `version`; attestation `entry_id`, `entry_version`, `signer_id`, `signer_authority_snapshot jsonb`, `kind`, `signature`; unique `(entry_id, entry_version, signer_id, kind)`.
`placement_assessment_components`: `placement_id`, `schema_version`, `component`, `assessor_id`, `role`, `outcome`, immutable. No score columns with implied weights.
Migrations under `supabase/migrations/YYYYMMDDHHMMSS_*.sql`, expand-only first, RLS on, `tenant_id` on every table, reversible; backfill creates baseline transition records from existing `industry_attachments` rows without inventing evidence; `industry_partners.country` default "Kenya" and slot defaults are removed in the contract step (country comes from the tenant profile).

---

## Security, Privacy & Offline

**Threats (placement-specific):** fabricated or backdated logs, photo-as-proof, supervisor impersonation, attestation after authority ended, replay/duplicate sync, approval by the proposer, start at a revoked site, automatic completion by date, exploitation or unsafe sites, cross-school evidence references, leakage of learner location/photos, device loss with unsynced evidence. **Controls:** claims vs attestations, exact-version signing, authority snapshots, conflict checks, revalidation at start, no date-driven completion, unsafe-site stop-and-route, purpose-bound quarantined attachments, tenant+school predicates.
**PII classes:** learner identity and location/work details (child or young-adult data), supervisor contact, site safeguarding records (sensitive), photos (biometric-adjacent; quarantined, purpose-bound, minimised); logs and audit events carry ids and state only (`placement.approved`, `placement.start_refused`, `placement.attested`, `placement.outcome_published`, `placement.recovery_opened`).
**Offline (target profile):** offline-capable portion is learner log authoring only: local intent (`draft -> locally_saved -> pending -> sent -> committed|conflicted|rejected|indeterminate`) with stable identity, device/sequence provenance and bounded queue/key/schema limits; attestations, approvals, start, assessment and outcomes are online-only because they need current authority. Logout/revocation locks or purges unsynced intent only under the approved policy and warns; physical device loss before sync is an explicit RPO risk. FIRST_SCHOOL_PORTAL_V1 has no offline portion and does not enable this feature.
**Safety:** unsafe-site and safeguarding triggers stop dependent effects immediately; emergency contacts and escalation come from the plan; automation never decides transfer.

---

## Non-Functional Requirements

Budgets and thresholds below are targets to be measured and versioned as profile evidence (CLAUDE.md rule 7); none is an invented guarantee. Reference device: a current, obtainable low-end Android phone (2-3 GB RAM) over a constrained 3G-class network for every phone-reachable journey; desktop budgets are measured on the portal in current Chrome/Edge.

- **Latency/budgets:** evidence checklist and logbook list pages <= 100 rows; targets measured on a 2-3 GB RAM Android phone over 3G for learner log entry (submit, retry) and on desktop Chrome/Edge for coordinator pages; photos are size-bounded and resized client-side before the quarantined upload (limits are file-profile decisions, not set here).
- **Scale:** per institution typically hundreds of concurrent placements, tens of entries per placement; unique indexes on `(entry_id, entry_version)` and `(placement_id, intent_id)`; evidence expiry scan is a lease-fenced job (feature 95).
- **Availability / RPO-RTO:** server holds every acknowledged commit; unsynced offline entries are at risk until synced (explicit RPO); employer outage does not block learner authoring. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** country, language, calendar and time zone come from the institution/tenant profile (never a "Kenya" default); site and supervisor names are free text with long and non-Latin forms; dates in the institution timezone.
- **Accessibility:** WCAG 2.2 AA; **Retention:** placement facts, attestations and outcomes are academic/audit history and are not deleted with the placement; photos follow the file retention class.

---

## Observability & Operations

- **Logs/metrics:** `placement_transition_total{transition,outcome}`, `placement_evidence_gap_open`, `placement_start_refused_total{reason}`, `log_entry_conflict_total`, `attestation_rejected_total{reason}`, `placement_outcome_age`, offline sync lag; no names, photos or free text in logs.
- **Alerts:** page on any `completed` without a published outcome (threshold: one; it must be zero) and on an unsafe-site recovery case without a human owner; ticket on evidence expiring within the plan's declared notice window, attestation backlog older than the plan's log frequency plus its grace period, repeated start refusals for one site and an unsafe-site recovery case open longer than its bound. The grace period, recovery-case bound and on-call owner are OPEN (question 4 below); none is invented as a constant in code.
- **Audit events** written in the same transaction as each transition; **Runbooks:** employer outage, unsafe-site suspension and learner transfer, disputed attestation, supervisor replacement, device loss.
- **Support tooling:** coordinator dashboard of gaps and expiring evidence; operator sees control-plane counts only.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation and recovery |
|---------|-----------|------------------------|--------------------------------------------|
| Network loss while submitting a log entry | Client timeout / queue state | Entry shows Pending (saved on device) or Not saved | Retry with same entry id and device sequence returns the same version or an explicit conflict; never a duplicate entry |
| Employer or supervisor unreachable | Attestation overdue signal | Entries stay Claimed/Pending; banner explains | No timeout approval; coordinator records extension or explicit incomplete; alternate supervisor via assignment change |
| Supervisor replaced or site suspended mid-period | Assignment/site state change event | Old supervisor loses sign action; new authority shown | Prior attributions kept; unsigned entries re-routed; unsafe activity to emergency/transfer recovery |
| Approval from stale evidence / concurrent approvers | Base version mismatch | Reload prompt with reason | No write; one decision wins; retry idempotent |
| Site approval revoked before planned start | Start-time revalidation | Placement Under review; start disabled with reason | No start effect; re-approve after evidence restored |
| Disputed attestation | Dispute transition | Entry shows Disputed; outcome blocked | Human adjudication with reasons; never auto-resolved by time |
| Duplicate / out-of-order sync | Unique constraint on entry version | Single entry shown | Same version returned or conflict flagged |
| Device lost or storage full before sync | Native storage/key error; user report | Truthful "not saved" / "lost" message | Permissible evidence preserved server-side; loss recorded; learner re-authors with supervisor aware |
| Rule/schema version changed before decision | Version check at outcome | Stale-adjudication refusal | Re-run under current rule; previous attempts retained for reassessment/appeal |
| Provider/file scanner outage for attachments | Quarantine stays unresolved | Attachment shows Awaiting scan | Evidence not counted until a conclusive result; entry otherwise proceeds as a claim |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** not enabled in FIRST_SCHOOL_PORTAL_V1; all nine rows and the TVET navigation are absent/denied in that profile (`BP-RELEASE-AC-001`). Enablement needs a TVET profile naming the institution, accreditor rule versions, evidence classes, file policy and offline scope.
- **Migration order:** (1) add evidence, placement, fact and log tables (expand); (2) backfill baseline placements and transition records from `industry_attachments` and `attachment_logbooks` (legacy "Approved by" stamps become attestation-less claims, never attestations); (3) dual-write via the transition helpers; (4) switch reads; (5) retire direct status writers and the 50/50 grade path; (6) drop `industry_partners.country` default. Reversible until step 5.
- **Data import:** existing placements keep history; no evidence is fabricated for them - they show Evidence gap until supplied.
- **Flag / kill-switch:** profile removal and tenant restriction; per-operation absence at the server; no client flag.
- **Rollback:** additive schema and fact tables; forward recovery appends superseding outcomes; nothing destroys attestations.

---

## Dependencies, Risks & Open Questions

- **Upstream:** programme/accreditor versions (BPA-ACADEMIC-STRUCTURE), file lifecycle (BPB-API-FILE-ISSUANCE), offline intent (BPA-OFFLINE-RECOVERY), external-principal onboarding for supervisors. **Downstream:** competency award (feature 91), transcript/GPA projection (feature 90), research supervision (BPB-RESEARCH-SUPERVISION).
- **Risk: unlawful or unsafe placement** - mitigated by blocking evidence, revalidation at start and human-owned emergency routes. **Risk: grade fabricated from dates** - mitigated by no automatic outcome and removal of the 50/50 path. **Risk: external supervisors lack accounts/devices** - mitigated by scoped invitations (feature 96) and a portal-based attestation path; **Risk: photo privacy** - mitigated by purpose-bound quarantine and minimisation.
- **OPEN question 1:** per-institution/accreditor evidence classes, validity windows, log frequency and outcome/appeal policy - owner: institution + accreditor; decision id: none in OWNER_DECISIONS yet (proposed OWNER-TVET-001, not raised; TVET is outside the controlled release per LB-04).
- **OPEN question 2:** whether native supervisors are in scope - owner: product; decision id OWNER-UX-001 (portal-only for release 1; native TVET undecided).
- **OPEN question 3 (external supervisor credential):** industry supervisors are external principals with no BrightPath account model today. Owner: product owner with OWNER-INVITE-001 / OWNER-IDENTITY-001 and a threat-model review, before any TVET profile is proposed. Recommended default: an invitation-created account (feature 96) whose grant is limited to `placement.attest` and read of the exact assigned placements and entry versions, using the ADR-005 BFF session on the portal (no provider token in the browser), expiring with the assignment or site approval, with no access to any other learner, school or module and TOTP required only if the TVET profile's risk review says so.
- **OPEN question 4 (offline bounds and alert thresholds):** maximum unsynced entries and age per device, attachment bytes per entry, the attestation grace period and the unsafe-site case bound. Owner: product owner with the TVET institution, as profile evidence measured on the representative low-end Android phone (LB-24/LB-33), before native authoring is enabled. Recommended defaults to measure against: at most one plan period of unsynced entries per device with a visible counter and a hard refusal (truthful "not saved") at the bound; attestation grace equal to one log-frequency interval; unsafe-site case must have a human owner within the same school day.

- **Write boundary (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared paths; the module and test paths named here are not yet enumerated in STRUCT-MODULE-PATH-WIDEN and need the same per-feature GRAPH-TASKS edit before the owning task starts; executed as governed GRAPH-TASKS edits, not yet landed):** the declared D3-D5 write ceilings of this feature cover only `backend/src/tvet` and nine `apps/portal/src` files, plus the D2/D5 spec files named in `new_paths`. No task in `PRODUCT_DEVELOPMENT_TASKS.json` or `PRODUCT_TASK_BOUNDARIES.json` lists `supabase/migrations/**` or `backend/prisma/schema.prisma`, and generated contract files are tracked separately (`GENERATED_CONTRACT_PATHS.json`). The tables, columns and routes proposed in this spec (site and plan evidence, attestations, outcome records) therefore cannot be delivered inside the current boundary. Before D3 starts the engineering lead must either widen the ceiling or add a migration task for this feature, or reduce the data model to what the ceiling permits. Owner: engineering lead (graph lane); no owner-decision id exists (this is a boundary revision, not a queue item).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **STRUCT-PROPOSED-IDS** (DECIDED). Proposed decision ids not in the owner queue: OWNER-TVET-001, OWNER-TRANSCRIPT-001 (README), plus OWNER-SAAS-LIFECYCLE-001 (feature 93), OWNER-TRANSPORT-FAMILY-001 (feature 38), OWNER-SECURITY-FAMILY-001 (feature 33) and OWNER-NATIVE-SECURITY-001 (features 26, 34, 42). **Decided value:** Add all six to OWNER_DECISION_QUEUE.md as DEFERRED, each with its trigger: OWNER-TVET-001 and OWNER-TRANSCRIPT-001 when a tertiary or TVET profile is proposed (LB-04 reversal); OWNER-SAAS-LIFECYCLE-001 before any profile enables BP-SAAS-RENEW-001 or BP-SAAS-PAST-DUE-001 and before the 2027-04-30 agreement end; OWNER-TRANSPORT-FAMILY-001 before any transport row is proposed; OWNER-SECURITY-FAMILY-001 (security-operations section 5.1 responsible-owner family contract) before any security-operations row is proposed; OWNER-NATIVE-SECURITY-001 (native secure storage, key custody, compromise recovery) when a native profile is proposed (mandate D3.6). Their recommended defaults are the ones recorded in this decision set (O-90-1, O-91-1, O-92-1, O-93-1, O-38-3, O-33-4, OWNER-IDENTITY-001-NATIVE-CUSTODY). Specs stop labelling them 'proposed, not raised'.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **OWNER-UX-001-BUDGETS** (DECIDED-PENDING-EVIDENCE). Numeric UX budgets: offline storage/queue/purge budgets (27), native retry/queue/age thresholds (25), native offline envelope values (39), TVET offline bounds (92 Q4), quiz size bounds (O-71-1), numeric performance budgets (40). **Decided value:** No numeric budget is approved now. Provisional targets to measure against: release 1 retains nothing offline, so no storage budget is needed (27); native, when a profile is drafted, at most 500 queued intents per principal per device with the 501st refused visibly, at most 8 automatic attempts with exponential backoff from 5 s capped at 15 min plus full jitter, 72 h to attention, 30 min indeterminate-provider alert (25); TVET at most one plan period of unsynced entries with a hard truthful refusal (92); quiz bounds as stated in feature 71 API Requirements (O-71-1). Values are frozen only from measurement on the named low-end Android phone over the constrained profile (no better than Slow 4G). Evidence that changes it: LB-24 measurements on the purchased device.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-IDENTITY-001-EXTERNAL-CREDENTIALS** (DECIDED). Credential models for principals outside release-1 staff: alumni (48 b and e), applicants (32 Q5), external TVET supervisors (92 Q3). **Decided value:** None exists in release 1 (OWNER-INVITE-001 is staff-only, one mailbox per person). Later-profile designs, each gated by a threat-model review and its own profile cells: alumni bind through an invitation ceremony reusing the approved 72-hour expiry and 3-per-hour-per-purpose issue limit, with eligibility re-verified at acceptance; applicants get no account or session, only a one-purpose hashed applicant capability token scoped to their own application; external supervisors get an invitation-created account (feature 96) whose grant is limited to placement.attest and read of exactly the assigned placements, on the ADR-005 BFF session, expiring with the assignment or site approval, TOTP if the TVET risk review requires it.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **TERTIARY-INSTITUTION-FACTS** (OWNER-ONLY). Institution-supplied values for tertiary/TVET (77 programme rules and ethics, 84 authorities, 87 grading/board, 88 period model, 89 Q1 timetable values, 90 Q2 grading/GPA, 91 Q1 accreditor, 92 Q1 evidence classes). **Decided value:** Not decidable here: supplied by the institution and accreditor when a tertiary or TVET profile is proposed (queued as OWNER-TVET-001 and OWNER-TRANSCRIPT-001). Until then calculations refuse rather than guess. Stays open, owner-only.
- **O-92-1** (DECIDED). Native TVET supervisors in scope? **Decided value:** No; portal-only for any first TVET profile.
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | Scope for this feature | Where | Gate |
|-------|------------------------|-------|------|
| Unit (pure policy) | decision functions for every AC, no I/O | `backend/src/common/graph-tvet-placement-policy-helper.spec.ts` | JEST via canonical backend battery |
| Service / integration | domain behaviour, concurrency, scope predicates; real PostgreSQL for compare-and-set, uniqueness and Serializable cases (existing `*.integration.spec.ts` pattern) | D3 spec files named in the Test Coverage Map | canonical backend battery (Docker), coverage 99/99/99/81 (lines/stmts/funcs/branches) |
| Contract | DTO bounds, OpenAPI document, generated TypeScript (`packages/shared`) and Dart (`packages/dart-sdk`) clients | DTO specs, `backend/openapi.json`, SDK contract checks | CI `openapi-freshness` (`cd backend && npm run swagger:export`), `scripts/check-openapi-freshness.mjs` |
| Surface (portal / native) | screens and states, denied/empty/error/offline, accessibility | D4 anchors (Vitest `pnpm --filter @brightpath/portal test`; Playwright where named; Flutter `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test`) | portal and Flutter suites |
| Acceptance | every PRODUCT_SPEC acceptance criterion as one scenario | `backend/src/common/graph-tvet-placement-acceptance.spec.ts` | graph D5 completion |
| Load / performance | list and batch endpoints at the profile limits on a constrained network profile | `k6/` and `load-tests/` scripts | calibrated by LB-33 / LB-34, not invented here |
| Security | wrong tenant / school / resource, stale or revoked authority, role-label-only claims, replay with changed payload, PII-in-logs scan | negative cases inside the D3/D4/D5 specs | `INV-AUTHZ-*` and `INV-VERIFY-*` clauses; semgrep ratchet |

**Mandatory gates before any "fixed" claim:** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; `bash scripts/ci-local-gates.sh` (includes the `tsc` gate, which matters because ts-jest is transpile-only); lint with zero warnings; god-file caps (service <= 200, controller <= 150, portal src <= 300, flutter lib <= 200 lines); `bash scripts/semgrep-invariants-ratchet.sh` (count may not exceed `.semgrep-baseline`); `node scripts/check-migration-only-ddl.mjs` for migrations; the mutation proof (revert, watch fail, restore, watch pass) is the conformance proof for each controlling guard.

---

## DevSecOps & Supply Chain

**STRIDE (per operation family):**

| Threat | Scenario | Control |
|--------|----------|---------|
| Spoofing | impersonating a site supervisor or an assessor to attest or score | scoped external principals bound by invitation (feature 96), authority snapshot on every attestation, relationship check per placement |
| Tampering | backdated or altered log entries, edited scores, swapped schema or key | immutable versions, content digests, server time, exact-version signing, schema/key version pinned per outcome |
| Repudiation | a supervisor denies attesting, or an approver denies a decision | attributable immutable facts with signer authority snapshot and audit in the same transaction |
| Information disclosure | learner location, photos and safeguarding records exposed across schools or to the wrong supervisor | tenant+school+resource predicates, purpose-limited supervisor views, purpose-bound quarantined attachments, redacted logs |
| Denial of service | floods of offline sync or oversized photos | bounded queue/entry size, throttles, size limits in the file policy, lease-fenced reminders |
| Elevation of privilege | proposer approving own placement; start at a revoked site; automatic completion | conflict checks, revalidation at start, no date-driven completion, transition contract guards proven by mutation |

**OWASP mapping:** OWASP API Top 10 2023: API1 BOLA (placement/entry ids), API3 property authorization (score/outcome fields), API5 function-level authorization (approve/start/attest/outcome), API6 sensitive business flows (outcome publication), API4 resource consumption (sync, uploads). ASVS V4 access control, V8 data protection, V11 business logic, V12 files.

- **SAST/DAST:** new invariants go into `.claude/semgrep/brightpath-invariants.yml` (never a one-off script) and are held by the ratchet; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed; any DAST pass uses the authorized pentest profile against a local/non-production target only.
- **Secrets:** none in code, tests or fixtures; keys, cron secret, mail and provider credentials live in environment/secret stores with rotation per OPS-KEYS-001; test fixtures use synthetic values; logs and audit rows carry ids, never secrets.
- **Dependencies:** no new runtime dependency is expected; if one is proposed it needs licence review, maintenance status, CVE check, exact pinned version and lockfile update (pnpm / backend lockfile) before merge.
- **SBOM / signed release:** no change to the SBOM shape expected; any new package, migration or generated artifact enters the artifact manifest (ADR-007) and the build provenance; hand-edited generated files fail the freshness gates.
- **Least privilege:** workers and controllers use the narrowest service role and explicit tenant/school predicates; browser roles have no table grants on the new tables; control-plane operations are operator-only with no school-content capability.

---

## Code Quality & Consistency

- **Layering:** controller (thin, DTO-validated, Swagger-decorated) -> service (<= 200 lines) -> helper/guard (uncapped, single responsibility); errors only through `DomainException` / the registered `ErrorCode` set and the typed envelope; no ad-hoc `HttpException` strings.
- **Reuse (named):** `TvetAttachmentsService`/`transitionAttachmentStatus` (replaced by contract-driven transitions), `tvet-attachment-access` role sets, `TvetLogbookService`/`tvet-logbook-integrity`, `tvet-instructor-scope.helper`, `tvet-organization-scope.helper`, `tvet-industry.facade`, `withNaturalKeyLock`, `startOfTenantLocalDay`, portal `IndustryAttachments`, `AttachmentLogbooks`, `CreateAttachmentDialog`, shared `EmptyState`/`ErrorState`/`PageHeader` components; new logic in `tvet-placement-*.helper.ts` files to stay under the caps.
- **Naming:** snake_case tables/columns (Prisma/PostgreSQL), kebab-case files, `*.helper.ts` / `*-guard.ts` for extracted logic, spec files beside the unit; operation ids follow the catalogue convention assigned by LB-09.
- **Generated code:** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited; regenerate through the pinned scripts and review the whole diff.
- **Consistency with siblings:** same idempotency, pagination (<= 100), error-envelope and audit-in-transaction patterns as the neighbouring features listed under Depends on; any intentional divergence is recorded in the PR.

---

## UX Content, Design System & Accessibility

- **Design system:** MUI v7 with `sx`/`styled()` on web (no Tailwind, no other UI kit); Material 3 / Cupertino on native; shared tokens (spacing, colour, typography) from the existing theme; no new colour used as the only carrier of meaning.
- **Evidence checklist and stepper:** one screen per placement; the primary action always states why it is unavailable; copy: "Insurance evidence expired on 12 March. Add a current record to continue." / "This entry is a claim until a supervisor attests it." / "The planned end date passed. Decide the outcome with a reason; nothing is completed automatically."
- **Supervisor attest screen:** shows exactly the entry version, hours and evidence to be signed, a plain-language statement of what signing means, and a **Dispute** option with a reason; no pre-checked consent.
- **Native offline states:** per-entry chips Saved on this phone / Waiting to send / Sent / Needs your attention, and a storage-full message that says nothing was saved.
- **Microcopy rules:** plain language, say what happened and what to do next, no internal ids or stack text, no blame; error text maps from the registered error code; destructive actions state their consequence before confirm.
- **Localisation / RTL:** strings externalised; English only in FIRST_SCHOOL_PORTAL_V1; layout uses logical properties so right-to-left scripts and long, multi-part names do not break; dates, numbers and currency formatted per locale from exact values.
- **Responsive / low bandwidth:** works at phone width with a 16px gutter and no horizontal page scroll; lists paged (<= 100); no large images; skeletons instead of spinners that block; data cost per screen measured on the reference constrained network.
- **WCAG 2.2 AA checks and how tested:** keyboard-only path through every action (Playwright/Vitest user-event), visible focus, focus return after dialogs, programmatic names and roles for icon buttons, status/error announced via live regions, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), no motion-only cues; automated axe pass in the component tests plus a manual screen-reader pass recorded in the PR.

---

## Compliance & Data Governance

- **Data classes:** learner identity and work location (young-adult/child data), supervisor contact, site safeguarding and insurance evidence (sensitive), photos (quarantined, purpose-bound, minimised), outcomes (academic record); no special-category data is collected by default.
- **Lawful basis / roles:** the institution is controller; consent is not the sole basis for mandatory placements; supervisor and employer data processed for the placement purpose only; sharing with an employer limited to the exact version they sign.
- **Retention / deletion:** attestations and outcomes are immutable academic records retained per programme/accreditor and LB-08 matrix; photos follow the file retention class; "delete all" is not a transition - rights cases inventory logs, photos, caches and device copies (BLUEPRINT 17.12).
- **Subject access / cross-border:** a learner can obtain their log entries and outcomes through the institution; employers in other countries are an LB-08 matrix item; no claim of lawful transfer is made here.
- **Cross-links:** legal matrix, minimum fields, lawful basis, DPO duties and retention are decided in LB-08 (OWNER-LEGAL-001) and are not invented here; telemetry limits follow LB-26; exports and data return follow OWNER-EXPORT-001 and the LB-06-F12 increment. Nothing in this feature claims legal compliance in any country (CLAUDE.md rule 7); the release profile names the one country and jurisdiction it supports.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every endpoint, regenerated `backend/openapi.json`, request/response examples with exact-money strings and error codes; living reference files listed under Agent implementation request.
- **Guides:** coordinator guide (evidence classes, approval, start, outcomes), supervisor guide (what signing means, disputes), learner guide (claims vs attestations, offline saving); **runbooks:** employer outage, unsafe-site suspension, disputed attestation, device loss.
- **Reference:** evidence-class catalogue and state diagram generated from the transition contract.
- **Release notes / training / support:** a release-note entry per profile enablement; a one-page staff guide per enabled screen; support routes follow the OWNER-OPS-001 on-call decision (solo, school hours); runbook links are added to `docs/LAUNCH_RUNBOOK.md` when a runbook above is new.

---

## Blueprint Reconciliation

BLUEPRINT.md section 22 (TVET and industry attachment, lines 5690-5771) is the source; the offline and verification spans cross-reference sections 17.8-17.9 and the 0624 verification family. Reconciled through BP-CAND-0617..0624; all nine rows are `FULL_SCOPE_PROPOSAL_UNAPPROVED`, with every `BP_GLOBAL_AC_001..012` cell unresolved.

### Blueprint spans behind this feature

| Requirement | Register profile / source class | Candidate | Span | BLUEPRINT.md lines | Class |
|-------------|-------------------------------|-----------|------|--------------------|-------|
| `BP-BLUEPRINT-0617-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0617` | `BP-SPAN-1056` | 5693-5698 | NORMATIVE |
| `BP-BLUEPRINT-0618-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0618` | `BP-SPAN-1060` | 5707-5713 | NORMATIVE |
| `BP-BLUEPRINT-0619-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0619` | `BP-SPAN-1062` | 5715-5720 | NORMATIVE |
| `BP-BLUEPRINT-0620-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0620` | `BP-SPAN-1064` | 5722-5727 | NORMATIVE |
| `BP-BLUEPRINT-0620-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0623` | `BP-SPAN-1069` | 5747-5757 | NORMATIVE |
| `BP-BLUEPRINT-0621-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0621` | `BP-SPAN-1066` | 5729-5734 | NORMATIVE |
| `BP-BLUEPRINT-0622-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0622` | `BP-SPAN-1067` | 5734-5743 | NORMATIVE |
| `BP-BLUEPRINT-0623-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0620` | `BP-SPAN-1064` | 5722-5727 | NORMATIVE |
| `BP-BLUEPRINT-0623-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0623` | `BP-SPAN-1069` | 5747-5757 | NORMATIVE |
| `BP-BLUEPRINT-0624-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0624` | `BP-SPAN-1071` | 5759-5771 | NORMATIVE |

### Contradictions and resolutions

| # | BLUEPRINT.md says | Conflicts with | Resolution |
|---|-------------------|----------------|------------|
| BR-01 | 5715-5720: "three-to-six months is an example" | Code stores free `start_date`/`end_date` and `duration_weeks`; Blueprint flow lists the range as typical | Resolved: duration is plan data; no default, minimum or maximum is encoded (FR-006). |
| BR-02 | 5729-5734: "Uses the approved competency/evaluation schema; 0-100 is an example" | `industry_attachments.industry_supervisor_score`/`institution_assessor_score` are `Decimal(5,2)` and `/grade` averages them | Resolved: schema-driven component outcomes replace the two score columns for decisions; legacy scores are read-only history. |
| BR-03 | 5734-5743: "a 50/50 weighting is an example"; ending a date range never assigns completed | `gradeAttachment` computes the 50/50 average and completes in one step | Resolved: remove the path; outcome only via the outcome transition (FR-012/FR-013). |
| BR-04 | 5722-5727: "Attachments use the quarantined, purpose-bound file contract" | OWNER-FILE-001: no private file operations in release 1; `BP-FILE-*` disabled | OPEN for any profile that enables TVET before files: evidence is typed references only; photo attachments unavailable. Decision id: OWNER-FILE-001 (DECIDED for release 1; TVET file policy undecided; a successor decision is proposed as OWNER-TVET-001 and is not yet in the owner queue). |
| BR-05 | 5747-5757: offline entries with attachment quarantine and device/sequence provenance | Release profile is online-only; Flutter has no TVET feature; the portal offline queue is disabled and purged (LB-18) | OPEN: native/offline scope for TVET. Resolved for release 1 by absence; decision id OWNER-UX-001 (native TVET undecided). |
| BR-06 | 5693-5698: site approval includes lawful work status, safeguarding, insurance ... | No evidence model exists; `industry_partners` has `is_active`, `rating` and `mou_document_url` only | Resolved by the new evidence tables; no flag substitutes for evidence. |
| BR-07 | 5707-5713 "Student submits company details" | Release profile has no learner accounts; the first school is staff-only | Resolved: the learner-proposal path is full-scope only; coordinators may propose on a learner's behalf in a later staff-only TVET profile. |

---

## Acceptance Criteria (Gherkin)

### US-92.1 — Approve sites and plans only against current evidence

#### Scenario: A placement lacking site safety, lawful work, insurance or safeguarding evidence cannot start (`BP-BLUEPRINT-0617-AC-001`, requirement `BP-BLUEPRINT-0617-001`)
*   **Given** a placement proposal whose site has no current insurance and no safeguarding evidence
*   **When** the coordinator tries to approve and then to start the placement
*   **Then** approval and start are both blocked
*   **And** the checklist names each missing evidence class and who owns it
*   **And** no start effect exists while the authority gap is visible

#### Scenario: Each omitted plan or site control independently blocks dependent steps (`BP-BLUEPRINT-0617-AC-001`, requirement `BP-BLUEPRINT-0617-001`)
*   **Given** a plan missing accessibility, effective supervision, data/IP/confidentiality, complaints/emergency contacts, or conflict/exploitation controls
*   **When** each control is omitted one at a time
*   **Then** each omission blocks dependent approval and start and identifies the missing evidence
*   **And** a placement is required only under the exact programme/accreditor version

---

### US-92.2 — Record a conflict-checked, idempotent placement approval

#### Scenario: Approval from stale base evidence or a conflicted actor is rejected (`BP-BLUEPRINT-0618-AC-001`, requirement `BP-BLUEPRINT-0618-001`)
*   **Given** a placement whose evidence changed after the approver loaded it
*   **When** the proposer, or an approver on the stale base version, submits an approval
*   **Then** the transition is rejected with a typed code and `status` is not set to approved
*   **And** nothing is written and the refusal is audited

#### Scenario: A valid approval is one reasoned, idempotent decision (`BP-BLUEPRINT-0618-AC-001`, requirement `BP-BLUEPRINT-0618-001`)
*   **Given** current approved site and plan evidence and a conflict-checked approver
*   **When** the approver submits an approval and the request is retried
*   **Then** one decision bound to the base version and operation identity exists
*   **And** the retry returns that decision

---

### US-92.3 — Begin a placement only after revalidating authority

#### Scenario: Start after site approval was revoked is refused (`BP-BLUEPRINT-0619-AC-001`, requirement `BP-BLUEPRINT-0619-001`)
*   **Given** an approved placement whose site approval is revoked before the planned start date
*   **When** the planned start date arrives and a start is attempted
*   **Then** the start is refused and no start effect occurs
*   **And** the placement shows an under-review item until current authority is revalidated

#### Scenario: A valid start binds the immutable transition to the approved obligations (`BP-BLUEPRINT-0619-AC-001`, requirement `BP-BLUEPRINT-0619-001`)
*   **Given** current authority and an approved plan with duration, attendance and evidence obligations
*   **When** the placement starts
*   **Then** an immutable start transition records those exact obligations
*   **And** no three-to-six-month default supplied any value

---

### US-92.4 — Attributable, versioned log attestations

#### Scenario: A timestamped photo alone is an unverified claim (`BP-BLUEPRINT-0620-AC-001`, requirement `BP-BLUEPRINT-0620-001`)
*   **Given** a learner submits a timestamped photo as the only evidence for a log entry
*   **When** the entry is stored
*   **Then** it is an attributable claim and not verified completion
*   **And** attestation requires the exact entry version and the approved minimum evidence
*   **And** a wrong-purpose or quarantined attachment cannot prove work

#### Scenario: Correction keeps prior attribution (`BP-BLUEPRINT-0620-AC-001`, requirement `BP-BLUEPRINT-0620-001`)
*   **Given** an attested entry later corrected
*   **When** the learner submits a correction
*   **Then** a superseding entry is appended and the prior attribution stays visible

#### Scenario: Employer outage keeps claims pending and a dispute never approves by timeout (`BP-BLUEPRINT-0623-FRESH021-AC-002`, requirement `BP-BLUEPRINT-0620-001`)
*   **Given** the employer is unreachable and an attestation is disputed
*   **When** the review period elapses
*   **Then** claims stay pending and unverified and the disputed attestation does not become approved

#### Scenario: Supervisor replacement and site termination stop old-authority attestations (`BP-BLUEPRINT-0623-FRESH021-AC-002`, requirement `BP-BLUEPRINT-0620-001`)
*   **Given** a supervisor is replaced and the site is terminated or suspended
*   **When** an attestation is attempted under the old authority
*   **Then** new acts require current authority and prior versions stay attributable
*   **And** unsafe activity is routed to explicit emergency or transfer recovery

---

### US-92.5 — Assess through approved assessor roles and schemas

#### Scenario: A 0-100 supervisor score against a different evaluation schema is refused (`BP-BLUEPRINT-0621-AC-001`, requirement `BP-BLUEPRINT-0621-001`)
*   **Given** an accreditor whose schema has different evaluation components and a required second assessor
*   **When** the supervisor submits a single 0-100 score
*   **Then** the configured schema is enforced and the submission is refused with the missing components named
*   **And** independently required assessor roles are each recorded as separate immutable outcomes

---

### US-92.6 — Publish a reasoned, appealable placement outcome

#### Scenario: The end date passing with disputed logs produces no automatic completion or grade (`BP-BLUEPRINT-0622-AC-001`, requirement `BP-BLUEPRINT-0622-001`)
*   **Given** the planned attachment end date has passed with disputed log evidence
*   **When** the system evaluates the placement
*   **Then** no completed outcome and no default 50/50 grade is published
*   **And** the placement stays under review

#### Scenario: Each authorized outcome is reasoned, versioned and idempotent (`BP-BLUEPRINT-0622-AC-001`, requirement `BP-BLUEPRINT-0622-001`)
*   **Given** an authorized outcome authority
*   **When** it records completion, incomplete, suspended and terminated decisions with reason, evidence, operation and base version, and one is replayed
*   **Then** each creates an immutable history entry and replay creates no second outcome
*   **And** only the published appealable result enters the award/grade projection

---

### US-92.7 — Bounded offline evidence with unsafe-site and device-loss recovery

#### Scenario: Changing supervisors after offline logs counts only exact-version authorized attestations (`BP-BLUEPRINT-0623-AC-001`, requirement `BP-BLUEPRINT-0623-001`)
*   **Given** a learner authored logs offline and the supervisor changed before sync
*   **When** the logs sync and attestations are submitted
*   **Then** only attestations by the authorized supervisor of the exact entry version count
*   **And** duplicate or out-of-order sync returns the same version or an explicit conflict

#### Scenario: Unsafe-site or device-loss recovery preserves permissible evidence (`BP-BLUEPRINT-0623-AC-001`, requirement `BP-BLUEPRINT-0623-001`)
*   **Given** an unsafe site is suspended, or the device is lost before sync
*   **When** recovery is invoked
*   **Then** permissible evidence is preserved and loss is stated truthfully
*   **And** nothing is shown as saved that is not

---

### US-92.8 — Independent verification of custody, independence, revocation and recovery

#### Scenario: TVET and placement adversarial cases borrow no other family's evidence (`BP-BLUEPRINT-0624-AC-001`, requirement `BP-BLUEPRINT-0624-001`)
*   **Given** the TVET missing-evidence, disputed-attestation and unsafe-site cases of this feature and, separately, the research disclosure/ethics revocation cases owned by feature 77 (BPB-RESEARCH-SUPERVISION)
*   **When** each family's acceptance set is run
*   **Then** none borrows the other family's acceptance evidence
*   **And** unassessed or missing evidence is never shown as an assessed Not Yet Competent outcome

#### Scenario: A rule or assessor change before decision refuses stale adjudication (`BP-BLUEPRINT-0624-AC-001`, requirement `BP-BLUEPRINT-0624-001`)
*   **Given** a placement outcome being decided while the competency rule version or the assessor's independence changes
*   **When** the stale adjudication is submitted
*   **Then** it is refused, the rule or assessor conflict is signalled and previous attempts are retained for authorized reassessment or appeal

#### Scenario: Outage, unsafe site, duplicate or disputed attestation and early exit never create completion (`BP-BLUEPRINT-0624-AC-001`, requirement `BP-BLUEPRINT-0624-001`)
*   **Given** an employer outage, unsafe-site suspension, duplicate and disputed attestation, and an early exit
*   **When** the placement is evaluated
*   **Then** no elapsed interval or external claim creates completion
*   **And** offline capacity exhaustion, schema/key interruption and device loss preserve permitted evidence or its truthful loss state
*   **And** safety, attestation and custody gaps are signalled and routed to emergency, transfer, review or an explicit incomplete outcome

---

## Test Coverage Map

Every row below is one `ac_map` entry of one graph task, in `ac_map` order; the same anchors are machine-readable in `features/anchors/BPB-TVET-PLACEMENT.json`. D1 is the specification trace; D2 is the pure policy helper; D3 is backend domain behaviour; D4 is the surface (controller contract, portal, native) behaviour; D5 is the cross-cutting acceptance proof.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-92.1 A placement lacking site safety, lawful work, insurance or safeguarding evidence cannot start | `PRODUCT-D1-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0617-001` | `BP-BLUEPRINT-0617-AC-001` | `SPEC-CASE requirement-trace` |
| US-92.2 Approval from stale base evidence or a conflicted actor is rejected | `PRODUCT-D1-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0618-001` | `BP-BLUEPRINT-0618-AC-001` | `SPEC-CASE requirement-trace` |
| US-92.3 Start after site approval was revoked is refused | `PRODUCT-D1-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0619-001` | `BP-BLUEPRINT-0619-AC-001` | `SPEC-CASE requirement-trace` |
| US-92.4 A timestamped photo alone is an unverified claim | `PRODUCT-D1-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0620-001` | `BP-BLUEPRINT-0620-AC-001` | `SPEC-CASE requirement-trace` |
| US-92.4 Employer outage keeps claims pending and a dispute never approves by timeout | `PRODUCT-D1-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0620-001` | `BP-BLUEPRINT-0623-FRESH021-AC-002` | `SPEC-CASE requirement-trace` |
| US-92.5 A 0-100 supervisor score against a different evaluation schema is refused | `PRODUCT-D1-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0621-001` | `BP-BLUEPRINT-0621-AC-001` | `SPEC-CASE requirement-trace` |
| US-92.6 The end date passing with disputed logs produces no automatic completion or grade | `PRODUCT-D1-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0622-001` | `BP-BLUEPRINT-0622-AC-001` | `SPEC-CASE requirement-trace` |
| US-92.7 Changing supervisors after offline logs counts only exact-version authorized attestations | `PRODUCT-D1-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0623-001` | `BP-BLUEPRINT-0623-AC-001` | `SPEC-CASE requirement-trace` |
| US-92.8 TVET and placement adversarial cases borrow no other family's evidence | `PRODUCT-D1-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0624-001` | `BP-BLUEPRINT-0624-AC-001` | `SPEC-CASE requirement-trace` |
| US-92.1 A placement lacking site safety, lawful work, insurance or safeguarding evidence cannot start | `PRODUCT-D2-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0617-001` | `BP-BLUEPRINT-0617-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-policy-helper.spec.ts::Graph tvet-placement policy helper BP-BLUEPRINT-0617-AC-001 blocks approval and start for each missing site or plan evidence class and names the gap` |
| US-92.2 Approval from stale base evidence or a conflicted actor is rejected | `PRODUCT-D2-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0618-001` | `BP-BLUEPRINT-0618-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-policy-helper.spec.ts::Graph tvet-placement policy helper BP-BLUEPRINT-0618-AC-001 rejects stale or conflicted approvals and returns one idempotent decision without setting approved directly` |
| US-92.3 Start after site approval was revoked is refused | `PRODUCT-D2-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0619-001` | `BP-BLUEPRINT-0619-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-policy-helper.spec.ts::Graph tvet-placement policy helper BP-BLUEPRINT-0619-AC-001 refuses placement start after site approval is revoked until authority is revalidated` |
| US-92.4 A timestamped photo alone is an unverified claim | `PRODUCT-D2-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0620-001` | `BP-BLUEPRINT-0620-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-policy-helper.spec.ts::Graph tvet-placement policy helper BP-BLUEPRINT-0620-AC-001 stores a photo as an attributable unverified claim and requires the exact attestation version` |
| US-92.4 Employer outage keeps claims pending and a dispute never approves by timeout | `PRODUCT-D2-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0620-001` | `BP-BLUEPRINT-0623-FRESH021-AC-002` | `JEST-CASE backend/src/common/graph-tvet-placement-policy-helper.spec.ts::Graph tvet-placement policy helper BP-BLUEPRINT-0623-FRESH021-AC-002 keeps claims pending in an employer outage and stops attestations under replaced authority` |
| US-92.5 A 0-100 supervisor score against a different evaluation schema is refused | `PRODUCT-D2-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0621-001` | `BP-BLUEPRINT-0621-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-policy-helper.spec.ts::Graph tvet-placement policy helper BP-BLUEPRINT-0621-AC-001 enforces the configured assessment schema and independently required assessor roles` |
| US-92.6 The end date passing with disputed logs produces no automatic completion or grade | `PRODUCT-D2-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0622-001` | `BP-BLUEPRINT-0622-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-policy-helper.spec.ts::Graph tvet-placement policy helper BP-BLUEPRINT-0622-AC-001 publishes reasoned outcomes only and never infers completion or a 50/50 grade from the end date` |
| US-92.7 Changing supervisors after offline logs counts only exact-version authorized attestations | `PRODUCT-D2-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0623-001` | `BP-BLUEPRINT-0623-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-policy-helper.spec.ts::Graph tvet-placement policy helper BP-BLUEPRINT-0623-AC-001 counts only exact-version authorized attestations and preserves evidence on unsafe-site or device loss` |
| US-92.8 TVET and placement adversarial cases borrow no other family's evidence | `PRODUCT-D2-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0624-001` | `BP-BLUEPRINT-0624-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-policy-helper.spec.ts::Graph tvet-placement policy helper BP-BLUEPRINT-0624-AC-001 keeps placement verification cases independent and creates no completion from outage or early exit` |
| US-92.1 A placement lacking site safety, lawful work, insurance or safeguarding evidence cannot start | `PRODUCT-D3-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0617-001` | `BP-BLUEPRINT-0617-AC-001` | `JEST-CASE backend/src/tvet/tvet-industry.facade.spec.ts::TvetIndustryFacade BP-BLUEPRINT-0617-AC-001 blocks approval and start for each missing site or plan evidence class and names the gap` |
| US-92.2 Approval from stale base evidence or a conflicted actor is rejected | `PRODUCT-D3-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0618-001` | `BP-BLUEPRINT-0618-AC-001` | `JEST-CASE backend/src/tvet/tvet-attachments.service.spec.ts::TvetAttachmentsService approval BP-BLUEPRINT-0618-AC-001 rejects stale or conflicted approvals and returns one idempotent decision without setting approved directly` |
| US-92.3 Start after site approval was revoked is refused | `PRODUCT-D3-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0619-001` | `BP-BLUEPRINT-0619-AC-001` | `JEST-CASE backend/src/tvet/tvet-attachments.service.spec.ts::TvetAttachmentsService start BP-BLUEPRINT-0619-AC-001 refuses placement start after site approval is revoked until authority is revalidated` |
| US-92.4 A timestamped photo alone is an unverified claim | `PRODUCT-D3-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0620-001` | `BP-BLUEPRINT-0620-AC-001` | `JEST-CASE backend/src/tvet/tvet-logbook.service.spec.ts::TvetLogbookService BP-BLUEPRINT-0620-AC-001 stores a photo as an attributable unverified claim and requires the exact attestation version` |
| US-92.4 Employer outage keeps claims pending and a dispute never approves by timeout | `PRODUCT-D3-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0620-001` | `BP-BLUEPRINT-0623-FRESH021-AC-002` | `JEST-CASE backend/src/tvet/tvet-logbook-entries.service.spec.ts::TvetLogbookEntriesService BP-BLUEPRINT-0623-FRESH021-AC-002 keeps claims pending in an employer outage and stops attestations under replaced authority` |
| US-92.5 A 0-100 supervisor score against a different evaluation schema is refused | `PRODUCT-D3-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0621-001` | `BP-BLUEPRINT-0621-AC-001` | `JEST-CASE backend/src/tvet/tvet-attachments.service.spec.ts::TvetAttachmentsService assessment BP-BLUEPRINT-0621-AC-001 enforces the configured assessment schema and independently required assessor roles` |
| US-92.6 The end date passing with disputed logs produces no automatic completion or grade | `PRODUCT-D3-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0622-001` | `BP-BLUEPRINT-0622-AC-001` | `JEST-CASE backend/src/tvet/tvet.service.spec.ts::TvetService outcomes BP-BLUEPRINT-0622-AC-001 publishes reasoned outcomes only and never infers completion or a 50/50 grade from the end date` |
| US-92.7 Changing supervisors after offline logs counts only exact-version authorized attestations | `PRODUCT-D3-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0623-001` | `BP-BLUEPRINT-0623-AC-001` | `JEST-CASE backend/src/tvet/tvet-logbook-integrity.spec.ts::TVET logbook integrity BP-BLUEPRINT-0623-AC-001 counts only exact-version authorized attestations and preserves evidence on unsafe-site or device loss` |
| US-92.8 TVET and placement adversarial cases borrow no other family's evidence | `PRODUCT-D3-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0624-001` | `BP-BLUEPRINT-0624-AC-001` | `JEST-CASE backend/src/tvet/tvet-resource-organization-scope.spec.ts::TVET resource organization scope BP-BLUEPRINT-0624-AC-001 keeps placement verification cases independent and creates no completion from outage or early exit` |
| US-92.1 A placement lacking site safety, lawful work, insurance or safeguarding evidence cannot start | `PRODUCT-D4-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0617-001` | `BP-BLUEPRINT-0617-AC-001` | `VITEST-CASE apps/portal/src/pages/tvet/CreateAttachmentDialog.test.tsx::CreateAttachmentDialog BP-BLUEPRINT-0617-AC-001 blocks approval and start for each missing site or plan evidence class and names the gap` |
| US-92.2 Approval from stale base evidence or a conflicted actor is rejected | `PRODUCT-D4-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0618-001` | `BP-BLUEPRINT-0618-AC-001` | `JEST-CASE backend/src/tvet/tvet.controller.spec.ts::TvetController BP-BLUEPRINT-0618-AC-001 rejects stale or conflicted approvals and returns one idempotent decision without setting approved directly` |
| US-92.3 Start after site approval was revoked is refused | `PRODUCT-D4-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0619-001` | `BP-BLUEPRINT-0619-AC-001` | `JEST-CASE backend/src/tvet/tvet-edge-contracts.spec.ts::TVET edge contracts BP-BLUEPRINT-0619-AC-001 refuses placement start after site approval is revoked until authority is revalidated` |
| US-92.4 A timestamped photo alone is an unverified claim | `PRODUCT-D4-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0620-001` | `BP-BLUEPRINT-0620-AC-001` | `VITEST-CASE apps/portal/src/pages/tvet/AttachmentLogbooks.test.tsx::AttachmentLogbooks BP-BLUEPRINT-0620-AC-001 stores a photo as an attributable unverified claim and requires the exact attestation version` |
| US-92.4 Employer outage keeps claims pending and a dispute never approves by timeout | `PRODUCT-D4-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0620-001` | `BP-BLUEPRINT-0623-FRESH021-AC-002` | `JEST-CASE backend/src/tvet/tvet-logbook-entries.controller.spec.ts::TvetLogbookEntriesController BP-BLUEPRINT-0623-FRESH021-AC-002 keeps claims pending in an employer outage and stops attestations under replaced authority` |
| US-92.5 A 0-100 supervisor score against a different evaluation schema is refused | `PRODUCT-D4-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0621-001` | `BP-BLUEPRINT-0621-AC-001` | `JEST-CASE backend/src/tvet/tvet.controller.spec.ts::TvetController placement assessment BP-BLUEPRINT-0621-AC-001 enforces the configured assessment schema and independently required assessor roles` |
| US-92.6 The end date passing with disputed logs produces no automatic completion or grade | `PRODUCT-D4-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0622-001` | `BP-BLUEPRINT-0622-AC-001` | `VITEST-CASE apps/portal/src/pages/tvet/IndustryAttachments.test.tsx::IndustryAttachments BP-BLUEPRINT-0622-AC-001 publishes reasoned outcomes only and never infers completion or a 50/50 grade from the end date` |
| US-92.7 Changing supervisors after offline logs counts only exact-version authorized attestations | `PRODUCT-D4-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0623-001` | `BP-BLUEPRINT-0623-AC-001` | `JEST-CASE backend/src/tvet/tvet-instructor-access.spec.ts::TVET instructor access BP-BLUEPRINT-0623-AC-001 counts only exact-version authorized attestations and preserves evidence on unsafe-site or device loss` |
| US-92.8 TVET and placement adversarial cases borrow no other family's evidence | `PRODUCT-D4-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0624-001` | `BP-BLUEPRINT-0624-AC-001` | `JEST-CASE backend/src/tvet/tvet-instructor-scope.helper.spec.ts::TVET instructor scope helper BP-BLUEPRINT-0624-AC-001 keeps placement verification cases independent and creates no completion from outage or early exit` |
| US-92.1 A placement lacking site safety, lawful work, insurance or safeguarding evidence cannot start | `PRODUCT-D5-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0617-001` | `BP-BLUEPRINT-0617-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0617-AC-001 blocks approval and start for each missing site or plan evidence class and names the gap` |
| US-92.2 Approval from stale base evidence or a conflicted actor is rejected | `PRODUCT-D5-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0618-001` | `BP-BLUEPRINT-0618-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0618-AC-001 rejects stale or conflicted approvals and returns one idempotent decision without setting approved directly` |
| US-92.3 Start after site approval was revoked is refused | `PRODUCT-D5-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0619-001` | `BP-BLUEPRINT-0619-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0619-AC-001 refuses placement start after site approval is revoked until authority is revalidated` |
| US-92.4 A timestamped photo alone is an unverified claim | `PRODUCT-D5-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0620-001` | `BP-BLUEPRINT-0620-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0620-AC-001 stores a photo as an attributable unverified claim and requires the exact attestation version` |
| US-92.4 Employer outage keeps claims pending and a dispute never approves by timeout | `PRODUCT-D5-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0620-001` | `BP-BLUEPRINT-0623-FRESH021-AC-002` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0623-FRESH021-AC-002 keeps claims pending in an employer outage and stops attestations under replaced authority` |
| US-92.5 A 0-100 supervisor score against a different evaluation schema is refused | `PRODUCT-D5-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0621-001` | `BP-BLUEPRINT-0621-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0621-AC-001 enforces the configured assessment schema and independently required assessor roles` |
| US-92.6 The end date passing with disputed logs produces no automatic completion or grade | `PRODUCT-D5-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0622-001` | `BP-BLUEPRINT-0622-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0622-AC-001 publishes reasoned outcomes only and never infers completion or a 50/50 grade from the end date` |
| US-92.7 Changing supervisors after offline logs counts only exact-version authorized attestations | `PRODUCT-D5-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0623-001` | `BP-BLUEPRINT-0623-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0623-AC-001 counts only exact-version authorized attestations and preserves evidence on unsafe-site or device loss` |
| US-92.8 TVET and placement adversarial cases borrow no other family's evidence | `PRODUCT-D5-BPB-TVET-PLACEMENT` | `BP-BLUEPRINT-0624-001` | `BP-BLUEPRINT-0624-AC-001` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0624-AC-001 keeps placement verification cases independent and creates no completion from outage or early exit` |

---

## Agent implementation request

Copy when asking an implementation agent to build this feature (`@` this file):

```text
Implement Feature 92 from @features/feature-92-tvet-placement.md on branch `feature/92-tvet-placement` (branch from current `dev`; PR to `dev` only).

Work graph tasks PRODUCT-D2..D5-BPB-TVET-PLACEMENT in order. For each, make every anchor in the Test Coverage Map and in features/anchors/BPB-TVET-PLACEMENT.json real: write the failing test first at the named path and full name, watch it fail, then implement, then watch it pass. Never edit a generated file by hand (Supabase types/client, supabase/config.toml, generated OpenAPI clients); regenerate through the pinned scripts (`cd backend && npm run swagger:export`) and review the whole diff.
Respect CLAUDE.md: tenant plus school/resource predicates in every backend query (Prisma bypasses RLS), validated class-validator DTOs on every endpoint, pages of at most 100, MUI v7 only on web, Flutter Material 3/Cupertino native only, no direct Supabase business-data calls from any client, no queued arbitrary HTTP mutations, god-file caps (service <= 200 lines, controller <= 150, portal src <= 300; extract helpers).
Run the canonical backend verification (`docker info` first, then `node scripts/canonical-backend-verification.mjs run` and `check`) and the relevant portal/Flutter suites before claiming anything is fixed. Record the round in scripts/masterpiece/state.json with spec_clauses.
Do not implement behaviour not in this spec. A choice marked OPEN in Blueprint Reconciliation stays unimplemented (the operation stays absent or denied at the server) until its decision id is DECIDED.
```

**Reference updates for this feature** (existing reference homes only; there is no `features/reference/` directory and the series does not create one, cross-spec convention in `features/README.md`): `backend/openapi.json` and the generated TypeScript/Dart projections (regenerated through the pinned scripts, never hand-edited) (placement routes, error codes), `docs/database-schema.md` (evidence, placement, fact, log and attestation tables), the behaviour rules kept in this file (no date-driven completion, claims vs attestations, safety routing).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-TVET-PLACEMENT.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-TVET-PLACEMENT`: `backend/src/tvet/tvet-placement.controller.ts`, `backend/src/tvet/tvet-placement.helper.ts`, `backend/src/tvet/dto/tvet-placement.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map and `features/anchors/BPB-TVET-PLACEMENT.json` implemented and passing in its canonical check (JEST via the canonical backend verification; VITEST/PLAYWRIGHT/DART as named)
- [ ] Backend, portal and native work implemented per this spec (every **FR-00N** satisfied); success criteria **SC-00N** met
- [ ] migrations applied and reversible (`supabase/migrations/YYYYMMDDHHMMSS_description.sql`, RLS enabled, `tenant_id` on tenant-scoped tables); OpenAPI (`backend/openapi.json`) and generated TypeScript/Dart clients regenerated and freshness-checked
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong resource, stale or revoked authority, role-label-only claim)
- [ ] UX states (loading, empty, error, offline or online-only, denied, conflict, stale) and accessibility (WCAG 2.2 AA) verified for every enabled screen; list pages capped at 100 rows
- [ ] each mutation of the listed transitions proven by the mutation drill: remove one controlling guard, watch the named anchor fail, restore, watch it pass
- [ ] docs and living reference updated (API, data model, behaviour) in the same PR
- [ ] graph product completion recorded for D2..D5; release-profile status updated (see Release Status); no release claim made beyond that status
- [ ] static check proves zero direct writes to placement status outside the transition helper; the 50/50 `gradeAttachment` path and the comment-stamp logbook approval are removed or made read-only history
- [ ] a TVET file-policy and offline-scope decision is recorded before any attachment or native authoring is enabled

---

## Out of Scope

- Competency unit definition, assessment, reassessment and award rules: [feature-91](feature-91-tvet-competency.md).
- Transcript, GPA, standing and recognition projections that consume a published outcome: [feature-90](feature-90-transcript-gpa.md).
- Research supervision, thesis submission and examination (the other half of the 0624 verification family): BPB-RESEARCH-SUPERVISION, BPB-TERTIARY-EXAMINATION.
- File reserve/confirm/scan/attach lifecycle and offline sync engine: BPB-API-FILE-ISSUANCE, BPA-OFFLINE-RECOVERY, BPA-TYPED-OFFLINE, [feature-95](feature-95-workflow-files-offline-jobs.md).
- Employer-facing portal, job boards and alumni outcomes: BPB-ALUMNI-JOBS-COMMUNITY; payroll or stipends: BPA-PAYROLL.
- Any numeric duration, weighting, scale or frequency default (all are per-institution versioned data).

---

## Release Status

- FIRST_SCHOOL_PORTAL_V1: none of the nine rows is enabled; TVET, competency records and file uploads are outside the profile (profile sections 1, 5; OWNER-FILE-001). They are absent from navigation and denied at the server.
- Waiting on owner decisions: a TVET release profile and institution (not yet named), accreditor rule versions, file policy for evidence (OWNER-FILE-001 successor), native/offline scope (OWNER-UX-001 successor), ADR-007 acceptance for signed enablement; proposed decision id OWNER-TVET-001.
- Post-launch / full-scope: all placement behaviour, supervisor external principals, native offline authoring, emergency transfer workflows.

**Activation blockers from the register (generated).** 8 of the 8 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only together with the evidence, owner actions and observation window below; repository work alone ends at VERIFIED / CODE-CONVERGED and is reported as FIXED-NOT-LIVE where an owner action remains. This section claims nothing is implemented, enabled, lawful or healthy today.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**

- Each FR cites a PRODUCT_SPEC requirement id (`BP-BLUEPRINT-0617-001` .. `0624-001`) and each Gherkin scenario cites its PRODUCT_SPEC acceptance id; the Blueprint spans behind them (BLUEPRINT.md 5690-5771) are listed with their reconciliation candidates and classes in Blueprint Reconciliation.
- Current-state claims (free-text status, direct approve, 50/50 average, comment-stamp approval, "Kenya" default) were read from the live repo (`tvet-attachments.service.ts`, `tvet-logbook-approval.helper.ts`, `schema.prisma`) on 2026-10-09 and are labelled as deltas, not as requirements.
- Scope claims (TVET outside FIRST_SCHOOL_PORTAL_V1; files disabled; online-only) are taken from the release profile and the OWNER_DECISIONS record, not inferred.

**Evidence that would prove the specification wrong (falsifiers):**

- An accredited TVET institution's real placement rules contradict a modelled evidence class, log frequency or assessor-role structure (the spec assumes all are data; a rule that cannot be expressed as data falsifies the data-driven design).
- Observed site practice shows supervisors cannot reach any attestation surface (no device, no connectivity) so exact-version attestation is unusable; the portal/native split would need review.
- A lawful requirement in the first TVET country forbids storing the evidence classes or photos as modelled (LB-08 matrix) - the data model, not the behaviour, would change.
- Independent review finds a transition path that can set approved/started/completed without its named transition, or a reachable automatic completion.

### 2. Implementation conformance

Trace per requirement (approved outcome -> reviewed requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement | Acceptance criterion | Decision record | Implementation boundary | Independent evidence (D5 anchor) | Production signal | Recovery / containment |
|-------------|----------------------|-----------------|-------------------------|----------------------------------|-------------------|------------------------|
| `BP-BLUEPRINT-0617-001` | `BP-BLUEPRINT-0617-AC-001` | `DECISION::BP-BLUEPRINT-0617-001` | `PRODUCT-D3-BPB-TVET-PLACEMENT` / `PRODUCT-D4-BPB-TVET-PLACEMENT` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0617-AC-001 blocks approval and start for each missing site or plan evidence class and names the gap` | `placement_transition_total`, `placement_evidence_gap_open`, zero `completed` without a published outcome | disable operation via profile/restriction; append superseding outcome; emergency/transfer case |
| `BP-BLUEPRINT-0618-001` | `BP-BLUEPRINT-0618-AC-001` | `DECISION::BP-BLUEPRINT-0618-001` | `PRODUCT-D3-BPB-TVET-PLACEMENT` / `PRODUCT-D4-BPB-TVET-PLACEMENT` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0618-AC-001 rejects stale or conflicted approvals and returns one idempotent decision without setting approved directly` | `placement_transition_total`, `placement_evidence_gap_open`, zero `completed` without a published outcome | disable operation via profile/restriction; append superseding outcome; emergency/transfer case |
| `BP-BLUEPRINT-0619-001` | `BP-BLUEPRINT-0619-AC-001` | `DECISION::BP-BLUEPRINT-0619-001` | `PRODUCT-D3-BPB-TVET-PLACEMENT` / `PRODUCT-D4-BPB-TVET-PLACEMENT` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0619-AC-001 refuses placement start after site approval is revoked until authority is revalidated` | `placement_transition_total`, `placement_evidence_gap_open`, zero `completed` without a published outcome | disable operation via profile/restriction; append superseding outcome; emergency/transfer case |
| `BP-BLUEPRINT-0620-001` | `BP-BLUEPRINT-0620-AC-001` | `DECISION::BP-BLUEPRINT-0620-001` | `PRODUCT-D3-BPB-TVET-PLACEMENT` / `PRODUCT-D4-BPB-TVET-PLACEMENT` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0620-AC-001 stores a photo as an attributable unverified claim and requires the exact attestation version` | `placement_transition_total`, `placement_evidence_gap_open`, zero `completed` without a published outcome | disable operation via profile/restriction; append superseding outcome; emergency/transfer case |
| `BP-BLUEPRINT-0620-001` | `BP-BLUEPRINT-0623-FRESH021-AC-002` | `DECISION::BP-BLUEPRINT-0620-001` | `PRODUCT-D3-BPB-TVET-PLACEMENT` / `PRODUCT-D4-BPB-TVET-PLACEMENT` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0623-FRESH021-AC-002 keeps claims pending in an employer outage and stops attestations under replaced authority` | `placement_transition_total`, `placement_evidence_gap_open`, zero `completed` without a published outcome | disable operation via profile/restriction; append superseding outcome; emergency/transfer case |
| `BP-BLUEPRINT-0621-001` | `BP-BLUEPRINT-0621-AC-001` | `DECISION::BP-BLUEPRINT-0621-001` | `PRODUCT-D3-BPB-TVET-PLACEMENT` / `PRODUCT-D4-BPB-TVET-PLACEMENT` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0621-AC-001 enforces the configured assessment schema and independently required assessor roles` | `placement_transition_total`, `placement_evidence_gap_open`, zero `completed` without a published outcome | disable operation via profile/restriction; append superseding outcome; emergency/transfer case |
| `BP-BLUEPRINT-0622-001` | `BP-BLUEPRINT-0622-AC-001` | `DECISION::BP-BLUEPRINT-0622-001` | `PRODUCT-D3-BPB-TVET-PLACEMENT` / `PRODUCT-D4-BPB-TVET-PLACEMENT` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0622-AC-001 publishes reasoned outcomes only and never infers completion or a 50/50 grade from the end date` | `placement_transition_total`, `placement_evidence_gap_open`, zero `completed` without a published outcome | disable operation via profile/restriction; append superseding outcome; emergency/transfer case |
| `BP-BLUEPRINT-0623-001` | `BP-BLUEPRINT-0623-AC-001` | `DECISION::BP-BLUEPRINT-0623-001` | `PRODUCT-D3-BPB-TVET-PLACEMENT` / `PRODUCT-D4-BPB-TVET-PLACEMENT` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0623-AC-001 counts only exact-version authorized attestations and preserves evidence on unsafe-site or device loss` | `placement_transition_total`, `placement_evidence_gap_open`, zero `completed` without a published outcome | disable operation via profile/restriction; append superseding outcome; emergency/transfer case |
| `BP-BLUEPRINT-0624-001` | `BP-BLUEPRINT-0624-AC-001` | `DECISION::BP-BLUEPRINT-0624-001` | `PRODUCT-D3-BPB-TVET-PLACEMENT` / `PRODUCT-D4-BPB-TVET-PLACEMENT` | `JEST-CASE backend/src/common/graph-tvet-placement-acceptance.spec.ts::Graph tvet-placement acceptance BP-BLUEPRINT-0624-AC-001 keeps placement verification cases independent and creates no completion from outage or early exit` | `placement_transition_total`, `placement_evidence_gap_open`, zero `completed` without a published outcome | disable operation via profile/restriction; append superseding outcome; emergency/transfer case |

**Detect, contain, reverse:** detect through the signals above and the zero-automatic-completion alert; contain by removing the TVET operations from the profile or restricting the tenant (server-side, no client flag); reverse by appending superseding facts (never mutating attestations or outcomes) and by rolling back to the previous worker version against the additive schema.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2-D5 code and migrations written on `feature/92-tvet-placement`; every anchor exists at its named path and full name |
| VERIFIED | all anchors green on the exact tree under the canonical backend battery (and portal/Flutter suites where named); mutation drills recorded; coverage gate unchanged |
| CODE-CONVERGED | the content-addressed zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (`MASTERPIECE_WORKFLOW.md`); learning may change the contract only before the zero anchor |
| RELEASE-READY | the exact artifact, migrations (expand-only through the dual-write step), TVET profile with named institution and rule versions, file and offline decisions, recovery rehearsal (unsafe-site, device-loss) and security evidence (authz/IDOR negatives) are ready; none of this exists for the controlled first-school release because TVET is not in it |
| PRODUCTION-COMPLETE | after a TVET profile is enabled, the critical journeys (propose -> approve -> start -> log -> attest -> outcome) are healthy through the observation window with SLO signals, and every follow-up has an owner |

**FIXED-NOT-LIVE rule:** any item below that needs an owner or provider action is listed with its owner and is never reported as deployed or closed until that action is evidenced:

- Name the TVET institution, country, accreditor rule versions and evidence classes - owner: product owner (proposed OWNER-TVET-001).
- Decide the evidence file policy and scanner for attachments - owner: product + security (successor to OWNER-FILE-001).
- Decide native/offline scope and supervisor access model - owner: product (successor to OWNER-UX-001).
- Sign PROFILE-R1/R2 and, after ADR-007 acceptance, the release trust decisions for any profile that enables these rows - owner: accountable owner (LB-10).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
