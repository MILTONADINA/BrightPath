# Feature: Alumni Profile, Consent and Field-Level Disclosure

**Feature ID:** 50
**BrightPath feature:** BPB-ALUMNI-PROFILE-CONSENT
**Branch pattern:** `feature/50-alumni-profile-consent`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Graduating never opts anyone in: an alumni profile is private by default, every discoverable field, contact point and purpose is a separate, revocable, versioned grant, and academic awards are referenced from immutable academic authority rather than copied into mutable alumni data
**Graph tasks:** PRODUCT-D1-BPB-ALUMNI-PROFILE-CONSENT (spec) · PRODUCT-D2..D5-BPB-ALUMNI-PROFILE-CONSENT (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): BPA-IDENTITY-RELATIONSHIPS and BPA-TENANT-ISOLATION (relationship and scope predicates); [Feature 51 — API Authority](feature-51-api-authority.md), [Feature 53 — API DTO Strictness](feature-53-api-dto-errors.md), [Feature 56 — API Replay](feature-56-api-replay.md); the consents module (withdrawal propagation); the academic-publication features that issue immutable awards
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0684-001` to `BP-BLUEPRINT-0694-001` and their acceptance criteria; BLUEPRINT.md 24 introduction, 24.1 (outcomes) and 24.2 (`alumni_profiles` sketch, candidates BP-CAND-0684 to BP-CAND-0694); BP-GLOBAL-AC-007 (data minimisation, purpose, retention); sibling alumni features [44](feature-44-alumni-contribution-model.md), [45](feature-45-alumni-directory-mentorship.md), [46](feature-46-alumni-event-model.md), [47](feature-47-alumni-jobs-community.md), [48](feature-48-alumni-onboarding-events-contribution.md), [49](feature-49-alumni-outcomes-international.md); LB-08 (legal and privacy matrix); FIRST_SCHOOL_PORTAL_V1 (alumni rows are outside list A)

---

## User Stories

### US-50.1: Graduation grants no consent and no purpose
**As a** adult graduate and the school that holds my record  
**I want to** becoming an alumnus to create no directory, fundraising, mentorship, recruitment or research membership, and an institution's alumni objective to grant no collection or disclosure  
**So that** nobody can contact, publish or solicit me because I once enrolled

**Priority:** P1  
**Independent test:** Graduate an adult and add directory, fundraising and mentorship membership in the same operation; all opt-ins stay absent and every consent read returns opt-out until a separate authorization exists; an institutional alumni objective alone publishes nothing  
**Acceptance scenarios:** see ### US-50.1 under Acceptance Criteria

### US-50.2: Private by default, published by explicit versioned grant
**As a** alumnus  
**I want to** my profile to stay private until I explicitly publish it, and each field I show to carry its own audience, purpose and window  
**So that** sharing my industry never reveals my employer, location, contact or biography

**Priority:** P1  
**Independent test:** Create a profile; it is private. Grant industry visibility only; employer, precise location, contact and biography stay denied. Publish, suspend, withdraw and correct; a stale or removed grant never exposes the profile and history stays attributable  
**Acceptance scenarios:** see ### US-50.2 under Acceptance Criteria

### US-50.3: Contact points, external profiles and free text are separately authorized
**As a** alumnus and school administrator  
**I want to** verified email and phone values to live in a purpose-bound partition, external profile links to be validated and shown only to their granted audience, and my biography to be minimized and rendered safely  
**So that** a directory query never leaks a contact value and hostile text can never attack a viewer

**Priority:** P1  
**Independent test:** Update a verified contact and query the directory: the contact is not exposed or copied into a visible field; add an unapproved external link and it is denied; save hostile biography markup and it renders inert  
**Acceptance scenarios:** see ### US-50.3 under Acceptance Criteria

### US-50.4: Mentorship, recruitment, research and fundraising grants are independent
**As a** alumnus  
**I want to** each purpose to be a separate, revocable grant with an audience and window, defaulting to none, and a donation to grant nothing else  
**So that** giving money never makes me a solicitation target and revoking one purpose does not silently affect another

**Priority:** P1  
**Independent test:** Donate, then select fundraising recipients: no solicitation or directory permission exists. Create four independent grants; revoke or expire one and only its dependent new access and dispatch are denied; neither the donation nor another grant restores it  
**Acceptance scenarios:** see ### US-50.4 under Acceptance Criteria

### US-50.5: Awards are immutable references and identity, awards, contacts and visibility version independently
**As a** registrar and auditor  
**I want to** each alumnus programme association to reference the exact scoped immutable award, and profile, consent, contacts and graduation history to be versioned separately  
**So that** an alumni copy can never assert a new degree and timestamps can never decide consent or an event window

**Priority:** P1  
**Independent test:** Edit an alumni copy of a degree title; only the immutable academic authority supplies the award projection. Link two awards and revise contacts; graduation history and the effective contact and visibility records remain separate versions  
**Acceptance scenarios:** see ### US-50.5 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0684-001): Graduation history, alumni identity and profile, directory discovery, mentorship, events, communication, employment research and contributions MUST be separate purposes and capabilities; graduating or converting a student to an alumnus MUST NOT create directory, fundraising, mentorship, recruitment or research membership, and every opt-in MUST be absent (read as opt-out) until separately authorized by the adult concerned.
- **FR-002** (BP-BLUEPRINT-0684-001): No Boolean default MAY stand for consent: a field such as `is_contactable` that defaults to true MUST NOT authorize any contact, and the existing default MUST be replaced by an explicit versioned purpose grant with default none (see Blueprint Reconciliation item 3).
- **FR-003** (BP-BLUEPRINT-0685-001): An institution's alumni objective (events, giving, mentoring, networking) MUST NOT be treated as consent to publish contact or location; each outcome, contact and disclosure requires its own independent authority, lawful basis and receipt, and the objective alone grants no collection or disclosure.
- **FR-004** (BP-BLUEPRINT-0686-001): Every alumni aggregate MUST preserve tenant and leaf-school scope, stable identity, effective versions, immutable transition provenance and purpose-partitioned authorization; an aggregate with a missing tenant or leaf-school identity, purpose partition or effective immutable transition history MUST be refused.
- **FR-005** (BP-BLUEPRINT-0686-001): Academic award evidence remains authoritative and MUST NOT be copied into mutable alumni truth: an alumni copy of a degree title cannot assert a new award, and generic `created_at`/`updated_at` MUST NOT authorize an event window, consent, receipt or lifecycle decision (canonical server instants are metadata only).
- **FR-006** (BP-BLUEPRINT-0687-001): Each alumnus-programme association MUST reference the exact scoped, immutable award or programme-outcome version; multiple awards are separate associations, and graduation period and award label are projections derived from the referenced issuance, never mutable alumni evidence (`graduation_year` and `degree_obtained` become derived projections).
- **FR-007** (BP-BLUEPRINT-0688-001): Optional employment and coarse location fields (occupation, employer, industry, city, country) MUST be collected and published only under their own per-field purpose grants; a field without its grant MUST be denied even when the basic profile is discoverable.
- **FR-008** (BP-BLUEPRINT-0689-001): Verified email and phone values MUST live in a purpose-bound contact partition with versions; a directory profile MUST NOT expose or silently copy them (existing `current_email` and `current_phone` copies on the profile row are non-conforming).
- **FR-009** (BP-BLUEPRINT-0689-001): An external-profile link (for example a social or professional profile URL) MUST be validated (allow-listed scheme and destination classes), disclosed only to its independently granted audience, and denied when its destination or visibility is not approved, while verified contact values stay in their own partition.
- **FR-010** (BP-BLUEPRINT-0690-001): Mentorship, recruitment, research/contact and fundraising grants MUST be independent, revocable and versioned, default none, each with an audience and an effective window; a Boolean is not enduring consent, donation history never implies willingness to be solicited, and revoking or expiring one audience or window MUST deny only its dependent new access and dispatch without being restored by a donation or by another valid grant.
- **FR-011** (BP-BLUEPRINT-0691-001): A new or registered alumni profile MUST default to private and non-discoverable; directory publication MUST require an explicit, revocable purpose and audience grant, and every transition (eligible, published, suspended, withdrawn, corrected) MUST be versioned with actor, authority and time provenance. A stale publication or a removed grant MUST NOT expose the profile and history MUST remain attributable.
- **FR-012** (BP-BLUEPRINT-0692-001): Each discoverable field MUST have its own audience, purpose, effective window and consent or legal-basis receipt (`field_visibility_grants`); one coarse profile level MUST NOT disclose contact, employer and location together, and granting industry visibility alone MUST leave employer, precise location, contact and biography denied.
- **FR-013** (BP-BLUEPRINT-0693-001): Optional biography and achievements MUST be minimized, length-bounded, rendered safely (escaped, no active content) under field-specific visibility, and unverified achievements MUST be labelled and kept with separate publication and correction provenance.
- **FR-014** (BP-BLUEPRINT-0694-001): Profile identity, consent and visibility, contact revisions and institutional graduation history MUST be versioned separately; linking two awards and revising contacts MUST leave the immutable graduation history and the effective contact and visibility records as separate versions, and a one-row mutable copy of the student record is never the evidence authority.
- **FR-015** (BP-BLUEPRINT-0690-001, with 0691-001 and 0692-001): Withdrawal of a grant MUST propagate to every projection that used it (lookup, count, export, cache and queued communication); this feature defines the grant model and the withdrawal event, and the directory features consume it (sibling features 45 to 48); the full cross-projection verification matrix is `BP-BLUEPRINT-0733-001` in [Feature 49](feature-49-alumni-outcomes-international.md).

### Alumnus consent screens (J181, J182; PROVISIONAL, ledger BM-242)

Portal screens for the alumnus's own purpose grants and field visibility, on the "My consent" tab of the Alumni page. Default taken: the subject surface stays closed (OWNER-GRANT-001, LB-08), so every route below answers the same not-found today and the screen says so. No register row names these operations yet; each cites its own operation id.

| Operation | Route | Acceptance criterion |
|---|---|---|
| `alumni.self.profile.read` | `GET /alumni/me/profile` | The tab shows loading, the refusal, or the five purposes with their state; DIRECTORY is not offered here |
| `alumni.self.purpose_grant.set` / `.revoke` | `PUT` / `DELETE /alumni/me/grants/:purpose` | Audience and purpose are chosen, never typed as ids; the write names the version read; a failure is shown |
| `alumni.self.field_visibility.list` | `GET /alumni/me/visibility` | Returns only the caller's own latest grants (tenant, leaf school, alumnus predicates); while the surface is closed it answers not-found before any read |
| `alumni.self.field_visibility.set` / `.revoke` | `PUT` / `DELETE /alumni/me/visibility/:field` | The list has loading, empty, error and refused states; a change or withdrawal names the version the server returned, also after a reload |

A support session has no subject on any of these routes and answers not-found.

Tests: `apps/portal/src/pages/alumni/self/J181-J182.test.tsx`, `backend/src/alumni/alumni-self-visibility.route.spec.ts` (over HTTP; its admit case holds the closed switch open and is not an admission by the shipped build).

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0684-001`, `BP-BLUEPRINT-0685-001`, `BP-BLUEPRINT-0686-001`, `BP-BLUEPRINT-0687-001`, `BP-BLUEPRINT-0688-001`, `BP-BLUEPRINT-0689-001`, `BP-BLUEPRINT-0690-001`, `BP-BLUEPRINT-0692-001`, `BP-BLUEPRINT-0693-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0691-001`, `BP-BLUEPRINT-0694-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Alumni is entirely outside the first-school profile: no alumni row is in list A of FIRST_SCHOOL_PORTAL_V1, `/admin/alumni` and `/support/alumni` are portal routes (ROUTE_CLASSIFICATION) that must be absent or denied in the V1 build, and learner, guardian and alumni logins are not part of the staff-only cohort. This feature is non-activating.
- The Blueprint 24.2 schemas are "discovery sketches, not approved migrations" (BP-CAND-0686); the data model below is a proposal that must pass the independent review before any migration is written.
- Adult status and the lawful basis for processing an alumnus's data after graduation are jurisdiction-specific legal facts owned by LB-08 and the named school's country; none is invented here. A minor never becomes discoverable by this feature.
- Immutable academic awards are issued by the academic-publication features; until they exist, this feature references an award identifier and version that may be null, and a profile without an award reference shows no graduation label rather than a mutable copy.
- Contributions (money, goods, service), events and mentorship are owned by features 44, 45, 46 and 48; this feature supplies the grants, partitions and profile lifecycle they depend on.
- The existing `alumni`, `alumni_employment` and `data_processing_consents` tables, `AlumniService.convertToAlumni` and `ConsentsService` are the implementation base; the existing consent no-row-is-opt-out behavior is kept.

## Edge Cases

- An adult graduates and is converted to an alumnus by an administrator who also ticks "add to directory": the profile is created private; the directory flag is ignored without a grant by the adult.
- A student graduates as a minor and turns 18 later: no consent is inferred at the birthday; a new grant by the now-adult is required (jurisdiction rules from LB-08).
- Alumnus grants industry visibility, then edits employer: employer remains denied.
- Grant expires while a directory query is in flight: the query returns the profile only if the grant was effective at evaluation time, and the next query omits it.
- Two awards for one alumnus (BSc then MSc): two associations, each referencing its own immutable award; neither overwrites a single field.
- An administrator edits `degree_obtained` on the alumni row: the edit is refused or ignored; the label comes from the academic authority.
- Hostile biography (`<script>`, `javascript:` link, bidi override, 10,000-character text): stored bounded, rendered inert.
- External link with an unapproved scheme or host: field denied, no partial storage of the URL.
- Donation recorded for an alumnus with no fundraising grant: no solicitation, no appearance in a recipient list.
- Revoked mentorship grant while a mentor request is pending: new dispatch denied; history retained.
- Duplicate or swapped identity (two students mapped to one alumnus): refused; identity linkage is tenant-scoped and unique per student.
- Backup restore: revoked grants are not resurrected; restored profiles return private until their grants are re-verified.

## Success Criteria

- **SC-001**: Converting a student to an alumnus creates zero rows in directory, fundraising, mentorship, recruitment and research grant tables, and every consent read for those purposes returns opt-out (100% of tested conversions).
- **SC-002**: For each discoverable field (occupation, employer, industry, city, country, contact, external link, biography, achievements) a directory read without that field's grant omits it, in 100% of field-by-field tests.
- **SC-003**: Every directory transition (eligible, published, suspended, withdrawn, corrected) writes one versioned record with actor, authority and time; a removed or stale grant exposes nothing, in 100% of seeded sequences.
- **SC-004**: No code path writes a degree title or graduation label from alumni input; the award projection equals the immutable academic version in 100% of association tests.
- **SC-005**: Hostile biography and achievement inputs render inert in every output path (JSON, HTML, export) with zero script execution in the browser test.
- **SC-006**: Revoking or expiring one purpose grant denies only its dependent access and dispatch; donation and other grants never restore it, in 100% of grant-matrix cases.
- **SC-007**: Reverting any one control (default-private, per-field grant check, contact partition, award immutability, grant independence) fails at least one anchor (mutation proof).

---

## Data Ownership & Isolation

Alumni data is personal data about adults who have left the school; scope and authority must be explicit.

| Rule | Requirement |
|------|-------------|
| **Tenant and leaf scope** | Every alumni read and write predicates tenant and the applicable leaf school/organization inside the query (existing `alumniStudentScopeWhere` pattern); a group-root user reaches a leaf only through ADR-006 relationships. Prisma runs as service_role and bypasses RLS, so RLS cannot repair an unscoped query. |
| **Subject authority** | Only the adult alumnus (or a lawful representative where the jurisdiction requires) can create, change or withdraw their own grants; staff can record, view the status of and act on grants only within their capability and cannot grant on the alumnus's behalf. |
| **Purpose partition** | Directory, mentorship, recruitment, research, fundraising, events and communication are independent partitions; a read in one partition never consults another's grant. |
| **Field audience** | Each field grant names its audience (for example alumni of the same school, mentors, staff, public) and an effective window; evaluation happens at read time with the then-current grant version. |
| **Contact partition** | Verified contact values are readable only by the purpose-bound contact capability, not by directory readers. |
| **No presence leakage** | A denied or non-existent alumnus returns the same outcome; counts and filters never reveal whether a hidden person exists (consumed by feature 45). |
| **Denial logging** | Denials log route template and reason code only, without names, contacts or other protected identifiers. |

---

## Key Entities

- **Alumnus identity**: tenant-scoped linkage of one student to one alumni identity; versioned; never a copy of the student record.
- **Award association**: reference from an alumnus to an exact scoped immutable award or programme-outcome version (many per alumnus).
- **Directory lifecycle record**: versioned transitions (eligible, published, suspended, withdrawn, corrected) with actor, authority, time and audience/purpose grant version.
- **Field visibility grant**: per field, audience, purpose, effective window and consent or legal-basis receipt.
- **Purpose grant**: independent versioned grant for mentorship, recruitment, research/contact and fundraising; default none; revocable; audience and window.
- **Contact point**: versioned verified email or phone in a purpose-bound partition.
- **External profile reference**: validated link with its own visibility grant.
- **Free-text fields**: biography and achievements with bounds, provenance and verification label.
- **Consent receipt**: immutable evidence of a grant or withdrawal (links to `data_processing_consents` today).

---

## API Requirements

Paths below are relative to the global `/api/v1` prefix set in `backend/src/app-setup.ts` (the portal reaches them through the same-origin `/api` BFF of ADR-005).

No new endpoint is approved for the first-school profile. Proposed operations for a later alumni profile (catalogue ids assigned by LB-09/LB-11); today's routes (`POST /alumni`, `GET /alumni`, `PATCH /alumni/:id`, `POST /alumni/convert/:studentId`, `POST /alumni/:alumniId/employment`, `/consents`) are refactored to these contracts.

| Method | Path | Purpose | Notes |
|--------|------|---------|-------|
| `POST` | `/alumni/convert/:studentId` | Create a private alumni identity from a graduated student | Creates identity and award association only; no grants; response lists grant states as `NONE` |
| `GET` | `/alumni/me/profile` | Alumnus reads own profile and grant states | Subject-scoped |
| `PUT` | `/alumni/me/profile/fields/:field` | Set a field value | Bounded DTO; free text sanitised; value retained but not disclosed without grant |
| `PUT` | `/alumni/me/grants/:purpose` | Create or replace a purpose grant (mentorship, recruitment, research, fundraising) | Audience, window; versioned; default none |
| `DELETE` | `/alumni/me/grants/:purpose` | Revoke a purpose grant | Denies dependent new access/dispatch; history kept |
| `PUT` | `/alumni/me/visibility/:field` | Set field audience, purpose, window | Receipt recorded |
| `POST` | `/alumni/me/directory/publish` / `.../withdraw` | Publish or withdraw the profile | Explicit, versioned, revocable |
| `PUT` | `/alumni/me/contacts/:kind` | Update a verified contact | Separate partition; never copied into visible fields |
| `GET` | `/alumni?after=&limit=` (staff) | Staff list | Keyset, default 25, max 100; tenant + leaf predicate applied before any count; each row carries only grant-permitted fields |
| `GET` | `/alumni/:id` (staff) | Staff view | Returns only fields the viewer's capability and the alumnus's grants allow |
| `GET` | `/alumni/:id/history` | Versioned history | Attributable, scoped |

Errors (typed, names OPEN, LB-11): `ALUMNI.CONSENT.REQUIRED`, `ALUMNI.GRANT.EXPIRED`, `ALUMNI.FIELD.NOT_GRANTED`, `ALUMNI.AWARD.AUTHORITY_ONLY`, `ALUMNI.LINK.NOT_ALLOWED`. Pagination: staff lists keyset, at most 100, scoped before count (Feature 52). Idempotency: grant and publication changes are `STATE_TRANSITION` with compare-and-set on the grant version (Feature 56); every mutation also carries the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`; 24 h dedup horizon) and conversion is additionally unique per `(tenant_id, student_id)`, so a replayed conversion returns the first identity. Rate limits: every route inherits the `AppThrottlerGuard` per-user defaults in `backend/src/app.module.ts` (5 per 1 s, 30 per 10 s, 120 per 60 s; provisional until LB-34); grant, visibility and publication writes are limited to 30 per 60 s per alumnus, contact updates to 5 per 60 s per alumnus and 3 verification sends per hour per contact point, staff list reads to 60 per 60 s per principal; `429` carries `Retry-After` and creates no effect. Authorization predicate: subject authority for own grants; staff capabilities plus tenant/leaf predicate otherwise.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) for staff; alumni-facing screens belong to a later profile with alumni logins (not in V1).

- **Staff alumni record**: a header with identity and award associations (read-only labels from academic authority), a **Grants** panel showing each purpose as **Not granted**, **Granted until <date>** or **Withdrawn** (text plus icon), and a **Fields** panel showing which fields are visible to which audience; staff cannot toggle an alumnus's grants.
- **Alumnus self-service** (later profile): a single **Privacy settings** page with one switch per purpose and per field, plain-language explanations, a clear **Publish my profile** step and **Withdraw** at any time.
- **Biography editor**: plain text with a counter and a note that links are not clickable unless approved; achievements flagged "Not verified" until verified.
- **States**: loading, empty ("No alumni yet"), error, offline (explicit; nothing saved locally), denied ("You do not have access to this field") are distinct.
- **Accessibility**: WCAG 2.2 AA, switches as labelled checkboxes with state text, keyboard operable, focus management in dialogs, 48 x 48 CSS px targets (UX_SPEC section 7); native alumni screens (later profile) use Material 3 with 48dp targets.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only (`supabase/migrations/YYYYMMDDHHMMSS_description.sql`), RLS enabled, `tenant_id` on every tenant-scoped table.

| Table | Fields and rules |
|-------|------------------|
| `alumni` (existing, change) | Remove `is_contactable DEFAULT true`; stop treating `current_email`, `current_phone`, `current_city`, `current_country`, `linkedin_url`, `degree_obtained`, `graduation_year` as authority (move to partitions/projections); keep `tenant_id`, `student_id` unique, `status`; add `organization_id` leaf scope and `identity_version` |
| `alumni_award_links` (new) | id, tenant_id, organization_id, alumni_id, award_ref (scoped immutable version), programme_enrolment_ref, created_at; unique (alumni_id, award_ref); no label columns |
| `alumni_directory_states` (new) | id, tenant_id, organization_id, alumni_id, state enum (`ELIGIBLE`, `PUBLISHED`, `SUSPENDED`, `WITHDRAWN`, `CORRECTED`), grant_version, actor_id, authority, effective_at; append-only; default none means private |
| `alumni_field_visibility_grants` (new) | id, tenant_id, organization_id, alumni_id, field, audience, purpose, window_start, window_end, receipt_id, version, revoked_at |
| `alumni_purpose_grants` (new) | id, tenant_id, organization_id, alumni_id, purpose enum (`MENTORSHIP`, `RECRUITMENT`, `RESEARCH`, `FUNDRAISING`), audience, window, receipt_id, version, revoked_at; no row means none |
| `alumni_contact_points` (new) | id, tenant_id, organization_id, alumni_id, kind, value (encrypted by the existing `EncryptionService`, AES-256-GCM with one platform key from `ENCRYPTION_KEY`; per-tenant keys are not available today), value_lookup_hash (HMAC for uniqueness without decrypting), verified_at, purpose, version, superseded_at |
| `alumni_external_profiles` (new) | id, tenant_id, organization_id, alumni_id, destination_class, url, validated_at, visibility grant id |
| `alumni_free_text` (new) | id, tenant_id, organization_id, alumni_id, field (`BIO`, `ACHIEVEMENTS`), body bounded (DB CHECK mirrors the DTO bound), verification label, publication and correction provenance, version |
| `alumni_employment` (existing) | Add `tenant_id NOT NULL`, per-field purpose grant reference; `industry`/`company_name`/`job_title` disclosed only under grants |
| `data_processing_consents` (existing) | Keeps consent type and receipt ledger; one active row per (tenant, user, type) |

Constraints: `created_at`/`updated_at` are metadata only and are not read by any consent, window or lifecycle decision (use effective_at/window columns). Verify `@db.Date` vs `@db.Timestamptz` on the correct model (`alumni_employment.start_date` is `@db.Date`). Down-migrations drop only added objects; existing columns are deprecated before removal (expand/contract).

---

## Security, Privacy & Offline

| Threat | Control |
|--------|---------|
| Inferred or default consent | No Boolean consent; absent grant reads as opt-out; conversion creates no grant |
| Over-disclosure (one level shows all) | Per-field grants; evaluation at read time |
| Contact scraping through the directory | Contact partition separate; directory never returns contact values |
| Stored XSS via biography/achievements | Length bounds, escape on output, no raw HTML, safe link handling |
| Malicious external links | Allow-listed scheme/destination classes; no redirect following; separate visibility |
| Forged academic achievement | Award label only from immutable academic authority; unverified achievements labelled |
| Re-identification through filters/counts | Delegated to feature 45 minimum-cohort rules; this feature supplies the grant data |
| Resurrection of revoked grants by restore | Restored profiles return private; grants re-verified |

- **PII classes**: identity, contact (email, phone), location (city, country), employment, biography, achievements; special categories are not collected. Highest-risk is the contact partition.
- **Audit events**: `alumni.created`, `alumni.grant.created|revoked|expired`, `alumni.visibility.changed`, `alumni.directory.published|suspended|withdrawn|corrected`, `alumni.contact.updated`, `alumni.free_text.corrected`; each with actor, authority and version, no values; disclosure of contact values is separately audited.
- **Offline**: online-only. A directory/contact effect without current server authority is refused unless an exact typed offline operation is independently admitted (BP-BLUEPRINT-0733); cache possession is never authority. No alumni data is stored on shared devices.

---

## Non-Functional Requirements

| Dimension | Requirement |
|-----------|-------------|
| Latency | Field-grant evaluation adds at most 20 ms p95 to a directory read via indexed lookups by (alumni_id, field); grant writes p95 under 300 ms. Provisional until LB-33. |
| Data budget | Directory responses carry only granted fields; a card payload is under 2 KiB; biography bounded (OPEN for the owner, recommended default 1,000 characters; achievements at most 20 entries of 200 characters; the DTO and a DB CHECK enforce whichever value is approved, and until approval the default applies); no images in V1. |
| Scale | Per school: tens of thousands of alumni records over time; grant tables grow with versions (append-only); indexes on (tenant_id, alumni_id) and (tenant_id, purpose). First-school profile has none. |
| Availability, RPO, RTO | Grants and states are in the primary database (RPO = database RPO); restore re-verifies grants before any profile becomes discoverable. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Names and places in any script, long and multi-part names, local phone formats (`BP-GLOBAL-AC-009`); country as ISO code; no Western-format assumptions. |
| Accessibility | WCAG 2.2 AA on every enabled screen (`BP-GLOBAL-AC-008`). |
| Data retention | Retention and deletion per data class and jurisdiction (LB-08, OPEN); withdrawal of a grant stops disclosure immediately while lawful history is retained; erasure follows rights handling. |

---

## Observability & Operations

| Concern | Requirement |
|---------|-------------|
| Logs | Request id, route template, operation class, outcome and reason code; never names, contact values, biography text or grant contents; opaque ids only (LB-26). |
| Metrics | `alumni_grant_changes_total` by purpose and transition, `alumni_directory_state_total`, `alumni_field_denied_total` by field class, `alumni_contact_disclosure_total`. Bounded cardinality; no alumnus id labels. |
| Alerts | Page on any disclosure of a field without an effective grant (`alumni_ungranted_disclosure_total` > 0, must be zero by construction) and on any contact read outside the contact capability; ticket when publications in one tenant exceed 10x the trailing 7-day daily median within 1 hour, or when a withdrawal has not reached every projection within 15 minutes (`alumni_withdrawal_propagation_lag_seconds` > 900). |
| SLO impact | None in V1 (not enabled). |
| Audit | See Security. |
| Runbook | "Withdrawal not propagating", "Profile exposed without grant" (contain: suspend directory; verify grant versions), "Hostile content rendered". |
| Support tooling | Staff can see grant states and history; no tool can create a grant for an alumnus or read contact values without the contact capability and an audit entry. |
| Verification evidence | Field-by-field grant matrix, default-private tests, award-immutability tests, hostile-content browser test, mutation proofs, canonical battery receipt bound to the tree. |

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Network loss while saving privacy settings | Client error | Explicit "not saved" state; nothing stored locally | Grant writes are compare-and-set on version; retry is safe | Retry online |
| Provider outage (email verification) | Delivery failure | Contact stays unverified; not disclosed | No grant changes | Re-send verification |
| Partial write (profile created, grant not) | State check | Profile private; no disclosure | Idempotent create keyed by student id | Retry convert |
| Duplicate request | Same intent | Same result | Unique (student) and version CAS | None |
| Concurrent grant edits | Version conflict | "Settings changed elsewhere, reload" | Last-writer does not overwrite | Reload and retry |
| Lost response on publish | Timeout | Status check shows published or not | Publish transition idempotent by version | Check status |
| Revoked access mid-flow | Grant check at read | Field disappears at next read | Evaluation at read time | None |
| Stale cache of a published profile | Version mismatch | Not shown | Cache cannot confer authority | Revalidate |
| Restore from backup | Restore check | Profiles private until grants re-verified | Grants versioned; revoked stay revoked | Re-verify |
| Hostile content | Output encoder test | Rendered inert | None | Correct content with provenance |

---

## Rollout, Migration & Feature Flags

| Topic | Requirement |
|-------|-------------|
| Release-profile gating | Not enabled in FIRST_SCHOOL_PORTAL_V1; all alumni rows are outside list A and the alumni routes are absent or denied in the build. A later profile enables alumni journeys only with LB-08 legal matrix, owner approval and the independent subset review. |
| Migration order | Expand: add the new tables, backfill `alumni_award_links` from academic awards where they exist, create private directory states for all existing alumni, set no grants; contract: drop `is_contactable`, contact and label copies from `alumni` after readers are switched. Reversible until the contract step; existing rows never become discoverable by migration. |
| Data import | Existing alumni rows (if any) are imported as private with no grants; no consent is inferred from historic `is_contactable`. |
| Flags and kill switch | No flag may default a grant on. The kill switch is release admission (deny alumni operations) and a tenant-level directory suspension. |
| Order of landing | D2 nonactivating policy (purposes, grants, lifecycle, field list), D3 primitives in `alumni` and `consents`, D4 joined journey, D5 grant-matrix and hostile-content acceptance. |
| Rollback | Revert routes; new tables remain inert; nothing becomes public on rollback. |

---

## Dependencies, Risks & Open Questions

**Upstream.** BPA-IDENTITY-RELATIONSHIPS, BPA-TENANT-ISOLATION, academic-publication features (immutable awards), consents module, Features 51, 53, 56, LB-08 legal matrix, `GRAPH-SETUP`, `BLUEPRINT-SEMANTICS`.

**Downstream.** [Feature 45](feature-45-alumni-directory-mentorship.md) (directory and mentorship), [Feature 44](feature-44-alumni-contribution-model.md) (contributions), [Feature 46](feature-46-alumni-event-model.md) (events), [Feature 47](feature-47-alumni-jobs-community.md) (jobs and community), [Feature 48](feature-48-alumni-onboarding-events-contribution.md) (onboarding), [Feature 49](feature-49-alumni-outcomes-international.md) (outcomes, which needs these grants for research and geography).

**Owner decisions.** LB-08 (legal and privacy matrix, OPEN pending counsel), LB-04 (cohort), LB-06 (subset review). Alumni rows are `FULL_SCOPE_PROPOSAL_UNAPPROVED`.

| # | Risk | Mitigation |
|---|------|------------|
| R-1 | Existing `is_contactable` default true is treated as consent | Replace with explicit grant; migration never infers consent |
| R-2 | Mutable degree/graduation copies drift from academic truth | Derived projections from immutable awards; edits refused |
| R-3 | One coarse visibility level exposes several fields | Per-field grants and tests per field |
| R-4 | Hostile text attacks viewers | Escape on output; bounded text; browser test |
| R-5 | Adulthood and lawful basis misjudged per country | Owned by LB-08; no inference; a minor never discoverable |

| Open question | Owner | Due | Recommended default |
|---|---|---|---|
| (1) Jurisdiction rules for adulthood and processing basis after graduation | Counsel via owner (LB-08) | before any alumni profile; legal matrix target 2026-11-13 | none inferred; a minor is never discoverable |
| (2) Biography and achievement length limits | Product owner | before D3 | bio 1,000 characters; achievements 20 x 200 characters |
| (3) Which audiences exist (alumni of same school, mentors, staff, public) | Feature 45 lane with owner | before D3 | same-school alumni and staff only; no `public` audience until approved |
| (4) PATH-GAP: D4 lists five alumni portal pages but declares no portal test file; two existing tests are added through `new_paths` | Engineering lead (graph catalogue reconciliation) | before D4 | keep the two `new_paths` anchors; other page states stay OPEN |
| (5) OPEN: per-tenant encryption keys for the contact partition (today one platform key) | Security owner (ADR with OPS-KEYS-001) | before any alumni profile | platform key with `encryption_key_version` column; re-encrypt in place when an ADR adopts per-tenant envelope keys |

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
- **O-10-4** (DECIDED). Per-tenant encryption key separation for restricted content (counseling 10, staff case bodies 16, alumni contact partition 50). **Decided value:** Now: the platform envelope with key ids (feature 80 step 2) and an encryption_key_version column on every encrypted table, decrypt only inside the capability-checked service path, never in logs or exports. Before any counseling, HR-case or alumni profile activates, an ADR with OPS-KEYS-001 decides tenant-scoped data keys and crypto-shredding on tenant exit; tables re-encrypt in place. ENCRYPTION_KEY itself is not rotated until a re-encryption procedure exists (OPS-KEYS-001-CUSTODY).
- **O-50-2** (DECIDED). Alumni biography and achievement length limits. **Decided value:** Biography 1,000 characters; achievements at most 20 entries of 200 characters; escaped on output.
- **O-50-3** (DECIDED). Which alumni audiences exist? **Decided value:** Same-school alumni and staff only; no public audience until separately approved.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | What this feature requires |
|-------|----------------------------|
| Unit | Grant evaluation (field, audience, purpose, window, version), directory state machine, award-link validation (immutable reference only), link validator, free-text sanitiser/encoder, consent no-row-is-opt-out. |
| Integration (real PostgreSQL) | Convert creates zero grants; field-by-field disclosure matrix; transition history; revocation of one purpose while others stay; restore returns private. |
| Contract (OpenAPI / generated clients) | DTO bounds and typed errors; no response carries a field the viewer is not granted; freshness gate green. |
| Portal component (Vitest) | Hostile link and biography rendering (`AlumniTabContent.test.tsx`) and the publish dialog default-private state (`AlumniDialogs.test.tsx`), anchored through D4 `new_paths`. |
| End-to-end (Playwright) | Privacy settings flow. Not anchorable (PATH-GAP); verified manually when alumni is enabled. |
| Device (Flutter integration) | None in V1. |
| Load / performance | Directory read with grant evaluation at tens of thousands of rows. |
| Security | Cross-tenant and cross-leaf lookups, direct-object reference, stale relationship, duplicate/swapped identity, consent withdrawal, hostile text, unapproved link. |
| Mutation proof | Revert default-private, per-field check, contact partition, award immutability and grant independence one at a time; each fails an anchor. |

**Gates that must pass:** backend tests with coverage 99/99/99/81, `tsc --noEmit`, lint 0/0, god-file caps (services at most 200 lines, controllers at most 150; `alumni.service.ts` and `alumni-records.service.ts` must not grow, extract helpers), `openapi-freshness`, `bash scripts/ci-local-gates.sh`, semgrep ratchet, canonical battery (`docker info` first, then `node scripts/canonical-backend-verification.mjs run` and `check`).

---

## DevSecOps & Supply Chain

| STRIDE | Threat and control |
|--------|--------------------|
| Spoofing | Subject authority from the canonical principal; relationship check for representatives. |
| Tampering | Versioned, append-only grants and states; compare-and-set; award label from immutable authority only. |
| Repudiation | Receipts and audit facts for every grant and transition. |
| Information disclosure | Per-field grants, contact partition, no presence leakage, encrypted contact values. |
| Denial of service | Bounded text, bounded lists, rate limits per principal and tenant. |
| Elevation of privilege | Staff cannot grant on an alumnus's behalf; directory readers cannot read contacts. |

**OWASP mapping.** API Top 10: API1 BOLA, API3 property level authorization (the core of per-field grants), API5 function level authorization, API6 sensitive business flows. ASVS V4, V5 (output encoding), V8 (data protection), V13. Privacy: data minimisation and purpose limitation (BP-GLOBAL-AC-007).

**SAST/DAST/semgrep.** Rules: Boolean consent columns defaulting to true; direct `res.json(prismaRow)` of an alumni row; `dangerouslySetInnerHTML` in alumni pages; `window.open`/`href` with an unvalidated stored URL. Count never above `.semgrep-baseline`. DAST: IDOR and stored-XSS probes against the staging alumni routes when enabled (LB-34).

**Secrets.** Contact values encrypted with the existing encryption service and versioned keys; no keys in code or logs. **Dependencies.** No new dependency; any sanitiser library added needs licence, maintenance and CVE review and a lockfile entry. **SBOM / signed release.** No change. **Least privilege.** The contact partition is readable only through a dedicated capability and database path.

---

## Code Quality & Consistency

- **Layering.** controller (thin, DTO-bound) -> service (`alumni.service.ts`, `alumni-records.service.ts`) -> helpers (`alumni-list.helper.ts`, `alumni-organization-scope.helper.ts`, new grant and lifecycle helpers) ; consents via `consents.service.ts` and `consent-transition.helper.ts`.
- **Error envelope.** Typed alumni and consent codes via `DomainException`; no free-text 400s in new code.
- **Reuse.** Existing: `alumni/*`, `consents/*`, `common/encryption.service.ts`, `common/organization-scope.helper.ts`, `common/pii-mask.util.ts`, `common/keyset-pagination.helper.ts`, `common/complete-read.helper.ts`.
- **Naming.** Grants `*_grants`, states `*_states`, partitions `*_contact_points`; spec files beside units.
- **File-size caps.** Services at most 200 lines, controllers at most 150; split `alumni.service.ts` (it already mixes events, contributions and employment) into helpers rather than growing it.
- **Generated code.** Supabase types and OpenAPI/client projections only via pinned scripts.
- **Consistency with siblings.** Grant vocabulary shared with features 44 to 49; DTO style from [Feature 53](feature-53-api-dto-errors.md).

---

## UX Content, Design System & Accessibility

- **Components.** Portal (MUI v7, `sx`/`styled()`, no Tailwind): `Switch` with visible state text, `FormGroup` per purpose, `Alert` for explanations, `Chip` for audience; native (later): Material 3 switches.
- **Information architecture.** One **Privacy settings** area; purposes before fields; a persistent **Withdraw** control; staff see read-only status.
- **Copy.** Plain language: "Show my industry to alumni of my school." "Nothing is shared until you choose to share it." "You can change this at any time." Avoid legal jargon; never imply that giving money enrolls the person in anything.
- **Localisation and RTL.** Keyed copy, English only in V1; names in any script; right-to-left layouts via logical properties.
- **Responsive and low bandwidth.** Settings page under 50 KB; no images; autosave is disabled (explicit Save) to avoid accidental sharing.
- **WCAG 2.2 AA checks.** Switch labels and states announced, grouped controls with fieldset/legend, keyboard operable, contrast 4.5:1, focus visible, no time limits on consent decisions, 48 x 48 CSS px targets (UX_SPEC section 7; 48dp native). Tested with axe and a screen-reader pass; automated anchors for the remaining states wait on PATH-GAP.

---

## Compliance & Data Governance

| Topic | Position |
|-------|----------|
| Data classes and minimisation | Collect only what a granted purpose needs; contact, location and employment are optional; special categories excluded; purpose-bound partitions. |
| Lawful basis and consent | Consent (or another lawful basis named by counsel) per purpose and per field; no consent inferred from graduation, donation or institution objective; adulthood rules per jurisdiction (LB-08). |
| Retention and deletion | Per class and jurisdiction; withdrawal stops disclosure at once; minimal lawful history retained; erasure per rights handling. |
| Subject access / export | Alumnus can see their grants and history; rights export is a separate purpose handled manually through the school in V1 (counsel). |
| Cross-border transfer | Diaspora alumni may read from abroad; processing stays in the project region; abroad-location is a coarse, consented projection only (feature 49). |
| Processor obligations | Supabase and Vercel as processors; email verification via Resend only when enabled. |
| Audit trail | Append-only grant, transition and disclosure facts. |
| Links | LB-08, LB-26, OWNER-PROVIDER-001. |

---

## Documentation & Support

- **API documentation.** Swagger for profile, grant, visibility, contact and history routes with the default-none and default-private semantics.
- **Guides.** Staff guide "What alumni data means and what you may do"; alumnus guide "Your privacy settings"; developer guide "Adding a discoverable field" (field, purpose, audience, grant, test).
- **Runbooks.** Profile exposed without grant, withdrawal not propagating, hostile content.
- **Release notes.** State that alumni is not part of release 1.
- **Training and support.** Support never edits an alumnus's grants; escalation path for withdrawal requests.

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature: 24 introduction (`BP-CAND-0684` span `BP-SPAN-1178`, line 6726), 24.1 outcomes (`BP-CAND-0685` span `BP-SPAN-1180`, line 6736) and 24.2 `alumni_profiles` field sketches (`BP-CAND-0686` to `BP-CAND-0694`, spans `BP-SPAN-1183` to `BP-SPAN-1192`, lines 6786-6874). All candidates are `ACCEPTED`; every requirement is `APPROVED_REQUIREMENT` under `FULL_SCOPE_PROPOSAL_UNAPPROVED` with all twelve profile cells `PENDING` (`BP-BLUEPRINT-0691-001` and `-0694-001` are atomic requirements, the rest control prerequisites). The chapter itself says its schemas are discovery sketches, not approved migrations.

| # | Blueprint statement | Counter-evidence or conflicting source | Resolution |
|---|---------------------|----------------------------------------|------------|
| 1 | "Graduation never silently opts an adult into any of them" | `AlumniService.convertToAlumni` creates an `alumni` row; the schema default `is_contactable = true` | RESOLVED as a requirement (FR-001, FR-002); the live default is an OPEN non-conformance fixed by D3 migration; no V1 impact (alumni disabled) |
| 2 | Blueprint 24.2 lists `current_email`, `current_phone`, `current_city`, `current_country`, `linkedin_url`, `current_employer`, `bio`, `achievements` as plain profile fields | Same chapter, candidates 0688/0689/0692, requires per-field grants and a separate contact partition; live `alumni` table stores `current_email`/`current_phone` on the profile | RESOLVED in favor of the requirements: the field list is a sketch; the data model above partitions them |
| 3 | "`graduation_year` and `degree_obtained`" appear as fields | BP-CAND-0686/0687: award evidence is authoritative and not copied; the live table has both columns | RESOLVED: they become derived projections from `alumni_award_links`; a mutable copy never replaces academic truth |
| 4 | Blueprint 24.3 workflows imply bulk onboarding of graduates | BP-CAND-0684: graduation grants no consent; feature 48 owns onboarding | RESOLVED: onboarding creates a private identity only; grants are separate |
| 5 | `is_contactable` Boolean as consent | BP-CAND-0690: "a Boolean is not enduring consent" | RESOLVED: replaced by versioned purpose grants |
| 6 | Stats: the live `AlumniStatsService` reports `mentors: 0, publicProfiles: 0` | These attributes are "not modelled" today | RESOLVED: they will be derived from grants and directory states (feature 45/49); until then they stay 0 |
| 7 | Where adulthood and lawful basis are decided | Not in the Blueprint; LB-08 legal matrix is OPEN | OPEN, decision LB-08 (counsel); the spec invents no age or legal conclusion |
| 8 | PATH-GAP: D4 lists `AlumniDashboard.tsx`, `AlumniDialogs.tsx`, `AlumniDonations.tsx`, `AlumniManager.tsx`, `AlumniTabContent.tsx` but declares no portal test file | Graph grammar admits an anchor only in a declared write path; existing tests live under `apps/portal/src/tests/pages/alumni/` | PARTLY RESOLVED: `AlumniTabContent.test.tsx` and `AlumniDialogs.test.tsx` carry the D4 anchors for `BP-BLUEPRINT-0689-AC-001`, `-0691-AC-001` and `-0693-AC-001` through D4 `new_paths`; other page states stay OPEN, owner: graph catalogue reconciliation |
| 9 | The existing portal test `AlumniTabContent.test.tsx` ("AlumniDirectory badges an opt-out, and does NOT badge the default-true contactable case") encodes the default-true contactable behavior; `CareerNetworkList` renders a LinkedIn link from `linkedin_url` | `BP-BLUEPRINT-0684-001`, `-0690-001`, `-0689-001`: no Boolean default consents, links need validation and audience | RESOLVED in favor of the requirements: the default-true case is rewritten to "no badge and no contact without a grant"; the existing `javascript:` link case matches half of FR-009 (an unapproved destination is not rendered) but not the contact-partition half, so it stays a neighbouring case and the D4 anchor for `BP-BLUEPRINT-0689-AC-001` is a new case in the same file covering both halves |

No contradiction with owner decisions of 2026-10-07 or FIRST_SCHOOL_PORTAL_V1: alumni rows are outside list A and disabled; no alumni login exists. Neighbouring existing cases: `consents.service.spec.ts` ("preserves a successful no-row result as an authoritative opt-out", grant/revoke serialization), `consent-transition.helper.spec.ts`, `alumni.service.spec.ts` ("rejects a foreign student_id", "does NOT eager-include alumni_contributions (donor financial PII)", "PII clamp: nested donor student projects name only"), `alumni-organization-scope.helper.spec.ts`, `alumni-dto-bounds.spec.ts`.

---

## Acceptance Criteria (Gherkin)

### US-50.1 — Graduation grants no consent and no purpose

#### Scenario: Graduate an adult and add memberships at once (BP-BLUEPRINT-0684-AC-001; requirement BP-BLUEPRINT-0684-001)
*   **Given** an adult student who has graduated
*   **When** I convert the student to an alumnus and add directory, fundraising and mentorship membership in the same step
*   **Then** all opt-ins remain absent
*   **And** every consent read for those purposes returns opt-out
*   **And** a separate authorization by the adult is required before any membership exists

#### Scenario: Institution objective treated as consent to publish (BP-BLUEPRINT-0685-AC-001; requirement BP-BLUEPRINT-0685-001)
*   **Given** an institution whose alumni objective is networking and giving
*   **When** I treat that objective as consent to publish contact or location
*   **Then** the objective alone grants no collection or disclosure
*   **And** contact and location stay unpublished until independently authorized

### US-50.2 — Private by default, published by explicit versioned grant

#### Scenario: Employment and coarse location without their own grants (BP-BLUEPRINT-0688-AC-001; requirement BP-BLUEPRINT-0688-001)
*   **Given** a discoverable basic profile
*   **When** I publish employment, city and country fields that lack their own purpose grants
*   **Then** those fields are denied
*   **And** the basic profile staying discoverable does not release them

#### Scenario: Private by default and versioned directory transitions (BP-BLUEPRINT-0691-AC-001; requirement BP-BLUEPRINT-0691-001)
*   **Given** an alumni profile being created or registered
*   **When** I exercise eligible, published, suspended, withdrawn and corrected transitions with current actor, authority and time
*   **Then** creation stays private until an explicit versioned publication grant is approved
*   **And** a stale publication or a removed grant cannot expose the profile
*   **And** history remains attributable

#### Scenario: Industry visibility only (BP-BLUEPRINT-0692-AC-001; requirement BP-BLUEPRINT-0692-001)
*   **Given** an alumnus who grants industry visibility only
*   **When** a viewer reads the directory entry
*   **Then** employer, precise location, contact and biography remain denied
*   **And** each stays denied unless its own field, audience and purpose grants permit it

### US-50.3 — Contact points, external profiles and free text are separately authorized

#### Scenario: Verified contact partition and external profile link (BP-BLUEPRINT-0689-AC-001; requirement BP-BLUEPRINT-0689-001)
*   **Given** a verified contact partition and a permitted external-profile link
*   **When** I update the contact and query the directory
*   **And** I add a link with an unapproved destination or visibility
*   **Then** contact values stay separately authorized and are never copied into visible fields
*   **And** the permitted link is validated and shown only to its granted audience
*   **And** the unapproved link or visibility denies that field while verified values stay in the purpose-bound partition

#### Scenario: Hostile biography and unverified achievements (BP-BLUEPRINT-0693-AC-001; requirement BP-BLUEPRINT-0693-001)
*   **Given** optional biography and achievement fields
*   **When** I insert hostile biography text and unverified achievements
*   **Then** they render safely under field visibility
*   **And** publication and correction provenance is retained separately
*   **And** unverified achievements are labelled as such

### US-50.4 — Mentorship, recruitment, research and fundraising grants are independent

#### Scenario: Donation and independent purpose grants (BP-BLUEPRINT-0690-AC-001; requirement BP-BLUEPRINT-0690-001)
*   **Given** an alumnus who donates money under a contribution purpose
*   **When** I select fundraising recipients
*   **And** I create independent mentorship, recruitment, research and fundraising grants
*   **And** I revoke or expire one audience or window
*   **Then** the donation grants no solicitation or directory permission
*   **And** grants default to none
*   **And** only the dependent new access and dispatch of the revoked grant are denied
*   **And** neither a donation nor another valid grant restores it

### US-50.5 — Awards are immutable references and identity, awards, contacts and visibility version independently

#### Scenario: Alumni copy of a degree title and aggregates without scope or history (BP-BLUEPRINT-0686-AC-001; requirement BP-BLUEPRINT-0686-001)
*   **Given** an alumni copy of a degree title
*   **And** an aggregate missing tenant or leaf identity, purpose partition or immutable transition history
*   **When** I change the copy to assert a new award
*   **And** I change created or updated timestamps to move an event window or a consent
*   **Then** only the immutable academic authority supplies the award projection
*   **And** the incomplete aggregate cannot be admitted
*   **And** timestamps cannot authorize an event window, consent, receipt or lifecycle decision
*   **And** mutable award copies never replace academic truth

#### Scenario: Several programme awards for one alumnus (BP-BLUEPRINT-0687-AC-001; requirement BP-BLUEPRINT-0687-001)
*   **Given** one alumnus with two programme awards
*   **When** I link both awards
*   **Then** each association retains the exact scoped immutable award
*   **And** a single graduation field does not replace the associations

#### Scenario: Two awards and revised contacts (BP-BLUEPRINT-0694-AC-001; requirement BP-BLUEPRINT-0694-001)
*   **Given** an alumnus with identity, awards, contacts and visibility
*   **When** I link two awards and revise contacts
*   **Then** immutable graduation history stays unchanged
*   **And** effective contact and visibility records are versioned separately

---

## Test Coverage Map

One row per ac_map entry of every graph task. Anchors are the graph grammar; the same list is in `features/anchors/BPB-ALUMNI-PROFILE-CONSENT.json`. D1 is a specification task and uses only `SPEC-CASE requirement-trace`. D2 and D5 use the new files `backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts` and `backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts`; D3 and D4 use files declared in their write paths. Existing portal test files named in the D4 anchors (`apps/portal/src/tests/pages/alumni/AlumniTabContent.test.tsx`, `apps/portal/src/tests/pages/alumni/AlumniDialogs.test.tsx`) are not in the D4 write paths; they are listed in `new_paths` for D4, as the other lanes do, pending catalogue reconciliation. Every other UI state has no declared test path and is recorded as PATH-GAP (see Blueprint Reconciliation).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Graduate an adult and add memberships at once | D1 | `BP-BLUEPRINT-0684-001` | `BP-BLUEPRINT-0684-AC-001` | `SPEC-CASE requirement-trace` |
| Institution objective treated as consent to publish | D1 | `BP-BLUEPRINT-0685-001` | `BP-BLUEPRINT-0685-AC-001` | `SPEC-CASE requirement-trace` |
| Alumni copy of a degree title and aggregates without scope or history | D1 | `BP-BLUEPRINT-0686-001` | `BP-BLUEPRINT-0686-AC-001` | `SPEC-CASE requirement-trace` |
| Several programme awards for one alumnus | D1 | `BP-BLUEPRINT-0687-001` | `BP-BLUEPRINT-0687-AC-001` | `SPEC-CASE requirement-trace` |
| Employment and coarse location without their own grants | D1 | `BP-BLUEPRINT-0688-001` | `BP-BLUEPRINT-0688-AC-001` | `SPEC-CASE requirement-trace` |
| Verified contact partition and external profile link | D1 | `BP-BLUEPRINT-0689-001` | `BP-BLUEPRINT-0689-AC-001` | `SPEC-CASE requirement-trace` |
| Donation and independent purpose grants | D1 | `BP-BLUEPRINT-0690-001` | `BP-BLUEPRINT-0690-AC-001` | `SPEC-CASE requirement-trace` |
| Private by default and versioned directory transitions | D1 | `BP-BLUEPRINT-0691-001` | `BP-BLUEPRINT-0691-AC-001` | `SPEC-CASE requirement-trace` |
| Industry visibility only | D1 | `BP-BLUEPRINT-0692-001` | `BP-BLUEPRINT-0692-AC-001` | `SPEC-CASE requirement-trace` |
| Hostile biography and unverified achievements | D1 | `BP-BLUEPRINT-0693-001` | `BP-BLUEPRINT-0693-AC-001` | `SPEC-CASE requirement-trace` |
| Two awards and revised contacts | D1 | `BP-BLUEPRINT-0694-001` | `BP-BLUEPRINT-0694-AC-001` | `SPEC-CASE requirement-trace` |
| Graduate an adult and add memberships at once | D2 | `BP-BLUEPRINT-0684-001` | `BP-BLUEPRINT-0684-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts::BPB-ALUMNI-PROFILE-CONSENT policy input BP-BLUEPRINT-0684-AC-001 declares that a graduation or conversion creates no purpose grant and that absence reads as opt-out` |
| Institution objective treated as consent to publish | D2 | `BP-BLUEPRINT-0685-001` | `BP-BLUEPRINT-0685-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts::BPB-ALUMNI-PROFILE-CONSENT policy input BP-BLUEPRINT-0685-AC-001 rejects an institutional objective as a source of consent or disclosure` |
| Alumni copy of a degree title and aggregates without scope or history | D2 | `BP-BLUEPRINT-0686-001` | `BP-BLUEPRINT-0686-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts::BPB-ALUMNI-PROFILE-CONSENT policy input BP-BLUEPRINT-0686-AC-001 requires tenant, leaf and purpose partition and immutable transition history for an aggregate and forbids timestamp authority` |
| Several programme awards for one alumnus | D2 | `BP-BLUEPRINT-0687-001` | `BP-BLUEPRINT-0687-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts::BPB-ALUMNI-PROFILE-CONSENT policy input BP-BLUEPRINT-0687-AC-001 models an alumnus programme association as a scoped immutable award reference` |
| Employment and coarse location without their own grants | D2 | `BP-BLUEPRINT-0688-001` | `BP-BLUEPRINT-0688-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts::BPB-ALUMNI-PROFILE-CONSENT policy input BP-BLUEPRINT-0688-AC-001 requires a per-field purpose grant for employment and coarse location` |
| Verified contact partition and external profile link | D2 | `BP-BLUEPRINT-0689-001` | `BP-BLUEPRINT-0689-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts::BPB-ALUMNI-PROFILE-CONSENT policy input BP-BLUEPRINT-0689-AC-001 keeps verified contact points in a separate purpose bound partition and validates external links` |
| Donation and independent purpose grants | D2 | `BP-BLUEPRINT-0690-001` | `BP-BLUEPRINT-0690-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts::BPB-ALUMNI-PROFILE-CONSENT policy input BP-BLUEPRINT-0690-AC-001 models four independent revocable purpose grants with default none and an audience window` |
| Private by default and versioned directory transitions | D2 | `BP-BLUEPRINT-0691-001` | `BP-BLUEPRINT-0691-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts::BPB-ALUMNI-PROFILE-CONSENT policy input BP-BLUEPRINT-0691-AC-001 defaults a profile to private and versions every directory transition with actor authority and time` |
| Industry visibility only | D2 | `BP-BLUEPRINT-0692-001` | `BP-BLUEPRINT-0692-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts::BPB-ALUMNI-PROFILE-CONSENT policy input BP-BLUEPRINT-0692-AC-001 authorizes every discoverable field by audience purpose and effective grant` |
| Hostile biography and unverified achievements | D2 | `BP-BLUEPRINT-0693-001` | `BP-BLUEPRINT-0693-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts::BPB-ALUMNI-PROFILE-CONSENT policy input BP-BLUEPRINT-0693-AC-001 bounds and escapes biography and achievements and labels unverified achievements` |
| Two awards and revised contacts | D2 | `BP-BLUEPRINT-0694-001` | `BP-BLUEPRINT-0694-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts::BPB-ALUMNI-PROFILE-CONSENT policy input BP-BLUEPRINT-0694-AC-001 versions identity awards contacts and visibility as independent records` |
| Graduate an adult and add memberships at once | D3 | `BP-BLUEPRINT-0684-001` | `BP-BLUEPRINT-0684-AC-001` | `JEST-CASE backend/src/consents/consents.service.spec.ts::ConsentsService checkConsent preserves a successful no-row result as an authoritative opt-out` |
| Institution objective treated as consent to publish | D3 | `BP-BLUEPRINT-0685-001` | `BP-BLUEPRINT-0685-AC-001` | `JEST-CASE backend/src/consents/consents.service.spec.ts::BPB-ALUMNI-PROFILE-CONSENT primitive BP-BLUEPRINT-0685-AC-001 treats an institution alumni objective as no consent to collect or publish contact or location` |
| Alumni copy of a degree title and aggregates without scope or history | D3 | `BP-BLUEPRINT-0686-001` | `BP-BLUEPRINT-0686-AC-001` | `JEST-CASE backend/src/alumni/alumni-organization-scope.helper.spec.ts::BPB-ALUMNI-PROFILE-CONSENT primitive BP-BLUEPRINT-0686-AC-001 refuses an aggregate with missing tenant or leaf identity, purpose partition or immutable transition history and ignores timestamps for windows and consent` |
| Several programme awards for one alumnus | D3 | `BP-BLUEPRINT-0687-001` | `BP-BLUEPRINT-0687-AC-001` | `JEST-CASE backend/src/alumni/alumni.service.spec.ts::BPB-ALUMNI-PROFILE-CONSENT primitive BP-BLUEPRINT-0687-AC-001 links multiple programme awards to one alumnus as separate scoped immutable associations` |
| Employment and coarse location without their own grants | D3 | `BP-BLUEPRINT-0688-001` | `BP-BLUEPRINT-0688-AC-001` | `JEST-CASE backend/src/alumni/alumni-employment.controller.spec.ts::BPB-ALUMNI-PROFILE-CONSENT primitive BP-BLUEPRINT-0688-AC-001 denies employment city and country fields that lack their own purpose grants even when the basic profile is discoverable` |
| Verified contact partition and external profile link | D3 | `BP-BLUEPRINT-0689-001` | `BP-BLUEPRINT-0689-AC-001` | `JEST-CASE backend/src/alumni/alumni-list.helper.spec.ts::BPB-ALUMNI-PROFILE-CONSENT primitive BP-BLUEPRINT-0689-AC-001 keeps verified contact values in a separate partition and never copies them into visible fields or the directory` |
| Donation and independent purpose grants | D3 | `BP-BLUEPRINT-0690-001` | `BP-BLUEPRINT-0690-AC-001` | `JEST-CASE backend/src/consents/consent-transition.helper.spec.ts::BPB-ALUMNI-PROFILE-CONSENT primitive BP-BLUEPRINT-0690-AC-001 creates independent mentorship recruitment research and fundraising grants with default none and revokes one without restoring it from a donation` |
| Private by default and versioned directory transitions | D3 | `BP-BLUEPRINT-0691-001` | `BP-BLUEPRINT-0691-AC-001` | `JEST-CASE backend/src/alumni/alumni.service.spec.ts::BPB-ALUMNI-PROFILE-CONSENT primitive BP-BLUEPRINT-0691-AC-001 keeps a new profile private and versions eligible published suspended withdrawn and corrected transitions` |
| Industry visibility only | D3 | `BP-BLUEPRINT-0692-001` | `BP-BLUEPRINT-0692-AC-001` | `JEST-CASE backend/src/alumni/alumni-list.helper.spec.ts::BPB-ALUMNI-PROFILE-CONSENT primitive BP-BLUEPRINT-0692-AC-001 discloses only industry when only industry visibility is granted and denies employer location contact and biography` |
| Hostile biography and unverified achievements | D3 | `BP-BLUEPRINT-0693-001` | `BP-BLUEPRINT-0693-AC-001` | `JEST-CASE backend/src/alumni/dto/alumni-dto-bounds.spec.ts::BPB-ALUMNI-PROFILE-CONSENT primitive BP-BLUEPRINT-0693-AC-001 bounds biography and achievement text and rejects hostile markup input` |
| Two awards and revised contacts | D3 | `BP-BLUEPRINT-0694-001` | `BP-BLUEPRINT-0694-AC-001` | `JEST-CASE backend/src/consents/user-consent-history.service.spec.ts::BPB-ALUMNI-PROFILE-CONSENT primitive BP-BLUEPRINT-0694-AC-001 versions identity awards contacts and visibility independently while graduation history stays immutable` |
| Graduate an adult and add memberships at once | D4 | `BP-BLUEPRINT-0684-001` | `BP-BLUEPRINT-0684-AC-001` | `JEST-CASE backend/src/alumni/alumni.service.spec.ts::BPB-ALUMNI-PROFILE-CONSENT journey BP-BLUEPRINT-0684-AC-001 converting a student to an alumnus creates no directory, fundraising or mentorship membership and every purpose reads as opt-out` |
| Institution objective treated as consent to publish | D4 | `BP-BLUEPRINT-0685-001` | `BP-BLUEPRINT-0685-AC-001` | `JEST-CASE backend/src/alumni/alumni.controller.spec.ts::BPB-ALUMNI-PROFILE-CONSENT journey BP-BLUEPRINT-0685-AC-001 an institution objective alone publishes no contact or location` |
| Alumni copy of a degree title and aggregates without scope or history | D4 | `BP-BLUEPRINT-0686-001` | `BP-BLUEPRINT-0686-AC-001` | `JEST-CASE backend/src/alumni/alumni-stats.service.spec.ts::BPB-ALUMNI-PROFILE-CONSENT journey BP-BLUEPRINT-0686-AC-001 an alumni copy of a degree title cannot assert a new award and only academic authority supplies the projection` |
| Several programme awards for one alumnus | D4 | `BP-BLUEPRINT-0687-001` | `BP-BLUEPRINT-0687-AC-001` | `JEST-CASE backend/src/alumni/alumni.controller.spec.ts::BPB-ALUMNI-PROFILE-CONSENT journey BP-BLUEPRINT-0687-AC-001 each association keeps its exact award and no single graduation field replaces them` |
| Employment and coarse location without their own grants | D4 | `BP-BLUEPRINT-0688-001` | `BP-BLUEPRINT-0688-AC-001` | `JEST-CASE backend/src/alumni/alumni.service.spec.ts::BPB-ALUMNI-PROFILE-CONSENT journey BP-BLUEPRINT-0688-AC-001 a discoverable basic profile does not release ungranted employment or location fields` |
| Verified contact partition and external profile link | D4 | `BP-BLUEPRINT-0689-001` | `BP-BLUEPRINT-0689-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/alumni/AlumniTabContent.test.tsx::BPB-ALUMNI-PROFILE-CONSENT journey BP-BLUEPRINT-0689-AC-001 the directory shows no verified contact values and renders an external profile link only when it is validated and granted to the audience` |
| Donation and independent purpose grants | D4 | `BP-BLUEPRINT-0690-001` | `BP-BLUEPRINT-0690-AC-001` | `JEST-CASE backend/src/consents/consents.service.spec.ts::BPB-ALUMNI-PROFILE-CONSENT journey BP-BLUEPRINT-0690-AC-001 a donation grants no solicitation or directory permission` |
| Private by default and versioned directory transitions | D4 | `BP-BLUEPRINT-0691-001` | `BP-BLUEPRINT-0691-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/alumni/AlumniDialogs.test.tsx::BPB-ALUMNI-PROFILE-CONSENT journey BP-BLUEPRINT-0691-AC-001 a publish dialog starts private and shows withdrawn and stale states without exposing the profile` |
| Industry visibility only | D4 | `BP-BLUEPRINT-0692-001` | `BP-BLUEPRINT-0692-AC-001` | `JEST-CASE backend/src/alumni/alumni.service.spec.ts::BPB-ALUMNI-PROFILE-CONSENT journey BP-BLUEPRINT-0692-AC-001 each ungranted field stays denied until its own field audience and purpose grant exists` |
| Hostile biography and unverified achievements | D4 | `BP-BLUEPRINT-0693-001` | `BP-BLUEPRINT-0693-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/alumni/AlumniTabContent.test.tsx::BPB-ALUMNI-PROFILE-CONSENT journey BP-BLUEPRINT-0693-AC-001 hostile biography text renders inert and unverified achievements are labelled with separate provenance` |
| Two awards and revised contacts | D4 | `BP-BLUEPRINT-0694-001` | `BP-BLUEPRINT-0694-AC-001` | `JEST-CASE backend/src/alumni/alumni.service.spec.ts::BPB-ALUMNI-PROFILE-CONSENT journey BP-BLUEPRINT-0694-AC-001 revising contacts leaves the immutable graduation history unchanged` |
| Graduate an adult and add memberships at once | D5 | `BP-BLUEPRINT-0684-001` | `BP-BLUEPRINT-0684-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts::BPB-ALUMNI-PROFILE-CONSENT acceptance BP-BLUEPRINT-0684-AC-001 graduating an adult with memberships requested creates no grant and every purpose reads as opt-out` |
| Institution objective treated as consent to publish | D5 | `BP-BLUEPRINT-0685-001` | `BP-BLUEPRINT-0685-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts::BPB-ALUMNI-PROFILE-CONSENT acceptance BP-BLUEPRINT-0685-AC-001 an institution objective grants no collection or disclosure` |
| Alumni copy of a degree title and aggregates without scope or history | D5 | `BP-BLUEPRINT-0686-001` | `BP-BLUEPRINT-0686-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts::BPB-ALUMNI-PROFILE-CONSENT acceptance BP-BLUEPRINT-0686-AC-001 mutable award copies and timestamp changes never decide an award, window, consent or lifecycle` |
| Several programme awards for one alumnus | D5 | `BP-BLUEPRINT-0687-001` | `BP-BLUEPRINT-0687-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts::BPB-ALUMNI-PROFILE-CONSENT acceptance BP-BLUEPRINT-0687-AC-001 two awards stay two exact immutable associations` |
| Employment and coarse location without their own grants | D5 | `BP-BLUEPRINT-0688-001` | `BP-BLUEPRINT-0688-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts::BPB-ALUMNI-PROFILE-CONSENT acceptance BP-BLUEPRINT-0688-AC-001 ungranted employment city and country fields are denied for a discoverable profile` |
| Verified contact partition and external profile link | D5 | `BP-BLUEPRINT-0689-001` | `BP-BLUEPRINT-0689-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts::BPB-ALUMNI-PROFILE-CONSENT acceptance BP-BLUEPRINT-0689-AC-001 the directory never exposes contact values and an unapproved link is denied` |
| Donation and independent purpose grants | D5 | `BP-BLUEPRINT-0690-001` | `BP-BLUEPRINT-0690-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts::BPB-ALUMNI-PROFILE-CONSENT acceptance BP-BLUEPRINT-0690-AC-001 revoking or expiring one grant denies only its dependent access and neither a donation nor another grant restores it` |
| Private by default and versioned directory transitions | D5 | `BP-BLUEPRINT-0691-001` | `BP-BLUEPRINT-0691-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts::BPB-ALUMNI-PROFILE-CONSENT acceptance BP-BLUEPRINT-0691-AC-001 creation is private and a removed or stale grant exposes nothing` |
| Industry visibility only | D5 | `BP-BLUEPRINT-0692-001` | `BP-BLUEPRINT-0692-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts::BPB-ALUMNI-PROFILE-CONSENT acceptance BP-BLUEPRINT-0692-AC-001 granting industry alone leaves every other field denied` |
| Hostile biography and unverified achievements | D5 | `BP-BLUEPRINT-0693-001` | `BP-BLUEPRINT-0693-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts::BPB-ALUMNI-PROFILE-CONSENT acceptance BP-BLUEPRINT-0693-AC-001 hostile biography and unverified achievements render safely with separate provenance` |
| Two awards and revised contacts | D5 | `BP-BLUEPRINT-0694-001` | `BP-BLUEPRINT-0694-AC-001` | `JEST-CASE backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts::BPB-ALUMNI-PROFILE-CONSENT acceptance BP-BLUEPRINT-0694-AC-001 linking two awards and revising contacts keeps separate versions` |

**Existing cases reused (verified present in the live repository when this spec was written):**

- D3: `JEST-CASE backend/src/consents/consents.service.spec.ts::ConsentsService checkConsent preserves a successful no-row result as an authoritative opt-out`

All other anchors are new cases to be written; the existing neighbours that cover part of the behavior are cited in the Blueprint Reconciliation section.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 50 from @features/feature-50-alumni-profile-consent.md on branch `feature/50-alumni-profile-consent`.

Work layer by layer in graph order: D2 policy-input boundary (nonactivating), D3 server primitives, D4 joined journey, D5 acceptance. Do not start a phase before its predecessor evidence exists.
Map every Gherkin scenario to its anchors in the Test Coverage Map and in features/anchors/BPB-ALUMNI-PROFILE-CONSENT.json; every anchor must exist and pass in its canonical check. Reuse the existing cases listed there.
Respect CLAUDE.md: tenant plus school/resource predicates inside the query, DTO validation, OpenAPI regeneration, MUI on web, Flutter native, no direct Supabase calls from clients, no new feature activation without a signed release profile.

Do not implement behavior not in this spec. Anything marked OPEN stays denied or disabled until its decision id is answered.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-ALUMNI-PROFILE-CONSENT.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- None: every file this feature edits is already a declared write path, and its new tests are listed under `new_paths`.

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] every FR (FR-001 to FR-015) is satisfied and every Success Criterion (SC-001 to SC-007) is met, with retained evidence
- [ ] mutation proof (revert, watch fail, restore, watch pass) is retained for each control named in the Success Criteria
- [ ] every OPEN item has a recorded decision id or stays denied/disabled; nothing here is claimed ENABLED or released
- [ ] the live `is_contactable` default-true and the profile `current_email`/`current_phone` copies are replaced through a reviewed migration or stay recorded as OPEN non-conformances; alumni routes are absent or denied in the V1 build

---

## Out of Scope

- Enabling any alumni operation in release 1 — alumni rows are outside list A; `/admin/alumni` and `/support/alumni` must be absent or denied.
- Directory search, filters, minimum-cohort and suppression rules, mentorship — [Feature 45](feature-45-alumni-directory-mentorship.md).
- Contributions of money, goods and service and fund allocation — [Feature 44](feature-44-alumni-contribution-model.md).
- Alumni events, registration and capacity — [Feature 46](feature-46-alumni-event-model.md).
- Job postings, newsletters, forums and external community links — [Feature 47](feature-47-alumni-jobs-community.md).
- Alumni onboarding, identity binding and eligibility — [Feature 48](feature-48-alumni-onboarding-events-contribution.md).
- Employment outcomes, geography, chapters, regulator submissions and wire settlement — [Feature 49](feature-49-alumni-outcomes-international.md).
- Issuing academic awards (immutable academic authority) — academic-publication features.
- Legal conclusions on adulthood, lawful basis and retention periods — LB-08 and counsel.
- Alumni logins, native or PWA alumni journeys, files and exports (OWNER-FILE-001, OWNER-EXPORT-001) and the remaining portal test files (PATH-GAP).

---

## Release Status

| Row / control | Status |
|---------------|--------|
| `BP-BLUEPRINT-0684-001` to `BP-BLUEPRINT-0694-001` (alumni profile and consent) | `FULL_SCOPE_PROPOSAL_UNAPPROVED`; outside the 46 list-A rows; disabled in FIRST_SCHOOL_PORTAL_V1. All twelve profile cells `PENDING`; wait on LB-06 subset review, LB-08 legal matrix and owner approval. |
| Alumni portal routes (`/admin/alumni`, `/support/alumni`) | Must be absent or denied at the server in the V1 build (`BP-RELEASE-AC-001`). |
| Alumni logins and alumni-facing screens | Later profile; needs identity, consent and guardian decisions (LB-08). |
| `is_contactable` default and profile contact copies | Non-conformances recorded; fixed by the D3 migration before any alumni profile is enabled. |
| Native/PWA alumni journeys | Post-launch; require exact journeys in an approved profile (feature 49). |

**Activation blockers from the register (generated).** 11 of the 11 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only when all three parts below hold on the exact artifact; this document alone produces none of them.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- Requirement text is `BP-BLUEPRINT-0684-001` to `BP-BLUEPRINT-0694-001` with eleven acceptance criteria; BLUEPRINT.md 24 spans `BP-SPAN-1178` to `BP-SPAN-1192` are quoted, including the chapter caveat that its schemas are sketches.
- It agrees with FIRST_SCHOOL_PORTAL_V1 (alumni outside list A), LB-08 (legal facts not invented) and the sibling alumni features; contradictions with the live schema (`is_contactable` default, contact and award copies) are recorded, not hidden.
- The starting point was checked against code and tests: `alumni`, `alumni_employment`, `data_processing_consents`, `AlumniService`, `ConsentsService` and their existing cases.

Evidence that would prove it wrong (falsifiers):

- Any conversion or import that creates a grant, or a consent read that returns opt-in without a row, falsifies FR-001 and FR-002.
- A directory read that returns a field without its own effective grant falsifies FR-007, FR-012.
- A degree title or graduation label written from alumni input falsifies FR-005 and FR-006.
- A contact value visible through the directory, or hostile text executing in a browser, falsifies FR-008 and FR-013.
- A donation or another grant restoring a revoked purpose falsifies FR-010.

### 2. Implementation conformance

Chain per requirement (requirement, acceptance criterion, decision, implementation boundary, independent evidence, production signal, recovery control). Signal, recovery and verification wording is taken from the graph plan for `PRODUCT-D1-BPB-ALUMNI-PROFILE-CONSENT`:

- **Production signal (plan):** alumni_identity_conflict, purpose_grant_missing and field_disclosure_denied
- **Recovery control (plan):** Withdraw affected discovery grants, preserve academic evidence, reverify alumni linkage and reconcile contact/profile revisions explicitly.
- **Verification recipe (plan):** Private ingest consumes reservation/quarantine/immutable promotion/scan/attach proof. Generated issuance consumes frozen authoritative sources, issuer verification and exact current-recipient retrieval; neither pipeline proves the other. Graduate a learner, create multiple awards and change contact/visibility grants; assert private eligibility only, separate authoritative award references and field-specific publication with no automatic opt-in.

| Requirement | Acceptance criteria | Decision | Implementation boundary | Independent evidence |
|-------------|---------------------|----------|-------------------------|----------------------|
| `BP-BLUEPRINT-0684-001` | `BP-BLUEPRINT-0684-AC-001` | `DECISION::BP-BLUEPRINT-0684-001` | `backend/src/alumni/**` and `backend/src/consents/**` (profile, grants, lifecycle, partitions); alumni portal pages in the D4 set | `backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0685-001` | `BP-BLUEPRINT-0685-AC-001` | `DECISION::BP-BLUEPRINT-0685-001` | `backend/src/alumni/**` and `backend/src/consents/**` (profile, grants, lifecycle, partitions); alumni portal pages in the D4 set | `backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0686-001` | `BP-BLUEPRINT-0686-AC-001` | `DECISION::BP-BLUEPRINT-0686-001` | `backend/src/alumni/**` and `backend/src/consents/**` (profile, grants, lifecycle, partitions); alumni portal pages in the D4 set | `backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0687-001` | `BP-BLUEPRINT-0687-AC-001` | `DECISION::BP-BLUEPRINT-0687-001` | `backend/src/alumni/**` and `backend/src/consents/**` (profile, grants, lifecycle, partitions); alumni portal pages in the D4 set | `backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0688-001` | `BP-BLUEPRINT-0688-AC-001` | `DECISION::BP-BLUEPRINT-0688-001` | `backend/src/alumni/**` and `backend/src/consents/**` (profile, grants, lifecycle, partitions); alumni portal pages in the D4 set | `backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0689-001` | `BP-BLUEPRINT-0689-AC-001` | `DECISION::BP-BLUEPRINT-0689-001` | `backend/src/alumni/**` and `backend/src/consents/**` (profile, grants, lifecycle, partitions); alumni portal pages in the D4 set | `backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0690-001` | `BP-BLUEPRINT-0690-AC-001` | `DECISION::BP-BLUEPRINT-0690-001` | `backend/src/alumni/**` and `backend/src/consents/**` (profile, grants, lifecycle, partitions); alumni portal pages in the D4 set | `backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0691-001` | `BP-BLUEPRINT-0691-AC-001` | `DECISION::BP-BLUEPRINT-0691-001` | `backend/src/alumni/**` and `backend/src/consents/**` (profile, grants, lifecycle, partitions); alumni portal pages in the D4 set | `backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0692-001` | `BP-BLUEPRINT-0692-AC-001` | `DECISION::BP-BLUEPRINT-0692-001` | `backend/src/alumni/**` and `backend/src/consents/**` (profile, grants, lifecycle, partitions); alumni portal pages in the D4 set | `backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0693-001` | `BP-BLUEPRINT-0693-AC-001` | `DECISION::BP-BLUEPRINT-0693-001` | `backend/src/alumni/**` and `backend/src/consents/**` (profile, grants, lifecycle, partitions); alumni portal pages in the D4 set | `backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0694-001` | `BP-BLUEPRINT-0694-AC-001` | `DECISION::BP-BLUEPRINT-0694-001` | `backend/src/alumni/**` and `backend/src/consents/**` (profile, grants, lifecycle, partitions); alumni portal pages in the D4 set | `backend/src/common/graph-alumni-profile-consent-acceptance.spec.ts`; D2 `backend/src/common/graph-alumni-profile-consent-policy-helper.spec.ts`; D3/D4 cases above |

**Detect, contain, reverse.**

- **Detect.** `alumni_field_denied_total`, `alumni_contact_disclosure_total`, disclosure-without-grant alert (must be zero), grant-matrix tests in CI.
- **Contain.** Release admission denies alumni operations; tenant-level directory suspension; no flag defaults a grant on.
- **Reverse.** Revert routes (new tables remain inert); nothing becomes public on rollback; expand/contract migration is reversible until the contract step.

### 3. Completion path

| State | What makes it true for this feature |
|-------|-------------------------------------|
| IMPLEMENTED | Every D2 to D5 anchor in `features/anchors/BPB-ALUMNI-PROFILE-CONSENT.json` is written and the code has landed through short-lived `feature/50-*` branches into `dev` by pull request; D2 first, then D3, D4 and D5, each from current `dev`. |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: backend battery run then check (Docker daemon verified first), coverage gate 99/99/99/81, `tsc --noEmit`, lint, OpenAPI freshness, the semgrep ratchet, and the retained revert-fail-restore-pass mutation log for each guard named in the Success Criteria. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H are valid (MASTERPIECE_WORKFLOW); the sweep counter proves this state only. |
| RELEASE-READY | Not applicable to release 1 (alumni disabled). For a later alumni profile: LB-08 legal matrix approved, migrations (expand then contract) applied with all existing profiles private and ungranted, the grant matrix and hostile-content tests green on the exact artifact, runbooks present, staging rehearsal. |
| PRODUCTION-COMPLETE | Not claimable in release 1. For a later profile it is reached when alumni journeys run in production with zero disclosures without a grant, no hostile-content incidents and withdrawal propagation proven through the observation window, with follow-ups owned. |

**Owned follow-ups and FIXED-NOT-LIVE.** Nothing here may be called FIXED-NOT-LIVE without a named owner action:

- Legal matrix and adulthood/lawful-basis rules (LB-08): owner Milton Adina with counsel.
- Replacement of the `is_contactable` default and profile contact/award copies: D3 migration; FIXED-NOT-LIVE until applied.
- Immutable award issuance dependency: academic-publication features.
- PATH-GAP catalogue reconciliation for portal test paths: graph lane.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
