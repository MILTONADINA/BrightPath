# Feature: Alumni Directory and Mentorship

**Feature ID:** 45
**BrightPath feature:** BPB-ALUMNI-DIRECTORY-MENTORSHIP
**Branch pattern:** `feature/45-alumni-directory-mentorship`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Alumni can be found, matched and mentored only through fields and purposes they individually published, with counts and filters that cannot reveal who is hidden, mentor relationships created by human safeguarding review rather than an algorithm, and success stories published only by a separate verified editorial authority.
**Graph tasks:** PRODUCT-D1-BPB-ALUMNI-DIRECTORY-MENTORSHIP (spec) · PRODUCT-D2..D5-BPB-ALUMNI-DIRECTORY-MENTORSHIP (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): BPB-ALUMNI-PROFILE-CONSENT (private-by-default profile, field-level publication grants, purpose grants, relationship versions); BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION (alumni identity binding and eligibility); BPA-IDENTITY-RELATIONSHIPS and BPA-TENANT-ISOLATION (relationship and scope predicates); consents module (withdrawal propagation); BPB-API-FILE-ISSUANCE for any media object grant (files are disabled in the first release).
**Related:** PRODUCT_SPEC requirements BP-BLUEPRINT-0714-001 to BP-BLUEPRINT-0719-001 (BLUEPRINT.md sections 24.4 Alumni Directory and 24.5 Mentorship Programs; candidates BP-CAND-0714 to BP-CAND-0719); BP-COMMUNITY-CAPABILITY-001; ADR-005, ADR-006, ADR-007; owner decisions LB-04, LB-05, LB-08, LB-07-COMMS, OWNER-FILE-001, OWNER-EXPORT-001; release profile FIRST_SCHOOL_PORTAL_V1 (all alumni rows outside list A).

---

## User Stories

### US-45.1: Search only over fields published to my audience and purpose
**As a** authorized alumni-programme staff member or eligible alumnus  
**I want to** directory search and filters to match and return only fields, and only people, published to my exact purpose and audience  
**So that** a location or employer search cannot reveal a hidden field or whether a person exists

**Priority:** P1  
**Independent test:** Search by employer for a person whose employer grant was removed: no row, and a match count identical to a database where that person never existed.  
**Acceptance scenarios:** see ### US-45.1 under Acceptance Criteria

### US-45.2: Withdrawal applies everywhere at once
**As a** alumnus  
**I want to** withdrawing a field grant, changing audience or losing a relationship to take effect on direct lookup, search, count, export, cache and queued communication  
**So that** nothing keeps showing or contacting me after I withdraw

**Priority:** P1  
**Independent test:** Withdraw a field grant with a queued communication and a cached projection: the next lookup, count and dequeue each apply the restriction.  
**Acceptance scenarios:** see ### US-45.2 under Acceptance Criteria

### US-45.3: Intersecting filters cannot become an inference oracle
**As a** privacy officer  
**I want to** the configured minimum-cohort, suppression, noise or denial policy to hold across rows, counts, pagination, exports, errors and timing for intersecting filters  
**So that** adjacent small-cohort queries cannot disclose a protected person or attribute

**Priority:** P1  
**Independent test:** Query a cohort of size N and N-1 by adding a filter: both responses are indistinguishable in rows, counts, error and timing class.  
**Acceptance scenarios:** see ### US-45.3 under Acceptance Criteria

### US-45.4: Mentor relationships are consented, explainable and human-reviewed
**As a** alumni-programme owner  
**I want to** mentors to opt in, eligible learners to request mentorship under age and guardian rules, explainable proposals to be reviewed for conflict, suitability, disclosure and consent, and relationships to be bounded with a safe exit  
**So that** no algorithmic match can create a relationship with a minor or bypass safeguarding

**Priority:** P1  
**Independent test:** Create a proposal for a mentor with a flagged conflict with a minor: the review queue blocks it and no relationship row can be created.  
**Acceptance scenarios:** see ### US-45.4 under Acceptance Criteria

### US-45.5: Mentorship measures only under an approved inventory
**As a** programme coordinator  
**I want to** connection counts, meeting frequency, learner feedback and outcome measures to be collected only under a separately approved event inventory with exact source completeness  
**So that** missing observations are never reported as successful mentorship

**Priority:** P2  
**Independent test:** Log a meeting without an approved inventory: the counter and free text are not collected; the report states "not collected".  
**Acceptance scenarios:** see ### US-45.5 under Acceptance Criteria

### US-45.6: Success stories need editorial and subject authority
**As a** marketing editor  
**I want to** a success story to publish only the exact approved subject and media fields to its authorized audience until its expiry, after claim verification and subject authority  
**So that** mentorship participation never becomes publication permission

**Priority:** P2  
**Independent test:** Turn a mentorship outcome into a public story without claim verification: the publish operation denies, independent of mentorship consent.  
**Acceptance scenarios:** see ### US-45.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0714-001): Directory search, filters (graduation year/programme, industry/employer, location, mentorship availability, recruitment) and lookups MUST execute only over fields explicitly published to the caller's exact purpose and audience, and MUST return only those fields and only people published to that audience. A filter on a field without a grant MUST NOT match, and neither result rows nor counts may reveal the protected field or a person's presence. *Verified by:* BP-BLUEPRINT-0714-AC-001.
- **FR-002** (BP-BLUEPRINT-0714-001): Directory access is an explicit capability (`alumni.directory.search`, `alumni.directory.read`); an "alumni" label, graduation or role name MUST NOT be a universal audience and public discovery MUST NOT be assumed. Search over contact points (such as the current `current_email` match in today's alumni list) MUST be removed; contact points live in a purpose-bound partition. *Verified by:* BP-BLUEPRINT-0714-AC-001.
- **FR-003** (BP-BLUEPRINT-0715-001): Directory presence is private by default with no auto-publication after graduation or registration; field-specific visibility and search/filter grants replace a single all-profile switch, and contact details, precise location, employer and free text are independently minimised and never revealed merely because a match count or filter exists. A withdrawal of a field grant, a change of audience, loss of a relationship or compromise of an account MUST apply the current approved restriction at every boundary: direct lookup, search, count, export, cached projection and queued communication (re-evaluated at dequeue time). Only the retained cache exposure permitted by the cache policy may remain, and an alumni label never grants global directory access. *Verified by:* BP-BLUEPRINT-0715-AC-001.
- **FR-004** (BP-BLUEPRINT-0716-001): The configured minimum-cohort, suppression, noise or denial rule MUST be applied identically to result rows, counts, pagination, exports, error responses and timing class for intersecting filters, so adjacent small-cohort queries cannot disclose a protected person or attribute. The technique and threshold are release-profile policy values supplied by the owner and counsel, not chosen by this specification. *Verified by:* BP-BLUEPRINT-0716-AC-001.
  - **Governed disclosure-policy lifecycle (FR-004, J137).** A school's disclosure policy is data entered through this lifecycle; none is seeded or defaulted. A person holding the preparer capability drafts the minimum cohort (a whole number, at least the LB-08-SUPPRESSION floor), the mode (deny), an effective start and an optional end, with reason, evidence reference and provenance. A different person the school named as approver for `alumni.directory_disclosure` publishes that exact draft; the default approver port refuses, and a drafter publishing their own draft is refused with the prompt to invite and name an approver. Every decision is an append-only receipt and a replayed request is applied once. A publication never starts in the past and a version in force is never backdated. A version that has not started and is replaced by one that starts later stays in force until the later start; one replaced by a version that starts no later never takes effect. A replaced version's values are never changed; only its window is closed. The directory applies the latest published version that has started at the transaction time; once that version ends no earlier one revives, and with none in force it discloses no rows and no count. A policy only suppresses: it never adds a person or a field beyond the live consent grants, and a withdrawal or suspension wins over any policy. An open-ended policy row that no publication created is not rewritten: publication is refused until the owner reconciles it.
- **FR-005** (BP-BLUEPRINT-0717-001): A mentor relationship MUST require: alumnus opt-in with expertise and availability under a current mentorship purpose grant; an eligible learner request under the applicable age and guardian rules; an explainable proposal (programme/industry/availability factors, no opaque ranking); and a current human review of conflict, suitability, disclosure and consent before a bounded relationship exists. An algorithmic match MUST NOT establish the relationship or bypass safeguarding review. *Verified by:* BP-BLUEPRINT-0717-AC-001.
- **FR-006** (BP-BLUEPRINT-0717-001): Communication, complaints, withdrawal and periodic check-ins MUST retain minimum evidence under the safeguarding retention policy, and a safe reassignment or exit path MUST exist for both parties without exposing either party's contact details. *Verified by:* BP-BLUEPRINT-0717-AC-001.
- **FR-007** (BP-BLUEPRINT-0718-001): Mentorship programme measures (connections, meeting frequency, learner feedback, authorised outcome measures) MUST be collected only under a separately approved event inventory with purpose, denominator, nonresponse semantics, retention and kill switch. Without a current inventory, counters and free text MUST remain uncollected; missing purpose or incomplete observations MUST NOT become an inferred successful mentorship; withdrawal stops the affected collection and projection. *Verified by:* BP-BLUEPRINT-0718-AC-001.
- **FR-008** (BP-BLUEPRINT-0719-001): Publishing an alumni success story MUST require separate verified editorial/marketing authority: claim verification, subject authority or other lawful basis, exact approved subject/media fields, audience, expiry, and withdrawal/correction. Mentorship participation grants no editorial or media permission; withdrawal or correction denies new disclosure and retains permitted provenance. *Verified by:* BP-BLUEPRINT-0719-AC-001.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0714-001`, `BP-BLUEPRINT-0715-001`, `BP-BLUEPRINT-0717-001`, `BP-BLUEPRINT-0719-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0716-001`, `BP-BLUEPRINT-0718-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- No alumni row is in list A of FIRST_SCHOOL_PORTAL_V1 and the first cohort is staff-only (LB-04), so these operations are specified and tested but have no reachable production success path; learner (mentee) access is a later profile needing guardian identity decisions (LB-08).
- BPB-ALUMNI-PROFILE-CONSENT supplies private-by-default profiles, field-level publication grants (audience, purpose, effective window, receipt) and purpose grants (mentorship, recruitment, research/contact, fundraising are independent and revocable).
- The cohort/suppression/noise/denial technique and threshold are not chosen here (BP-CAND-0716 span note); the test double uses a configurable minimum-cohort policy, and the real values are owner/counsel inputs.
- Success-story media would use backend-issued one-purpose file capabilities; file operations are disabled in release 1 (OWNER-FILE-001), so media publication is specified but unreachable.
- Offline cached directory exposure requires a separately approved bounded custody design; none is approved, so the directory is connected-only.

## Edge Cases

- A filter combination matches exactly one hidden person: the response is identical to the no-match response in rows, count, status and timing class.
- A grant expires (effective window ends) between page 1 and page 2 of a search: page 2 omits the person and the cursor stays valid without leaking the change.
- An alumnus loses the relationship needed for a purpose while a communication is queued: the dequeue check denies it and records the denial.
- An account is compromised: operator suspends discovery; every projection, cache and queued message applies the restriction at the next boundary.
- Two filters each pass the minimum cohort but their intersection falls below it: the intersection is suppressed or denied by the same policy.
- Export requested while exports are disabled (OWNER-EXPORT-001): the single registered disabled-operation response (`RELEASE.OPERATION.DISABLED`, recommended 404-class and non-disclosing, feature 53 O-53-4 (decided 2026-10-09)); when later enabled, the export applies the same disclosure policy and withdrawal state at generation and at download.
- A mentor-mentee pair has a conflict discovered after approval: the relationship is suspended, the pair is reassigned, and communication access is revoked without deleting the safeguarding evidence.
- A mentee turns 18 or a guardian withdraws consent mid-relationship: eligibility is re-evaluated and the relationship ends or is re-consented per policy.
- A success story subject withdraws: new disclosure is denied immediately, caches expire per policy and the provenance is retained.
- A free-text feedback field contains a safeguarding disclosure: it routes to the safeguarding path and is not aggregated into programme measures.

## Success Criteria

- **SC-001**: A property test over generated grant/filter combinations shows zero differences in rows, counts or error class between a database containing a hidden person and one that does not (inference oracle suite).
- **SC-002**: After a withdrawal, 100% of the six boundaries (lookup, search, count, export, cache, queued communication) apply the restriction by the next protected boundary in the acceptance run; withdrawal propagation lag is measured and reported by `withdrawal_propagation_lag`.
- **SC-003**: Zero mentor relationships exist in the acceptance data without a recorded human conflict/suitability/consent review; the algorithmic proposal path cannot insert a relationship.
- **SC-004**: Zero mentorship counters or free-text feedback rows exist without an approved event inventory id.
- **SC-005**: No success story is publishable without claim verification and subject authority; mentorship consent alone returns 403/404 as designed.
- **SC-006**: All 6 `ac_map` entries have a named anchor per task, and `check_specs.py` exits 0 for this feature.

---

## Data Ownership & Isolation

All directory, mentorship and story records carry `tenant_id` and the leaf `organization_id` (ADR-006); every query predicates both plus the caller's audience and purpose. Prisma as `service_role` bypasses RLS, so RLS is independent defence only.

| Rule | Requirement |
|------|-------------|
| **Audience** | Audience is computed on the server from the caller's live capability, relationship and the field grant's audience rule; a client-supplied year, programme or "all" filter grants no access. |
| **Purpose** | Each operation names its purpose (directory, mentorship, recruitment, research/contact, fundraising); a grant for one purpose never authorizes another. |
| **Cross-school** | Another tenant's or sibling leaf's profile, mentorship or story returns 404; counts never include out-of-scope people. |
| **Minor protection** | Any relationship involving a minor requires the safeguarding reviewer capability and guardian/age eligibility; a mentor cannot self-review. |
| **Editorial authority** | Publishing a story requires `alumni.story.publish`, which is distinct from mentorship and from media permission; the subject's consent never creates publisher capability. |
| **Delegation ceiling** | A reviewer cannot grant the reviewer or publisher capability to themselves; grants follow the shared ceiling service (BPA-PRINCIPAL-CAPABILITIES). |
| **Role labels** | `ADMIN`/`PRINCIPAL` labels used by today's alumni controllers create no directory authority. |

---

## Key Entities

- **DirectoryEntry** (projection, never stored copy of student record): alumni profile id plus the set of fields currently published to a given audience and purpose.
- **FieldGrant** (from BPB-ALUMNI-PROFILE-CONSENT): field, audience rule, purpose, effective window, consent receipt, version.
- **DisclosurePolicyVersion**: minimum cohort, suppression/noise/denial mode, effective window (values supplied by the owner).
- **MentorOffer**, **MentorshipRequest**, **MentorshipProposal** (explainable factors), **MentorshipReview** (conflict, suitability, disclosure, consent, reviewer), **MentorshipRelationship** (bounded window, state), **MentorshipCheckIn**, **MentorshipComplaint**.
- **MentorshipEventInventory** and **MentorshipMeasure**: the approved event inventory and the measures collected under it.
- **SuccessStory**, **StoryClaimVerification**, **StorySubjectAuthority**, **StoryPublication** (audience, expiry, media object refs, state).

---

## API Requirements

All operations are NestJS with class-validator DTOs (`forbidNonWhitelisted`), Swagger decorators and generated TypeScript and Dart projections. None is ENABLED in FIRST_SCHOOL_PORTAL_V1.

| Method | Path | Purpose | Idempotency / limits | Authorization predicate |
|--------|------|---------|----------------------|-------------------------|
| `GET` | `/alumni/directory` | Keyset-paged search (limit <= 100, default 25) over published fields | n/a; throttled per principal | tenant + leaf + `alumni.directory.search` + audience/purpose |
| `GET` | `/alumni/directory/count` | Count under the same disclosure policy | same policy as rows | same |
| `GET` | `/alumni/directory/{profileId}` | Direct lookup of published fields | 404 when not published to caller | same + object scope |
| `POST` | `/alumni/directory/exports` | Export under the same policy (disabled while exports are off) | `Idempotency-Key`; applies withdrawal at generate and download | `alumni.directory.export` |
| `POST` | `/alumni/directory-disclosure-policies` | Draft a disclosure-policy version | `intentId` | preparer for `alumni.directory_disclosure` |
| `POST` | `/alumni/directory-disclosure-policies/{id}/publish` | Publish that exact draft | `intentId`; CAS on version | named approver; not the drafter |
| `GET` | `/alumni/directory-disclosure-policies` | Drafts and publications (keyset, limit <= 100) | n/a | preparer or named approver |
| `POST` | `/mentorship/offers` | Alumnus opts in with expertise and availability | `intent_id`; requires mentorship purpose grant | alumnus relationship |
| `POST` | `/mentorship/requests` | Eligible learner requests a mentor | `intent_id`; age/guardian eligibility | learner relationship + guardian rule |
| `GET` | `/mentorship/proposals` | Explainable proposals for review (<= 100) | n/a | `mentorship.review` |
| `POST` | `/mentorship/proposals/{id}/review` | Human decision with conflict, suitability, disclosure, consent | `intent_id`; CAS on version | `mentorship.review`; not the mentor |
| `POST` | `/mentorship/relationships/{id}/check-ins` | Record a check-in | `intent_id` | participant or reviewer |
| `POST` | `/mentorship/relationships/{id}/complaints` | Raise a complaint | `intent_id`; routes to safeguarding | participant |
| `POST` | `/mentorship/relationships/{id}/exit` | Withdraw or reassign safely | `intent_id` | participant or reviewer |
| `GET` | `/mentorship/programme-report` | Measures under an approved inventory | disclosure policy; completeness metadata | `mentorship.report` |
| `POST` | `/alumni/success-stories` | Draft and publish a verified story | `intent_id`; claim + subject authority | `alumni.story.publish` |
| `POST` | `/alumni/success-stories/{id}/withdraw` | Withdraw or correct | `intent_id` | `alumni.story.publish` or subject |

Error contract: 400 validation (unknown filter field), 401, 404 (cross-scope or unpublished; also the response for a lookup of a hidden person), 409 (stale version), 422 (ineligible learner, conflict flag), 429. Response bodies never include match counts that differ from the disclosure policy. The existing `GET /alumni` list/search is deprecated behind the release guard for directory use and is re-pointed to the directory operation.

### Who holds a directory or mentorship capability

PROVISIONAL (owner confirms before main, OWNER-GRANT-001). This section adds no register row, admits no operation and enables nothing: the routes stay refused by their release admission and flags.

- **AD-1 Stored named grant** PROVISIONAL: a person holds one of this feature's capabilities in a school only while the one shared reader (feature 30 FR-072) answers yes for that school. A role label gives nothing.
- **AD-2 One school** PROVISIONAL: the request names no school, so the capability admits only when exactly one school holds it. None, or more than one, is refused.
- **AD-3 Grantable only** PROVISIONAL: `alumni.directory.export`, `mentorship.offer`, `mentorship.request` and `mentorship.participate` are not in the closed school-capability catalogue, so nobody holds them.
- **AD-4 Actor and factor** PROVISIONAL: an impersonated request is refused before any grant is read. The session's proven second factor is passed (INV-AUTHZ-610); a holder without it is refused with the step-up code.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) for staff roles; any alumnus or learner screen is a later profile.

- **Directory search** (replaces the current alumni search box): filter chips only for fields the caller's audience may use; result cards show only published fields; the count line reads "Results are limited by privacy settings" when suppression applies. States: loading, empty ("No alumni match the filters you are allowed to use"), error (distinct from empty), denied (capability absent: page not routable), offline (connected-only: explicit message, nothing cached), stale, indeterminate.
- **Mentorship review queue**: proposals with the explainable factors, a conflict/suitability/disclosure/consent checklist, reviewer decision with reason, and age-of-proposal badge; the mentor cannot see their own proposal as reviewer.
- **Relationship detail**: bounded window, check-in log, complaint and exit actions, a "report a concern" control that is always visible.
- **Programme report**: states "not collected" per measure when no inventory covers it; shows source completeness and denominators.
- **Success stories**: editor with claim-verification and subject-authority steps, audience and expiry, preview of exactly the approved fields.
- **Accessibility**: WCAG 2.2 AA, 48 px targets, status as text, focus restoration after dialogs, no hover-only actions, plain-language privacy notes. No native screen in release 1.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migration `supabase/migrations/<timestamp>_alumni_directory_mentorship.sql` (new; named per the `YYYYMMDDHHMMSS_description.sql` rule; deliverable only once the write-boundary OPEN item is resolved; reversible; RLS on; `tenant_id` + leaf `organization_id` on every row; composite same-tenant FKs).

| Table | Key columns | Constraints |
|-------|-------------|-------------|
| `alumni_directory_disclosure_policies` | `id`, `tenant_id`, `organization_id`, `min_cohort`, `mode`, `effective_from`, `effective_to`, `version` | owner-supplied values; exactly one active per scope |
| `mentor_offers` | `alumni_profile_id`, `expertise` (bounded), `availability`, `purpose_grant_id`, `state`, `version` | requires current mentorship grant; unique active per alumnus |
| `mentorship_requests` | `learner_id`, `eligibility_basis`, `guardian_consent_id` (nullable), `state` | age/guardian rule check recorded |
| `mentorship_proposals` | `request_id`, `offer_id`, `factors` (bounded JSON allowlist), `created_at` | no ranking score column |
| `mentorship_reviews` | `proposal_id`, `reviewer_id`, `conflict_result`, `suitability`, `disclosure`, `consent`, `decision`, `reason` | reviewer <> mentor <> mentee; append-only |
| `mentorship_relationships` | `offer_id`, `request_id`, `review_id`, `window_start`, `window_end`, `state`, `version` | requires a review row with `decision = APPROVED` (FK + CHECK) |
| `mentorship_check_ins`, `mentorship_complaints` | relationship id, actor, minimum evidence, state | append-only; retention per safeguarding policy |
| `mentorship_event_inventories` and `mentorship_measures` | inventory id, purpose, denominator, retention, kill switch; measures reference an inventory | measure insert fails without an active inventory |
| `alumni_success_stories`, `_claim_verifications`, `_subject_authorities`, `_publications` | claim, subject, audience, expiry, media object ref, state | publication requires verification + subject authority; expiry mandatory |

Directory entries are computed at query time from `alumni_field_grants` (owned by BPB-ALUMNI-PROFILE-CONSENT); there is no stored copy of employer, location or contact data in a search index. The live `alumni.is_contactable` Boolean (default `true`) is retired in favour of purpose grants.

---

## Security, Privacy & Offline

**Threats.** Person-presence inference through counts, timing, pagination or errors; searching protected contact fields; stale cache or queued message after withdrawal; algorithmic assignment of minors; mentor/mentee conflicts; account compromise; marketing publication without consent; export leakage; cross-school enumeration.

**PII and data classes.** Alumni identity, employer, location and contact points are personal data kept in purpose partitions; mentee data may concern minors (highest class, safeguarding retention); free-text feedback is sensitive and not aggregated by default.

**Audit events.** `directory.search.denied`, `directory.grant.withdrawn`, `mentorship.review.decided`, `mentorship.relationship.created/ended`, `mentorship.complaint.raised`, `story.published/withdrawn`. Required signals: `directory_inference_denied`, `withdrawal_propagation_lag`, `mentor_review_age`. Recovery: suspend affected discovery and matches, propagate withdrawal through every projection, route complaints, terminate relationships and reassign safely.

**Offline.** Online-only. Directory, contact, communication effects and mentorship transitions require current server authorization; no offline cache of directory data is approved. The portal queue is disabled (LB-18). Cross-school lookup, consent withdrawal, intersecting-filter inference, duplicate identity, stale relationship, device loss and backup/restore each define expected denial/result, signal, containment and recovery in the acceptance suite.

**Abuse controls.** Per-principal and per-tenant limiters on every directory, count and lookup endpoint, using an atomic counter shared across Vercel instances that fails closed (no result) on counter-store failure and answers `429` with the registered retry semantics (SECURITY_SPEC 1.2); a differencing-attack budget counts distinct filter combinations per principal per day and denies further narrowing once exhausted (numeric value is a disclosure-policy value, OPEN item (d)); bounded filter cardinality enforced by the DTO (at most 6 filter fields per query and at most 20 values per field, unknown filter fields rejected with 400); constant-time-class responses for hidden-vs-absent; no raw error text; denial logs with opaque ids.

---

## Non-Functional Requirements

- **Performance.** No numeric latency, launch or data budget is approved yet (UX_SPEC section 9; OWNER-UX-001 Q1): thresholds are frozen from measurement, not from this draft. Measurement targets are the named low-end Android phone (Android Go class, at most 3 GB RAM, bought by 2026-11-06) over a profile no better than Lighthouse Slow 4G (about 1.6 Mbps, 150 ms round trip), and current Chrome/Edge on Windows 10/11 laptops. Until frozen, each acceptance run records the measured p95 of its operations as evidence; list endpoints are keyset paginated at 100 rows or fewer.
- **Scale.** Capacity-planning limits of the first profile are 1 tenant, 1 school, up to 1,500 enrolments and 150 staff accounts (FIRST_SCHOOL_PORTAL_V1 section 9); designs must not preclude group tenants with several sibling leaf schools (ADR-006) or the 54-country reach objective, and isolation is proved with two tenants and two sibling leaves.
- **Availability and RPO/RTO.** Online-only portal; the recovery point is every acknowledged server commit; unsaved device input is lost and the UI says so. This feature claims no RPO/RTO figure of its own and inherits the platform backup and restore evidence (LB-32).
- **Localisation.** English-only UI in release 1; school-local dates use the configured IANA timezone and calendar semantics (BP-GLOBAL-AC-006); money is exact minor units with an explicit currency; long, multi-part and non-Western names must not corrupt identity (UX-LOCALE-AC-001).
- **Accessibility.** WCAG 2.2 AA on every enabled screen, 48 x 48 px minimum targets, keyboard and screen-reader operability, state never conveyed by colour alone (BP-GLOBAL-AC-008).
- **Retention.** Retention periods are legal values supplied by counsel (LB-08); this specification fixes no period.
- **Feature-specific.** Suppression must not depend on timing: hidden-vs-absent lookups and below-threshold queries share a response-time class; pagination uses opaque keyset cursors that do not encode hidden rows.
- **Scale.** Directory queries run over grant-joined indexes within a tenant+leaf partition; the cohort policy is evaluated per query, with the evaluation cost bounded by the 100-row page and a materialization limit for counts.
- **Retention.** Mentorship evidence retention is the safeguarding policy value set by counsel; measures retention is set by the approved inventory; story provenance is retained after withdrawal as permitted.

---

## Observability & Operations

- **Logs.** Structured and redacted: requestId, method, route template, status code, duration, release SHA and opaque tenantId/userId only (LB-26). No emails, IPs, tokens, free text, amounts or protected identifiers in log lines, error reports or metric labels; stable error codes replace raw exception text.
- **Audit.** Every protected mutation writes its audit fact in the same transaction (BP-AUDIT-WRITE-001); denial events are logged with opaque identifiers.
- **Telemetry limits.** Product analytics and session replay are off (LB-26); backend error diagnostics only after the seeded-canary scrub test passes; no browser telemetry provider.
- **Alerts and SLO impact.** Alert thresholds are owner values from OPS-ALERTING-001; this feature adds the named signals below to that list and no SLO of its own.
- **Signals.** `directory_inference_denied`, `withdrawal_propagation_lag`, `mentor_review_age`, `field_disclosure_denied`, `purpose_grant_missing` (opaque counters/gauges; no alumnus identity in labels).
- **Metrics.** Withdrawal-to-enforcement lag per boundary; oldest unreviewed proposal; open complaints by age; count of denied cross-scope lookups.
- **Runbook entries.** (1) Suspend discovery for a compromised account and verify each boundary; (2) safe reassignment after a relationship ends; (3) retract a published story and expire caches; (4) investigate an inference-oracle regression test failure before any release.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation and recovery |
|---------|-----------|------------------------|------------------------------|
| Network loss during search | request error | explicit offline state, nothing cached | retry online |
| Lost response on review decision | timeout | "checking" status; no repeat button | replay with `intent_id` returns the original decision |
| Duplicate request | idempotency hit | original result | no second relationship |
| Concurrent review by two reviewers | CAS on version | 409 with both decisions | the second reviews the first and may append a correction |
| Withdrawal while a message is queued | dequeue check | message not sent | `withdrawal_propagation_lag` recorded; complaint path available |
| Cache older than a withdrawal | version check on read | field absent or "not available" | cache purged; bounded exposure documented |
| Access revoked mid-flow | next boundary denies | locked state before redirect | no partial write |
| Provider outage (messaging, future) | provider health | "queued, awaiting provider", never "sent" | reconcile on recovery with consent re-check |
| Safeguarding complaint | complaint intake | relationship suspended, both parties informed neutrally | reassignment or exit; evidence retained |
| Inference-oracle test fails | CI gate | release blocked | fix disclosure policy; no ship |

---

## Rollout, Migration & Feature Flags

- **Release gating.** Every operation of this feature is classified in the operation catalogue and is absent from the ENABLED set of FIRST_SCHOOL_PORTAL_V1 unless the Release Status section says otherwise; an unadmitted operation answers through `ReleaseAdmissionGuard` and has no routable success path, navigation entry, job or deep link (BP-RELEASE-AC-001, ADR-007).
- **Migration order.** Expand (add tables/columns/constraints, RLS on) then backfill then contract, each step reversible; the contract step ships only after a revert-fail-restore-pass mutation proof of the new constraint. Generated OpenAPI, TypeScript and Dart projections are regenerated only through the pinned scripts and the whole diff reviewed.
- **Kill switch and rollback.** A per-capability flag fails closed (off means absent, not hidden); rollback disables the flag, leaves expanded schema in place and replays nothing; no data is deleted by rollback.
- **Profile row.** Not in list A; enters a later profile after BPB-ALUMNI-PROFILE-CONSENT, the legal matrix (LB-08) and the disclosure-policy values exist.
- **Order.** (1) disclosure-policy and grant joins behind a flag, (2) remove contact-field search and `is_contactable` reads, (3) directory endpoints, (4) mentorship tables and review queue, (5) programme report only after an approved inventory, (6) stories after editorial authority and file capabilities exist.
- **Import.** None; legacy alumni rows get no directory publication (default private).
- **Flag.** `alumni.directory.enabled`, `mentorship.enabled`, `alumni.stories.enabled`, server-evaluated from the signed profile; off means absent.

---

## Dependencies, Risks & Open Questions

- **Upstream.** BPB-ALUMNI-PROFILE-CONSENT, BPA-IDENTITY-RELATIONSHIPS (guardian/age rules), BPB-API-FILE-ISSUANCE (media), ADR-007.
- **Downstream.** BPB-ALUMNI-JOBS-COMMUNITY (recruitment filter, newsletters), BPB-ALUMNI-OUTCOMES-INTERNATIONAL (aggregates need the same disclosure policy).
- **Risks.** (1) Disclosure policy too weak for small cohorts (mitigation: inference-oracle suite as release gate, conservative defaults); (2) mentorship involving minors without guardian identity (mitigation: learner access disabled until LB-08 decisions); (3) free-text disclosures (mitigation: safeguarding routing, not analytics); (4) cached projections outliving withdrawals (mitigation: no offline cache, bounded server cache).
- **Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (a) Suppression technique and minimum-cohort values: owner with counsel, before any profile enables the directory (the directory stays disabled until decided); recommended default: deny mode (no rows and no count) for any result set or count below 10 people, applied identically to rows, counts, exports and errors; (b) age and guardian rules for mentee eligibility: LB-08 legal matrix; (c) whether mentorship is offered to learners at all in the first alumni profile: owner decision. (d) Differencing budget and withdrawal propagation bound: owner with counsel; recommended defaults: at most 50 distinct filter combinations per principal per day; every boundary enforces a withdrawal within 60 seconds (server cache TTL at most 60 s, no client cache), measured by `withdrawal_propagation_lag` with an alert when any boundary exceeds it. (e) Write boundary: no D3-D5 task lists `supabase/migrations/**`, `backend/prisma/schema.prisma` or the new `backend/src/mentorship/**` module in its write paths (`PRODUCT_DEVELOPMENT_TASKS.json`), so the tables and the mentorship module described here cannot be delivered inside the current ceilings; owner: engineering lead (graph lane), before D3; recommended default: add a migration task and widen D3/D4 to `backend/src/mentorship/**`, or host the mentorship operations under `backend/src/alumni/**` until the ceiling changes.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **LB-08-SUPPRESSION** (DECIDED-PENDING-EVIDENCE). Minimum cohort / suppression thresholds (31 Q4, 45 a, 49 Q1, 63 Q2, 87). **Decided value:** One platform rule, applied identically to rows, counts, totals, exports and error messages, with complementary suppression across filters: any aggregate that leaves the school's own authorised staff (alumni directory, outcomes, public, regulator or cross-school views) is suppressed below 10 people (deny mode: no rows and no count); staff-internal learner aggregates (class and cohort reports, grade distributions, participation indicators) are suppressed below 5 learners. Counsel or school policy may raise either floor, never lower it. Feature 45's differencing budget (at most 50 distinct filter combinations per principal per day) and 60-second withdrawal propagation apply to the alumni directory. Evidence that changes it: counsel's matrix or the school's signed policy setting a higher floor.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-45-3** (DECIDED). Is mentorship offered to learners in the first alumni profile? **Decided value:** No; learner mentorship stays disabled until counsel's minors rules and guardian identity exist.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Pyramid.** Unit (Jest for backend helpers, services and DTOs; Vitest for portal components), integration against real PostgreSQL (the canonical backend battery runs in Docker: check `docker info` first, because a dead daemon makes the run exit 0 with an empty log, a false green), contract (OpenAPI regenerated with `cd backend && npm run swagger:export`; the `openapi-freshness` CI gate fails pull requests that change controllers or DTOs without regeneration; TypeScript and Dart projections regenerate only through the pinned scripts), end-to-end (Playwright, chromium, `apps/portal/e2e`) and device (Flutter `integration_test`) only for surfaces the profile enables, load/performance against the LB-33 and LB-34 calibration rather than invented thresholds, and security (authorization, IDOR, tenant and sibling-leaf isolation negative cases).
- **Canonical gates.** `node scripts/canonical-backend-verification.mjs run`, followed immediately before reporting by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the tsc gate (ts-jest is transpile-only, so unit tests alone do not catch type errors that break the deploy build); lint 0/0; `pnpm --filter @brightpath/portal test` for portal rows; `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true` for Dart rows.
- **Mutation proof.** Every new guard, constraint or filter is proved by revert, watch the named anchor fail, restore, watch it pass; that proof is the conformance proof for the clause (SDD loop VERIFY).
- **Size caps.** Backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal source <= 300, Flutter lib <= 200 (specs exempt); over the cap, extract a `-helper.ts`.
- **Inference-oracle suite (release gate).** A generated matrix of grants, filters, cohort sizes and adjacent cohorts is run against two databases that differ only by one hidden person; rows, counts, pagination cursors, error class and timing class must be identical. The test fails if any channel differs and is mutation-proved by disabling suppression.
- **Withdrawal propagation.** For each of lookup, search, count, export, cache and queued communication, withdraw then assert the restriction at the next protected boundary, with a measured lag recorded.
- **Unit/contract.** `dto/alumni-list-query.dto.spec.ts` rejects ungranted filter fields and over-limit pages; `alumni-list.helper.spec.ts` proves the contact-field search is gone and cursors do not encode hidden rows; consent specs prove withdrawal transitions; `alumni.service.spec.ts` proves a relationship cannot be created without an approved review and that the reviewer is neither mentor nor mentee.
- **Isolation negatives.** Two tenants and two sibling leaves: directory, mentorship and story reads return 404 across scope; counts never include out-of-scope people.
- **Portal (Vitest).** Directory page shows only granted filter chips, privacy note on suppression, error distinct from empty, connected-only offline message; mentorship review checklist and "report a concern" control always visible; axe checks.
- **Safeguarding.** Fixtures for conflicted pairs, minors, guardian withdrawal and complaint-driven reassignment.

---

## DevSecOps & Supply Chain

- **Standards mapping.** OWASP ASVS (V4 access control, V8 data protection, V13 API) and OWASP API Security Top 10 (API1 object-level authorization, API3 property-level authorization, API5 function-level authorization, API6 sensitive business flows) are mapped per operation in the STRIDE table below.
- **Static analysis.** Semgrep invariants in `.claude/semgrep/brightpath-invariants.yml` run as a ratchet (`scripts/semgrep-invariants-ratchet.sh`; `.semgrep-baseline` may never grow); new invariant checks are added there rather than as one-off scripts; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed.
- **Secrets.** Never in code, fixtures or logs; provider keys live only in the matching secret store with rotation owned by OPS-KEYS-001; supabase-js write results (`{ error }`, never thrown) are checked wherever loss would leave money, auth or entitlement state inconsistent.
- **Dependencies.** No new runtime dependency is planned unless stated below; any addition needs licence review, maintenance status, CVE policy (Dependabot monthly, at most 2), lockfile update and an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`).
- **Least privilege.** Prisma connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS is enabled on every new table as independent defence; clients make no direct Supabase business calls.
| Threat (STRIDE) | Operation | Control | Test |
|-----------------|-----------|---------|------|
| Spoofing audience | search, lookup | server-derived audience; client filters grant nothing | forged audience filter ignored |
| Tampering with grants | withdrawal | grants versioned and append-only; effect at next boundary | propagation suite |
| Repudiation | review decisions | reviewer, reason, version recorded | audit presence |
| Information disclosure | counts, timing, errors, export | one disclosure policy for every channel; constant response class | inference-oracle suite |
| Denial of service | directory search | per-principal throttle; bounded filters; materialization limit | throttle and limit tests |
| Elevation of privilege | review, publish | distinct capabilities; reviewer not participant; ceiling service | self-review denied |

OWASP API mapping: API1 (profile object scope), API3 (field-level property authorization is the core control), API5 (separate functions per transition), API6 (mentor assignment and story publication as sensitive flows), API9 (deprecated list route guarded). No new dependency.

---

## Code Quality & Consistency

- **Layering.** controller (<= 150 lines) -> service (<= 200 lines) -> helper (`-helper.ts`, uncapped); DTOs validated with class-validator and documented with Swagger decorators; one error envelope with registered error codes; no raw exception text returned to clients.
- **Generated code.** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited.
- **Consistency.** Server-clock instants are `timestamptz`; school-local dates use the verified column type of the CORRECT model (`@db.Date` versus `@db.Timestamptz`); `@db.Decimal` serializes to a JSON string so money DTOs use the exact-money string type; every list is paginated at 100 or fewer.
- **Reuse.** `alumni-list.helper.ts` (rewrite to granted-field search), `alumni-organization-scope.helper.ts`, `alumni-route-scope.helper.ts`, `dto/alumni-list-query.dto.ts`, the `consents` module (`consent-transition.helper.ts`, `consents.service.ts`) for grant state, keyset cursor helper `common/keyset-pagination.helper.ts`, `common/materialization-limit.helper.ts`.
- **New helpers (names fixed).** `alumni-directory-disclosure.helper.ts` (single policy applied to rows/counts/exports), `alumni-directory-audience.helper.ts`, `mentorship-review.helper.ts`, `mentorship-state.helper.ts`; mentorship controllers/services live in a new `backend/src/mentorship` module (controller <= 150, service <= 200 lines).
- **Consistency.** Same 404-across-scope, `intent_id` and error registry as sibling alumni features; no per-endpoint disclosure logic.

---

## UX Content, Design System & Accessibility

- **Components.** MUI v7 `Autocomplete`/`Chip` filters limited to granted fields, server-paged `Table`, `Stepper` for story verification, `Dialog` for review.
- **Microcopy.** "Some results are hidden to protect privacy." (never "3 hidden"); "No alumni match the filters you can use."; reviewer checklist labels "Conflict check", "Suitability", "Disclosure", "Consent"; "Report a concern" always visible; neutral wording for reassignment ("This match has ended. We will help find another.").
- **Navigation.** Alumni > Directory, Mentorship (review queue), Stories; routes exist only when the capability is admitted.
- **Localisation/RTL.** English only; multi-part and non-Western names displayed without truncating identity; logical properties for RTL readiness.
- **Low bandwidth.** 25 rows per page; no photos in release 1; no background refresh.
- **WCAG 2.2 AA.** Keyboard-operable filters, announced result-count change that respects suppression, 48 px targets, focus restoration, contrast in both themes; tested with axe plus manual screen-reader pass.

---

## Compliance & Data Governance

- **Data classes.** Alumni identity and employer/location/contact (personal, purpose-partitioned); mentee data (may concern minors: highest class); safeguarding evidence (restricted); programme measures (aggregate, minimum-cohort); story media (personal, publication-restricted).
- **Minimisation and lawful basis.** Private by default; field-level grants; mentorship, recruitment, research/contact and fundraising are independent purposes; mentee eligibility follows age and guardian rules from the LB-08 matrix.
- **Retention and deletion.** Safeguarding retention and complaint evidence per counsel; measures per approved inventory; withdrawn stories keep provenance only.
- **Subject access/export.** Handled manually through the school in V1; export operations disabled; any later export applies the disclosure policy.
- **Cross-border.** Diaspora location is a coarsened, consented projection only (BLUEPRINT.md 24.9); no transfer analysis is implied beyond LB-08.
- **Processors/audit.** No new processor; audit events listed in Security; denials logged with opaque ids.

---

## Documentation & Support

- Swagger for directory, mentorship and story operations; deprecation notice for the contact-field alumni search.
- Guides: "How privacy settings limit the directory", "Reviewing a mentor proposal (conflict, suitability, disclosure, consent)", "Ending a mentorship safely", "Publishing a success story with verification".
- Runbooks for `directory_inference_denied`, `withdrawal_propagation_lag`, `mentor_review_age`, suspension of a compromised account, safe reassignment.
- Release notes per manifest revision; living references updated; support route: school administrator -> safeguarding lead -> platform operator.

---

## Blueprint Reconciliation

**Spans.** The candidate source spans are BLUEPRINT.md section 24.4 Alumni Directory (features and privacy controls, spans 1223 to 1226) and 24.5 Mentorship Programs (program structure, tracking, success stories, spans 1228 to 1230); section 24.2 `alumni_profiles` (field_visibility_grants, purpose grants, versioned directory lifecycle), 24.8 analytics and 24.9 mobile-first are read as context for the tensions below. Candidates BP-CAND-0714 to BP-CAND-0719 (all ACCEPTED in `BLUEPRINT_RECONCILIATION.json`); decisions `DECISION::BP-BLUEPRINT-0714-001` to `DECISION::BP-BLUEPRINT-0719-001`.

| # | Contradiction or tension | Resolution |
|---|--------------------------|------------|
| 1 | The live `alumni` model has one coarse `is_contactable` flag (default true) and searches `current_email`; BLUEPRINT.md 24.4 and requirement 0714/0715 need field-level grants and no contact search. | RESOLVED: requirements govern; live shape recorded as non-conforming and migrated. |
| 2 | BLUEPRINT.md 24.5 step 4 "system may propose candidates" versus requirement 0717 "no opaque ranking makes a high-impact assignment". | RESOLVED: proposals are explainable and advisory; relationship needs human review. |
| 3 | 24.5 Tracking lists meeting frequency and feedback as metrics; requirement 0718 says none is collected by default. | RESOLVED: collected only under an approved event inventory. |
| 4 | 24.9 "Mobile-First Alumni Portal" versus the portal-only, online-only profile. | RESOLVED: native/PWA only when exact alumni journeys are in an approved profile; none is. |
| 5 | The directory sketch does not choose a suppression technique; requirement 0716 demands one consistently. | OPEN: technique and thresholds are owner/counsel values; owner decisions `OWNER-LEGAL-001` / LB-08 (legal and data-class matrix, draft 2026-11-13); the acceptance suite uses a configurable policy until then. |
| 6 | Mentee eligibility depends on age and guardian rules; the first cohort has no learner or guardian logins (LB-04, LB-06-F19). | OPEN under `OWNER-LEGAL-001` / LB-08 (minors, custody, age) and the safeguarding authority, plus a later profile decision on learner/guardian access (LB-04, LB-06-F19); mentee-facing operations stay disabled. |
| 7 | Success stories (24.5) overlap marketing publication; marketing has no authenticated role. | RESOLVED: editorial authority is a separate capability and the marketing surface publishes only approved aggregates (BPB-ALUMNI-OUTCOMES-INTERNATIONAL). |

---

## Acceptance Criteria (Gherkin)

### US-45.1 — Search only over fields published to my audience and purpose

#### Scenario: Search never matches or counts fields without a grant (AC BP-BLUEPRINT-0714-AC-001; requirement BP-BLUEPRINT-0714-001)
*   **Given** alumnus A published graduation year and programme but removed the employer and location grants
*   **And** I am staff with the directory search capability and audience for graduation year and programme only
*   **When** I search by location and employer
*   **And** I search by graduation year and programme, then add an industry filter without a grant
*   **Then** neither rows nor match counts reveal the protected fields or A's presence for the location/employer search
*   **And** the permitted filters return only the published fields of people published to my exact purpose and audience
*   **And** the ungranted industry filter is rejected or ignored identically for every caller
*   **And** removing a field grant cannot leave an inference through matching rows or counts

---

### US-45.2 — Withdrawal applies everywhere at once

#### Scenario: Withdrawal applies to every boundary (AC BP-BLUEPRINT-0715-AC-001; requirement BP-BLUEPRINT-0715-001)
*   **Given** an alumnus has direct-lookup, search, count, export (when enabled), cached and queued-communication exposure
*   **And** the alumnus withdraws a field grant, then separately the audience changes, a relationship is removed and the account is flagged compromised
*   **When** each of lookup, search, count, export and the queued-message dequeue is exercised
*   **Then** every path applies the current restriction and the retained cache policy
*   **And** only the permitted cache exposure remains
*   **And** an alumni label never grants global directory access
*   **And** signal `withdrawal_propagation_lag` records the measured lag

---

### US-45.3 — Intersecting filters cannot become an inference oracle

#### Scenario: Intersecting filters cannot reveal a protected person (AC BP-BLUEPRINT-0716-AC-001; requirement BP-BLUEPRINT-0716-001)
*   **Given** a configured minimum-cohort, suppression, noise or denial policy
*   **And** two adjacent small cohorts whose intersection falls below the minimum
*   **When** I intersect filters and compare rows, counts, pagination, export, errors and timing
*   **Then** the same policy applies to every channel
*   **And** an adjacent-cohort query cannot disclose a protected person's presence or attribute
*   **And** below-threshold results are suppressed or denied with the same response class and timing class as a no-match
*   **And** signal `directory_inference_denied` is emitted

---

### US-45.4 — Mentor relationships are consented, explainable and human-reviewed

#### Scenario: Mentor match needs human safeguarding review (AC BP-BLUEPRINT-0717-AC-001; requirement BP-BLUEPRINT-0717-001)
*   **Given** a consenting alumnus with expertise and availability
*   **And** an eligible learner request under the applicable age and guardian rules
*   **And** a proposal for a mentor with a conflicted or unsafe relationship to the minor
*   **When** the system produces an explainable programme and industry proposal
*   **And** a reviewer assesses conflict, suitability, disclosure and consent
*   **And** the pair communicates, raises a complaint, withdraws or reaches a periodic check-in
*   **Then** the algorithmic proposal alone cannot create the relationship and cannot bypass safeguarding review
*   **And** the conflicted proposal is blocked in review
*   **And** an approved relationship is bounded by a window
*   **And** communication, complaints, withdrawal and check-ins retain minimum evidence and a safe reassignment or exit exists

---

### US-45.5 — Mentorship measures only under an approved inventory

#### Scenario: Mentorship measures are not collected without an approved inventory (AC BP-BLUEPRINT-0718-AC-001; requirement BP-BLUEPRINT-0718-001)
*   **Given** no current event inventory covers meeting frequency, feedback or outcomes
*   **When** a meeting is logged with a counter and free text
*   **And** later a separately approved inventory is activated and measures are reported
*   **And** a participant withdraws
*   **Then** the counters and free text remain uncollected until their policy is approved
*   **And** under the inventory the report states connections, frequency, feedback and outcomes with exact source completeness
*   **And** missing purpose or incomplete observations never become inferred successful mentorship
*   **And** withdrawal stops the affected collection and projection

---

### US-45.6 — Success stories need editorial and subject authority

#### Scenario: A mentorship outcome cannot become a public success story (AC BP-BLUEPRINT-0719-AC-001; requirement BP-BLUEPRINT-0719-001)
*   **Given** a completed mentorship outcome with participant consent for mentorship only
*   **And** a marketing editor without verified claim or subject authority
*   **When** the editor publishes the outcome as a public success story
*   **And** later a verified story is published and then the subject withdraws
*   **Then** marketing publication denies independently of mentorship consent
*   **And** a verified story publishes only the exact approved subject and media fields to its audience until expiry
*   **And** withdrawal or correction denies new disclosure and retains permitted provenance
*   **And** mentorship participation grants no editorial or media permission

---

## Test Coverage Map

One row per `ac_map` entry of every graph task, in `ac_map` order; the same rows are in `features/anchors/BPB-ALUMNI-DIRECTORY-MENTORSHIP.json`. D1 rows are specification-trace anchors. D2 to D5 anchors name cases to be authored in the listed spec file unless a case of that name already exists; no row claims present coverage. Files outside a task's declared write paths are listed in `new_paths` of the anchors file and join that task's write scope.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Search never matches or counts fields without a grant | PRODUCT-D1-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0714-001 | BP-BLUEPRINT-0714-AC-001 | `SPEC-CASE requirement-trace` |
| Withdrawal applies to every boundary | PRODUCT-D1-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0715-001 | BP-BLUEPRINT-0715-AC-001 | `SPEC-CASE requirement-trace` |
| Intersecting filters cannot reveal a protected person | PRODUCT-D1-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0716-001 | BP-BLUEPRINT-0716-AC-001 | `SPEC-CASE requirement-trace` |
| Mentor match needs human safeguarding review | PRODUCT-D1-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0717-001 | BP-BLUEPRINT-0717-AC-001 | `SPEC-CASE requirement-trace` |
| Mentorship measures are not collected without an approved inventory | PRODUCT-D1-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0718-001 | BP-BLUEPRINT-0718-AC-001 | `SPEC-CASE requirement-trace` |
| A mentorship outcome cannot become a public success story | PRODUCT-D1-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0719-001 | BP-BLUEPRINT-0719-AC-001 | `SPEC-CASE requirement-trace` |
| Search never matches or counts fields without a grant | PRODUCT-D2-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0714-001 | BP-BLUEPRINT-0714-AC-001 | `JEST-CASE backend/src/common/graph-alumni-directory-mentorship-policy-helper.spec.ts::graph-alumni-directory-mentorship policy BP-BLUEPRINT-0714-AC-001 Search never matches or counts fields without a grant` |
| Withdrawal applies to every boundary | PRODUCT-D2-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0715-001 | BP-BLUEPRINT-0715-AC-001 | `JEST-CASE backend/src/common/graph-alumni-directory-mentorship-policy-helper.spec.ts::graph-alumni-directory-mentorship policy BP-BLUEPRINT-0715-AC-001 Withdrawal applies to every boundary` |
| Intersecting filters cannot reveal a protected person | PRODUCT-D2-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0716-001 | BP-BLUEPRINT-0716-AC-001 | `JEST-CASE backend/src/common/graph-alumni-directory-mentorship-policy-helper.spec.ts::graph-alumni-directory-mentorship policy BP-BLUEPRINT-0716-AC-001 Intersecting filters cannot reveal a protected person` |
| Mentor match needs human safeguarding review | PRODUCT-D2-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0717-001 | BP-BLUEPRINT-0717-AC-001 | `JEST-CASE backend/src/common/graph-alumni-directory-mentorship-policy-helper.spec.ts::graph-alumni-directory-mentorship policy BP-BLUEPRINT-0717-AC-001 Mentor match needs human safeguarding review` |
| Mentorship measures are not collected without an approved inventory | PRODUCT-D2-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0718-001 | BP-BLUEPRINT-0718-AC-001 | `JEST-CASE backend/src/common/graph-alumni-directory-mentorship-policy-helper.spec.ts::graph-alumni-directory-mentorship policy BP-BLUEPRINT-0718-AC-001 Mentorship measures are not collected without an approved inventory` |
| A mentorship outcome cannot become a public success story | PRODUCT-D2-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0719-001 | BP-BLUEPRINT-0719-AC-001 | `JEST-CASE backend/src/common/graph-alumni-directory-mentorship-policy-helper.spec.ts::graph-alumni-directory-mentorship policy BP-BLUEPRINT-0719-AC-001 A mentorship outcome cannot become a public success story` |
| Search never matches or counts fields without a grant | PRODUCT-D3-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0714-001 | BP-BLUEPRINT-0714-AC-001 | `JEST-CASE backend/src/alumni/dto/alumni-list-query.dto.spec.ts::graph-alumni-directory-mentorship D3 contract BP-BLUEPRINT-0714-AC-001 Search never matches or counts fields without a grant` |
| Withdrawal applies to every boundary | PRODUCT-D3-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0715-001 | BP-BLUEPRINT-0715-AC-001 | `JEST-CASE backend/src/consents/consents.controller.spec.ts::graph-alumni-directory-mentorship D3 contract BP-BLUEPRINT-0715-AC-001 Withdrawal applies to every boundary` |
| Intersecting filters cannot reveal a protected person | PRODUCT-D3-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0716-001 | BP-BLUEPRINT-0716-AC-001 | `JEST-CASE backend/src/alumni/dto/alumni-list-query.dto.spec.ts::graph-alumni-directory-mentorship D3 contract BP-BLUEPRINT-0716-AC-001 Intersecting filters cannot reveal a protected person` |
| Mentor match needs human safeguarding review | PRODUCT-D3-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0717-001 | BP-BLUEPRINT-0717-AC-001 | `JEST-CASE backend/src/consents/consents.service.spec.ts::graph-alumni-directory-mentorship D3 contract BP-BLUEPRINT-0717-AC-001 Mentor match needs human safeguarding review` |
| Mentorship measures are not collected without an approved inventory | PRODUCT-D3-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0718-001 | BP-BLUEPRINT-0718-AC-001 | `JEST-CASE backend/src/alumni/dto/alumni-dto-bounds.spec.ts::graph-alumni-directory-mentorship D3 contract BP-BLUEPRINT-0718-AC-001 Mentorship measures are not collected without an approved inventory` |
| A mentorship outcome cannot become a public success story | PRODUCT-D3-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0719-001 | BP-BLUEPRINT-0719-AC-001 | `JEST-CASE backend/src/alumni/alumni.controller.spec.ts::graph-alumni-directory-mentorship D3 contract BP-BLUEPRINT-0719-AC-001 A mentorship outcome cannot become a public success story` |
| Search never matches or counts fields without a grant | PRODUCT-D4-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0714-001 | BP-BLUEPRINT-0714-AC-001 | `VITEST-CASE apps/portal/src/tests/pages/alumni/AlumniManager.test.tsx::graph-alumni-directory-mentorship D4 behaviour BP-BLUEPRINT-0714-AC-001 Search never matches or counts fields without a grant` |
| Withdrawal applies to every boundary | PRODUCT-D4-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0715-001 | BP-BLUEPRINT-0715-AC-001 | `JEST-CASE backend/src/consents/consent-transition.helper.spec.ts::graph-alumni-directory-mentorship D4 behaviour BP-BLUEPRINT-0715-AC-001 Withdrawal applies to every boundary` |
| Intersecting filters cannot reveal a protected person | PRODUCT-D4-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0716-001 | BP-BLUEPRINT-0716-AC-001 | `JEST-CASE backend/src/alumni/alumni-list.helper.spec.ts::graph-alumni-directory-mentorship D4 behaviour BP-BLUEPRINT-0716-AC-001 Intersecting filters cannot reveal a protected person` |
| Mentor match needs human safeguarding review | PRODUCT-D4-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0717-001 | BP-BLUEPRINT-0717-AC-001 | `JEST-CASE backend/src/alumni/alumni.service.spec.ts::graph-alumni-directory-mentorship D4 behaviour BP-BLUEPRINT-0717-AC-001 Mentor match needs human safeguarding review` |
| Mentorship measures are not collected without an approved inventory | PRODUCT-D4-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0718-001 | BP-BLUEPRINT-0718-AC-001 | `JEST-CASE backend/src/alumni/alumni-stats.service.spec.ts::graph-alumni-directory-mentorship D4 behaviour BP-BLUEPRINT-0718-AC-001 Mentorship measures are not collected without an approved inventory` |
| A mentorship outcome cannot become a public success story | PRODUCT-D4-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0719-001 | BP-BLUEPRINT-0719-AC-001 | `JEST-CASE backend/src/alumni/alumni.service.spec.ts::graph-alumni-directory-mentorship D4 behaviour BP-BLUEPRINT-0719-AC-001 A mentorship outcome cannot become a public success story` |
| Search never matches or counts fields without a grant | PRODUCT-D5-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0714-001 | BP-BLUEPRINT-0714-AC-001 | `JEST-CASE backend/src/common/graph-alumni-directory-mentorship-acceptance.spec.ts::graph-alumni-directory-mentorship acceptance BP-BLUEPRINT-0714-AC-001 Search never matches or counts fields without a grant` |
| Withdrawal applies to every boundary | PRODUCT-D5-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0715-001 | BP-BLUEPRINT-0715-AC-001 | `JEST-CASE backend/src/common/graph-alumni-directory-mentorship-acceptance.spec.ts::graph-alumni-directory-mentorship acceptance BP-BLUEPRINT-0715-AC-001 Withdrawal applies to every boundary` |
| Intersecting filters cannot reveal a protected person | PRODUCT-D5-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0716-001 | BP-BLUEPRINT-0716-AC-001 | `JEST-CASE backend/src/common/graph-alumni-directory-mentorship-acceptance.spec.ts::graph-alumni-directory-mentorship acceptance BP-BLUEPRINT-0716-AC-001 Intersecting filters cannot reveal a protected person` |
| Mentor match needs human safeguarding review | PRODUCT-D5-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0717-001 | BP-BLUEPRINT-0717-AC-001 | `JEST-CASE backend/src/common/graph-alumni-directory-mentorship-acceptance.spec.ts::graph-alumni-directory-mentorship acceptance BP-BLUEPRINT-0717-AC-001 Mentor match needs human safeguarding review` |
| Mentorship measures are not collected without an approved inventory | PRODUCT-D5-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0718-001 | BP-BLUEPRINT-0718-AC-001 | `JEST-CASE backend/src/common/graph-alumni-directory-mentorship-acceptance.spec.ts::graph-alumni-directory-mentorship acceptance BP-BLUEPRINT-0718-AC-001 Mentorship measures are not collected without an approved inventory` |
| A mentorship outcome cannot become a public success story | PRODUCT-D5-BPB-ALUMNI-DIRECTORY-MENTORSHIP | BP-BLUEPRINT-0719-001 | BP-BLUEPRINT-0719-AC-001 | `JEST-CASE backend/src/common/graph-alumni-directory-mentorship-acceptance.spec.ts::graph-alumni-directory-mentorship acceptance BP-BLUEPRINT-0719-AC-001 A mentorship outcome cannot become a public success story` |

**Anchor files added to task write scope (`new_paths`):**

- PRODUCT-D4-BPB-ALUMNI-DIRECTORY-MENTORSHIP: `apps/portal/src/tests/pages/alumni/AlumniManager.test.tsx`

---

## Agent implementation request

Copy this block when asking an agent to implement the feature (`@` this file and its anchors file):

```text
Implement feature 45 (Alumni Directory and Mentorship) from features/feature-45-alumni-directory-mentorship.md on branch `feature/45-alumni-directory-mentorship`.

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

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-ALUMNI-DIRECTORY-MENTORSHIP.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-ALUMNI-DIRECTORY-MENTORSHIP`: `backend/src/alumni/alumni-directory-mentorship.controller.ts`, `backend/src/alumni/alumni-directory-mentorship.helper.ts`, `backend/src/alumni/dto/alumni-directory-mentorship.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated (`cd backend && npm run swagger:export`, then the pinned generators)
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong relationship, revoked grant, disabled operation)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] inference-oracle property suite passes and is mutation-proved against the disclosure policy
- [ ] legacy contact-field search and `is_contactable` reads removed, proved by a grep gate and a negative test
- [ ] directory limiters and the differencing budget return `429`/deny under burst with a counter shared across two instances; limiter-store failure returns no rows
- [ ] withdrawal propagation measured at every boundary (lookup, search, count, export, cache, queued message) within the approved bound, with the alert proven by a synthetic delayed-cache test

---

## Out of Scope

- Alumni profile creation, identity binding and publication choices: BPB-ALUMNI-PROFILE-CONSENT and `features/feature-48-alumni-onboarding-events-contribution.md`.
- Events, registrations and check-in: `features/feature-46-alumni-event-model.md`.
- Job board, newsletters, forums and external community links: `features/feature-47-alumni-jobs-community.md`.
- Contributions and fund allocation: `features/feature-44-alumni-contribution-model.md`.
- Alumni analytics, employment outcomes and international chapters: BPB-ALUMNI-OUTCOMES-INTERNATIONAL.
- Learner and guardian logins, mentee-facing screens and any native/PWA alumni journey (later profile).
- File upload for story media and directory exports (OWNER-FILE-001, OWNER-EXPORT-001).

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|------|-----------------------------------|-------|
| Directory search, lookup, counts | **Disabled / absent** (outside list A) | `ReleaseAdmissionGuard` 503 until a profile admits; no navigation entry. |
| Directory export | Disabled (OWNER-EXPORT-001) | |
| Mentorship operations | **Disabled / absent**; learner access needs LB-08 decisions | Staff-only cohort. |
| Programme measures | Post-launch, needs an approved event inventory | Not collected by default. |
| Success stories | Post-launch; needs editorial authority and file capabilities | Files disabled. |
| Suppression technique and thresholds | **Waiting on owner/counsel** (LB-08) | OPEN item 5. |
| Native app / PWA | Out of profile | |

**Activation blockers from the register (generated).** 6 of the 6 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answers below are falsifiable; where evidence is missing the item is open, not assumed.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- Reconciled sources: PRODUCT_SPEC rows BP-BLUEPRINT-0714-001 to 0719-001 (APPROVED_REQUIREMENT, full-scope unapproved set); BLUEPRINT.md 24.2 `alumni_profiles` (field_visibility_grants, purpose grants), 24.4, 24.5; candidates BP-CAND-0714 to 0719; BP-COMMUNITY-CAPABILITY-001; FIRST_SCHOOL_PORTAL_V1 (staff-only, alumni disabled); owner decisions LB-04, LB-08, LB-07-COMMS, OWNER-FILE-001, OWNER-EXPORT-001.
- Current-state evidence read on 2026-10-09: `alumni` model has `is_contactable` (default true), `listAlumniPage` searches `current_email` and student names, controllers use `@Roles(ADMIN, PRINCIPAL)`; no mentorship model, story model or disclosure policy exists in `schema.prisma`.
- Limits: no school or alumnus has been consulted; suppression thresholds and mentee eligibility rules are explicitly open (LB-08); owner decisions are unsigned.

Evidence that would prove this specification wrong (falsifiers) and what happens if one is observed:

- The inference-oracle suite finds any difference in rows, counts, errors or timing between a database with and without a hidden person: the disclosure model is wrong.
- Counsel rules that any alumni directory (even staff-only) needs a lawful basis not obtainable at graduation: directory scope must shrink.
- Safeguarding review finds that mentorship with minors cannot be run without guardian identity: mentee-facing operations stay out of scope until the identity model exists.
- A real school wants alumni search by employer for fundraising: that is a fundraising purpose and needs its own grant, which falsifies treating recruitment and fundraising as one filter.

A falsifier returns the work to the earliest affected phase and repairs the clause before any test or code is made green against it.

### 2. Implementation conformance

Chain per requirement: requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control.

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----|----------|-------------------------|----------------------|-------------------|------------------|
| BP-BLUEPRINT-0714-001 | BP-BLUEPRINT-0714-AC-001 | `DECISION::BP-BLUEPRINT-0714-001` (BP-CAND-0714) | `backend/src/common/graph-alumni-directory-mentorship-policy-helper.ts`; `backend/src/alumni/dto/alumni-list-query.dto.spec.ts`; `apps/portal/src/tests/pages/alumni/AlumniManager.test.tsx` | `graph-alumni-directory-mentorship-acceptance.spec.ts` cases for BP-BLUEPRINT-0714-AC-001; `features/anchors/BPB-ALUMNI-DIRECTORY-MENTORSHIP.json` | directory_inference_denied, withdrawal_propagation_lag and mentor_review_age | Suspend affected discovery/matches, propagate withdrawal through every projection and route complaints, relationship termination and safe reassignment. |
| BP-BLUEPRINT-0715-001 | BP-BLUEPRINT-0715-AC-001 | `DECISION::BP-BLUEPRINT-0715-001` (BP-CAND-0715) | `backend/src/common/graph-alumni-directory-mentorship-policy-helper.ts`; `backend/src/consents/consents.controller.spec.ts`; `backend/src/consents/consent-transition.helper.spec.ts` | `graph-alumni-directory-mentorship-acceptance.spec.ts` cases for BP-BLUEPRINT-0715-AC-001; `features/anchors/BPB-ALUMNI-DIRECTORY-MENTORSHIP.json` | directory_inference_denied, withdrawal_propagation_lag and mentor_review_age | Suspend affected discovery/matches, propagate withdrawal through every projection and route complaints, relationship termination and safe reassignment. |
| BP-BLUEPRINT-0716-001 | BP-BLUEPRINT-0716-AC-001 | `DECISION::BP-BLUEPRINT-0716-001` (BP-CAND-0716) | `backend/src/common/graph-alumni-directory-mentorship-policy-helper.ts`; `backend/src/alumni/dto/alumni-list-query.dto.spec.ts`; `backend/src/alumni/alumni-list.helper.spec.ts` | `graph-alumni-directory-mentorship-acceptance.spec.ts` cases for BP-BLUEPRINT-0716-AC-001; `features/anchors/BPB-ALUMNI-DIRECTORY-MENTORSHIP.json` | directory_inference_denied, withdrawal_propagation_lag and mentor_review_age | Suspend affected discovery/matches, propagate withdrawal through every projection and route complaints, relationship termination and safe reassignment. |
| BP-BLUEPRINT-0717-001 | BP-BLUEPRINT-0717-AC-001 | `DECISION::BP-BLUEPRINT-0717-001` (BP-CAND-0717) | `backend/src/common/graph-alumni-directory-mentorship-policy-helper.ts`; `backend/src/consents/consents.service.spec.ts`; `backend/src/alumni/alumni.service.spec.ts` | `graph-alumni-directory-mentorship-acceptance.spec.ts` cases for BP-BLUEPRINT-0717-AC-001; `features/anchors/BPB-ALUMNI-DIRECTORY-MENTORSHIP.json` | directory_inference_denied, withdrawal_propagation_lag and mentor_review_age | Suspend affected discovery/matches, propagate withdrawal through every projection and route complaints, relationship termination and safe reassignment. |
| BP-BLUEPRINT-0718-001 | BP-BLUEPRINT-0718-AC-001 | `DECISION::BP-BLUEPRINT-0718-001` (BP-CAND-0718) | `backend/src/common/graph-alumni-directory-mentorship-policy-helper.ts`; `backend/src/alumni/dto/alumni-dto-bounds.spec.ts`; `backend/src/alumni/alumni-stats.service.spec.ts` | `graph-alumni-directory-mentorship-acceptance.spec.ts` cases for BP-BLUEPRINT-0718-AC-001; `features/anchors/BPB-ALUMNI-DIRECTORY-MENTORSHIP.json` | directory_inference_denied, withdrawal_propagation_lag and mentor_review_age | Suspend affected discovery/matches, propagate withdrawal through every projection and route complaints, relationship termination and safe reassignment. |
| BP-BLUEPRINT-0719-001 | BP-BLUEPRINT-0719-AC-001 | `DECISION::BP-BLUEPRINT-0719-001` (BP-CAND-0719) | `backend/src/common/graph-alumni-directory-mentorship-policy-helper.ts`; `backend/src/alumni/alumni.controller.spec.ts`; `backend/src/alumni/alumni.service.spec.ts` | `graph-alumni-directory-mentorship-acceptance.spec.ts` cases for BP-BLUEPRINT-0719-AC-001; `features/anchors/BPB-ALUMNI-DIRECTORY-MENTORSHIP.json` | directory_inference_denied, withdrawal_propagation_lag and mentor_review_age | Suspend affected discovery/matches, propagate withdrawal through every projection and route complaints, relationship termination and safe reassignment. |

**Detect, contain, reverse.** Detection: `directory_inference_denied`, `withdrawal_propagation_lag`, `mentor_review_age`, `field_disclosure_denied`, `purpose_grant_missing`. Containment: flags `alumni.directory.enabled`, `mentorship.enabled`, `alumni.stories.enabled` off; operations absent; suspension of discovery for an account; `ReleaseAdmissionGuard` as outer containment (not conformance evidence). Reversal: withdraw affected discovery grants, propagate withdrawal through every projection, terminate relationships and reassign safely; expand/contract migration retaining legacy data in a quarantined state.

### 3. Completion path

| State | What makes this feature reach it |
|-------|----------------------------------|
| IMPLEMENTED | Disclosure helper, directory/mentorship/story services, migration and portal pages written; anchors authored for all 6 `ac_map` entries. |
| VERIFIED | All anchors green on the exact tree with the inference-oracle suite as a release gate and mutation proof (disable suppression, bypass review, search contact field); isolation negatives with two tenants and two sibling leaves. |
| CODE-CONVERGED | Frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H. |
| RELEASE-READY | Exact artifact and migration ready; legal matrix (LB-08) decides suppression thresholds, mentee eligibility and retention; profile row admitted via the signed manifest; safeguarding reviewer role staffed. |
| PRODUCTION-COMPLETE | Deployed for a school that enabled alumni; withdrawal lag, inference denials and mentor review age healthy through the observation window; complaints path rehearsed; follow-ups owned. Not reachable in FIRST_SCHOOL_PORTAL_V1. |

Owned follow-ups and FIXED-NOT-LIVE rules:

- FIXED-NOT-LIVE rule: repository work is never called live while the disclosure thresholds, safeguarding policy or profile row are undecided.
- Owner actions: supply suppression policy and mentee eligibility with counsel (LB-08), name the safeguarding lead, approve file capabilities if story media is ever enabled.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## Policy holders (J137, PROVISIONAL)

Supervisor ruling 2026-12-23; the owner confirms before main.

- **DP-1 Preparer** A person holds `alumni.directory_disclosure.propose` in a school only through a stored named grant there, answered by the one school-capability reader (feature 30 FR-072). No role label and no default role gives it. The grant needs no second factor (PROVISIONAL: the policy ports carry no session).
- **DP-2 Acting school** The request's school is the one school where the person holds that capability or is the named approver for `alumni.directory_disclosure`. None, or more than one, is refused. An impersonated request is refused.
- **DP-3 Release** The lifecycle answers only when the runtime is literally not release-restricted. A release-restricted runtime refuses.
