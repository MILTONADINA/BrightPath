# Feature: Locale and Jurisdiction Policy: Curriculum Variants, Privacy Rights and Safeguarding Boundary

**Feature ID:** 24
**BrightPath feature:** BPA-LOCALE-POLICY
**Branch pattern:** `feature/24-locale-policy`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Treat curriculum structure (levels, subjects), privacy-rights procedures and safeguarding rules as versioned, jurisdiction-selected policy variants rather than universal defaults, so a school configures its own levels and subjects without corrupting history, rights cases open and complete per the exact jurisdiction while preserving lawful history, and specialist safeguarding data never becomes an automated punitive label.
**Graph tasks:** PRODUCT-D1-BPA-LOCALE-POLICY (spec) · PRODUCT-D2..D5-BPA-LOCALE-POLICY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-09](feature-09-communication-moderation.md) `PRODUCT-D3-BPA-COMMUNICATION-MODERATION` (before this feature's D4/D5); [feature-18](feature-18-finance-adjustments.md) `PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS` (before this feature's D4/D5); [feature-19](feature-19-finance-collection.md) `PRODUCT-D3-BPA-FINANCE-COLLECTION` (before this feature's D4/D5); [feature-21](feature-21-identity-relationships.md) `PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS` (before this feature's D4/D5); [feature-22](feature-22-learner-membership.md) `PRODUCT-D3-BPA-LEARNER-MEMBERSHIP` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); [feature-73](feature-73-provider-custody.md) `PRODUCT-D3-BPB-PROVIDER-CUSTODY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 21 — Identity relationships](feature-21-identity-relationships.md) (verified subject and guardian authority for rights cases), [Feature 22 — Learner membership](feature-22-learner-membership.md) (memberships that levels must not corrupt); platform prerequisites BP-LEGAL-001 (legal and data-class matrix), BP-PRIVACY-RIGHTS-001 and BP-AUDIT-ATOMICITY-001.
**Related:** PRODUCT_SPEC requirements BP-ACADEMIC-LEVEL-001, BP-ACADEMIC-SUBJECT-001, BP-RIGHTS-INTAKE-001, BP-RIGHTS-ERASE-001, BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 (candidates BP-CAND-0050, 0349, 0350, 0351, 0434, 0489); parents BP-ACADEMIC-SCHOOL-001 and BP-PRIVACY-RIGHTS-001; BLUEPRINT.md 2.4, 6.1, 12.7, 12.8, 15.8, 17.12; owner decisions LB-07-ACADEMIC, LB-08, LB-08-RIGHTS-INCIDENT, OWNER-UX-001-Q1 (English only); FIRST_SCHOOL_PORTAL_V1 list A rows 16 and 17 and list B rights rows; ADR-005, ADR-006, ADR-007.

---

## User Stories

### US-24.1: Define the school's grade/level structure as an approved, versioned variant
**As a** school administrator  
**I want to** create or supersede the school's grade/level structure from the school's own calendar and curriculum  
**So that** levels belong to this school and institution type, in-use changes never corrupt current memberships or historical labels, and no named national curriculum is assumed

**Priority:** P1  
**Independent test:** Create a level structure, enrol a learner against a level, then supersede the structure: the learner's historical label is unchanged. Attempt a cross-school reuse and an institution-type mismatch: both are refused.  
**Owned requirements:** BP-ACADEMIC-LEVEL-001  
**Acceptance scenarios:** see US-24.1 under Acceptance Criteria

### US-24.2: Define subjects as school-scoped, versioned definitions
**As a** school administrator  
**I want to** create or supersede subject definitions for my school  
**So that** duplicate codes or names are refused, curriculum-version changes and archiving a subject in use preserve all referenced history, and subjects never leak across schools

**Priority:** P1  
**Independent test:** Create two subjects with the same code in one school: refused. Archive a subject that has grades: references remain readable. Read the same code from a sibling school: independent.  
**Owned requirements:** BP-ACADEMIC-SUBJECT-001  
**Acceptance scenarios:** see US-24.2 under Acceptance Criteria

### US-24.3: Open an identity-opaque privacy-rights case
**As a** data subject, authorized guardian or school privacy contact  
**I want to** submit a rights request that opens or reconciles exactly one case without revealing whether the subject exists  
**So that** duplicates, impostors, agents without authority, cross-tenant subjects and inaccessible channels cannot probe records, and the jurisdiction's deadline clock starts correctly

**Priority:** P2  
**Independent test:** Submit the same request twice, once as an impostor and once as an unrelated guardian: identical neutral responses, one case identity, no existence signal.  
**Owned requirements:** BP-RIGHTS-INTAKE-001  
**Acceptance scenarios:** see US-24.3 under Acceptance Criteria

### US-24.4: Execute an approved erasure or minimization plan across the complete inventory
**As a** school privacy contact and platform operator  
**I want to** execute an approved erasure/minimization plan across every copy of the subject's data  
**So that** legal holds, immutable corrections, provider, cache, device, backup and tombstone copies, retries and partial failure stay visible until each work item completes or is lawfully excepted, and immutable history is corrected by appending, never overwritten

**Priority:** P2  
**Independent test:** Request erasure of a subject with a legal hold and a settled payment: the receipt lists each copy as completed or lawfully restricted, history is preserved, and a generic delete-all is not offered.  
**Owned requirements:** BP-RIGHTS-ERASE-001  
**Acceptance scenarios:** see US-24.4 under Acceptance Criteria

### US-24.5: Specialist safeguarding never becomes automated punitive inference
**As a** safeguarding lead  
**I want to** keep transport/location, counselling and conduct data in separate domains with their own authority and escalation policy  
**So that** no dangerousness label, truancy inference or automatic police report is ever produced by combining them

**Priority:** P1  
**Independent test:** Hold transport, counselling and conduct records for one learner: no combined label or automatic external report exists, and each emergency or health operation demands its own authority.  
**Owned requirements:** BP-SAFEGUARDING-DOMAIN-BOUNDARY-001  
**Acceptance scenarios:** see US-24.5 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-GLOBAL-AC-003): Every operation in this feature MUST derive tenant, school (ADR-006 leaf) and actor from the verified server-side principal and MUST predicate every applicable tenant, organization/school and resource scope in the NestJS query path; client-supplied scope is never authority, RLS never repairs an unscoped service-role query, and a cross-scope or direct-object-reference attempt is denied with a non-leaking error and a redacted denial log.
- **FR-002** (BP-GLOBAL-AC-002): Every endpoint MUST have a class-validator DTO with bounded lengths, closed vocabularies and `whitelist`/`forbidNonWhitelisted` behaviour; invalid, oversized or malicious input is rejected with no partial effect and no sensitive leakage, and every list endpoint is paginated (max 100 per page) with declared completeness.
- **FR-003** (BP-GLOBAL-AC-004): Every effectful mutation MUST declare its durable idempotency contract (`NONE`, `ZERO_OR_ONE` or a finite effect graph) bound to catalogue operation, intent, actor/scope and semantic digest; retries reproduce the same server-issued effect and an unknown outcome stays visibly indeterminate, never converted to success.
- **FR-004** (BP-AUDIT-WRITE-001): Every protected mutation MUST write its audit fact atomically with the effect (BP-AUDIT-ATOMICITY-001); the audit and operational signals carry opaque identifiers only, never credentials, diagnostic payloads or personal data (BP-GLOBAL-AC-007).
- **FR-005** (BP-RELEASE-AC-001): A requirement not named by an approved release profile MUST have no reachable success path: its routes, navigation and jobs are absent or denied at the server, and an installed route, role label or client flag never enables it. This feature's rows are NOT enabled by FIRST_SCHOOL_PORTAL_V1 unless the Release Status table says so.
- **ADM-1** (**PROVISIONAL**: CTO ruling 2026-12-23 on the pattern of the supervisor's question 14 ruling; owner confirms before main; ledger BM-057): in a runtime positively marked not release-restricted (the restriction check answers exactly `false`), an operation of the locale-policy operation catalogue is admitted whatever its static `admitted` flag, provided its requirement has no `PENDING` register cell (FR-008 stays). In a release-restricted runtime nothing changes: the signed manifest decides. A missing or unknown environment marker, a production or hosted build, and any answer other than exactly `false` leave the flag deciding, so the operation is refused. The flags and the register are not edited. Today this opens the four `BP-ACADEMIC-LEVEL-001` operations only.
- **FR-006** (BP-GLOBAL-AC-005): This feature is online-only in every admitted profile until a release profile names an offline-capable portion with allowlisted generated operation records; the portal queues, caches and replays nothing for it, and a lost response retries online under the same intent. **A server error on a write** (**PROVISIONAL**, CTO ruling 2026-12-23, ledger BM-141): a 4xx answer with a refusal body is a refusal and says why; a lost response, a timeout or any 5xx is indeterminate, because the write may have committed: the screen says it could not confirm, never "not saved" or "refused", reads the records again, and any retry is the person's. Every write of the level-structure and subject screens carries an intent id and the `Idempotency-Key` header, so that retry is safe. **Reads after a write** (**PROVISIONAL**, ledger BM-141, BM-157): after a confirmed write, a supersede included, the screen reads the list again and keeps the confirmation on screen; a screen states an empty list only from a read that succeeded in the present online period and is not being asked again.
- **FR-007** (BP-GLOBAL-AC-008): Every screen of this feature MUST meet WCAG 2.2 AA with loading, empty, error, offline and denied states, keyboard operation and screen-reader names, built with MUI v7 (`sx`/`styled()`), and MUST use plain, locale-neutral wording without Western-format assumptions (BP-GLOBAL-AC-009).
- **FR-008** (BP-GLOBAL-AC-013): Every requirement carries exactly one explicit applicability entry per global criterion and profile; `PENDING` blocks activation, and the operation/capability vocabulary is defined in backend DTOs and OpenAPI and consumed unchanged by the generated TypeScript and Dart projections (CLAUDE.md rule 10).
- **FR-009** (BP-CAND-0351): No curriculum, examination body, calendar, scale, language or country is a universal default: CBC, KCSE, WAEC, a term calendar and similar names are fixtures only, each schema, version and accreditor contract is explicitly selected for the institution type and independently admitted, and an unsupported variant answers explicitly "unavailable pending its own schema and acceptance".
- **FR-010** (BP-LEGAL-001): Every rights deadline, retention period, lawful basis and breach clock MUST come from the approved, versioned legal and data-class matrix of the exact country and be selected by server-derived tenant jurisdiction; no example number of days (such as a 30-day response or 72-hour breach rule) is a product default.
- **FR-011** (BP-PRIVACY-RIGHTS-001): Correction never mutates immutable money, academic, audit or provider history in place; it appends a linked fact. "Delete all" is not a safe generic transition: every rights case inventories primary data, search, cache, device and provider copies, backups and legal holds and ends in an auditable completion or lawful-denial record (BLUEPRINT.md 17.12).
- **FR-012** (BP-ACADEMIC-LEVEL-001): the system MUST ensure that create/supersede one approved school grade/level structure. Acceptance obligations: [BP-ACADEMIC-LEVEL-AC-001] institution-type mismatch, cross-school reuse and in-use change cannot corrupt current memberships or historical labels. [BP-BLUEPRINT-0351-R01-AC-001] CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution; each schema/version and accreditor contract is explicitly selected and independently admitted.
- **FR-012 (screen reads, PROVISIONAL, ledger BM-296; owner confirms before main)**: `GET /academic/level-structures`, `GET /academic/subject-versions` and `GET /settings/locale-policy` are the catalogued operations `academic.level_structure.list`, `academic.subject.list` and `locale.policy.read`. A release-restricted runtime MUST refuse each until an active manifest admits that exact id. Each cites its own id pending registration, so none is on a release list; the two lists state their keyset paging mode (INV-VERIFY-202). *Verified by:* `backend/src/release-catalogue/release-catalogue-last-piece-reads.spec.ts`.
- **FR-013** (BP-ACADEMIC-SUBJECT-001): the system MUST ensure that create/supersede one school subject definition. Acceptance obligations: [BP-ACADEMIC-SUBJECT-AC-001] duplicate code/name, curriculum-version change and in-use archive preserve referenced history and school scope. [BP-BLUEPRINT-0351-R02-AC-001] CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution; each schema/version and accreditor contract is explicitly selected and independently admitted.
  - *Portal supersede actions (FR-012.a and FR-013.a, 2026-12-23).* The portal MUST offer "supersede level structure" only while the capability projection admits `BP-ACADEMIC-LEVEL-001`, and "supersede subject" only while it admits `BP-ACADEMIC-SUBJECT-001`: the requirement ids the two operations carry, and the ids their pages are already bound to. A hidden control is not authorization: the routes require the locale capabilities `academic.level.write` and `academic.subject.write`, which no source grants while OWNER-GRANT-001 is open, so the server refuses both actions until it is decided. *Verified by:* `apps/portal/src/tests/version-actions/portal-version-actions.test.tsx`.
- **FR-014** (BP-RIGHTS-ERASE-001): the system MUST ensure that execute one approved erasure/minimization plan across the complete data inventory. Acceptance obligations: [BP-RIGHTS-ERASE-AC-001] legal hold/retention conflict, immutable correction, provider/cache/device/backup/tombstone, retry and partial failure remain visible until every work item is complete or lawfully excepted. [BP-BLUEPRINT-0349-R04-AC-001] Revoked custody removes relevant access despite an old enrollment consent box; rights/deletion preserves lawful immutable history and uses the exact country's approved deadline. [BP-BLUEPRINT-0434-R05-AC-001] Submit a rights request as an unrelated guardian and then as the verified subject with a legal hold; deny the former and return a copy-by-copy completed or lawful-restriction receipt for the latter. [BP-BLUEPRINT-0489-R02-AC-001] Correct a payment or published grade and request generic deletion; append linked correction and reconcile lawful copies/holds rather than overwrite or delete immutable history.
- **FR-015** (BP-RIGHTS-INTAKE-001): the system MUST ensure that open/reconcile one identity-opaque rights case. Acceptance obligations: [BP-RIGHTS-INTAKE-AC-001] duplicate, impostor, guardian/agent authority, cross-tenant subject, inaccessible channel and deadline-clock cases expose no subject existence and produce one case identity. [BP-BLUEPRINT-0349-R03-AC-001] Revoked custody removes relevant access despite an old enrollment consent box; rights/deletion preserves lawful immutable history and uses the exact country's approved deadline. [BP-BLUEPRINT-0434-R01-AC-001] Submit a rights request as an unrelated guardian and then as the verified subject with a legal hold; deny the former and return a copy-by-copy completed or lawful-restriction receipt for the latter.
- **FR-016** (BP-SAFEGUARDING-DOMAIN-BOUNDARY-001): Control prerequisite (never an operation by itself): the system MUST ensure that specialist safeguarding does not become automated punitive inference. Acceptance obligations: [BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001] Transport/location, counseling and conduct data cannot combine into a dangerousness label or automatic police report; each emergency/health operation requires its own authority and escalation policy.

### Record lifecycles (audit J126, J127, J128)

Three tables of this feature are read by product code and had no production writer. Each is now written only through the lifecycle below. These clauses refine FR-001..FR-005 and FR-009..FR-014; they select no legal value, country, retention period, hold or curriculum.

**Scope.** `institution_schema_variants` (J126) is platform control-plane data (closed catalogue, no tenant). `jurisdiction_profiles` (J127) is platform control-plane data about one tenant: it carries `tenant_id`, has no school column, and no school or tenant actor writes it. `privacy_legal_holds` (J128) is school data: `tenant_id` and the leaf `organization_id`.

- **LC-001 (versions, append-only).** A record is drafted, then published. A correction is a new draft that names what it supersedes; no draft, publication, published variant, profile or lift is updated or deleted, and the database refuses both. The one update permitted on a hold row is recording its release once. Existing rows are neither rewritten nor imported.
- **LC-002 (who).** School data is drafted by a staff member of that school who holds `privacy.erasure.approve`, and published by a person the school named for the family `privacy.legal_hold` (port `isNamedApprover`, default: nobody), never by the drafter. Control-plane data is drafted by one platform operator and approved by a different one (ports, default: nobody). A role name or rank grants neither. Publishing, lifting and reading a hold also need `privacy.case.read` in that school. Nobody drafts, publishes or lifts a hold on themselves. The database also refuses a publication whose publisher is its drafter.
- **LC-003 (one-person school).** Only the publish step is refused, with `LOCALE.APPROVER.SELF` or `LOCALE.APPROVER.NOT_NAMED` and `details.next_step = "invite_and_name_approver"`. Drafting works.
- **LC-004 (in force).** A reader uses only the version in force at the transaction time: published, its `effective_from` reached, and not superseded by a publication whose `effective_from` is reached. A draft is never read. With no published version in force a reader behaves as it did before this lifecycle. A publication supersedes the current head of its line (variant: `kind` + `code`; profile: tenant) and takes effect strictly later than it; a stale base is refused.
- **LC-005 (legal holds).** A hold takes effect when published. Lifting is its own recorded step (actor, reason, evidence reference) by a named approver who is not the person who placed (published) it; superseding a hold releases it and therefore needs the same different person. While a hold is in force, every erasure step that consults it refuses to destroy the copy, and the tenant-wide data deletion request is refused with `LOCALE.HOLD.ACTIVE` while any hold of the tenant is in force.
- **LC-006 (routes).** Every write carries `intent_id` and is applied once; every list is keyset-paginated (at most 100); every operation is refused with `RELEASE.OPERATION.DISABLED` until the release admits it.
- **LC-007 (where an intent lives).** A row that belongs to one tenant lives only in a table with `tenant_id`, and no table holds both platform-wide and per-tenant rows. The stored intent of a jurisdiction write lives in `locale_policy_jurisdiction_intents`: `tenant_id NOT NULL` with its foreign key, unique per tenant, operator, operation and intent, row security on, client roles granted nothing, append-only while its tenant exists: a row leaves only with the removal of its tenant row, and every other update, delete and truncate is refused (LC-008 says which records refuse the removal itself). Only the backend reads or writes it, for the control-plane operator the authority port admits, and always inside the tenant the write names; no school or tenant actor reads it. `locale_policy_control_intents` holds the intents of the platform-wide writes (schema variants) and refuses every other operation. An intent of one tenant is never read, listed, replayed or completed through another tenant.
- **LC-008 (removal of a tenant; 2026-12-23, default pending the owner and counsel).** Whether a tenant's published jurisdiction history may leave with its tenant is a retention question on the owner and counsel list. Until it is answered the history is RETAINED and removal of such a tenant is REFUSED. The refusal is deliberate. No product route removes a tenant. No append-only guard is weakened and no deletion path is added for it.

- **LC-009 (the writing transaction; PROVISIONAL).** A lifecycle write takes the lock of the line it writes, then reads the session's second factor again (`loadSessionElevation`) and the writer's live authority with the same transaction; the request's snapshot is not proof. A proof or grant that ran out while the write waited refuses it, with no row and a free idempotency key. A stored answer is returned only after the same live authority guard has admitted the request again.
- **LC-009a (subject writes; J050, PROVISIONAL).** Create, supersede and archive of a school subject version take the school's subject lock and read, in the writing transaction, the session's second factor and the live role grant at that school again. A refusal there leaves no row and a free idempotency key and says so (`provenNoEffect`). The portal's subject supersede form keeps one intent id for one content and school, through a step-up, a lost answer and an undone edit.

- **LC-010 (newest draft; PROVISIONAL).** Only the newest draft of a line (variant: `kind` + `code`; profile: tenant; hold: school and subject) is published. An older one is refused `LOCALE.LIFECYCLE.STALE_BASE`.

#### Jurisdiction profile routes (audit J127) PROVISIONAL

These rows refine LC-002 and LC-006 for `jurisdiction_profiles`.

- **JP-1 (routes).** Under `platform/jurisdiction-profiles`: list tenants to draft for, draft, publish a draft, list drafts and publications (keyset, at most 100). A change is a new publication that supersedes; there is no unpublish (LC-001, LC-008). Requirement `BP-JURISDICTION-PROFILE-PUBLISH-001` (criterion `BP-JURISDICTION-PROFILE-PUBLISH-AC-001`), pending registration (ledger BM-242), on no release list. Its applicability cells are all PENDING, unsigned: every one of its operations is refused in every runtime until the owner signs the cells.
- **JP-2 (who).** The signed operator roster names the person for `locale.jurisdiction_profile.draft` or `locale.jurisdiction_profile.publish`, and the person holds a live platform-operator grant and has no tenant. A role label, a grant without the roster duty, a duty without the grant, a tenant or support session are refused. The publisher differs from the drafter. Writes need a second factor (LC-009).
- **JP-3 (content).** The text of a law is never written by us. A profile carries references into the approved matrix, the date it takes effect and who supplied the matrix (`supplied_by`, required on every new draft).
- **JP-4 (screen).** Operators pick the tenant and the publication to replace from lists and never enter an identifier. It is reached from Provisioning status in the operator menu and is in no release build.

#### Legal hold routes (audit J128) PROVISIONAL

These rows replace the capability half of LC-002 for `privacy_legal_holds`: `privacy.erasure.approve` and `privacy.case.read` are retired and held by nobody (feature 30 FR-089), so a design that asks for them would admit nobody.

- **LH-1 (routes).** Under `privacy/legal-holds`: draft a hold with its reason, publish another person's draft, lift a hold, list drafts and holds, and a paged pick list of the school's learners and staff (keyset, at most 100). Requirement `BP-PRIVACY-LEGAL-HOLD-001`, pending registration, on no release list. Its applicability cells are all PENDING, unsigned: every one of its operations is refused in every runtime until the owner signs the cells.
- **LH-2 (who).** Every route asks for the stored nomination of the family `privacy.legal_hold` at the school the request names, drafting included. A role label, a nomination at another school or tenant and a support session are refused. Writes also need the live second factor of the session.
- **LH-3 (references).** A learner is named by the learner record id and a staff member by the account id, picked from the list; nothing is typed.
- **LH-4 (own record).** Nobody drafts, publishes or lifts a hold about themselves, including through a learner record linked to their account.
- **LH-5 (newest draft).** Only the newest draft about a person in a school is published (LC-010).
- A hold stops deletion and export-and-delete. It never stops reading.

#### Schema variant routes (audit J049, J050) PROVISIONAL

J049 and J050 name a schema variant and no route created one. These rows refine LC-002 and LC-006 for `institution_schema_variants` only; jurisdiction profiles keep no route and the refusing port. The variant catalogue has no tenant and no school: every school reads it, so no school or tenant actor writes it.

- **SV-1 (routes).** Under `platform/institution-schema-variants`: draft, publish a draft, list drafts and list publications (keyset, at most 100), on the existing lifecycle service. No new table and no new stored operation id.
- **SV-2 (who, PROVISIONAL).** The holder of the variant family is a person with a live platform-operator grant in the grant store and no tenant (INV-AUTHZ-044). A school administrator grant, a `platform_admin` label alone, an ended or revoked grant and an impersonated session are refused. The publisher is a different operator from the drafter (LC-002). Writes need a second factor, as the price-list writes do.
- **SV-3 (release).** The requirement id of these operations is `BP-SCHEMA-VARIANT-PUBLISH-001` (criterion `BP-SCHEMA-VARIANT-PUBLISH-AC-001`), pending registration (ledger BM-242, supervisor ruling 2026-12-23, owner confirms before main) and on no release list. In a release-restricted runtime every route answers `RELEASE.OPERATION.DISABLED`.

Acceptance criteria, each proven through the real routes with the real admission guard, operator guard, service and authority port over stored grant rows (only the identity step is a stand-in):

- **SV-AC1** One operator drafts and a second publishes; the published variant is admitted for its institution type and listed for schools of that type. The drafter's own publish is refused with `LOCALE.CONTROL.SAME_OPERATOR`.
- **SV-AC2** A school administrator grant, a role label without a grant, a revoked or ended operator grant, a tenant-bound holder and an impersonated session are refused on all four routes and nothing is written.
- **SV-AC3** Invalid bodies, a page over 100 and a key that differs from `intent_id` are refused with 400.
- **SV-AC4** In a release-restricted runtime all four routes answer `RELEASE.OPERATION.DISABLED`.

- **SV-4 (J049/J050 screens).** Operators choose a draft or a publication to replace from the lists, never enter record identifiers, and see why they cannot publish their own draft. The school menu lists the published schema choices for academic setup (`GET academic/institution-schema-variants/in-force`, keyset, max 100). This is a named `academic.level.read` grant (LG-1..4) or the stored administrator grant that opens Class Levels (`BP-ACADEMIC-LEVEL-001`), so one grant completes the screen; not a role label or the unheld `locale.policy.read`. Use the latest feature-62 taxonomy of the active tenant/leaf school, not the authorization type `school`. Only admitted publications in force under LC-004 appear. No subject variant, draft, decision or operator data is exposed.
- **SV-AC5** A holder sees only the matching school choices, with loading, empty and failure states. A sibling, foreign tenant or impersonator gets no data. The read is disabled in release with `RELEASE.OPERATION.DISABLED`.
- **SV-AC6** Through the real second-factor guard, a draft or publish by a live operator without a current second-factor proof for this session is refused with `MFA_REQUIRED` and nothing is written; with the proof it is admitted.
- **SV-AC7** Over the real write route and guard chain, a stored-grant holder supersedes a level structure with a version published for its school's taxonomy type (201, the new version records that type). A version for another type, and a school with no taxonomy version, answer 422 `LOCALE.INSTITUTION_TYPE_MISMATCH`. A person without the grant, another school and a support session are refused. No refusal writes anything.
- **SV-AC8** At its route, the level-structure screen's supersede picker lists the school list's versions; a failed read says it could not load and offers a retry, never that no variant exists.
- **SV-5 (release catalogue).** The school list of SV-4 has one disabled catalogue row, `locale.schema_variant.in_force_list`, citing `BP-SCHEMA-VARIANT-LIST-001` (criterion `BP-SCHEMA-VARIANT-LIST-AC-001`), pending registration (ledger BM-242, supervisor ruling 2026-12-23, owner confirms before main); no boot rule, on no release list. The four platform routes of SV-1 have no row yet: no platform execution identity resolves them, so a row would only be a new refused gap; they stay refused by SV-3.
- **SV-6 (J049 supersede picker, PROVISIONAL).** The level-structure screen offers the versions of SV-4's school list (100 per read, and says when there are more), under the `academic.level.read` grant that already admits the screen's version list. It no longer reads `GET /settings/locale-policy` for its choices. No new holder. The subject screen is unchanged.
- **SV-7 (institution type of a level-structure write, PROVISIONAL).** Creating or superseding a level structure compares the variant with the school's latest feature-62 taxonomy version (tenant and leaf predicates), as SV-4 does, never with `organizations.type`, which is the leaf marker `school` (feature 62 FR-004). A school with no taxonomy version is refused `LOCALE.INSTITUTION_TYPE_MISMATCH`: nothing is guessed from another column. Operator provisioning writes no taxonomy version today, so such a school stays refused (owner question). Subject writes are unchanged (held with BP-ACADEMIC-SUBJECT-001).
- **SV-8 (the owner picks the type, PROVISIONAL, audit J049).** A school whose only type is the leaf marker `school` is not classified. The live recorded owner of its tenant (feature 30 FR-074), after the owner's `TENANT_LIFECYCLE` step-up, picks the type from feature 62's taxonomy and gives a reason: `GET organization/school-institution-types` lists the owner's active schools with their current type or null (keyset, at most 100), and `POST organization/school-institution-types/:id` appends taxonomy version 1 with the reason in the same-transaction audit event and in the intent digest. The owner check is the `school.rename` owner authority: no new holder, role or capability id. It only classifies: an already classified school is refused `INSTITUTION.VERSION.CONFLICT`, and nothing is guessed or converted by a migration. The feature-62 FR-021 activation gate is not consulted here (PROVISIONAL): these two routes are closed in release by SV-10 instead.
- **SV-9 (level-structure screen, PROVISIONAL).** The screen reads no `GET /settings/locale-policy`. SV-4's school list answers `institution_type`, the type it listed for, or null with no rows for a school that is not classified, and the screen says which.
- **SV-10 (release catalogue for SV-8).** `school.institution_type.list` cites `BP-SCHOOL-TYPE-LIST-001` (criterion `BP-SCHOOL-TYPE-LIST-AC-001`) and `school.institution_type.pick` cites `BP-SCHOOL-TYPE-PICK-001` (criterion `BP-SCHOOL-TYPE-PICK-AC-001`): disabled, pending registration (ledger BM-242, supervisor ruling 2026-12-23, owner confirms before main), on no release list.
- **SV-AC9** Over the real routes, role guard, lifecycle authority and owner step-up, the recorded owner lists the schools and picks a type (201, version 1, audited with the reason) and a replay answers the same version. A person who is not the recorded owner, an ended record, no step-up, a support session and another tenant's school are refused, and a second pick is refused. No refusal writes anything. In a release-restricted runtime both routes answer `RELEASE.OPERATION.DISABLED`.
- **SV-AC10** The owner reaches the screen from the menu, picks a school from the list, chooses a type and a reason, then confirms in a second step; a failed read says it could not load and offers a retry.
- **SV-AC11** The level-structure screen asks no locale-policy view; it shows the type the school list answers, or that the school is not classified.
- **SV-AC12 (J049)** A lapsed owner step-up refuses the pick before any write, leaving its key reusable. The dialog asks for TENANT_LIFECYCLE again and resends the unchanged pick once only on confirmation. A replay requires current owner authority and elevation and creates no second version or audit event.

The wave's tenant tables that refuse the removal, measured on the whole migration chain with the finance generation fix of pull request 930 applied:

| Table | Refused by | Code | Why |
|---|---|---|---|
| `jurisdiction_profiles`, `jurisdiction_profile_drafts`, `jurisdiction_profile_publications` | `bp_locale_append_only_guard` | `23514` `locale.append_only` | published legal basis of the tenant: retention (LC-001) |
| `privacy_legal_hold_drafts`, `privacy_legal_hold_publications`, `privacy_legal_hold_lifts` | `bp_locale_append_only_guard` | `23514` `locale.append_only` | evidence of who held what, and why |
| `privacy_legal_holds` | `bp_locale_legal_hold_guard` (older than this wave) | `23514` `locale.legal_hold_append_only` | a hold is never deleted |
| `participation_definition_drafts` | key `participation_definition_drafts_leaf` to the school | `23503` | the draft keys its school without a cascade |
| `access_grants`, rows that nominate a school approver | `guard_school_approver_nomination` | `23514` `school approver nominations are append-only` | nomination history |

The wave's other tenant tables admit the removal: `locale_policy_jurisdiction_intents`, approved `participation_indicator_definitions`, the subject catalogue, academic programme and academic period version tables, whose rows leave only once the tenant row is gone. A `participation_definition_publications` row cannot exist without its draft, so the draft refuses first. The tenant deletion plan MUST name the refusing tables above when the work of pull request 930 reaches them.

| Refusal code | Status | When |
|---|---|---|
| `LOCALE.APPROVER.NOT_NAMED` | 403 | school publish or lift by a person nobody named |
| `LOCALE.APPROVER.SELF` | 403 | the drafter publishes their own school draft |
| `LOCALE.HOLD.LIFT_BY_PLACER` | 403 | the person who placed a hold lifts or supersedes it |
| `LOCALE.HOLD.SELF_SUBJECT` | 403 | the actor is the subject of the hold |
| `LOCALE.HOLD.ACTIVE` | 409 | the tenant-wide deletion request while a hold is in force |
| `LOCALE.HOLD.NOT_ACTIVE` | 409 | the hold is already released or expired |
| `LOCALE.CONTROL.NOT_AUTHORIZED` | 403 | no drafting or approval authority for the family |
| `LOCALE.CONTROL.SAME_OPERATOR` | 403 | the drafter approves their own control-plane draft |
| `LOCALE.LIFECYCLE.ALREADY_PUBLISHED` | 409 | the draft was published before |
| `LOCALE.LIFECYCLE.STALE_BASE` | 409 | the draft does not supersede the current head |
| `LOCALE.LIFECYCLE.EFFECTIVE_NOT_AFTER` | 422 | takes effect no later than what it supersedes |
| `LOCALE.LIFECYCLE.VERSION_EXISTS` | 409 | that version of the line is already published |

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-ACADEMIC-LEVEL-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..013 | none |
| `BP-ACADEMIC-SUBJECT-001`, `BP-RIGHTS-ERASE-001`, `BP-RIGHTS-INTAKE-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |
| `BP-JURISDICTION-PROFILE-PUBLISH-001`, `BP-PRIVACY-LEGAL-HOLD-001` | PENDING REGISTRATION, unsigned | none | 001..013 |
| `BP-SAFEGUARDING-DOMAIN-BOUNDARY-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- ACADEMIC-LEVEL and ACADEMIC-SUBJECT are list A rows 16 and 17 of FIRST_SCHOOL_PORTAL_V1 (proposed ENABLED, policy values from LB-07-ACADEMIC: levels and subjects are entered by the school's administrators from the school's own calendar and curriculum; no scale, weight or rounding is invented). BP-RIGHTS-INTAKE-001 and BP-RIGHTS-ERASE-001 are list B and disabled by LB-08-RIGHTS-INCIDENT (manual, through the school as controller, conditional on counsel accepting that). BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 is not listed and the safeguarding domains are not collected in V1.
- The first-school profile is English only (OWNER-UX-001-Q1, Option A); a second language needs its own translation receipt. This feature therefore specifies the policy-variant mechanism and the boundaries, not additional languages or country packs, and names no language or provider as available.
- The live code that implements levels, subjects and rights sits in `backend/src/academic` (grade levels, subjects), `backend/src/gdpr` (consents, export, erasure) and `backend/src/settings` (tenant localization, country presets, data-privacy deletion request). Only `backend/src/settings` and some `apps/portal/src/pages/settings/` pages are in this feature's declared graph write paths; the academic and gdpr modules are not. This is recorded as OPEN (Dependencies) and does not change any requirement.
- Country, school identity and the legal matrix are unknown until the owner supplies the country (LB-04-FACTS) and counsel delivers the matrix (LB-08, drafts 2026-10-30 and 2026-11-13); every legal value here is a planning placeholder owned by counsel.
- Safeguarding domains (counselling, conduct, health, transport/location, boarding) are separate, separately activated candidates; this feature fixes only the cross-domain prohibition.

## Edge Cases

- A level structure is superseded while 300 memberships reference it: current memberships keep their level reference; the new structure applies from its effective date; historical labels resolve to the version in force then.
- A level is reused from another school of the same tenant: refused as cross-school reuse; each school owns its structure (ADR-006 leaf).
- A tertiary or TVET school selects a level structure containing "KCSE" or "Form 4" examples: refused or flagged as an institution-type mismatch; the examples do not configure it.
- Two subjects with the same code but different case or surrounding whitespace in one school: treated as duplicates after normalisation; refused.
- A subject is archived while it has grades: it stops being selectable for new work but every historical reference still resolves.
- A rights request is submitted for a subject in another tenant: the response is identical to a request for a subject that does not exist; one case identity is produced and no existence signal escapes.
- A guardian whose custody was revoked requests the learner's data: denied; an old enrolment consent box does not grant access.
- A rights request arrives through an inaccessible channel (no internet, wrong language, assistive need): the case can be opened through the school-assisted path, with the deadline clock origin recorded.
- An erasure plan hits a legal hold or retention conflict: that work item stays visibly pending or lawfully excepted; the case is never reported complete.
- An erasure is retried after a partial failure (provider copy unreachable): completed items are not repeated, failed items remain visible, and the case stays open.
- A payment or published grade is corrected and the subject also asks for deletion: a linked correction is appended; copies and holds are reconciled; history is not overwritten or deleted.
- A learner has a transport pickup anomaly, a counselling note and a conduct entry: the system shows each to its own authorized audience and produces no combined risk label, truancy inference or automatic police report.

## Success Criteria

- **SC-001**: All 5 requirements and 12 acceptance criteria have a Gherkin scenario, 60 Test Coverage Map rows and an anchor that fails when its guarantee is removed (BP-GLOBAL-AC-012).
- **SC-002**: A level-structure or subject change on an in-use record changes zero existing membership, grade or label references (verified by a before/after snapshot test).
- **SC-003**: Rights intake returns byte-identical neutral responses for existing, non-existing, cross-tenant and unauthorized-requester cases, with exactly one case identity per logical request.
- **SC-004**: An erasure case never reaches `complete` while any inventory item is pending, failed or unexcepted; every exception cites its legal ground.
- **SC-005**: No code path derives a dangerousness label, truancy inference or automatic external report from combined transport, counselling or conduct data (verified by a static check and a negative test).

---

## Data Ownership & Isolation

Authority is never inferred from a role label, rank or wildcard (`docs/architecture/RBAC.md`). The authoritative boundary is NestJS authorization plus explicit tenant and school/resource predicates; client navigation and guards are presentation only. Backend Prisma runs as `service_role` and bypasses RLS, so RLS independently protects non-bypassing roles but can never repair an unscoped backend query. The ADR-006 topology applies: one group root, one school per leaf, with sibling leaves isolated from each other.

| Rule | Requirement |
|---|---|
| Tenant and school scope | Levels, subjects and their versions carry `tenant_id` and the leaf `organization_id`; subjects are school-scoped (the live `subjects` table is tenant-scoped only and must gain leaf scope). A reference to another school's level or subject is refused. |
| Jurisdiction scope | The rights deadline, retention class and lawful basis are selected from the tenant's server-derived jurisdiction profile, never from a request field. |
| Rights cases | A case is bound to a verified subject or a verified authorized agent; the intake path is identity-opaque and returns no subject existence signal. Case reads are limited to the school privacy contact and the platform operator under audit, with no routine access to school content. |
| Safeguarding domains | Transport/location, counselling, conduct, health and boarding each have their own capability and audience; no capability reads across domains and no join or derived label is allowed. |
| Delegation | Only an actor whose own grant covers the privacy-contact or configuration authority may delegate it. |
| Audit | Level and subject versions, every rights-case transition, each erasure work item, each legal-hold decision and every denied cross-domain access write an atomic audit fact; denials carry no protected identifiers. |

---

## Key Entities

- **InstitutionSchemaVariant**: versioned, explicitly selected curriculum/institution schema (with accreditor contract where one applies); fixtures such as CBC, KCSE or WAEC are examples, never defaults.
- **LevelStructureVersion / Level**: school-scoped, effective-dated grade/level structure; historical labels resolve to the version in force.
- **SubjectDefinitionVersion**: school-scoped subject (code, name, curriculum version, status); archive preserves references.
- **JurisdictionProfile**: server-derived country/jurisdiction record carrying the approved legal and data-class matrix version (deadlines, retention, lawful bases); owned by counsel decisions.
- **RightsCase**: identity-opaque case with one logical identity, requester kind, authority evidence, deadline clock origin and state.
- **ErasurePlan / ErasureWorkItem**: approved plan and one work item per copy (primary, search, cache, device, provider, backup, tombstone) with state, legal-hold reference and exception ground.
- **LegalHold / LawfulException**: restriction on erasure with its ground, authority and expiry.
- **SafeguardingDomain**: independent domain (transport/location, counselling, conduct, health, boarding) with its own capability, escalation policy and audience.

---

## API Requirements

NestJS is the only business API. Levels and subjects are targeted at list A of the first-school profile; rights operations are disabled in V1 and handled manually through the school (LB-08-RIGHTS-INCIDENT). Lists use cursor pagination (limit 1..100) and every mutation carries an `intent_id`.

| Operation | Method and path (proposed) | Purpose | Authorization predicate | Idempotency |
|---|---|---|---|---|
| Create / supersede level structure | `POST /academic/level-structures`, `POST /academic/level-structures/:id/supersede` | Effective-dated versions within the school's institution type | `academic.level.write` for the leaf; in-use check inside the transaction | `ZERO_OR_ONE` |
| Read level structure | `GET /academic/level-structures?after=&limit=`, `GET /academic/level-structures/:id` | Versioned structure with the version in force | `academic.level.read` for the leaf | read-only |
| Create / supersede / archive subject | `POST /academic/subjects`, `POST /academic/subjects/:id/supersede`, `POST /academic/subjects/:id/archive` | Subject definitions scoped to the leaf | `academic.subject.write`; code normalised and unique per leaf | `ZERO_OR_ONE` |
| Open rights case | `POST /privacy/rights-cases` | Identity-opaque intake; neutral response | Verified subject or authorized agent; no existence signal | `ZERO_OR_ONE` by logical request digest |
| Approve / execute erasure plan | `POST /privacy/rights-cases/:id/erasure-plan`, `POST /privacy/rights-cases/:id/erasure-plan/execute` | Work items per copy; holds and exceptions | `privacy.erasure.approve` and `privacy.erasure.execute` by distinct actors | `ZERO_OR_ONE` per work item |
| Read rights case | `GET /privacy/rights-cases/:id` | Receipt per copy | School privacy contact or operator (audited) | read-only |

Error codes: `400` DTO, `401`, `403` capability missing, `404` uniform (also for rights intake of unknown subjects, as a neutral `202` receipt at intake), `409` in-use or duplicate-code conflict, `422` institution-type mismatch or unsupported variant ("unavailable pending its own schema"), `429`. Rights intake is rate-limited per trusted-proxy IP and per verified principal without revealing which (SECURITY_SPEC 1.2: counters in the shared `PostgresThrottlerStorage`, fail closed). Provisional planning values until the enabling profile records its measurement: 5 intake submissions per hour per verified principal, 20 per hour per normalised trusted-proxy address (shared-NAT schools are expected to use the school-assisted path), and 3 per day per logical request digest; level and subject writes 30 per minute per principal. Over-limit answers 429 with the same neutral body shape as a success, so the limiter itself is not an existence oracle. Safeguarding domains expose no cross-domain operation; there is deliberately no combined-risk endpoint. OpenAPI regenerated through `swagger:export`; clients by the pinned scripts only.

### Existing operations in the live repository (current-state inventory, read-only evidence; not approval)

| Method | Path | Handler | Controller | Declared role/capability guard |
|---|---|---|---|---|
| `GET` | `/settings/tenants` | `findAllTenants` | `settings-admin.controller.ts` | UserRole.PLATFORM_ADMIN |
| `GET` | `/settings/security-logs` | `findSecurityLogs` | `settings-admin.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `GET` | `/settings/audit-logs` | `findAuditLogs` | `settings-admin.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `GET` | `/settings/academic-years` | `findAcademicYears` | `settings-admin.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER |
| `POST` | `/settings/data-privacy/deletion-request` | `requestDeletion` | `settings-data-privacy.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `GET` | `/settings/countries/:id` | `findCountryById` | `settings-integrations-ext.controller.ts` | `@Public()`: unauthenticated onboarding lookup (no role guard, global throttlers only); owned by BPA-COUNTRY-PROFILES |
| `GET` | `/settings/role-descriptions` | `roleDescriptions` | `settings-integrations-ext.controller.ts` | ...REFERENCE_ROLES |
| `GET` | `/settings/integrations/email` | `findEmailSettings` | `settings-integrations-ext.controller.ts` | ...CONFIG_ROLES |
| `POST` | `/settings/integrations/email` | `upsertEmailSettings` | `settings-integrations-ext.controller.ts` | ...CONFIG_ROLES |
| `POST` | `/settings/integrations/email/test` | `testEmailConnection` | `settings-integrations-ext.controller.ts` | ...CONFIG_ROLES |
| `GET` | `/settings/integrations/sso` | `findSsoSettings` | `settings-integrations-ext.controller.ts` | ...CONFIG_ROLES |
| `POST` | `/settings/integrations/sso` | `upsertSsoSettings` | `settings-integrations-ext.controller.ts` | ...CONFIG_ROLES |
| `GET` | `/settings/integrations/sms` | `findSmsSettings` | `settings-integrations.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `POST` | `/settings/integrations/sms` | `upsertSmsSettings` | `settings-integrations.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `GET` | `/settings/integrations/mpesa` | `findMpesaSettings` | `settings-integrations.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `POST` | `/settings/integrations/mpesa` | `upsertMpesaSettings` | `settings-integrations.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `GET` | `/settings/integrations/whatsapp` | `findWhatsappSettings` | `settings-integrations.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `POST` | `/settings/integrations/whatsapp` | `upsertWhatsappSettings` | `settings-integrations.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `GET` | `/settings/countries` | `findAllCountries` | `settings-integrations.controller.ts` | `@Public()`: unauthenticated, unpaginated onboarding lookup (global throttlers only); owned by BPA-COUNTRY-PROFILES, which must bound, throttle and minimise it; this feature must not read jurisdiction authority from it |
| `GET` | `/settings/system/:key` | `getSystem` | `settings-system.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN |
| `POST` | `/settings/system` | `upsertSystem` | `settings-system.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN |
| `PATCH` | `/settings/tenants` | `updateTenant` | `settings-system.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN |
| `GET` | `/settings/ai` | `findAISettings` | `settings.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `POST` | `/settings/ai` | `upsertAISettings` | `settings.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `GET` | `/settings/ai/detailed` | `findAISettingsDetailed` | `settings.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `PATCH` | `/settings/ai/detailed` | `updateAISettingsDetailed` | `settings.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `GET` | `/settings/admission-numbers` | `findAdmissionNumberSettings` | `settings.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `POST` | `/settings/admission-numbers` | `upsertAdmissionNumberSettings` | `settings.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `GET` | `/settings/admission-numbers/next` | `getNextAdmissionNumber` | `settings.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |

### Who holds a locale-policy capability on the school routes

PROVISIONAL (owner confirms before main, OWNER-GRANT-001). This section adds no register row, admits no operation and enables nothing: the routes stay refused by their release admission.

- **LG-1 Stored named grant** PROVISIONAL: except for the role-held acts of LG-5, a person holds a capability in a school only while the one shared reader (feature 30 FR-072) answers yes for that school: a live named grant of the capability, not delegable, in that leaf school, for a person who holds a live staff role grant there. A role label, an administrator role included, gives nothing.
- **LG-2 Grantable only** PROVISIONAL: the reader answers only for ids in the closed school-capability catalogue, filled from the grantable rows of the provisional OWNER-GRANT-001 table. `locale.policy.read` has no named holder; its one route is a role-held read (LG-7).
- **LG-3 Scope** PROVISIONAL: the request's school scope is exactly the schools where the capability is held. A sibling school, another tenant, an ended or revoked grant and no grant are refused.
- **LG-4 Actor** PROVISIONAL: the actor is the real signed-in person; an impersonated request is refused before any grant is read. A grant that requires a second factor admits only with that factor proven on the session.
- **LG-5 Role-held acts** PROVISIONAL: creating, superseding and reading (the list, by id and in force) a level structure (`BP-ACADEMIC-LEVEL-001`), and creating, superseding, archiving and reading (the list, by id and in force) a subject (`BP-ACADEMIC-SUBJECT-001`), are held by the school administrator's current role grant at that school, as the first-school role catalogue gives it. No named grant is needed or read for these acts.
- **LG-6 Reads of a level structure and a subject** PROVISIONAL: the list and by-id reads admit the holder of LG-5 and change nothing. Every read is predicated by tenant and school, a record of another school answers not found, and a list is keyset-paged, 25 by default and at most 100, with a completeness cursor, and states its paging mode `LIVE_KEYSET`. Each read has an effect-free release catalogue entry citing its registered requirement; the entry admits nothing, and the release list, register and receipts are unchanged.
- **LG-7 The locale settings view** PROVISIONAL: `GET /settings/locale-policy` (the school's institution type, jurisdiction and curriculum variants, read by the two create forms) is a read of `BP-ACADEMIC-LEVEL-001` and admits the school administrator's current role grant at that school, with the same refusals. It changes nothing and has an effect-free release catalogue entry citing that requirement; the entry admits nothing.

### The provisional school-defined schema variant

PROVISIONAL (CTO ruling 2026-12-23, ledger BM-092; the admission decision and the name are the owner's to confirm before main). This section adds no register row, profile entry or migration.

- **VR-1 Withheld in a release-restricted runtime** PROVISIONAL: a variant on the closed list of provisional variants (one entry: `curriculum` / `SCHOOL-DEFINED` / version `1`) is neither offered by `GET /settings/locale-policy` nor adopted by a level structure or subject version (refused `LOCALE.VARIANT_UNAVAILABLE`) unless the runtime is marked not release-restricted: a missing or unknown marker, a production or hosted build and any answer other than exactly `false` withhold it. A variant that is not on the list behaves the same in every runtime. The list is empty before main.
- **VR-2 Seeded only where the backend says development or test** PROVISIONAL: the synthetic seed writes the variant row only when the backend answers `NODE_ENV` exactly `development` or `test`; an absent or unknown answer, or a backend that is not running, writes no variant. No migration writes it. A rerun changes nothing about an existing row.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal only, MUI v7; English only in the first profile (OWNER-UX-001-Q1). Existing pages in this feature's declared D4 paths (live repo, read-only evidence): `apps/portal/src/pages/settings/LocaleSettingsPage.tsx`, `CountriesManager.tsx`, `CountryPresetPage.tsx`, `TranslationsManager.tsx`, `ValidationRulesPage.tsx`, `PrivacySettingsPage.tsx`, `AdmissionNumberSettings.tsx`, `ContractOverrides.tsx`, `AccessibilitySettings*.tsx`, `NotificationPreferencesPage.tsx`, `SecuritySettings*.tsx`, `SessionManagement*.tsx`, `SubscriptionSettings.tsx` and `AISettings*.tsx`. Of these only the locale, country, translation, validation, privacy and admission-number pages bear on this feature; the AI, security, session, subscription and notification pages belong to other features.

| View | Content | States |
|---|---|---|
| Level structure | Version timeline, in-use indicator, supersede with effective date; institution-type banner; fixtures labelled "example only" | loading; empty "No levels yet"; error with request id; offline banner, nothing queued; denied; conflict (in use) |
| Subjects | List with code, name, curriculum version, status; duplicate-code message; archive keeps history | same set |
| Privacy contact console (disabled in V1) | Rights cases, erasure work items per copy, holds and exceptions, receipt | empty, in progress, partly complete (clearly), complete |
| Locale/country settings | Selected jurisdiction profile and variant versions; unsupported variants shown as "unavailable pending its own schema" | same set |
| Safeguarding | Separate per-domain views for authorized staff only; no combined learner or family summary exists | denied, empty |

Accessibility: WCAG 2.2 AA; versions and states conveyed by text and icon; keyboard-complete forms; no truncation of non-Latin names or labels; RTL readiness for later locales without layout assumptions (BP-GLOBAL-AC-008, 009).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Current state: `grade_levels` (`tenant_id`, nullable `organization_id`, `name`, `code`, numeric `level`, `education_level`, `is_active`; unique on tenant, organization and code) and `subjects` (`tenant_id` only, no `organization_id`; unique on tenant and code; `is_active`) have no version, effective-date or institution-type columns; `country_presets` exists for country configuration; the data-privacy deletion request is a tenant-level JSON row in `system_settings` (category `data_privacy`, key `deletion_request`) with `categories` defaulting to all.

Required target (migrations only; RLS on every table; `tenant_id` and `organization_id` on every tenant-scoped row; reversible):

| Table | Key columns | Constraints |
|---|---|---|
| `academic_level_structures` + `academic_levels` | `id`, `tenant_id`, `organization_id` (not null), `institution_type`, `schema_variant_id`, `version`, `effective_from`, `effective_to`, level rows (`code`, `name`, `ordinal`) | unique (tenant_id, organization_id, version); level code unique per structure; superseded versions immutable |
| `academic_subject_versions` | `id`, `tenant_id`, `organization_id` (new, not null), `code_normalized`, `name`, `curriculum_version`, `status`, `version`, `prior_version_id` | unique (tenant_id, organization_id, code_normalized) among non-archived; archive is a status change with history |
| `institution_schema_variants` | `id`, `kind` (curriculum, calendar, accreditor), `name`, `version`, `admitted_by_decision` | catalogue class: closed server-derived scope; no tenant wildcard |
| `jurisdiction_profiles` | `tenant_id`, `country_code`, `matrix_version`, `rights_deadline_policy_ref`, `retention_policy_ref` | values reference the counsel-approved matrix; no numeric default |
| `privacy_rights_cases` | `id`, `tenant_id`, `organization_id` (the ADR-006 leaf school acting as controller; not null), `subject_ref`, `requester_kind`, `authority_evidence_ref`, `logical_request_digest`, `clock_origin`, `state` | unique (tenant_id, logical_request_digest); neutral intake |
| `privacy_erasure_work_items` | `id`, `tenant_id`, `case_id`, `copy_kind`, `copy_ref`, `state`, `hold_ref`, `exception_ground` | state in (pending, completed, failed, lawfully_excepted); case completes only when all items are terminal |
| `privacy_legal_holds` | `id`, `tenant_id`, `subject_ref`, `ground`, `authority`, `expires_at` | append-only history |

Migration adds `organization_id` to subjects with a backfill that assigns the school from existing class/assignment references and quarantines subjects with no resolvable school, never defaulting them to tenant-wide. No generated Supabase types or client files are hand-edited.

---

## Security, Privacy & Offline

**PII and data classes:** rights-case data (identity evidence, requester kind) is high-sensitivity; safeguarding domain data (counselling, conduct, health, transport/location) is special-category or high-risk and never combined; level and subject definitions are not personal data.

**Audit events:** `academic.level.superseded`, `academic.subject.created|superseded|archived`, `privacy.case.opened|reconciled`, `privacy.erasure.planned|item.completed|item.failed|item.excepted|case.completed`, `privacy.hold.applied|released`, `safeguarding.cross_domain.denied` (identifier-free).

**Threats specific to this feature:** subject-existence probing through rights intake, impostor and unauthorized-agent requests, cross-tenant case access, silent partial erasure reported as complete, over-deletion of immutable history, cross-domain joins that mint a risk label, and curriculum fixtures accidentally treated as defaults for an unrelated institution type.

**Threats considered (STRIDE-level, per `SECURITY_SPEC.md`):** spoofing of the acting principal (actor always from the verified session, never from a body field); tampering with scope (tenant/school/resource ids in paths and bodies are untrusted); repudiation (append-only audit facts with actor, scope, operation id and request id); information disclosure (minimized projections, redacted logs and telemetry, uniform not-found for foreign resources); denial of service (pagination caps, per-route throttling, bounded payloads); elevation of privilege (no role-label authority, no operation reachable through a sibling capability).

**Offline (rule 6 of `CLAUDE.md`):** online-only. The portal's generic offline queue is disabled for the first-school profile (FIRST_SCHOOL_PORTAL_V1 section 6); this feature adds no service-worker cache, IndexedDB or localStorage business data and no replayable write. While the browser is offline the level structure screen MUST hide the loaded level structure versions and the in-force answer; a supersede draft that is already open stays on screen with what the user typed and MUST NOT be sent. Recovery point: every server-acknowledged commit is durable; unsaved form input on a lost device or tab is lost and the UI says so.

---

## Non-Functional Requirements

No numeric latency, byte, memory, battery or frame threshold is approved by `UX_SPEC.md` section 9 or any owner decision; this spec therefore invents none. Each threshold below is a profile-evidence item that stays OPEN until a release profile records it from measurement (decision owner: the release-profile approver at PROFILE-R1, 2026-11-06 latest).

Fixed constraints that do not wait for measurement:
- Every list endpoint is cursor-paginated with at most 100 rows per page and declares completeness (BP-PAGE-COMPLETENESS-001); no unbounded result set.
- Web surfaces meet WCAG 2.2 AA (BP-GLOBAL-AC-008); the supported-browser and device matrix is the one named by FIRST_SCHOOL_PORTAL_V1 section 7 (current Chrome or Edge on Windows laptops; current Chrome on a current, obtainable low-end Android phone, measured).
- Money uses exact decimal/minor units and one currency per amount; dates use the authoritative school timezone and calendar (BP-GLOBAL-AC-006).
- Sensitive data is minimized, purpose-bound, redacted from telemetry and retained or deleted under the approved data-class policy (BP-GLOBAL-AC-007); retention periods are planning values for counsel (LB-08), not set here.

Evidence the release profile must record per critical journey of this feature: representative device/OS and adverse network, warm/cold/cache states, percentile task time, error rate, transferred bytes and memory, the measurement method and raw trace, the abort threshold and its owner (`UX_SPEC.md` section 9, UX-BUDGET-AC-001).

Feature-specific constraints:
- **Scale (planning, profile section 9):** one school, up to 1,500 learners; level and subject sets are small (tens to low hundreds of rows) and read-mostly; the erasure inventory must handle copies across many tables in bounded, resumable batches.
- **Deadlines:** rights deadlines come only from the counsel-approved matrix (LB-08); no day-count is a default and none is asserted here. Clock origin, pause and resume rules are recorded per case.
- **Availability and RPO/RTO:** rights processing is asynchronous and resumable; an erasure work item is durable once recorded; backups age out on the schedule counsel accepts (LB-08-RIGHTS-INCIDENT requires the deletion period to exceed the longest backup age-out, or the procedure to purge those copies). Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** English only in the first profile; message catalogues, plural/gender formatting, RTL and script support are architectural requirements for later profiles, with fixtures for long names, multi-script text and RTL that must not corrupt identity or authoritative data (UX-LOCALE-AC-001).
- **Data retention:** per data-class and jurisdiction policy; this feature stores the policy reference and enforces whichever period the profile supplies.

---

## Observability & Operations

Every operation emits a redacted structured log line (operation id, request id, tenant and school as opaque ids, outcome class, latency; never request bodies, credentials, tokens or personal data), a counter and latency histogram by outcome, and an audit fact for protected mutations (BP-AUDIT-WRITE-001). Authorization denials are counted and logged without protected identifiers or payloads. Production signals follow BP-GLOBAL-AC-011: user-outcome success, failures, latency, traffic, saturation, queue and reconciliation age, and denials, without high-cardinality or personal-data labels. The alert owner is decided (the platform owner as solo on-call in school hours, OWNER-OPS-001-ONCALL) and alerts route through the OPS-ALERTING-001 provider; numeric alert thresholds and runbooks are profile evidence (LB-26) that stay OPEN until the owner sets them, and any recommended default in this file is a planning value; product analytics and session replay stay off for the first school (LB-26).

Feature-specific signals: counters for `academic.level.superseded`, `academic.subject.conflict` (duplicate code), `privacy.case.opened`, `privacy.erasure.item.failed`, `privacy.case.overdue` (by age bucket, never by subject) and `safeguarding.cross_domain.denied`. The user-outcome signal is time from case open to terminal state against the jurisdiction's deadline, reported as an aggregate. Alert thresholds, on-call and runbooks are OPEN (OWNER-OPS-001, LB-08-RIGHTS-INCIDENT: the privacy-incident runbook fields are left blank until counsel supplies them). Runbook entries: reconcile a duplicated rights case, re-run failed erasure items, apply or release a legal hold, recover a wrongly superseded level structure (append a corrective version). Support tooling: case lookup by case id only; no tool reads subject content.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---|---|---|---|---|
| Network loss during a write | Client request timeout or transport error; no response | Explicit offline/failed state; nothing is saved locally; message says unsaved input is lost if the tab or device is lost | Retry online with the same `intent_id`; the server returns the first outcome (zero-or-one effect) | User retries; if the outcome is indeterminate the UI shows status and reconciles on next load |
| Duplicate or replayed request | Idempotency key collides with an existing intent bound to the same operation, actor, scope and digest | Original result returned; no second record | `idempotency_key` bound to operation + intent + actor/scope + semantic digest; a different digest under the same key is a conflict | None needed; the duplicate is observable in the audit trail |
| Concurrent edit of one record | Version or compare-and-set mismatch | Conflict message naming the changed fields; the user's draft is kept on screen | One ordered outcome; the loser is never silently overwritten | User reloads and reapplies; history preserved |
| Lost response after commit | Client sees timeout though the server committed | Status lookup by intent id shows committed | Reconcile by `intent_id`; uncertainty never converts to a second effect | Read the committed state; no retry-driven duplication |
| Access revoked mid-flow | Authorization re-evaluated at each protected boundary; grant or session revoked | Next call returns the standard denial; screen shows the denied state and keeps no protected data | A revoked actor's in-flight intent is refused at commit, not honoured from a stale check | Re-grant through the grant workflow; sessions re-established through the BFF |
| Sibling-school or foreign-tenant identifier supplied | Scope predicate returns no row | Uniform not-found; no existence signal | No state change | None; denial counted and logged without identifiers |
| Rights intake retried or duplicated | Same logical request digest | Neutral receipt identical to the first | One case identity per logical request | None; the school contact sees one case |
| Erasure item fails at a provider or cache | Work item state `failed` with reason class | Case remains in progress; the failure is visible to the privacy contact | Items are idempotent per copy; completed items are not repeated | Retry the item; escalate to the provider process; record a lawful exception only with a ground |
| Legal hold applied mid-execution | Hold check before each destructive item | Remaining items move to `lawfully_excepted` or wait | A held item is never executed; the decision is audited | Release the hold, then resume |
| Level structure superseded while a membership write is in flight | Version compare-and-set | Conflict message; draft kept | Memberships keep their level reference; the new structure applies from its effective date | Retry against the new version |
| Duplicate subject code submitted concurrently | Unique index on normalised code per leaf | Duplicate message | One subject created | Edit the existing subject or choose another code |
| Revoked guardian or agent authority during a case | Authority re-verified at each transition | Case access denied; neutral message | In-flight actions are refused at commit | Re-verify authority or continue through the school-assisted path |

---

## Rollout, Migration & Feature Flags

Release-profile gating comes first: a requirement not named by an approved profile has no reachable success path (BP-RELEASE-AC-001), so this feature ships dark. Nothing is activated by deploying code; activation is the ADR-007 runtime envelope plus the owner's trust decisions (TRUST-R1 by 2026-10-30, TRUST-R2 by 2026-11-16, PROFILE-R1 by 2026-11-06), and no live Supabase action happens before development and testing are complete (owner policy 2026-09-29). Schema changes follow expand/contract: add nullable or new tables and backfill first, dual-read behind the flag, switch reads, then contract in a later release; every migration has a rehearsed rollback or forward-recovery path (BP-GLOBAL-AC-010). A kill switch disables the feature's routes server-side and leaves data intact.

Order: (1) add empty `academic_level_structures`/`academic_levels`, `academic_subject_versions`, `institution_schema_variants`, `jurisdiction_profiles` and the `privacy_*` tables with RLS and `tenant_id`; (2) add `organization_id` to subjects as nullable, backfill from class/assignment/timetable references, quarantine unresolved rows, then enforce not-null in a later release; (3) copy existing `grade_levels` into a first level-structure version per school, marking it `legacy`; (4) dual-read and compare; (5) switch level and subject reads/writes to the versioned model behind the flag; (6) leave `grade_levels.education_level` and `level` as read-only until contract; (7) rights intake and erasure ship dark and stay disabled in V1 per LB-08-RIGHTS-INCIDENT; they are enabled only by a profile after counsel accepts product-enforced workflows. Replace the tenant-wide `deletion-request` default of "all categories" with an explicit plan before it can be enabled. Flags: `academic.versioned-levels`, `academic.school-scoped-subjects`, `privacy.rights-cases`, each default off. Kill switch answers the standard disabled response and leaves data intact. Rollback: steps 1-4 are additive; step 5 is reversible by flag while the legacy tables are still written.

**Derived rows while journeys read the old tables (PROVISIONAL, BM-085; owner confirms before main).** The order above states steps 4 and 5 ("dual-read and compare", "switch ... reads/writes") and, until step 5, the attendance, grade and roster journeys read `grade_levels` and `subjects`, which no stored grant can write. So publishing writes them: in the publishing transaction, keyed by the record's stable identity and marked with its source.

- A published level structure writes one `grade_levels` row per level of that school (`code`, `name`, `level` = ordinal, `education_level` not stated, `source_record`). A later version updates the same rows by code and deactivates derived codes it drops; no row is deleted. A typed grade level with the same code is left untouched and unmarked.
- A published subject version writes the `subjects` row of its `subject_key` (`code`, `name`, `source_subject_key`, `source_organization_id`); archiving deactivates it. A code already held in the tenant by a typed subject or another school's derived subject is refused (`LOCALE.SUBJECT_CODE_TAKEN`, 409): schools never share a derived row.
- An archived subject's derived row stays, inactive, and keeps its code (PROVISIONAL, BM-143): that code cannot be published again in the tenant, and the refusal says it belonged to an archived subject. Releasing it would rewrite a row history points at.
- Stated limit (PROVISIONAL, BM-143): a level or subject change that takes effect after the school's current date, an archive with a later end date included, is refused (`LOCALE.FUTURE_EFFECTIVE_DATE_UNSUPPORTED`, 422) until effective-dated derivation is built; nothing about a derived row takes effect in the future.
- The old label routes refuse to edit, move, archive or delete a row that carries a source (`ACADEMIC.ROW_DERIVED`, 409).
- The database holds the same rule under every writer: only the publishing transaction changes a row with a source, and a delete passes only when its school or tenant is itself deleted. A backup restore that would replace a table holding such a row (or the academic years of a derived term) is refused before any write.

---

## Dependencies, Risks & Open Questions

**Upstream:** LB-04-FACTS (the school's country), LB-07-ACADEMIC (the school's calendar and curriculum values), LB-08 (counsel's legal and data-class matrix and the rights/incident decision), [Feature 21 — Identity relationships](feature-21-identity-relationships.md) (verified subject and guardian authority), [Feature 22 — Learner membership](feature-22-learner-membership.md) (memberships referencing levels); the sibling graph features BPA-RECORD-BOUNDARIES (calendar, cohort, enrolment), BPA-COUNTRY-PROFILES (locale contact, names, demographics) and BPB-SECURITY-PRIVACY-TELEMETRY (rights access, correction, restriction) own adjacent requirements. **Downstream:** grading and attendance policy configuration, timetable and report cards consume level and subject versions.

| Risk | Mitigation |
|---|---|
| Fixtures (CBC, KCSE, WAEC, a term calendar) leak in as defaults | Closed variant catalogue with explicit selection per institution type; a negative test for an unrelated institution type |
| Subjects are tenant-scoped, so schools in one tenant share definitions | Add leaf scope; backfill and quarantine; sibling-school tests |
| The tenant-level deletion request defaults to "all categories" | Replace with an explicit, reviewed erasure plan; keep disabled in V1 |
| Deadlines hard-coded from folklore (30 days, 72 hours) | Matrix-sourced values only; a static check fails numeric deadline constants in privacy code |
| Graph write paths omit `backend/src/academic` and `backend/src/gdpr` where the behaviour lives | OPEN below; anchors are placed in the nearest declared spec files until resolved |

| Open question | Owner | Due |
|---|---|---|
| Should this feature's graph write paths include `backend/src/academic` and `backend/src/gdpr` (the declared set only covers `backend/src/settings` and settings pages)? | Graph/boundary owner (PRODUCT_TASK_BOUNDARIES.json) | Before D3 starts |
| The school's country and legal matrix (rights deadlines, retention, lawful basis) | Owner (LB-04-FACTS) and counsel (LB-08) | Country 2026-10-16; matrix draft 2026-11-13 |
| The school's written curriculum, calendar and level structure | School via owner (LB-07-ACADEMIC) | 2026-11-06 |
| Whether counsel accepts manual rights handling for release 1 | Counsel via owner (LB-08-RIGHTS-INCIDENT) | Matrix draft 2026-11-13 |
| Which safeguarding domains, if any, a profile ever enables | Owner with safeguarding authority | Before any specialist-domain feature |
| OPEN: the rights-intake and level/subject throttle values in API Requirements are provisional engineering defaults; recommended default: keep them and lower, never raise, after the LB-34 measurement | Technical owner with the security owner | With the LB-34 staging load run, before PROFILE-R1 approval |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **O-11-1** (DECIDED). Who owns the first_name/last_name to full_name expand/contract on students, guardians, public_users and transport_drivers (BP-LOCALE-NAMES; README structural item)? **Decided value:** Feature 24 owns the shared name-migration helper and the full_name contract (single field, UTF-8, NFC, no assumption of two parts); each record owner adds its model under its own write paths (students: 22, guardians: 21, public_users: 21, transport_drivers: 38), as expand (add full_name, dual-write), backfill, dual-read, then contract (drop NOT NULL VarChar(100) on first_name/last_name) in a later release with zero readers. Until a model lands, BP-LOCALE-NAMES-AC-001 cannot be claimed for it and the single-part-name fixture stays red.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RIGHTS-MANUAL** (DECIDED-PENDING-EVIDENCE). Does counsel accept manual rights and incident handling for release 1 (24, 81, 83)? **Decided value:** Release 1 handles rights requests and incidents manually through the school as controller; BP-RIGHTS-* and BP-INCIDENT-MANAGE-001 stay disabled; the privacy-incident runbook carries the SECURITY_SPEC section 3 fields left blank until counsel fills them. The manual path never ships against counsel's objection. Evidence that changes it: counsel's matrix requiring a BrightPath rights-intake screen (then the BP-PRIVACY-RIGHTS-001 cells reopen under RG-C3).
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **LB-34** (DECIDED-PENDING-EVIDENCE). Rate-limit calibration: every provisional per-operation throttle a spec introduces (04, 08, 24, 28, 29 FR-032, 44, 54, 59, 64, 68, 69 FR-012, 75, 84, 89) plus the live tiers. **Decided value:** Adopt each spec's stated value as the provisional planning value, implemented as a per-route @Throttle override read from configuration, on the shared PostgresThrottlerStorage across Vercel instances, fail-closed on counter-store failure, answering 429 with Retry-After and a neutral body. Live tiers stay short 5/1 s, medium 30/10 s, long 120/60 s. Calibration rule: after the LB-34 staging load run a value may be lowered freely and raised only by a recorded decision citing the measurement; final values are frozen in the release receipt. Named values: alumni writes 20/min per principal and 300/h per tenant (44); payroll 10/10/5 per principal per hour (29); LMS offline preload 10/h and renewals 30/h per principal (69); provider prompts 3 per payer per 10 min, 30 per tenant per min, payouts/mandates 10 per approver per hour (75); barcode lookups 60/min per principal (59). Evidence that changes it: the LB-34 staging load run (150 staff on one address, credential-stuffing test).
- **LB-04-FACTS** (OWNER-ONLY). Which real school pilots first and in which country (11, 28 Q1, 29 Q1, 62 Q2, 74, 49 Q2, 24)? **Decided value:** Owner-only fact: name the school's country by 2026-10-16 and its legal identity by 2026-10-23. Everything else (timezone, currency, language, jurisdiction, regulator) derives from it or comes from the principal. Until then no production cohort, and LB-07, LB-08, LB-29 and the cohort fields cannot finish. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-02-2** (DECIDED). Does a letter/descriptor mapping belong to feature 02 or to locale policy (24)? **Decided value:** Feature 02: the mapping is versioned profile data referenced by the assessment policy version; feature 24 supplies only locale display labels.
- **O-24-5** (DECIDED). Which safeguarding domains, if any, a profile ever enables. **Decided value:** None in release 1; a safeguarding domain needs a named safeguarding authority, counsel's matrix and its own family contract.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Every executable anchor of this feature is a Jest case in the backend. The acceptance criteria are server-boundary invariants (scope refusal, idempotency, concurrency, append-only history, no automatic consequence), and under CLAUDE.md rule 8 and ADR-006 client guards and screens are presentation controls only, so NestJS is the authoritative surface that must prove them; the graph also declares no `.test.tsx`, Playwright or Flutter test path for these tasks. A portal state or accessibility anchor would need a UI-provable criterion plus a Vitest file under `new_paths` in `features/anchors/<FEATURE-ID>.json`; none is invented here, and the screen states in the Screen Requirements section are verified by the accessibility checks below and the D4/D5 review rather than by an anchor. Pyramid and ownership by graph task:

| Layer | Graph task | What it proves | Anchor files (count of cases) |
|---|---|---|---|
| Specification trace | PRODUCT-D1-BPA-LOCALE-POLICY | every requirement and AC of this file is traceable to PRODUCT_SPEC (SPEC-CASE requirement-trace) | `requirement-trace` (12) |
| Unit: policy helper | PRODUCT-D2-BPA-LOCALE-POLICY | the nonactivating, versioned policy-input and target-contract boundary behaves per the AC without enabling any operation | `backend/src/common/graph-locale-policy-policy-helper.spec.ts` (12) |
| Unit and contract: server trust/data primitives | PRODUCT-D3-BPA-LOCALE-POLICY | DTO validation, explicit tenant/school/resource predicates, idempotency and OpenAPI contract of the server primitives | `backend/src/settings/dto/settings-audit-logs-query.dto.spec.ts` (1); `backend/src/settings/settings-data-privacy.controller.spec.ts` (7); `backend/src/settings/settings-system.controller.spec.ts` (2); `backend/src/settings/settings.controller.spec.ts` (2) |
| Integration: joined journey | PRODUCT-D4-BPA-LOCALE-POLICY | primitives compose into the admitted portal journeys with the right states and no direct provider access | `backend/src/settings/audit-logs-read.helper.spec.ts` (1); `backend/src/settings/settings-data-privacy.service.spec.ts` (7); `backend/src/settings/settings-system.service.spec.ts` (2); `backend/src/settings/settings.service.spec.ts` (2) |
| Acceptance, adverse and mutation | PRODUCT-D5-BPA-LOCALE-POLICY | the AC holds in the target environment, adverse cases are refused, and each controlling check fails when mutated | `backend/src/common/graph-locale-policy-acceptance.spec.ts` (12) |

Gates that must pass before any anchor is claimed (CLAUDE.md verification battery; no result is claimed by this spec):
- Backend authoritative run: verify `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; coverage gate 99/99/99/81 (lines/statements/functions/branches).
- Fast mirror `bash scripts/ci-local-gates.sh`, including the `tsc` gate (ts-jest is transpile-only, so type errors do not fail unit tests), lint, the god-file caps and the semgrep invariants ratchet (`bash scripts/semgrep-invariants-ratchet.sh`; the finding count may never exceed `.semgrep-baseline`).
- OpenAPI freshness: `cd backend && npm run swagger:export`; the `openapi-freshness` gate fails a PR that changes controllers or DTOs without the regenerated `backend/openapi.json`; the TypeScript and Dart projections are regenerated only by the pinned scripts.
- Portal pages touched by D4: `pnpm --filter @brightpath/portal test` (Vitest), MUI only, no direct Supabase business-data calls.
- Mutation proof for every controlling check (BP-GLOBAL-AC-012): revert the guard, watch the anchor fail, restore, watch it pass; the receipt is retained with the anchor, and no skip, mask or implementation-authored assertion is sole proof.
- Real database: migrations and RLS are exercised against a disposable PostgreSQL through the canonical runner, with the non-bypassing role used for RLS negatives and the service role used to prove the backend adds its own predicates; where the runner cannot supply it the item stays OPEN rather than being mocked.
- Load, device and network budgets: profile evidence (UX_SPEC section 9), OPEN until measured; Flutter and device tests are not applicable to the first-school profile.

Feature-specific cases D3 to D5 must contain: (1) in-use supersession with before/after snapshot of memberships, grades and labels; (2) cross-school level/subject reuse and sibling-school subject code independence; (3) institution-type mismatch with CBC/KCSE/WAEC fixtures against a tertiary/TVET school; (4) neutral rights-intake responses compared byte-for-byte across existing, absent, cross-tenant and impostor requesters, plus replay to one case identity; (5) erasure with a legal hold, a settled payment and a published grade asserting append-only correction and per-copy receipts, partial failure and retry; (6) a static check that no numeric deadline constant exists in privacy code; (7) a negative test and static check that no cross-domain joined label or automatic external report exists. Load: erasure batch behaviour at planning scale for resumability; no latency figure asserted (OPEN).

---

## DevSecOps & Supply Chain

STRIDE per operation family (mitigations name the control that the anchors prove):

| Operation family | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Level and subject configuration | Actor from the verified session; leaf from the principal | Versioned and effective-dated; unique normalised code per leaf; in-use check in the same transaction | Audit of each version with actor and reason | School-scoped reads; no cross-school listing | Bounded list sizes; throttled writes | Configuration capability separate from grading and enrolment capabilities |
| Rights intake | Identity-opaque; subject or authorized agent verified out of band | Logical request digest prevents duplicate cases | Case transitions audited with clock origin | Neutral receipt; no subject-existence signal; cross-tenant indistinguishable | Per-IP and per-principal throttles that do not reveal accounts | Intake cannot read records; agent authority required for third parties |
| Erasure execution | Approver and executor are distinct verified actors | Work items idempotent per copy; plan immutable once approved | Every item and exception audited | Receipts list copies, not content | Resumable bounded batches | Execution cannot exceed the approved plan; holds are checked before each item |
| Safeguarding domains | Per-domain capability tied to the verified principal | No derived label store exists to tamper with | Cross-domain denials audited | No cross-domain join or export | Bounded domain queries | No capability spans domains; no automatic external report path |

OWASP API Security Top 10 (2023) mapping: API1 broken object-level authorization and API5 broken function-level authorization are answered by the explicit tenant/school/resource predicate plus capability per operation and the uniform not-found; API2 broken authentication by the ADR-005 BFF session (opaque HttpOnly cookie, CSRF contract, no provider token in browser JavaScript); API3 broken object property-level authorization by per-partition response allowlists and DTO whitelisting; API4 unrestricted resource consumption by pagination (max 100), bounded payloads and per-route throttling (limits are provisional until LB-34); API6 unrestricted access to sensitive business flows by idempotent, reviewed workflows; API7 SSRF is not applicable (no server-side fetch of caller URLs in this feature); API8 security misconfiguration by Helmet and the SECURITY_SPEC header policy; API9 improper inventory management by OpenAPI as the single operation inventory and release-profile discovery (LB-12); API10 unsafe consumption of APIs by treating any provider data as untrusted and unverified until reconciled.

Tooling and supply chain: the semgrep rules live in `.claude/semgrep/brightpath-invariants.yml` and run as a ratchet; new invariants for this feature are added there, never as one-off scripts. Secrets are never in code, fixtures or logs; provider credentials stay in custody outside this feature and rotate through the provider-custody process. This feature introduces no new third-party dependency by design; if D3 needs one, record licence, maintenance status, known CVEs and a pinned lockfile entry first, and regenerate the SBOM (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`). Service roles are least-privilege: the backend `service_role` is used only through the Prisma service with explicit predicates, and no client receives a service key. A signed-release impact exists only through ADR-007: this feature adds catalogue operations that stay unlisted until the owner's trust decisions.

Dependencies: none new. Semgrep rules to add under `.claude/semgrep/brightpath-invariants.yml`: fail any numeric day-count deadline in privacy code, any `deleteMany` on subject data outside the erasure work-item executor, any import that joins counselling, conduct and transport/location models in one query, and any read of `subjects` without a leaf predicate. Secrets: none handled; rights-case authority evidence references are stored as opaque references, never as raw identity documents.

---

## Code Quality & Consistency

Layering is controller -> service -> helper: controllers validate DTOs and delegate (cap 150 lines), services orchestrate (cap 200 lines), and scope predicates, transitions and policy rules live in extracted `-helper.ts` / `-guard.ts` files (uncapped); portal sources stay under 300 lines per file by extracting components and hooks. The god-files guard denies growing an over-limit file, so plan edits under the caps. Errors use the registered error envelope and codes (BP-ERROR-CONTRACT-001); ids follow BP-IDENTIFIER-CONTRACT-001. Never hand-edit generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, generated OpenAPI clients); regenerate through the pinned scripts and review the whole diff. Naming follows the existing module conventions (`<module>.controller.ts`, `<module>-<concern>.helper.ts`, DTOs under `dto/` with `*.dto.spec.ts`).

Existing modules to reuse and extend (from the D3 write paths): `backend/src/settings`, `backend/src/settings/dto`. Reuse `common/organization-scope.helper`, `common/keyset-pagination.helper` and `common/tenant-timezone.util` rather than re-implementing scope, paging or timezone logic.

Concrete reuse: keep `settings` helpers for tenant-timezone/currency decorators (`IsIanaTimezone`, `IsCanonicalCurrencyCode`) and `audit-logs-read.helper.ts` as patterns; `gdpr-erasure.service.ts` and its guards (`gdpr-erasure-subject.guard`, `gdpr-subject-organization.guard`, `gdpr-erasure-authority.helper`) are the nearest existing rights code and should be extended rather than duplicated, subject to the write-path question; put level/subject versioning in new `academic-level-version.helper.ts` and `academic-subject-version.helper.ts` rather than growing existing controllers. Portal settings pages must be split below 300 lines per file as they change.

---

## UX Content, Design System & Accessibility

Web uses MUI v7 only (`sx` or `styled()`, no Tailwind in new code) with the portal theme tokens; native Material 3 is not in scope for the first-school profile. Information architecture follows ROUTE_CLASSIFICATION.md (admin workflows under `/portal/*`); navigation and discovery show only operations the active release profile lists, and a deep link to a disabled operation is denied by the server. Copy is plain language: every error says what happened and what to do next, never blames the user and never exposes internal ids or provider text (UX_SPEC). Required screen states for every view: loading, empty, partial, error, offline, stale, denied, conflict, success. Localisation and RTL readiness: strings externalised, no concatenated sentences, plural and gender formatting through the message system, long and multi-part names and non-Latin scripts supported, dates and numbers formatted by locale in the school timezone; the first profile ships English only (OWNER-UX-001). Responsive and low-bandwidth: usable at phone width on a current low-end Android in Chrome, no unbounded lists or images, skeletons instead of spinners that hide layout, and no feature depends on a service worker.

Accessibility checks (WCAG 2.2 AA, BP-GLOBAL-AC-008) and how they are tested: keyboard-only completion of each journey (Vitest plus manual script), accessible names, roles and live regions for status and conflict messages (testing-library queries by role), colour contrast of tokens (design token check), target size at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), focus order and focus return for dialogs, reduced motion, screen-reader pass on the primary journeys (NVDA with Chrome) recorded as profile evidence, and error identification in text rather than colour alone.

Copy examples: example banner "These are example names only. Your school chooses its own."; unsupported variant "This programme type is not available yet."; in-use change "This level is in use. Your change applies from the date you choose; past records keep their old name."; rights receipt "Completed for 6 of 8 places. 2 places are kept because the law requires it. See the list." Rights and safeguarding screens use calm, non-alarming wording and never present a risk score.

---

## Compliance & Data Governance

Governing decisions are LB-08 (legal and privacy matrix, retention, lawful basis, rights handling) and the planning default of a standalone, staff-only, English-medium day school whose country is the owner's one outstanding fact (LB-04-FACTS). No legal period, lawful basis or cross-border conclusion is asserted here; each is a planning value for counsel. The platform principles that apply to every data class below: minimise at collection, bind to a purpose, redact from telemetry, encrypt as required, retain and delete under the approved data-class policy, and keep an audit trail of protected mutations (BP-GLOBAL-AC-007).

| Data class | Treatment |
|---|---|
| Rights-case data (requester identity evidence, authority evidence) | High sensitivity; stored as opaque references; visible only to the school privacy contact and operator under audit; retention per matrix |
| Level and subject definitions | School configuration, not personal data |
| Safeguarding-domain data (counselling, conduct, health, transport/location, boarding) | Special-category or high-risk; separate domains, audiences and retention; never combined into labels |
| Jurisdiction profile | Policy references to counsel's matrix |
| Audit facts | Opaque ids and operation names |

Lawful basis and consent: consent is used only when valid, specific, informed, age- and authority-appropriate, versioned and withdrawable (BLUEPRINT.md 15.8); not a blanket enrolment checkbox. Retention and deletion: per matrix; backups age out on counsel's accepted schedule or are purged on request (LB-08-RIGHTS-INCIDENT). Subject access and export: separate requirements (BPB-SECURITY-PRIVACY-TELEMETRY); handled manually through the school in V1. Cross-border transfer: the region is chosen once after counsel's transfer analysis (J-C06; LB-08-SUBPROCESSORS); OPEN until then. Processor obligations: Vercel and Supabase and the listed subprocessors under counsel's agreement. "Anonymised" claims require re-identification analysis.

---

## Documentation & Support

API documentation is the generated OpenAPI/Swagger from DTO and decorator metadata (`backend/openapi.json`); every new endpoint carries summary, DTO schemas, error responses and an example. Docs to update in the same change as the code: `docs/architecture/ROUTE_CLASSIFICATION.md` for new portal routes, `docs/architecture/RBAC.md` for the capability additions, `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` only through the governed graph process, and the living reference for the feature. Release notes name the profile row and state plainly whether the operation is enabled. Training material and support routes are written only for operations the active profile enables. For the first school, the level and subject rows are list A (proposed ENABLED): if PROFILE-R1 approves rows 16 and 17, the school administrator guide for levels and subjects and its support route ship with the release and are a release-readiness item; the rights and safeguarding rows are disabled, so no end-user guide ships for them.

When enabled: a school administrator guide for levels and subjects ("enter your own structure"), and a privacy-contact runbook for rights cases whose deadline, clock-origin and escalation fields stay blank until counsel supplies them (LB-08-RIGHTS-INCIDENT). The Blueprint reconciliation records that fixtures are examples only.

---

## Blueprint Reconciliation

Normative spans: BLUEPRINT.md 2.4 (versioned core-school configuration, membership capacity), 6.1 (versioned academic configuration with explicit scope predicates), 12.7 (privacy, residency and safeguarding: purpose-specific relationships; independent safeguarding gates; no automatic police report, truancy or dangerousness inference), 12.8 (core-school academic configuration is not a universal African curriculum; CBC, KCSE, WAEC and one term calendar are fixtures only), 15.8 (rights workflows) and 17.12 (correction never mutates immutable history; "delete all" is not a safe generic transition).

**Resolved points**
- Blueprint 12.8 and PRODUCT_SPEC BP-BLUEPRINT-0351-R01/R02 agree: examples are fixtures, variants are explicitly selected. FIRST_SCHOOL_PORTAL_V1 does not contradict this: it enables level and subject definitions entered by the school from its own calendar (LB-07-ACADEMIC) and names no curriculum.
- Blueprint 15.8 and 17.12 say a fixed 30-day or 72-hour rule is not a default; LB-08-RIGHTS-INCIDENT writes no numbers and defers them to counsel. Consistent. Resolved: deadlines come from the matrix only.
- The Blueprint implies product-enforced, identity-verified rights workflows, while LB-08-RIGHTS-INCIDENT disables the rights rows for release 1 and handles requests manually through the school. Not a contradiction of requirements: the profile narrows which rows are enabled. Resolved: the requirements stay as specified; the V1 manual branch is a planning assumption conditional on counsel, not a legal conclusion (J-C21).

**Contradictions between the live code and the Blueprint spans**
- `subjects` is tenant-scoped only (no leaf scope), against 6.1 and BP-ACADEMIC-SUBJECT-AC-001 school scope.
- `grade_levels` carries no version or effective dates, against 2.4/6.1 effective-dated versions and immutable history.
- The settings deletion request defaults to all categories and is tenant-level, against 17.12 "delete all is not a safe generic transition" and the subject-level, copy-by-copy plan the rights requirements need.

**OPEN items**
- OPEN (decision id `DECISION::BP-RIGHTS-INTAKE-001`): the country's approved deadline clock and the intake channels are undecided until counsel's matrix exists (LB-08).
- OPEN (decision id `DECISION::BP-RIGHTS-ERASE-001`): whether counsel accepts the manual-through-the-school branch for release 1 (LB-08-RIGHTS-INCIDENT).
- OPEN (decision id `DECISION::BP-ACADEMIC-LEVEL-001`): the first school's institution type and level structure (LB-04, LB-07-ACADEMIC); no curriculum is assumed.
- OPEN (decision id `DECISION::BP-SAFEGUARDING-DOMAIN-BOUNDARY-001`): which safeguarding domains are ever activated and by which authority.

### Source candidates and spans (from BLUEPRINT_RECONCILIATION.json)

| Candidate | Outcome | Disposition | Carried by |
|---|---|---|---|
| `BP-CAND-0050` | Academic configuration and memberships preserve effective versions and capacity. | ACCEPTED | BP-ACADEMIC-LEVEL-001 (FR-012), BP-ACADEMIC-SUBJECT-001 (FR-013) |
| `BP-CAND-0349` | Guardian, payer, pickup and emergency relationships grant different purpose scopes. | ACCEPTED | BP-RIGHTS-ERASE-001 (FR-014), BP-RIGHTS-INTAKE-001 (FR-015) |
| `BP-CAND-0350` | Specialist safeguarding does not become automated punitive inference. | ACCEPTED | BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 (FR-016) |
| `BP-CAND-0351` | Curriculum and institution schemas are versioned variants rather than universal defaults. | ACCEPTED | BP-ACADEMIC-LEVEL-001 (FR-012), BP-ACADEMIC-SUBJECT-001 (FR-013) |
| `BP-CAND-0434` | Execute identity-verified privacy rights across copies while preserving legally required history. | ACCEPTED | BP-RIGHTS-ERASE-001 (FR-014), BP-RIGHTS-INTAKE-001 (FR-015) |
| `BP-CAND-0489` | Append corrections and reconcile privacy-rights copies without deleting protected history generically. | ACCEPTED | BP-RIGHTS-ERASE-001 (FR-014) |

| Span | BLUEPRINT.md location | Classification | Excerpt | Candidate |
|---|---|---|---|---|
| `BP-SPAN-0075` | ## 2.3 Identity, principal, membership and relationships > ## 2.4 Learner and core-school academic aggregates | NORMATIVE | Core-school configuration versions academic year/term, grade/level, subject, class/cohort, teacher/subject/class assignments, grading scale and assessment rules. A class membership/enrollment is exact for tenant, leaf school... | `BP-CAND-0050` |
| `BP-SPAN-0287` | # 6. Academic Operations > ## 6.1 Versioned academic configuration | NORMATIVE | An authorized school configures academic period/calendar, level, subject, cohort/class, room/resource, staff assignment, assessment policy and grading policy as effective-dated versions. Every record and query carries explicit... | `BP-CAND-0050` |
| `BP-SPAN-0547` | ## 12.6 Communications and reach > ## 12.7 Privacy, residency and safeguarding | NORMATIVE | Guardian, payer, pickup and emergency-contact relationships are purpose-specific and custody/safeguarding restrictions override stale access. Consent is not a blanket enrollment checkbox; minor/adult authority and withdrawal are... | `BP-CAND-0349` |
| `BP-SPAN-0548` | ## 12.6 Communications and reach > ## 12.7 Privacy, residency and safeguarding | NORMATIVE | Emergency, conduct, health, counseling, boarding, transport and location capabilities have independent safeguarding/threat/privacy gates. Software does not automatically report to police, infer truancy or dangerousness, or... | `BP-CAND-0350` |
| `BP-SPAN-0550` | ## 12.7 Privacy, residency and safeguarding > ## 12.8 Curriculum, assessment and institutional diversity | NORMATIVE | Core-school academic configuration is not a universal African curriculum. National/external exams, tertiary programmes/registration/transcripts/research, TVET competency/accreditor workflows, religious/community requirements and... | `BP-CAND-0351` |
| `BP-SPAN-0680` | ## 15.7 Durable audit and observability > ## 15.8 Privacy, legal and data rights | NORMATIVE | Consent is used only when valid, specific, informed, age/authority appropriate, versioned and withdrawable. Access/correction/restriction/deletion/export workflows reverify requester and tenant/relationship, minimize output... | `BP-CAND-0434` |
| `BP-SPAN-0769` | ## 17.11 Subscription/profile and account pending decisions > ## 17.12 Correction, deletion and incident workflows | NORMATIVE | Correction never mutates immutable money, academic, audit or provider history in place; it appends a new fact/projection and links the superseded version. Rights/ deletion cases inventory primary data... | `BP-CAND-0489` |

### Requirement decisions (from BLUEPRINT_REQUIREMENT_DECISIONS.json)

| Requirement | Decision id | Disposition | Register parent | Source refs | Candidates |
|---|---|---|---|---|---|
| `BP-ACADEMIC-LEVEL-001` | `DECISION::BP-ACADEMIC-LEVEL-001` | APPROVED_REQUIREMENT | BP-ACADEMIC-SCHOOL-001 | BLUEPRINT.md§6\|BLUEPRINT.md§7\|BLUEPRINT.md§17.3-17.5 | BP-CAND-0050, BP-CAND-0351 |
| `BP-ACADEMIC-SUBJECT-001` | `DECISION::BP-ACADEMIC-SUBJECT-001` | APPROVED_REQUIREMENT | BP-ACADEMIC-SCHOOL-001 | BLUEPRINT.md§6\|BLUEPRINT.md§7\|BLUEPRINT.md§17.3-17.5 | BP-CAND-0050, BP-CAND-0351 |
| `BP-RIGHTS-ERASE-001` | `DECISION::BP-RIGHTS-ERASE-001` | APPROVED_REQUIREMENT | BP-PRIVACY-RIGHTS-001 | BLUEPRINT.md§15.8 | BP-CAND-0349, BP-CAND-0434, BP-CAND-0489 |
| `BP-RIGHTS-INTAKE-001` | `DECISION::BP-RIGHTS-INTAKE-001` | APPROVED_REQUIREMENT | BP-PRIVACY-RIGHTS-001 | BLUEPRINT.md§15.8 | BP-CAND-0349, BP-CAND-0434 |
| `BP-SAFEGUARDING-DOMAIN-BOUNDARY-001` | `DECISION::BP-SAFEGUARDING-DOMAIN-BOUNDARY-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§12\|BLUEPRINT.md#BP-CAND-0350 | BP-CAND-0350 |

Every decision above carries `implementation_approval: false`, `activation_approval: false` and `canonical_blueprint_admission: false`; none selects a policy value, provider, threshold or profile. Draft status of this file follows from that.

---

## Acceptance Criteria (Gherkin)

### US-24.1 — Define the school's grade/level structure as an approved, versioned variant

#### Scenario: Institution-type mismatch, cross-school reuse and in-use change cannot corrupt current memberships or historical labels (BP-ACADEMIC-LEVEL-AC-001)
*   **Given** a school administrator at leaf S1 of an institution type selected for the school, and a level structure already referenced by an active membership
*   **And** the operation or boundary of `BP-ACADEMIC-LEVEL-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: create/supersede one approved school grade/level structure
*   **Then** institution-type mismatch, cross-school reuse and in-use change cannot corrupt current memberships or historical labels

#### Scenario: CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution (BP-BLUEPRINT-0351-R01-AC-001)
*   **Given** a school administrator at leaf S1 of an institution type selected for the school, and a level structure already referenced by an active membership
*   **And** the operation or boundary of `BP-ACADEMIC-LEVEL-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: create/supersede one approved school grade/level structure
*   **Then** CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution
*   **And** each schema/version and accreditor contract is explicitly selected and independently admitted

---

### US-24.2 — Define subjects as school-scoped, versioned definitions

#### Scenario: Duplicate code/name, curriculum-version change and in-use archive preserve referenced history and school scope (BP-ACADEMIC-SUBJECT-AC-001)
*   **Given** a school administrator at S1, a sibling leaf S2 in the same tenant, and a subject with recorded grades
*   **And** the operation or boundary of `BP-ACADEMIC-SUBJECT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: create/supersede one school subject definition
*   **Then** duplicate code/name, curriculum-version change and in-use archive preserve referenced history and school scope

#### Scenario: CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution (BP-BLUEPRINT-0351-R02-AC-001)
*   **Given** a school administrator at S1, a sibling leaf S2 in the same tenant, and a subject with recorded grades
*   **And** the operation or boundary of `BP-ACADEMIC-SUBJECT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: create/supersede one school subject definition
*   **Then** CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution
*   **And** each schema/version and accreditor contract is explicitly selected and independently admitted

---

### US-24.3 — Open an identity-opaque privacy-rights case

#### Scenario: Duplicate, impostor, guardian/agent authority, cross-tenant subject, inaccessible channel (BP-RIGHTS-INTAKE-AC-001)
*   **Given** a verified subject, an unrelated guardian, and a country profile with an approved rights deadline
*   **And** the operation or boundary of `BP-RIGHTS-INTAKE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: open/reconcile one identity-opaque rights case
*   **Then** duplicate, impostor, guardian/agent authority, cross-tenant subject, inaccessible channel and deadline-clock cases expose no subject existence and produce one case identity

#### Scenario: Revoked custody removes relevant access despite an old enrollment consent box (BP-BLUEPRINT-0349-R03-AC-001)
*   **Given** a verified subject, an unrelated guardian, and a country profile with an approved rights deadline
*   **And** the operation or boundary of `BP-RIGHTS-INTAKE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: open/reconcile one identity-opaque rights case
*   **Then** revoked custody removes relevant access despite an old enrollment consent box
*   **And** rights/deletion preserves lawful immutable history and uses the exact country's approved deadline

#### Scenario: Submit a rights request as an unrelated guardian and then as the verified subject with a legal hold (BP-BLUEPRINT-0434-R01-AC-001)
*   **Given** a verified subject, an unrelated guardian, and a country profile with an approved rights deadline
*   **And** the operation or boundary of `BP-RIGHTS-INTAKE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: open/reconcile one identity-opaque rights case
*   **Then** submit a rights request as an unrelated guardian and then as the verified subject with a legal hold
*   **And** deny the former and return a copy-by-copy completed or lawful-restriction receipt for the latter

---

### US-24.4 — Execute an approved erasure or minimization plan across the complete inventory

#### Scenario: Legal hold/retention conflict, immutable correction, provider/cache/device/backup/tombstone, retry (BP-RIGHTS-ERASE-AC-001)
*   **Given** a verified subject with a legal hold, a settled payment, a published grade and copies in cache, search, provider and backup inventories
*   **And** the operation or boundary of `BP-RIGHTS-ERASE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: execute one approved erasure/minimization plan across the complete data inventory
*   **Then** legal hold/retention conflict, immutable correction, provider/cache/device/backup/tombstone, retry and partial failure remain visible until every work item is complete or lawfully excepted

#### Scenario: Revoked custody removes relevant access despite an old enrollment consent box (BP-BLUEPRINT-0349-R04-AC-001)
*   **Given** a verified subject with a legal hold, a settled payment, a published grade and copies in cache, search, provider and backup inventories
*   **And** the operation or boundary of `BP-RIGHTS-ERASE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: execute one approved erasure/minimization plan across the complete data inventory
*   **Then** revoked custody removes relevant access despite an old enrollment consent box
*   **And** rights/deletion preserves lawful immutable history and uses the exact country's approved deadline

#### Scenario: Submit a rights request as an unrelated guardian and then as the verified subject with a legal hold (BP-BLUEPRINT-0434-R05-AC-001)
*   **Given** a verified subject with a legal hold, a settled payment, a published grade and copies in cache, search, provider and backup inventories
*   **And** the operation or boundary of `BP-RIGHTS-ERASE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: execute one approved erasure/minimization plan across the complete data inventory
*   **Then** submit a rights request as an unrelated guardian and then as the verified subject with a legal hold
*   **And** deny the former and return a copy-by-copy completed or lawful-restriction receipt for the latter

#### Scenario: Correct a payment or published grade and request generic deletion (BP-BLUEPRINT-0489-R02-AC-001)
*   **Given** a verified subject with a legal hold, a settled payment, a published grade and copies in cache, search, provider and backup inventories
*   **And** the operation or boundary of `BP-RIGHTS-ERASE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: execute one approved erasure/minimization plan across the complete data inventory
*   **Then** correct a payment or published grade and request generic deletion
*   **And** append linked correction and reconcile lawful copies/holds rather than overwrite or delete immutable history

---

### US-24.5 — Specialist safeguarding never becomes automated punitive inference

#### Scenario: Transport/location, counseling and conduct data cannot combine into a dangerousness label or automatic police report (BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001)
*   **Given** one learner with records in transport/location, counselling and conduct domains held by different authorized staff
*   **And** the operation or boundary of `BP-SAFEGUARDING-DOMAIN-BOUNDARY-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the controlled boundary is exercised, including by operations outside the granted capability set (outcome under test: specialist safeguarding does not become automated punitive inference)
*   **Then** transport/location, counseling and conduct data cannot combine into a dangerousness label or automatic police report
*   **And** each emergency/health operation requires its own authority and escalation policy

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPA-LOCALE-POLICY.json`. D1 rows prove the specification trace; D2 the nonactivating policy-input and target-contract boundary; D3 the server trust/data primitive; D4 the joined journey across admitted surfaces; D5 target acceptance, adverse cases, mutation and recovery evidence.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| US-24.1 Institution-type mismatch, cross-school reuse and in-use change cannot corrupt current memberships or historical labels | PRODUCT-D1-BPA-LOCALE-POLICY | BP-ACADEMIC-LEVEL-001 | BP-ACADEMIC-LEVEL-AC-001 | `SPEC-CASE requirement-trace` |
| US-24.1 CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution | PRODUCT-D1-BPA-LOCALE-POLICY | BP-ACADEMIC-LEVEL-001 | BP-BLUEPRINT-0351-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-24.2 Duplicate code/name, curriculum-version change and in-use archive preserve referenced history and school scope | PRODUCT-D1-BPA-LOCALE-POLICY | BP-ACADEMIC-SUBJECT-001 | BP-ACADEMIC-SUBJECT-AC-001 | `SPEC-CASE requirement-trace` |
| US-24.2 CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution | PRODUCT-D1-BPA-LOCALE-POLICY | BP-ACADEMIC-SUBJECT-001 | BP-BLUEPRINT-0351-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-24.4 Legal hold/retention conflict, immutable correction, provider/cache/device/backup/tombstone, retry | PRODUCT-D1-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-RIGHTS-ERASE-AC-001 | `SPEC-CASE requirement-trace` |
| US-24.4 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D1-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-BLUEPRINT-0349-R04-AC-001 | `SPEC-CASE requirement-trace` |
| US-24.4 Submit a rights request as an unrelated guardian and then as the verified subject with a legal hold | PRODUCT-D1-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-BLUEPRINT-0434-R05-AC-001 | `SPEC-CASE requirement-trace` |
| US-24.4 Correct a payment or published grade and request generic deletion | PRODUCT-D1-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-BLUEPRINT-0489-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-24.3 Duplicate, impostor, guardian/agent authority, cross-tenant subject, inaccessible channel | PRODUCT-D1-BPA-LOCALE-POLICY | BP-RIGHTS-INTAKE-001 | BP-RIGHTS-INTAKE-AC-001 | `SPEC-CASE requirement-trace` |
| US-24.3 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D1-BPA-LOCALE-POLICY | BP-RIGHTS-INTAKE-001 | BP-BLUEPRINT-0349-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-24.3 Submit a rights request as an unrelated guardian and then as the verified subject with a legal hold | PRODUCT-D1-BPA-LOCALE-POLICY | BP-RIGHTS-INTAKE-001 | BP-BLUEPRINT-0434-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-24.5 Transport/location, counseling and conduct data cannot combine into a dangerousness label or automatic police report | PRODUCT-D1-BPA-LOCALE-POLICY | BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 | BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001 | `SPEC-CASE requirement-trace` |
| US-24.1 Institution-type mismatch, cross-school reuse and in-use change cannot corrupt current memberships or historical labels | PRODUCT-D2-BPA-LOCALE-POLICY | BP-ACADEMIC-LEVEL-001 | BP-ACADEMIC-LEVEL-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-policy-helper.spec.ts::LocalePolicy policy helper BP-ACADEMIC-LEVEL-AC-001 institution-type mismatch, cross-school reuse` |
| US-24.1 CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution | PRODUCT-D2-BPA-LOCALE-POLICY | BP-ACADEMIC-LEVEL-001 | BP-BLUEPRINT-0351-R01-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-policy-helper.spec.ts::LocalePolicy policy helper BP-BLUEPRINT-0351-R01-AC-001 cbc, kcse, waec and term examples do not configure an unrelated` |
| US-24.2 Duplicate code/name, curriculum-version change and in-use archive preserve referenced history and school scope | PRODUCT-D2-BPA-LOCALE-POLICY | BP-ACADEMIC-SUBJECT-001 | BP-ACADEMIC-SUBJECT-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-policy-helper.spec.ts::LocalePolicy policy helper BP-ACADEMIC-SUBJECT-AC-001 duplicate code/name, curriculum-version change` |
| US-24.2 CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution | PRODUCT-D2-BPA-LOCALE-POLICY | BP-ACADEMIC-SUBJECT-001 | BP-BLUEPRINT-0351-R02-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-policy-helper.spec.ts::LocalePolicy policy helper BP-BLUEPRINT-0351-R02-AC-001 cbc, kcse, waec and term examples do not configure an unrelated` |
| US-24.4 Legal hold/retention conflict, immutable correction, provider/cache/device/backup/tombstone, retry | PRODUCT-D2-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-RIGHTS-ERASE-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-policy-helper.spec.ts::LocalePolicy policy helper BP-RIGHTS-ERASE-AC-001 legal hold/retention conflict, immutable correction` |
| US-24.4 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D2-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-BLUEPRINT-0349-R04-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-policy-helper.spec.ts::LocalePolicy policy helper BP-BLUEPRINT-0349-R04-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-24.4 Submit a rights request as an unrelated guardian and then as the verified subject with a legal hold | PRODUCT-D2-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-BLUEPRINT-0434-R05-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-policy-helper.spec.ts::LocalePolicy policy helper BP-BLUEPRINT-0434-R05-AC-001 submit a rights request as an unrelated guardian` |
| US-24.4 Correct a payment or published grade and request generic deletion | PRODUCT-D2-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-BLUEPRINT-0489-R02-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-policy-helper.spec.ts::LocalePolicy policy helper BP-BLUEPRINT-0489-R02-AC-001 correct a payment or published grade and request generic deletion` |
| US-24.3 Duplicate, impostor, guardian/agent authority, cross-tenant subject, inaccessible channel | PRODUCT-D2-BPA-LOCALE-POLICY | BP-RIGHTS-INTAKE-001 | BP-RIGHTS-INTAKE-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-policy-helper.spec.ts::LocalePolicy policy helper BP-RIGHTS-INTAKE-AC-001 duplicate, impostor, guardian/agent authority, cross-tenant subject` |
| US-24.3 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D2-BPA-LOCALE-POLICY | BP-RIGHTS-INTAKE-001 | BP-BLUEPRINT-0349-R03-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-policy-helper.spec.ts::LocalePolicy policy helper BP-BLUEPRINT-0349-R03-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-24.3 Submit a rights request as an unrelated guardian and then as the verified subject with a legal hold | PRODUCT-D2-BPA-LOCALE-POLICY | BP-RIGHTS-INTAKE-001 | BP-BLUEPRINT-0434-R01-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-policy-helper.spec.ts::LocalePolicy policy helper BP-BLUEPRINT-0434-R01-AC-001 submit a rights request as an unrelated guardian` |
| US-24.5 Transport/location, counseling and conduct data cannot combine into a dangerousness label or automatic police report | PRODUCT-D2-BPA-LOCALE-POLICY | BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 | BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-policy-helper.spec.ts::LocalePolicy policy helper BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001 transport/location, counseling and conduct data cannot combine into a` |
| US-24.1 Institution-type mismatch, cross-school reuse and in-use change cannot corrupt current memberships or historical labels | PRODUCT-D3-BPA-LOCALE-POLICY | BP-ACADEMIC-LEVEL-001 | BP-ACADEMIC-LEVEL-AC-001 | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::LocalePolicy D3 server primitive BP-ACADEMIC-LEVEL-AC-001 institution-type mismatch, cross-school reuse` |
| US-24.1 CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution | PRODUCT-D3-BPA-LOCALE-POLICY | BP-ACADEMIC-LEVEL-001 | BP-BLUEPRINT-0351-R01-AC-001 | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::LocalePolicy D3 server primitive BP-BLUEPRINT-0351-R01-AC-001 cbc, kcse, waec and term examples do not configure an unrelated` |
| US-24.2 Duplicate code/name, curriculum-version change and in-use archive preserve referenced history and school scope | PRODUCT-D3-BPA-LOCALE-POLICY | BP-ACADEMIC-SUBJECT-001 | BP-ACADEMIC-SUBJECT-AC-001 | `JEST-CASE backend/src/settings/settings.controller.spec.ts::LocalePolicy D3 server primitive BP-ACADEMIC-SUBJECT-AC-001 duplicate code/name, curriculum-version change` |
| US-24.2 CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution | PRODUCT-D3-BPA-LOCALE-POLICY | BP-ACADEMIC-SUBJECT-001 | BP-BLUEPRINT-0351-R02-AC-001 | `JEST-CASE backend/src/settings/settings.controller.spec.ts::LocalePolicy D3 server primitive BP-BLUEPRINT-0351-R02-AC-001 cbc, kcse, waec and term examples do not configure an unrelated` |
| US-24.4 Legal hold/retention conflict, immutable correction, provider/cache/device/backup/tombstone, retry | PRODUCT-D3-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-RIGHTS-ERASE-AC-001 | `JEST-CASE backend/src/settings/settings-data-privacy.controller.spec.ts::LocalePolicy D3 server primitive BP-RIGHTS-ERASE-AC-001 legal hold/retention conflict, immutable correction` |
| US-24.4 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D3-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-BLUEPRINT-0349-R04-AC-001 | `JEST-CASE backend/src/settings/settings-data-privacy.controller.spec.ts::LocalePolicy D3 server primitive BP-BLUEPRINT-0349-R04-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-24.4 Submit a rights request as an unrelated guardian and then as the verified subject with a legal hold | PRODUCT-D3-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-BLUEPRINT-0434-R05-AC-001 | `JEST-CASE backend/src/settings/settings-data-privacy.controller.spec.ts::LocalePolicy D3 server primitive BP-BLUEPRINT-0434-R05-AC-001 submit a rights request as an unrelated guardian` |
| US-24.4 Correct a payment or published grade and request generic deletion | PRODUCT-D3-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-BLUEPRINT-0489-R02-AC-001 | `JEST-CASE backend/src/settings/settings-data-privacy.controller.spec.ts::LocalePolicy D3 server primitive BP-BLUEPRINT-0489-R02-AC-001 correct a payment or published grade and request generic deletion` |
| US-24.3 Duplicate, impostor, guardian/agent authority, cross-tenant subject, inaccessible channel | PRODUCT-D3-BPA-LOCALE-POLICY | BP-RIGHTS-INTAKE-001 | BP-RIGHTS-INTAKE-AC-001 | `JEST-CASE backend/src/settings/settings-data-privacy.controller.spec.ts::LocalePolicy D3 server primitive BP-RIGHTS-INTAKE-AC-001 duplicate, impostor, guardian/agent authority, cross-tenant subject` |
| US-24.3 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D3-BPA-LOCALE-POLICY | BP-RIGHTS-INTAKE-001 | BP-BLUEPRINT-0349-R03-AC-001 | `JEST-CASE backend/src/settings/settings-data-privacy.controller.spec.ts::LocalePolicy D3 server primitive BP-BLUEPRINT-0349-R03-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-24.3 Submit a rights request as an unrelated guardian and then as the verified subject with a legal hold | PRODUCT-D3-BPA-LOCALE-POLICY | BP-RIGHTS-INTAKE-001 | BP-BLUEPRINT-0434-R01-AC-001 | `JEST-CASE backend/src/settings/settings-data-privacy.controller.spec.ts::LocalePolicy D3 server primitive BP-BLUEPRINT-0434-R01-AC-001 submit a rights request as an unrelated guardian` |
| US-24.5 Transport/location, counseling and conduct data cannot combine into a dangerousness label or automatic police report | PRODUCT-D3-BPA-LOCALE-POLICY | BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 | BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001 | `JEST-CASE backend/src/settings/dto/settings-audit-logs-query.dto.spec.ts::LocalePolicy D3 server primitive BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001 transport/location, counseling and conduct data cannot combine into a` |
| US-24.1 Institution-type mismatch, cross-school reuse and in-use change cannot corrupt current memberships or historical labels | PRODUCT-D4-BPA-LOCALE-POLICY | BP-ACADEMIC-LEVEL-001 | BP-ACADEMIC-LEVEL-AC-001 | `JEST-CASE backend/src/settings/settings-system.service.spec.ts::LocalePolicy D4 joined journey BP-ACADEMIC-LEVEL-AC-001 institution-type mismatch, cross-school reuse` |
| US-24.1 CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution | PRODUCT-D4-BPA-LOCALE-POLICY | BP-ACADEMIC-LEVEL-001 | BP-BLUEPRINT-0351-R01-AC-001 | `JEST-CASE backend/src/settings/settings-system.service.spec.ts::LocalePolicy D4 joined journey BP-BLUEPRINT-0351-R01-AC-001 cbc, kcse, waec and term examples do not configure an unrelated` |
| US-24.2 Duplicate code/name, curriculum-version change and in-use archive preserve referenced history and school scope | PRODUCT-D4-BPA-LOCALE-POLICY | BP-ACADEMIC-SUBJECT-001 | BP-ACADEMIC-SUBJECT-AC-001 | `JEST-CASE backend/src/settings/settings.service.spec.ts::LocalePolicy D4 joined journey BP-ACADEMIC-SUBJECT-AC-001 duplicate code/name, curriculum-version change` |
| US-24.2 CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution | PRODUCT-D4-BPA-LOCALE-POLICY | BP-ACADEMIC-SUBJECT-001 | BP-BLUEPRINT-0351-R02-AC-001 | `JEST-CASE backend/src/settings/settings.service.spec.ts::LocalePolicy D4 joined journey BP-BLUEPRINT-0351-R02-AC-001 cbc, kcse, waec and term examples do not configure an unrelated` |
| US-24.4 Legal hold/retention conflict, immutable correction, provider/cache/device/backup/tombstone, retry | PRODUCT-D4-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-RIGHTS-ERASE-AC-001 | `JEST-CASE backend/src/settings/settings-data-privacy.service.spec.ts::LocalePolicy D4 joined journey BP-RIGHTS-ERASE-AC-001 legal hold/retention conflict, immutable correction` |
| US-24.4 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D4-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-BLUEPRINT-0349-R04-AC-001 | `JEST-CASE backend/src/settings/settings-data-privacy.service.spec.ts::LocalePolicy D4 joined journey BP-BLUEPRINT-0349-R04-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-24.4 Submit a rights request as an unrelated guardian and then as the verified subject with a legal hold | PRODUCT-D4-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-BLUEPRINT-0434-R05-AC-001 | `JEST-CASE backend/src/settings/settings-data-privacy.service.spec.ts::LocalePolicy D4 joined journey BP-BLUEPRINT-0434-R05-AC-001 submit a rights request as an unrelated guardian` |
| US-24.4 Correct a payment or published grade and request generic deletion | PRODUCT-D4-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-BLUEPRINT-0489-R02-AC-001 | `JEST-CASE backend/src/settings/settings-data-privacy.service.spec.ts::LocalePolicy D4 joined journey BP-BLUEPRINT-0489-R02-AC-001 correct a payment or published grade and request generic deletion` |
| US-24.3 Duplicate, impostor, guardian/agent authority, cross-tenant subject, inaccessible channel | PRODUCT-D4-BPA-LOCALE-POLICY | BP-RIGHTS-INTAKE-001 | BP-RIGHTS-INTAKE-AC-001 | `JEST-CASE backend/src/settings/settings-data-privacy.service.spec.ts::LocalePolicy D4 joined journey BP-RIGHTS-INTAKE-AC-001 duplicate, impostor, guardian/agent authority, cross-tenant subject` |
| US-24.3 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D4-BPA-LOCALE-POLICY | BP-RIGHTS-INTAKE-001 | BP-BLUEPRINT-0349-R03-AC-001 | `JEST-CASE backend/src/settings/settings-data-privacy.service.spec.ts::LocalePolicy D4 joined journey BP-BLUEPRINT-0349-R03-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-24.3 Submit a rights request as an unrelated guardian and then as the verified subject with a legal hold | PRODUCT-D4-BPA-LOCALE-POLICY | BP-RIGHTS-INTAKE-001 | BP-BLUEPRINT-0434-R01-AC-001 | `JEST-CASE backend/src/settings/settings-data-privacy.service.spec.ts::LocalePolicy D4 joined journey BP-BLUEPRINT-0434-R01-AC-001 submit a rights request as an unrelated guardian` |
| US-24.5 Transport/location, counseling and conduct data cannot combine into a dangerousness label or automatic police report | PRODUCT-D4-BPA-LOCALE-POLICY | BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 | BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001 | `JEST-CASE backend/src/settings/audit-logs-read.helper.spec.ts::LocalePolicy D4 joined journey BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001 transport/location, counseling and conduct data cannot combine into a` |
| US-24.1 Institution-type mismatch, cross-school reuse and in-use change cannot corrupt current memberships or historical labels | PRODUCT-D5-BPA-LOCALE-POLICY | BP-ACADEMIC-LEVEL-001 | BP-ACADEMIC-LEVEL-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-acceptance.spec.ts::LocalePolicy acceptance BP-ACADEMIC-LEVEL-AC-001 institution-type mismatch, cross-school reuse` |
| US-24.1 CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution | PRODUCT-D5-BPA-LOCALE-POLICY | BP-ACADEMIC-LEVEL-001 | BP-BLUEPRINT-0351-R01-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-acceptance.spec.ts::LocalePolicy acceptance BP-BLUEPRINT-0351-R01-AC-001 cbc, kcse, waec and term examples do not configure an unrelated` |
| US-24.2 Duplicate code/name, curriculum-version change and in-use archive preserve referenced history and school scope | PRODUCT-D5-BPA-LOCALE-POLICY | BP-ACADEMIC-SUBJECT-001 | BP-ACADEMIC-SUBJECT-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-acceptance.spec.ts::LocalePolicy acceptance BP-ACADEMIC-SUBJECT-AC-001 duplicate code/name, curriculum-version change` |
| US-24.2 CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution | PRODUCT-D5-BPA-LOCALE-POLICY | BP-ACADEMIC-SUBJECT-001 | BP-BLUEPRINT-0351-R02-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-acceptance.spec.ts::LocalePolicy acceptance BP-BLUEPRINT-0351-R02-AC-001 cbc, kcse, waec and term examples do not configure an unrelated` |
| US-24.4 Legal hold/retention conflict, immutable correction, provider/cache/device/backup/tombstone, retry | PRODUCT-D5-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-RIGHTS-ERASE-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-acceptance.spec.ts::LocalePolicy acceptance BP-RIGHTS-ERASE-AC-001 legal hold/retention conflict, immutable correction` |
| US-24.4 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D5-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-BLUEPRINT-0349-R04-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-acceptance.spec.ts::LocalePolicy acceptance BP-BLUEPRINT-0349-R04-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-24.4 Submit a rights request as an unrelated guardian and then as the verified subject with a legal hold | PRODUCT-D5-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-BLUEPRINT-0434-R05-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-acceptance.spec.ts::LocalePolicy acceptance BP-BLUEPRINT-0434-R05-AC-001 submit a rights request as an unrelated guardian` |
| US-24.4 Correct a payment or published grade and request generic deletion | PRODUCT-D5-BPA-LOCALE-POLICY | BP-RIGHTS-ERASE-001 | BP-BLUEPRINT-0489-R02-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-acceptance.spec.ts::LocalePolicy acceptance BP-BLUEPRINT-0489-R02-AC-001 correct a payment or published grade and request generic deletion` |
| US-24.3 Duplicate, impostor, guardian/agent authority, cross-tenant subject, inaccessible channel | PRODUCT-D5-BPA-LOCALE-POLICY | BP-RIGHTS-INTAKE-001 | BP-RIGHTS-INTAKE-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-acceptance.spec.ts::LocalePolicy acceptance BP-RIGHTS-INTAKE-AC-001 duplicate, impostor, guardian/agent authority, cross-tenant subject` |
| US-24.3 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D5-BPA-LOCALE-POLICY | BP-RIGHTS-INTAKE-001 | BP-BLUEPRINT-0349-R03-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-acceptance.spec.ts::LocalePolicy acceptance BP-BLUEPRINT-0349-R03-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-24.3 Submit a rights request as an unrelated guardian and then as the verified subject with a legal hold | PRODUCT-D5-BPA-LOCALE-POLICY | BP-RIGHTS-INTAKE-001 | BP-BLUEPRINT-0434-R01-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-acceptance.spec.ts::LocalePolicy acceptance BP-BLUEPRINT-0434-R01-AC-001 submit a rights request as an unrelated guardian` |
| US-24.5 Transport/location, counseling and conduct data cannot combine into a dangerousness label or automatic police report | PRODUCT-D5-BPA-LOCALE-POLICY | BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 | BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001 | `JEST-CASE backend/src/common/graph-locale-policy-acceptance.spec.ts::LocalePolicy acceptance BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001 transport/location, counseling and conduct data cannot combine into a` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 24 (BPA-LOCALE-POLICY) from @features/feature-24-locale-policy.md on branch `feature/24-locale-policy`.
Work strictly layer by layer, one graph task at a time, and only after the previous task's evidence is retained:
  D1 PRODUCT-D1-BPA-LOCALE-POLICY: keep the requirement trace (SPEC-CASE requirement-trace) true; do not edit requirements to fit code.
  D2 PRODUCT-D2-BPA-LOCALE-POLICY: add the nonactivating policy helper and its spec at backend/src/common/graph-locale-policy-policy-helper.spec.ts; it enables no operation and carries no secret, provider or tenant value.
  D3 PRODUCT-D3-BPA-LOCALE-POLICY: implement the server-side trust/data primitives behind NestJS DTOs with explicit tenant plus school/resource predicates; regenerate OpenAPI and the TypeScript and Dart client projections through the pinned scripts only.
  D4 PRODUCT-D4-BPA-LOCALE-POLICY: compose the D3 primitives into the portal journeys named under Screen Requirements (MUI, same-origin /api BFF); no direct Supabase business-data calls.
  D5 PRODUCT-D5-BPA-LOCALE-POLICY: write the acceptance, adverse-case and mutation proofs at backend/src/common/graph-locale-policy-acceptance.spec.ts and retain environment evidence; infer no deployment or production success.
Map every Gherkin scenario to its Test Coverage Map anchor and make each anchor a real, passing case in its canonical check (backend: node scripts/canonical-backend-verification.mjs run, then check, with the Docker daemon verified first).
Respect the god-file caps (service <= 200 lines, controller <= 150) by extracting -helper.ts files; never hand-edit generated files; every schema change is a migration with RLS and tenant_id.
Do not implement behavior not in this spec. Where this spec says OPEN, stop and record the owner decision instead of choosing a value.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-LOCALE-POLICY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-LOCALE-POLICY`: `backend/src/settings/locale-policy.controller.ts`, `backend/src/settings/locale-policy.helper.ts`, `backend/src/settings/dto/locale-policy.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] all 16 functional requirements (FR-001..FR-016) and Success Criteria SC-001..SC-005 satisfied
- [ ] Test Coverage Map complete: 60 anchors across the five graph tasks in `features/anchors/BPA-LOCALE-POLICY.json`, none renamed or weakened to pass
- [ ] a level-structure or subject change on an in-use record leaves existing membership, grade and label references unchanged (before/after snapshot test)
- [ ] rights intake responses are byte-identical for existing, absent, cross-tenant and impostor requesters, with one case identity per logical request, and no numeric deadline constant exists in privacy code
- [ ] an erasure case never reaches `complete` while any inventory item is pending, failed or unexcepted, and no cross-domain dangerousness label or automatic external report exists (static check plus negative test)
- [ ] level and subject rows (list A) are proven for the first school's own institution type with no assumed curriculum; rights and safeguarding-boundary rows are absent from navigation, OpenAPI discovery and the SDK under FIRST_SCHOOL_PORTAL_V1 with a denial proof
- [ ] the graph write-path gap (`backend/src/academic`, `backend/src/gdpr`) is resolved by a boundary decision, or the anchors in the nearest declared settings specs are replaced

---

## Out of Scope

- Calendar, cohort, enrolment and staff assignment configuration (owned by BPA-RECORD-BOUNDARIES); grading scale and assessment policy.
- Locale contact, names and demographics formats, and country presets as data (owned by BPA-COUNTRY-PROFILES).
- Rights access, correction and restriction operations (owned by BPB-SECURITY-PRIVACY-TELEMETRY); this feature specifies intake and erasure only.
- Specific safeguarding workflows (counselling, conduct, health, transport/location, boarding); only the cross-domain prohibition is here.
- National examination bodies, tertiary programme/registration/transcript and TVET competency workflows (separately activated candidates with their own schema owners).
- Additional languages, translation catalogues and RTL rendering work; the first profile is English only.
- Provider, SMS, WhatsApp, M-Pesa and AI settings that live in the same settings module (provider custody and AI features own them).

---

## Release Status

Profile positions come from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (itself a DRAFT, unapproved proposal). Nothing in this table enables an operation; enabling needs the ADR-007 envelope and the owner's trust decisions.

| Requirement | Register profile | Record kind | FIRST_SCHOOL_PORTAL_V1 position |
|---|---|---|---|
| `BP-ACADEMIC-LEVEL-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List A: proposed ENABLED |
| `BP-ACADEMIC-SUBJECT-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List A: proposed ENABLED |
| `BP-RIGHTS-ERASE-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List B: owner-decision candidate (LB-08); disabled unless the packet enables it |
| `BP-RIGHTS-INTAKE-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List B: owner-decision candidate (LB-08); disabled unless the packet enables it |
| `BP-SAFEGUARDING-DOMAIN-BOUNDARY-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | CONTROL_PREREQUISITE | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |

**FIRST_SCHOOL_PORTAL_V1:** `BP-ACADEMIC-LEVEL-001` (row 16) and `BP-ACADEMIC-SUBJECT-001` (row 17) are list A: proposed ENABLED, with values from the school's own policy (LB-07-ACADEMIC, due 2026-11-06). `BP-RIGHTS-INTAKE-001` and `BP-RIGHTS-ERASE-001` are list B: disabled, handled manually through the school as controller if counsel accepts (LB-08-RIGHTS-INCIDENT); the two privacy-rights screen cells are carved out of PROFILE-R1 (J-C21). `BP-SAFEGUARDING-DOMAIN-BOUNDARY-001` is not listed and its domains are not collected in V1.

**Waiting on owner decisions:** LB-04-FACTS (country, school identity), LB-07-ACADEMIC (written curriculum and calendar), LB-08 (matrix, rights handling), OWNER-UX-001-Q1 (language).

**Post-launch rows:** rights intake and erasure (after counsel), safeguarding boundary (with the first specialist domain), additional curriculum variants and languages (each its own receipt).

**Activation blockers from the register (generated).** 5 of the 5 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows a release profile enables, and only after the evidence below exists; this file is a Draft control hypothesis, not an approval (every governing decision carries `implementation_approval: false`).

### 1. Specification integrity

Evidence that this file is the correct, current, complete-enough expression of the outcome: it traces 5 PRODUCT_SPEC requirements and 12 acceptance criteria (each cited by id in Functional Requirements, Gherkin and the Test Coverage Map) to 6 accepted Blueprint candidates and 7 normative Blueprint spans (Blueprint Reconciliation), to the release-profile position of every row (Release Status) and to the owner decisions named under Related. Facts cite their source; assumptions are labelled under Assumptions; every material unknown is an OPEN item with a decision id or an owner and due date (Dependencies, Risks & Open Questions), and none is resolved by invention.

Evidence that would prove this specification wrong (falsifiers; any one returns the work to the earliest affected phase and repairs the clause before code or tests are made green against it):

1. The first school turns out to be tertiary, TVET or pre-primary (LB-04): the level and subject requirements would need the institution-type variants that this spec only keeps selectable, and list A's "primary or secondary day school" assumption would change.
2. Counsel's matrix requires product-enforced, identity-verified rights workflows for release 1: the list B disablement of intake and erasure would be reversed and their cells re-baselined.
3. The school's written curriculum cannot be expressed as an effective-dated level structure with ordinal levels (for example modular or competency-based cohorts): the level structure would need a non-ordinal variant.
4. A live-code review shows that archiving or superseding a subject already breaks historical grade lookup: the in-use protection requirement would need a stronger snapshot guarantee.
5. A jurisdiction requires combining sensitive domains for a mandatory report: the safeguarding boundary would need a counsel-approved, human-decided escalation path that still forbids automatic inference.

### 2. Implementation conformance

Chain per requirement: requirement -> acceptance criteria -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control. Detection is the anchor set plus the production signals; containment is the release-profile gate (no row is reachable unless a profile names it), the per-feature flag and the server-side kill switch; reversal is the expand/contract rollback or forward-recovery path in Rollout, Migration & Feature Flags.

| Requirement | ACs | Decision | Implementation boundary (graph tasks) | Independent evidence (D5 acceptance anchors) | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-ACADEMIC-LEVEL-001` | 2 | `DECISION::BP-ACADEMIC-LEVEL-001` | PRODUCT-D2..D5-BPA-LOCALE-POLICY | `backend/src/common/graph-locale-policy-acceptance.spec.ts` | `academic.level.superseded` counter; in-use conflicts | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-ACADEMIC-SUBJECT-001` | 2 | `DECISION::BP-ACADEMIC-SUBJECT-001` | PRODUCT-D2..D5-BPA-LOCALE-POLICY | `backend/src/common/graph-locale-policy-acceptance.spec.ts` | `academic.subject.conflict` duplicate-code counter | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-RIGHTS-ERASE-001` | 4 | `DECISION::BP-RIGHTS-ERASE-001` | PRODUCT-D2..D5-BPA-LOCALE-POLICY | `backend/src/common/graph-locale-policy-acceptance.spec.ts` | `privacy.erasure.item.failed`; case time to terminal state | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-RIGHTS-INTAKE-001` | 3 | `DECISION::BP-RIGHTS-INTAKE-001` | PRODUCT-D2..D5-BPA-LOCALE-POLICY | `backend/src/common/graph-locale-policy-acceptance.spec.ts` | `privacy.case.opened`; overdue age bucket | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-SAFEGUARDING-DOMAIN-BOUNDARY-001` | 1 | `DECISION::BP-SAFEGUARDING-DOMAIN-BOUNDARY-001` | PRODUCT-D2..D5-BPA-LOCALE-POLICY | `backend/src/common/graph-locale-policy-acceptance.spec.ts` | `safeguarding.cross_domain.denied` counter | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |

A check counts as evidence only if it exercises the authoritative NestJS boundary, can fail (mutation proof, BP-GLOBAL-AC-012), and is bound to the exact tree and environment claimed; a green unit test, a contained release guard or a dormant route is not conformance evidence for the code behind it.

### 3. Completion path

- **IMPLEMENTED**: code written for D2 to D4; verification may still be open.
- **VERIFIED**: every anchor in the Test Coverage Map is green on the exact tree through the canonical backend battery.
- **CODE-CONVERGED**: the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; this proves repository convergence only.
- **RELEASE-READY**: exact artifact, migration, configuration, recovery, security and operational evidence ready for promotion under a named profile.
- **PRODUCTION-COMPLETE**: deployed, the critical journeys below and their SLO signals healthy through the observation window, follow-ups owned.
- **FIXED-NOT-LIVE**: repository work verified but a declared owner action (profile approval, counsel matrix, provider decision, deployment) remains; it is never called deployed or closed, and each such item has a named owner in Open Questions.

Critical journeys that define completion for this feature:

- School administrator defines the level structure and subjects from the school's own written policy; existing records keep their labels.
- Supersede an in-use level structure on its effective date with no change to historical labels.
- Rights case intake returns a neutral receipt and opens exactly one case (when a profile enables it).
- An erasure case reaches a terminal state only when every copy is completed or lawfully excepted.

Observation window, SLO thresholds and the on-call owner are profile evidence and stay OPEN until the owner sets them (OWNER-OPS-001); no number is claimed here.

Reachability: `BP-ACADEMIC-LEVEL-001` and `BP-ACADEMIC-SUBJECT-001` are list A rows of FIRST_SCHOOL_PORTAL_V1 and are the only rows of this feature that can become RELEASE-READY and PRODUCTION-COMPLETE for the first school, and only after the profile is approved (PROFILE-R1) and the school's values (LB-07-ACADEMIC) arrive; the three other requirements are disabled or unlisted and can reach at most VERIFIED/CODE-CONVERGED as dark target code. FIXED-NOT-LIVE items and owners: country and school identity (owner, LB-04-FACTS), written curriculum and calendar (school via owner, 2026-11-06), counsel matrix and rights stance (counsel via owner, LB-08), graph write-path question (graph/boundary owner).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## PROVISIONAL J081 — school subject options

J081-AC1: From the menu, choose by name, not identifier. A school publishes immutable groups per academic year and grade or programme, with subjects, bounds, exclusions and prerequisites. Registration staff enter confirmed choices or confirm an own-record learner proposal. Verify every rule on the server, name the failed rule and allow no override. Renew explicitly; withdrawal ends only the linked subject enrolments. See feature 02 J081 for the provisional authority and evidence rules. New operations remain off release lists.
J081-AC2: Reject missing authority, foreign schools or tenants and support sessions, including on reads. J081-AC3: a different named person must publish. J081-AC4: both surfaces type-check and stay within source limits.
