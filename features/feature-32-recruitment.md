# Feature: Recruitment, Human Decisions, Offers and Hiring Conversion

**Feature ID:** 32
**BrightPath feature:** BPA-RECRUITMENT
**Branch pattern:** `feature/32-recruitment`
**Status:** Draft
**Created:** 2026-10-09
**Input:** A school hires through a versioned requisition, a data-minimised application, structured interviews and a recorded human decision, then an immutable offer and a single idempotent conversion into employment, so no tool ranks or rejects people automatically, no protected data is collected without authority and no hiring step creates access, payee or roles by side effect.
**Graph tasks:** PRODUCT-D1-BPA-RECRUITMENT (spec) · PRODUCT-D2..D5-BPA-RECRUITMENT (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [BPA-EMPLOYMENT-RELATIONSHIPS](feature-17-employment-relationships.md) (employment terms and the employment record created by conversion); [BPA-NATIVE-SESSION-CUSTODY](feature-26-native-session-custody.md) (feature 26, audit atomicity, legal matrix and file custody); [BPA-IDENTITY-RELATIONSHIPS](feature-21-identity-relationships.md) (invitation and person/principal binding)
**Related:** Feature 30 BPA-PRINCIPAL-CAPABILITIES (grants stay separate from hiring) and feature 29 BPA-PAYROLL (payee created once) are related, not prerequisites; BP-RECRUITMENT-CRITERIA-001 (AC-001, AC-002), BP-RECRUITMENT-DATA-MINIMIZATION-001 (AC-001, AC-002), BP-RECRUITMENT-HUMAN-DECISION-001 (AC-001, AC-002), BP-RECRUITMENT-ASSESSMENT-RIGHTS-001, BP-EMPLOYMENT-OFFER-001, BP-EMPLOYMENT-CONVERSION-001; BP-CAND-0219, 0223..0228; BP-LEGAL-001 (referenced); SHIPPING_SCOPE_DECISION item 5; CLAUDE.md rules 5, 6, 8; ADR-006; OWNER-FILE-001 and OWNER-INVITE-001 (referenced)

---

## User Stories

### US-32.1: Publish or supersede one versioned requisition
**As a** authorized school hiring actor  
**I want** to publish a requisition only when its purpose, essential criteria, location and terms, compensation range, reviewers, conflicts and approved outreach are complete  
**So that** applicants and reviewers share one approved version, edits invalidate stale review and supersession never decides anyone or sends outreach

**Priority:** P1  
**Independent test:** Publish a complete draft (one attributable outcome); try with a missing compensation range, a conflicted actor, a wrong school and a stale draft (each refused before publication); replay after a lost acknowledgement returns the same publication.  
**Acceptance scenarios:** see ### US-32.1 under Acceptance Criteria

### US-32.2: Submit a data-minimised application
**As a** prospective applicant (including one using a low-end phone or assistive technology)  
**I want** to submit the minimum accessible application for the exact published requisition  
**So that** my data is limited to what is lawfully necessary, a duplicate or lost response gives me one application, and submission creates no account, employee, offer or message

**Priority:** P1  
**Independent test:** Submit the minimum application; replay it; try a protected-trait field, an unauthorized file and a withdrawn requisition; observe one application identity, typed recoverable refusals and no other applicant exposed.  
**Acceptance scenarios:** see ### US-32.2 under Acceptance Criteria

### US-32.3: Interviews and background checks preserve accommodations and dispute rights
**As a** interviewer and applicant  
**I want** every interviewer to use the same approved criterion version with minimised notes, and any disputed background source to stay out of decisions until corrected  
**So that** accommodations are honored, protected evidence has a restricted audience and applicants can dispute inaccurate sources

**Priority:** P2  
**Independent test:** Two interviewers score against one criterion version; a disputed reference is attached and flagged; the decision view excludes it until the dispute process authorizes it.  
**Acceptance scenarios:** see ### US-32.3 under Acceptance Criteria

### US-32.4: Only an authorized human records a source-linked decision
**As a** conflict-checked reviewer  
**I want** to record one decision with reasons linked to the current criteria and permitted evidence  
**So that** no completeness check or calculation can rank, recommend, reject or infer culture fit, honesty or performance, and the applicant gets accessible notice, appeal and correction

**Priority:** P1  
**Independent test:** Run a completeness calculation (no decision results); record a decision as an authorized reviewer (stored with reasons); repeat as a conflicted or unauthorized reviewer and with stale evidence (refused); race two decisions (first stands, second refused).  
**Acceptance scenarios:** see ### US-32.4 under Acceptance Criteria

### US-32.5: Offers keep immutable terms and truthful delivery states
**As a** hiring approver and candidate  
**I want** offer, acceptance, withdrawal and rejection to be explicit idempotent states over versioned terms  
**So that** a race or lost response leaves one versioned outcome with accessible notice and appeal, and a notification failure neither changes the terms nor claims delivery

**Priority:** P1  
**Independent test:** Race accept, withdraw and reject with a lost response: exactly one versioned outcome; fail the notification: terms unchanged, delivery shown as failed.  
**Acceptance scenarios:** see ### US-32.5 under Acceptance Criteria

### US-32.6: Accepted hiring converts to employment exactly once
**As a** school administrator  
**I want** conversion of an accepted candidate to create one employment relationship, with no duplicate person, payee or role and no incidental access  
**So that** an ambiguous response, changed authority or abandoned onboarding is reconciled and recoverable

**Priority:** P1  
**Independent test:** Convert, lose the response, change the approver's authority, retry: one employment relationship, no duplicate person/payee/role; abandon midway: the conversion is visibly abandoned and recoverable.  
**Acceptance scenarios:** see ### US-32.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-EMPLOYMENT-CONVERSION-001): Converting an accepted candidate MUST create the employment relationship exactly once; an ambiguous response, duplicate identity, concurrent offer, changed authority or abandoned onboarding MUST reconcile without a duplicate person, employee, payee or role grant.
- **FR-002** (BP-EMPLOYMENT-CONVERSION-001): Hiring or employment status MUST NOT automatically create system access; conversion creates no role grant, and an abandoned conversion is explicit and recoverable.
- **FR-003** (BP-EMPLOYMENT-OFFER-001): Offer, acceptance, withdrawal and rejection MUST be explicit, idempotent states over versioned, immutable terms with accessible notice and correction/appeal behaviour.
- **FR-004** (BP-EMPLOYMENT-OFFER-001): A race among accept, withdraw and reject, or a lost response, MUST leave one versioned outcome; notification failure MUST NOT change the decision or accepted terms and MUST NOT fabricate delivery.
- **FR-005** (BP-RECRUITMENT-ASSESSMENT-RIGHTS-001): Interviews MUST use a structured, consistent criterion set at the same approved version for every interviewer, with reasonable accommodations, minimised notes kept separate from protected information.
- **FR-006** (BP-RECRUITMENT-ASSESSMENT-RIGHTS-001): Reference, background and safeguarding checks MUST require consent or other legal basis, a verified source, relevance, a correction/dispute process and a restricted audience; a disputed source MUST NOT influence a decision until the authorized correction or dispute process allows it.
- **FR-007** (BP-RECRUITMENT-CRITERIA-001): A requisition MUST be a versioned record with job purpose, essential criteria, lawful location and employment terms, compensation range, reviewer and decision actors, conflicts and approved outreach channels; publication MUST be refused unless every one is complete and current.
- **FR-008** (BP-RECRUITMENT-CRITERIA-001): Only the currently authorized employer/school actor under the approved job, employment and outreach policy MAY publish or supersede; publishing the exact approved draft MUST produce one attributable outcome, and replay or lost acknowledgement MUST resolve to the same publication.
- **FR-009** (BP-RECRUITMENT-CRITERIA-001): An edit MUST invalidate stale review; wrong employer/school, missing criteria or compensation/terms authority, a conflicted actor or a stale draft/policy MUST refuse before publication.
- **FR-010** (BP-RECRUITMENT-CRITERIA-001): Supersession MUST retain the prior version and MUST NOT submit applications, decide applicants or dispatch outreach; outreach uses its own separately admitted operation.
- **FR-011** (BP-RECRUITMENT-DATA-MINIMIZATION-001): An application MUST be a versioned record against a currently published requisition retaining only the specifically permitted fields and evidence for the employer/jurisdiction purpose; protected characteristics, family status, health/disability, photograph, religion, ethnicity, age, social-media activity, credit, criminal history and proxies MUST be absent from intake and reviewer packets unless a field-specific necessity, timing, reviewer, retention and accommodation/fairness authority is approved, and unexpected inputs MUST reject safely.
- **FR-012** (BP-RECRUITMENT-DATA-MINIMIZATION-001): The accessible minimum application MUST yield one durable application identity; duplicate, replayed or lost-response submission MUST reconcile that identity without merging people by matching contacts; a stale or withdrawn requisition or an unauthorized field or file MUST return a typed recoverable refusal without exposing another applicant.
- **FR-013** (BP-RECRUITMENT-DATA-MINIMIZATION-001): Accepted file references MUST be currently authorized and USABLE through the separate file contract; correction appends a version and withdrawal/retention follows the declared applicant-rights policy.
- **FR-014** (BP-RECRUITMENT-DATA-MINIMIZATION-001): Submission MUST create no learner admission, account, employee, offer, payee or role and MUST send no implicit communication.
- **FR-015** (BP-RECRUITMENT-HUMAN-DECISION-001): Screening MAY validate completeness and compute transparent factual criteria but MUST NOT automatically rank, recommend, reject or infer culture fit, personality, honesty or future performance; a calculation or missing field MUST NOT commit a decision.
- **FR-016** (BP-RECRUITMENT-HUMAN-DECISION-001): Only an authorized, conflict-checked human reviewer MAY record one decision with source-linked reasons against the exact application, requisition and reviewed-evidence versions, using the current published criteria and permitted evidence, independently of offer issuance and employment conversion.
- **FR-017** (BP-RECRUITMENT-HUMAN-DECISION-001): Stale evidence or criteria, an unauthorized or conflicted reviewer and conflicting concurrent decisions MUST refuse without overwriting the prior record; replay returns the same result.
- **FR-018** (BP-RECRUITMENT-HUMAN-DECISION-001): Accessible notice, appeal and correction MUST retain the original evidence and decision; recording a decision MUST NOT issue or accept an offer, convert employment, create grants or dispatch a notification.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-EMPLOYMENT-CONVERSION-001`, `BP-EMPLOYMENT-OFFER-001`, `BP-RECRUITMENT-CRITERIA-001`, `BP-RECRUITMENT-DATA-MINIMIZATION-001`, `BP-RECRUITMENT-HUMAN-DECISION-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-RECRUITMENT-ASSESSMENT-RIGHTS-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- No recruitment code exists in the repository today. The graph's D3/D4 write paths for BPA-RECRUITMENT are the neighbouring `backend/src/staff/**` and portal `pages/staff/**` files, so the recruitment module, its pages and tests are declared as `new_paths`; the catalogue write boundary needs amendment before implementation (open item).
- Recruitment is full-scope: none of the six requirements is in list A or B of FIRST_SCHOOL_PORTAL_V1. Staff are invited by administrators under `BP-INVITATION-ISSUE-001`; applicants, learners and guardians have no logins in V1 and no HR records are collected. The specification is complete so that later enablement is evidence work.
- The public applicant surface (careers page and application form) is not yet classified in `ROUTE_CLASSIFICATION.md`; this spec assumes a public, unauthenticated, rate-limited intake through the NestJS API with the page hosted on the portal or marketing surface - OPEN, decided with OWNER-UX-001 and a route-classification update.
- Uploaded evidence (CV, certificates) uses the backend-issued one-purpose file capability (OWNER-FILE-001; disabled in V1) and quarantine/scan contract; this feature never stores files or URLs in generic JSON.
- The legal matrix (LB-08) decides lawful basis, fields, retention, accommodation and fairness controls per employer-country; no list of allowed fields is invented here beyond "minimum, accessible, necessary".
- Outreach (job adverts, messages) is a separately admitted operation; this feature only records which channels are approved on a requisition.
- Catalogue operation ids are assigned by LB-09; paths are proposals.

## Edge Cases

- Applicant submits twice with the same email: contacts never merge people; replay returns the same application identity only when the idempotent intent matches; otherwise a separate application with duplicate-review flag for a human.
- Requisition superseded while applications are in review: prior version retained; reviewers see which version each application was made against; stale review is invalidated.
- Applicant discloses health information in a free-text field: the field is not offered; if text arrives anyway it is minimised and restricted, never in the reviewer packet by default.
- Applicant requests an accommodation for an interview: recorded separately from scoring; never visible in the decision packet.
- Reviewer is a relative of the applicant: conflict check blocks decision and routes to another reviewer.
- Two reviewers decide at once: one decision stands; the other is refused without overwriting.
- Reference check source disputes accuracy: flagged and excluded until the correction process finishes.
- Offer accepted by the candidate while withdrawn by the school at the same moment: one outcome by compare-and-set, the other sees the typed conflict.
- Conversion retried after the hiring approver left: authority is re-validated; a new approver completes; no duplicate employment.
- Candidate is already an employee, a parent or a learner's guardian elsewhere: person identity is verified and linked explicitly; never merged by name, phone or email.
- Applicant withdraws: processing stops and retention follows the declared policy; decisions remain as records of what happened.
- Notification service down: the decision and offer stand; delivery shows failed with an in-product way to view them.

## Success Criteria

- **SC-001**: Publishing is refused 100 percent of the time when any of purpose, essential criteria, location/terms, compensation range, reviewers/conflicts or approved outreach is missing; an edit invalidates stale review in 100 percent of cases.
- **SC-002**: In intake and reviewer packets, 0 fields from the protected/proxy list appear without a recorded field-level authority; unexpected inputs reject with a typed, safe refusal.
- **SC-003**: No automatic rank, recommendation, rejection or inference field exists anywhere in the API, database or UI; 0 decisions are committed by calculation.
- **SC-004**: A raced accept/withdraw/reject with a lost response leaves exactly 1 versioned offer outcome; a failed notification changes 0 terms.
- **SC-005**: A retried conversion after an ambiguous response creates exactly 1 employment relationship and 0 duplicate persons, payees or role grants.
- **SC-006**: Submission, decision, offer and conversion each create 0 accounts, role grants and messages that the operation does not own.
- **SC-007**: All 9 acceptance entries bound to this feature (one Gherkin scenario per distinct AC id) have an executable anchor in each of the four implementation tasks D2-D5 and a `SPEC-CASE requirement-trace` row in D1; `features/anchors/BPA-RECRUITMENT.json` and `check_specs.py` agree row for row.
- **SC-008**: No claim of enablement, availability or release-readiness is made by this feature; its Release Status section is the only statement of profile standing, and it is derived from `FIRST_SCHOOL_PORTAL_V1` and the owner decisions of 2026-10-07.

---

## Data Ownership & Isolation

Recruitment data is employment-sensitive personal data of non-members (applicants) and of staff.

| Rule | Requirement |
|---|---|
| **Tenant and school scope** | Requisitions, applications, assessments, decisions and offers carry `tenant_id` and the employer leaf-school scope (ADR-006); every read, count and write carries both predicates explicitly because backend Prisma bypasses RLS. A group-root actor never reads leaf applicant data without a leaf-scoped grant. |
| **Applicants** | An applicant reads only their own application, notices and appeal status through an applicant-scoped credential or link; never another applicant's data or a reviewer packet. |
| **Purpose partition** | Application data, accommodation, protected evidence, background checks, interview notes and decision reasons are separate purposes with separate audiences. No broadly readable "complete applicant profile". |
| **Capabilities** | Proposed names (final operation ids and the capability vocabulary come from the backend catalogue, LB-09, not from this table): `recruitment.requisition.publish`, `recruitment.application.review`, `recruitment.interview.score`, `recruitment.decision.record`, `recruitment.offer.issue`, `recruitment.offer.withdraw`, `recruitment.conversion.complete`, `recruitment.protected-evidence.read`. Role labels create no authority. |
| **Conflicts** | Reviewer conflicts are declared on the requisition and re-checked at decision time. |
| **No side-effect access** | Hiring, offer acceptance and conversion never create role grants or sessions; grants stay with feature 30. |
| **Operator** | The platform operator holds no recruitment capability. |
| **Stored-grant admission** (PROVISIONAL) | A staff recruitment route admits only a holder of a stored school grant of its capability, at the schools of that grant inside the actor's scope: a grant at one school never reaches another, a revoked or ended grant stops on the next request, a capability that needs a second factor is held only when the session proved one, and a support session holds nothing. A role label alone admits nothing. Public applicant intake stays disabled. |
| **Menu entries and catalogue rows** (PROVISIONAL) | Each of the six staff screens has a menu entry bound to the stored capability its act needs; a release build offers none. The staff routes, the paged list reads excepted, have disabled release-catalogue rows under the pending id `BP-RECRUITMENT-STAFF-OPERATE-001` (ledger BM-242). Offer acceptance and conversion are refused once the applicant has withdrawn; an offer row that names no application has no withdrawal to read and is handled as before (PROVISIONAL). |
| **Delegation ceiling** | A grantor cannot delegate a recruitment capability beyond their own scope or school. |

---

## Key Entities

- **Requisition**: versioned; job purpose, essential criteria, location/terms, compensation range, reviewers, conflicts, approved outreach channels; states draft, published, superseded, closed.
- **Application**: versioned against one requisition version; permitted fields, file references, applicant-rights state (submitted, corrected, withdrawn).
- **Applicant identity**: durable per application; links to a person only through explicit verification.
- **Criterion set / assessment**: approved criterion version, interviewer scores, minimised notes, accommodations (separate).
- **Background/reference check**: consent/basis, verified source, dispute state, restricted audience.
- **Decision**: reviewer, conflict-check receipt, reasons linked to criteria and evidence versions, supersession link.
- **Notice / appeal**: accessible notice record, appeal and correction trail.
- **Offer**: immutable versioned terms; states issued, accepted, rejected, withdrawn; delivery record separate.
- **Conversion**: employment relationship created once; abandoned/recoverable state; links to person, payee and (separately) grants.

---

## API Requirements

Proposed operations (no recruitment route exists today; `catalogue_operation_id` by LB-09; all disabled in FIRST_SCHOOL_PORTAL_V1). DTOs are class-validator validated with `whitelist` and `forbidNonWhitelisted` and length bounds that fit their columns, unknown fields rejected; every mutation carries the `Idempotency-Key` header (SECURITY_SPEC; `X-Idempotency-Key` only for legacy clients) plus a body `intent_id`, both bound to operation, actor/scope and semantic digest (a reused key with a different digest answers `409` with no effect); lists are cursor-paginated at most 100 per page with declared completeness; compensation amounts are exact decimal strings with an ISO 4217 currency code on the wire (`compensation_min`, `compensation_max`, `currency`), never JSON numbers, and `min <= max` is validated server-side.

Staff operations use the ADR-005 BFF session (opaque HttpOnly cookie plus CSRF contract; no provider token in browser JavaScript). Applicants have no BrightPath login in any current profile, so the "applicant credential" below is defined as follows (recommended default, OPEN item 5 under Dependencies): a one-purpose applicant capability token issued once per application at submission, bound to `(tenant_id, organization_id, application_id)` and to the operations correct, withdraw, read-own-status, appeal and offer response; at least 128 bits of entropy, stored only as a hash, never placed in a URL path or query string that reaches server logs (delivered in the confirmation screen and exchanged by `POST` body), expiring at the end of the declared applicant-rights retention period or on withdrawal, revocable by staff, and rate limited per token and per trusted-proxy IP. It never creates a BFF session, account or principal.

| Operation | Method and path (proposed) | Auth / predicate | Result and errors |
|---|---|---|---|
| Publish requisition | `POST /recruitment/requisitions/:id/publish` | `recruitment.requisition.publish` + tenant + school | 200 publication; 422 incomplete (`RECRUITMENT.REQUISITION.INCOMPLETE`); 409 stale draft; 403 conflicted |
| Supersede requisition | `POST /recruitment/requisitions/:id/supersede` | same | new version; prior retained |
| List requisitions | `GET /recruitment/requisitions` | `recruitment.application.review` or `recruitment.requisition.publish` + tenant + school | cursor-paginated, `limit` <= 100 |
| List published requisitions (public) | `GET /recruitment/public/requisitions` | anonymous; returns only published, open requisitions of schools whose profile enables intake | cursor-paginated, `limit` <= 100; no reviewer, conflict or compensation-authority fields |
| Application inbox / reviewer packet | `GET /recruitment/requisitions/:id/applications`, `GET /recruitment/applications/:id/packet` | `recruitment.application.review` + tenant + school + not conflicted | cursor-paginated, `limit` <= 100; packet projects only permitted fields; protected evidence only with `recruitment.protected-evidence.read` and a sensitive-read audit receipt |
| Submit application | `POST /recruitment/requisitions/:id/applications` | public + abuse controls (anonymous bucket by normalized trusted-proxy IP plus requisition, atomic counters shared across Vercel instances, fail closed on counter-store failure, sizes calibrated by LB-34); requisition must be published; request body capped (no file bytes, only capability references) | 201 application identity plus the applicant capability token (once); 409 replay mismatch; 422 unexpected field/file (`RECRUITMENT.APPLICATION.FIELD_NOT_PERMITTED`); 410 withdrawn requisition; 429 rate limited with `Retry-After` |
| Correct / withdraw application | `POST /recruitment/applications/:id/corrections`, `.../withdrawals` | applicant credential | appends version |
| Record interview score | `POST /recruitment/applications/:id/assessments` | `recruitment.interview.score` + criterion version | rejects different criterion version |
| Manage background check | `POST /recruitment/applications/:id/checks`, `.../checks/:cid/disputes` | restricted capability | dispute flag excludes source |
| Record decision | `POST /recruitment/applications/:id/decisions` | `recruitment.decision.record` + conflict check | 201 decision; 409 stale evidence/concurrent; 403 conflicted |
| Notice/appeal | `POST /recruitment/decisions/:id/appeals` | applicant credential | retains original |
| Offer lifecycle | `POST /recruitment/offers`, `.../accept`, `.../reject`, `.../withdraw` | capability or candidate credential | one versioned outcome; delivery separate |
| Complete conversion | `POST /recruitment/offers/:id/conversion` | `recruitment.conversion.complete` | 201/200 employment; abandoned state; reconcile by `intent_id` |

Errors use the single error envelope ([Feature 53 — API DTO and errors](feature-53-api-dto-errors.md)) with registered `ErrorCode` values in the repository's `DOMAIN.CATEGORY.SPECIFIC` form (`backend/src/common/errors/error-codes.ts`). Applicant reads return non-disclosing 404 for others' records, and an invalid, expired or revoked applicant token answers the same body as an unknown application. Authorization denials are logged with operation id, reason code and opaque scope hashes only, never applicant identifiers, contact data or request bodies (CLAUDE.md rule 8).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Portal (MUI v7)** under `/portal/staff/recruitment/*` (absent in V1): requisition list/editor with a completeness checklist and a Publish action disabled until complete; application inbox with factual completeness only (no score, rank or "recommended" column anywhere); reviewer packet showing only permitted evidence, conflict declaration and criterion version; interview scorecard (same criteria for all interviewers); decision form requiring reasons linked to criteria; offer composer with immutable term versions; conversion wizard (verify person link, create employment, confirm no access granted). States: loading, empty, error with correlation id, denied, offline ("recruitment needs a connection").

**Applicant (public, accessible form, mobile first; its component test lives under the non-staff `pages/careers/` test folder, not `pages/staff/`, because an applicant is not a staff principal and the hosting surface is still OPEN under OWNER-UX-001)**: minimal fields, plain language, progress save is server-side only after submit (no local draft in V1), upload via the backend-issued capability, clear message of what is collected and why, confirmation with application id, correction/withdrawal links and an accommodation contact. States: loading, validation errors that preserve entered text, closed/withdrawn requisition, rate-limited, offline.

Accessibility: WCAG 2.2 AA; keyboard-complete; screen-reader tested; 4.5:1 contrast; touch targets; low-bandwidth (no images required; photographs are not collected).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Tenant-scoped: every table below carries `tenant_id` and the employer leaf `organization_id` (ADR-006; the same leaf column name used by the other feature specs, not a separate `school_id`), with composite foreign keys so a child row cannot reference a parent in another leaf; RLS enabled; migrations only under `supabase/migrations/` (reversible, expand/contract). Column lists below omit those two columns where not shown, but they are required on every table.

- `recruitment_requisitions(id, tenant_id, organization_id, version, parent_id, status, purpose, essential_criteria jsonb(schema-validated), location, terms_ref, compensation_min/max numeric(20,4) (Prisma `@db.Decimal`, serialized as strings) + currency char(3), reviewer_ids, conflict_declarations, outreach_channels, published_at, published_by)`
- `recruitment_applications(id, tenant_id, organization_id, requisition_id, requisition_version, version, parent_id, applicant_ref, fields jsonb(allowlisted), file_refs, status)`; `applicant_identities(id, tenant_id, organization_id, contact_hash, person_id null)` - never merged by contact; `applicant_capabilities(application_id, token_hash, scopes, expires_at, revoked_at)` - token hash only, unique on `token_hash`.
- `recruitment_criteria_versions`, `recruitment_assessments(application_id, interviewer_id, criterion_version, scores, notes_minimised)`; `recruitment_accommodations` (separate table, separate audience)
- `recruitment_checks(application_id, basis, verified_source, status, dispute_state, audience)`
- `recruitment_decisions(id, application_id, application_version, requisition_version, evidence_digest, reviewer_id, conflict_receipt, outcome, reasons jsonb, supersedes_id)`; `recruitment_notices_appeals`
- `employment_offers(id, application_id, version, terms_digest, state)`, `offer_deliveries(offer_id, channel, state)` - delivery separate from state.
- `employment_conversions(id, offer_id, intent_id, employment_id null, person_id, payee_id null, state)` unique on (`offer_id`) for completed conversions.
- No column for protected traits unless a field-level authority record exists; `recruitment_field_authorities(field, necessity, timing, reviewer_audience, retention, fairness_control, approved_by)` is a control-plane class and gates field exposure.
- No ranking, score-sum, recommendation or "fit" column anywhere.

---

## Security, Privacy & Offline

**Threats.** Discriminatory collection; automated ranking creeping in; applicant enumeration and cross-applicant disclosure; reviewer conflict; tampered criteria after review; duplicate employment/payee/role; offer race; notification failure treated as delivery; public form abuse (bots, flooding); unsafe uploads; retention overrun.

**Controls.** Field allowlist with field-level authority records and safe rejection of unexpected inputs; no ranking schema; applicant-scoped credentials and non-disclosing lookups; conflict declarations re-checked at decision; versioned criteria and evidence digests; compare-and-set on offers; unique constraint for conversion; per-intent idempotency; rate limiting and abuse controls on public intake; file quarantine/scan contract; retention per legal matrix.

**PII classes.** Applicant contact and employment history (confidential); accommodation, health/disability, protected evidence (restricted, minimal); background-check data (restricted); decision reasons (confidential).

**Audit events (atomic with transitions).** Requisition publish/supersede, application submit/correct/withdraw, assessment recorded, dispute opened/resolved, decision recorded/appealed, offer issued/accepted/rejected/withdrawn, delivery result, conversion completed/abandoned, sensitive read of protected evidence.

**Offline-capable portion.** None. Recruitment is online-only: no draft is stored on a device in V1 (the applicant form saves nothing locally), no operation is queued or replayed; lost-connection input is lost and the UI says so. Recovery point: server-held acknowledged records only.

---

## Non-Functional Requirements

**Performance (profile evidence, not defaults).** Public application page and submit must work on a current, obtainable low-end Android phone on a constrained mobile network (page weight and time budgets are measured and recorded as profile evidence; no number asserted here); reviewer inbox paginates at most 100; publication/decision calls are single transactions.

**Scale.** A school of up to 150 staff posts a handful of requisitions at a time; applications per requisition bounded by a profile limit with explicit closed state; public intake rate-limited per requisition and per source.

**Availability / RPO / RTO.** Server RPO per LB-32; intake unavailability shows a clear retry message and never silently drops a submission (response loss resolves by idempotency). Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.

**Localisation.** English-only UI in V1; applicant form keyed for later languages and scripts; names stored as given (long, multi-part, mixed script); dates local; RTL-ready layout.

**Accessibility.** WCAG 2.2 AA including for applicants using assistive technology; accommodation contact on every page.

**Data retention.** Applicant data retention and deletion follow the declared applicant-rights policy per employer-country (no default number); unsuccessful-applicant data is not retained longer than the approved period; decisions needed for appeal are retained for the appeal period.

---

## Observability & Operations

- **Logs:** structured, redacted: operation, opaque ids, outcome, correlation id; never applicant names, contact data, free text, scores or reasons.
- **Metrics:** `recruitment_publish_refused_total{reason}`, `recruitment_field_rejected_total`, `recruitment_decision_refused_total{reason}`, `recruitment_offer_conflict_total`, `recruitment_conversion_abandoned_total`, `recruitment_public_intake_rate_limited_total`.
- **Alerts:** any schema/column resembling rank/score-sum/recommendation introduced (CI gate); public intake abuse spike; conversion abandoned older than the profile threshold; protected-evidence read outside its audience; applicant data in logs (scrub test).
- **Audit:** as in Security.
- **Runbooks:** "applicant dispute or correction request", "withdraw an offer after acceptance race", "abandoned conversion recovery", "public intake abuse".
- **Support tooling:** support can see states and counts; applicant content only under approved time-bound break-glass.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---|---|---|---|---|
| Network loss during application | client timeout | Message that submission may not have arrived; no local copy | Replay with same intent returns the one application identity | Resubmit safely |
| Duplicate submission | intent/digest match | Same confirmation | Same identity | none |
| Requisition withdrawn mid-form | status check at submit | Typed recoverable refusal | None created | Browse other requisitions |
| Concurrent decisions | compare-and-set | Second reviewer sees conflict | First stands; no overwrite | Record reasoned supersession if warranted |
| Stale evidence or criteria at decision | version compare | Refuse with what changed | none | Re-review |
| Revoked reviewer authority mid-flow | boundary re-check | Action removed | In-flight work refused | Reassign |
| Offer race (accept/withdraw/reject) | compare-and-set on version | Typed conflict for the loser | One versioned outcome | Re-read |
| Notification provider outage | delivery state | Delivery failed; in-product view still available | State unchanged | Resend as a new delivery operation |
| Conversion response lost / authority changed | intent + unique offer | Reconciling message | One employment | Retry; new approver completes |
| Onboarding abandoned | timer / explicit | Abandoned state with next step | No duplicate person/payee/role | Recover or close |

---

## Rollout, Migration & Feature Flags

- **Gating:** recruitment operations are absent/denied in FIRST_SCHOOL_PORTAL_V1; enablement needs the legal matrix entry (LB-08), approved field authorities, file contract (OWNER-FILE-001) if uploads are used, a route classification for the applicant surface and an owner receipt. Kill-switch per operation; public intake has its own switch.
- **Migration order (expand/contract):** (1) tables and field-authority catalogue; (2) staff-side requisition/decision; (3) conversion into the employment model from BPA-EMPLOYMENT-RELATIONSHIPS; (4) public intake last. All reversible.
- **Data import:** existing applicant lists are not imported by default; any import is a reviewed, hash-verified job that creates applications with provenance and requires the legal basis.
- **Rollback:** disable flags; records are append-only; never delete decisions needed for appeal.
- **Release order:** D2 policy boundary -> D3 primitives -> D4 journeys -> D5 acceptance.

---

## Dependencies, Risks & Open Questions

**Upstream:** BPA-EMPLOYMENT-RELATIONSHIPS, BPA-IDENTITY-RELATIONSHIPS, file contract (BPA-DURABLE-PROCESS), legal matrix (LB-08). **Downstream:** payroll payee creation (feature 29), grants (feature 30), staff directory.

| Risk | Mitigation |
|---|---|
| Discriminatory data or proxy collected | Field allowlist + field authority records + safe rejection |
| Automated ranking added later | No schema for rank/score-sum; CI gate; human-only decision API |
| Applicant enumeration | Non-disclosing lookups; applicant-scoped credentials |
| Duplicate employee/payee | Unique conversion per offer; explicit person linking |
| Public intake abuse | Rate limits, abuse controls, size caps |
| Employment-law differences per country | No defaults; approved profile only |

**Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (1) Where does the public applicant surface live (marketing vs portal)? Owner, OWNER-UX-001 and route classification. (2) Which fields have lawful authority in the first employer-country? Counsel, LB-08. (3) Are applicants supported at all in the first release? Owner (profile says no). (4) Amend graph write paths for the recruitment module: engineering lead. (5) OPEN: the applicant credential model (owner with OWNER-IDENTITY-001 / OWNER-INVITE-001 and a threat-model review before any intake is enabled); recommended default: the one-purpose hashed applicant capability token defined under API Requirements, with no applicant account or session. (6) OPEN: abuse control for anonymous intake beyond rate limits (challenge provider or none); owner with the provider lane; recommended default: no third-party challenge provider in the first enabling profile, rate limits plus body caps plus a per-requisition application ceiling with an explicit closed state.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-IDENTITY-001-EXTERNAL-CREDENTIALS** (DECIDED). Credential models for principals outside release-1 staff: alumni (48 b and e), applicants (32 Q5), external TVET supervisors (92 Q3). **Decided value:** None exists in release 1 (OWNER-INVITE-001 is staff-only, one mailbox per person). Later-profile designs, each gated by a threat-model review and its own profile cells: alumni bind through an invitation ceremony reusing the approved 72-hour expiry and 3-per-hour-per-purpose issue limit, with eligibility re-verified at acceptance; applicants get no account or session, only a one-purpose hashed applicant capability token scoped to their own application; external supervisors get an invitation-created account (feature 96) whose grant is limited to placement.attest and read of exactly the assigned placements, on the ADR-005 BFF session, expiring with the assignment or site approval, TOTP if the TVET risk review requires it.
- **O-32-1** (DECIDED). Where does a public applicant surface live, and are applicants supported in release 1 (32 Q1, Q3)? **Decided value:** Not in release 1. When a recruitment profile enables intake, it is a portal-hosted route behind the BFF and release admission; marketing stays static with no executable operation.
- **O-32-6** (DECIDED). Abuse control for anonymous applicant intake beyond rate limits. **Decided value:** No third-party challenge provider in the first enabling profile; rate limits, body caps, and a per-requisition application ceiling with an explicit closed state.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | What is proved | Anchor home |
|---|---|---|
| Unit (policy helper) | Requisition completeness, field-authority allowlist, no-rank rule, conflict rule | D2 `graph-recruitment-policy-helper.spec.ts` |
| Integration (real PostgreSQL) | Publication idempotency, application identity, criterion versioning, decision compare-and-set, offer state machine, conversion uniqueness | D3 `backend/src/staff/recruitment/*.spec.ts` (new), `staff-core-crud.service.spec.ts` (declared) |
| Contract | OpenAPI/clients expose no protected-trait or rank field; recruitment operations absent from the V1 profile projection | D3 shared contract suite |
| Component / page | Requisition editor, applicant form, scorecard, decision form | D4 `apps/portal/src/tests/pages/staff/recruitment/*.test.tsx` (new) |
| Journey (server) | Offer race, lost responses and conversion with changed authority | D4 `recruitment-hiring.journey.spec.ts` (new) |
| Acceptance | All 9 entries end to end | D5 `graph-recruitment-acceptance.spec.ts` |
| Security | Applicant IDOR/enumeration, cross-school, public-intake abuse, scrub test | D3-D5 |
| Accessibility | axe + keyboard + screen-reader pass for the applicant form | Playwright (new) |

**Gates:** canonical backend verification `run` then `check`; `bash scripts/ci-local-gates.sh`; coverage 99/99/99/81; `openapi-freshness`; semgrep ratchet (no rank-like identifiers, no applicant data in logger calls); god-file caps; spec-clause gates. **Mutation proof:** remove the field allowlist, the conflict check, the version compare or the unique conversion constraint and watch the matching anchor fail.

---

## DevSecOps & Supply Chain

**STRIDE.** Spoofing: someone applies as another person (no merge by contact; applicant credential). Tampering: criteria edited after review (versioned; stale review invalidated). Repudiation: atomic audit of decisions and offers. Information disclosure: applicant enumeration, protected evidence leak, logs (non-disclosing lookups, purpose partition, scrub test). Denial of service: flooding intake (rate limits, size caps, abuse controls). Elevation: hiring creating access (no grant side effects; separate operations).

**OWASP mapping.** API1 BOLA, API3 property-level (field allowlist), API4 resource consumption (public intake), API6 sensitive business flows (offer acceptance), API5; ASVS V4, V5 validation, V8, V13; privacy-by-design for minimisation.

**Tooling.** Semgrep: forbid identifiers matching rank/score-sum/recommend/fit in recruitment code and schema; forbid applicant fields in log calls; ratchet may not grow. Secrets: none new; file capability URLs never stored. Dependencies: none new; if a CAPTCHA or abuse-control provider is proposed it needs a provider-lane review (privacy, residency). SBOM unaffected. Least privilege: public intake uses a narrow service path that can only insert applications.

---

## Code Quality & Consistency

Layering: controller (DTO + Swagger) -> service -> helpers (`recruitment-requisition.helper`, `recruitment-application.helper`, `recruitment-decision.helper`, `recruitment-offer.helper`, `recruitment-conversion.helper`), services at most 200 lines, controllers 150. Errors via `DomainException` with registered codes in the repository format (`RECRUITMENT.REQUISITION.INCOMPLETE`, `RECRUITMENT.APPLICATION.FIELD_NOT_PERMITTED`, `RECRUITMENT.DECISION.REVIEWER_CONFLICTED`, `RECRUITMENT.OFFER.CONFLICT`). Reuse: `staff-core-create.helper.ts`, `staff-provisioning-context.helper.ts`, `staff-organization-scope.helper.ts`, `common/organization-scope.helper.ts`, `common/natural-key-lock.helper.ts`, `common/interceptors/idempotency.interceptor.ts`, `common/guards/app-throttler.guard.ts` for public intake, the existing portal staff page layout components. Portal files at most 300 lines. Generated code untouched. Consistent with features 29 (payee/payroll), 30 (grants), 26 (audit atomicity, legal matrix).

---

## UX Content, Design System & Accessibility

Web: MUI v7 (`sx`/`styled()`, existing theme tokens): `Stepper` for the conversion wizard, `Table` with filter and pagination for the inbox, `Dialog` for decision and offer withdrawal with required reasons, `Alert` for refusals. Applicant form: single column, large touch targets, plain language, visible purpose statement ("We ask only what we need to consider you for this job"), no photo or date-of-birth fields unless authorized, helpful errors that keep entered text. Microcopy examples: "This job is no longer accepting applications. Browse other open jobs." / "We could not confirm your submission. If you submit again we will not create a second application." Reviewer UI deliberately shows no score totals or ranking. Notice/appeal copy is plain and accessible. Localisation: keys; names accepted as written; RTL-ready logical layout. Low-bandwidth: server-rendered minimal page, no required images. WCAG 2.2 AA: keyboard, screen-reader labels, contrast 4.5:1, focus management in dialogs and errors, tested with axe, NVDA and TalkBack.

---

## Compliance & Data Governance

**Data classes.** Applicant personal data, employment history, qualifications, accommodation and health-adjacent data (restricted), background-check data (restricted), decision reasons. **Minimisation.** Allowlisted fields only; protected/proxy traits absent unless field-level authority exists. **Lawful basis / consent.** Per employer-country legal matrix (LB-08): legitimate interest, contract steps or consent for checks - no default here. **Retention and deletion.** Applicant-rights policy per country: unsuccessful applications deleted/anonymised after the approved period; decisions retained for the appeal period; legal hold supersedes. **Subject access / export / correction.** Applicants can view, correct (append version) and withdraw; access requests follow `BP-PRIVACY-RIGHTS-001` handling through the school as controller. **Cross-border.** Applicants and schools may be in different countries; transfer basis must be named. **Processor obligations.** No new processor in V1; any background-check or abuse-control vendor is a separately contracted processor. **Audit trail.** Atomic audit facts and sensitive-read receipts. Links: LB-08, OWNER-FILE-001, `BP-LEGAL-001`.

---

## Documentation & Support

Swagger decorators on all recruitment operations; regenerated OpenAPI and both clients; hiring guide for school administrators ("Publish, review, decide, offer, convert"); applicant help page ("What we collect and why", how to correct or withdraw, accommodation contact); runbooks listed under Observability; `ROUTE_CLASSIFICATION.md` entry for the applicant surface once decided; `RBAC.md` capability list; release notes state recruitment is disabled in the first release; reviewer training note on conflicts and the no-ranking rule; support script keyed by correlation id.

---

## Blueprint Reconciliation

BLUEPRINT.md 8.2 (Recruitment and hiring candidate, lines 1858-1884) and 8.1 (staff identity boundaries, line 1836) are the sources: `BP-CAND-0219` and `BP-CAND-0223..0228`, all `ACCEPTED` future specifications; canonical Blueprint approval still awaits the captured independent review.

### Source spans

| Candidate | BLUEPRINT.md lines | Section | Owning requirement | Reviewed outcome | Disposition |
|---|---|---|---|---|---|
| `BP-CAND-0219` | 1836-1837 | 8. Staff & HR Management > 8.1 Staff identity, employment and access boundaries > Independent proof | `BP-EMPLOYMENT-TERMS-001` | Employment relationships retain scoped effective terms. | ACCEPTED |
| `BP-CAND-0223` | 1860-1862 | 8. Staff & HR Management > 8.2 Recruitment and hiring candidate > Independent proof | `BP-RECRUITMENT-CRITERIA-001` | Recruitment requisitions state lawful criteria and decision authority. | ACCEPTED |
| `BP-CAND-0224` | 1863-1867 | 8. Staff & HR Management > 8.2 Recruitment and hiring candidate > Independent proof | `BP-LEGAL-001` | Recruitment intake excludes unnecessary protected/proxy fields. | ACCEPTED |
| `BP-CAND-0225` | 1868-1871 | 8. Staff & HR Management > 8.2 Recruitment and hiring candidate > Independent proof | `BP-RECRUITMENT-HUMAN-DECISION-001` | Hiring tools do not rank or decide people automatically. | ACCEPTED |
| `BP-CAND-0226` | 1872-1876 | 8. Staff & HR Management > 8.2 Recruitment and hiring candidate > Independent proof | `BP-RECRUITMENT-ASSESSMENT-RIGHTS-001` | Interviews and background checks preserve accommodations and dispute rights. | ACCEPTED |
| `BP-CAND-0227` | 1877-1879 | 8. Staff & HR Management > 8.2 Recruitment and hiring candidate > Independent proof | `BP-EMPLOYMENT-OFFER-001` | Employment offers retain immutable terms and truthful delivery states. | ACCEPTED |
| `BP-CAND-0228` | 1880-1884 | 8. Staff & HR Management > 8.2 Recruitment and hiring candidate > Independent proof | `BP-EMPLOYMENT-CONVERSION-001` | Accepted hiring conversion creates employment once without incidental grants. | ACCEPTED |

### Contradictions and resolutions

| # | BLUEPRINT.md / source statement | Conflicts with | Resolution | Status |
|---|---|---|---|---|
| C1 | BLUEPRINT.md 8.2 item 3: screening "may calculate transparent factual criteria" | Risk of drift into ranking | Allowed only as factual calculation shown to a human; no score/rank/recommend column; a calculation cannot commit a decision (AC-001/002 of HUMAN-DECISION) | Resolved |
| C2 | BLUEPRINT.md 8.2 item 1 "approved outreach channels" | No outreach provider admitted in V1; messages disabled (LB-07-COMMS) | Channels are recorded on the requisition only; sending is a separate admitted operation | Resolved (LB-07-COMMS) |
| C3 | Release profile: applicants have no logins and HR records are not collected in V1 | Recruitment rows exist in full scope | All six rows disabled/absent in V1; spec retained | Resolved (profile sections 2 and 5) |
| C4 | PRODUCT_SPEC `BP-RECRUITMENT-DATA-MINIMIZATION-AC-002`: "prospective applicant can submit" | No applicant identity model, route class or credential exists | A recommended applicant capability token and the public intake operations are specified under API Requirements; the credential model (open question 5) and route classification remain OPEN | OPEN (OWNER-UX-001; ROUTE_CLASSIFICATION.md update) |
| C5 | BLUEPRINT.md 8.1: hiring "never automatically creates system access" | `staff` creation helpers in the repo provision staff context | Conversion must call employment creation only; provisioning of access stays in grants/invitations | OPEN until D3 lands (decision OWNER-INVITE-001 / OWNER-GRANT-001) |
| C6 | Same criterion text appears in `BP-BLUEPRINT-0224-R01-AC-001` under BP-LEGAL-001 (feature 26) | Duplicate acceptance binding | Proved once here under DATA-MINIMIZATION-AC-001; feature 26 binds the legal-matrix side | Resolved |
| C7 | Graph write paths are the staff module; recruitment module is new | Anchors outside write paths | Declared `new_paths`; catalogue boundary amendment | OPEN (catalogue reconciliation of decision anchors `PRODUCT-D3-BPA-RECRUITMENT::decision` and `PRODUCT-D4-BPA-RECRUITMENT::decision` in PRODUCT_DEVELOPMENT_PLAN.md; owner: engineering lead) |

---

## Acceptance Criteria (Gherkin)

### US-32.1 — Publish or supersede one versioned requisition

#### Scenario: BP-RECRUITMENT-CRITERIA-AC-001: Publish a requisition only when versioned job purpose, essential criteria, location/terms

*   **Given** an authorized hiring actor at a school with a complete requisition draft and the approved job, employment and outreach policy
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, conflicted, unauthorized and cross-school actors and applicants
*   **When** a hiring actor tries to publish a requisition missing, in turn, its versioned job purpose, essential criteria, location/terms, compensation range, reviewers/conflicts and approved outreach, and then a fully complete one
*   **Then** each incomplete requisition is refused before publication
*   **And** the complete requisition publishes
*   **And** a later edit invalidates any stale review of the earlier version
*   **And** the outcome is recorded against `BP-RECRUITMENT-CRITERIA-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-RECRUITMENT-CRITERIA-AC-002: Given a complete approved requisition draft, the authorized actor publishes exactly that version

*   **Given** a complete approved requisition draft and the currently authorized employer/school actor
*   **When** the actor publishes, then replays the same request, then loses the acknowledgement and retries
*   **Then** exactly that version is published with one attributable outcome and replay resolves to the same publication
*   **And** a wrong employer or school, missing criteria, missing compensation/terms authority, a conflicted actor or a stale draft/policy refuses before publication
*   **And** superseding retains the prior version and does not submit applications, decide applicants or dispatch outreach
*   **And** any outreach uses its separately admitted operation
*   **And** the outcome is recorded against `BP-RECRUITMENT-CRITERIA-AC-002` and its evidence appears in the Test Coverage Map

---

### US-32.2 — Submit a data-minimised application

#### Scenario: BP-RECRUITMENT-DATA-MINIMIZATION-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo

*   **Given** no field-specific necessity, timing, reviewer or fairness authority exists for protected traits, photograph, family or health data, credit or social-media fields
*   **When** an application is submitted that includes those fields, and a reviewer packet is generated
*   **Then** those fields are absent from intake and from the reviewer packet
*   **And** unexpected inputs are rejected safely with a typed refusal and nothing is persisted
*   **And** the outcome is recorded against `BP-RECRUITMENT-DATA-MINIMIZATION-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-RECRUITMENT-DATA-MINIMIZATION-AC-002: A prospective applicant can submit the accessible minimum application for the exact published

*   **Given** an accessible minimum application form for an exact published requisition
*   **When** a prospective applicant submits it, replays it, loses the response and resubmits, and a second applicant uses the same contact detail
*   **Then** one durable application identity results and replay or lost-response submission reconciles that identity
*   **And** matching contacts never merge people
*   **And** a stale or withdrawn requisition, or an unauthorized field or file, returns a typed recoverable refusal without exposing another applicant
*   **And** accepted file references are currently authorized and USABLE through the separate file contract
*   **And** a correction appends a version and withdrawal and retention follow the declared applicant-rights policy
*   **And** submission creates no learner admission, account, employee, offer, payee or role and sends no implicit communication
*   **And** the outcome is recorded against `BP-RECRUITMENT-DATA-MINIMIZATION-AC-002` and its evidence appears in the Test Coverage Map

---

### US-32.3 — Interviews and background checks preserve accommodations and dispute rights

#### Scenario: BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001: Interviewers use the same approved criterion version and minimized notes

*   **Given** two interviewers, an approved criterion version and a background source that the applicant disputes
*   **When** both interviewers score and the decision packet is assembled
*   **Then** both use the same approved criterion version with minimised notes
*   **And** the disputed source cannot influence a decision until the authorized correction or dispute process allows it
*   **And** protected evidence is visible only to its restricted audience
*   **And** the outcome is recorded against `BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001` and its evidence appears in the Test Coverage Map

---

### US-32.4 — Only an authorized human records a source-linked decision

#### Scenario: BP-RECRUITMENT-HUMAN-DECISION-AC-001: A completeness or factual calculation cannot auto-rank, recommend

*   **Given** an application with permitted evidence against a published requisition and a candidate reviewer with or without authority and conflicts
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, conflicted, unauthorized and cross-school actors and applicants
*   **When** a completeness check or factual calculation runs on an application, and then an authorized conflict-checked human records a decision
*   **Then** the calculation cannot auto-rank, recommend, reject or infer culture fit, honesty or performance
*   **And** only the authorized human with a conflict check records the decision
*   **And** the decision carries source-linked reasons
*   **And** the outcome is recorded against `BP-RECRUITMENT-HUMAN-DECISION-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-RECRUITMENT-HUMAN-DECISION-AC-002: An authorized conflict-checked reviewer records one decision and its source-linked reasons using

*   **Given** permitted evidence, the current published criteria and the configured applicant response and accommodation process
*   **When** an authorized conflict-checked reviewer records a decision; separately a calculation, a missing field, stale evidence or criteria, an unauthorized or conflicted reviewer and two concurrent decisions are tried; the request is replayed
*   **Then** one decision with source-linked reasons is recorded and replay returns the same result
*   **And** a factual calculation or missing field cannot commit a decision
*   **And** stale evidence or criteria, an unauthorized or conflicted reviewer and conflicting concurrent decisions refuse without overwriting the prior record
*   **And** accessible notice, appeal and correction retain the original evidence and decision
*   **And** recording a decision does not issue or accept an offer, convert employment, create grants or dispatch a notification
*   **And** the outcome is recorded against `BP-RECRUITMENT-HUMAN-DECISION-AC-002` and its evidence appears in the Test Coverage Map

---

### US-32.5 — Offers keep immutable terms and truthful delivery states

#### Scenario: BP-EMPLOYMENT-OFFER-AC-001: Race accept/withdraw/reject with lost response

*   **Given** an issued offer with versioned terms
*   **When** accept, withdraw and reject race, the response to one of them is lost, and the notification provider fails
*   **Then** exactly one versioned offer outcome remains
*   **And** accessible notice and appeal are available
*   **And** the notification failure cannot change the accepted terms
*   **And** delivery is shown as failed rather than claimed
*   **And** the outcome is recorded against `BP-EMPLOYMENT-OFFER-AC-001` and its evidence appears in the Test Coverage Map

---

### US-32.6 — Accepted hiring converts to employment exactly once

#### Scenario: BP-EMPLOYMENT-CONVERSION-AC-001: Retry onboarding after ambiguous response and changed authority

*   **Given** an accepted offer and a hiring approver whose authority changes during onboarding
*   **When** onboarding is retried after an ambiguous response and the authority change
*   **Then** one employment relationship is reconciled
*   **And** no duplicate person, payee or role is created
*   **And** an abandoned conversion is explicit and recoverable
*   **And** the outcome is recorded against `BP-EMPLOYMENT-CONVERSION-AC-001` and its evidence appears in the Test Coverage Map

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows, in the same order, are in `features/anchors/BPA-RECRUITMENT.json`. D1 rows are specification traces; D2-D5 rows are executable. Anchors whose file is not in the task's declared write paths are listed under `new_paths` in the anchors file and in the open items of this feature.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| BP-EMPLOYMENT-CONVERSION-AC-001: Retry onboarding after ambiguous response and changed authority | D1 | `BP-EMPLOYMENT-CONVERSION-001` | `BP-EMPLOYMENT-CONVERSION-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-OFFER-AC-001: Race accept/withdraw/reject with lost response | D1 | `BP-EMPLOYMENT-OFFER-001` | `BP-EMPLOYMENT-OFFER-AC-001` | `SPEC-CASE requirement-trace` |
| BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001: Interviewers use the same approved criterion version and minimized notes | D1 | `BP-RECRUITMENT-ASSESSMENT-RIGHTS-001` | `BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001` | `SPEC-CASE requirement-trace` |
| BP-RECRUITMENT-CRITERIA-AC-001: Publish a requisition only when versioned job purpose, essential criteria, location/terms | D1 | `BP-RECRUITMENT-CRITERIA-001` | `BP-RECRUITMENT-CRITERIA-AC-001` | `SPEC-CASE requirement-trace` |
| BP-RECRUITMENT-DATA-MINIMIZATION-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo | D1 | `BP-RECRUITMENT-DATA-MINIMIZATION-001` | `BP-RECRUITMENT-DATA-MINIMIZATION-AC-001` | `SPEC-CASE requirement-trace` |
| BP-RECRUITMENT-HUMAN-DECISION-AC-001: A completeness or factual calculation cannot auto-rank, recommend | D1 | `BP-RECRUITMENT-HUMAN-DECISION-001` | `BP-RECRUITMENT-HUMAN-DECISION-AC-001` | `SPEC-CASE requirement-trace` |
| BP-RECRUITMENT-CRITERIA-AC-002: Given a complete approved requisition draft, the authorized actor publishes exactly that version | D1 | `BP-RECRUITMENT-CRITERIA-001` | `BP-RECRUITMENT-CRITERIA-AC-002` | `SPEC-CASE requirement-trace` |
| BP-RECRUITMENT-DATA-MINIMIZATION-AC-002: A prospective applicant can submit the accessible minimum application for the exact published | D1 | `BP-RECRUITMENT-DATA-MINIMIZATION-001` | `BP-RECRUITMENT-DATA-MINIMIZATION-AC-002` | `SPEC-CASE requirement-trace` |
| BP-RECRUITMENT-HUMAN-DECISION-AC-002: An authorized conflict-checked reviewer records one decision and its source-linked reasons using | D1 | `BP-RECRUITMENT-HUMAN-DECISION-001` | `BP-RECRUITMENT-HUMAN-DECISION-AC-002` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-CONVERSION-AC-001: Retry onboarding after ambiguous response and changed authority | D2 | `BP-EMPLOYMENT-CONVERSION-001` | `BP-EMPLOYMENT-CONVERSION-AC-001` | `JEST-CASE backend/src/common/graph-recruitment-policy-helper.spec.ts::policy: BP-EMPLOYMENT-CONVERSION-AC-001: Retry onboarding after ambiguous response and changed authority` |
| BP-EMPLOYMENT-OFFER-AC-001: Race accept/withdraw/reject with lost response | D2 | `BP-EMPLOYMENT-OFFER-001` | `BP-EMPLOYMENT-OFFER-AC-001` | `JEST-CASE backend/src/common/graph-recruitment-policy-helper.spec.ts::policy: BP-EMPLOYMENT-OFFER-AC-001: Race accept/withdraw/reject with lost response` |
| BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001: Interviewers use the same approved criterion version and minimized notes | D2 | `BP-RECRUITMENT-ASSESSMENT-RIGHTS-001` | `BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001` | `JEST-CASE backend/src/common/graph-recruitment-policy-helper.spec.ts::policy: BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001: Interviewers use the same approved criterion version and minimized notes` |
| BP-RECRUITMENT-CRITERIA-AC-001: Publish a requisition only when versioned job purpose, essential criteria, location/terms | D2 | `BP-RECRUITMENT-CRITERIA-001` | `BP-RECRUITMENT-CRITERIA-AC-001` | `JEST-CASE backend/src/common/graph-recruitment-policy-helper.spec.ts::policy: BP-RECRUITMENT-CRITERIA-AC-001: Publish a requisition only when versioned job purpose, essential criteria, location/terms` |
| BP-RECRUITMENT-DATA-MINIMIZATION-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo | D2 | `BP-RECRUITMENT-DATA-MINIMIZATION-001` | `BP-RECRUITMENT-DATA-MINIMIZATION-AC-001` | `JEST-CASE backend/src/common/graph-recruitment-policy-helper.spec.ts::policy: BP-RECRUITMENT-DATA-MINIMIZATION-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo` |
| BP-RECRUITMENT-HUMAN-DECISION-AC-001: A completeness or factual calculation cannot auto-rank, recommend | D2 | `BP-RECRUITMENT-HUMAN-DECISION-001` | `BP-RECRUITMENT-HUMAN-DECISION-AC-001` | `JEST-CASE backend/src/common/graph-recruitment-policy-helper.spec.ts::policy: BP-RECRUITMENT-HUMAN-DECISION-AC-001: A completeness or factual calculation cannot auto-rank, recommend` |
| BP-RECRUITMENT-CRITERIA-AC-002: Given a complete approved requisition draft, the authorized actor publishes exactly that version | D2 | `BP-RECRUITMENT-CRITERIA-001` | `BP-RECRUITMENT-CRITERIA-AC-002` | `JEST-CASE backend/src/common/graph-recruitment-policy-helper.spec.ts::policy: BP-RECRUITMENT-CRITERIA-AC-002: Given a complete approved requisition draft, the authorized actor publishes exactly that version` |
| BP-RECRUITMENT-DATA-MINIMIZATION-AC-002: A prospective applicant can submit the accessible minimum application for the exact published | D2 | `BP-RECRUITMENT-DATA-MINIMIZATION-001` | `BP-RECRUITMENT-DATA-MINIMIZATION-AC-002` | `JEST-CASE backend/src/common/graph-recruitment-policy-helper.spec.ts::policy: BP-RECRUITMENT-DATA-MINIMIZATION-AC-002: A prospective applicant can submit the accessible minimum application for the exact published` |
| BP-RECRUITMENT-HUMAN-DECISION-AC-002: An authorized conflict-checked reviewer records one decision and its source-linked reasons using | D2 | `BP-RECRUITMENT-HUMAN-DECISION-001` | `BP-RECRUITMENT-HUMAN-DECISION-AC-002` | `JEST-CASE backend/src/common/graph-recruitment-policy-helper.spec.ts::policy: BP-RECRUITMENT-HUMAN-DECISION-AC-002: An authorized conflict-checked reviewer records one decision and its source-linked reasons using` |
| BP-EMPLOYMENT-CONVERSION-AC-001: Retry onboarding after ambiguous response and changed authority | D3 | `BP-EMPLOYMENT-CONVERSION-001` | `BP-EMPLOYMENT-CONVERSION-AC-001` | `JEST-CASE backend/src/staff/staff-core-crud.service.spec.ts::primitive: BP-EMPLOYMENT-CONVERSION-AC-001: Retry onboarding after ambiguous response and changed authority` |
| BP-EMPLOYMENT-OFFER-AC-001: Race accept/withdraw/reject with lost response | D3 | `BP-EMPLOYMENT-OFFER-001` | `BP-EMPLOYMENT-OFFER-AC-001` | `JEST-CASE backend/src/staff/recruitment/recruitment-offer.spec.ts::primitive: BP-EMPLOYMENT-OFFER-AC-001: Race accept/withdraw/reject with lost response` |
| BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001: Interviewers use the same approved criterion version and minimized notes | D3 | `BP-RECRUITMENT-ASSESSMENT-RIGHTS-001` | `BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001` | `JEST-CASE backend/src/staff/recruitment/recruitment-assessment.spec.ts::primitive: BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001: Interviewers use the same approved criterion version and minimized notes` |
| BP-RECRUITMENT-CRITERIA-AC-001: Publish a requisition only when versioned job purpose, essential criteria, location/terms | D3 | `BP-RECRUITMENT-CRITERIA-001` | `BP-RECRUITMENT-CRITERIA-AC-001` | `JEST-CASE backend/src/staff/recruitment/recruitment-requisition.spec.ts::primitive: BP-RECRUITMENT-CRITERIA-AC-001: Publish a requisition only when versioned job purpose, essential criteria, location/terms` |
| BP-RECRUITMENT-DATA-MINIMIZATION-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo | D3 | `BP-RECRUITMENT-DATA-MINIMIZATION-001` | `BP-RECRUITMENT-DATA-MINIMIZATION-AC-001` | `JEST-CASE backend/src/staff/recruitment/recruitment-application.spec.ts::primitive: BP-RECRUITMENT-DATA-MINIMIZATION-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo` |
| BP-RECRUITMENT-HUMAN-DECISION-AC-001: A completeness or factual calculation cannot auto-rank, recommend | D3 | `BP-RECRUITMENT-HUMAN-DECISION-001` | `BP-RECRUITMENT-HUMAN-DECISION-AC-001` | `JEST-CASE backend/src/staff/recruitment/recruitment-decision.spec.ts::primitive: BP-RECRUITMENT-HUMAN-DECISION-AC-001: A completeness or factual calculation cannot auto-rank, recommend` |
| BP-RECRUITMENT-CRITERIA-AC-002: Given a complete approved requisition draft, the authorized actor publishes exactly that version | D3 | `BP-RECRUITMENT-CRITERIA-001` | `BP-RECRUITMENT-CRITERIA-AC-002` | `JEST-CASE backend/src/staff/recruitment/recruitment-requisition.spec.ts::primitive: BP-RECRUITMENT-CRITERIA-AC-002: Given a complete approved requisition draft, the authorized actor publishes exactly that version` |
| BP-RECRUITMENT-DATA-MINIMIZATION-AC-002: A prospective applicant can submit the accessible minimum application for the exact published | D3 | `BP-RECRUITMENT-DATA-MINIMIZATION-001` | `BP-RECRUITMENT-DATA-MINIMIZATION-AC-002` | `JEST-CASE backend/src/staff/recruitment/recruitment-application.spec.ts::primitive: BP-RECRUITMENT-DATA-MINIMIZATION-AC-002: A prospective applicant can submit the accessible minimum application for the exact published` |
| BP-RECRUITMENT-HUMAN-DECISION-AC-002: An authorized conflict-checked reviewer records one decision and its source-linked reasons using | D3 | `BP-RECRUITMENT-HUMAN-DECISION-001` | `BP-RECRUITMENT-HUMAN-DECISION-AC-002` | `JEST-CASE backend/src/staff/recruitment/recruitment-decision.spec.ts::primitive: BP-RECRUITMENT-HUMAN-DECISION-AC-002: An authorized conflict-checked reviewer records one decision and its source-linked reasons using` |
| BP-EMPLOYMENT-CONVERSION-AC-001: Retry onboarding after ambiguous response and changed authority | D4 | `BP-EMPLOYMENT-CONVERSION-001` | `BP-EMPLOYMENT-CONVERSION-AC-001` | `JEST-CASE backend/src/staff/recruitment/recruitment-hiring.journey.spec.ts::journey: BP-EMPLOYMENT-CONVERSION-AC-001: Retry onboarding after ambiguous response and changed authority` |
| BP-EMPLOYMENT-OFFER-AC-001: Race accept/withdraw/reject with lost response | D4 | `BP-EMPLOYMENT-OFFER-001` | `BP-EMPLOYMENT-OFFER-AC-001` | `JEST-CASE backend/src/staff/recruitment/recruitment-hiring.journey.spec.ts::journey: BP-EMPLOYMENT-OFFER-AC-001: Race accept/withdraw/reject with lost response` |
| BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001: Interviewers use the same approved criterion version and minimized notes | D4 | `BP-RECRUITMENT-ASSESSMENT-RIGHTS-001` | `BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/staff/recruitment/InterviewScorecard.test.tsx::journey: BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001: Interviewers use the same approved criterion version and minimized notes` |
| BP-RECRUITMENT-CRITERIA-AC-001: Publish a requisition only when versioned job purpose, essential criteria, location/terms | D4 | `BP-RECRUITMENT-CRITERIA-001` | `BP-RECRUITMENT-CRITERIA-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/staff/recruitment/RequisitionPublish.test.tsx::journey: BP-RECRUITMENT-CRITERIA-AC-001: Publish a requisition only when versioned job purpose, essential criteria, location/terms` |
| BP-RECRUITMENT-DATA-MINIMIZATION-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo | D4 | `BP-RECRUITMENT-DATA-MINIMIZATION-001` | `BP-RECRUITMENT-DATA-MINIMIZATION-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/careers/ApplicationIntake.test.tsx::journey: BP-RECRUITMENT-DATA-MINIMIZATION-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo` |
| BP-RECRUITMENT-HUMAN-DECISION-AC-001: A completeness or factual calculation cannot auto-rank, recommend | D4 | `BP-RECRUITMENT-HUMAN-DECISION-001` | `BP-RECRUITMENT-HUMAN-DECISION-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/staff/recruitment/ApplicantDecision.test.tsx::journey: BP-RECRUITMENT-HUMAN-DECISION-AC-001: A completeness or factual calculation cannot auto-rank, recommend` |
| BP-RECRUITMENT-CRITERIA-AC-002: Given a complete approved requisition draft, the authorized actor publishes exactly that version | D4 | `BP-RECRUITMENT-CRITERIA-001` | `BP-RECRUITMENT-CRITERIA-AC-002` | `VITEST-CASE apps/portal/src/tests/pages/staff/recruitment/RequisitionPublish.test.tsx::journey: BP-RECRUITMENT-CRITERIA-AC-002: Given a complete approved requisition draft, the authorized actor publishes exactly that version` |
| BP-RECRUITMENT-DATA-MINIMIZATION-AC-002: A prospective applicant can submit the accessible minimum application for the exact published | D4 | `BP-RECRUITMENT-DATA-MINIMIZATION-001` | `BP-RECRUITMENT-DATA-MINIMIZATION-AC-002` | `VITEST-CASE apps/portal/src/tests/pages/careers/ApplicationIntake.test.tsx::journey: BP-RECRUITMENT-DATA-MINIMIZATION-AC-002: A prospective applicant can submit the accessible minimum application for the exact published` |
| BP-RECRUITMENT-HUMAN-DECISION-AC-002: An authorized conflict-checked reviewer records one decision and its source-linked reasons using | D4 | `BP-RECRUITMENT-HUMAN-DECISION-001` | `BP-RECRUITMENT-HUMAN-DECISION-AC-002` | `VITEST-CASE apps/portal/src/tests/pages/staff/recruitment/ApplicantDecision.test.tsx::journey: BP-RECRUITMENT-HUMAN-DECISION-AC-002: An authorized conflict-checked reviewer records one decision and its source-linked reasons using` |
| BP-EMPLOYMENT-CONVERSION-AC-001: Retry onboarding after ambiguous response and changed authority | D5 | `BP-EMPLOYMENT-CONVERSION-001` | `BP-EMPLOYMENT-CONVERSION-AC-001` | `JEST-CASE backend/src/common/graph-recruitment-acceptance.spec.ts::acceptance: BP-EMPLOYMENT-CONVERSION-AC-001: Retry onboarding after ambiguous response and changed authority` |
| BP-EMPLOYMENT-OFFER-AC-001: Race accept/withdraw/reject with lost response | D5 | `BP-EMPLOYMENT-OFFER-001` | `BP-EMPLOYMENT-OFFER-AC-001` | `JEST-CASE backend/src/common/graph-recruitment-acceptance.spec.ts::acceptance: BP-EMPLOYMENT-OFFER-AC-001: Race accept/withdraw/reject with lost response` |
| BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001: Interviewers use the same approved criterion version and minimized notes | D5 | `BP-RECRUITMENT-ASSESSMENT-RIGHTS-001` | `BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001` | `JEST-CASE backend/src/common/graph-recruitment-acceptance.spec.ts::acceptance: BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001: Interviewers use the same approved criterion version and minimized notes` |
| BP-RECRUITMENT-CRITERIA-AC-001: Publish a requisition only when versioned job purpose, essential criteria, location/terms | D5 | `BP-RECRUITMENT-CRITERIA-001` | `BP-RECRUITMENT-CRITERIA-AC-001` | `JEST-CASE backend/src/common/graph-recruitment-acceptance.spec.ts::acceptance: BP-RECRUITMENT-CRITERIA-AC-001: Publish a requisition only when versioned job purpose, essential criteria, location/terms` |
| BP-RECRUITMENT-DATA-MINIMIZATION-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo | D5 | `BP-RECRUITMENT-DATA-MINIMIZATION-001` | `BP-RECRUITMENT-DATA-MINIMIZATION-AC-001` | `JEST-CASE backend/src/common/graph-recruitment-acceptance.spec.ts::acceptance: BP-RECRUITMENT-DATA-MINIMIZATION-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo` |
| BP-RECRUITMENT-HUMAN-DECISION-AC-001: A completeness or factual calculation cannot auto-rank, recommend | D5 | `BP-RECRUITMENT-HUMAN-DECISION-001` | `BP-RECRUITMENT-HUMAN-DECISION-AC-001` | `JEST-CASE backend/src/common/graph-recruitment-acceptance.spec.ts::acceptance: BP-RECRUITMENT-HUMAN-DECISION-AC-001: A completeness or factual calculation cannot auto-rank, recommend` |
| BP-RECRUITMENT-CRITERIA-AC-002: Given a complete approved requisition draft, the authorized actor publishes exactly that version | D5 | `BP-RECRUITMENT-CRITERIA-001` | `BP-RECRUITMENT-CRITERIA-AC-002` | `JEST-CASE backend/src/common/graph-recruitment-acceptance.spec.ts::acceptance: BP-RECRUITMENT-CRITERIA-AC-002: Given a complete approved requisition draft, the authorized actor publishes exactly that version` |
| BP-RECRUITMENT-DATA-MINIMIZATION-AC-002: A prospective applicant can submit the accessible minimum application for the exact published | D5 | `BP-RECRUITMENT-DATA-MINIMIZATION-001` | `BP-RECRUITMENT-DATA-MINIMIZATION-AC-002` | `JEST-CASE backend/src/common/graph-recruitment-acceptance.spec.ts::acceptance: BP-RECRUITMENT-DATA-MINIMIZATION-AC-002: A prospective applicant can submit the accessible minimum application for the exact published` |
| BP-RECRUITMENT-HUMAN-DECISION-AC-002: An authorized conflict-checked reviewer records one decision and its source-linked reasons using | D5 | `BP-RECRUITMENT-HUMAN-DECISION-001` | `BP-RECRUITMENT-HUMAN-DECISION-AC-002` | `JEST-CASE backend/src/common/graph-recruitment-acceptance.spec.ts::acceptance: BP-RECRUITMENT-HUMAN-DECISION-AC-002: An authorized conflict-checked reviewer records one decision and its source-linked reasons using` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file and its anchors file):

```text
Implement Feature 32 from @features/feature-32-recruitment.md on branch `feature/32-recruitment`.

Use @features/anchors/BPA-RECRUITMENT.json as the executable contract: every row is a test in the named file with the quoted case name; files outside a task's declared write paths are in `new_paths` and must be created (recruitment module under backend/src/staff/recruitment/, portal tests under apps/portal/src/tests/pages/staff/recruitment/).
Order: policy helper (D2) -> requisition, application, assessment, decision, offer and conversion primitives (D3) -> portal reviewer/offer/conversion pages and applicant form (D4) -> acceptance (D5).
Rules: tenant and employer-school predicates on every query; field allowlist with safe rejection; NO rank, score-sum, recommendation or fit field anywhere; human-only decisions with conflict checks; conversion creates no access, grants or payee beyond its own operation; applicant data never in logs.
Regenerate OpenAPI/clients through the pinned scripts; canonical backend verification `run` then `check`; god-file caps apply.
Do not implement behavior not in this spec.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-RECRUITMENT.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-RECRUITMENT`: `backend/src/staff/recruitment/recruitment-application.helper.ts`, `backend/src/staff/recruitment/recruitment-assessment.helper.ts`, `backend/src/staff/recruitment/recruitment-decision.helper.ts`, `backend/src/staff/recruitment/recruitment-offer.helper.ts`, `backend/src/staff/recruitment/recruitment-requisition.helper.ts`, `backend/src/staff/recruitment/recruitment.module.ts`, `backend/src/staff/recruitment/recruitment.controller.ts`, `backend/src/staff/recruitment/recruitment.service.ts`, `backend/src/staff/recruitment/dto/recruitment.dto.ts`
- `PRODUCT-D4-BPA-RECRUITMENT`: `apps/portal/src/pages/careers/ApplicationIntake.tsx`, `apps/portal/src/pages/staff/recruitment/ApplicantDecision.tsx`, `apps/portal/src/pages/staff/recruitment/InterviewScorecard.tsx`, `apps/portal/src/pages/staff/recruitment/RequisitionPublish.tsx`, `apps/portal/src/routes/admin.routes.tsx`, `apps/portal/src/routes/shared.routes.tsx`

---

## Definition of Done

- [ ] every anchor in `features/anchors/BPA-RECRUITMENT.json` implemented and passing in its canonical check (D2 helper spec, D3 primitives, D4 journeys, D5 acceptance); no anchor weakened to pass
- [ ] migrations applied and reversible; OpenAPI + generated TypeScript and Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (two tenants, two sibling leaves, separately constructed authorized and forbidden actors)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] a schema/OpenAPI/UI scan proves no rank, score-sum, recommendation or fit field exists (CI gate) and the decision API accepts only an authorized human reviewer
- [ ] protected-trait and proxy fields are absent from intake and reviewer packets in the generated OpenAPI and rendered forms; unexpected inputs reject safely
- [ ] conversion uniqueness proved with a revert/restore of the unique constraint and the idempotency check
- [ ] applicant data absent from logs and analytics (scrub test over the full journey)

---

## Out of Scope

- Employment terms, onboarding records and offboarding: [BPA-EMPLOYMENT-RELATIONSHIPS](feature-17-employment-relationships.md), [BPA-EMPLOYMENT-PROTECTED-DECISIONS](feature-16-employment-protected-decisions.md).
- Payroll payee and compensation use after hire: feature 29 [BPA-PAYROLL](feature-29-payroll.md).
- Role/capability grants for the new employee: feature 30 [BPA-PRINCIPAL-CAPABILITIES](feature-30-principal-capabilities.md).
- Invitation and account binding: [BPA-IDENTITY-RELATIONSHIPS](feature-21-identity-relationships.md), [BPA-AUTH-CEREMONIES](feature-05-auth-ceremonies.md).
- File reservation, scan and attachment machinery: [BPA-DURABLE-PROCESS](feature-15-durable-process.md) (`BP-FILE-*`).
- Outreach dispatch and notification providers: [BPA-COMMUNICATION-MODERATION](feature-09-communication-moderation.md), [BPB-PROVIDER-MONEY-MESSAGES-IDENTITY](feature-75-provider-money-messages-identity.md).
- Learner admissions (`BP-APPLICATION-SUBMIT-001`): [BPA-ADMISSIONS](feature-04-admissions.md) - a recruitment application never creates a learner admission.
- Background-check vendors and safeguarding vetting integrations: provider lane, post-launch.
- Any automated screening, ranking, scoring or AI assistance: out of scope and prohibited by this spec.

---

## Release Status

| Row | Standing in FIRST_SCHOOL_PORTAL_V1 | Evidence |
|---|---|---|
| `BP-RECRUITMENT-CRITERIA-001`, `-DATA-MINIMIZATION-001`, `-HUMAN-DECISION-001`, `-ASSESSMENT-RIGHTS-001`, `BP-EMPLOYMENT-OFFER-001`, `BP-EMPLOYMENT-CONVERSION-001` | **Disabled**: not in lists A, B or C; part of the 614 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows with no reachable success path (`BP-RELEASE-AC-001`) | Profile section 3 |
| Applicant logins | None (staff-only cohort) | Profile section 2 |
| HR records, national ID | Not collected in V1 | Profile section 5 |
| Outreach/SMS/email for hiring | None | Profile section 8 |

**Waiting on owner decisions:** whether hiring joins any release, applicant surface location (OWNER-UX-001), lawful field authority and retention (LB-08), file uploads (OWNER-FILE-001). **Post-launch:** each country's field authorities, applicant credentials, public intake and the conversion into the employment model.

### Register standing of each bound requirement

Generated from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (sections 3A, 3B, 3C and the control-prerequisite list); the register disposition `APPROVED_REQUIREMENT` is a preparer's label, not approval.

| Requirement | Kind | Register profile | FIRST_SCHOOL_PORTAL_V1 standing |
|---|---|---|---|
| `BP-EMPLOYMENT-CONVERSION-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-EMPLOYMENT-OFFER-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-RECRUITMENT-ASSESSMENT-RIGHTS-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-RECRUITMENT-CRITERIA-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-RECRUITMENT-DATA-MINIMIZATION-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-RECRUITMENT-HUMAN-DECISION-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |

**Activation blockers from the register (generated).** 6 of the 6 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? This section answers it for this feature without claiming any state the evidence does not yet support.

### 1. Specification integrity

Evidence: nine PRODUCT_SPEC acceptance entries across six requirements; BLUEPRINT.md 8.2 and 8.1 (`BP-CAND-0219`, `0223..0228`, ACCEPTED); SHIPPING_SCOPE_DECISION item 5; FIRST_SCHOOL_PORTAL_V1 sections 2 and 5 (no applicants, no HR records); CLAUDE.md rules 5 and 8. Limits stated: no lawful field list is invented (LB-08 decides); the applicant surface and credential are unresolved (Blueprint Reconciliation C4); no recruitment code exists to observe.

**Falsifiers (evidence that would prove this specification wrong):**

- A reviewer, report or API consumer can obtain a rank, score total, recommendation or "fit" value, or a decision can be committed by calculation.
- A protected or proxy field reaches intake storage or a reviewer packet without a recorded field-level authority.
- Two concurrent offer actions or a retried conversion produce two outcomes or two employment records.
- Counsel in the first employer-country requires a consent or notice flow this design cannot provide.
- Real applicants on low-end phones cannot complete the minimum application (usability evidence contradicts the form).

### 2. Implementation conformance

Chain, kept whole for every one of the 9 acceptance entries: requirement (FR list) -> acceptance criterion (Gherkin scenario) -> decision (owner decisions and ADRs in Related and Blueprint Reconciliation) -> implementation boundary (graph tasks `PRODUCT-D2..D5-BPA-RECRUITMENT` and the write paths in the anchors file) -> independent evidence (the anchor named in the Test Coverage Map, with a revert/restore mutation proof) -> production signal (Observability & Operations) -> recovery control (Failure Modes & Recovery and Rollout). The two fresh-process exact-repeat zeros required for code convergence are taken against the unchanged, content-addressed anchor set `features/anchors/BPA-RECRUITMENT.json`; learning may change this contract only before the zero anchor.

Detection: refusal metrics, protected-evidence audience alerts, conversion-abandoned age, scrub tests, CI gate against rank-like identifiers. Containment: per-operation flags and a separate public-intake switch; field-authority catalogue is deny-by-default. Reversal: records are append-only; withdraw an offer by a new version; disable intake without losing submitted applications.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | Recruitment module, applicant intake, reviewer/offer/conversion pages and migrations are merged behind disabled flags. |
| VERIFIED | All 9 acceptance entries x D2-D5 anchors pass with revert/restore proofs; isolation, enumeration, scrub and accessibility checks pass. |
| CODE-CONVERGED | Engineering-graph `next` reports no open node; the no-rank CI gate passes. The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; anchor set `features/anchors/BPA-RECRUITMENT.json`; no weakened or deleted anchor. |
| RELEASE-READY | Legal matrix names the applicant data class and approved field authorities; applicant surface route class decided; owner receipt enables recruitment for a named employer-country. |
| PRODUCTION-COMPLETE | Parallel-run with real hiring for one cycle: zero automated decisions, zero protected-field intake, zero duplicate employment; accessibility sign-off by an assistive-technology user. |

**Owned follow-ups (nothing here may be FIXED-NOT-LIVE without a named owner action):**

- Owner: decide whether hiring joins any release and where the applicant surface lives (OWNER-UX-001).
- Counsel (LB-08): applicant data class, field authorities, retention and cross-border basis.
- Owner (OWNER-FILE-001): decide whether applicants may upload files.
- Engineering lead: amend graph write paths for the recruitment module and tests; add the route classification for the applicant surface.
- School hiring lead: provide the approved job, employment and outreach policy and reviewer/conflict rules.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## Release rows and boundary shapes (PROVISIONAL, lane 2 finish)

Every staff recruitment route has one disabled release catalogue row under the pending id `BP-RECRUITMENT-STAFF-OPERATE-001` (ledger BM-242). The six list reads state `pagination: LIVE_KEYSET`. At the boundary, `fields` accepts keys that read as field names with values nested at most three deep, and `scores` accepts one finite number per key; which field or criterion is allowed stays the service's decision.

## Second person and picked references (PROVISIONAL, b0101)

```gherkin
Scenario: The drafter never publishes their own policy or requisition
  Given a policy draft or requisition draft that I wrote or edited
  When I publish it with the capability and second factor of the school
  Then it is refused with RECRUITMENT_SECOND_PERSON_REQUIRED and nothing is written

Scenario: Only the newest policy draft can be published
  Given a school holds a newer policy version
  When another person publishes the older draft
  Then it is refused and the older draft stays a draft

Scenario: A one-person supersession is refused
  Given a published requisition
  When anyone calls the supersede route
  Then it is refused, because the body would publish its own author's content

Scenario: Nobody decides their own case
  Given I entered the application, scored it, or am the applicant by email
  When I record its decision
  Then it is refused and no decision is stored

Scenario: The live grant is read again inside the writing transaction
  Given my grant or second factor ends while a publication or decision is waiting
  Then it is refused with no row and the intent stays free
  And a stored answer is returned only while the same read passes

Scenario: Reviewers and declared conflicts are picked
  Given I hold recruitment.requisition.publish at a school
  When I list staff candidates of that school
  Then I get names and ids of its live staff, at most 100 a page
Scenario: A decision is picked for its appeals, never typed
  Given I hold recruitment.application.review at the school
  When I list the decisions of one application
  Then I get that application's recorded decisions, at most 100 a page
  And no screen asks me to type a decision reference

Scenario: Acceptance evidence is a stored delivery of that offer
  Given an issued offer with a delivery recorded as delivered with its receipt
  When the acceptance is recorded naming that delivery
  Then the offer is accepted and keeps that delivery as its evidence
  And a typed text, a failed delivery, or a delivery of another offer, school or tenant is refused and the offer stays issued
  And with no delivered delivery the acceptance cannot be recorded

Scenario: Every application, assessment, offer and conversion write reads the live grant under the school lock
  Given my grant or second factor ends while the write waits for the school's grant lock
  Then it is refused with no row, no intent and a free key
  And a stored answer, also one answered from the idempotency store, is given only to its own author while the same read passes
  And an intent used by another person is refused
  But a recorded conversion is reconciled by any current holder of the conversion grant (FR-001)
```
