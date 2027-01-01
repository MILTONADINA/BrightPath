# Feature: Evidenced Country Profiles

**Feature ID:** 11  
**BrightPath feature:** BPA-COUNTRY-PROFILES  
**Branch pattern:** `feature/11-country-profiles`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** Country support is an evidenced, versioned profile rather than a continental default: research, device envelope, phone/address/name/label rules and recovery behavior are selected per exact country profile, and a design proposal can never be labelled enabled or release-ready.  
**Graph tasks:** PRODUCT-D1-BPA-COUNTRY-PROFILES (spec) · PRODUCT-D2..D5-BPA-COUNTRY-PROFILES (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-08](feature-08-cohort-profiles.md) `PRODUCT-D3-BPA-COHORT-PROFILES` (before this feature's D4/D5); [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-39](feature-39-typed-offline.md) `PRODUCT-D3-BPA-TYPED-OFFLINE` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 14 — Domain Persistence](feature-14-domain-persistence.md); [Feature 15 — Durable Process](feature-15-durable-process.md); [Feature 24 — Locale Policy](feature-24-locale-policy.md); [Feature 36 — Tenancy Lifecycle](feature-36-tenancy-lifecycle.md)
**Related:** PRODUCT_SPEC requirements BP-COUNTRY-PROFILE-EVIDENCE-001 (parent), BP-COUNTRY-RESEARCH-001, BP-JOURNEY-RESEARCH-001, BP-TARGET-PROFILE-PROPOSAL-001, BP-DEVICE-PERFORMANCE-EVIDENCE-001, BP-LOCALE-CONTACT-001, BP-LOCALE-NAMES-001, BP-LOCALE-DEMOGRAPHICS-001, BP-RELEASE-RECOVERY-001; BLUEPRINT.md 12.1 to 12.4, 13.1, 13.8, 14.2; ADR-007; FIRST_SCHOOL_PORTAL_V1 section 1 and 7; owner decisions LB-04, OWNER-UX-001-Q1, LB-08, LB-10-D10-6; CLAUDE.md rule 7

---

## User Stories

### US-11.1: Keep country and journey assumptions falsifiable
**As a** product owner and researcher  
**I want** country, journey and device assumptions recorded as dated evidence from a representative cohort, with a target-profile proposal that needs no built artifact and measured device budgets  
**So that** a generated persona, a single urban anecdote or a vendor blog can never close a requirement that claims continental need, and a proposal is never mistaken for an enabled release

**Priority:** P1  
**Independent test:** Submit a research record that cites only a vendor blog for a continental claim; the record validator rejects it and names the missing cohort fields; a proposal marked ENABLED is rejected  
**Covers:** `BP-COUNTRY-RESEARCH-001`, `BP-JOURNEY-RESEARCH-001`, `BP-TARGET-PROFILE-PROPOSAL-001`, `BP-DEVICE-PERFORMANCE-EVIDENCE-001`  
**Acceptance scenarios:** see US-11.1 under Acceptance Criteria

### US-11.2: Select contact, name and label rules by exact country profile
**As a** school administrator in any African country  
**I want** phone numbers, addresses, names, family labels and sensitive demographic labels to follow my school's selected country profile and never a hard-coded national pattern  
**So that** valid local data is accepted, names round-trip in their own script, display formatting never alters the stored verified identity, and no workflow demands labels it has no purpose for

**Priority:** P1  
**Independent test:** Enter a valid non-Kenyan phone and a single-part Ethiopic name; both save and round-trip unchanged; a workflow demanding a binary gender is rejected by configuration  
**Covers:** `BP-LOCALE-CONTACT-001`, `BP-LOCALE-NAMES-001`, `BP-LOCALE-DEMOGRAPHICS-001`  
**Acceptance scenarios:** see US-11.2 under Acceptance Criteria

### US-11.3: Recover a country profile activation safely
**As a** release operator  
**I want** suspension, emergency disable, key or catalogue compromise and rollback of a profile to each have a detection signal, authority, bounded containment and a restoration that enables nothing new  
**So that** a missing, expired or invalidly signed profile exposes no operation, and an initiated payment can still be reconciled narrowly

**Priority:** P1  
**Independent test:** Present an expired profile and a rollback attempt; no operation is executable and the staged recovery restores only the compatible artifact and profile pair  
**Covers:** `BP-RELEASE-RECOVERY-001`  
**Acceptance scenarios:** see US-11.3 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-COUNTRY-RESEARCH-001`): Country assumptions MUST remain falsifiable until representative evidence exists: a research record MUST capture recruitment, setting, device, language and limitations for its actual cohort, and a generated persona, one urban anecdote or a vendor blog MUST NOT close a requirement that claims continental need. Proven by 1 acceptance criterion: `BP-COUNTRY-RESEARCH-AC-001`.
- **FR-002** (`BP-DEVICE-PERFORMANCE-EVIDENCE-001`): Performance budgets MUST come from the actual cohort operating envelope: startup, interaction, memory, storage, battery and sync MUST be measured on the selected obtainable low-end device and network, images MUST stay bounded, and foreground recovery MUST work with background work denied. Proven by 1 acceptance criterion: `BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001`.
- **FR-003** (`BP-JOURNEY-RESEARCH-001`): Product research MUST test comprehensible and recoverable real workflows for teacher, guardian, learner and administrator journeys with consent-safe observations and recorded failures, and contradictory evidence MUST change the reviewed specification and acceptance criteria before any UI behavior changes. Proven by 1 acceptance criterion: `BP-JOURNEY-RESEARCH-AC-001`.
- **FR-004** (`BP-LOCALE-CONTACT-001`): Phone and address rules MUST be selected by the exact country profile: a valid non-Kenyan number or address MUST NOT be rejected by a Kenyan pattern, display formatting MUST NOT change the stored verified contact identity or relationship authority, and single-part names, non-Western addresses and configurable family labels MUST remain valid with plain-language errors and no unsupported safety facts in emergency text. Proven by 2 acceptance criteria: `BP-LOCALE-CONTACT-AC-001`, `BP-LOCALE-CONTACT-AC-002`.
- **FR-005** (`BP-LOCALE-DEMOGRAPHICS-001`): Sensitive demographic labels MUST be configurable and purpose-minimized: no workflow MAY demand a binary family, religion, gender or disability label without its approved purpose, and configurable labels MUST NOT become authorization or adverse-decision proxies. Proven by 1 acceptance criterion: `BP-LOCALE-DEMOGRAPHICS-AC-001`.
- **FR-006** (`BP-LOCALE-NAMES-001`): Canonical names MUST preserve culturally varied Unicode representation: single-part, multi-part, Arabic and Ethiopic names MUST round-trip without a forced first/last split or ASCII loss, and only identifiers with a specified normalization contract MAY be normalized. Proven by 2 acceptance criteria: `BP-LOCALE-NAMES-AC-001`, `BP-LOCALE-NAMES-AC-002`.
- **FR-007** (`BP-RELEASE-RECOVERY-001`): Suspension, emergency disable, manifest or key compromise, corrupt catalogue, partial deployment, migration failure, configuration drift, lost activation response and control-plane outage MUST each have a named detection signal, authority, bounded containment, reconciliation, rollback or forward-recovery decision, communication and immutable receipt; the emergency path MUST be narrower than ordinary promotion authority, MUST NOT enable new product operations, MUST expire or be reviewed under an approved policy and MUST be tested without destroying the only known-good trust root; a compromise or game-day exercise MUST prove detection, emergency suspension, least-privilege reconciliation, key and catalogue repair, known-good recovery, user and operator notice and restoration without enabling an unapproved operation, erasing business or audit history, or treating control-plane unavailability as a healthy profile. Proven by 3 acceptance criteria: `BP-RELEASE-AC-010`, `BP-BLUEPRINT-0336-R03-AC-001`, `BP-BLUEPRINT-0386-R02-AC-001`.
- **FR-008** (`BP-TARGET-PROFILE-PROPOSAL-001`): Engineering MUST be able to specify an approved country and cohort test target without a built artifact; such a proposal MUST NOT satisfy runtime release admission and MUST NOT be labelled enabled. Proven by 1 acceptance criterion: `BP-TARGET-PROFILE-PROPOSAL-AC-001`.

### Cross-cutting Requirements

- **FR-009**: A country profile MUST be a versioned record keyed by ISO 3166-1 alpha-2 code plus a profile version, listing institution types, locale and script, timezone and calendar policy, phone/address/name rule sets, currency set, device and network envelope, and the evidence references that support each; absent evidence keeps the dependent claim unavailable (BP-COUNTRY-PROFILE-EVIDENCE-001).
- **Evidence records (b0101, PROVISIONAL; refines FR-009).** What a profile version cites on the screen is picked from stored evidence records, never typed. A platform operator drafts a record with its title, source and source date (`POST platform/country-evidence-records`); another operator verifies it (`POST platform/country-evidence-records/:id/verification`, restating the content digest read); the drafter never does. A record's content never changes and no record is deleted. `GET platform/country-evidence-records` answers newest first, at most 100 a page. All three ask the platform publish duty with a second factor, read again once the write's lock is held. Publication as `EVIDENCED` is refused unless every cited reference is a verified record, and a proposal read by an operator names what is still missing (`publication_blockers`). A record holds no file: the verifier checks the named source outside the product.
- **FR-010** (`BP-COUNTRY-PROFILE-EVIDENCE-001`): A tenant MUST select one exact profile version through an authorized operation; selecting a country MUST NOT activate any operation, provider or language (named candidates are not defaults).
- **FR-011**: Money MUST always carry an explicit currency and exact decimals; a country default MAY assist entry only after user or profile confirmation and MUST NOT reinterpret stored values. Civil dates MUST remain school-local civil dates versus instants (BP-BLUEPRINT-0033).

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-COUNTRY-RESEARCH-001`, `BP-DEVICE-PERFORMANCE-EVIDENCE-001`, `BP-JOURNEY-RESEARCH-001`, `BP-LOCALE-CONTACT-001`, `BP-LOCALE-DEMOGRAPHICS-001`, `BP-LOCALE-NAMES-001`, `BP-TARGET-PROFILE-PROPOSAL-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-RELEASE-RECOVERY-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 supports exactly one country (the first school's) and English only; this feature supplies the profile mechanism and rule sets, and does not claim any other country, language or provider.
- The language catalogue in BLUEPRINT.md 12.3 (English, French, Swahili, Arabic, Hausa, Yoruba, Amharic) is a candidate list; each language stays unavailable until its profile and human review evidence are complete.
- The research and device-envelope records are version-controlled evidence documents reviewed by the owner; the product code validates their structure and refuses to cite incomplete evidence, but it does not produce the research.
- The existing `country_presets` table (ISO code, name, currency, timezone, education system, academic-year bounds, grading JSON) and the tenant localization endpoint are legacy inventory: useful seeds, but a preset is not an evidenced profile.
- The selected low-end Android device for measurement is bought per OWNER-UX-001-Q1 (at most 3 GB RAM) and its full specification is recorded with the results.
- Release recovery mechanics are shared with [Feature 15 — Durable Process](feature-15-durable-process.md) (`BP-RELEASE-ACTIVATION-001`); this feature owns only the recovery obligations listed under `BP-RELEASE-RECOVERY-001`.

## Edge Cases

- A phone number valid in Nigeria, Egypt or Ethiopia is entered at a school whose profile is Kenya: it is never rejected by a Kenyan pattern and never silently rewritten; it is accepted when it is valid for its own country. Whether a channel or provider can reach that number is a separate channel-eligibility decision (Feature 09), never a contact-validity rejection.
- A single-part name (no surname) is saved: valid; no "last name required" error.
- An Arabic or Ethiopic name is saved and exported: byte-identical round trip; sorting uses locale-aware collation only for display.
- Display formatting (spaces, dashes, +country code) differs between devices: the stored verified contact identity (E.164 or profile-defined canonical form) is unchanged.
- A form requires "gender: male/female": rejected at configuration time unless the school's approved purpose requires it; the allowed values are configurable, with "not recorded" always available where law permits.
- A research record states "rural, low-end Android, Swahili" for 6 participants: accepted as evidence only for that cohort; the validator refuses to attach it to a claim covering other countries.
- A profile expires or its signature is invalid on a device or at the server: no operation is executable; the portal shows the honest "service paused" state.
- A rollback to an older artifact whose profile schema is incompatible: refused; only a compatible artifact and profile pair is restored.
- Control-plane outage: the system does not treat "cannot reach the control plane" as healthy; new business effects are denied while narrow reconciliation of initiated effects proceeds.

## Success Criteria

- **SC-001**: For 100% of tested non-Kenyan valid contact fixtures (at least 10 countries' numbers and 10 non-Western address shapes), save and read-back are unchanged, and no hard-coded national regular expression exists outside a country rule set (static check).
- **SC-002**: Names fixtures (single-part, multi-part, Arabic, Ethiopic, long, with combining marks) round-trip byte-identically through API, database and export.
- **SC-003**: The research and proposal validators reject every deliberately weak fixture (persona-only, anecdote-only, vendor-blog-only, missing limitations, proposal labelled enabled) and accept the complete fixture.
- **SC-004**: Device-envelope measurements exist for the selected device and a Slow-4G-or-worse profile for each enabled critical journey before any budget is frozen.
- **SC-005**: Expired, missing, invalidly signed and rolled-back profile fixtures expose zero executable operations; two fresh-process runs agree.

- **SC-006**: All 12 acceptance criteria owned by the five graph tasks (see Test Coverage Map) are reachable from a passing executable anchor, and a mutation that removes the guarded predicate fails that anchor.

---

## Data Ownership & Isolation

Country profiles mix a platform-owned catalogue (no tenant data) with tenant selections (tenant data). The backend is `service_role` and bypasses RLS, so every tenant predicate is explicit.

| Rule | Requirement |
|------|-------------|
| **Platform catalogue** | `country_profile_versions` is a closed-catalogue control-plane class (no `tenant_id`): read-only to tenants; written only by the platform operator through a reviewed operation with server-derived scope (CLAUDE.md migrations rule). A null or forged tenant scope can never select an override. |
| **Tenant selection** | `tenant_country_profile_selections` carries `tenant_id` and `organization_id`; every read/write predicates both from the verified principal. |
| **Overrides** | A tenant override of a rule set is versioned, tenant-scoped data; updating it leaves the immutable platform catalogue unchanged (BP-TENANT-CONFIG-VERSION-AC-001). |
| **Authority** | Selecting or changing a profile needs capability `settings.country_profile.select` at the leaf; `ADMIN`/`PRINCIPAL` labels grant nothing by themselves; a delegate cannot select a profile broader than their own scope. |
| **Evidence records** | Research, journey and device-envelope records contain no personal data of participants beyond consent-safe, de-identified observations; they are repository artifacts, not tenant rows. |
| **Contact data** | Verified contact identity belongs to the owning principal/relationship; a locale rule set never grants or removes relationship authority. |
| **Denials** | Logged with operation id and scope class only. |

---

## Key Entities

- **CountryProfileVersion**: platform catalogue entry `{country_code, version, institution_types, locales, scripts, direction, timezone_policy, calendar_policy, phone_rules, address_rules, name_rules, label_sets, currencies, device_envelope_ref, evidence_refs, status}` where `status` is `PROPOSAL`, `EVIDENCED` (evidence complete for test use) or `RETIRED`; `ENABLED` is not a state of this entity (it belongs to the signed release profile, ADR-007).
- **TenantCountryProfileSelection**: the exact profile version a tenant/school uses, with effective time and the actor who selected it.
- **ResearchRecord**: dated evidence `{cohort, recruitment, setting, devices, languages, method, limitations, conflicts, approver}`.
- **JourneyStudy**: consent-safe observation set for a named journey with failures and the specification/AC changes it triggered.
- **DeviceEnvelope**: the selected low-end device and network profile, thresholds and measured results (versioned release evidence).
- **LocaleRuleSet**: phone, address, name and label rules for one profile version.
- **ContactIdentity**: canonical verified contact value (stored) distinct from its display rendering.
- **ProfileRecoveryExercise**: game-day record with detection, containment, repair, notice and restoration receipts.

---

## API Requirements

All operations are NestJS-only with class-validator DTOs and OpenAPI; lists are paginated (default 25, max 100); mutations require `Idempotency-Key`; `401` unauthenticated, `403` missing capability, `404` unknown profile or foreign scope, `409` stale base, `422` rule violation (reason enumerates the failing rule).

| Method | Path | DTO | Result | Authorization predicate |
|--------|------|-----|--------|--------------------------|
| `GET` | `/settings/country-profiles` | `PageQueryDto` | `200 Page<CountryProfileSummaryDto>` (status `EVIDENCED` only unless the caller is the operator) | authenticated; tenant-agnostic catalogue read |
| `GET` | `/settings/country-profiles/{code}/versions/{version}` | none | `200 CountryProfileVersionDto` | same |
| `GET` | `/settings/country-profile` | none | `200 TenantCountryProfileSelectionDto` | caller's tenant and school |
| `PUT` | `/settings/country-profile` | `SelectCountryProfileDto {country_code, version, base_version?, intent_id}` | `200` | `settings.country_profile.select`; profile must be `EVIDENCED` and permitted by the active release profile |
| `POST` | `/settings/locale/validate-contact` | `ValidateContactDto {kind, value, country_hint?}` | `200 {valid, canonical?, display?, reasons[]}` | authenticated; rules from the caller's selected profile |
| `POST` | `/settings/locale/validate-name` | `ValidateNameDto {value}` | `200 {valid, preserved:true, reasons[]}` | authenticated; never normalizes beyond a specified identifier contract |
| `PUT` | `/settings/locale/labels` | `UpdateLabelSetDto {label_set, values[], purpose_ref}` | `200` | `settings.labels.manage`; purpose required |
| `PUT` | `/platform/country-profiles/{code}` | `UpsertCountryProfileDto` | `200` | platform operator only; closed-catalogue class; evidence refs required |

The existing `PATCH /settings/tenants` (timezone, currency, free-form settings) keeps its caller-tenant-from-JWT rule, rejects an unvalidated IANA timezone or non-canonical currency, and MUST NOT accept country-specific regular expressions in free-form `settings`. Rate limits: validate endpoints 60/min per principal; select/update 10/min. No research, journey or device-envelope write endpoint exists: those are repository evidence records validated in CI (see Documentation).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal only for this feature (React 18 + MUI v7). Existing pages `CountryPresetPage`, `LocaleSettingsPage`, `CountriesManager`, `TranslationsManager` and `ValidationRulesPage` are brought into line; no native screen.

- **Country profile page**: shows the selected profile name, version, status chip (`EVIDENCED`; never "Enabled" - activation is a different concept), and a plain statement of what is and is not supported ("English only. Payments: manual cash and bank only"). States: loading (skeleton), empty ("No country profile selected"), error (retry), denied, offline ("Online required").
- **Locale settings**: timezone (IANA picker with search), currency (canonical code with confirmation before any default), calendar policy view; changing currency warns that existing values are not reinterpreted.
- **Validation rules page**: displays the profile's phone/address/name rules in plain language; no free-form regex editing for tenants.
- **Forms elsewhere** use the shared contact and name inputs: a single "full name" field with an optional "how should we call you" field; no required first/last; phone field accepts international format with a country-aware hint; address is free-text lines plus optional structured parts per profile.
- **Accessibility**: WCAG 2.2 AA; RTL mirroring tested for Arabic; Ethiopic and Arabic font coverage verified before a language is enabled; error text names the field and what to do.
- **Performance**: settings routes are code-split; no service worker (profile OWNER-UX-001-Q1); lists paginate at 25.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

New tables via `supabase/migrations/YYYYMMDDHHMMSS_*.sql` with RLS (`USING` and `WITH CHECK` written for non-bypass roles), indexes and a restore path; the legacy `country_presets` table stays as inventory (global, no `tenant_id`; it is read only for seeding a proposal and is never treated as an evidenced profile).

| Table | Key columns | Constraints |
|-------|-------------|-------------|
| `country_profile_versions` (platform catalogue, closed class `PLATFORM_CATALOGUE`) | `country_code char(2)`, `version int`, `status`, `rules jsonb` (validated extension: phone/address/name/label rules only), `evidence_refs`, `created_by_operator` | unique `(country_code, version)`; status check; immutable once `EVIDENCED` (new version for change); no tenant data |
| `tenant_country_profile_selections` | `id`, `tenant_id`, `organization_id`, `country_code`, `version`, `effective_from`, `selected_by`, `intent_id` | unique `(tenant_id, organization_id, effective_from)`; FK to catalogue; history retained |
| `tenant_label_sets` | `tenant_id`, `organization_id`, `label_set`, `values jsonb`, `purpose_ref`, `version` | purpose required; versioned |
| `contact_identities` (or existing contact columns) | canonical value, `kind`, verified_at | unique within the owning namespace; display never stored as identity |

Rule sets inside `rules jsonb` are an allowed versioned extension only because they carry a validator and migration cases (BP-JSON-EXTENSION-BOUNDARY-AC-001); amounts, status and authority are relational columns. Names are stored as entered in a single `full_name` text plus optional `display_name`; no `first_name`/`last_name` requirement. **Live-schema gap (verified 2026-10-09 in `backend/prisma/schema.prisma`):** `students`, `guardians`, `public_users` and `transport_drivers` declare `first_name` and `last_name` as required `VarChar(100)` (and `idx_students_search` indexes them), so a single-part name cannot be stored without inventing a surname and a long name over 100 characters is truncated or refused. The migration MUST be expand/contract: (1) add a nullable `full_name text` (no length cap below 1,000 characters, no ASCII folding) and make `last_name` nullable; (2) backfill `full_name` from the stored parts exactly as stored, never re-splitting or re-casing; (3) dual-write and switch reads and search to `full_name` with a locale-aware display collation; (4) contract only after the byte-identical round-trip fixtures pass on every model. Those four models sit outside this feature's declared write paths, so the migration is owned jointly with [Feature 24 — Locale Policy](feature-24-locale-policy.md) and the learner/guardian owners (see Dependencies, OPEN item O-11-1). Verify the column type (`@db.Date` versus `@db.Timestamptz`) on the correct Prisma model before any civil-date predicate.

---

## Security, Privacy & Offline

| Threat | Control |
|--------|---------|
| Hard-coded national pattern rejects valid users or silently rewrites data | Rules come only from the selected profile version; static check forbids national regexes outside rule sets; canonical value is stored verbatim. |
| Contact display change alters identity or authority | Identity stored canonical; display is derived; relationship authority is separate. |
| Label proxy for authorization or adverse decisions | Labels purpose-bound; no authorization or ranking code may read label values (static check). |
| Tenant overrides alter the platform catalogue | Immutable catalogue; override rows are tenant-scoped; null tenant scope cannot select an override. |
| Fake "enabled" claim from a proposal | `ENABLED` is not a catalogue state; UI says "evidenced"; release admission ignores proposals. |
| Profile signature/rollback attack | Anti-rollback and signed-profile checks per ADR-007; missing or invalid profile exposes no operation. |
| Evidence tampering | Evidence records are content-addressed and reviewed; digest change invalidates dependent claims. |

**PII classes**: contact identities (phone, address), names, demographic labels (special-category-adjacent). Research participants are de-identified in repository evidence.

**Audit events** (atomic with the write): `country_profile.selected`, `country_profile.version.published`, `locale.label_set.updated`, `contact.validation.rejected{rule}` (counts only, no values), `release.profile.recovery.exercised`.

**Offline**: online-only for the first profile; validation runs server-side and the client may duplicate rules for UX hints only, with the server authoritative. Native offline validation hints, if ever added, ship the same versioned rule set read-only and never decide acceptance. The recovery exercise itself is an operator procedure with no end-user offline portion.

---

## Non-Functional Requirements

Provisional targets, frozen from measurement on the selected low-end Android phone (OWNER-UX-001-Q1; at most 3 GB RAM; profile no better than Lighthouse "Slow 4G"); not waivers:

| Area | Requirement |
|------|-------------|
| Latency (p95) | validate-contact and validate-name <= 150 ms server time; select profile <= 400 ms; catalogue list <= 250 ms. |
| Payload and budget | a profile version payload <= 40 KB gzip; settings routes add <= 40 KB gzip over the shell; images and fonts bounded (only the fonts of enabled scripts are loaded). |
| Cold start and memory | measured per BP-DEVICE-PERFORMANCE-EVIDENCE-001 for startup, interaction, memory, storage, battery and sync; foreground recovery works with background work denied. |
| Scale | 54 country codes x up to 20 versions in the catalogue; tenant selections grow with tenants; rule evaluation is O(rules) and in-process cached per profile version. |
| Concurrency | concurrent profile selection for one school serializes on `(tenant_id, organization_id)`; loser gets `409`. |
| Availability, RPO/RTO | inherits OWNER-OPS-001: RTO 4 h and RPO 24 h are evidence-gated targets only, claimable only while the backup heartbeat is green (no more than 26 h since the last success) and a real-artifact restore receipt is no more than 35 days old; before that evidence exists no RPO/RTO statement is made to the school or in any document. Control-plane outage is never treated as healthy. |
| Localisation | UI English first; keys versioned; enabling a language needs complete critical journeys, reviewed recovery content, Arabic RTL mirroring, Arabic/Ethiopic/Latin fonts, plural/number/date tests, text scaling, screen-reader semantics and safe fallback; machine translation alone is not evidence. Calendars: school-local civil dates with DST/offset history; non-Gregorian calendars are policy data, not hard-coded. Currency: explicit code and exact decimals. |
| Accessibility | WCAG 2.2 AA. |
| Retention | profile versions and selections retained as history; evidence records retained with the digest chain. |

---

## Observability & Operations

- **Logs** (redacted): operation id, tenant, school, profile `{code, version}`, rule id that rejected (never the value), outcome.
- **Metrics**: `contact_validation_rejected_total{profile,rule}`, `profile_selection_total`, `profile_invalid_or_expired_total`, `profile_rollback_refused_total`, validate latency histograms, per-profile rejection rate (a spike for one country signals a wrong rule set).
- **Traces**: validate and select operations with a child span for rule-set load.
- **Alerts and SLO**: page on `profile_invalid_or_expired_total` > 0 in production (a profile outage denies operations); ticket when one profile's `contact_validation_rejected_total` rate over 24 h exceeds twice its trailing 7-day rate with at least 20 rejections (provisional threshold, recalibrated from staging measurement and recorded as profile evidence); the control-plane outage alert is not suppressed by a healthy-looking portal.
- **Audit**: events under Security; profile publication is operator-only and audited.
- **Runbook**: wrong rule set published (publish a new version, never edit); profile compromise game-day (BP-RELEASE-AC-010); suspend and restore; rollback refused.
- **Support tooling**: support sees profile code, version and rule id; never values.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation and recovery |
|---------|-----------|------------------------|------------------------------|
| Network loss while selecting a profile | timeout | "Not confirmed; retry sends the same request." | Same `intent_id` returns the stored selection. |
| Duplicate/concurrent selection | `409` on `(tenant, school)` | "Someone changed this; review." | Reload; history retained. |
| Invalid or stale rule set in cache | version mismatch | Validation falls back to server | Cache invalidated by profile version. |
| Profile missing, expired or invalidly signed | enforcer check | "Service paused for this school" (honest state) | No executable operation; restore a compatible signed version. |
| Rollback to incompatible artifact | compatibility check | Refused | Staged recovery restores only the intended artifact/profile pair. |
| Partial deployment / migration failure / configuration drift | deployment signals | Affected operations denied | Roll forward or back per decision; immutable receipt. |
| Key or catalogue compromise | detection signal | Emergency suspension | Least-privilege reconciliation, key/catalogue repair, known-good recovery; emergency path cannot enable new operations. |
| Lost activation response | no receipt | None | Reconcile to exactly the committed prior or new state without reapplying a transition. |
| Control-plane outage during an initiated payment | state check | New business effects denied | Narrowly authorized reconciliation resolves the existing payment. |

---

## Rollout, Migration & Feature Flags

- **Gating**: the catalogue and selection endpoints have no catalogue operation id until LB-09 assigns them; they are `NOT_LISTED` in the first artifact unless the profile build includes them. FIRST_SCHOOL_PORTAL_V1 needs exactly one country selected (a seed), English only. Any additional country or language requires its own `EVIDENCED` version and human review, then a profile increment with written owner receipt (LB-10-D10-8).
- **Migration order (expand/contract)**: (1) create catalogue and selection tables (expand); (2) seed one `PROPOSAL` version for the first school's country from `country_presets` and the owner's LB-04 facts; (3) migrate tenant localization settings to the selection record; (4) switch validators from hard-coded patterns to rule sets; (5) remove the national regexes (contract). Every step reversible; stored contact values are never rewritten.
- **Import**: existing contact values are kept verbatim; a re-validation report lists records that would now fail, with no automatic change.
- **Flag and kill switch**: profile selection and validation are behind the release profile; emergency disable follows `BP-RELEASE-RECOVERY-001` and cannot enable new operations.
- **Rollback**: redeploy the prior compatible artifact; tables are additive; selections persist.

---

## Dependencies, Risks & Open Questions

**Upstream/downstream**: [Feature 14](feature-14-domain-persistence.md) (civil dates, money, JSON extension boundary, tenant config versioning), [Feature 15](feature-15-durable-process.md) (activation state machine, audit atomicity), [Feature 24 — Locale Policy](feature-24-locale-policy.md) and [Feature 8 — Cohort Profiles](feature-08-cohort-profiles.md) (cohort and locale policy values), [Feature 36 — Tenancy Lifecycle](feature-36-tenancy-lifecycle.md) (country at provisioning); informs [Feature 40 — UX Accessibility](feature-40-ux-accessibility.md) and [Feature 41 — UX Journeys](feature-41-ux-journeys.md).

| Risk | Mitigation |
|------|------------|
| Overclaiming continental support | Status vocabulary excludes "enabled"; UI states supported scope; validators reject unsupported claims. |
| Unrepresentative research | Required cohort fields and limitations; contradictory evidence reopens specification. |
| Low-end device budget drift | Budgets frozen only from measurement on the selected device; re-measured per release. |
| Rule-set errors reject valid users | Per-country rejection-rate metric; versioned fix; stored values never rewritten. |
| Language activation without review | Language enablement gated on human review evidence. |

| Open question | Owner | Due |
|---------------|-------|-----|
| Which country is the first school's, and which phone/address conventions does it use? | Owner (LB-04-FACTS) | before profile approval |
| Exact low-end phone for measurement | Owner (OWNER-UX-001-Q1) | bought by 2026-11-06 |
| Whether the first school needs international guardian numbers | School via owner | with LB-07 policy |
| Counsel position on cross-border processing per country | Counsel (LB-08) | 2026-10-30 memo |
| O-11-1 OPEN: who owns the `first_name`/`last_name` to `full_name` expand/contract on `students`, `guardians`, `public_users` and `transport_drivers` (outside this feature's declared write paths)? Recommended default: Feature 24 owns the migration helper and each record owner adds its model under its own write paths; until it lands, `BP-LOCALE-NAMES-AC-001` cannot be claimed for those models and the single-part-name fixture stays red | Engineering lead with the graph maintainers | before D3 of Feature 24 |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **O-11-1** (DECIDED). Who owns the first_name/last_name to full_name expand/contract on students, guardians, public_users and transport_drivers (BP-LOCALE-NAMES; README structural item)? **Decided value:** Feature 24 owns the shared name-migration helper and the full_name contract (single field, UTF-8, NFC, no assumption of two parts); each record owner adds its model under its own write paths (students: 22, guardians: 21, public_users: 21, transport_drivers: 38), as expand (add full_name, dual-write), backfill, dual-read, then contract (drop NOT NULL VarChar(100) on first_name/last_name) in a later release with zero readers. Until a model lands, BP-LOCALE-NAMES-AC-001 cannot be claimed for it and the single-part-name fixture stays red.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **LB-04-FACTS** (OWNER-ONLY). Which real school pilots first and in which country (11, 28 Q1, 29 Q1, 62 Q2, 74, 49 Q2, 24)? **Decided value:** Owner-only fact: name the school's country by 2026-10-16 and its legal identity by 2026-10-23. Everything else (timezone, currency, language, jurisdiction, regulator) derives from it or comes from the principal. Until then no production cohort, and LB-07, LB-08, LB-29 and the cohort fields cannot finish. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-11-3** (DECIDED). Does the first school need international guardian numbers? **Decided value:** No in release 1 (no guardian data is collected). Phone validation uses the country rule set when a guardian profile exists.
- **OWNER-ARTIFACT-001-MIGRATIONS** (DECIDED). Feature 35 reconciles OWNER-ARTIFACT-001 ('ordered forward-only migrations applied before deploy') with BP-RELEASE-COEXISTENCE-001's 'reversible until the contract step' expand/backfill/contract discipline. Is the reconciliation accepted? **Decided value:** Accepted with this exact meaning. Every migration is an ordered, forward-only file in supabase/migrations/, applied before the deploy that needs it; production never runs down-migrations. 'Reversible' means each expand and backfill step stays backward-compatible with the previous application release, so rolling the application back needs no schema rollback, and any correction is a new forward migration. The contract step (strict constraints, column or table removal, for example O-11-1 and DC-3) is the declared point of no return. It runs only after a source scan shows zero readers and the old client has retired, is rehearsed on a restored copy, and after it only forward recovery applies.
- **OWNER-UX-001-DEVICE** (OWNER-ONLY). Which named low-end Android phone (11, 40 Q1, 41 b, 69). **Decided value:** Owner purchase: a new Android phone sold in the school's country, at most 3 GB RAM, bought by 2026-11-06 (provisional by 2026-10-30), with full specification recorded with the LB-24 results; if the principal names staff phones, the lowest-spec of the top three. Stays open, owner-only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Test pyramid for this feature. Every acceptance criterion has at least one executable anchor (see Test Coverage Map and `features/anchors/BPA-COUNTRY-PROFILES.json`); an anchor is re-pointed to an existing test only when that test is shown to prove the criterion.

| Layer | What is proven here | Where | Canonical check |
|-------|--------------------|-------|-----------------|
| Unit | D2 helpers: research-record, journey-study, target-profile-proposal and device-envelope validators; profile-version schema and rule-set parser; contact and name validators with the multi-country fixtures; DTO specs for select/validate/label bodies. | D2 policy-helper spec; DTO specs; pure helpers | `pnpm --filter backend test -- <file>` |
| Integration (real PostgreSQL) | Real-PostgreSQL cases: closed-catalogue table has no tenant data and is immutable once `EVIDENCED`; unique `(tenant, school, effective_from)`; tenant override leaves catalogue rows unchanged; null tenant scope cannot select an override; byte-identical name round-trip through API and database; RLS under a non-bypass role. | D3 service specs plus the Docker-backed canonical run | `node scripts/canonical-backend-verification.mjs run` |
| Contract (OpenAPI / generated clients) | Every new or changed operation appears in `backend/openapi.json`; the TypeScript and Dart projections regenerate with no unexplained diff; a DTO change without regeneration fails. | `backend/openapi.json`, `packages/shared`, `packages/dart-sdk` | `npm run swagger:export` and the `openapi-freshness` CI gate |
| End-to-end (Playwright) | Playwright (Chromium) in staging for the single enabled country: locale settings change with confirmation, international phone saved, single-part name saved, "service paused" state for an invalid profile. Additional countries add their own specs when evidenced. | `apps/portal/e2e` (only when the operation is enabled in a profile) | `pnpm --filter @brightpath/portal exec playwright test --project=chromium <spec>` |
| Device (Flutter integration) | Not applicable in the first profile (no native screen). The BP-DEVICE-PERFORMANCE-EVIDENCE-001 measurement is a manual physical-device protocol on the selected phone, recorded as versioned evidence; if a native profile is later enabled, a Flutter integration test replays the same journeys. | `apps/flutter/integration_test` | `cd apps/flutter && flutter test integration_test` |
| Load / performance | k6 on validate endpoints (150 ms p95 target); device-envelope protocol for startup, interaction, memory, storage, battery and sync under a Slow-4G-or-worse profile; thresholds frozen by LB-24. | k6 scripts under `k6/` or `load-tests/` | `k6 run <script>`; thresholds frozen from LB-24 measurement |
| Security (authz, IDOR, isolation negatives) | Forged tenant scope on selection; tenant override cannot alter the catalogue; label values unreachable from authorization code (static); expired/invalid/rolled-back profile exposes no operation; log scan shows no contact or name values. | D5 acceptance spec plus D3/D4 negative cases | canonical backend run; pentest profile on a non-production target only |

**Coverage and mutation expectations**

- Mutation targets: reinstate a Kenya-shaped regex; force first/last split; normalize names beyond an identifier contract; allow ENABLED as a catalogue status; let a tenant override mutate the catalogue; accept a vendor-blog-only research record. Each must fail a named anchor.
- Coverage: touched files meet 99/99/99/81 with each validator branch covered.
- Every authorization predicate (tenant, school, resource, relationship, capability) has a negative test that fails when the predicate is removed; a superset test never clears an adverse module on its own.
- Every status-code and error-code branch named in API Requirements has a test; error codes are registered in `ErrorCode` before use.

**Gates that must pass before the feature is reported done**

1. `docker info` shows a live daemon (a dead daemon makes the backend run exit 0 with an empty log); then `node scripts/canonical-backend-verification.mjs run` followed immediately by `... check`. Coverage gate 99/99/99/81 (lines/statements/functions/branches).
2. `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only, so unit tests do not catch deploy-build type errors) and the structural gates (god-file caps: service <= 200 lines, controller <= 150, portal src <= 300, Flutter lib <= 200).
3. OpenAPI freshness: `cd backend && npm run swagger:export`, then regenerate the TypeScript and Dart projections through the pinned scripts and review the whole diff (CI gate `openapi-freshness`).
4. Semgrep invariants ratchet: `bash scripts/semgrep-invariants-ratchet.sh` (finding count may not exceed `.semgrep-baseline`).
5. Portal (when a portal file changes): `pnpm --filter @brightpath/portal test` and the type check of every touched portal file.
6. Specification contract: `python3 -B features/check_specs.py <repo-root> BPA-COUNTRY-PROFILES` exits 0.
7. Mutation proof recorded per guard (revert the guard, watch the anchor fail, restore, watch it pass) and the round entry in `scripts/masterpiece/state.json` carries the `spec_clauses` the feature satisfies.

---

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-----------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| Select country profile | Forged tenant in body: tenant from JWT only | Selecting an unevidenced version: status check | Admin denies change: audit with intent id | Rule-set leak: public catalogue only | Select flood: 10/min | Label holder selects broadly: capability + leaf scope |
| Validate contact / name | n/a (authenticated) | Value rewriting: stored verbatim | Rejection disputes: rule id logged, no value | Value in logs: redaction | Validation flood: 60/min | n/a |
| Publish catalogue version (operator) | Operator impersonation: operator-only auth + MFA (LB-06-F08) | Editing an evidenced version: immutable, new version | Disputed publication: audit | Evidence refs leak: ids only | n/a | Tenant publishes platform data: closed-catalogue guard |
| Profile recovery / rollback | Fake signer: signature verification | Rollback to old artifact: anti-rollback | Unreceipted transition: atomic receipt | Key exposure: custody classes | Control-plane outage: denies effects, not healthy | Emergency path enables operations: narrower authority, cannot enable |

**OWASP mapping**

- ASVS V5 validation (V5.1 input validation, V5.2 sanitization; no business logic from client patterns), V4 access control, V14 configuration (profiles), V8 data protection.
- API Top 10 2023: API1 BOLA, API3 property-level authorization (mass assignment of `status` rejected), API8 security misconfiguration (profile/rollback), API9 improper inventory management.

**SAST / DAST / Semgrep**

- Semgrep: add a rule against regex literals matching national phone patterns outside rule sets and against first/last-name required validators (ratcheted).
- Pentest profile on a non-production target covers tenant-scope forgery on selection and catalogue write.

**Secrets, dependencies and release integrity**

- No secret in code, tests, fixtures, logs or OpenAPI examples; test identities are isolated fixtures (INV-SEC rules). Keys and tokens live only in the matching secret store and rotate on the OPS-KEYS-001 cadence; this feature adds no new secret class unless stated in the feature-specific bullets above.
- No new runtime dependency is expected. If one is proposed it needs a recorded licence check, maintenance status, CVE review against the CVE policy, an exact pinned lockfile entry, and an SBOM line (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`); the portal uses MUI only (no Tailwind), and no WebView or desktop Flutter target is added.
- SBOM and signed release: the change ships inside the exact artifact set bound by the release manifest (ADR-007); it adds no unsigned artifact, and a disabled operation is absent from the artifact (LB-06-F15).
- Least privilege: backend `service_role` is used only through tenant/school/resource-scoped queries; any new database role or grant is listed in the migration and reviewed; browser code receives no provider token (ADR-005).

---

## Code Quality & Consistency

**Layering**: controller (thin; DTO validation by class-validator, capability guard, idempotency interceptor, throttler) -> service (business rules, explicit tenant+school+resource predicates, transaction) -> helper (pure or query helpers, uncapped files named `*-helper.ts` / `*.helper.ts` / `*-guard.ts`). Errors are thrown as `DomainException` with a registered `ErrorCode` (DOMAIN.CATEGORY.SPECIFIC) and rendered through the shared exception filter; no ad-hoc error shapes.

**Reuse (do not re-implement)**

- `settings.service.ts`, `settings-system.service.ts`, `dto/update-tenant-localization.dto.ts`, `common/decorators/is-iana-timezone.decorator.ts`, `common/canonical-currency.decorator.ts`, `common/tenant-timezone.util.ts`, `common/utc-calendar-day.ts`.
- `organization/organization-init.service.ts` (country_presets lookup during provisioning) as the seed path.
- Portal `CountryPresetPage`, `LocaleSettingsPage`, `CountriesManager`, `TranslationsManager`, `ValidationRulesPage`, shared `PageHeader` and `ErrorState`.
- `common/errors`, `common/interceptors/idempotency.interceptor.ts`, `common/guards/app-throttler.guard.ts`, `common/guards/release-admission.guard.ts`.

**Conventions**

- Names follow the sibling modules; files stay under the god-file caps (extract rather than grow); generated files (`apps/portal/src/integrations/supabase/*`, `supabase/config.toml`, generated OpenAPI clients) are never hand-edited.
- Migrations: `YYYYMMDDHHMMSS_description.sql`, RLS on, `tenant_id` on tenant-scoped tables; no schema change outside `supabase/migrations/`.
- Web uses MUI v7 with `sx` or `styled()` only; Flutter (if ever added) uses Material 3/Cupertino; no cross-surface code sharing beyond generated contracts.
- `settings.service.ts` and `settings-system.service.ts` are large: put profile selection and locale validation into new `*-helper.ts` / `*.helper.ts` files rather than growing them (service cap 200, portal src cap 300).

**Consistency with sibling features**

- Civil-date, money and JSON-extension rules come from [Feature 14 — Domain Persistence](feature-14-domain-persistence.md).
- Recovery vocabulary comes from [Feature 15 — Durable Process](feature-15-durable-process.md).
- Locale policy values are owned by [Feature 24 — Locale Policy](feature-24-locale-policy.md); this feature provides the profile container.

---

## UX Content, Design System & Accessibility

Country and locale screens are used once at setup and rarely afterwards; the highest-value UX is that valid local data is never rejected and that the product is honest about what is and is not supported in this country.

**Design system and information architecture**

- Navigation: Settings > Country and locale; no separate "countries manager" for tenants - the platform catalogue editor is operator-only.
- Components: MUI `Autocomplete` for timezone, `Select` for profile version, `Alert` for support statements, `Chip` for status; shared theme tokens; RTL via MUI `direction` and `stylis-plugin-rtl` only when an RTL language is enabled.
- Patterns: confirm dialog restates that existing values are not reinterpreted when currency changes.

**Copy and microcopy** (plain language; every error says what happened and what to do next; never blames the user)

| Situation | Copy |
|-----------|------|
| Phone not accepted | "We could not read this phone number. Enter it with its country code (for example `{profile_example}`) or as a local number. Nothing was changed." The example is rendered from the selected profile's phone rule set; no national format (for example a Kenyan `+254` pattern) is hard-coded in copy, which would contradict FR-004. |
| Name field help | "Enter the full name as it is written. If there is only one name, that is fine." |
| Profile status | "Country profile: evidenced for testing. English only. This does not mean other features are switched on." |
| Service paused | "This service is paused for your school. Your records are safe. Please try again later or contact support." |
| Offline | "You are offline. Nothing was saved." |
| Label purpose required | "Say why this information is needed. If there is no reason, leave it out." |

**Localisation, responsive and low-bandwidth**

- English is the only enabled UI language in the first profile (OWNER-UX-001); strings live in translation keys so that additional locales (including right-to-left Arabic with mirrored layout, Ethiopic and Latin font coverage, plural/number/date formats) are added only with human review (BLUEPRINT.md 12.3). Text expansion of 40% must not clip.
- Responsive from a 360 px phone width to desktop; route-level code splitting; no image or font beyond the shell; list views paginate at 25; the service worker is off for the first profile so no content is cached on the device.

**WCAG 2.2 AA verification** (how each is tested)

| Check | How |
|-------|-----|
| Keyboard operability and visible focus | Vitest + Testing Library keyboard walk; Playwright tab order when e2e exists |
| Screen reader names, roles, live regions | axe checks in Vitest; manual NVDA and TalkBack pass on the main flow |
| Contrast and non-color meaning | token contrast table check; status always has text or icon |
| Touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception) | component spec assertion; manual check on the selected low-end Android phone |
| Text scaling to 200% and reflow at 320 px | Playwright viewport tests |
| Error identification and recovery | scenario tests assert message text and focus placement |

---

## Compliance & Data Governance

- **Data classes and minimisation**: contact identities, names, demographic and family labels (special-category-adjacent), country profile selection. Labels are collected only with a recorded purpose; research evidence is de-identified.
- **Lawful basis and consent**: school as controller under the LB-08 legal matrix; consent for demographic labels follows the school's policy and counsel; no default basis is invented.
- **Retention and deletion**: contact and label data follow the school's retention schedule; profile versions and selections are retained as history; evidence records retained with digest chain.
- **Subject access and export**: names and contacts are returned verbatim in access requests; display formatting never alters the exported canonical value.
- **Cross-border transfer**: country profile does not move data; hosting region and transfer analysis remain LB-08 deliverables; no model provider receives contact values.
- **Processor obligations**: Supabase and Vercel under the data-processing addendum.
- **Audit trail**: events under Security; profile publication by the operator is audited and reviewed.
- **Links**: LB-08, LB-08-SUBPROCESSORS, LB-04-FACTS, OWNER-UX-001-Q1, LB-10-D10-6.

---

## Documentation & Support

Updated in the same change set (a feature is not done while any item is stale):

- `docs/architecture/MULTI_TENANCY.md`: catalogue versus tenant selection classes.
- `docs/architecture/ROUTE_CLASSIFICATION.md`: settings routes.
- `docs/L10N_COVERAGE.md`: per-language status (candidate, reviewed, enabled).
- `docs/admin-guide.md`: country and locale setup guide in plain language.
- Research/evidence template under `docs/product/` describing required cohort fields and limitations.
- `docs/incident-response.md`: profile compromise and rollback runbook (BP-RELEASE-AC-010 game-day).
- `backend/openapi.json` and the Swagger summaries/descriptions for every operation; error codes listed per operation.
- Release notes entry that states the profile status truthfully (disabled/absent versus enabled) and never claims capability the profile does not enable.

---

## Blueprint Reconciliation

BLUEPRINT.md 12.1 distinguishes an owner-approved *target-profile proposal* from a *release profile*: the former needs no built artifact and enables nothing; "release profile" is reserved for the signed activation decision. 12.2 requires retained, dated evidence; 12.3 forbids Kenya-style numbers as global regexes and hard-coded first/last/ASCII/binary assumptions; 12.4 requires the selected low-end device envelope; 14.2 describes the proposed publication and release envelope. PRODUCT_SPEC converts these into eight requirement rows under `BP-COUNTRY-PROFILE-EVIDENCE-001`.

### BLUEPRINT.md spans behind this feature

| Candidate | Requirements | BLUEPRINT.md lines and heading | Reviewed outcome |
|-----------|--------------|--------------------------------|------------------|
| `BP-CAND-0335` | `BP-TARGET-PROFILE-PROPOSAL-001` | L2590-2597 (12.1 Proposed versioned profile model) | Target-profile design proposals do not require nonexistent release artifacts. |
| `BP-CAND-0336` | `BP-RELEASE-RECOVERY-001` | L2598-2605 (12.1 Proposed versioned profile model) | Profile activation rejects missing, stale or rollback-invalid authority. |
| `BP-CAND-0337` | `BP-COUNTRY-RESEARCH-001` | L2608-2614 (12.2 Research and evidence) | Country assumptions remain falsifiable until representative evidence exists. |
| `BP-CAND-0338` | `BP-JOURNEY-RESEARCH-001` | L2615-2621 (12.2 Research and evidence); L2807-2810 (13.1 Evidence before interface) | Product research tests comprehensible and recoverable real workflows. |
| `BP-CAND-0339` | `BP-LOCALE-NAMES-001` | L2624-2628 (12.3 Localization and cultural fit) | Canonical names preserve culturally varied Unicode representation. |
| `BP-CAND-0340` | `BP-LOCALE-CONTACT-001` | L2629-2630 (12.3 Localization and cultural fit) | Phone and address rules are selected by exact country profile. |
| `BP-CAND-0341` | `BP-LOCALE-DEMOGRAPHICS-001` | L2641-2644 (12.3 Localization and cultural fit) | Sensitive demographic labels are configurable and purpose-minimized. |
| `BP-CAND-0342` | `BP-DEVICE-PERFORMANCE-EVIDENCE-001` | L2667-2671 (12.4 Constrained-device and connectivity envelope) | Performance budgets come from the actual cohort operating envelope. |
| `BP-CAND-0374` | `BP-LOCALE-CONTACT-001`, `BP-LOCALE-NAMES-001` | L2966-2970 (13.8 Localization, typography and content) | Localized content preserves varied identities and verified emergency facts. |
| `BP-CAND-0386` | `BP-RELEASE-RECOVERY-001` | L3083-3089 (14.2 Proposed publication and release envelope (ADR-007 not accepted)) | Deny contradictory operation metadata while preserving only explicit reconciliation for initiated effects. |

### Contradictions and their resolution

| # | BLUEPRINT.md / prototype says | PRODUCT_SPEC / owner decision / profile says | Resolution |
|---|-------------------------------|-----------------------------------------------|------------|
| C1 | BLUEPRINT.md 12.3 lists a planned language catalogue (English, French, Swahili, Arabic, Hausa, Yoruba, Amharic). | CLAUDE.md rule 7 and FIRST_SCHOOL_PORTAL_V1 section 7: English only; named languages are candidates, not availability claims. | Resolved: catalogue entries stay `PROPOSAL`; only English is enabled; each other language needs human review evidence. |
| C2 | Prototype `country_presets` holds ISO code, currency, timezone and a grading JSON as if a country preset were sufficient. | `BP-COUNTRY-PROFILE-EVIDENCE-001`: country support is an evidenced profile, not a default. | Resolved: presets seed a `PROPOSAL`; the evidenced profile is a new versioned entity. |
| C3 | Prototype tenant localization (`PATCH /settings/tenants`) accepts a free-form `settings` object that can carry any rule. | BP-JSON-EXTENSION-BOUNDARY-AC-001 and BP-TENANT-CONFIG-VERSION-AC-001. | Resolved: free-form `settings` may not carry locale rules; rule sets are versioned catalogue data. |
| C4 | BLUEPRINT.md 14.2 describes a publication and release envelope as proposed (ADR-007 not accepted). | `BP-RELEASE-RECOVERY-001` requires named recovery authorities and receipts. | OPEN: owner decisions LB-10-D10-6 (emergency disable and recovery authority, break-glass rollback floor) and LB-10-ACCEPT (ADR-007 acceptance). This spec implements only the non-activating obligations. |
| C5 | BLUEPRINT.md 12.4 requires physical-device tests under controlled network, power and storage pressure "rather than a dated device-name or '3G' label alone" and sets no numeric budget. | The feature template's Non-Functional section asks for 3G-class budgets, while OWNER-UX-001-Q1 fixes a no-better-than-Lighthouse-"Slow 4G" profile and "No numeric performance budget is set now". | Resolved: targets are provisional and frozen only from measurement on the selected device; a labelled network class alone is not evidence (12.4). |
| C6 | Several shipped forms may require first and last name and validate phone numbers with Kenya-shaped patterns. | `BP-LOCALE-NAMES-AC-001`, `BP-LOCALE-CONTACT-AC-001`. | Resolved by this spec and sibling [Feature 24 — Locale Policy](feature-24-locale-policy.md); inventory of offending forms is a D3/D4 task before the contract migration step. |
| C7 | The declared D3 to D5 write paths list only existing `backend/src/settings` and `institution` files and specs (plus the new D2/D5 specs and `LocaleSettingsPage.test.tsx`); none lists `supabase/migrations`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/*`, and the research, journey and device-envelope validators are D2 helper functions with no declared repository-evidence directory, yet this spec requires catalogue and selection tables and repository evidence records. | The task catalogue is the graph's authority; D1 cannot rewrite it. | OPEN: write-path reconciliation by the engineering lead (same mechanism as [Feature 15](feature-15-durable-process.md) C1). Until then the D3 anchors for `BP-COUNTRY-RESEARCH-AC-001`, `BP-JOURNEY-RESEARCH-AC-001`, `BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001` and `BP-TARGET-PROFILE-PROPOSAL-AC-001` sit in settings service specs and prove only that the settings service refuses to cite or select an unevidenced profile; the validator itself is proven by the D2 helper anchor, and measured device results are release evidence (LB-24), not a unit test. |

---

## Acceptance Criteria (Gherkin)

**Background** (applies to every scenario below)

*   **Given** tenant A with a standalone school S1 using country profile version P1, and tenant B with a group root and two sibling leaf schools using profile version P2, exist for isolation tests (ADR-006)
*   **And** a school administrator, a platform operator, a researcher with repository access, and a principal without settings capability are authenticated or present as appropriate
*   **And** a fixture set of valid contacts and names from at least ten countries and scripts, and a fixture set of deliberately weak research records, is available
*   **And** every protected mutation writes its audit fact in the same transaction

### US-11.1 — Keep country and journey assumptions falsifiable

#### Scenario: BP-COUNTRY-RESEARCH-AC-001: A generated persona, one urban anecdote or vendor blog cannot close
*   **Covers:** `BP-COUNTRY-RESEARCH-001` / `BP-COUNTRY-RESEARCH-AC-001`
*   **Given** a requirement claims need across countries and a research record is offered as its evidence
*   **When** the research validator evaluates a record citing only a generated persona, one urban anecdote or a vendor blog, and then a record that states recruitment, setting, device, language and limitations for a named cohort
*   **Then** a generated persona, one urban anecdote or vendor blog cannot close a requirement claiming continental need
*   **And** research records recruitment, setting, device, language and limitations for its actual cohort

#### Scenario: BP-JOURNEY-RESEARCH-AC-001: A teacher/guardian/learner/admin journey study records consent-safe
*   **Covers:** `BP-JOURNEY-RESEARCH-001` / `BP-JOURNEY-RESEARCH-AC-001`
*   **Given** a journey study of teacher, guardian, learner and administrator workflows has observations and failures
*   **When** the study is recorded with consent-safe observations and failures, and an observation then contradicts the reviewed specification before any UI behaviour is changed
*   **Then** a teacher/guardian/learner/admin journey study records consent-safe observations and failures
*   **And** contradictory evidence changes reviewed specification and AC before UI behavior changes

#### Scenario: BP-TARGET-PROFILE-PROPOSAL-AC-001: Engineering can specify an approved country/cohort test target
*   **Covers:** `BP-TARGET-PROFILE-PROPOSAL-001` / `BP-TARGET-PROFILE-PROPOSAL-AC-001`
*   **Given** engineering needs to design and test a country and cohort target before any release artifact exists
*   **When** engineering registers a country and cohort test-target proposal with no built artifact, and the proposal is then submitted for runtime release admission and marked enabled
*   **Then** engineering can specify an approved country/cohort test target without a built artifact
*   **And** that proposal cannot satisfy runtime release admission or be labelled enabled

#### Scenario: BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001: Startup, interaction, memory, storage, battery and sync
*   **Covers:** `BP-DEVICE-PERFORMANCE-EVIDENCE-001` / `BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001`
*   **Given** a low-end Android phone and a constrained network profile are selected for the cohort
*   **When** startup, interaction, memory, storage, battery and sync are measured on the selected device under the constrained network with bounded images, and the run is repeated with background work denied
*   **Then** startup, interaction, memory, storage, battery and sync are measured on the selected obtainable low-end device/network
*   **And** images remain bounded and foreground recovery works with background work denied

---

### US-11.2 — Select contact, name and label rules by exact country profile

#### Scenario: BP-LOCALE-CONTACT-AC-001: A non-Kenyan valid phone/address is not rejected by a Kenyan regex
*   **Covers:** `BP-LOCALE-CONTACT-001` / `BP-LOCALE-CONTACT-AC-001`
*   **Given** school S1 uses a country profile whose phone and address rules differ from Kenya's
*   **When** a valid non-Kenyan phone number and address are entered, and the same contact is then displayed with different formatting on a second device
*   **Then** a non-Kenyan valid phone/address is not rejected by a Kenyan regex
*   **And** display formatting cannot change the stored verified contact identity or relationship authority

#### Scenario: BP-LOCALE-CONTACT-AC-002: Single-part names, non-Western addresses and configurable family
*   **Covers:** `BP-LOCALE-CONTACT-001` / `BP-LOCALE-CONTACT-AC-002`
*   **Given** school S1 uses a country profile whose phone and address rules differ from Kenya's
*   **When** a single-part name, a non-Western address and a configurable family label are saved, an invalid value is rejected, and an emergency message is rendered
*   **Then** single-part names, non-Western addresses and configurable family labels remain valid
*   **And** plain-language errors avoid blame and emergency text cannot insert unsupported safety facts

#### Scenario: BP-LOCALE-NAMES-AC-001: Single-part, multi-part, Arabic and Ethiopic names round-trip
*   **Covers:** `BP-LOCALE-NAMES-001` / `BP-LOCALE-NAMES-AC-001`
*   **Given** a user enters a single-part, an Arabic and an Ethiopic name
*   **When** single-part, multi-part, Arabic and Ethiopic names are saved and read back through the API, the database and an export, beside an identifier that has a specified normalization contract
*   **Then** single-part, multi-part, Arabic and Ethiopic names round-trip without forced first/last split or ASCII loss
*   **And** only identifiers with a specified normalization contract are normalized

#### Scenario: BP-LOCALE-NAMES-AC-002: Single-part names, non-Western addresses and configurable family
*   **Covers:** `BP-LOCALE-NAMES-001` / `BP-LOCALE-NAMES-AC-002`
*   **Given** a user enters a single-part, an Arabic and an Ethiopic name
*   **When** single-part names, non-Western addresses and configurable family labels are saved, an invalid value is rejected, and an emergency message is rendered
*   **Then** single-part names, non-Western addresses and configurable family labels remain valid
*   **And** plain-language errors avoid blame and emergency text cannot insert unsupported safety facts

#### Scenario: BP-LOCALE-DEMOGRAPHICS-AC-001: A workflow cannot demand binary family, religion, gender
*   **Covers:** `BP-LOCALE-DEMOGRAPHICS-001` / `BP-LOCALE-DEMOGRAPHICS-AC-001`
*   **Given** a workflow proposes to require a family, religion, gender or disability label
*   **When** a form configuration requires a binary gender, religion, disability or family label without an approved purpose, and an authorization or ranking path then reads a configured label value
*   **Then** a workflow cannot demand binary family, religion, gender or disability labels without its approved purpose
*   **And** configurable labels never become authorization or adverse-decision proxies

---

### US-11.3 — Recover a country profile activation safely

#### Scenario: BP-RELEASE-AC-010: A compromise/game-day exercise proves detection, emergency
*   **Covers:** `BP-RELEASE-RECOVERY-001` / `BP-RELEASE-AC-010`
*   **Given** a release profile is active and one of the listed failures or compromises is introduced
*   **When** a compromise or game-day exercise introduces each listed failure in turn: suspension, emergency disable, manifest or key compromise, corrupt catalogue, partial deployment, migration failure, configuration drift, lost activation response and control-plane outage
*   **Then** a compromise/game-day exercise proves detection, emergency suspension, least-privilege reconciliation, key/catalogue repair, known-good recovery, user/operator notice and restoration without enabling an unapproved operation, erasing business/audit history or treating control-plane unavailability as a healthy profile

#### Scenario: BP-BLUEPRINT-0336-R03-AC-001: Missing/expired/invalidly signed profile and rollback attempts
*   **Covers:** `BP-RELEASE-RECOVERY-001` / `BP-BLUEPRINT-0336-R03-AC-001` (owner BP-RELEASE-RECOVERY-001)
*   **Given** the Background holds and the outcome owned by `BP-RELEASE-RECOVERY-001` is in scope: suspension, emergency disable, manifest/key compromise, corrupt catalogue, partial deployment, migration failure, configuration drift, lost activation response and control-plane outage each have a named detection signal, authority, bounded containment, reconciliation, rollback/forward-recovery decision, user/support communication and immutable receipt
*   **When** a missing, an expired and an invalidly signed profile and a rollback attempt are each presented, and a staged recovery is then run
*   **Then** missing/expired/invalidly signed profile and rollback attempts expose no executable operation
*   **And** a staged recovery restores only the intended compatible artifact/profile combination

#### Scenario: BP-BLUEPRINT-0386-R02-AC-001: Remove operation metadata and revoke a profile during an initiated
*   **Covers:** `BP-RELEASE-RECOVERY-001` / `BP-BLUEPRINT-0386-R02-AC-001` (owner BP-RELEASE-RECOVERY-001)
*   **Given** the Background holds and the outcome owned by `BP-RELEASE-RECOVERY-001` is in scope: suspension, emergency disable, manifest/key compromise, corrupt catalogue, partial deployment, migration failure, configuration drift, lost activation response and control-plane outage each have a named detection signal, authority, bounded containment, reconciliation, rollback/forward-recovery decision, user/support communication and immutable receipt
*   **When** the verification step is performed: Remove operation metadata and revoke a profile during an initiated payment
*   **Then** deny new business effects while a narrowly authorized reconciliation can resolve that existing payment

---

## Test Coverage Map

One row per ac_map entry of every graph task (12 entries x 5 tasks = 60 rows). Anchors are the machine-readable copy in `features/anchors/BPA-COUNTRY-PROFILES.json`. D1 rows are proven by the requirement-trace of this specification; D2 to D5 rows name the Jest or Vitest case that the owning task authors in its declared file. Each name is a target title: the case is added to the existing declared spec (or to a listed new file) and was not matched against titles already in the live repository, so placement in a prototype spec is not evidence that the prototype satisfies the criterion; if the owning task finds an existing test that already proves the criterion it re-titles or re-points to it. New files: `backend/src/common/graph-country-profiles-policy-helper.spec.ts`, `apps/portal/src/pages/settings/LocaleSettingsPage.test.tsx`, `backend/src/common/graph-country-profiles-acceptance.spec.ts`. A `VITEST-CASE` anchor (D4) proves only the visible projection of its criterion (what the screen shows, hides, disables and denies); the server-side clauses of the same criterion are proven by that criterion's D3 and D5 `JEST-CASE` anchors, and the criterion is VERIFIED only when all of its anchors pass.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| BP-COUNTRY-RESEARCH-AC-001: A generated persona, one urban anecdote or vendor blog cannot close | PRODUCT-D1-BPA-COUNTRY-PROFILES | `BP-COUNTRY-RESEARCH-001` | `BP-COUNTRY-RESEARCH-AC-001` | `SPEC-CASE requirement-trace` |
| BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001: Startup, interaction, memory, storage, battery and sync | PRODUCT-D1-BPA-COUNTRY-PROFILES | `BP-DEVICE-PERFORMANCE-EVIDENCE-001` | `BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-JOURNEY-RESEARCH-AC-001: A teacher/guardian/learner/admin journey study records consent-safe | PRODUCT-D1-BPA-COUNTRY-PROFILES | `BP-JOURNEY-RESEARCH-001` | `BP-JOURNEY-RESEARCH-AC-001` | `SPEC-CASE requirement-trace` |
| BP-LOCALE-CONTACT-AC-001: A non-Kenyan valid phone/address is not rejected by a Kenyan regex | PRODUCT-D1-BPA-COUNTRY-PROFILES | `BP-LOCALE-CONTACT-001` | `BP-LOCALE-CONTACT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-LOCALE-CONTACT-AC-002: Single-part names, non-Western addresses and configurable family | PRODUCT-D1-BPA-COUNTRY-PROFILES | `BP-LOCALE-CONTACT-001` | `BP-LOCALE-CONTACT-AC-002` | `SPEC-CASE requirement-trace` |
| BP-LOCALE-DEMOGRAPHICS-AC-001: A workflow cannot demand binary family, religion, gender | PRODUCT-D1-BPA-COUNTRY-PROFILES | `BP-LOCALE-DEMOGRAPHICS-001` | `BP-LOCALE-DEMOGRAPHICS-AC-001` | `SPEC-CASE requirement-trace` |
| BP-LOCALE-NAMES-AC-001: Single-part, multi-part, Arabic and Ethiopic names round-trip | PRODUCT-D1-BPA-COUNTRY-PROFILES | `BP-LOCALE-NAMES-001` | `BP-LOCALE-NAMES-AC-001` | `SPEC-CASE requirement-trace` |
| BP-LOCALE-NAMES-AC-002: Single-part names, non-Western addresses and configurable family | PRODUCT-D1-BPA-COUNTRY-PROFILES | `BP-LOCALE-NAMES-001` | `BP-LOCALE-NAMES-AC-002` | `SPEC-CASE requirement-trace` |
| BP-RELEASE-AC-010: A compromise/game-day exercise proves detection, emergency | PRODUCT-D1-BPA-COUNTRY-PROFILES | `BP-RELEASE-RECOVERY-001` | `BP-RELEASE-AC-010` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0336-R03-AC-001: Missing/expired/invalidly signed profile and rollback attempts | PRODUCT-D1-BPA-COUNTRY-PROFILES | `BP-RELEASE-RECOVERY-001` | `BP-BLUEPRINT-0336-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0386-R02-AC-001: Remove operation metadata and revoke a profile during an initiated | PRODUCT-D1-BPA-COUNTRY-PROFILES | `BP-RELEASE-RECOVERY-001` | `BP-BLUEPRINT-0386-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-TARGET-PROFILE-PROPOSAL-AC-001: Engineering can specify an approved country/cohort test target | PRODUCT-D1-BPA-COUNTRY-PROFILES | `BP-TARGET-PROFILE-PROPOSAL-001` | `BP-TARGET-PROFILE-PROPOSAL-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COUNTRY-RESEARCH-AC-001: A generated persona, one urban anecdote or vendor blog cannot close | PRODUCT-D2-BPA-COUNTRY-PROFILES | `BP-COUNTRY-RESEARCH-001` | `BP-COUNTRY-RESEARCH-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-policy-helper.spec.ts::graph country profiles policy helper BP-COUNTRY-RESEARCH-AC-001: A generated persona, one urban anecdote or vendor blog cannot close` |
| BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001: Startup, interaction, memory, storage, battery and sync | PRODUCT-D2-BPA-COUNTRY-PROFILES | `BP-DEVICE-PERFORMANCE-EVIDENCE-001` | `BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-policy-helper.spec.ts::graph country profiles policy helper BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001: Startup, interaction, memory, storage, battery and sync` |
| BP-JOURNEY-RESEARCH-AC-001: A teacher/guardian/learner/admin journey study records consent-safe | PRODUCT-D2-BPA-COUNTRY-PROFILES | `BP-JOURNEY-RESEARCH-001` | `BP-JOURNEY-RESEARCH-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-policy-helper.spec.ts::graph country profiles policy helper BP-JOURNEY-RESEARCH-AC-001: A teacher/guardian/learner/admin journey study records consent-safe` |
| BP-LOCALE-CONTACT-AC-001: A non-Kenyan valid phone/address is not rejected by a Kenyan regex | PRODUCT-D2-BPA-COUNTRY-PROFILES | `BP-LOCALE-CONTACT-001` | `BP-LOCALE-CONTACT-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-policy-helper.spec.ts::graph country profiles policy helper BP-LOCALE-CONTACT-AC-001: A non-Kenyan valid phone/address is not rejected by a Kenyan regex` |
| BP-LOCALE-CONTACT-AC-002: Single-part names, non-Western addresses and configurable family | PRODUCT-D2-BPA-COUNTRY-PROFILES | `BP-LOCALE-CONTACT-001` | `BP-LOCALE-CONTACT-AC-002` | `JEST-CASE backend/src/common/graph-country-profiles-policy-helper.spec.ts::graph country profiles policy helper BP-LOCALE-CONTACT-AC-002: Single-part names, non-Western addresses and configurable family` |
| BP-LOCALE-DEMOGRAPHICS-AC-001: A workflow cannot demand binary family, religion, gender | PRODUCT-D2-BPA-COUNTRY-PROFILES | `BP-LOCALE-DEMOGRAPHICS-001` | `BP-LOCALE-DEMOGRAPHICS-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-policy-helper.spec.ts::graph country profiles policy helper BP-LOCALE-DEMOGRAPHICS-AC-001: A workflow cannot demand binary family, religion, gender` |
| BP-LOCALE-NAMES-AC-001: Single-part, multi-part, Arabic and Ethiopic names round-trip | PRODUCT-D2-BPA-COUNTRY-PROFILES | `BP-LOCALE-NAMES-001` | `BP-LOCALE-NAMES-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-policy-helper.spec.ts::graph country profiles policy helper BP-LOCALE-NAMES-AC-001: Single-part, multi-part, Arabic and Ethiopic names round-trip` |
| BP-LOCALE-NAMES-AC-002: Single-part names, non-Western addresses and configurable family | PRODUCT-D2-BPA-COUNTRY-PROFILES | `BP-LOCALE-NAMES-001` | `BP-LOCALE-NAMES-AC-002` | `JEST-CASE backend/src/common/graph-country-profiles-policy-helper.spec.ts::graph country profiles policy helper BP-LOCALE-NAMES-AC-002: Single-part names, non-Western addresses and configurable family` |
| BP-RELEASE-AC-010: A compromise/game-day exercise proves detection, emergency | PRODUCT-D2-BPA-COUNTRY-PROFILES | `BP-RELEASE-RECOVERY-001` | `BP-RELEASE-AC-010` | `JEST-CASE backend/src/common/graph-country-profiles-policy-helper.spec.ts::graph country profiles policy helper BP-RELEASE-AC-010: A compromise/game-day exercise proves detection, emergency` |
| BP-BLUEPRINT-0336-R03-AC-001: Missing/expired/invalidly signed profile and rollback attempts | PRODUCT-D2-BPA-COUNTRY-PROFILES | `BP-RELEASE-RECOVERY-001` | `BP-BLUEPRINT-0336-R03-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-policy-helper.spec.ts::graph country profiles policy helper BP-BLUEPRINT-0336-R03-AC-001: Missing/expired/invalidly signed profile and rollback attempts` |
| BP-BLUEPRINT-0386-R02-AC-001: Remove operation metadata and revoke a profile during an initiated | PRODUCT-D2-BPA-COUNTRY-PROFILES | `BP-RELEASE-RECOVERY-001` | `BP-BLUEPRINT-0386-R02-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-policy-helper.spec.ts::graph country profiles policy helper BP-BLUEPRINT-0386-R02-AC-001: Remove operation metadata and revoke a profile during an initiated` |
| BP-TARGET-PROFILE-PROPOSAL-AC-001: Engineering can specify an approved country/cohort test target | PRODUCT-D2-BPA-COUNTRY-PROFILES | `BP-TARGET-PROFILE-PROPOSAL-001` | `BP-TARGET-PROFILE-PROPOSAL-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-policy-helper.spec.ts::graph country profiles policy helper BP-TARGET-PROFILE-PROPOSAL-AC-001: Engineering can specify an approved country/cohort test target` |
| BP-COUNTRY-RESEARCH-AC-001: A generated persona, one urban anecdote or vendor blog cannot close | PRODUCT-D3-BPA-COUNTRY-PROFILES | `BP-COUNTRY-RESEARCH-001` | `BP-COUNTRY-RESEARCH-AC-001` | `JEST-CASE backend/src/settings/settings.service.spec.ts::country profiles server primitives BP-COUNTRY-RESEARCH-AC-001: A generated persona, one urban anecdote or vendor blog cannot close` |
| BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001: Startup, interaction, memory, storage, battery and sync | PRODUCT-D3-BPA-COUNTRY-PROFILES | `BP-DEVICE-PERFORMANCE-EVIDENCE-001` | `BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001` | `JEST-CASE backend/src/settings/settings-system.service.spec.ts::country profiles server primitives BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001: Startup, interaction, memory, storage, battery and sync` |
| BP-JOURNEY-RESEARCH-AC-001: A teacher/guardian/learner/admin journey study records consent-safe | PRODUCT-D3-BPA-COUNTRY-PROFILES | `BP-JOURNEY-RESEARCH-001` | `BP-JOURNEY-RESEARCH-AC-001` | `JEST-CASE backend/src/settings/settings.service.spec.ts::country profiles server primitives BP-JOURNEY-RESEARCH-AC-001: A teacher/guardian/learner/admin journey study records consent-safe` |
| BP-LOCALE-CONTACT-AC-001: A non-Kenyan valid phone/address is not rejected by a Kenyan regex | PRODUCT-D3-BPA-COUNTRY-PROFILES | `BP-LOCALE-CONTACT-001` | `BP-LOCALE-CONTACT-AC-001` | `JEST-CASE backend/src/settings/dto/update-tenant-localization.dto.spec.ts::country profiles server primitives BP-LOCALE-CONTACT-AC-001: A non-Kenyan valid phone/address is not rejected by a Kenyan regex` |
| BP-LOCALE-CONTACT-AC-002: Single-part names, non-Western addresses and configurable family | PRODUCT-D3-BPA-COUNTRY-PROFILES | `BP-LOCALE-CONTACT-001` | `BP-LOCALE-CONTACT-AC-002` | `JEST-CASE backend/src/settings/dto/update-tenant-localization.dto.spec.ts::country profiles server primitives BP-LOCALE-CONTACT-AC-002: Single-part names, non-Western addresses and configurable family` |
| BP-LOCALE-DEMOGRAPHICS-AC-001: A workflow cannot demand binary family, religion, gender | PRODUCT-D3-BPA-COUNTRY-PROFILES | `BP-LOCALE-DEMOGRAPHICS-001` | `BP-LOCALE-DEMOGRAPHICS-AC-001` | `JEST-CASE backend/src/settings/settings-data-privacy.service.spec.ts::country profiles server primitives BP-LOCALE-DEMOGRAPHICS-AC-001: A workflow cannot demand binary family, religion, gender` |
| BP-LOCALE-NAMES-AC-001: Single-part, multi-part, Arabic and Ethiopic names round-trip | PRODUCT-D3-BPA-COUNTRY-PROFILES | `BP-LOCALE-NAMES-001` | `BP-LOCALE-NAMES-AC-001` | `JEST-CASE backend/src/institution/institution.service.spec.ts::country profiles server primitives BP-LOCALE-NAMES-AC-001: Single-part, multi-part, Arabic and Ethiopic names round-trip` |
| BP-LOCALE-NAMES-AC-002: Single-part names, non-Western addresses and configurable family | PRODUCT-D3-BPA-COUNTRY-PROFILES | `BP-LOCALE-NAMES-001` | `BP-LOCALE-NAMES-AC-002` | `JEST-CASE backend/src/institution/institution.service.spec.ts::country profiles server primitives BP-LOCALE-NAMES-AC-002: Single-part names, non-Western addresses and configurable family` |
| BP-RELEASE-AC-010: A compromise/game-day exercise proves detection, emergency | PRODUCT-D3-BPA-COUNTRY-PROFILES | `BP-RELEASE-RECOVERY-001` | `BP-RELEASE-AC-010` | `JEST-CASE backend/src/settings/settings-system.service.spec.ts::country profiles server primitives BP-RELEASE-AC-010: A compromise/game-day exercise proves detection, emergency` |
| BP-BLUEPRINT-0336-R03-AC-001: Missing/expired/invalidly signed profile and rollback attempts | PRODUCT-D3-BPA-COUNTRY-PROFILES | `BP-RELEASE-RECOVERY-001` | `BP-BLUEPRINT-0336-R03-AC-001` | `JEST-CASE backend/src/settings/settings-system.service.spec.ts::country profiles server primitives BP-BLUEPRINT-0336-R03-AC-001: Missing/expired/invalidly signed profile and rollback attempts` |
| BP-BLUEPRINT-0386-R02-AC-001: Remove operation metadata and revoke a profile during an initiated | PRODUCT-D3-BPA-COUNTRY-PROFILES | `BP-RELEASE-RECOVERY-001` | `BP-BLUEPRINT-0386-R02-AC-001` | `JEST-CASE backend/src/settings/settings-system.service.spec.ts::country profiles server primitives BP-BLUEPRINT-0386-R02-AC-001: Remove operation metadata and revoke a profile during an initiated` |
| BP-TARGET-PROFILE-PROPOSAL-AC-001: Engineering can specify an approved country/cohort test target | PRODUCT-D3-BPA-COUNTRY-PROFILES | `BP-TARGET-PROFILE-PROPOSAL-001` | `BP-TARGET-PROFILE-PROPOSAL-AC-001` | `JEST-CASE backend/src/settings/settings.service.spec.ts::country profiles server primitives BP-TARGET-PROFILE-PROPOSAL-AC-001: Engineering can specify an approved country/cohort test target` |
| BP-COUNTRY-RESEARCH-AC-001: A generated persona, one urban anecdote or vendor blog cannot close | PRODUCT-D4-BPA-COUNTRY-PROFILES | `BP-COUNTRY-RESEARCH-001` | `BP-COUNTRY-RESEARCH-AC-001` | `JEST-CASE backend/src/settings/settings.controller.spec.ts::country profiles joined journey BP-COUNTRY-RESEARCH-AC-001: A generated persona, one urban anecdote or vendor blog cannot close` |
| BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001: Startup, interaction, memory, storage, battery and sync | PRODUCT-D4-BPA-COUNTRY-PROFILES | `BP-DEVICE-PERFORMANCE-EVIDENCE-001` | `BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001` | `JEST-CASE backend/src/settings/settings.controller.spec.ts::country profiles joined journey BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001: Startup, interaction, memory, storage, battery and sync` |
| BP-JOURNEY-RESEARCH-AC-001: A teacher/guardian/learner/admin journey study records consent-safe | PRODUCT-D4-BPA-COUNTRY-PROFILES | `BP-JOURNEY-RESEARCH-001` | `BP-JOURNEY-RESEARCH-AC-001` | `JEST-CASE backend/src/settings/settings.controller.spec.ts::country profiles joined journey BP-JOURNEY-RESEARCH-AC-001: A teacher/guardian/learner/admin journey study records consent-safe` |
| BP-LOCALE-CONTACT-AC-001: A non-Kenyan valid phone/address is not rejected by a Kenyan regex | PRODUCT-D4-BPA-COUNTRY-PROFILES | `BP-LOCALE-CONTACT-001` | `BP-LOCALE-CONTACT-AC-001` | `VITEST-CASE apps/portal/src/pages/settings/LocaleSettingsPage.test.tsx::LocaleSettingsPage country profile journey BP-LOCALE-CONTACT-AC-001: A non-Kenyan valid phone/address is not rejected by a Kenyan regex` |
| BP-LOCALE-CONTACT-AC-002: Single-part names, non-Western addresses and configurable family | PRODUCT-D4-BPA-COUNTRY-PROFILES | `BP-LOCALE-CONTACT-001` | `BP-LOCALE-CONTACT-AC-002` | `VITEST-CASE apps/portal/src/pages/settings/LocaleSettingsPage.test.tsx::LocaleSettingsPage country profile journey BP-LOCALE-CONTACT-AC-002: Single-part names, non-Western addresses and configurable family` |
| BP-LOCALE-DEMOGRAPHICS-AC-001: A workflow cannot demand binary family, religion, gender | PRODUCT-D4-BPA-COUNTRY-PROFILES | `BP-LOCALE-DEMOGRAPHICS-001` | `BP-LOCALE-DEMOGRAPHICS-AC-001` | `VITEST-CASE apps/portal/src/pages/settings/LocaleSettingsPage.test.tsx::LocaleSettingsPage country profile journey BP-LOCALE-DEMOGRAPHICS-AC-001: A workflow cannot demand binary family, religion, gender` |
| BP-LOCALE-NAMES-AC-001: Single-part, multi-part, Arabic and Ethiopic names round-trip | PRODUCT-D4-BPA-COUNTRY-PROFILES | `BP-LOCALE-NAMES-001` | `BP-LOCALE-NAMES-AC-001` | `VITEST-CASE apps/portal/src/pages/settings/LocaleSettingsPage.test.tsx::LocaleSettingsPage country profile journey BP-LOCALE-NAMES-AC-001: Single-part, multi-part, Arabic and Ethiopic names round-trip` |
| BP-LOCALE-NAMES-AC-002: Single-part names, non-Western addresses and configurable family | PRODUCT-D4-BPA-COUNTRY-PROFILES | `BP-LOCALE-NAMES-001` | `BP-LOCALE-NAMES-AC-002` | `VITEST-CASE apps/portal/src/pages/settings/LocaleSettingsPage.test.tsx::LocaleSettingsPage country profile journey BP-LOCALE-NAMES-AC-002: Single-part names, non-Western addresses and configurable family` |
| BP-RELEASE-AC-010: A compromise/game-day exercise proves detection, emergency | PRODUCT-D4-BPA-COUNTRY-PROFILES | `BP-RELEASE-RECOVERY-001` | `BP-RELEASE-AC-010` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::country profiles joined journey BP-RELEASE-AC-010: A compromise/game-day exercise proves detection, emergency` |
| BP-BLUEPRINT-0336-R03-AC-001: Missing/expired/invalidly signed profile and rollback attempts | PRODUCT-D4-BPA-COUNTRY-PROFILES | `BP-RELEASE-RECOVERY-001` | `BP-BLUEPRINT-0336-R03-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::country profiles joined journey BP-BLUEPRINT-0336-R03-AC-001: Missing/expired/invalidly signed profile and rollback attempts` |
| BP-BLUEPRINT-0386-R02-AC-001: Remove operation metadata and revoke a profile during an initiated | PRODUCT-D4-BPA-COUNTRY-PROFILES | `BP-RELEASE-RECOVERY-001` | `BP-BLUEPRINT-0386-R02-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::country profiles joined journey BP-BLUEPRINT-0386-R02-AC-001: Remove operation metadata and revoke a profile during an initiated` |
| BP-TARGET-PROFILE-PROPOSAL-AC-001: Engineering can specify an approved country/cohort test target | PRODUCT-D4-BPA-COUNTRY-PROFILES | `BP-TARGET-PROFILE-PROPOSAL-001` | `BP-TARGET-PROFILE-PROPOSAL-AC-001` | `VITEST-CASE apps/portal/src/pages/settings/LocaleSettingsPage.test.tsx::LocaleSettingsPage country profile journey BP-TARGET-PROFILE-PROPOSAL-AC-001: Engineering can specify an approved country/cohort test target` |
| BP-COUNTRY-RESEARCH-AC-001: A generated persona, one urban anecdote or vendor blog cannot close | PRODUCT-D5-BPA-COUNTRY-PROFILES | `BP-COUNTRY-RESEARCH-001` | `BP-COUNTRY-RESEARCH-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-acceptance.spec.ts::country profiles acceptance BP-COUNTRY-RESEARCH-AC-001: A generated persona, one urban anecdote or vendor blog cannot close` |
| BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001: Startup, interaction, memory, storage, battery and sync | PRODUCT-D5-BPA-COUNTRY-PROFILES | `BP-DEVICE-PERFORMANCE-EVIDENCE-001` | `BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-acceptance.spec.ts::country profiles acceptance BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001: Startup, interaction, memory, storage, battery and sync` |
| BP-JOURNEY-RESEARCH-AC-001: A teacher/guardian/learner/admin journey study records consent-safe | PRODUCT-D5-BPA-COUNTRY-PROFILES | `BP-JOURNEY-RESEARCH-001` | `BP-JOURNEY-RESEARCH-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-acceptance.spec.ts::country profiles acceptance BP-JOURNEY-RESEARCH-AC-001: A teacher/guardian/learner/admin journey study records consent-safe` |
| BP-LOCALE-CONTACT-AC-001: A non-Kenyan valid phone/address is not rejected by a Kenyan regex | PRODUCT-D5-BPA-COUNTRY-PROFILES | `BP-LOCALE-CONTACT-001` | `BP-LOCALE-CONTACT-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-acceptance.spec.ts::country profiles acceptance BP-LOCALE-CONTACT-AC-001: A non-Kenyan valid phone/address is not rejected by a Kenyan regex` |
| BP-LOCALE-CONTACT-AC-002: Single-part names, non-Western addresses and configurable family | PRODUCT-D5-BPA-COUNTRY-PROFILES | `BP-LOCALE-CONTACT-001` | `BP-LOCALE-CONTACT-AC-002` | `JEST-CASE backend/src/common/graph-country-profiles-acceptance.spec.ts::country profiles acceptance BP-LOCALE-CONTACT-AC-002: Single-part names, non-Western addresses and configurable family` |
| BP-LOCALE-DEMOGRAPHICS-AC-001: A workflow cannot demand binary family, religion, gender | PRODUCT-D5-BPA-COUNTRY-PROFILES | `BP-LOCALE-DEMOGRAPHICS-001` | `BP-LOCALE-DEMOGRAPHICS-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-acceptance.spec.ts::country profiles acceptance BP-LOCALE-DEMOGRAPHICS-AC-001: A workflow cannot demand binary family, religion, gender` |
| BP-LOCALE-NAMES-AC-001: Single-part, multi-part, Arabic and Ethiopic names round-trip | PRODUCT-D5-BPA-COUNTRY-PROFILES | `BP-LOCALE-NAMES-001` | `BP-LOCALE-NAMES-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-acceptance.spec.ts::country profiles acceptance BP-LOCALE-NAMES-AC-001: Single-part, multi-part, Arabic and Ethiopic names round-trip` |
| BP-LOCALE-NAMES-AC-002: Single-part names, non-Western addresses and configurable family | PRODUCT-D5-BPA-COUNTRY-PROFILES | `BP-LOCALE-NAMES-001` | `BP-LOCALE-NAMES-AC-002` | `JEST-CASE backend/src/common/graph-country-profiles-acceptance.spec.ts::country profiles acceptance BP-LOCALE-NAMES-AC-002: Single-part names, non-Western addresses and configurable family` |
| BP-RELEASE-AC-010: A compromise/game-day exercise proves detection, emergency | PRODUCT-D5-BPA-COUNTRY-PROFILES | `BP-RELEASE-RECOVERY-001` | `BP-RELEASE-AC-010` | `JEST-CASE backend/src/common/graph-country-profiles-acceptance.spec.ts::country profiles acceptance BP-RELEASE-AC-010: A compromise/game-day exercise proves detection, emergency` |
| BP-BLUEPRINT-0336-R03-AC-001: Missing/expired/invalidly signed profile and rollback attempts | PRODUCT-D5-BPA-COUNTRY-PROFILES | `BP-RELEASE-RECOVERY-001` | `BP-BLUEPRINT-0336-R03-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-acceptance.spec.ts::country profiles acceptance BP-BLUEPRINT-0336-R03-AC-001: Missing/expired/invalidly signed profile and rollback attempts` |
| BP-BLUEPRINT-0386-R02-AC-001: Remove operation metadata and revoke a profile during an initiated | PRODUCT-D5-BPA-COUNTRY-PROFILES | `BP-RELEASE-RECOVERY-001` | `BP-BLUEPRINT-0386-R02-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-acceptance.spec.ts::country profiles acceptance BP-BLUEPRINT-0386-R02-AC-001: Remove operation metadata and revoke a profile during an initiated` |
| BP-TARGET-PROFILE-PROPOSAL-AC-001: Engineering can specify an approved country/cohort test target | PRODUCT-D5-BPA-COUNTRY-PROFILES | `BP-TARGET-PROFILE-PROPOSAL-001` | `BP-TARGET-PROFILE-PROPOSAL-AC-001` | `JEST-CASE backend/src/common/graph-country-profiles-acceptance.spec.ts::country profiles acceptance BP-TARGET-PROFILE-PROPOSAL-AC-001: Engineering can specify an approved country/cohort test target` |

---

## Agent implementation request

Copy when asking Cursor or Claude Code to implement this feature (`@` this file):

```text
Implement Feature 11 from @features/feature-11-country-profiles.md on branch `feature/11-country-profiles`.

Graph tasks in order: PRODUCT-D2-BPA-COUNTRY-PROFILES (non-activating helpers: research/proposal/device-envelope record validators and profile-version schema), D3 (catalogue, selection, locale validators in backend/src/settings and institution), D4 (joined portal settings journeys), D5 (acceptance, fixtures and mutation proofs). Author or re-point each anchor of @features/anchors/BPA-COUNTRY-PROFILES.json in its declared file; new files are listed in the Test Coverage Map.
Layer order: migrations (catalogue is a closed class without tenant_id; selections have tenant_id + organization_id; RLS on) -> Prisma -> DTOs with class-validator and Swagger -> services -> controllers -> swagger export -> generated clients -> portal (MUI) -> tests.
Remove national regexes only in the contract step; never rewrite stored contact values. A proposal must never be labelled enabled. Respect god-file caps. Run the canonical backend verification and prove each guard by mutation. Do not implement behavior not in this spec.
```

**Reference updates for this feature:** `docs/architecture/MULTI_TENANCY.md`, `docs/architecture/ROUTE_CLASSIFICATION.md`, `backend/openapi.json`, `docs/L10N_COVERAGE.md`.

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-COUNTRY-PROFILES.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-COUNTRY-PROFILES`: `backend/src/settings/country-profiles.controller.ts`, `backend/src/settings/country-profiles.helper.ts`, `backend/src/settings/dto/country-profiles.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] no hard-coded national phone or address pattern remains outside a versioned rule set (static check)
- [ ] research, journey, proposal and device-envelope validators reject every weak fixture and accept the complete fixture
- [ ] the selected low-end device specification and measurement method are recorded as versioned evidence
- [ ] profile recovery exercise evidence (detection, suspension, repair, restoration) exists for the staging environment
- [ ] the OPEN write-path reconciliation recorded in Blueprint Reconciliation (C7) is closed by the engineering lead before D3 starts, or the affected anchors stay labelled as placement in declared files

---

## Out of Scope

- Locale policy values (languages, calendars, number formats) themselves: [Feature 24 — Locale Policy](feature-24-locale-policy.md).
- Cohort and institution-type profiles: [Feature 8 — Cohort Profiles](feature-08-cohort-profiles.md) and [Feature 62 — Institution Model](feature-62-institution-model.md).
- Operation catalogue, signed manifest, activation state machine and anti-rollback mechanics: [Feature 15 — Durable Process](feature-15-durable-process.md).
- Payment and messaging providers per country (independent provider operations): [Feature 75 — Provider money, messages, identity](feature-75-provider-money-messages-identity.md).
- Accessibility and UX journey standards: [Feature 40 — UX Accessibility](feature-40-ux-accessibility.md) and [Feature 41 — UX Journeys](feature-41-ux-journeys.md).
- Native (Flutter) locale handling and offline validation hints.
- Production research fieldwork itself (an owner activity; this feature validates the records).

---

## Release Status

| Row | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|-----|----------------------------------|-------|
| `BP-COUNTRY-PROFILE-EVIDENCE-001` (parent) | Cited by profile section 1 (the named school's country only); register class `FULL_SCOPE_PROPOSAL_UNAPPROVED`, not enabled | Section 7 separately fixes English only, one measured low-end device, WCAG 2.2 AA. |
| Child controls `BP-COUNTRY-RESEARCH-001`, `BP-JOURNEY-RESEARCH-001`, `BP-TARGET-PROFILE-PROPOSAL-001`, `BP-DEVICE-PERFORMANCE-EVIDENCE-001`, `BP-LOCALE-CONTACT-001`, `BP-LOCALE-NAMES-001`, `BP-LOCALE-DEMOGRAPHICS-001` | Full-scope proposal controls (`FULL_SCOPE_PROPOSAL_UNAPPROVED`); not in list A, B or C and not named in the profile's referenced-controls list; nothing is enabled | Their evidence is research records, CI validators and device measurements; they claim no country, language or provider. |
| `BP-RELEASE-RECOVERY-001` | Control prerequisite referenced by the profile (one of the `BP-RELEASE-*` controls; register class `PILOT_TEMPLATE_UNAPPROVED`), never enabled | Emergency disable and recovery authority wait on LB-10-D10-6 and ADR-007 acceptance. |
| Additional countries and languages | **Disabled and absent** | Each needs an `EVIDENCED` version, human language review and a profile increment with owner receipt. |
| Waiting on owner decisions | LB-04-FACTS (first school and country), OWNER-UX-001-Q1 (device purchase), LB-08 (jurisdiction), LB-10-ACCEPT | |
| Post-launch | Country-by-country profile increments | Native and offline locale behavior are separate later rows. |

**Activation blockers from the register (generated).** 8 of the 8 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature: **only for the scope the release profile enables**; every other row ends at `VERIFIED` or `FIXED-NOT-LIVE` with a named owner action, and nothing below manufactures approval, deployment or production evidence.

### 1. Specification integrity

**Evidence that this spec is the correct, current, complete-enough expression of the intended outcome** (read on 2026-10-09 from the working copy):

- Owner decisions LB-04 (one standalone school, staff-only), OWNER-UX-001-Q1 (English, Chrome/Edge, one named low-end Android, Slow 4G floor, no numeric budget), LB-08 (counsel and jurisdiction), LB-10-D10-6 and LB-10-ACCEPT (recovery authority, ADR-007) were read.
- PRODUCT_SPEC rows `BP-COUNTRY-RESEARCH-001`, `BP-JOURNEY-RESEARCH-001`, `BP-TARGET-PROFILE-PROPOSAL-001`, `BP-DEVICE-PERFORMANCE-EVIDENCE-001`, `BP-LOCALE-CONTACT-001`, `BP-LOCALE-NAMES-001`, `BP-LOCALE-DEMOGRAPHICS-001`, `BP-RELEASE-RECOVERY-001` and the FIRST_SCHOOL_PORTAL_V1 sections 1, 6 and 7 were read.
- BLUEPRINT.md 12.1 to 12.4, 13.1, 13.8 and 14.2 (lines 2590 to 2671, 2807, 2966, 3083) and the reconciled candidates BP-CAND-0335 to 0342, 0374 and 0386 were read.
- Observed implementation: `country_presets` model, `PATCH /settings/tenants` localization DTO, `organization-init.service.ts`, and the portal settings pages (`CountryPresetPage`, `LocaleSettingsPage`, `CountriesManager`, `ValidationRulesPage`) were inspected as inventory.
- Trace completeness: 8 PRODUCT_SPEC requirements, 12 acceptance criteria and 10 reviewed Blueprint candidates are all reachable from a story, a functional requirement, a Gherkin scenario and five anchor rows (the checker `features/check_specs.py` verifies ids, anchors and write-path membership).
- Status honesty: `canonical_blueprint_admission` is false for every requirement decision and `independent_review` is null in `BLUEPRINT_RECONCILIATION.json`, so this spec is `Draft`; it does not approve the requirements it traces.

**Falsifiers** (evidence that would prove this specification wrong, each with the action it triggers)

- If the first school's real phone, address or name conventions are rejected by the profile rule set in the study, the rule set (not the data) is wrong.
- If the measured low-end device cannot meet a provisional target on a critical journey, the target or the journey design changes before activation.
- If journey research shows administrators do not understand the "evidenced" status wording, the copy and the status vocabulary change before UI work is accepted.
- If counsel finds the planned hosting region unlawful for the jurisdiction, the profile's provider and region fields change and activation waits.
- Any contradiction row marked OPEN in Blueprint Reconciliation that is resolved against this text returns the work to the earliest affected phase (specification) before any anchor is made green.

### 2. Implementation conformance

Requirement to recovery chain (decision ids from `BLUEPRINT_REQUIREMENT_DECISIONS.json`; signals and recovery controls from the source scenarios in `PRODUCT_DEVELOPMENT_PLAN.md`):

| Requirement | ACs | Decision | Implementation boundary (D3/D4) | Independent evidence (D5 anchor file) | Production signal | Recovery control |
|-------------|-----|----------|----------------------------------|----------------------------------------|-------------------|------------------|
| `BP-COUNTRY-RESEARCH-001` | 1 | `DECISION::BP-COUNTRY-RESEARCH-001` | `backend/src/settings/settings.service.ts` | `backend/src/common/graph-country-profiles-acceptance.spec.ts` | Flag unsupported evidence generalization | Reopen the affected requirement and schedule representative evidence collection |
| `BP-DEVICE-PERFORMANCE-EVIDENCE-001` | 1 | `DECISION::BP-DEVICE-PERFORMANCE-EVIDENCE-001` | `backend/src/settings/settings-system.service.ts` | `backend/src/common/graph-country-profiles-acceptance.spec.ts` | Track budget violations and unusable recovery | Reduce admitted payload/feature envelope through reviewed changes and retest |
| `BP-JOURNEY-RESEARCH-001` | 1 | `DECISION::BP-JOURNEY-RESEARCH-001` | `backend/src/settings/settings.service.ts` | `backend/src/common/graph-country-profiles-acceptance.spec.ts` | Track unresolved usability hypotheses | Repair the specification and invalidate dependent design evidence |
| `BP-LOCALE-CONTACT-001` | 2 | `DECISION::BP-LOCALE-CONTACT-001` | `backend/src/settings/dto/update-tenant-localization.dto.ts` | `backend/src/common/graph-country-profiles-acceptance.spec.ts` | Observe profile/parser mismatches; Observe lossy identity rendering and unsupported text claims | Retain entered input and require correct profile/verification rather than coercion; Restore canonical data and correct the reviewed content |
| `BP-LOCALE-DEMOGRAPHICS-001` | 1 | `DECISION::BP-LOCALE-DEMOGRAPHICS-001` | `backend/src/settings/settings-data-privacy.service.ts` | `backend/src/common/graph-country-profiles-acceptance.spec.ts` | Detect unnecessary field collection and proxy use | Remove the requirement and restrict retained data to lawful custody |
| `BP-LOCALE-NAMES-001` | 2 | `DECISION::BP-LOCALE-NAMES-001` | `backend/src/institution/institution.service.spec.ts` | `backend/src/common/graph-country-profiles-acceptance.spec.ts` | Detect lossy name transformations; Observe lossy identity rendering and unsupported text claims | Restore original canonical text and repair the affected projection/migration; Restore canonical data and correct the reviewed content |
| `BP-RELEASE-RECOVERY-001` | 3 | `DECISION::BP-RELEASE-RECOVERY-001` | `backend/src/settings/settings-system.service.ts` | `backend/src/common/graph-country-profiles-acceptance.spec.ts` | Count safe admission failures and drift; operation_admission_denied and credential_mode_rejected counts with operation ID and safe reason only | Disable dependent new effects and execute the signed recovery policy; Disable the affected operation; retain attempted artifact/profile identity; repair trust/configuration and replay current admission before restoring traffic |
| `BP-TARGET-PROFILE-PROPOSAL-001` | 1 | `DECISION::BP-TARGET-PROFILE-PROPOSAL-001` | `backend/src/settings/settings.service.ts` | `backend/src/common/graph-country-profiles-acceptance.spec.ts` | Detect design proposal used as activation input | Reject it and continue nonactivating specification work |

**Detect, contain, reverse if wrong**

- **Detect**: `profile_invalid_or_expired_total`, `profile_rollback_refused_total`, per-country contact rejection rate, device-envelope regression in the release candidate measurement.
- **Contain**: profile gate (only the selected, signed, evidenced version applies); emergency suspension narrower than ordinary promotion and unable to enable operations; new business effects denied while narrow reconciliation of initiated effects continues.
- **Reverse**: publish a new profile version (never edit); redeploy the compatible artifact and profile pair; stored contact and name values are never rewritten by a rule change.
- Mutation proof per guard (revert, watch the anchor fail, restore, watch it pass) is recorded in the round entry of `scripts/masterpiece/state.json` with its `spec_clauses`; a superset check never clears an adverse module on its own.
- Convergence follows the workflow: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H: ledger integrity, a current Tier A receipt bound to H, and zero open critical-category hypotheses. Repeat counts and zero-finding sweeps are not stopping conditions; learning may change this contract only before the frozen zero anchor.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2 validators, D3 catalogue/selection/locale services, D4 settings journeys merged; national patterns removed in the contract step. |
| VERIFIED | All 60 anchors green on the exact tree; multi-country contact and name fixtures round-trip; weak research fixtures rejected; recovery fixtures expose no operation. |
| CODE-CONVERGED | Frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H with no finding in settings and institution locale code. |
| RELEASE-READY | Selected phone measured, budgets frozen (LB-24), staging recovery exercise receipts, counsel matrix, signed profile for the one enabled country, accessibility evidence for English. |
| PRODUCTION-COMPLETE | Deployed for the first school; locale validation and profile signals healthy through the 28-day observation window; rejection-rate and profile-validity signals owned by the on-call role. |

**Owned follow-ups (nothing is `FIXED-NOT-LIVE` without a named owner action)**

- Owner: name the first school and its country (LB-04-FACTS) and buy the named low-end phone by 2026-11-06 (OWNER-UX-001-Q1).
- Owner/counsel: jurisdiction memo (2026-10-30) and legal matrix (2026-11-13) that select hosting regions (LB-08).
- Owner: approve ADR-007 receipts and recovery authority (LB-10-D10-6, LB-10-ACCEPT) before any profile is ENABLED.
- Owner: commission real cohort research for any claim beyond the first school; until then the status for other countries is proposal only.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## Who holds the country-profile duties (P5-44, PROVISIONAL 2026-12-31, CTO default 21)

The empty role table `COUNTRY_PROFILE_CAPABILITY_GRANTS` is retired; a role label admits nobody.

- `settings.country_profile.select` (second factor required) and `settings.labels.manage` are named school capabilities, given by the school's administrator, and count only at that school.
- `platform.country_profile.publish` is held only by a person the signed operator roster names for that duty who also has a live `platform_operator` grant, with a proven second factor. A version is first saved as `PROPOSAL`; it becomes `EVIDENCED` only when another operator, who never edited that proposal, restates exactly the stored content. A changed proposal answers a conflict. Retiring is one operator's act.
- Outside a release-restricted runtime these operations run; in one, each route stays not enabled until the catalogue admits it (FR-007).
- Given an operator whose second factor or live grant ends while the publication waits for the version's lock, When the lock is taken, Then both are read again in the writing transaction, nothing is written, and the request id stays usable.
- Given a request id already used for a publication, When another operator or other content presents it, Then it answers a conflict and returns no stored version.

Reading the selection and checking a contact against it need no named duty: any
staff member of that school is admitted. A support session is refused on every
school route of this section.
