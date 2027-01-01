# Feature: LMS Content: capability separation, scoped materials, safe sources and publication

**Feature ID:** 66
**BrightPath feature:** BPB-LMS-CONTENT
**Branch pattern:** `feature/66-lms-content`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Teachers publish learning materials to exactly one scoped course or class audience from one policy-compatible source, with every online-learning capability enabled separately, so that content never reaches the wrong audience, an unsafe link or an unapproved capability
**Graph tasks:** PRODUCT-D1-BPB-LMS-CONTENT (spec) · PRODUCT-D2..D5-BPB-LMS-CONTENT (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): BPA-ACADEMIC-STRUCTURE and BPA-LEARNER-MEMBERSHIP (course, class, subject, enrolment relationships); BPA-IDENTITY-RELATIONSHIPS (guardian-learner relationship grants); BPB-API-FILE-ISSUANCE and BPB-WORKFLOW-FILES-OFFLINE-JOBS (object reservation and quarantine, for object-backed materials only)
**Related:** PRODUCT_SPEC BP-BLUEPRINT-0625..0633 (each with its -AC-001); BLUEPRINT.md §23 spans BP-SPAN-1074, 1076, 1078, 1081, 1083, 1084, 1086, 1087, 1088; ADR-006, ADR-007; OWNER-FILE-001, D3-FILE-FORMATS, LB-04, LB-08; siblings BPB-LMS-ASSIGNMENT-MODEL, BPB-LMS-VIDEO-PROVIDER, BPB-LMS-OFFLINE-EXPERIENCE

---

## User Stories

### US-66.1: Enable LMS capabilities one at a time
**As a** platform operator and school administrator  
**I want to** each LMS capability (materials, assessment, discussion, analytics, provider video, offline) to be a separate operation that a release profile enables explicitly  
**So that** enabling materials never silently turns on quizzes, recording or analytics, and an institution type never activates a capability by itself

**Priority:** P1  
**Independent test:** With only the materials operation enabled in a test profile, call each other LMS operation; each answers a disabled-operation denial  
**Acceptance scenarios:** see ### US-66.1 under Acceptance Criteria

### US-66.2: Admit only partitioned, scoped LMS aggregates
**As a** reviewer approving an LMS migration  
**I want to** an LMS aggregate to be admitted only with tenant and leaf-resource scope, operation/version provenance, RLS and separate partitions for answer keys, accommodations, research data and moderation evidence  
**So that** protected evidence never sits in an ordinary LMS row and generic timestamps never authorize availability or publication

**Priority:** P1  
**Independent test:** Submit a draft migration that puts an answer key and moderation evidence in the ordinary row; the admission check refuses it with the missing partitions named  
**Acceptance scenarios:** see ### US-66.2 under Acceptance Criteria

### US-66.3: Create material with one scoped anchor, valid metadata and one source
**As a** teacher or lecturer with a current staff assignment  
**I want to** create a material with exactly one scoped course-offering or class-plus-subject anchor, a validated category and bounded description, and exactly the source its type requires  
**So that** materials are never unscoped, oversized, unsafe in rendering, or carrying competing sources

**Priority:** P1  
**Independent test:** Create materials with no anchor, both anchors, a cross-school pair, an invalid category, an oversized description, and a video type with both or neither source; every request is refused before a row exists  
**Acceptance scenarios:** see ### US-66.3 under Acceptance Criteria

### US-66.4: Refuse unsafe or stale external resources
**As a** school administrator  
**I want to** external learning links to be accepted only for approved destinations, with disallowed tracking, redirect, age/safety and accessibility behavior refused and broken destinations labelled unavailable  
**So that** learners are never sent to an unapproved or tracking destination and the server never fetches an arbitrary URL

**Priority:** P1  
**Independent test:** Submit a link that redirects to a tracking host; it is refused and the server issues no outbound fetch of the supplied URL  
**Acceptance scenarios:** see ### US-66.4 under Acceptance Criteria

### US-66.5: Publish, withdraw and read material under a current audience
**As a** teacher, learner (later profile) and guardian (later profile)  
**I want to** material to be published as an immutable audience version derived from current relationships, and withdrawal or relationship loss to deny new reads while history is kept  
**So that** a revoked participant or a guardian with a removed relationship cannot read protected content and prior publication state remains auditable

**Priority:** P1  
**Independent test:** Publish to a class, remove a learner and a guardian relationship, then read directly; both reads are denied and the publication history shows the prior version  
**Acceptance scenarios:** see ### US-66.5 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0625-001; control prerequisite; BP-BLUEPRINT-0625-AC-001): LMS content, assessment, discussion, analytics, provider and offline capabilities MUST be separate operations with separate threat and acceptance models. Enabling the materials operation MUST NOT enable quizzes, video recording or analytics, and each unapproved operation MUST stay unavailable even though the LMS module exists.
- **FR-002** (BP-BLUEPRINT-0626-001; control prerequisite; BP-BLUEPRINT-0626-AC-001): A release profile MUST select online-learning outcomes explicitly. An institution taxonomy (for example university) with no approved online-learning outcomes MUST NOT enable any LMS capability automatically.
- **FR-003** (BP-BLUEPRINT-0627-001; control prerequisite; BP-BLUEPRINT-0627-AC-001): Guardian access to LMS objects MUST derive only from a current learner relationship, purpose, school scope and publication grant; parenthood MUST NOT be inferred from institution type. A guardian whose relationship was removed, or whose grant has the wrong school, purpose or publication, MUST be denied. A valid exact grant permits only its authorized projection and revocation denies new access. No guardian actor is enabled in release 1. PROVISIONAL (safest default, owner to confirm): a governed `content` decision on a stored `summary` grant row serves the summary only, so an approved upgrade of an existing grant has no effect.
- **FR-004** (BP-BLUEPRINT-0628-001; control prerequisite; BP-BLUEPRINT-0628-AC-001): A proposed LMS aggregate MUST be admitted only when it has tenant and leaf-resource scope, operation and version provenance, RLS, and separate research, accommodation, answer-key and moderation partitions. Generic created/updated timestamps MUST NOT authorize availability, receipt, submission or publication.
- **FR-005** (BP-BLUEPRINT-0629-001; control prerequisite; BP-BLUEPRINT-0629-AC-001): A material MUST carry exactly one scoped anchor: a tertiary course-offering/course reference or the K-12 class-plus-subject composite, all within one tenant and leaf school. No anchor, both anchors, or a class and subject from different schools MUST be rejected before the material exists.
- **FR-006** (BP-BLUEPRINT-0630-001; control prerequisite; BP-BLUEPRINT-0630-AC-001): Material metadata MUST be validated against the approved content category and a bounded, localized description. Invalid categories and oversized or unsafe descriptions MUST be rejected; rendering MUST be safe and MUST NOT copy arbitrary user fields.
- **FR-007** (BP-BLUEPRINT-0631-001; control prerequisite; BP-BLUEPRINT-0631-AC-001): An external learning resource MUST be accepted only for a profile-approved destination with scheme/domain, redirect, tracking/privacy, age/safety, accessibility and link-rot controls. The server MUST NOT fetch arbitrary URLs or treat a domain as safe by itself; a stale or broken destination MUST be labelled unavailable with the approved alternative offered.
  - **J143 / J144 (PROVISIONAL)**: school governance records a review of one existing profile projection or approved destination, never release admission or a change to legacy data. No source means no draft. Each family requires its own named school grant and live session factor. AC1: page sources and immutable history, draft from a source version, publish only the unchanged newest draft by another holder and withdraw by a non-author. AC2: deny support, wrong school/tenant, stale source or missing authority, including replay and after the grant lock. AC-D: only pre-write refusals release intent; retries keep the content and school bound. No record enables an operation. PROVISIONAL: omit guardian projections without separate admission proof; review only exact HTTPS destinations with approved age/safety and accessibility, checked availability, no redirects, subdomains or tracking.
- **FR-008** (BP-BLUEPRINT-0632-001; control prerequisite; BP-BLUEPRINT-0632-AC-001): A material MUST carry exactly the source its type and publication policy require: an accepted object reference or a validated external resource, never neither, never both, never the wrong type. The check MUST test the policy-allowed source, not any truthy field.
- **FR-009** (BP-BLUEPRINT-0633-001; atomic requirement; BP-BLUEPRINT-0633-AC-001): Material publication MUST be versioned: draft, reviewed, published and withdrawn are separate immutable transitions and the audience derives from current server relationships, not a coarse public/students_only switch. Withdrawal or audience revocation MUST deny new reads and capability renewal while prior direct capabilities retain only the approved bounded exposure and the truthful irreversible-byte limit; stale staff authority MUST NOT advance a draft.

#### Engineering sub-clauses (no new requirement or Blueprint id)

- **FR-009.a source custody** (under FR-009 and FR-008): once a `published` publication version references a material, the database MUST refuse a rewrite of its source (`source_kind`, `file_url`, `external_url`, scope or id) and its removal, including after withdrawal. Withdrawal, metadata edits, the discard of a never-published draft and a tenant or school removal cascade MUST keep working. Discussion policy versions, completion evidence and media representations MUST be append-only. How an erasure request meets this custody is OPEN for the owner and counsel and is not decided here.
- **FR-009.b decision reads after the school lock** (under FR-004 and FR-009): a policy, guardian or accommodation decision MUST take the school grant lock as the first statement of its transaction and MUST read every dependency of the write (admission, approver grant, school, drafter, replay and chain head, subject, policy, capability profile, material, relationship, enrolment, existing record) after that lock in that transaction.
- **FR-009.c named approver reaches the LMS lifecycle routes** (under FR-004; engineering sub-clause, no new requirement id; PROVISIONAL, the owner confirms before main): on an LMS governance, access-decision, governed-record or evidence route that admits its caller through the school scope, a person who holds a current named-approver grant of an LMS family at that school, and no role label covering it, MUST be admitted to that school only. A person with no such grant, another family's grant, a sibling school, another tenant or an impersonated session MUST be refused. This school check confers no effect by itself: publications, decisions and approver reads still check their own family, and governed-record drafts check current staff. Storing an access-decision draft checks only that the caller is the requester it names; a draft confers nothing. PROVISIONAL (safest default, owner to confirm): a nomination held with no live staff role grant and no role label confers nothing, because feature 30 FR-022 makes school membership a condition of every approval check.
- **FR-009.d drafted governed versions** (under FR-007, FR-009 and FR-004; engineering sub-clause, no new requirement id; PROVISIONAL, the owner confirms before main): the retained source of an external-resource list or a transfer-limit set MUST be a stored, append-only draft of the school's own staff (a live teacher grant). Only the newest draft, written against the version in force, MAY be approved, by a person holding the live nomination of that family at that school and a current second factor, both read again after the school lock; anyone who drafted against that version MUST be refused. An approval carries the version reviewed and answers a conflict when it moved. The approver MAY instead return the draft once with a plain-text reason, which its author reads and no log or audit row holds; a returned draft is never published. Each act stores its person, school, content and intent in the writing transaction; the same intent with other content is refused. While a nomination or the grant cannot be read, the act is refused. Once a school has a governed list, learners read only its newest version and see nothing after it is withdrawn or out of its window. The capability profile stays unbound until a release owns its source. No link is fetched: the author attests it.

### Global acceptance contract (register cells, `BP-GLOBAL-AC-001`..`013`)

PRODUCT_SPEC section 6 makes each `BP-GLOBAL-AC-0NN` cell of `PRODUCT_REQUIREMENT_REGISTER.csv` binding per requirement: `APPLIES` (A) creates an evidence obligation that this feature MUST discharge for that requirement, and `PENDING` (P) blocks approval and activation of the named profile until a competent decision settles applicability. This file asserts no `N/A`; a bare "where applicable" is not traceability (`BP-GLOBAL-AC-013`). Cells are copied from the register and MUST be re-copied if the register changes through a governed rebind.

| Requirement | Kind | Profile | 001 | 002 | 003 | 004 | 005 | 006 | 007 | 008 | 009 | 010 | 011 | 012 | 013 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0625-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0626-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0627-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0628-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0629-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0630-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0631-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0632-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BLUEPRINT-0633-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |

Where each criterion is discharged in this file (the evidence for every A cell is the named section plus its Test Coverage Map anchors; a requirement is not VERIFIED while any of its A cells lacks evidence):

| Criterion | Discharged in |
|---|---|
| `BP-GLOBAL-AC-001` | API Requirements; Acceptance Criteria |
| `BP-GLOBAL-AC-002` | API Requirements (DTO validation, bounds); Security, Privacy & Offline |
| `BP-GLOBAL-AC-003` | Data Ownership & Isolation; Testing Strategy (security row) |
| `BP-GLOBAL-AC-004` | API Requirements (idempotency); Failure Modes & Recovery |
| `BP-GLOBAL-AC-005` | Security, Privacy & Offline (offline boundary); Screen Requirements |
| `BP-GLOBAL-AC-006` | Non-Functional Requirements (localisation); Data Model Requirements |
| `BP-GLOBAL-AC-007` | Security, Privacy & Offline; Compliance & Data Governance |
| `BP-GLOBAL-AC-008` | UX Content, Design System & Accessibility |
| `BP-GLOBAL-AC-009` | UX Content, Design System & Accessibility (localisation); Non-Functional Requirements |
| `BP-GLOBAL-AC-010` | Rollout, Migration & Feature Flags |
| `BP-GLOBAL-AC-011` | Observability & Operations |
| `BP-GLOBAL-AC-012` | Testing Strategy & Quality Gates (mutation proof) |
| `BP-GLOBAL-AC-013` | this table |

PENDING cells (`BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012`) are recorded as an OPEN item in Dependencies, Risks & Open Questions; no profile may activate an atomic requirement of this feature while one of its cells is PENDING, and a control prerequisite with a PENDING cell cannot be cited as satisfied by any dependent row being activated. PENDING never relaxes implementation: every section named above is still built and tested to its strictest reading, so the evidence exists when the cell is settled.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0625-001`, `BP-BLUEPRINT-0626-001`, `BP-BLUEPRINT-0627-001`, `BP-BLUEPRINT-0628-001`, `BP-BLUEPRINT-0629-001`, `BP-BLUEPRINT-0630-001`, `BP-BLUEPRINT-0631-001`, `BP-BLUEPRINT-0632-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0633-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

### Governed records (P5-42)

- AC1: Before publication or replay, verify the active school nomination and staff grant and require fresh session reauthentication (browser purpose `SCHOOL_DUTY`). A pre-write refusal must leave the same intent and request key retryable. Recheck authority in the write transaction.
- AC2: Drafting requires a live teaching grant in the selected school. Governance reads require current scoped authority, never a role label. A decision requires a different person from the author, including across sessions. Protected review evidence is not a learner projection.
- AC2a: A school-named offline quiz proof approver can page through pending drafts from the menu. Show only the latest undecided draft per chain by another person. Hide the list on refusal. Keep discussion holds and retention unavailable pending owner decisions.

## Assumptions

- The material model today is `course_materials` (`course_id`, `subject_id`, `class_id` all nullable, `visibility` default `students_only`, `file_url`, `external_url`, `material_type` free string, `display_order`). The Blueprint-reconciled model replaces the coarse visibility switch with versioned publication and server-derived audiences; this feature specifies that change and does not assert the current table meets it.
- Existing evidence kept as baseline, not as full proof: `lms-materials-create.service.spec.ts` ("rejects ambiguous student-visible material with no class or course audience", "preserves course-only published material creation", "uploads to a tenant-scoped sanitised path and returns the public url") and `lms-material-access.truth004.spec.ts` ("lms material audiences satisfy INV-TRUTH-004"). The "public url" result is non-conformant to no-bearer-link custody and is replaced by re-authorized reads.
- Object-backed materials depend on the file lifecycle (reserve, transfer, confirm, scan, usable, attach, read). Files are disabled in release 1 (OWNER-FILE-001, every `BP-FILE-*` row absent), so release 1 can hold at most typed text or an approved external resource, and only if a profile lists the materials operation.
- The unactivated D3-FILE ceiling for documents and course materials (pdf, jpeg, png up to 25 MB) stays in code unwidened; no scanner is named, so it is not an endorsement.
- Prisma uses `service_role` and bypasses RLS: every query carries tenant, leaf-school and resource predicates.
- Approved destinations, categories and description limits are profile values supplied later; this spec invents none.
- Anchor test names that do not exist in the repository yet are the contract names defined by the Test Coverage Map.

## Edge Cases

- A class whose subject moved to another school after material creation: reads fail closed; the material stays in history.
- A tertiary course offering ended: the audience derives from current membership, so new reads deny after the end date; history remains.
- Material with a stale uploader staff-assignment version: cannot advance; the draft is retained.
- Description at exactly the maximum length is accepted; one character more is refused.
- Unicode, right-to-left and mixed-script titles and descriptions render as inert text; markup is never interpreted.
- An approved external destination changes its redirect behavior after approval: the link-rot check labels it unavailable; nothing auto-fetches.
- Two teachers publishing the same draft: compare-and-set on base version; the second gets the existing outcome.
- Withdraw followed by republish: a new version with a new audience derivation, never an edit of V1.
- A guardian linked to two learners in different classes: the projection is per learner and per grant, never a union.
- A directly issued capability still valid at withdrawal: allowed to expire within the declared bound; the UI states that bytes already delivered cannot be recalled.
- Disabled operation (profile lists none of these rows): the single registered disabled-operation response (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4) before any domain read; no side effect and no existence leak.

## Success Criteria

- **SC-001**: Every Gherkin scenario has at least one automated test at the anchor named in the Test Coverage Map before merge.
- **SC-002**: Zero material rows exist with zero or multiple anchors, mismatched source, or a cross-school anchor (CHECK constraints plus service negative tests).
- **SC-003**: With only the materials operation enabled in a test profile, 100 percent of the other LMS operations answer a disabled-operation denial.
- **SC-004**: A direct read after audience revocation or withdrawal returns denial in 100 percent of generated cases (property test over revocation orderings).
- **SC-005**: No outbound HTTP request is made by the server for any user-supplied external resource URL (network spy assertion).
- **SC-006**: Signals `material_anchor_invalid`, `source_conflict`, `publication_denied` and `stale_external_resource` carry opaque identifiers only.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Anchor scope** | All anchor members share the caller's tenant and one leaf school (ADR-006); school is re-derived from the anchor rows, never trusted from the body. |
| **Uploader authority** | Creator needs a current staff assignment to the class/subject or offering plus the exact material-authoring capability; their versions are stored on the material. A teacher title alone grants nothing. |
| **Audience** | Derived from current enrolment/membership/guardian-grant rows at read time and bound into the immutable publication version; there is no `public` switch. |
| **Guardian** | Needs a current learner relationship, the right purpose and school scope and an exact publication grant; revocation denies new access. |
| **Cross-scope** | A foreign-tenant or foreign-school material answers 404, not 403. |
| **Protected partitions** | Answer keys, accommodations, research data and moderation evidence sit in narrower partitions with their own RLS and capability; they are never columns of a material or ordinary LMS row. |
| **Capability separation** | Each LMS operation is its own catalogue operation (ADR-007); holding one never implies another. |

---

## Key Entities

- **Material**: the learning item; one scoped anchor; type; bounded title and description; exactly one source.
- **Material source**: either an accepted object reference (opaque BrightPath file id) or a validated external resource reference.
- **External resource**: profile-approved destination, redirect/tracking/privacy/age/accessibility/link-rot status, alternative.
- **Publication version**: immutable draft/reviewed/published/withdrawn transition with actor, authority version, audience-rule version, reason and time.
- **Audience derivation**: server-computed set from current course/class/guardian relationships at a version.
- **Capability profile entry**: which LMS operations a release profile enables (content, assessment, discussion, analytics, provider, offline are separate).
- **Protected partition**: answer-key, accommodation, research and moderation stores (referenced, not contained).

---

## API Requirements

NestJS operations behind the ADR-005 session principal plus exact capability and relationship checks (a role label or rank never grants authority); class-validator DTOs; Swagger decorators; lists capped at 100 per page; mutations carry an `Idempotency-Key`; disabled operations deny at the server.

| Method | Path | Purpose | Notes |
|--------|------|---------|-------|
| `POST` | `/lms/materials` | Create a draft material | 400 `MATERIAL_ANCHOR_INVALID`, `MATERIAL_SOURCE_CONFLICT`, `MATERIAL_METADATA_INVALID`; 404 for foreign scope. |
| `PATCH` | `/lms/materials/:id` | Edit a draft | Published versions are immutable (409). |
| `POST` | `/lms/materials/:id/review` | Reviewer transition | Needs the review capability held by someone other than the author where the profile requires. |
| `POST` | `/lms/materials/:id/publish` | Publish an audience version | Compare-and-set on `base_version`; stale staff authority denies. |
| `POST` | `/lms/materials/:id/withdraw` | Withdraw | Denies new reads and capability renewal. |
| `GET` | `/lms/materials` | Paginated list for the caller's audience | `limit` at most 100; current-grant filtered. |
| `GET` | `/lms/materials/:id/content` | Re-authorized read | Issues a short-lived capability or proxies; no persisted public URL. |
| `POST` | `/lms/external-resources/validate` | Validate a link against the profile | Never fetches the URL; checks the approved registry only. |
| `GET` | `/lms/capabilities` | Which LMS operations the caller's tenant profile enables | Read-only; never inferred from institution type. |
| `GET` | `/lms/materials/:id/versions` | Immutable publication history (draft, reviewed, published, withdrawn) with actor, reason and audience-rule version | Author, reviewer or audit capability; keyset `limit` <= 100; foreign scope 404. |

Existing routes (`POST /lms/materials`, `POST /lms/materials/upload`, `PATCH /lms/materials/:id`, `GET /lms/materials/:id/download`, `DELETE /lms/materials/:id`, `GET /lms/materials`, `GET /lms/materials/detailed`) migrate onto this contract; `materials/upload` and `download` are disabled in release 1 (files off). The existing `DELETE /lms/materials/:id` MUST NOT hard-delete a material that was ever published: it is removed from the contract or re-pointed to the withdraw transition (history retained; a never-published draft may be discarded by its author with an audit fact). Rate limits per principal on create and publish; error bodies never echo submitted fields.

**Rate-limit contract (SECURITY_SPEC 1.2; applies to every operation above).** Limits are keyed by the verified principal, `tenant_id` and `catalogue_operation_id` (anonymous or pre-principal routes by normalized trusted-proxy IP plus route), never by the caller-controlled `X-BrightPath-Surface` header. Counters are atomic and shared across Vercel instances; a counter-store failure fails closed with `503` and never resets a caller to zero. An exceeded limit answers `429` with `Retry-After` and the shared error envelope, and its body never reveals whether an account, case or resource exists. Numeric values stated in this file are provisional planning values; the enforced numbers are the ones LB-34 calibrates for a school behind one shared NAT and records in the release profile, and a load/abuse test MUST show legitimate catch-up succeeds while one actor cannot exhaust another actor's budget. Each `429` increments a per-operation counter (no identifiers in labels).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7). No `apps/portal` page for materials is in this feature's declared graph paths, so release-1 portal work is limited to the denied/absent state of the content navigation; the authoring and learner reading screens are specified here as contract for a later profile. No native screen is declared.

- **Authoring (later profile):** anchor chooser limited to the caller's school; category select from the closed list; description with a live counter; source section that shows only the field the type allows; Publish disabled with the failing inputs listed.
- **Reading:** list with loading skeleton, empty ("No materials yet."), error alert and denied state without an existence leak; unavailable external resources show an "unavailable" label and the approved alternative.
- **Offline:** online-only in release 1; the offline banner states that nothing is saved on the device.
- **Accessibility:** WCAG 2.2 AA; every media material has a text or transcript alternative before it can publish where the policy requires; link text is descriptive; focus order and error summary are tested.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations in `supabase/migrations/` (`YYYYMMDDHHMMSS_description.sql`), reversible, RLS enabled, `tenant_id` plus `organization_id` (leaf school) on every table.

| Table | Key columns and rules |
|-------|----------------------|
| `course_materials` (extend) | CHECK exactly one anchor (`course_offering_id`/`course_id` XOR `class_id`+`subject_id`); composite FK school equality; `source_kind` enum (`object`,`external`) with CHECK matching the populated source column; `uploader_assignment_version`; `visibility` no longer read on the enabled path. |
| `lms_material_publication_versions` | immutable transitions (`draft`,`reviewed`,`published`,`withdrawn`); `audience_rule_version`, actor, authority version, reason, authoritative time; UPDATE/DELETE revoked. |
| `lms_external_resource_registry` | profile-approved destinations with scheme/domain, redirect and tracking policy, age/safety and accessibility attributes, link-rot status and alternative. |
| `lms_capability_profile` | tenant-scoped projection of the operations the admitted signed release profile lists (ADR-007 owns admission and is the only authority); no row means disabled, and a row can never enable an operation the signed profile does not list. |
| partitions | separate tables for answer keys, accommodations, research data and moderation evidence with their own RLS; ordinary LMS rows reference them by opaque id only. |

Generic timestamps are server instants and are never authority for availability or publication. Column types follow `schema.prisma`; date versus timestamp types are checked on the correct model.

---

## Security, Privacy & Offline

- **Threats:** unscoped or multiply scoped materials; cross-school audience leak; stored markup in titles/descriptions; SSRF through server-side URL fetch; open redirects and tracking via approved domains; bearer-style public file URLs; guardian access inferred from institution type; answer keys or moderation evidence in ordinary rows; capability confusion (materials enabled implies quizzes).
- **PII classes:** staff and learner identity; guardian relationships; learning-content metadata. No learner content in logs.
- **Audit events:** material created, reviewed, published, withdrawn; audience revoked; external resource refused; capability denied; guardian grant used/denied.
- **Signals and recovery:** `material_anchor_invalid`, `source_conflict`, `publication_denied`, `stale_external_resource`; keep the material draft/quarantined, repair the exact source or anchor, publish a new authorized version without broadening the audience.
- **Offline:** online-only in release 1 (LB-18). A later offline profile may preload only a bounded, classified, expiring, revocable projection with custody and device-loss recovery (see BPB-LMS-OFFLINE-EXPERIENCE); private signed file URLs are never cached.
- **Exposure bound:** a provider-signed URL is a bearer token until expiry; after withdrawal issuance and renewal fail, already-issued direct URLs work until expiry, the proxy stops at its next boundary, and delivered bytes are never recalled. The profile declares the bound; this spec hard-codes none.

---

## Non-Functional Requirements

- **Performance:** no numeric latency, bundle, memory or battery budget is approved yet (OWNER-UX-001 question 1: thresholds are frozen from measurement, not set in advance). This feature supplies the measurement cases and records the numbers it obtains on the named low-end Android phone (new, at most 3 GB RAM, current Chrome) and on a constrained mobile profile no better than Lighthouse "Slow 4G" (about 1.6 Mbps, 150 ms round trip); any threshold it proposes is a versioned profile value, not a constant in code.
- **Scale and bounds:** every list endpoint paginates with a hard maximum of 100 per page; no unbounded result set; page tokens are opaque and tenant-scoped. Per-school record volumes are measured in the first school, not assumed here.
- **Availability and RPO/RTO:** no new availability promise. Effectful mutations use durable idempotent intents so a retry after a lost response reconciles to the original outcome; the recovery point for committed records follows the platform backup contract and states no tighter figure than the platform evidences. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** English only in release 1 (OWNER-UX-001); text is externalised so later locales need no code change; dates are school-local with the stored timezone/calendar version; no currency is involved.
- **Accessibility:** WCAG 2.2 AA on every enabled screen; keyboard and screen-reader operable; touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); text alternatives and captions where media exist.
- **Data retention:** no retention period is invented here. Retention, legal hold and deletion plans come from the counsel-approved matrix (LB-08); this feature only requires that purge executes an approved plan, honors holds and reports completed and excepted copy outcomes.
- **Feature-specific:** material list pages are at most 100 rows; a material read must work over the constrained profile without loading media by default (media is opt-in, with a data-cost note); description and title lengths are bounded by the approved profile limits.

---

## Observability & Operations

- **Logging:** structured, redacted logs; identifiers are opaque UUIDs; no learner content, answers, names, tokens, capability URLs or provider secrets are logged. Authorization denials are logged without protected identifiers or payloads (CLAUDE.md rule 8).
- **Audit:** every protected mutation writes its audit fact in the same transaction (`BP-AUDIT-ATOMICITY-001`); audit rows are append-only with UPDATE/DELETE revoked.
- **Signals:** the production signals named below are emitted by the server with tenant-safe, low-cardinality dimensions only; each has a named owner and threshold in the runbook before activation (thresholds are profile values, not invented here).
- **Runbook entries:** one entry per signal giving detection, containment, the authorized correction path and the user-visible state; support staff read opaque ids and states only and never see protected evidence without the separate capability.
- **Kill switch:** release admission (ADR-007) disables the operation at the server; the runbook states how to restrict the tenant without deleting records.
- **Metrics:** `material_anchor_invalid`, `source_conflict`, `publication_denied`, `stale_external_resource` (counts by reason code); capability-denied counts per operation (to detect a client calling a disabled operation).
- **Alerts:** `publication_denied` above the per-tenant threshold raises a support ticket and `stale_external_resource` above its threshold notifies the content owner role (recommended defaults until measured: more than 20 denials per tenant per hour; more than 5 newly stale resources per school per day); any capability-denied call to an operation the profile does not list raises a ticket, because the client should not offer it.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behavior | Reconciliation and recovery |
|---|---|---|---|
| Lost response on create or publish | idempotent intent replay | the material appears as created/published on reload | replay returns the original version |
| Object storage or scan outage (later profile) | reservation/confirm error | material stays draft/quarantined with a clear status | repair the source and publish a new version |
| External resource becomes unreachable or changes redirect | approved link-rot check | "unavailable" label and the approved alternative | owner replaces the resource; a new version is published |
| Concurrent edit or publish | `base_version` conflict | 409 with current version | reload and re-apply |
| Audience revoked mid-read | grant re-check on every read | next read denied; no partial disclosure | restore the relationship; history unchanged |
| Revoked staff authority at publish time | staff-assignment version check | publication denied | reassign; the draft is retained |
| Partial write | transaction rollback | no half-published state | audit and state change are one transaction |
| Direct capability issued before withdrawal | bound by the profile exposure window | bytes already delivered stay delivered | UI and runbook state the non-recall boundary |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** nothing here is reachable until an approved release profile lists the operation and the ADR-007 catalogue assigns its `catalogue_operation_id` (none exists today). In `FIRST_SCHOOL_PORTAL_V1` the rows are not listed, so the routes are absent or deny at the server and the portal shows no navigation to them.
- **Migrations:** expand/contract only. Step 1 adds new tables and nullable columns (expand); step 2 dual-reads old and new on a non-enabled path; step 3 backfills with a resumable, idempotent job that reports counts; step 4 switches the enabled path; step 5 drops legacy columns in a later release after a recorded zero-read period (contract). Every migration has a tested down-path or a documented forward-only reason, and RLS is enabled on every new table.
- **Data import:** no import from an external LMS is in scope; the first school's existing records enter by the typed/pasted route the owner chose (OWNER-FILE-001), not by file upload.
- **Rollback:** removing the operation from the release profile restores the previous behavior; data written under the new tables is retained (never dropped on rollback); mixed-version rollout is proved in the D5 acceptance (old and new readers over the same rows).
- **Feature-specific order:** (1) add the publication-version, registry, capability-profile and partition tables; (2) add the anchor/source CHECKs as NOT VALID, list legacy violations for the school, VALIDATE after repair; (3) backfill a published version for each currently visible material so no audience changes silently; (4) switch reads to per-read audience derivation; (5) retire `visibility` and persisted public URLs in a later release.

---

## Dependencies, Risks & Open Questions

- **Upstream:** BPA-ACADEMIC-STRUCTURE, BPA-LEARNER-MEMBERSHIP, BPA-IDENTITY-RELATIONSHIPS, BPA-PRINCIPAL-CAPABILITIES, BPB-API-FILE-ISSUANCE.
- **Downstream:** BPB-LMS-OFFLINE-EXPERIENCE (consumes the bounded projection), BPB-LMS-VIDEO-PROVIDER (recording publication enters this flow), BPB-LMS-DISCUSSION-UNLOCKING (module order and prerequisites), BPB-LMS-ANALYTICS-RECOGNITION.
- **Owner decisions:** OWNER-FILE-001 and D3-FILE-FORMATS (files and scanner), LB-04 and LB-08 (learner/guardian actors), OWNER-UX-001 (device, language, accessibility).
- **Risks:** (1) backfilling publication versions could widen an audience; mitigated by deriving from the current visible set and diffing before switch-over. (2) The approved-destination registry is empty until a profile supplies it, so external links are refused by default, which is intended. (3) Large legacy `course_materials` rows with null anchors.
- **Open questions:** (OPEN, decision ids `DECISION::BP-BLUEPRINT-0630-001` and `LB-07`, school/profile owner) the content category list and description limit; (OPEN, decision ids `LB-08` and `DECISION::BP-BLUEPRINT-0627-001`, counsel) whether guardian reads of materials are allowed at all for the first school; (OPEN, decision id `DECISION::BP-BLUEPRINT-0631-001`) the approved external-destination list. Due: each before any profile lists the dependent operation; defaults: no category list means create is refused, guardian reads stay denied, and the empty registry refuses every external link. (OPEN, owner OWNER-OPS-001 on-call owner, due before release-ready) the alert thresholds above; the recommended defaults apply until measured.

**Global acceptance applicability (OWNER-ONLY, STRUCT-GLOBAL-AC-PENDING; the disposition rule below is decided and binding, the cell values are owner and independent-review acts):** the register holds PENDING cells for `BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012` on this feature's requirements (see Requirements, Global acceptance contract). Owner: product owner with the competent reviewer per PRODUCT_SPEC section 6. Recommended default: activate no atomic requirement of this feature, and cite no control prerequisite of it as satisfied for a dependent row, until each cell is APPLIES (with evidence) or `N/A:<decision-receipt-ref>`; never infer N/A from a feature being disabled. Due: before any profile proposes enabling a requirement of this feature.

**Graph write scope (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared schema, migration, OpenAPI, client-projection and reference-document paths; the module and test paths named in this paragraph are not yet enumerated in STRUCT-MODULE-PATH-WIDEN and need the same per-feature GRAPH-TASKS edit before the owning task starts; executed as governed GRAPH-TASKS edits, not by this file, and not yet landed):** `graph_scope_policy.py` admits a product change only when its path is in the task's exact `write_paths` ("proposal exceeds current graph-declared scope"), and those lists name existing files only. Outside them today: no anchor file declared by full path (every `new_paths` anchor file of this feature is already in its task write paths); every new implementation file named under Code Quality & Consistency that is not in a write path; and the `supabase/migrations/<timestamp>_*.sql` files the Data Model Requirements need (no D3 task of any feature declares a migration path). `new_paths` in `features/anchors/BPB-LMS-CONTENT.json` satisfies `check_specs.py` but does not widen graph scope. Owner: graph owner. Recommended default: a governed GRAPH-TASKS rebind adds each exact path to the owning D2-D5 task before that task starts; until then the task cannot be marked IMPLEMENTED, and no criterion may be satisfied by putting its logic or test into an unrelated existing file. Due: before PRODUCT-D2-BPB-LMS-CONTENT starts.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-66-1** (DECIDED). Content categories, guardian reads of materials and the external-destination registry (66). **Decided value:** No category list means create is refused; guardian reads stay denied; the approved-destination registry is empty so every external link is refused until a profile supplies entries.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Test pyramid.** Unit (Jest) at the D2 policy-input boundary (`backend/src/common/graph-lms-content-policy-helper.spec.ts`) and the D3 server primitives (the existing LMS/domain specs named in the Test Coverage Map); integration against real PostgreSQL through the canonical backend runner (RLS, CHECK constraints, unique keys, append-only revokes are proved at SQL level, not mocked); contract tests for the OpenAPI document and the generated TypeScript and Dart projections; portal component tests (Vitest) for the named pages where the journey has a screen; end-to-end (Playwright) only for enabled journeys, so release 1 has a disabled-state check, not a journey; device (Flutter integration) is not declared by this feature's tasks; load/performance cases are measurement cases on the named low-end phone and constrained profile (thresholds frozen from measurement); security cases cover IDOR, cross-tenant and cross-school access, capability-denied, replay and stale-version.
- **Anchor discipline.** D1 is `SPEC-CASE requirement-trace`; D2 anchors live in the policy-helper spec; D3 anchors extend existing specs under a top-level `BPB-LMS-CONTENT D3 server primitives` describe; D4 anchors prove the joined journey; D5 anchors live in `backend/src/common/graph-lms-content-acceptance.spec.ts` and cover adverse cases, mutation and mixed-version recovery. A case is never skipped, todo, duplicated or substituted.
- **Mutation proof.** For each clause, revert the guarded behavior, watch the named anchor fail, restore, watch it pass (INV-VERIFY); record the proof in the round entry.
- **Coverage and static gates.** Backend coverage gate 99/99/99/81 (lines/statements/functions/branches); `tsc` build gate (ts-jest is transpile-only, so type errors are caught only by the gate); lint zero; god-file caps (services 200, controllers 150, portal 300, specs exempt); semgrep invariants ratchet (`.semgrep-baseline` may not grow); `openapi-freshness` (regenerate `backend/openapi.json` with `npm run swagger:export`).
- **Canonical battery.** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run`, then `check` immediately before reporting; `bash scripts/ci-local-gates.sh` for the fast mirror; portal `pnpm --filter @brightpath/portal test`.
- **Feature-specific cases.** A network spy proving no outbound fetch for user URLs; SQL-level tests for anchor/source CHECKs; a route-enumeration test that every LMS route denies without its catalogue operation; a revocation-ordering property test for direct reads; a migration-admission test that rejects an aggregate lacking scope, RLS, provenance or partitions.

---

## DevSecOps & Supply Chain

- **STRIDE per operation.**

| Threat | Operation | Mitigation |
|---|---|---|
| Spoofing | publish, read | guardian and learner identity from the principal plus current relationship rows |
| Tampering | edit, publish | published versions immutable; compare-and-set on base version |
| Repudiation | publish, withdraw | append-only publication transitions with actor, authority version and reason |
| Information disclosure | read, list, external link | per-read audience derivation; no persisted public URL; protected partitions; no server fetch |
| Denial of service | create, list | size bounds on metadata, pagination at most 100, throttles |
| Elevation of privilege | enable capability | one catalogue operation per capability; profile lists them explicitly; taxonomy enables nothing |

- **OWASP API Top 10 (2023) mapping.** API1 object-level authorization: explicit tenant, school and resource predicates plus 404-not-403; API2 broken authentication: ADR-005 BFF session, no browser provider token; API3 object property level: DTO allowlists and response projections that omit protected partitions; API4 resource consumption: pagination at most 100, body-size bounds, rate limits per principal; API5 function-level authorization: one catalogue operation per effect (ADR-007); API6 sensitive business flows: idempotent intents and race tests; API7 SSRF: no server-side fetch of user-supplied URLs; API8 misconfiguration: Helmet headers, no wildcard CORS; API9 inventory: OpenAPI regenerated and diffed; API10 unsafe consumption: provider callbacks authenticated and reconciled.
- **Feature-specific.** API7: the external-resource validator checks a registry and never dereferences the URL; API5: `GET /lms/capabilities` is read-only and cannot be used to enable anything.
- **SAST/DAST.** Add the feature's invariants to `.claude/semgrep/brightpath-invariants.yml` (not to one-off scripts) and keep the ratchet non-increasing; the authenticated DAST profile covers the enabled routes only, and disabled routes are asserted to deny.
- **Rules to add.** Flag `fetch`/`axios`/`http` calls whose URL derives from a request body in `backend/src/lms/`, flag persisted `getPublicUrl` results in material rows, and flag reads of `visibility` on the enabled path.
- **Secrets.** None in code, tests or fixtures; provider and signing material live only in the matching environment secret store with per-environment keys and rotation; test doubles use synthetic values; the Supabase service role never reaches a client.
- **Dependencies.** This feature adds no new runtime dependency by design. Any proposed addition needs licence, maintenance and CVE review, a lockfile change in the same PR and an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`); the signed-release workflow (ADR-007) includes the change.
- **Least privilege.** The backend uses `service_role`, so authorization is code-level; worker principals (retention, reconciliation) receive only their own capability; no operator routine access to school content.

---

## Code Quality & Consistency

- **Layering.** controller (validation, guards, no logic) -> service (orchestration, transactions) -> helper/guard (pure rules, one concern per file). DTOs use class-validator with explicit allowlists and bounds; errors use the registered error envelope and typed codes (see BPB-API-DTO-ERRORS); no ad-hoc error strings.
- **Reuse before new code.** Extend the existing modules named in this spec and in the Test Coverage Map rather than adding parallel ones; reuse the durable-intent and idempotency primitive (BPA-DURABLE-PROCESS), the capability guards (BPA-PRINCIPAL-CAPABILITIES) and the audit writer (`BP-AUDIT-WRITE-001`).
- **Naming.** Files follow `<domain>-<thing>.<role>.ts` (`.service`, `.controller`, `.helper`, `-guard`, `.dto`); specs sit beside their subjects; graph-owned files are `backend/src/common/graph-lms-<name>-policy-helper.ts` and `-acceptance.spec.ts`.
- **File-size caps.** Backend services at most 200 lines, controllers at most 150, portal source at most 300, Flutter lib at most 200; over the cap means extracting a new `-helper.ts`/`-guard.ts` (uncapped), never growing the file (the `god-files-guard` hook enforces it).
- **Generated code.** Never hand-edit `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` or generated OpenAPI clients; regenerate only through the pinned scripts and review the whole diff.
- **Consistency with siblings.** The sibling LMS features share one transition engine, one anchor-validation helper and one capability-profile guard; this feature uses them instead of re-implementing.
- **Reuse.** Extend `lms-materials-create.service.ts`, `lms-material-access.helper.ts` and `lms-material-authorization.helper.ts`; share the anchor helper with assignments and forums.

---

## UX Content, Design System & Accessibility

- **Design system.** MUI v7 only on web: theme tokens for colour, spacing and typography, `sx`/`styled()` for styling, no Tailwind in new code; native uses Material 3 / Cupertino and is not declared by this feature.
- **Information architecture.** LMS screens live under the portal's role-scoped areas; navigation entries render only when the server returns the capability; a disabled operation has no entry and a direct URL shows a neutral "not available" state.
- **Copy and microcopy.** Plain language; every error says what happened and what to do next, never blames the user, never echoes submitted content and never confirms that a hidden object exists. English only in release 1 (OWNER-UX-001); strings are externalised for later locales; no hard-coded date formats (school-local dates and times with the school's timezone).
- **Localisation and RTL readiness.** Logical CSS properties (`marginInlineStart`), no text baked into images, expansion room for longer translations, bidirectional text isolated in user content.
- **Responsive and low bandwidth.** Mobile-first layouts, no layout shift on the named low-end phone, content-hashed long-cache assets (no service worker business caching in release 1), media opt-in with a data-cost note, no auto-playing media.
- **WCAG 2.2 AA checks and how they are tested.** Keyboard-only walkthrough of each enabled screen; screen-reader names and roles via component tests (`getByRole`) and the existing `apps/portal/e2e/accessibility.spec.ts` pattern for enabled routes; contrast against theme tokens; touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); focus management after dialogs; error summaries with programmatic focus; no timing traps (an authoritative timer always has an accessible announcement and an accommodation route).
- **Copy examples.** "Choose exactly one: a course, or a class and subject." "This link is not on your school's approved list." "This resource is currently unavailable. Use the alternative below." Media carries a transcript or text alternative control.

---

## Compliance & Data Governance

- **Data classes and minimisation.** Collect only what each operation needs; the classes touched are listed in Security, Privacy & Offline. Learner records are education records of children and receive the strictest handling; analytics and telemetry are minimised, bounded and never carry content.
- **Lawful basis and consent.** The school is the controller and BrightPath the processor for school content; lawful basis, consent and notice wording are counsel decisions under LB-08. This spec claims none; features that need consent (recording, SMS, guardian access) stay disabled until it is recorded.
- **Retention and deletion.** No retention period is invented here. Deletion and purge execute an approved plan (LB-08), honor legal holds, keep immutable evidence the plan requires, and report completed and excepted copy outcomes; backups age out under the platform backup contract.
- **Subject access, correction and export.** Release 1 handles rights requests manually through the school (`BP-RIGHTS-*` rows are list B, handled by runbook); this feature keeps its records addressable by subject through opaque ids so a later rights operation can find them.
- **Cross-border transfer.** None is claimed. The first school's country is the only supported country (`BP-COUNTRY-PROFILE-EVIDENCE-001`); hosting and subprocessors (Vercel, Supabase, Resend) are listed in the LB-08 matrix; any provider listed in this spec as a candidate is not a subprocessor until enabled.
- **Processor obligations.** Subprocessor changes go through the LB-08 register; provider credentials are custodied per environment; the incident runbook names the notification route.
- **Audit trail.** Append-only audit facts with actor, authority, reason and authoritative time for every protected mutation; denials are logged without protected identifiers; audit export stays disabled in release 1 (`BP-AUDIT-EXPORT-001` is list C).
- **Feature data classes.** Staff and learner identity, guardian relationships, learning-content metadata. Guardian projection is minimal and purpose-bound; no inference of parenthood.

---

## Documentation & Support

- **API documentation.** Swagger decorators on every endpoint with error codes and examples that contain no real data; `backend/openapi.json` regenerated; the TypeScript and Dart projections regenerated through the pinned scripts.
- **Living references.** Update `docs/architecture/ROUTE_CLASSIFICATION.md` (routes and surface ownership), `docs/architecture/RBAC.md` (capabilities introduced), `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (any new clause, written before or with its fix) and `scripts/masterpiece/state.json` (round record with `spec_clauses`).
- **Guides.** Teacher/administrator guides for the enabled screens are written only when a profile enables them; release 1 ships none for this feature and states "not available in this release".
- **Runbooks.** One entry per production signal listed in Observability & Operations, including the non-recall boundary for delivered bytes and the manual route when a provider or store is unavailable.
- **Release notes and training.** Dated release-note entries per manifest revision state exactly what is and is not enabled; staff training material is deferred to the enabling profile.
- **Support routes.** Support reads opaque ids and states only; escalation to the owner role for safeguarding or legal matters follows the incident runbook (LB-08).
- **Feature docs.** Document the approved-destination registry process and what "unavailable" means for a stale link; explain withdrawal limits (delivered bytes cannot be recalled).

---

## Blueprint Reconciliation

BLUEPRINT.md section 23 (23 LMS overview, 23.1 applicability and 23.2 `course_materials`) holds the nine spans behind this feature. They are reconciled as the nine ACCEPTED candidates below (`BLUEPRINT_RECONCILIATION.json`, all NORMATIVE, `owner_decision` null). Canonical Blueprint admission (`INV-VERIFY-056`) is still pending, so nothing here is canonically admitted. BP-CAND-0662 (sequential unlocking) belongs to BPB-LMS-DISCUSSION-UNLOCKING.

The Blueprint text in these spans is already consistent with PRODUCT_SPEC: span 1083 says the "Optional" anchor columns do not permit an unscoped or multiply scoped material, span 1088 says server-derived audiences replace a coarse `public`/`students_only` switch, and span 1086 forbids server-side fetching of external resources. The conflicts below are therefore between those statements and the live schema or code, other Blueprint passages, or the release profile and owner decisions. No contradiction is invented in the Blueprint itself.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirement in this feature |
|---|---|---|---|---|
| BP-CAND-0625 | Preserve separate LMS content, assessment, discussion, analytics, provider and offline capabilities. | BP-SPAN-1074 (BLUEPRINT.md L5775-5779, 23. Learning Management System (LMS)) | ACCEPTED | `BP-BLUEPRINT-0625-001` |
| BP-CAND-0626 | Select explicit learning outcomes without making institution taxonomy activate them. | BP-SPAN-1076 (BLUEPRINT.md L5784-5786, 23.1 LMS Overview & Architecture / Purpose) | ACCEPTED | `BP-BLUEPRINT-0626-001` |
| BP-CAND-0627 | Authorize guardian LMS access through current learner relationships and publication grants. | BP-SPAN-1078 (BLUEPRINT.md L5800-5801, 23.1 LMS Overview & Architecture / Applicability) | ACCEPTED | `BP-BLUEPRINT-0627-001` |
| BP-CAND-0628 | Reconcile scoped LMS aggregates and protect answer keys, accommodations and moderation partitions. | BP-SPAN-1081 (BLUEPRINT.md L5823-5829, 23.2 LMS Database Tables) | ACCEPTED | `BP-BLUEPRINT-0628-001` |
| BP-CAND-0629 | Require exactly one scoped course-offering or class-subject material anchor. | BP-SPAN-1083 (BLUEPRINT.md L5837-5862, 23.2 LMS Database Tables / course_materials) | ACCEPTED | `BP-BLUEPRINT-0629-001` |
| BP-CAND-0630 | Validate material metadata using the approved content category and localized minimum description. | BP-SPAN-1084 (BLUEPRINT.md L5863-5872, 23.2 LMS Database Tables / course_materials) | ACCEPTED | `BP-BLUEPRINT-0630-001` |
| BP-CAND-0631 | Validate external learning resources against approved destination, privacy, accessibility and link-rot policy. | BP-SPAN-1086 (BLUEPRINT.md L5878-5883, 23.2 LMS Database Tables / course_materials) | ACCEPTED | `BP-BLUEPRINT-0631-001` |
| BP-CAND-0632 | Require one policy-compatible material source rather than empty or competing sources. | BP-SPAN-1087 (BLUEPRINT.md L5884-5889, 23.2 LMS Database Tables / course_materials) | ACCEPTED | `BP-BLUEPRINT-0632-001` |
| BP-CAND-0633 | Version material publication and derive its audience from current scoped relationships. | BP-SPAN-1088 (BLUEPRINT.md L5890-5916, 23.2 LMS Database Tables / course_materials) | ACCEPTED | `BP-BLUEPRINT-0633-001` |

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Span 1083: the `course_id`, `subject_id`, `class_id` columns are "Optional", and a delivery-anchor constraint requires exactly one scoped tertiary offering/course reference or one K-12 class-plus-subject composite in one tenant and leaf school. | Live `course_materials` has the three nullable anchor columns, `organization_id`, and no CHECK or composite school-equality rule (a tertiary `course_offering_id` column does not exist). | The span's constraint governs: add the exactly-one-anchor CHECK and the composite school-equality rule; legacy rows with an invalid anchor are listed for the school, never auto-repaired. | RESOLVED (design); implementation pending D3 |
| 2 | Span 1088: `publication_state` and `audience_rule_version`; draft, reviewed, published and withdrawn are separate immutable transitions; audiences are server-derived. | Live `course_materials.visibility` (`students_only` default) is the coarse switch the span replaces, and rows carry no publication version. | Publication versions replace `visibility`, which leaves every enabled read path (dropped after a recorded zero-read period). | RESOLVED (design); implementation pending D3 |
| 3 | Span 1087 and the `object_reference` field: an opaque NestJS-authorized object identifier and no permanent public object URL; the record cannot carry neither source, both, or a source of the wrong type. | Live `file_url String?` and `external_url String?` are raw URL columns with no source constraint, and `material_type` is a free `VarChar(50)`. | Opaque file id only; `source_kind` with a CHECK matching the populated source; closed `material_type` enum; `file_url` is never persisted as a public URL. | RESOLVED (design); implementation pending D3 |
| 4 | Span 1086: an external resource is a validated reference to a profile-approved destination and is not fetched server-side. | Live `external_url` accepts an arbitrary string and no registry of approved destinations exists. | Validate against the profile registry; the registry is empty until a profile supplies it, so external links are refused by default. | RESOLVED (design) / OPEN: approved-destination list is a profile value, decision `DECISION::BP-BLUEPRINT-0631-001` |
| 5 | Span 1084: `material_type` values include `video`, which may be an object or a provider-hosted resource. | Section 23.5 provider video and recording quarantine is a separate capability (span 1074: separate capabilities). | 0632: the type defines the one allowed source; recorded provider video enters through BPB-LMS-VIDEO-PROVIDER quarantine and publication. | RESOLVED (scope) |
| 6 | Span 1078: guardian access only through a current learner relationship, purpose, school scope and publication grant. | FIRST_SCHOOL_PORTAL_V1 is staff-only and has no guardian actor (LB-04). | Built dormant and unreachable in release 1; the server denies. | RESOLVED (release 1) / OPEN: guardian reads of materials need counsel via LB-08, decision ids `LB-04`, `LB-08` |
| 7 | Span 1081 calls the table definitions "discovery sketches, not approved migrations". | A reader could copy the sketches as DDL. | The sketches are not DDL; the Data Model Requirements section of this file is the reviewed contract. | RESOLVED |
| 8 | Spans 1074 and 1076: LMS capabilities are separate and an institution type enables none of them. | FIRST_SCHOOL_PORTAL_V1 lists none of the LMS rows (they are among the 614 disabled full-scope rows). | All LMS operations are disabled until a profile lists them; the capability profile is a projection of the admitted release profile (ADR-007), not an independent authority. | RESOLVED (recorded) |
| 9 | Section 23.7 mentions accessible printable documents where an approved offline alternative exists. | LB-18: the first-school portal is online-only. | Release 1 has no offline or print path; the later profile is BPB-LMS-OFFLINE-EXPERIENCE. | RESOLVED (release 1) |

---

## Acceptance Criteria (Gherkin)

### US-66.1 — Enable LMS capabilities one at a time

#### Scenario: Enable LMS materials while quizzes, recording and analytics stay unapproved (BP-BLUEPRINT-0625-AC-001; BP-BLUEPRINT-0625-001)
*   **Given** the release profile lists the materials read operation and lists no quiz, recording or analytics operation
*   **When** a caller with every role invokes quiz creation, recording start and the analytics event feed
*   **Then** each answers a disabled-operation denial at the server with no side effect
*   **And** the LMS module being present grants none of them, and navigation for them is absent

#### Scenario: Select a university taxonomy with no approved online-learning outcomes (BP-BLUEPRINT-0626-AC-001; BP-BLUEPRINT-0626-001)
*   **Given** a tenant is configured with the university institution taxonomy
*   **And** its release profile lists no LMS outcome
*   **When** I list the enabled LMS capabilities for that tenant
*   **Then** the list is empty and every LMS operation is denied
*   **And** adding an approved outcome enables exactly the named operations and no neighbor

---

### US-66.2 — Admit only partitioned, scoped LMS aggregates

#### Scenario: Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row (BP-BLUEPRINT-0628-AC-001; BP-BLUEPRINT-0628-001)
*   **Given** a draft migration adds answer_key and moderation_evidence columns to an ordinary LMS table without RLS or version provenance
*   **When** the migration admission check runs
*   **Then** the migration is refused and the missing partitions, scope columns, RLS policy and provenance are named
*   **And** an aggregate that uses created_at/updated_at as its availability or publication authority is refused

---

### US-66.3 — Create material with one scoped anchor, valid metadata and one source

#### Scenario: Submit no anchor, both anchors or a cross-school class and subject (BP-BLUEPRINT-0629-AC-001; BP-BLUEPRINT-0629-001)
*   **Given** I am a teacher with a current staff assignment in school X
*   **When** I create a material with no anchor, then with both a course and a class-plus-subject, then with a class from school X and a subject from school Y
*   **Then** all three requests are rejected before any material row exists
*   **And** a single valid anchor creates a non-published draft

#### Scenario: Create material with an invalid category or an oversized unsafe description (BP-BLUEPRINT-0630-AC-001; BP-BLUEPRINT-0630-001)
*   **Given** the approved content categories are a closed list
*   **When** I create a material with category "misc-anything" and a description containing script markup of excessive length
*   **Then** the request is rejected with a validation error naming the field
*   **And** a valid category with a bounded description renders as inert text and no unknown field is persisted

#### Scenario: Set material type video with both an object and an external resource, or neither (BP-BLUEPRINT-0632-AC-001; BP-BLUEPRINT-0632-001)
*   **Given** the policy for type "video" requires exactly one accepted source
*   **When** I create a video material with both an object reference and an external resource, then with neither
*   **Then** both requests are rejected before commit
*   **And** a material with the single policy-allowed source is accepted, and an object of the wrong type is rejected

---

### US-66.4 — Refuse unsafe or stale external resources

#### Scenario: Supply an external resource that redirects to an unsafe tracking target (BP-BLUEPRINT-0631-AC-001; BP-BLUEPRINT-0631-001)
*   **Given** the profile approves destination provider P and forbids tracking redirects
*   **When** I submit a link on provider P that redirects to a tracking or unapproved host
*   **Then** the resource is refused and the server performs no outbound fetch of the supplied URL
*   **And** an approved resource with a disallowed age/safety, accessibility or redirect behavior is refused

#### Scenario: A broken approved destination is labelled unavailable (BP-BLUEPRINT-0631-AC-001, continued)
*   **Given** an approved external resource now fails its approved check
*   **When** a learner opens the material
*   **Then** the resource shows an "unavailable" label and the approved alternative; nothing claims the destination is safe from its domain alone

---

### US-66.5 — Publish, withdraw and read material under a current audience

#### Scenario: Remove a guardian relationship before reading a published assignment or material (BP-BLUEPRINT-0627-AC-001; BP-BLUEPRINT-0627-001)
*   **Given** a material is published to a class and a guardian once held a relationship with a learner in that class
*   **And** the relationship was removed
*   **When** the otherwise valid guardian identity requests the protected content
*   **Then** the request is denied and no content or existence is disclosed
*   **And** the same denial applies when the protected object is a published assignment
*   **And** a current guardian with the wrong school, purpose or publication grant is denied the same way
*   **And** a valid exact grant returns only its authorized projection and its revocation denies new access

#### Scenario: Withdraw material or revoke audience membership after publication (BP-BLUEPRINT-0633-AC-001; BP-BLUEPRINT-0633-001)
*   **Given** material M was published as audience version V1 to class 7A
*   **And** a learner is later removed from class 7A
*   **When** the learner retrieves M directly, then staff withdraw M
*   **Then** the learner read is denied by the current grant and the withdrawn material denies all new reads and capability renewals
*   **And** V1 and its publication history remain in the audit record
*   **And** a current scoped uploader first creates a draft, a required review follows, and only then does publication create an immutable audience version
*   **And** a creator whose staff assignment went stale cannot advance a draft to published
*   **And** withdrawal denies new reads and capability renewal while a prior directly issued capability keeps only the approved bounded exposure, and the UI states the truthful irreversible-byte limit (delivered bytes cannot be recalled)

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows are in `features/anchors/BPB-LMS-CONTENT.json`. A case named here that does not exist yet is the contract name the implementer creates (describe + test title); it is not a claim that the case exists today.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Enable LMS materials while quizzes, recording and analytics stay unapproved | PRODUCT-D1-BPB-LMS-CONTENT | BP-BLUEPRINT-0625-001 | BP-BLUEPRINT-0625-AC-001 | `SPEC-CASE requirement-trace` |
| Select a university taxonomy with no approved online-learning outcomes | PRODUCT-D1-BPB-LMS-CONTENT | BP-BLUEPRINT-0626-001 | BP-BLUEPRINT-0626-AC-001 | `SPEC-CASE requirement-trace` |
| Remove a guardian relationship before reading a published assignment or material | PRODUCT-D1-BPB-LMS-CONTENT | BP-BLUEPRINT-0627-001 | BP-BLUEPRINT-0627-AC-001 | `SPEC-CASE requirement-trace` |
| Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row | PRODUCT-D1-BPB-LMS-CONTENT | BP-BLUEPRINT-0628-001 | BP-BLUEPRINT-0628-AC-001 | `SPEC-CASE requirement-trace` |
| Submit no anchor, both anchors or a cross-school class and subject | PRODUCT-D1-BPB-LMS-CONTENT | BP-BLUEPRINT-0629-001 | BP-BLUEPRINT-0629-AC-001 | `SPEC-CASE requirement-trace` |
| Create material with an invalid category or an oversized unsafe description | PRODUCT-D1-BPB-LMS-CONTENT | BP-BLUEPRINT-0630-001 | BP-BLUEPRINT-0630-AC-001 | `SPEC-CASE requirement-trace` |
| Supply an external resource that redirects to an unsafe tracking target | PRODUCT-D1-BPB-LMS-CONTENT | BP-BLUEPRINT-0631-001 | BP-BLUEPRINT-0631-AC-001 | `SPEC-CASE requirement-trace` |
| Set material type video with both an object and an external resource, or neither | PRODUCT-D1-BPB-LMS-CONTENT | BP-BLUEPRINT-0632-001 | BP-BLUEPRINT-0632-AC-001 | `SPEC-CASE requirement-trace` |
| Withdraw material or revoke audience membership after publication | PRODUCT-D1-BPB-LMS-CONTENT | BP-BLUEPRINT-0633-001 | BP-BLUEPRINT-0633-AC-001 | `SPEC-CASE requirement-trace` |
| Enable LMS materials while quizzes, recording and analytics stay unapproved | PRODUCT-D2-BPB-LMS-CONTENT | BP-BLUEPRINT-0625-001 | BP-BLUEPRINT-0625-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-policy-helper.spec.ts::graph-lms-content policy helper BP-BLUEPRINT-0625-AC-001: Enable LMS materials while quizzes, recording and analytics stay unapproved` |
| Select a university taxonomy with no approved online-learning outcomes | PRODUCT-D2-BPB-LMS-CONTENT | BP-BLUEPRINT-0626-001 | BP-BLUEPRINT-0626-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-policy-helper.spec.ts::graph-lms-content policy helper BP-BLUEPRINT-0626-AC-001: Select a university taxonomy with no approved online-learning outcomes` |
| Remove a guardian relationship before reading a published assignment or material | PRODUCT-D2-BPB-LMS-CONTENT | BP-BLUEPRINT-0627-001 | BP-BLUEPRINT-0627-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-policy-helper.spec.ts::graph-lms-content policy helper BP-BLUEPRINT-0627-AC-001: Remove a guardian relationship before reading a published assignment or material` |
| Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row | PRODUCT-D2-BPB-LMS-CONTENT | BP-BLUEPRINT-0628-001 | BP-BLUEPRINT-0628-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-policy-helper.spec.ts::graph-lms-content policy helper BP-BLUEPRINT-0628-AC-001: Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row` |
| Submit no anchor, both anchors or a cross-school class and subject | PRODUCT-D2-BPB-LMS-CONTENT | BP-BLUEPRINT-0629-001 | BP-BLUEPRINT-0629-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-policy-helper.spec.ts::graph-lms-content policy helper BP-BLUEPRINT-0629-AC-001: Submit no anchor, both anchors or a cross-school class and subject` |
| Create material with an invalid category or an oversized unsafe description | PRODUCT-D2-BPB-LMS-CONTENT | BP-BLUEPRINT-0630-001 | BP-BLUEPRINT-0630-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-policy-helper.spec.ts::graph-lms-content policy helper BP-BLUEPRINT-0630-AC-001: Create material with an invalid category or an oversized unsafe description` |
| Supply an external resource that redirects to an unsafe tracking target | PRODUCT-D2-BPB-LMS-CONTENT | BP-BLUEPRINT-0631-001 | BP-BLUEPRINT-0631-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-policy-helper.spec.ts::graph-lms-content policy helper BP-BLUEPRINT-0631-AC-001: Supply an external resource that redirects to an unsafe tracking target` |
| Set material type video with both an object and an external resource, or neither | PRODUCT-D2-BPB-LMS-CONTENT | BP-BLUEPRINT-0632-001 | BP-BLUEPRINT-0632-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-policy-helper.spec.ts::graph-lms-content policy helper BP-BLUEPRINT-0632-AC-001: Set material type video with both an object and an external resource, or neither` |
| Withdraw material or revoke audience membership after publication | PRODUCT-D2-BPB-LMS-CONTENT | BP-BLUEPRINT-0633-001 | BP-BLUEPRINT-0633-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-policy-helper.spec.ts::graph-lms-content policy helper BP-BLUEPRINT-0633-AC-001: Withdraw material or revoke audience membership after publication` |
| Enable LMS materials while quizzes, recording and analytics stay unapproved | PRODUCT-D3-BPB-LMS-CONTENT | BP-BLUEPRINT-0625-001 | BP-BLUEPRINT-0625-AC-001 | `JEST-CASE backend/src/lms/lms.controller.spec.ts::BPB-LMS-CONTENT D3 server primitives BP-BLUEPRINT-0625-AC-001: Enable LMS materials while quizzes, recording and analytics stay unapproved` |
| Select a university taxonomy with no approved online-learning outcomes | PRODUCT-D3-BPB-LMS-CONTENT | BP-BLUEPRINT-0626-001 | BP-BLUEPRINT-0626-AC-001 | `JEST-CASE backend/src/lms/lms.controller.spec.ts::BPB-LMS-CONTENT D3 server primitives BP-BLUEPRINT-0626-AC-001: Select a university taxonomy with no approved online-learning outcomes` |
| Remove a guardian relationship before reading a published assignment or material | PRODUCT-D3-BPB-LMS-CONTENT | BP-BLUEPRINT-0627-001 | BP-BLUEPRINT-0627-AC-001 | `JEST-CASE backend/src/lms/lms-material-access.helper.spec.ts::BPB-LMS-CONTENT D3 server primitives BP-BLUEPRINT-0627-AC-001: Remove a guardian relationship before reading a published assignment or material` |
| Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row | PRODUCT-D3-BPB-LMS-CONTENT | BP-BLUEPRINT-0628-001 | BP-BLUEPRINT-0628-AC-001 | `JEST-CASE backend/src/lms/lms-library-authorization-boundary.spec.ts::BPB-LMS-CONTENT D3 server primitives BP-BLUEPRINT-0628-AC-001: Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row` |
| Submit no anchor, both anchors or a cross-school class and subject | PRODUCT-D3-BPB-LMS-CONTENT | BP-BLUEPRINT-0629-001 | BP-BLUEPRINT-0629-AC-001 | `JEST-CASE backend/src/lms/lms-materials-create.service.spec.ts::BPB-LMS-CONTENT D3 server primitives BP-BLUEPRINT-0629-AC-001: Submit no anchor, both anchors or a cross-school class and subject` |
| Create material with an invalid category or an oversized unsafe description | PRODUCT-D3-BPB-LMS-CONTENT | BP-BLUEPRINT-0630-001 | BP-BLUEPRINT-0630-AC-001 | `JEST-CASE backend/src/lms/lms-materials-create.service.spec.ts::BPB-LMS-CONTENT D3 server primitives BP-BLUEPRINT-0630-AC-001: Create material with an invalid category or an oversized unsafe description` |
| Supply an external resource that redirects to an unsafe tracking target | PRODUCT-D3-BPB-LMS-CONTENT | BP-BLUEPRINT-0631-001 | BP-BLUEPRINT-0631-AC-001 | `JEST-CASE backend/src/lms/lms-materials-create.service.spec.ts::BPB-LMS-CONTENT D3 server primitives BP-BLUEPRINT-0631-AC-001: Supply an external resource that redirects to an unsafe tracking target` |
| Set material type video with both an object and an external resource, or neither | PRODUCT-D3-BPB-LMS-CONTENT | BP-BLUEPRINT-0632-001 | BP-BLUEPRINT-0632-AC-001 | `JEST-CASE backend/src/lms/lms-materials-create.service.spec.ts::BPB-LMS-CONTENT D3 server primitives BP-BLUEPRINT-0632-AC-001: Set material type video with both an object and an external resource, or neither` |
| Withdraw material or revoke audience membership after publication | PRODUCT-D3-BPB-LMS-CONTENT | BP-BLUEPRINT-0633-001 | BP-BLUEPRINT-0633-AC-001 | `JEST-CASE backend/src/lms/lms-material-access.helper.spec.ts::BPB-LMS-CONTENT D3 server primitives BP-BLUEPRINT-0633-AC-001: Withdraw material or revoke audience membership after publication` |
| Enable LMS materials while quizzes, recording and analytics stay unapproved | PRODUCT-D4-BPB-LMS-CONTENT | BP-BLUEPRINT-0625-001 | BP-BLUEPRINT-0625-AC-001 | `JEST-CASE backend/src/lms/lms-materials.controller.spec.ts::BPB-LMS-CONTENT D4 joined journey BP-BLUEPRINT-0625-AC-001: Enable LMS materials while quizzes, recording and analytics stay unapproved` |
| Select a university taxonomy with no approved online-learning outcomes | PRODUCT-D4-BPB-LMS-CONTENT | BP-BLUEPRINT-0626-001 | BP-BLUEPRINT-0626-AC-001 | `JEST-CASE backend/src/lms/lms-materials.controller.spec.ts::BPB-LMS-CONTENT D4 joined journey BP-BLUEPRINT-0626-AC-001: Select a university taxonomy with no approved online-learning outcomes` |
| Remove a guardian relationship before reading a published assignment or material | PRODUCT-D4-BPB-LMS-CONTENT | BP-BLUEPRINT-0627-001 | BP-BLUEPRINT-0627-AC-001 | `JEST-CASE backend/src/lms/lms-reads.controller.spec.ts::BPB-LMS-CONTENT D4 joined journey BP-BLUEPRINT-0627-AC-001: Remove a guardian relationship before reading a published assignment or material` |
| Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row | PRODUCT-D4-BPB-LMS-CONTENT | BP-BLUEPRINT-0628-001 | BP-BLUEPRINT-0628-AC-001 | `JEST-CASE backend/src/lms/lms-materials-create.controller.spec.ts::BPB-LMS-CONTENT D4 joined journey BP-BLUEPRINT-0628-AC-001: Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row` |
| Submit no anchor, both anchors or a cross-school class and subject | PRODUCT-D4-BPB-LMS-CONTENT | BP-BLUEPRINT-0629-001 | BP-BLUEPRINT-0629-AC-001 | `JEST-CASE backend/src/lms/lms-materials-create.controller.spec.ts::BPB-LMS-CONTENT D4 joined journey BP-BLUEPRINT-0629-AC-001: Submit no anchor, both anchors or a cross-school class and subject` |
| Create material with an invalid category or an oversized unsafe description | PRODUCT-D4-BPB-LMS-CONTENT | BP-BLUEPRINT-0630-001 | BP-BLUEPRINT-0630-AC-001 | `JEST-CASE backend/src/lms/lms-materials-create.controller.spec.ts::BPB-LMS-CONTENT D4 joined journey BP-BLUEPRINT-0630-AC-001: Create material with an invalid category or an oversized unsafe description` |
| Supply an external resource that redirects to an unsafe tracking target | PRODUCT-D4-BPB-LMS-CONTENT | BP-BLUEPRINT-0631-001 | BP-BLUEPRINT-0631-AC-001 | `JEST-CASE backend/src/lms/lms-materials-write.controller.spec.ts::BPB-LMS-CONTENT D4 joined journey BP-BLUEPRINT-0631-AC-001: Supply an external resource that redirects to an unsafe tracking target` |
| Set material type video with both an object and an external resource, or neither | PRODUCT-D4-BPB-LMS-CONTENT | BP-BLUEPRINT-0632-001 | BP-BLUEPRINT-0632-AC-001 | `JEST-CASE backend/src/lms/lms-materials-create.controller.spec.ts::BPB-LMS-CONTENT D4 joined journey BP-BLUEPRINT-0632-AC-001: Set material type video with both an object and an external resource, or neither` |
| Withdraw material or revoke audience membership after publication | PRODUCT-D4-BPB-LMS-CONTENT | BP-BLUEPRINT-0633-001 | BP-BLUEPRINT-0633-AC-001 | `JEST-CASE backend/src/lms/lms-materials-write.controller.spec.ts::BPB-LMS-CONTENT D4 joined journey BP-BLUEPRINT-0633-AC-001: Withdraw material or revoke audience membership after publication` |
| Enable LMS materials while quizzes, recording and analytics stay unapproved | PRODUCT-D5-BPB-LMS-CONTENT | BP-BLUEPRINT-0625-001 | BP-BLUEPRINT-0625-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-acceptance.spec.ts::graph-lms-content acceptance BP-BLUEPRINT-0625-AC-001: Enable LMS materials while quizzes, recording and analytics stay unapproved` |
| Select a university taxonomy with no approved online-learning outcomes | PRODUCT-D5-BPB-LMS-CONTENT | BP-BLUEPRINT-0626-001 | BP-BLUEPRINT-0626-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-acceptance.spec.ts::graph-lms-content acceptance BP-BLUEPRINT-0626-AC-001: Select a university taxonomy with no approved online-learning outcomes` |
| Remove a guardian relationship before reading a published assignment or material | PRODUCT-D5-BPB-LMS-CONTENT | BP-BLUEPRINT-0627-001 | BP-BLUEPRINT-0627-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-acceptance.spec.ts::graph-lms-content acceptance BP-BLUEPRINT-0627-AC-001: Remove a guardian relationship before reading a published assignment or material` |
| Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row | PRODUCT-D5-BPB-LMS-CONTENT | BP-BLUEPRINT-0628-001 | BP-BLUEPRINT-0628-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-acceptance.spec.ts::graph-lms-content acceptance BP-BLUEPRINT-0628-AC-001: Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row` |
| Submit no anchor, both anchors or a cross-school class and subject | PRODUCT-D5-BPB-LMS-CONTENT | BP-BLUEPRINT-0629-001 | BP-BLUEPRINT-0629-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-acceptance.spec.ts::graph-lms-content acceptance BP-BLUEPRINT-0629-AC-001: Submit no anchor, both anchors or a cross-school class and subject` |
| Create material with an invalid category or an oversized unsafe description | PRODUCT-D5-BPB-LMS-CONTENT | BP-BLUEPRINT-0630-001 | BP-BLUEPRINT-0630-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-acceptance.spec.ts::graph-lms-content acceptance BP-BLUEPRINT-0630-AC-001: Create material with an invalid category or an oversized unsafe description` |
| Supply an external resource that redirects to an unsafe tracking target | PRODUCT-D5-BPB-LMS-CONTENT | BP-BLUEPRINT-0631-001 | BP-BLUEPRINT-0631-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-acceptance.spec.ts::graph-lms-content acceptance BP-BLUEPRINT-0631-AC-001: Supply an external resource that redirects to an unsafe tracking target` |
| Set material type video with both an object and an external resource, or neither | PRODUCT-D5-BPB-LMS-CONTENT | BP-BLUEPRINT-0632-001 | BP-BLUEPRINT-0632-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-acceptance.spec.ts::graph-lms-content acceptance BP-BLUEPRINT-0632-AC-001: Set material type video with both an object and an external resource, or neither` |
| Withdraw material or revoke audience membership after publication | PRODUCT-D5-BPB-LMS-CONTENT | BP-BLUEPRINT-0633-001 | BP-BLUEPRINT-0633-AC-001 | `JEST-CASE backend/src/common/graph-lms-content-acceptance.spec.ts::graph-lms-content acceptance BP-BLUEPRINT-0633-AC-001: Withdraw material or revoke audience membership after publication` |

Anchor sufficiency rule: one anchor proves one AC in full. Where an AC has several sentences, the named test asserts every sentence through the Gherkin scenarios that cite it (including the "continued" scenarios); a test that proves only one half does not satisfy the anchor. Existing specs named in D3/D4 anchors are baseline patterns only, and every anchored case is created or extended with its contract title.

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 66 (BPB-LMS-CONTENT) from @features/feature-66-lms-content.md on branch `feature/66-lms-content`.

Migrate `backend/src/lms/lms-materials-*`, `lms-material-*.helper.ts` and `lms-reads.*` onto the contract; keep files off. Put new logic in `-helper.ts`/`-guard.ts` files (services 200 lines, controllers 150). Prove the exactly-one-anchor and exactly-one-source CHECK constraints at SQL level as well as in services. Add a network spy test proving no outbound fetch of user URLs. Never hand-edit generated clients.

Layer order: D2 policy-input boundary (backend/src/common/graph-lms-content-policy-helper.ts) -> D3 server primitives -> D4 joined journey -> D5 acceptance (backend/src/common/graph-lms-content-acceptance.spec.ts).
Map every Gherkin scenario in the Test Coverage Map to the exact anchor named there; create each named case; run the canonical checks (never skip or todo a case).
Backend verification: docker info first, then node scripts/canonical-backend-verification.mjs run, then check. Portal: pnpm --filter @brightpath/portal test. Regenerate OpenAPI (cd backend && npm run swagger:export) and the TS/Dart client projections only through the pinned generation scripts.
Obey CLAUDE.md: tenant plus school/resource predicate on every backend query, DTO validation on every endpoint, MUI v7 for web, no Supabase business calls from clients, god-file caps (services 200, controllers 150, portal 300).
Every operation stays disabled unless an approved release profile lists it; the first-school profile lists none of this feature (see Release Status).
Do not implement behavior that is not in this spec. If the spec is wrong, stop and report the contradiction with its requirement id.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-LMS-CONTENT.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-LMS-CONTENT`: `backend/src/lms/lms-content.controller.ts`, `backend/src/lms/lms-content.helper.ts`, `backend/src/lms/dto/lms-content.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] a mutation test shows that removing the exactly-one-anchor check, the source-kind match or the per-read audience derivation makes the named anchor fail
- [ ] no persisted public file URL (`file_url`) and no read of `visibility` remains on any enabled path, and `course_materials` carries the exactly-one-anchor and source-kind CHECKs proved by SQL-level negative tests
- [ ] the migration admission check for BP-BLUEPRINT-0628 is an executable test over the migration SQL that refuses an aggregate lacking tenant/school scope, RLS, version provenance or a separate answer-key/accommodation/research/moderation partition
- [ ] the capability-profile table drives every LMS operation guard; a test enumerates all LMS routes and proves each denies without its operation
- [ ] the legacy `DELETE /lms/materials/:id` can no longer erase a published material (test: publish, delete, history still readable by the audit capability)
- [ ] `bash scripts/ci-local-gates.sh` green and the canonical backend receipt `check` current for the exact tree; every `BP-GLOBAL-AC` A cell has evidence

---

## Out of Scope

- Assignments, quizzes and forums: `BPB-LMS-ASSIGNMENT-MODEL`, `BPB-LMS-QUIZ-MODEL`, `BPB-LMS-FORUM-MODEL`.
- Provider video scheduling, recording and quarantine: `BPB-LMS-VIDEO-PROVIDER`.
- Offline caching, preload and printable output: `BPB-LMS-OFFLINE-EXPERIENCE`.
- Sequential unlocking and module prerequisites: `BPB-LMS-DISCUSSION-UNLOCKING`.
- LMS analytics and recognition: `BPB-LMS-ANALYTICS-RECOGNITION`.
- File reservation, scanning and storage lifecycle: `BPB-API-FILE-ISSUANCE`, `BPB-WORKFLOW-FILES-OFFLINE-JOBS`.
- SCORM/LTI import, a content-authoring editor, version diffing, and any default approved-destination list or category list (profile values).
- Native Flutter screens for materials.

---

## Release Status

- **FIRST_SCHOOL_PORTAL_V1 (draft profile):** none of this feature's requirement rows is listed. The profile's 141 pilot-template atomic rows are partitioned 46 proposed ENABLED (draft, unapproved) (list A), 45 owner-decision candidates (list B) and 50 disabled (list C); the 614 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows, which hold every `BP-BLUEPRINT-06xx` LMS row cited here, stay disabled. The profile cohort is staff only (no learner or guardian access), web portal only, and online-only (LB-18).
- **Waiting on owner decisions:** the rows become candidates only through a later release profile that names its learner and guardian actors (LB-04, LB-08), its file policy (OWNER-FILE-001 option C and the D3-FILE-FORMATS scanner policy) and each provider (OWNER-PROVIDER-001 decided Option A, Resend email only; any other provider needs a reopened decision and a separate profile). The decisions of 2026-10-07 were made under the owner's delegation and are not owner-approved until the owner signs the receipts.
- **Post-launch:** this feature is to be delivered as dormant, non-activating contracts and server primitives (the intended design, not a statement of what exists today; none of it is enabled). Nothing here may be reachable in the first-school build; disabled routes answer the single registered disabled-operation response at the server (today `503 RELEASE_AUTHORITY_UNAVAILABLE`; target `404 RELEASE.OPERATION.DISABLED`, decided O-53-4; `BP-RELEASE-AC-001`) and knowing a URL does not bypass that.
- **Rows in this feature:** `BP-BLUEPRINT-0625`, `0626`, `0627`, `0628`, `0629`, `0630`, `0631`, `0632`, `0633` (full-scope proposal, disabled). Disabled-until: a profile lists the materials operation, names learner/guardian actors, and for object materials activates the file lifecycle.

**Activation blockers from the register (generated).** 9 of the 9 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? For this feature the honest answer is: it produces a VERIFIED, dormant, non-activating implementation; it cannot produce PRODUCTION-COMPLETE for `FIRST_SCHOOL_PORTAL_V1`, because none of its rows is listed there, and this spec does not pretend otherwise.

**1. Specification integrity.** Evidence that this is the correct, current, complete-enough expression of the intended outcome:
- Every requirement and acceptance criterion of the five graph tasks appears in Functional Requirements, the Gherkin section and the Test Coverage Map; `features/check_specs.py` and the anchor file (`features/anchors/BPB-LMS-CONTENT.json`) prove one anchor per `ac_map` entry per task.
- Each statement traces to its Blueprint span(s) through `docs/architecture/BLUEPRINT_RECONCILIATION.json` (all ACCEPTED, `owner_decision` null) and to the owner decisions and draft profile named under Blueprint Reconciliation; every contradiction there is RESOLVED with its reason or OPEN with an owner.
- Falsifiers (evidence that would prove this specification wrong): an independent LB-06 review that finds an AC outside the feature's intent or a missing AC; a school or counsel decision (LB-04, LB-07, LB-08) that contradicts an assumption stated here; a retained measurement on the named device showing a stated behavior is infeasible; an owner decision that enables a row differently from the Release Status section; a new ADR (for example the module aggregate or the transition engine) that changes a stated boundary. Any of these reopens the spec before the zero anchor.
- **Feature falsifiers.** Counsel ruling that guardians may not read school materials at all; a profile that needs public (unauthenticated) materials; evidence that the approved-destination registry cannot be maintained by the school.

**2. Implementation conformance.** The chain requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence |
|---|---|---|---|---|
| BP-BLUEPRINT-0625-001 | BP-BLUEPRINT-0625-AC-001 | DECISION-e96ab5d3140b62fa7424, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-CONTENT | BP-CAND-0625; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0626-001 | BP-BLUEPRINT-0626-AC-001 | DECISION-e96ab5d3140b62fa7424, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-CONTENT | BP-CAND-0626; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0627-001 | BP-BLUEPRINT-0627-AC-001 | DECISION-e96ab5d3140b62fa7424, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-CONTENT | BP-CAND-0627; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0628-001 | BP-BLUEPRINT-0628-AC-001 | DECISION-e96ab5d3140b62fa7424, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-CONTENT | BP-CAND-0628; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0629-001 | BP-BLUEPRINT-0629-AC-001 | DECISION-e96ab5d3140b62fa7424, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-CONTENT | BP-CAND-0629; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0630-001 | BP-BLUEPRINT-0630-AC-001 | DECISION-e96ab5d3140b62fa7424, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-CONTENT | BP-CAND-0630; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0631-001 | BP-BLUEPRINT-0631-AC-001 | DECISION-e96ab5d3140b62fa7424, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-CONTENT | BP-CAND-0631; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0632-001 | BP-BLUEPRINT-0632-AC-001 | DECISION-e96ab5d3140b62fa7424, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-CONTENT | BP-CAND-0632; anchors in the Test Coverage Map |
| BP-BLUEPRINT-0633-001 | BP-BLUEPRINT-0633-AC-001 | DECISION-e96ab5d3140b62fa7424, DECISION-5774bf5861c9643e035d | PRODUCT-D2..D5-BPB-LMS-CONTENT | BP-CAND-0633; anchors in the Test Coverage Map |

- **Production signals:** material_anchor_invalid, source_conflict, publication_denied and stale_external_resource.
- **Recovery control:** Keep material draft/quarantined, repair the exact source/anchor and publish a new authorized version without broadening audience.
- **Verification statement (plan):** Create material with absent/multiple/cross-school anchors or mismatched/internal external sources; assert a single scoped source, quarantine before publication and current audience-bound access.
- **Detected:** the signals above plus the D5 acceptance cases (`backend/src/common/graph-lms-content-acceptance.spec.ts`). **Contained:** release-profile gating and the ADR-007 kill switch deny the operation at the server; disabled routes answer the single registered disabled-operation response (`RELEASE.OPERATION.DISABLED`, feature 53 O-53-4 (decided 2026-10-09); today `503 RELEASE_AUTHORITY_UNAVAILABLE`). **Reversed:** remove the operation from the profile; retained records are never dropped; compensating records (supersession, correction) repair state without rewriting history.

**3. Completion path.**
- **IMPLEMENTED:** D2 policy-input boundary, D3 server primitives and D4 journey code merged through a PR to `dev`.
- **VERIFIED:** every anchor in the Test Coverage Map is green in its canonical check on the exact tree (canonical backend battery, portal tests, OpenAPI freshness).
- **CODE-CONVERGED:** the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW).
- **RELEASE-READY:** not claimable for `FIRST_SCHOOL_PORTAL_V1` (rows not listed). It becomes possible only when a later release profile lists the rows and the artifact, migration, configuration, recovery, security and operational evidence for that profile are ready.
- **PRODUCTION-COMPLETE:** only after deployment of such a profile, with the critical journey and the signals above healthy through the observation window and follow-ups owned.
- **FIXED-NOT-LIVE until then, with named owner actions:** (a) the owner signs the profile receipts and approves a later profile that lists these rows; (b) the school names the actors and policy values it owns (LB-04, LB-07); (c) counsel approves the privacy, consent and retention values (LB-08); (d) where a file or provider is involved, the owner decisions OWNER-FILE-001 / OWNER-PROVIDER-001 are reopened for that profile. Nothing here is called deployed or closed before those actions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
