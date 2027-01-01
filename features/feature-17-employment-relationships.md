# Feature: Employment Relationships and Staff Data Boundaries

**Feature ID:** 17
**BrightPath feature:** BPA-EMPLOYMENT-RELATIONSHIPS
**Branch pattern:** `feature/17-employment-relationships`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Keep staff identity, employment terms, application access and sensitive HR data as separate, scoped, effective-dated records, so that hiring, exit and data viewing never grant or erase authority by side effect, and so that HR and payroll remain separate unactivated product families.
**Graph tasks:** PRODUCT-D1-BPA-EMPLOYMENT-RELATIONSHIPS (spec) · PRODUCT-D2..D5-BPA-EMPLOYMENT-RELATIONSHIPS (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-21](feature-21-identity-relationships.md) `PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); [feature-30](feature-30-principal-capabilities.md) `PRODUCT-D3-BPA-PRINCIPAL-CAPABILITIES` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 21 — Identity relationships](feature-21-identity-relationships.md) (principal binding, explicit-proof linking, grants and session fencing that employment must not substitute for); platform prerequisites BP-AUTHORITY, BP-REVOCATION-001 and BP-AUDIT-ATOMICITY-001.
**Related:** PRODUCT_SPEC requirements BP-BLUEPRINT-0216-001, BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001, BP-EMPLOYMENT-DATA-PURPOSE-001, BP-EMPLOYMENT-IDENTITY-LINK-001, BP-EMPLOYMENT-TERMS-001 (candidates BP-CAND-0216, 0218, 0219, 0220, 0221); BLUEPRINT.md chapter 8 sections 8.1 to 8.5 (BP-HR-001, BP-PAYROLL-001 are nonterminal candidates); ADR-005, ADR-006, ADR-007; owner packets OWNER-GRANT-001, OWNER-IDENTITY-001, LB-08 (legal and privacy matrix), LB-04 (staff-only first-school topology).

---

## User Stories

### US-17.1: HR and payroll stay separate, unactivated families
**As a** platform owner and school administrator  
**I want to** have HR records and payroll treated as separate required shipping families  
**So that** creating a staff record or holding a subscription never enables payroll, and neither family is claimed before its labor, privacy and payment contracts are approved

**Priority:** P1  
**Independent test:** Create a staff record under a subscription whose plan mentions payroll: the HR record or subscription cannot ENABLE payroll (BP-BLUEPRINT-0216-AC-001). Feature 29's payroll routes, models and portal pages may exist but ship disabled: the production payroll and work-leave grant providers are deny-all, every Payroll* controller is guarded by PayrollCapabilityGuard at class level, portal payroll surfaces exist only under `pages/staff/payroll/**` behind `PayrollGate`, and both families remain listed as unapproved in reconciliation.  
**Owned requirements:** BP-BLUEPRINT-0216-001  
**Acceptance scenarios:** see US-17.1 under Acceptance Criteria

### US-17.2: Hiring and exit do not implicitly grant or erase application authority
**As a** school administrator  
**I want to** hire a staff member without creating roles, and schedule an exit that fences access at its effective time  
**So that** authority is only ever granted or revoked by explicit grant transitions while employment, academic and financial history is retained

**Priority:** P1  
**Independent test:** Hire a staff member: no role grant exists afterwards. Schedule an exit for a future time: before it grants and sessions work, at the effective boundary they are fenced, and the employment and history rows remain.  
**Owned requirements:** BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001  
**Acceptance scenarios:** see US-17.2 under Acceptance Criteria

### US-17.3: Staff data is partitioned by purpose
**As a** ordinary line manager  
**I want to** see assignment and contact fields for my reports only  
**So that** accommodation, health, grievance, bank/tax and safeguarding details are not reachable through any list, detail, export or search projection

**Priority:** P1  
**Independent test:** Request list, detail, export and search as a manager: only assignment and contact fields appear; sensitive classes are absent from every projection and from response schemas.  
**Owned requirements:** BP-EMPLOYMENT-DATA-PURPOSE-001  
**Acceptance scenarios:** see US-17.3 under Acceptance Criteria

### US-17.4: People, employment, accounts and payees link only by explicit proof
**As a** HR administrator  
**I want to** link a person, an employment relationship, an application account and a payee only after distinct verification  
**So that** shared names, emails or government identifiers never merge people or create accounts, payees or bank destinations automatically

**Priority:** P1  
**Independent test:** Create two applicants sharing an email, name and government identifier: no merge, employee account, payee or bank destination appears until distinct verified linkage is recorded.  
**Owned requirements:** BP-EMPLOYMENT-IDENTITY-LINK-001  
**Acceptance scenarios:** see US-17.4 under Acceptance Criteria

### US-17.5: Employment terms are scoped, effective-dated and versioned
**As a** HR administrator  
**I want to** record an employment relationship with exact employer, tenant, leaf school, effective dates and minimum contract proof  
**So that** terms change by new versions, a wrong-school reference or conflicting active version is refused, and prior employment is never overwritten

**Priority:** P2  
**Independent test:** Create an employment relationship, then try a wrong-school reference and an overlapping active version: both are refused and the original version is unchanged.  
**Owned requirements:** BP-EMPLOYMENT-TERMS-001  
**Acceptance scenarios:** see US-17.5 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-GLOBAL-AC-003): Every operation in this feature MUST derive tenant, school (ADR-006 leaf) and actor from the verified server-side principal and MUST predicate every applicable tenant, organization/school and resource scope in the NestJS query path; client-supplied scope is never authority, RLS never repairs an unscoped service-role query, and a cross-scope or direct-object-reference attempt is denied with a non-leaking error and a redacted denial log.
- **FR-002** (BP-GLOBAL-AC-002): Every endpoint MUST have a class-validator DTO with bounded lengths, closed vocabularies and `whitelist`/`forbidNonWhitelisted` behaviour; invalid, oversized or malicious input is rejected with no partial effect and no sensitive leakage, and every list endpoint is paginated (max 100 per page) with declared completeness.
- **FR-003** (BP-GLOBAL-AC-004): Every effectful mutation MUST declare its durable idempotency contract (`NONE`, `ZERO_OR_ONE` or a finite effect graph) bound to catalogue operation, intent, actor/scope and semantic digest; retries reproduce the same server-issued effect and an unknown outcome stays visibly indeterminate, never converted to success.
- **FR-004** (BP-AUDIT-WRITE-001): Every protected mutation MUST write its audit fact atomically with the effect (BP-AUDIT-ATOMICITY-001); the audit and operational signals carry opaque identifiers only, never credentials, diagnostic payloads or personal data (BP-GLOBAL-AC-007).
- **FR-005** (BP-RELEASE-AC-001): A requirement not named by an approved release profile MUST have no reachable success path: its routes, navigation and jobs are absent or denied at the server, and an installed route, role label or client flag never enables it. This feature's rows are NOT enabled by FIRST_SCHOOL_PORTAL_V1 unless the Release Status table says so.
- **FR-006** (BP-GLOBAL-AC-005): This feature is online-only in every admitted profile until a release profile names an offline-capable portion with allowlisted generated operation records; the portal queues, caches and replays nothing for it, and a lost response retries online under the same intent.
- **FR-007** (BP-GLOBAL-AC-008): Every screen of this feature MUST meet WCAG 2.2 AA with loading, empty, error, offline and denied states, keyboard operation and screen-reader names, built with MUI v7 (`sx`/`styled()`), and MUST use plain, locale-neutral wording without Western-format assumptions (BP-GLOBAL-AC-009).
- **FR-008** (BP-GLOBAL-AC-013): Every requirement carries exactly one explicit applicability entry per global criterion and profile; `PENDING` blocks activation, and the operation/capability vocabulary is defined in backend DTOs and OpenAPI and consumed unchanged by the generated TypeScript and Dart projections (CLAUDE.md rule 10).
- **FR-009** (BP-EMPLOYMENT-DATA-PURPOSE-001): Contact, identity/right-to-work, safeguarding/background checks, qualifications, accommodation/health, conduct/grievance, performance, leave, time, compensation, bank/tax and payroll data MUST each be a separate purpose partition with its own capability; no single endpoint, export, search index or JSON column returns a "complete staff profile".
- **FR-010** (BP-EMPLOYMENT-TERMS-001): Employment terms, schedule, location, assignment, probation, compensation and benefits MUST be effective-dated versions, never overwritten fields; a change names the actor, reason, prior version and correction path (BLUEPRINT.md 8.3).
- **FR-011** (BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001): Leave types, accruals, notice periods, probation and retirement rules MUST come only from the effective employer/jurisdiction/contract profile; no universal default (for example a fixed annual-leave allowance) may be compiled into code (BLUEPRINT.md chapter 8 preamble).
- **FR-012** (BP-BLUEPRINT-0216-001): Control prerequisite (never an operation by itself): the system MUST ensure that HR and payroll remain separate required shipping families. Acceptance obligations: [BP-BLUEPRINT-0216-AC-001] An HR staff record or subscription cannot enable payroll; both families stay in full-scope reconciliation while their atomic labor/privacy/payment contracts remain unapproved.
- **FR-013** (BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001): Control prerequisite (never an operation by itself): the system MUST ensure that hiring and staff exit do not implicitly grant or erase application authority. Acceptance obligations: [BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001] Hire a staff member without creating roles; schedule an exit and at effective boundary fence configured grants/sessions while retaining employment and academic/financial history.
- **FR-014** (BP-EMPLOYMENT-DATA-PURPOSE-001): Control prerequisite (never an operation by itself): the system MUST ensure that staff data is purpose-partitioned rather than broadly profiled. Acceptance obligations: [BP-EMPLOYMENT-DATA-PURPOSE-AC-001] An ordinary manager reads assignment/contact fields but cannot obtain accommodation, health, grievance, bank/tax or safeguarding details through list/detail/export/search projections.
- **FR-015** (BP-EMPLOYMENT-IDENTITY-LINK-001): Control prerequisite (never an operation by itself): the system MUST ensure that people, employment, accounts and payees are linked only by explicit proof. Acceptance obligations: [BP-EMPLOYMENT-IDENTITY-LINK-AC-001] Recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account, payee or bank destination is created without distinct verified linkage.
- **FR-016** (BP-EMPLOYMENT-TERMS-001): Control prerequisite (never an operation by itself): the system MUST ensure that employment relationships retain scoped effective terms. Acceptance obligations: [BP-EMPLOYMENT-TERMS-AC-001] Create an employment relationship with exact employer/tenant/leaf, effective dates and minimum contract proof; wrong-school reference and conflicting active version are refused without overwriting prior employment.
- **FR-017** (BP-EMPLOYMENT-DATA-PURPOSE-001, BP-GLOBAL-AC-007): V1 data-minimisation containment of the live staff module. FIRST_SCHOOL_PORTAL_V1 section 5 collects only name, work email, role grants and school assignment and excludes personal phone, national ID and HR records, yet the admitted `POST /staff` (`CreateStaffDto`: `phone`, `dateOfBirth`, `gender`, `employeeType`, `hireDate`) and `PATCH /staff/:id` (`UpdateStaffDto`: `national_id`, `phone`, `phone_secondary`, `address`, emergency contact, `date_of_birth`, `bank_name`, `bank_account_number`, `bank_branch`, `tax_pin`, `nssf_number`, `nhif_number`, salary, termination fields) accept them today. While that profile is active, every field outside the section 5 staff-account class MUST be rejected with `400` and no partial write (not silently dropped), and `GET /staff`, `GET /staff/:id`, `GET /staff/by-user/:userId` and `GET /staff/teachers` MUST NOT return any such column, including values already stored. This narrows existing admitted code; it activates none of this feature's five rows. If the profile's data-class table changes, the allowlist follows the signed profile, never a code default.

### Hire an existing member (PROVISIONAL, ledger BM-070; the owner confirms before main)

The register names no act for this: BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001 reads "Hiring and staff exit do not implicitly grant or erase application authority." It bounds a hire and does not cover creating the account-to-employment link. The two routes are catalogued DISABLED under the proposed id `BP-EMPLOYMENT-HIRE-001`, PENDING REGISTRATION (ledger BM-070): the register is the owner's, and the id must be registered before main.

- **D17-HIRE-001 (who)**: Only a school administrator of the school in the path, by a stored live role grant there, with this session's provider-verified second factor, MUST be able to list members or hire. A missing factor answers `AUTH.MFA.REQUIRED`; impersonation, another school's administrator, another tenant and a school that is not an active school of the tenant are refused. No delegable hiring capability is part of this: `hr.employment.create` (below) records the terms of a person who already has a staff record and hires nobody.
- **D17-HIRE-001a (open question)**: Hiring is admitted by the school administrator's role grant, and no row of this specification names who holds the act. The supervisor's rule for a spec-silent act inside one school is a grantable capability and never a role default: the question is with the supervisor, and the guard stays as it is until it answers. Screen visibility follows feature 41 FR-009d.
- **D17-HIRE-002 (member list)**: `GET /schools/{organizationId}/staff-candidates` lists people who hold a live staff role grant at that school and have no `staff` row there: sign-in id and display name only, `LIVE_KEYSET`, at most 100. The cursor is a threshold on the id: one naming a person outside the school behaves like one naming nobody.
- **D17-HIRE-003 (hire)**: `POST /schools/{organizationId}/staff-records` names the chosen member. Inside the write, under the school grant lock, the administrator and the member's live staff grant are checked again. It creates exactly one `staff` row linked to that sign-in id, records `staff.hire`, takes a staff seat (feature 36 FR-002) and grants nothing (FR-013). An `Idempotency-Key` is required. A second hire of the same person at the same school is refused `STAFF.RECORD.ALREADY_EXISTS`.
- **D17-HIRE-006 (one row per person in the institution)**: Before the write, the staff row of the person is looked up by tenant and sign-in id, never by sign-in id alone. A row at a sibling school is refused `STAFF.RECORD.OTHER_SCHOOL`: the person is already a staff member of this institution and is moved by a transfer (feature 36 FR-017). The answer names no school and returns no id.
- **D17-HIRE-007 (nothing about another tenant)**: If the write is then refused by the table-wide key (`staff_user_id_key`), the answer is `STAFF.HIRE.NOT_AVAILABLE`, the same whatever exists elsewhere, with no detail; the platform operator's log line carries no identifier. RESIDUAL (ledger BM-103, blocks main): this refusal is still distinguishable from success. It closes only with per-tenant uniqueness, `unique (tenant_id, user_id)` in place of `staff_user_id_key` and a tenant predicate on every staff lookup by sign-in id.
- **D17-HIRE-004 (data)**: `hire_date` is nullable and left empty: the first-school data class (FR-017) does not admit it and nothing may invent it. Every reader treats an empty date as unknown. Nothing personal beyond the name is collected; the other required columns are filled as `POST /staff` fills them (those filled values are on the ledger for the owner).
- **D17-HIRE-005 (no self-hire)** (PROVISIONAL, ledger BM-101): An administrator MUST NOT create their own `staff` row: it feeds readers that decide from it (support tickets, custody holder, own leave, later payroll). The write is refused `STAFF.HIRE.SELF_REFUSED` and the member list leaves the caller out; another administrator of the school hires them.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0216-001`, `BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001`, `BP-EMPLOYMENT-DATA-PURPOSE-001`, `BP-EMPLOYMENT-IDENTITY-LINK-001`, `BP-EMPLOYMENT-TERMS-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

### HR staff assignments (FR-018; PROVISIONAL, CTO ruling 2026-12-23, ledger BM-152; owner confirms before main)

- **FR-018** (BP-EMPLOYMENT-TERMS-001; PROVISIONAL, CTO ruling 2026-12-23, ledger BM-152; owner confirms before main): A school MUST record which department or other target an employment is assigned to as appended, effective-dated decisions (issue, correction, revocation) under `/staff/schools/{schoolId}/hr-assignments`, with reason, evidence reference and provenance. No decision is edited or removed, and none grants application access.
- **Who decides and reads (FR-018; PROVISIONAL, CTO ruling 2026-12-23, ledger BM-152; owner confirms before main)**: The caller MUST be a staff member of the school in the path (feature-30 FR-072, FR-073: a live school role grant), MUST hold that school's named-approver nomination for `employment.assignments` (feature-30 FR-019, FR-022), and MUST hold no forbidden duty (feature-30 FR-037). The service checks the nomination; a nomination is never a catalogue capability. Nobody decides an assignment of their own (403 `ASSIGNMENT_SELF_APPROVAL_REFUSED`). Transitional: a person holding only a role label still passes RolesGuard today; the target is that a label alone admits nobody; the grant path is the one the designed chain uses. The acceptance criteria below are the grant-only ones.

Acceptance (PROVISIONAL, CTO ruling 2026-12-23, ledger BM-152; owner confirms before main):

- **AS-HA-AC1**: A staff member who holds only a role grant can be named approver of the family by the school's issuer.
- **AS-HA-AC2**: A person the school did not name is refused (403 `ASSIGNMENT_NAMED_APPROVER_REQUIRED` on a decision, 403 on the history) and nothing is written.
- **AS-HA-AC3**: The named approver of one school gets at a sibling school, where they hold no grant, the same 404 as for a school that does not exist, on a decision and on the history, and nothing is written.
- **AS-HA-AC4**: The named approver records a decision at their school and reads it in the history.
- **AS-HA-AC5**: A revocation dated today brings forward an ending scheduled for later; after it, no later ending can be appended (409).
- **AS-HA-AC6**: A revocation also cancels a replacement that is scheduled and has not started; a scheduled replacement can itself be revoked. The history says who ended it and when, and after its start date the person holds nothing.
- **AS-HA-AC7**: An assignment and its scheduled replacement can be ended after their person is offboarded; creating or replacing needs a live staff member.
- **AS-HA-AC8**: The same intent replays the same decision; a changed reason, evidence reference or provenance is refused (409). A revocation's receipt says when the assignment ends.
- **AS-HA-AC9**: Nobody can name themselves approver (`APPROVER_SELF_NAMING`). A named approver who is also the assignee is refused (403 `ASSIGNMENT_SELF_APPROVAL_REFUSED`) on an issue, a correction and a revocation of their own assignment, and nothing is written.
- **AS-HA-AC10** (PROVISIONAL, ledger BM-185): Whether the caller is the school's named approver is decided before any target is read. A staff member of the school who is not gets the same 403 `ASSIGNMENT_NAMED_APPROVER_REQUIRED` for a real target and an unknown one, and nothing is written.

### Named school capabilities for employment records (P5-40; PROVISIONAL, CTO defaults 20 and 21 of 2026-12-31; owner confirms before main)

The empty employment role map admits nobody and a role label admits nobody. Each route under `/hr` MUST be admitted only by a live stored school grant of the capability named here, issued by the school's administrator on the permissions panel, and reaches only the schools where it is held. Impersonation is refused.

- **CAP-CREATE**: `hr.employment.create` records an employment for an existing staff record (`POST /hr/employments`). Second factor.
- **CAP-VERSION**: `hr.employment.version` adds a terms version (`POST /hr/employments/:id/versions`). Second factor.
- **CAP-READ**: `hr.employment.read` reads employments and the screen's staff choices (`GET /hr/employments`, `GET /hr/employments/:id`, `GET /hr/employment-choices`: name, ids, current period and exit state only).
- **CAP-EXIT**: `hr.exit.schedule` schedules and cancels an exit. Second factor; scheduling and cancelling also need a fresh step-up, and whoever recorded or changed the employment MUST NOT schedule its end.
- **CAP-LINK-READ**: `hr.linkage.read` reads recorded links and possible-duplicate signals.
- **CAP-CONTACT**: `hr.partition.contact.read` reads the contact partition. Second factor.
- **CAP-IDENTITY**: `hr.partition.identity.read` reads the identity and right-to-work partition. Second factor.
- **CAP-SAFEGUARDING**: `hr.partition.safeguarding.read` reads the safeguarding partition. Second factor.
- **CAP-QUALIFICATIONS**: `hr.partition.qualifications.read` reads the qualifications partition. Second factor.
- **CAP-HEALTH**: `hr.partition.health.read` reads the health and accommodation partition. Second factor.
- **CAP-CONDUCT**: `hr.partition.conduct.read` reads the conduct and grievance partition. Second factor.
- **CAP-PERFORMANCE**: `hr.partition.performance.read` reads the performance partition. Second factor.
- **CAP-COMPENSATION**: `hr.partition.compensation.read` reads the compensation partition. Second factor.
- **CAP-BANK-TAX**: `hr.partition.bank_tax.read` reads the bank and tax partition. Second factor.
- **Linkage record stays refused**: `POST /hr/linkages` takes the verifier as a typed field, so one person can assert a second person's check. It MUST answer `404 RELEASE.OPERATION.DISABLED` to everyone until the requester records a draft and the verifier approves the version they reviewed in their own session (needs a migration).
- **Release**: every route has a catalogue row on the pending id `BP-EMPLOYMENT-RECORDS-001`, on no release list. A release-restricted runtime refuses all of them, and FR-008's `PENDING` cells keep blocking there.

Acceptance (PROVISIONAL):

- **AS-EC-AC1**: From a school with a staff record and no employment, the holder of the create and read grants picks the person from the choices, records the employment and reads it; another holder of the exit grant ends it.
- **AS-EC-AC2**: Without the grant, with only a role grant, with a sibling school's or another tenant's grant, or in a support session, every route refuses and nothing is written.
- **AS-EC-AC3**: Without a proven second factor a write answers `403 SECURITY.STEP_UP.REQUIRED`; the same intent retried after the step-up is done exactly once.

### Partition writes, cancelled exits and linked staff records (ruled 2027-01-01, PROVISIONAL; owner confirms before main)

- **CAP-PARTITION-WRITE**: each partition has its own write grant, `hr.partition.<partition>.write`, beside its read grant. Second factor. It writes one partition at a time (`POST /hr/employments/:id/partitions/<partition>`); every value is a typed column; a write appends a row and never edits one. Identity numbers, bank account and tax numbers and health or conduct text are stored encrypted. A person without the grant gets the same refusal whether or not the partition has a value. Nobody writes their own partition.
- **CAP-LINK-WRITE**: `hr.linkage.verify` proposes and confirms that two staff records of one school belong to one person. Second factor; confirming also needs a fresh step-up. One holder proposes, another confirms the version they read (409 when it changed). Nobody who proposed confirms, and neither may be the person on either record. A link merges nothing and grants nothing. `POST /hr/linkages` stays refused.
- Cancelling a scheduled exit gives access back: it needs a fresh step-up and a person other than the one who scheduled it, never the person who is leaving. Scheduling names the employment version that was read, and is never done by the person who is leaving.
- Every act above reads the live grant and the second factor again inside its writing transaction, and stores its intent with person, school, act and content.

Acceptance (PROVISIONAL):

- **AS-EC-AC4**: From an empty school, a holder with no role row records the staff record, employment and one partition value through product routes with grants the school administrator issued; the holder of the read grant sees the value.
- **AS-EC-AC5**: Without that partition's write grant (none, another partition's, the read grant alone, a sibling school's, another tenant's, a support session, no second factor) nothing is written.
- **AS-EC-AC6**: The scheduler, the person leaving and a person with a stale step-up cannot cancel an exit; another holder cancels it once.
- **AS-EC-AC7**: The proposer cannot confirm; another holder confirms the version read; an older version answers 409; neither person on the two records can propose or confirm.
- **AS-EC-AC8**: A grant revoked, or a second factor lost, between the route guard and the write leaves no row.

### Every holder reaches their own act (ruled 2027-01-01, PROVISIONAL; owner confirms before main)

- A holder of only `hr.partition.<partition>.write`, or only `hr.linkage.verify`, reaches the employment records screen from the menu and is offered that act alone. `GET /hr/employment-choices` admits these grants too, at the schools where they are held, with the least each act needs: a partition writer gets names, ids and the id and version of the current employment; a linking holder gets names and ids. Period and exit state stay with `hr.employment.read`, school by school. A partition read grant alone opens no staff list. The other employment reads do not widen.
- `GET /hr/employment-choices?staff_id=` answers that one person under the same rules, so the staff record can open the employment the server holds.

Acceptance (PROVISIONAL):

- **AS-EC-AC9**: Each holder of one write grant, and the holder of `hr.linkage.verify` alone, goes from the menu to a saved act; no other employment read opens to them.
- **AS-EC-AC10**: Without a grant, with a role label only, a sibling school's or another tenant's grant, a support session or no second factor, the choices answer nothing. A person who reads at one school and writes at another sees period and exit state only at the first.
- **AS-EC-AC11**: The staff record shows the partition form on the first visit, and the linked and possible-duplicate lists are read to their last page.

## Assumptions

- No requirement of this feature is in list A, B or C of FIRST_SCHOOL_PORTAL_V1. The first school is staff-only and collects only name, work email, role grants and school assignment; personal phone, national ID and HR records are explicitly not collected in V1 (profile section 5).
- The live `staff` module (create, update, offboarding, leave requests and balances, HOD and homeroom assignments) is current-state evidence. It already stores identity, contact, national id, bank, tax, salary and employment status in one `staff` row; this spec treats that as a gap to partition, not a conforming design.
- HR (`BP-HR-001`) and payroll (`BP-PAYROLL-001`) are nonterminal, separately activatable candidates that Blueprint chapter 8 says belong to no pilot until a country-specific labor/privacy authority, accepted architecture, threat model and executable acceptance set exist. This feature specifies only the five boundary requirements, not recruitment, time, performance, grievance or payroll.
- Principal binding, grants, revocation and session fencing belong to Feature 21; this feature only requires that employment events call them explicitly and never mutate them as a side effect.
- Evidence files (contracts, IDs, certificates, bank evidence) use the backend-issued one-purpose file capability (OWNER-FILE-001); the first-school profile enables no uploads, so contract proof in the first profile is a reference to paper held by the school, recorded as an evidence class, not a file.

## Edge Cases

- A new staff member is created with a `role` in the request body: the role field must not create a grant; it may only seed a proposed assignment that an authorized actor grants separately.
- An exit is scheduled for a future instant and the actor then cancels it before the boundary: no grant or session was fenced, and the cancellation is itself a recorded version.
- An exit takes effect while the person holds roles at a second tenant: only this tenant's grants and sessions are fenced; the other tenant is untouched (grants are tenant-scoped).
- Two applicants share email, name, phone or government identifier: the system shows a "possible duplicate" signal to an authorized reviewer but creates no merge, account, payee or bank destination.
- A manager searches by a bank or tax number fragment: the search index must not contain these classes for the manager capability, so the query returns nothing rather than a masked match.
- A second active employment version for the same person, leaf and overlapping dates is submitted: refused as a conflict; the existing version is unchanged.
- An employment reference names a school (leaf) that belongs to a sibling leaf or another tenant: refused with the uniform not-found; no existence hint.
- A subscription plan that mentions payroll is activated: no payroll surface appears; payroll stays absent until its own profile row is enabled.
- Concurrent edits of terms by two HR administrators: compare-and-set on version; the loser gets a conflict and the earlier version stays intact.

## Success Criteria

- **SC-001**: All 5 requirements and 5 acceptance criteria have a Gherkin scenario, 25 Test Coverage Map rows and an anchor that fails when its guarantee is removed (BP-GLOBAL-AC-012).
- **SC-002**: Hiring a staff member produces zero `user_roles`/grant rows and zero sessions; exit scheduling produces zero fencing before the effective instant and complete fencing at it (verified by a clock-controlled test).
- **SC-003**: No list, detail, export or search response for the manager capability contains any accommodation, health, grievance, bank, tax or safeguarding field (verified against the response schema allowlist and a fixture containing every sensitive class).
- **SC-004**: Two applicants with matching identifiers yield zero merges, accounts, payees and bank destinations until a distinct verified linkage record exists.
- **SC-005**: A wrong-school employment reference and an overlapping active version are both refused and leave the prior version byte-identical.

---

## Data Ownership & Isolation

Authority is never inferred from a role label, rank or wildcard (`docs/architecture/RBAC.md`). The authoritative boundary is NestJS authorization plus explicit tenant and school/resource predicates; client navigation and guards are presentation only. Backend Prisma runs as `service_role` and bypasses RLS, so RLS independently protects non-bypassing roles but can never repair an unscoped backend query. The ADR-006 topology applies: one group root, one school per leaf, with sibling leaves isolated from each other.

| Rule | Requirement |
|---|---|
| Tenant and school scope | Every employment, assignment and partition row carries `tenant_id` and the leaf `organization_id`; reads and writes predicate both. A cross-leaf reference is refused. |
| Partition capabilities | Each data partition (contact, identity/right-to-work, safeguarding/background, qualifications, accommodation/health, conduct/grievance, performance, leave, time, compensation, bank/tax, payroll) has its own read and write capability; an assignment/contact view never implies any other. |
| Manager scope | A manager reads only direct-report assignment and contact fields; the report relationship is a verified relationship, not a role label. |
| Grants are separate | Employment status never derives a role; `user_roles`/grant rows change only through the grant workflow (OWNER-GRANT-001) by an actor whose own authority covers the grant (delegation ceiling). |
| Exit boundary | An exit schedules a durable security transition with an effective instant; sessions and grants are fenced at the next protected boundary after that instant. History (employment, academic, financial) is retained. |
| Linking | A person-to-employment, employment-to-account and employment-to-payee link each require their own proof record and verifier; matching attributes never link. |
| Audit | Hire, version change, link, partition read of sensitive classes, exit scheduling, cancellation and fencing each write an atomic audit fact; sensitive-partition reads are audited with purpose. |

---

## Key Entities

- **Person**: stable identity of a human (Feature 21 owns principal binding); never merged by attribute matching.
- **EmploymentRelationship**: employer/tenant/leaf-scoped, effective-dated, versioned record with minimum contract-proof class.
- **EmploymentTermsVersion**: append-only version of terms (schedule, location, probation, compensation reference) with actor, reason and prior version.
- **StaffAssignment**: job, department, class and subject assignment; distinct from any application role grant.
- **AccessGrantLink**: explicit reference from an employment relationship to a grant the grant workflow issued; absence is the default.
- **ExitTransition**: scheduled, cancellable security transition with an effective instant that fences grants and sessions.
- **StaffDataPartition**: one purpose class (contact, identity, safeguarding, qualifications, health, conduct, performance, leave, time, compensation, bank/tax, payroll) with its own capability and audit.
- **VerifiedLinkage**: proof record for person-account, person-employment and employment-payee links.
- **HrFamilyStatus / PayrollFamilyStatus**: reconciliation markers recording that both families remain unapproved and independently activatable.

---

## API Requirements

NestJS is the only business API. The first-school release enables none of these operations; the table is the target contract. Lists use cursor pagination (limit 1..100); every mutation carries an `intent_id`.

| Operation | Method and path (proposed) | Purpose | Authorization predicate | Idempotency |
|---|---|---|---|---|
| Create employment relationship | `POST /hr/employments` | Person + leaf + effective dates + contract-proof class | `hr.employment.create` for the leaf; person verified; no overlapping active version | `ZERO_OR_ONE` |
| Version terms | `POST /hr/employments/:id/versions` | New effective-dated version with reason and prior-version reference | `hr.employment.version` for the leaf; compare-and-set on current version | `ZERO_OR_ONE` |
| Read employment | `GET /hr/employments/:id`, `GET /hr/employments?after=&limit=` | Minimized projection by partition | per-partition read capability and manager relationship | read-only |
| Read staff partition | `GET /hr/staff/:id/partitions/:partition` | One purpose partition | capability for that partition only; audited | read-only |
| Schedule / cancel exit | `POST /hr/employments/:id/exit`, `DELETE /hr/employments/:id/exit` | Durable security transition at an effective instant | `hr.exit.schedule`; fencing is performed by the grant/session workflow at the boundary | `ZERO_OR_ONE` |
| Record verified linkage | `POST /hr/linkages` | Person-account, person-employment or employment-payee link with proof | `hr.linkage.verify`; verifier differs from requester where profile requires | `ZERO_OR_ONE` |
| Hire (compose) | `POST /staff` (existing) becomes composition of person + employment + proposed assignment | Never creates a role grant | `staff.create` plus separate grant call | `ZERO_OR_ONE` |

Error codes: `400` DTO, `401`, `403` capability missing, `404` uniform for unknown or out-of-scope id, `409` version/overlap conflict, `422` missing contract proof or unverified linkage, `429`. Responses are allowlisted per partition and never contain fields of another partition. No payroll route exists in this feature. OpenAPI is regenerated through `swagger:export`; the Dart and TypeScript projections are regenerated by the pinned scripts only.

### Existing operations in the live repository (current-state inventory, read-only evidence; not approval)

| Method | Path | Handler | Controller | Declared role/capability guard |
|---|---|---|---|---|
| `POST` | `/staff/leave/requests` | `createRequest` | `leave.controller.ts` | skipRoles |
| `GET` | `/staff/leave/requests` | `findAll` | `leave.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD |
| `GET` | `/staff/leave/requests/staff/:staffId` | `findByStaff` | `leave.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.T |
| `POST` | `/staff/leave/requests/:id/approve` | `approve` | `leave.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD |
| `POST` | `/staff/leave/requests/:id/reject` | `reject` | `leave.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD |
| `POST` | `/staff/leave/requests/:id/deny` | `deny` | `leave.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD |
| `POST` | `/staff/leave/requests/:id/cancel` | `cancel` | `leave.controller.ts` | skipRoles |
| `GET` | `/staff/leave/balance/:staffId` | `getBalance` | `leave.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.T |
| `POST` | `/staff/assignments` | `assignSubject` | `staff-assignments.controller.ts` | UserRole.ADMIN |
| `DELETE` | `/staff/assignments/:id` | `removeAssignment` | `staff-assignments.controller.ts` | UserRole.ADMIN |
| `GET` | `/staff/:id/assignments` | `getAssignments` | `staff-assignments.controller.ts` | UserRole.ADMIN |
| `GET` | `/staff/teachers` | `listTeachers` | `staff-by-user.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole |
| `GET` | `/staff/by-user/:userId` | `findByUserId` | `staff-by-user.controller.ts` | UserRole.ADMIN,     UserRole.PRINCIPAL,     UserRole.OW |
| `GET` | `/staff/hod-assignments` | `listAssignments` | `staff-hod.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPA |
| `GET` | `/staff/hod-assignments/orphaned-count` | `orphanedCount` | `staff-hod.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPA |
| `GET` | `/staff/eligible-hod` | `eligibleHod` | `staff-hod.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPA |
| `GET` | `/staff/department-presets` | `departmentPresets` | `staff-hod.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPA |
| `GET` | `/staff/institution-level` | `institutionLevel` | `staff-hod.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPA |
| `GET` | `/staff/:id/is-homeroom-teacher/:classId` | `isHomeroomTeacher` | `staff-homeroom.controller.ts` | ...READ_ROLES |
| `POST` | `/staff` | `create` | `staff.controller.ts` | UserRole.ADMIN |
| `GET` | `/staff/stats` | `getStats` | `staff.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPA |
| `GET` | `/staff` | `findAll` | `staff.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPA |
| `GET` | `/staff/:id` | `findOne` | `staff.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPA |
| `PATCH` | `/staff/:id` | `update` | `staff.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPA |
| `DELETE` | `/staff/:id` | `remove` | `staff.controller.ts` | UserRole.ADMIN |

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal only, MUI v7; the native app has no role in this feature. Existing pages that D4 will reshape (live repo, read-only evidence): `apps/portal/src/pages/staff/StaffManagement.tsx`, `StaffDashboard.tsx`, `StaffDetails.tsx`, `StaffDetailsEdit.tsx`, `LeaveManagement.tsx`, `LeaveManagementComponents.tsx`.

| View | Content | States |
|---|---|---|
| Staff directory | Assignment and contact fields only for the manager capability; sensitive partitions are not columns, filters or search targets | loading, empty "No staff yet", error with request id, offline banner with no queued write, denied view |
| Staff detail | Tabs per partition shown only when the viewer holds that partition capability; each tab states its purpose and that reads are audited | per-tab denied state ("You do not have access to this information") that does not reveal whether data exists |
| Hire dialog | Person, leaf, start date, contract-proof class; a clear note that hiring grants no access and a link to the separate grant workflow | validation, conflict (overlap), success with "no access granted yet" |
| Employment terms | Version timeline; "add version" with reason; wrong-school and overlap refusals shown as plain reasons | conflict state keeps the draft |
| Exit scheduler | Effective instant, preview of what will be fenced at that instant, cancel action | scheduled, cancelled, fenced states |
| Linkage review | Possible-duplicate signals and the proof form; no automatic merge control exists | empty, pending, verified |

Accessibility: WCAG 2.2 AA; sensitive tabs do not rely on colour; keyboard-complete dialogs; no layout assumes Western name order, long and multi-part names wrap (BP-GLOBAL-AC-009). English only in the first profile (OWNER-UX-001).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Current state (`backend/prisma/schema.prisma`, model `staff`): one row mixes identity (`user_id`, `date_of_birth`, `gender`, `national_id`), contact (`phone`, `address`, emergency contact), employment (`staff_number`, `employee_type`, `hire_date`, `employment_status`, `contract_end_date`, `termination_*`), compensation and bank/tax (`salary`, `bank_*`, `tax_pin`, `nssf_number`, `nhif_number`) and qualifications as JSON. `staff_leave_requests` and `staff_leave_balances` are tenant-scoped but leaf scope is only reachable through `staff.organization_id`. Hiring writes `user_roles` from the request's `role`; offboarding deletes the tenant's `user_roles` immediately and soft-deletes the staff row.

Required target (migrations only; RLS on every table; `tenant_id` and `organization_id` on every tenant-scoped row; reversible):

| Table | Key columns | Constraints |
|---|---|---|
| `hr_employments` | `id`, `tenant_id`, `organization_id`, `person_id`, `status`, `current_version_id` | FK person and leaf; one active relationship per person, leaf and overlapping period (exclusion constraint) |
| `hr_employment_versions` | `id`, `tenant_id`, `organization_id`, `employment_id`, `version`, `effective_from`, `effective_to`, `terms_ref`, `proof_class`, `reason`, `actor_id`, `prior_version_id` | append-only; no UPDATE or DELETE grant; unique (employment_id, version) |
| `hr_staff_assignments` | `id`, `tenant_id`, `organization_id`, `employment_id`, `kind`, `target_id`, `effective_*` | distinct from `user_roles` |
| `hr_partition_*` (contact, identity, safeguarding, qualifications, health, conduct, performance, compensation, bank_tax) | `id`, `tenant_id`, `organization_id`, `employment_id`, partition payload, `classification` | one table per purpose, separate RLS policies and grants; bank/tax and identity fields encrypted at the column level |
| `hr_exit_transitions` | `id`, `tenant_id`, `organization_id`, `employment_id`, `effective_at`, `state`, `cancelled_at`, `actor_id` | state in (scheduled, cancelled, effected); effected rows reference the fencing event |
| `hr_linkages` | `id`, `tenant_id`, `organization_id` (leaf that verified the link; a person-to-account link that legitimately spans leaves is a `TENANT`-scope row with an explicit `scope_kind` and named tenant capability per ADR-006, never a null wildcard), `scope_kind`, `kind`, `left_ref`, `right_ref`, `proof_ref`, `verified_by` | verifier recorded; no attribute-based creation path; composite same-tenant FKs on both refs |

A migration moves sensitive columns out of `staff` into their partitions in expand/contract order and keeps `staff` as a minimized directory view. No generated Supabase types or client files are hand-edited. Salary is `Decimal` and serializes to a JSON string; money in partitions carries an explicit currency.

---

## Security, Privacy & Offline

**PII classes (highest sensitivity first):** safeguarding/background and health/accommodation; bank/tax/national id; grievance and conduct; compensation; performance; qualifications; leave reasons; contact. Free-text leave reasons and notes are treated as potentially health data and hidden from ordinary managers (BLUEPRINT.md 8.3).

**Audit events:** `hr.employment.created|versioned`, `hr.partition.read` (with purpose), `hr.exit.scheduled|cancelled|effected`, `hr.linkage.verified`, `hr.access.denied` (identifier-free). Audit of sensitive-partition reads is mandatory and itself access-controlled.

**Threats specific to this feature:** attribute-matching merges (identity confusion), implicit privilege on hire, premature or missed fencing on exit (insider after exit), search or export side channels that leak partitions, mass-assignment through `role` or status fields, and payroll features appearing through a plan flag.

**Threats considered (STRIDE-level, per `SECURITY_SPEC.md`):** spoofing of the acting principal (actor always from the verified session, never from a body field); tampering with scope (tenant/school/resource ids in paths and bodies are untrusted); repudiation (append-only audit facts with actor, scope, operation id and request id); information disclosure (minimized projections, redacted logs and telemetry, uniform not-found for foreign resources); denial of service (pagination caps, per-route throttling, bounded payloads); elevation of privilege (no role-label authority, no operation reachable through a sibling capability).

**Offline (rule 6 of `CLAUDE.md`):** online-only. The portal's generic offline queue is disabled for the first-school profile (FIRST_SCHOOL_PORTAL_V1 section 6); this feature adds no service-worker cache, IndexedDB or localStorage business data and no replayable write. Recovery point: every server-acknowledged commit is durable; unsaved form input on a lost device or tab is lost and the UI says so.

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
- **Scale (planning, profile section 9):** up to 150 staff per tenant for the first school; the target design must not assume a small constant, and directory queries remain keyset-paginated at any size.
- **Exit timing:** fencing is observed at the next protected boundary after the effective instant; the maximum acceptable lag is a profile threshold, OPEN until measured (no figure invented here).
- **Localisation:** names are stored and displayed as written, long and multi-part names supported; no Western given-name/surname assumption; dates in the school timezone and calendar.
- **Data retention:** employment, grievance and safeguarding records follow country-specific retention that counsel sets (LB-08); the feature stores a retention class per partition and enforces whichever period the profile supplies.
- **Availability and RPO/RTO:** follows platform targets (LB-32); a scheduled exit is durable and survives restart because it is a database row evaluated at the boundary, not an in-memory timer. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.

---

## Observability & Operations

Every operation emits a redacted structured log line (operation id, request id, tenant and school as opaque ids, outcome class, latency; never request bodies, credentials, tokens or personal data), a counter and latency histogram by outcome, and an audit fact for protected mutations (BP-AUDIT-WRITE-001). Authorization denials are counted and logged without protected identifiers or payloads. Production signals follow BP-GLOBAL-AC-011: user-outcome success, failures, latency, traffic, saturation, queue and reconciliation age, and denials, without high-cardinality or personal-data labels. The alert owner is decided (the platform owner as solo on-call in school hours, OWNER-OPS-001-ONCALL) and alerts route through the OPS-ALERTING-001 provider; numeric alert thresholds and runbooks are profile evidence (LB-26) that stay OPEN until the owner sets them, and any recommended default in this file is a planning value; product analytics and session replay stay off for the first school (LB-26).

Feature-specific signals: `hr.exit.effected` lag (effective instant to first fenced request, no personal labels), count of `hr.partition.read` by partition (not by person), count of refused overlapping versions, and count of possible-duplicate signals awaiting review. A sensitive-partition read outside the actor's usual pattern is a security signal (threshold and owner OPEN, OWNER-OPS-001). Runbook entries: an exit whose fencing did not run (re-run the boundary job, verify sessions ended), wrong-person linkage correction (append a correction, never edit), and revoking a manager's partition capability. Support tooling: operator audit search by employment id and actor; no tooling can read partition payloads.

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
| Exit effective time passes but the fencing job has not run | Boundary check on the next protected request compares now to the effective instant | The next request after the instant is denied even if the job lagged | Fencing is idempotent per exit transition (`ZERO_OR_ONE`); re-running reproduces the same fenced set | Run the job; verify sessions ended; audit shows `effected` with the observed lag |
| Hire request retried after a timeout | Same `intent_id` and semantic digest | One employment relationship, no duplicate person, no role | Second call returns the first outcome | None; confirm via employment id |
| Wrong-person linkage recorded | Reviewer notices a mismatch | Linkage shown with a correction action | Correction appends a superseding record; downstream accounts/payees created from the wrong link are fenced and flagged | Append correction, re-verify, reconcile dependants |
| Overlapping employment versions submitted concurrently | Exclusion constraint or compare-and-set | Conflict message; earlier version intact | One ordered outcome | Reapply as a new version with a reason |
| Sensitive partition read after capability revoked | Per-call capability check | Denied state with no data | No cached partition payload in the client | Re-grant through the grant workflow |

---

## Rollout, Migration & Feature Flags

Release-profile gating comes first: a requirement not named by an approved profile has no reachable success path (BP-RELEASE-AC-001), so this feature ships dark. Nothing is activated by deploying code; activation is the ADR-007 runtime envelope plus the owner's trust decisions (TRUST-R1 by 2026-10-30, TRUST-R2 by 2026-11-16, PROFILE-R1 by 2026-11-06), and no live Supabase action happens before development and testing are complete (owner policy 2026-09-29). Schema changes follow expand/contract: add nullable or new tables and backfill first, dual-read behind the flag, switch reads, then contract in a later release; every migration has a rehearsed rollback or forward-recovery path (BP-GLOBAL-AC-010). A kill switch disables the feature's routes server-side and leaves data intact.

Order: (1) add the new `hr_*` tables empty with RLS and `tenant_id`; (2) backfill `hr_employments` and the first version from `staff` rows (hire date, status, contract end) and move sensitive columns into their partitions with column-level encryption, quarantining rows whose leaf cannot be resolved; (3) switch directory reads to the minimized view; (4) change hire to compose person + employment + proposed assignment and stop writing `user_roles` from `role`; (5) replace immediate offboarding role deletion with the scheduled-exit transition (the old behaviour remains available only as an explicit, immediate effective instant); (6) contract: drop sensitive columns from `staff` in a later release after one release of dual reads. Feature flags: `hr.partitions` and `hr.exit-scheduler` independently; both off until the profile names them; payroll has no flag in this feature because it has no code. Rollback: steps 1-3 are additive; step 4 and 5 are reversible by flag until contract. First-school note: with HR records not collected in V1, the migration of existing staff data is a pre-activation task for the school's own roster, not part of the profile.

---

## Dependencies, Risks & Open Questions

**Upstream:** [Feature 21 — Identity relationships](feature-21-identity-relationships.md) (principal binding, grants, session fencing, explicit-proof linking); OWNER-GRANT-001 and OWNER-IDENTITY-001; BP-FILE-* rows for any evidence upload (disabled in V1); LB-08 for retention and lawful-basis matrix. **Downstream:** payroll (`BP-PAYROLL-001`, not specified), leave/time/performance features, Feature 22 staff assignments to cohorts.

| Risk | Mitigation |
|---|---|
| Existing `staff` columns already hold bank/tax/national-id data in one readable row | Partition + column encryption migration with dual-read period; response allowlists enforced by tests |
| Hire still seeds roles from the request body | D3 removes the write; negative test asserts zero grants after hire |
| Immediate role deletion on offboarding conflicts with scheduled effective-time fencing | Introduce the exit transition; keep immediate exit as an explicit instant |
| Fixed leave defaults (e.g. annual 21 days in the balance helper) read as universal policy | Source leave rules from the effective contract profile; refuse unknown types instead of defaulting to zero or a constant |
| HR scope creep into recruitment, time, performance and payroll | Out of Scope lists them; reconciliation keeps both families unapproved |

| Open question | Owner | Due |
|---|---|---|
| Country-specific labor and privacy authority for the first school (gates any HR family activation) | Owner with counsel (LB-08) | PROFILE-R1 2026-11-06 |
| Minimum contract-proof classes accepted when no file upload is enabled | Owner (OWNER-FILE-001) | Before D3 starts |
| Manager relationship source (who counts as a direct report) | Architecture lane with Feature 21 | Before D3 starts |
| Retention period per partition | Counsel via LB-08 | PROFILE-R1 2026-11-06 |
| Write-path reconciliation: the declared D3-D5 write paths cover `backend/src/staff/**` and the D2/D5 specs, but not `supabase/migrations`, `backend/prisma/schema.prisma`, `backend/openapi.json`, `packages/*`, new `backend/src/hr/**` files or the portal `apps/portal/src/pages/staff/` pages this spec reshapes. Recommended default: add those paths to D3/D4 through the task catalogue (same mechanism as [Feature 15](feature-15-durable-process.md) C1); until then anchors in `staff.controller.spec.ts`/`staff.service.spec.ts` are placement, not evidence, and no D3 state is reported VERIFIED | Engineering lead | Before D3 starts |
| Already-stored V1-excluded staff columns (national id, bank, tax, salary, personal phone) in any environment holding real data: purge, quarantine or retain under counsel's basis? Recommended default: no real staff data is loaded before the decision (owner policy 2026-09-29); any existing values are hidden by FR-017 and not exported | Owner with counsel (LB-08) | Before real staff data is loaded |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-EXPORT-FILE-SUCCESSORS** (DECIDED). Successors to OWNER-EXPORT-001 and OWNER-FILE-001 (README), including 15 formats/scanner, 17 contract-proof classes, 23 digital resources, 33 Q7 incident attachments, 52 Q1/54 Q3 shared table, 54 Q1 immutability, 60 Q4 evidence types, 69 API-FILE-002, 73 scanner vendor, 74 Q1, 81 O-81-1. **Decided value:** No successor in release 1: no uploads, downloads, attachments, exports, report cards or tenant-facing /backup/* routes, all absent from the build. Evidence and provenance fields are typed references, not attachments (17 contract proof = typed reference class plus issuer and date; 33 incident evidence and 60 evidence = text plus typed references with custody events). A later profile may add files or exports only after (a) a named scanner/malware policy version or a written sig-v1-only risk acceptance, (b) D3-FILE ingestion finished, (c) the G-23 eTag check, (d) counsel-approved recipients and retention, and (e) its own LB-06 cells. Design for that later profile: one shared artifact store (bytes, digest, expiry, retrieval capability) with separate export and issued-document state machines referencing it (52/54); immutability by promotion to an address the issuing capability cannot write, otherwise the object stays quarantined (54 Q1); API-FILE-002 stays open for every profile until then (69). Report cards (Option B) are considered only under the OWNER-EXPORT-001 trigger.
- **O-17-3** (DECIDED). Manager relationship source (who counts as a direct report). **Decided value:** An explicit, effective-dated reporting-line relationship recorded through feature 21's relationship model at leaf scope, never inferred from role labels, departments or hod_assignments.
- **O-17-6** (DECIDED-PENDING-EVIDENCE). Already-stored V1-excluded staff columns (national id, bank, tax, salary, personal phone). **Decided value:** No real staff data is loaded before counsel's decision; the new projects are built from the baseline schema with synthetic data only and the legacy dump is never loaded into a hosted project, so no such values exist in release environments. FR-017 hides these columns from every response and export; their purge, quarantine or retention basis for any future real data is counsel's (LB-08). Evidence that changes it: counsel's matrix for staff data.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Every executable anchor of this feature is a Jest case in the backend. The acceptance criteria are server-boundary invariants (scope refusal, idempotency, concurrency, append-only history, no automatic consequence), and under CLAUDE.md rule 8 and ADR-006 client guards and screens are presentation controls only, so NestJS is the authoritative surface that must prove them; the graph also declares no `.test.tsx`, Playwright or Flutter test path for these tasks. A portal state or accessibility anchor would need a UI-provable criterion plus a Vitest file under `new_paths` in `features/anchors/<FEATURE-ID>.json`; none is invented here, and the screen states in the Screen Requirements section are verified by the accessibility checks below and the D4/D5 review rather than by an anchor. Pyramid and ownership by graph task:

| Layer | Graph task | What it proves | Anchor files (count of cases) |
|---|---|---|---|
| Specification trace | PRODUCT-D1-BPA-EMPLOYMENT-RELATIONSHIPS | every requirement and AC of this file is traceable to PRODUCT_SPEC (SPEC-CASE requirement-trace) | `requirement-trace` (5) |
| Unit: policy helper | PRODUCT-D2-BPA-EMPLOYMENT-RELATIONSHIPS | the nonactivating, versioned policy-input and target-contract boundary behaves per the AC without enabling any operation | `backend/src/common/graph-employment-relationships-policy-helper.spec.ts` (5) |
| Unit and contract: server trust/data primitives | PRODUCT-D3-BPA-EMPLOYMENT-RELATIONSHIPS | DTO validation, explicit tenant/school/resource predicates, idempotency and OpenAPI contract of the server primitives | `backend/src/staff/staff.controller.spec.ts` (5) |
| Integration: joined journey | PRODUCT-D4-BPA-EMPLOYMENT-RELATIONSHIPS | primitives compose into the admitted portal journeys with the right states and no direct provider access | `backend/src/staff/staff.service.spec.ts` (5) |
| Acceptance, adverse and mutation | PRODUCT-D5-BPA-EMPLOYMENT-RELATIONSHIPS | the AC holds in the target environment, adverse cases are refused, and each controlling check fails when mutated | `backend/src/common/graph-employment-relationships-acceptance.spec.ts` (5) |

Gates that must pass before any anchor is claimed (CLAUDE.md verification battery; no result is claimed by this spec):
- Backend authoritative run: verify `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; coverage gate 99/99/99/81 (lines/statements/functions/branches).
- Fast mirror `bash scripts/ci-local-gates.sh`, including the `tsc` gate (ts-jest is transpile-only, so type errors do not fail unit tests), lint, the god-file caps and the semgrep invariants ratchet (`bash scripts/semgrep-invariants-ratchet.sh`; the finding count may never exceed `.semgrep-baseline`).
- OpenAPI freshness: `cd backend && npm run swagger:export`; the `openapi-freshness` gate fails a PR that changes controllers or DTOs without the regenerated `backend/openapi.json`; the TypeScript and Dart projections are regenerated only by the pinned scripts.
- Portal pages touched by D4: `pnpm --filter @brightpath/portal test` (Vitest), MUI only, no direct Supabase business-data calls.
- Mutation proof for every controlling check (BP-GLOBAL-AC-012): revert the guard, watch the anchor fail, restore, watch it pass; the receipt is retained with the anchor, and no skip, mask or implementation-authored assertion is sole proof.
- Real database: migrations and RLS are exercised against a disposable PostgreSQL through the canonical runner, with the non-bypassing role used for RLS negatives and the service role used to prove the backend adds its own predicates; where the runner cannot supply it the item stays OPEN rather than being mocked.
- Load, device and network budgets: profile evidence (UX_SPEC section 9), OPEN until measured; Flutter and device tests are not applicable to the first-school profile.

Feature-specific cases D3 to D5 must contain: (1) a hire test asserting zero `user_roles`/grant rows and zero sessions afterwards, including when the request body carries a `role`; (2) a clock-controlled exit test (before, at and after the effective instant; cancellation before the instant; a second tenant's grants untouched); (3) a sensitive-class fixture holding every partition and a manager-capability test over list, detail, export and search proving none of the sensitive classes appear in any projection; (4) a duplicate-identifier test with two applicants matching on email, name, phone and government identifier proving zero merges, accounts, payees and bank destinations; (5) overlapping-version and wrong-leaf tests proving the prior version is byte-identical after refusal; (6) a payroll-absence test proving no payroll route, job or table is reachable through a staff record or a subscription plan. Load: the directory list at 150 staff and the partition-read audit write are checked for index use; no latency threshold is asserted (OPEN).

---

## DevSecOps & Supply Chain

STRIDE per operation family (mitigations name the control that the anchors prove):

| Operation family | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Hire and employment versions | Actor and leaf from the verified principal; person must be verified | Append-only versions; exclusion constraint on overlapping active versions; DTO whitelist rejects `role`/status injection | Atomic audit of create and every version with reason and prior version | Allowlisted projection per partition | Pagination cap; bounded payload | Hire creates no grant; grant changes only via grant workflow with delegation ceiling |
| Sensitive partitions (health, bank/tax, grievance, safeguarding) | Per-partition capability tied to the verified principal | Separate tables and grants; encrypted columns | Every read audited with purpose | No search index or export includes them for ordinary managers | Throttled partition reads | Manager capability cannot read other partitions; no role label implies access |
| Exit scheduling and fencing | Only an authorized actor schedules; the boundary check uses server time | Transition row is durable and idempotent; cancel is itself recorded | Audit of schedule, cancel and effect | Preview shows counts, not other people's data | Fencing job bounded per run and resumable | Exit cannot be used to widen grants; fencing is monotone |
| Identity linkage | Verifier is a distinct principal; proof record required | No attribute-matching creation path | Link and correction are audited | Possible-duplicate signal reveals no matched attribute values | Review queue bounded | A link cannot create an account, payee or bank destination by itself |

OWASP API Security Top 10 (2023) mapping: API1 broken object-level authorization and API5 broken function-level authorization are answered by the explicit tenant/school/resource predicate plus capability per operation and the uniform not-found; API2 broken authentication by the ADR-005 BFF session (opaque HttpOnly cookie, CSRF contract, no provider token in browser JavaScript); API3 broken object property-level authorization by per-partition response allowlists and DTO whitelisting; API4 unrestricted resource consumption by pagination (max 100), bounded payloads and per-route throttling (limits are provisional until LB-34); API6 unrestricted access to sensitive business flows by idempotent, reviewed workflows; API7 SSRF is not applicable (no server-side fetch of caller URLs in this feature); API8 security misconfiguration by Helmet and the SECURITY_SPEC header policy; API9 improper inventory management by OpenAPI as the single operation inventory and release-profile discovery (LB-12); API10 unsafe consumption of APIs by treating any provider data as untrusted and unverified until reconciled.

Tooling and supply chain: the semgrep rules live in `.claude/semgrep/brightpath-invariants.yml` and run as a ratchet; new invariants for this feature are added there, never as one-off scripts. Secrets are never in code, fixtures or logs; provider credentials stay in custody outside this feature and rotate through the provider-custody process. This feature introduces no new third-party dependency by design; if D3 needs one, record licence, maintenance status, known CVEs and a pinned lockfile entry first, and regenerate the SBOM (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`). Service roles are least-privilege: the backend `service_role` is used only through the Prisma service with explicit predicates, and no client receives a service key. A signed-release impact exists only through ADR-007: this feature adds catalogue operations that stay unlisted until the owner's trust decisions.

Dependencies: column-level encryption for identity and bank/tax partitions uses the platform's existing key handling; if a new library is required, record licence, maintenance and CVE posture first. Secrets: encryption keys never in code or logs and rotate under provider custody. Semgrep: add rules that fail (a) any write to `user_roles` from a hire path, (b) any select of a sensitive partition column from a directory/list/export/search query, and (c) any payroll symbol imported into the staff module.

---

## Code Quality & Consistency

Layering is controller -> service -> helper: controllers validate DTOs and delegate (cap 150 lines), services orchestrate (cap 200 lines), and scope predicates, transitions and policy rules live in extracted `-helper.ts` / `-guard.ts` files (uncapped); portal sources stay under 300 lines per file by extracting components and hooks. The god-files guard denies growing an over-limit file, so plan edits under the caps. Errors use the registered error envelope and codes (BP-ERROR-CONTRACT-001); ids follow BP-IDENTIFIER-CONTRACT-001. Never hand-edit generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, generated OpenAPI clients); regenerate through the pinned scripts and review the whole diff. Naming follows the existing module conventions (`<module>.controller.ts`, `<module>-<concern>.helper.ts`, DTOs under `dto/` with `*.dto.spec.ts`).

Existing modules to reuse and extend (from the D3 write paths): `backend/src/staff`, `backend/src/staff/dto`, `backend/src/staff/leave`, `backend/src/staff/leave/dto`. Reuse `common/organization-scope.helper`, `common/keyset-pagination.helper` and `common/tenant-timezone.util` rather than re-implementing scope, paging or timezone logic.

Concrete reuse: keep `staff-organization-scope.helper.ts`, `staff-offboarding.helper.ts` (extend with the scheduled transition rather than deleting immediate behaviour), `staff-provisioning-context.helper.ts` and the leave balance transaction helper as patterns; `staff.service.ts`, `staff-core.service.ts` and the controllers must be split into new helpers (`staff-hire-composition.helper.ts`, `hr-exit-transition.helper.ts`, `hr-partition-read.helper.ts`) before adding behaviour. Remove the compile-time leave default (`DEFAULT_DAYS`) in favour of profile-supplied rules. Portal pages under `apps/portal/src/pages/staff/` must be split below 300 lines per file as they change.

---

## UX Content, Design System & Accessibility

Web uses MUI v7 only (`sx` or `styled()`, no Tailwind in new code) with the portal theme tokens; native Material 3 is not in scope for the first-school profile. Information architecture follows ROUTE_CLASSIFICATION.md (admin workflows under `/portal/*`); navigation and discovery show only operations the active release profile lists, and a deep link to a disabled operation is denied by the server. Copy is plain language: every error says what happened and what to do next, never blames the user and never exposes internal ids or provider text (UX_SPEC). Required screen states for every view: loading, empty, partial, error, offline, stale, denied, conflict, success. Localisation and RTL readiness: strings externalised, no concatenated sentences, plural and gender formatting through the message system, long and multi-part names and non-Latin scripts supported, dates and numbers formatted by locale in the school timezone; the first profile ships English only (OWNER-UX-001). Responsive and low-bandwidth: usable at phone width on a current low-end Android in Chrome, no unbounded lists or images, skeletons instead of spinners that hide layout, and no feature depends on a service worker.

Accessibility checks (WCAG 2.2 AA, BP-GLOBAL-AC-008) and how they are tested: keyboard-only completion of each journey (Vitest plus manual script), accessible names, roles and live regions for status and conflict messages (testing-library queries by role), colour contrast of tokens (design token check), target size at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), focus order and focus return for dialogs, reduced motion, screen-reader pass on the primary journeys (NVDA with Chrome) recorded as profile evidence, and error identification in text rather than colour alone.

Copy examples: hire confirmation "Staff member added. They cannot sign in or use the system until you give them access."; partition denial "You can see assignment and contact details only."; exit scheduler "At 17:00 on 12 December this person's access will end. Their records stay." Exit and linkage screens show consequences before commit and require a reason; the duplicate signal reads "These records may be the same person. They are not joined until someone verifies it."; names are never split into first and last by the UI.

---

## Compliance & Data Governance

Governing decisions are LB-08 (legal and privacy matrix, retention, lawful basis, rights handling) and the planning default of a standalone, staff-only, English-medium day school whose country is the owner's one outstanding fact (LB-04-FACTS). No legal period, lawful basis or cross-border conclusion is asserted here; each is a planning value for counsel. The platform principles that apply to every data class below: minimise at collection, bind to a purpose, redact from telemetry, encrypt as required, retain and delete under the approved data-class policy, and keep an audit trail of protected mutations (BP-GLOBAL-AC-007).

| Data class | Treatment |
|---|---|
| Contact and assignment | Minimised; visible to the line manager for direct reports; lawful basis employment administration (counsel to confirm) |
| Identity, right-to-work, national id | Highly sensitive; encrypted; HR-only capability; not collected in the first-school profile |
| Bank, tax, social-security numbers, compensation | Highly sensitive; encrypted; payroll-only purpose; excluded from logs and analytics; not collected in V1 |
| Health, accommodation, safeguarding/background, grievance, conduct, performance | Special-category or high-risk; separate partitions with named reviewers and audited reads; not collected in V1 |
| Leave records | Reasons may disclose health; reason text hidden from ordinary managers |
| Audit facts | Opaque ids and operation names |

Lawful basis, retention and deletion: country-specific and set by counsel (LB-08); every partition stores a retention class and the system enforces whichever period the profile supplies; deletion of a former employee removes or anonymises partitions per class while retaining the minimum employment record required for legal or financial history. Subject access and export: manual through the school in V1; the partition design makes a per-person export enumerable. Cross-border: hosting regions are OPEN pending LB-04-FACTS and LB-08. Processor obligations: Vercel and Supabase under the agreement; no HR-specific processor.

---

## Documentation & Support

API documentation is the generated OpenAPI/Swagger from DTO and decorator metadata (`backend/openapi.json`); every new endpoint carries summary, DTO schemas, error responses and an example. Docs to update in the same change as the code: `docs/architecture/ROUTE_CLASSIFICATION.md` for new portal routes, `docs/architecture/RBAC.md` for the capability additions, `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` only through the governed graph process, and the living reference for the feature. Release notes name the profile row and state plainly whether the operation is enabled. Training material and support routes are written only for operations the active profile enables; for the first school, nothing in this feature is enabled, so no end-user guide ships with it.

Docs to add when enabled: an HR administrator guide (hire without access, grant access separately, schedule and cancel an exit, verify a linkage) and a data-partition reference listing which capability reads which partition. `docs/architecture/RBAC.md` records that employment status never derives a role. Until enabled, the Blueprint reconciliation entry is the only user-facing statement.

---

## Blueprint Reconciliation

Normative spans: BLUEPRINT.md chapter 8 preamble and section 8.1 (identity, employment and access boundaries). Sections 8.2 (recruitment), 8.3 (employment, time, leave, development), 8.4 (payroll) and 8.5 (grievance, safeguarding, exit) describe the nonterminal candidates `BP-HR-001` and `BP-PAYROLL-001`; they are not requirements of this feature and are listed under Out of Scope.

**Resolved points**
- Blueprint 8.1 says hiring or employment status never automatically creates system access, and revocation is an explicit durable security transition observed at the next protected boundary from its configured effective time. PRODUCT_SPEC splits this into BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001 and BP-EMPLOYMENT-TERMS-001; no contradiction with PRODUCT_SPEC, the release profile or the owner decisions.
- Blueprint chapter 8 states that neither HR nor payroll belongs to the pilot. FIRST_SCHOOL_PORTAL_V1 section 5 agrees (HR records not collected). Resolved: all five rows are disabled for the first school.
- Blueprint 8.1 says uploaded evidence is not stored in generic JSON or returned through public storage links. The live `staff.qualifications` JSON column and `supporting_document_url` on leave requests contradict this. Resolved as a code gap for D3 (partition tables and capability-issued file references), not a spec change.

**Contradictions between the live code and the Blueprint (not between spec sources)**
- Hire writes `user_roles` from the request body role (violates 8.1 "never automatically creates system access").
- Offboarding deletes the tenant's roles immediately rather than at an effective boundary, and soft-deletes the staff row (8.1 requires a durable transition at its configured effective time with retained history).
- A fixed leave default (`DEFAULT_DAYS`, annual 21 in the balance helper) contradicts the chapter 8 rule that leave types and allowances are never universal defaults.

**OPEN items**
- OPEN (decision id `DECISION::BP-EMPLOYMENT-DATA-PURPOSE-001`): the exact partition list is the Blueprint's illustrative list; the country-specific legal matrix that fixes it is not yet decided (LB-08).
- OPEN (decision id `DECISION::BP-EMPLOYMENT-TERMS-001`): the minimum approved contract evidence differs by jurisdiction and is not decided.
- OPEN (decision id `DECISION::BP-BLUEPRINT-0216-001`): the labor/privacy/payment contracts that would end the "unapproved" state of HR and payroll are owned by no accepted decision.

### Source candidates and spans (from BLUEPRINT_RECONCILIATION.json)

| Candidate | Outcome | Disposition | Carried by |
|---|---|---|---|
| `BP-CAND-0216` | HR and payroll remain separate required shipping families. | ACCEPTED | BP-BLUEPRINT-0216-001 (FR-012) |
| `BP-CAND-0218` | People, employment, accounts and payees are linked only by explicit proof. | ACCEPTED | BP-EMPLOYMENT-IDENTITY-LINK-001 (FR-015) |
| `BP-CAND-0219` | Employment relationships retain scoped effective terms. | ACCEPTED | BP-EMPLOYMENT-TERMS-001 (FR-016) |
| `BP-CAND-0220` | Hiring and staff exit do not implicitly grant or erase application authority. | ACCEPTED | BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001 (FR-013) |
| `BP-CAND-0221` | Staff data is purpose-partitioned rather than broadly profiled. | ACCEPTED | BP-EMPLOYMENT-DATA-PURPOSE-001 (FR-014) |

| Span | BLUEPRINT.md location | Classification | Excerpt | Candidate |
|---|---|---|---|---|
| `BP-SPAN-0351` | ## 7.7 Privacy, files and acceptance evidence > # 8. Staff & HR Management | NORMATIVE | This chapter preserves two nonterminal, separately activatable product candidates: `BP-HR-001` for recruitment/employment and `BP-PAYROLL-001` for payroll. Neither belongs to the pilot release until a country-specific... | `BP-CAND-0216` |
| `BP-SPAN-0354` | # 8. Staff & HR Management > ## 8.1 Staff identity, employment and access boundaries | NORMATIVE | A person, provider identity, applicant, employment relationship, school assignment, professional credential, application role, payroll payee and bank destination are separate records: - A stable person/principal link is... | `BP-CAND-0218` |
| `BP-SPAN-0355` | # 8. Staff & HR Management > ## 8.1 Staff identity, employment and access boundaries | NORMATIVE | - Each employment relationship is tenant/leaf-school scoped, effective-dated, versioned and supported by the minimum approved contract evidence. | `BP-CAND-0219` |
| `BP-SPAN-0356` | # 8. Staff & HR Management > ## 8.1 Staff identity, employment and access boundaries | NORMATIVE | - Job/department/class/subject assignments and application role grants are distinct. Hiring or employment status never automatically creates system access; termination does not silently delete history, and access revocation is an... | `BP-CAND-0220` |
| `BP-SPAN-0357` | # 8. Staff & HR Management > ## 8.1 Staff identity, employment and access boundaries | NORMATIVE | - Contact, identity/right-to-work, safeguarding/background checks, qualifications, accommodation/health, conduct/grievance, performance, leave, time, compensation, bank/tax and payroll data are purpose-partitioned. No “complete... | `BP-CAND-0221` |

### Requirement decisions (from BLUEPRINT_REQUIREMENT_DECISIONS.json)

| Requirement | Decision id | Disposition | Register parent | Source refs | Candidates |
|---|---|---|---|---|---|
| `BP-BLUEPRINT-0216-001` | `DECISION::BP-BLUEPRINT-0216-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§8\|BLUEPRINT.md#BP-CAND-0216 | BP-CAND-0216 |
| `BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001` | `DECISION::BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§8\|BLUEPRINT.md#BP-CAND-0220 | BP-CAND-0220 |
| `BP-EMPLOYMENT-DATA-PURPOSE-001` | `DECISION::BP-EMPLOYMENT-DATA-PURPOSE-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§8\|BLUEPRINT.md#BP-CAND-0221 | BP-CAND-0221 |
| `BP-EMPLOYMENT-IDENTITY-LINK-001` | `DECISION::BP-EMPLOYMENT-IDENTITY-LINK-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§8\|BLUEPRINT.md#BP-CAND-0218 | BP-CAND-0218 |
| `BP-EMPLOYMENT-TERMS-001` | `DECISION::BP-EMPLOYMENT-TERMS-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§8\|BLUEPRINT.md#BP-CAND-0219 | BP-CAND-0219 |

Every decision above carries `implementation_approval: false`, `activation_approval: false` and `canonical_blueprint_admission: false`; none selects a policy value, provider, threshold or profile. Draft status of this file follows from that.

---

## Acceptance Criteria (Gherkin)

### US-17.1 — HR and payroll stay separate, unactivated families

#### Scenario: An HR staff record or subscription cannot enable payroll (BP-BLUEPRINT-0216-AC-001)
*   **Given** a tenant with an active subscription and one leaf school, and a staff record just created for a teacher
*   **And** the operation or boundary of `BP-BLUEPRINT-0216-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the controlled boundary is exercised, including by operations outside the granted capability set (outcome under test: HR and payroll remain separate required shipping families)
*   **Then** an HR staff record or subscription cannot enable payroll
*   **And** both families stay in full-scope reconciliation while their atomic labor/privacy/payment contracts remain unapproved

---

### US-17.2 — Hiring and exit do not implicitly grant or erase application authority

#### Scenario: Hire a staff member without creating roles (BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001)
*   **Given** a school administrator at leaf S1, a newly hired teacher with no grants, and a second teacher with grants and a live session
*   **And** the operation or boundary of `BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the controlled boundary is exercised, including by operations outside the granted capability set (outcome under test: hiring and staff exit do not implicitly grant or erase application authority)
*   **Then** hire a staff member without creating roles
*   **And** schedule an exit and at effective boundary fence configured grants/sessions while retaining employment and academic/financial history

---

### US-17.3 — Staff data is partitioned by purpose

#### Scenario: An ordinary manager reads assignment/contact fields but cannot obtain accommodation, health, grievance, bank/tax (BP-EMPLOYMENT-DATA-PURPOSE-AC-001)
*   **Given** a manager with the assignment/contact view capability for S1, and staff records that hold sensitive-class data held in separate purpose partitions
*   **And** the operation or boundary of `BP-EMPLOYMENT-DATA-PURPOSE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the controlled boundary is exercised, including by operations outside the granted capability set (outcome under test: staff data is purpose-partitioned rather than broadly profiled)
*   **Then** an ordinary manager reads assignment/contact fields but cannot obtain accommodation, health, grievance, bank/tax or safeguarding details through list/detail/export/search projections

---

### US-17.4 — People, employment, accounts and payees link only by explicit proof

#### Scenario: Recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account (BP-EMPLOYMENT-IDENTITY-LINK-AC-001)
*   **Given** two applicant records with matching email, name and government identifier evidence
*   **And** the case under test is: Recruit two applicants sharing email/name/government identifier evidence
*   **And** the operation or boundary of `BP-EMPLOYMENT-IDENTITY-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the controlled boundary is exercised, including by operations outside the granted capability set (outcome under test: people, employment, accounts and payees are linked only by explicit proof)
*   **Then** recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account, payee or bank destination is created without distinct verified linkage

---

### US-17.5 — Employment terms are scoped, effective-dated and versioned

#### Scenario: Create an employment relationship with exact employer/tenant/leaf, effective dates and minimum contract proof (BP-EMPLOYMENT-TERMS-AC-001)
*   **Given** a verified person, tenant A with leaf schools S1 and S2, and an active employment version at S1
*   **And** the operation or boundary of `BP-EMPLOYMENT-TERMS-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the controlled boundary is exercised, including by operations outside the granted capability set (outcome under test: employment relationships retain scoped effective terms)
*   **Then** create an employment relationship with exact employer/tenant/leaf, effective dates and minimum contract proof
*   **And** wrong-school reference and conflicting active version are refused without overwriting prior employment

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPA-EMPLOYMENT-RELATIONSHIPS.json`. D1 rows prove the specification trace; D2 the nonactivating policy-input and target-contract boundary; D3 the server trust/data primitive; D4 the joined journey across admitted surfaces; D5 target acceptance, adverse cases, mutation and recovery evidence.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| US-17.1 An HR staff record or subscription cannot enable payroll | PRODUCT-D1-BPA-EMPLOYMENT-RELATIONSHIPS | BP-BLUEPRINT-0216-001 | BP-BLUEPRINT-0216-AC-001 | `SPEC-CASE requirement-trace` |
| US-17.2 Hire a staff member without creating roles | PRODUCT-D1-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001 | BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001 | `SPEC-CASE requirement-trace` |
| US-17.3 An ordinary manager reads assignment/contact fields but cannot obtain accommodation, health, grievance, bank/tax | PRODUCT-D1-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-DATA-PURPOSE-001 | BP-EMPLOYMENT-DATA-PURPOSE-AC-001 | `SPEC-CASE requirement-trace` |
| US-17.4 Recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account | PRODUCT-D1-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-IDENTITY-LINK-001 | BP-EMPLOYMENT-IDENTITY-LINK-AC-001 | `SPEC-CASE requirement-trace` |
| US-17.5 Create an employment relationship with exact employer/tenant/leaf, effective dates and minimum contract proof | PRODUCT-D1-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-TERMS-001 | BP-EMPLOYMENT-TERMS-AC-001 | `SPEC-CASE requirement-trace` |
| US-17.1 An HR staff record or subscription cannot enable payroll | PRODUCT-D2-BPA-EMPLOYMENT-RELATIONSHIPS | BP-BLUEPRINT-0216-001 | BP-BLUEPRINT-0216-AC-001 | `JEST-CASE backend/src/common/graph-employment-relationships-policy-helper.spec.ts::EmploymentRelationships policy helper BP-BLUEPRINT-0216-AC-001 an hr staff record or subscription cannot enable payroll` |
| US-17.2 Hire a staff member without creating roles | PRODUCT-D2-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001 | BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001 | `JEST-CASE backend/src/common/graph-employment-relationships-policy-helper.spec.ts::EmploymentRelationships policy helper BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001 hire a staff member without creating roles` |
| US-17.3 An ordinary manager reads assignment/contact fields but cannot obtain accommodation, health, grievance, bank/tax | PRODUCT-D2-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-DATA-PURPOSE-001 | BP-EMPLOYMENT-DATA-PURPOSE-AC-001 | `JEST-CASE backend/src/common/graph-employment-relationships-policy-helper.spec.ts::EmploymentRelationships policy helper BP-EMPLOYMENT-DATA-PURPOSE-AC-001 an ordinary manager reads assignment/contact fields` |
| US-17.4 Recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account | PRODUCT-D2-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-IDENTITY-LINK-001 | BP-EMPLOYMENT-IDENTITY-LINK-AC-001 | `JEST-CASE backend/src/common/graph-employment-relationships-policy-helper.spec.ts::EmploymentRelationships policy helper BP-EMPLOYMENT-IDENTITY-LINK-AC-001 recruit two applicants sharing email/name/government identifier` |
| US-17.5 Create an employment relationship with exact employer/tenant/leaf, effective dates and minimum contract proof | PRODUCT-D2-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-TERMS-001 | BP-EMPLOYMENT-TERMS-AC-001 | `JEST-CASE backend/src/common/graph-employment-relationships-policy-helper.spec.ts::EmploymentRelationships policy helper BP-EMPLOYMENT-TERMS-AC-001 create an employment relationship with exact employer/tenant/leaf` |
| US-17.1 An HR staff record or subscription cannot enable payroll | PRODUCT-D3-BPA-EMPLOYMENT-RELATIONSHIPS | BP-BLUEPRINT-0216-001 | BP-BLUEPRINT-0216-AC-001 | `JEST-CASE backend/src/staff/staff.controller.spec.ts::EmploymentRelationships D3 server primitive BP-BLUEPRINT-0216-AC-001 an hr staff record or subscription cannot enable payroll` |
| US-17.2 Hire a staff member without creating roles | PRODUCT-D3-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001 | BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001 | `JEST-CASE backend/src/staff/staff.controller.spec.ts::EmploymentRelationships D3 server primitive BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001 hire a staff member without creating roles` |
| US-17.3 An ordinary manager reads assignment/contact fields but cannot obtain accommodation, health, grievance, bank/tax | PRODUCT-D3-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-DATA-PURPOSE-001 | BP-EMPLOYMENT-DATA-PURPOSE-AC-001 | `JEST-CASE backend/src/staff/staff.controller.spec.ts::EmploymentRelationships D3 server primitive BP-EMPLOYMENT-DATA-PURPOSE-AC-001 an ordinary manager reads assignment/contact fields` |
| US-17.4 Recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account | PRODUCT-D3-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-IDENTITY-LINK-001 | BP-EMPLOYMENT-IDENTITY-LINK-AC-001 | `JEST-CASE backend/src/staff/staff.controller.spec.ts::EmploymentRelationships D3 server primitive BP-EMPLOYMENT-IDENTITY-LINK-AC-001 recruit two applicants sharing email/name/government identifier` |
| US-17.5 Create an employment relationship with exact employer/tenant/leaf, effective dates and minimum contract proof | PRODUCT-D3-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-TERMS-001 | BP-EMPLOYMENT-TERMS-AC-001 | `JEST-CASE backend/src/staff/staff.controller.spec.ts::EmploymentRelationships D3 server primitive BP-EMPLOYMENT-TERMS-AC-001 create an employment relationship with exact employer/tenant/leaf` |
| US-17.1 An HR staff record or subscription cannot enable payroll | PRODUCT-D4-BPA-EMPLOYMENT-RELATIONSHIPS | BP-BLUEPRINT-0216-001 | BP-BLUEPRINT-0216-AC-001 | `JEST-CASE backend/src/staff/staff.service.spec.ts::EmploymentRelationships D4 joined journey BP-BLUEPRINT-0216-AC-001 an hr staff record or subscription cannot enable payroll` |
| US-17.2 Hire a staff member without creating roles | PRODUCT-D4-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001 | BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001 | `JEST-CASE backend/src/staff/staff.service.spec.ts::EmploymentRelationships D4 joined journey BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001 hire a staff member without creating roles` |
| US-17.3 An ordinary manager reads assignment/contact fields but cannot obtain accommodation, health, grievance, bank/tax | PRODUCT-D4-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-DATA-PURPOSE-001 | BP-EMPLOYMENT-DATA-PURPOSE-AC-001 | `JEST-CASE backend/src/staff/staff.service.spec.ts::EmploymentRelationships D4 joined journey BP-EMPLOYMENT-DATA-PURPOSE-AC-001 an ordinary manager reads assignment/contact fields` |
| US-17.4 Recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account | PRODUCT-D4-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-IDENTITY-LINK-001 | BP-EMPLOYMENT-IDENTITY-LINK-AC-001 | `JEST-CASE backend/src/staff/staff.service.spec.ts::EmploymentRelationships D4 joined journey BP-EMPLOYMENT-IDENTITY-LINK-AC-001 recruit two applicants sharing email/name/government identifier` |
| US-17.5 Create an employment relationship with exact employer/tenant/leaf, effective dates and minimum contract proof | PRODUCT-D4-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-TERMS-001 | BP-EMPLOYMENT-TERMS-AC-001 | `JEST-CASE backend/src/staff/staff.service.spec.ts::EmploymentRelationships D4 joined journey BP-EMPLOYMENT-TERMS-AC-001 create an employment relationship with exact employer/tenant/leaf` |
| US-17.1 An HR staff record or subscription cannot enable payroll | PRODUCT-D5-BPA-EMPLOYMENT-RELATIONSHIPS | BP-BLUEPRINT-0216-001 | BP-BLUEPRINT-0216-AC-001 | `JEST-CASE backend/src/common/graph-employment-relationships-acceptance.spec.ts::EmploymentRelationships acceptance BP-BLUEPRINT-0216-AC-001 an hr staff record or subscription cannot enable payroll` |
| US-17.2 Hire a staff member without creating roles | PRODUCT-D5-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001 | BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001 | `JEST-CASE backend/src/common/graph-employment-relationships-acceptance.spec.ts::EmploymentRelationships acceptance BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001 hire a staff member without creating roles` |
| US-17.3 An ordinary manager reads assignment/contact fields but cannot obtain accommodation, health, grievance, bank/tax | PRODUCT-D5-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-DATA-PURPOSE-001 | BP-EMPLOYMENT-DATA-PURPOSE-AC-001 | `JEST-CASE backend/src/common/graph-employment-relationships-acceptance.spec.ts::EmploymentRelationships acceptance BP-EMPLOYMENT-DATA-PURPOSE-AC-001 an ordinary manager reads assignment/contact fields` |
| US-17.4 Recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account | PRODUCT-D5-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-IDENTITY-LINK-001 | BP-EMPLOYMENT-IDENTITY-LINK-AC-001 | `JEST-CASE backend/src/common/graph-employment-relationships-acceptance.spec.ts::EmploymentRelationships acceptance BP-EMPLOYMENT-IDENTITY-LINK-AC-001 recruit two applicants sharing email/name/government identifier` |
| US-17.5 Create an employment relationship with exact employer/tenant/leaf, effective dates and minimum contract proof | PRODUCT-D5-BPA-EMPLOYMENT-RELATIONSHIPS | BP-EMPLOYMENT-TERMS-001 | BP-EMPLOYMENT-TERMS-AC-001 | `JEST-CASE backend/src/common/graph-employment-relationships-acceptance.spec.ts::EmploymentRelationships acceptance BP-EMPLOYMENT-TERMS-AC-001 create an employment relationship with exact employer/tenant/leaf` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 17 (BPA-EMPLOYMENT-RELATIONSHIPS) from @features/feature-17-employment-relationships.md on branch `feature/17-employment-relationships`.
Work strictly layer by layer, one graph task at a time, and only after the previous task's evidence is retained:
  D1 PRODUCT-D1-BPA-EMPLOYMENT-RELATIONSHIPS: keep the requirement trace (SPEC-CASE requirement-trace) true; do not edit requirements to fit code.
  D2 PRODUCT-D2-BPA-EMPLOYMENT-RELATIONSHIPS: add the nonactivating policy helper and its spec at backend/src/common/graph-employment-relationships-policy-helper.spec.ts; it enables no operation and carries no secret, provider or tenant value.
  D3 PRODUCT-D3-BPA-EMPLOYMENT-RELATIONSHIPS: implement the server-side trust/data primitives behind NestJS DTOs with explicit tenant plus school/resource predicates; regenerate OpenAPI and the TypeScript and Dart client projections through the pinned scripts only.
  D4 PRODUCT-D4-BPA-EMPLOYMENT-RELATIONSHIPS: compose the D3 primitives into the portal journeys named under Screen Requirements (MUI, same-origin /api BFF); no direct Supabase business-data calls.
  D5 PRODUCT-D5-BPA-EMPLOYMENT-RELATIONSHIPS: write the acceptance, adverse-case and mutation proofs at backend/src/common/graph-employment-relationships-acceptance.spec.ts and retain environment evidence; infer no deployment or production success.
Map every Gherkin scenario to its Test Coverage Map anchor and make each anchor a real, passing case in its canonical check (backend: node scripts/canonical-backend-verification.mjs run, then check, with the Docker daemon verified first).
Respect the god-file caps (service <= 200 lines, controller <= 150) by extracting -helper.ts files; never hand-edit generated files; every schema change is a migration with RLS and tenant_id.
Do not implement behavior not in this spec. Where this spec says OPEN, stop and record the owner decision instead of choosing a value.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-EMPLOYMENT-RELATIONSHIPS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-EMPLOYMENT-RELATIONSHIPS`: `backend/src/staff/employment-relationships.controller.ts`, `backend/src/staff/employment-relationships.helper.ts`, `backend/src/staff/dto/employment-relationships.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] all 17 functional requirements (FR-001..FR-017) and Success Criteria SC-001..SC-005 satisfied
- [ ] Test Coverage Map complete: 25 anchors across the five graph tasks in `features/anchors/BPA-EMPLOYMENT-RELATIONSHIPS.json`, none renamed or weakened to pass
- [ ] the hire path writes no `user_roles`/grant row or session even when the request body carries a `role`, and the clock-controlled exit test passes with a mutation proof
- [ ] the manager projection allowlist test runs against a fixture holding every sensitive partition class for list, detail, export and search
- [ ] the live `staff.qualifications` JSON and `supporting_document_url` evidence paths are replaced by partitioned tables and capability-issued file references, or proven unreachable while the rows are disabled
- [ ] FR-017 proved: under FIRST_SCHOOL_PORTAL_V1 a `POST`/`PATCH /staff` carrying any V1-excluded field returns `400` with zero rows changed, and no staff read response contains such a column (fixture with every excluded field pre-populated), with a mutation proof
- [ ] write-path reconciliation recorded in the task catalogue before D3 starts
- [ ] all five rows are absent from navigation, OpenAPI discovery and the SDK under FIRST_SCHOOL_PORTAL_V1 with a denial proof, and no payroll route, job or table is reachable from a staff record or subscription plan

---

## Out of Scope

- Recruitment, requisitions, applications, interviews, offers and onboarding conversion (`BP-HR-001`, BLUEPRINT.md 8.2).
- Time and attendance of staff, timesheets, leave policy engine, performance and development records (8.3).
- Payroll, payees, bank destinations, payslips and any provider or bank export (`BP-PAYROLL-001`, 8.4); payroll must stay absent.
- Grievance, safeguarding reports, investigations and exit appeals (8.5).
- Principal binding, grants and session fencing mechanics (see [Feature 21 — Identity relationships](feature-21-identity-relationships.md)).
- Staff assignment to classes and subjects as academic structure (owned by the academic features); this feature only requires that assignments are distinct from role grants.
- Native-app staff surfaces and offline staff capture.

---

## Release Status

Profile positions come from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (itself a DRAFT, unapproved proposal). Nothing in this table enables an operation; enabling needs the ADR-007 envelope and the owner's trust decisions.

| Requirement | Register profile | Record kind | FIRST_SCHOOL_PORTAL_V1 position |
|---|---|---|---|
| `BP-BLUEPRINT-0216-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | CONTROL_PREREQUISITE | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | CONTROL_PREREQUISITE | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-EMPLOYMENT-DATA-PURPOSE-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | CONTROL_PREREQUISITE | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-EMPLOYMENT-IDENTITY-LINK-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | CONTROL_PREREQUISITE | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-EMPLOYMENT-TERMS-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | CONTROL_PREREQUISITE | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |

**FIRST_SCHOOL_PORTAL_V1:** none of the five rows is in list A, B or C. The profile collects staff name, work email, role grants and school assignment only, and excludes personal phone, national ID and HR records (section 5); staff exit in V1 is grant revocation plus session revocation (`BP-GRANT-REVOKE-001`, `BP-SESSION-REVOKE-001`, list A), not the scheduled exit transition specified here.

**Waiting on owner decisions:** OWNER-GRANT-001 (grant model), OWNER-IDENTITY-001 (account status and contact, list B recommended disabled), LB-08 (labor and privacy matrix, retention), OWNER-FILE-001 (contract evidence uploads).

**Post-launch rows:** all five, ordered account boundary, data purpose, identity link, terms; the HR/payroll separation control (`BP-BLUEPRINT-0216-001`) is a standing reconciliation rule rather than a deliverable.

**Activation blockers from the register (generated).** 5 of the 5 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows a release profile enables, and only after the evidence below exists; this file is a Draft control hypothesis, not an approval (every governing decision carries `implementation_approval: false`).

### 1. Specification integrity

Evidence that this file is the correct, current, complete-enough expression of the outcome: it traces 5 PRODUCT_SPEC requirements and 5 acceptance criteria (each cited by id in Functional Requirements, Gherkin and the Test Coverage Map) to 5 accepted Blueprint candidates and 5 normative Blueprint spans (Blueprint Reconciliation), to the release-profile position of every row (Release Status) and to the owner decisions named under Related. Facts cite their source; assumptions are labelled under Assumptions; every material unknown is an OPEN item with a decision id or an owner and due date (Dependencies, Risks & Open Questions), and none is resolved by invention.

Evidence that would prove this specification wrong (falsifiers; any one returns the work to the earliest affected phase and repairs the clause before code or tests are made green against it):

1. The first school's counsel or labor authority requires employment records and contract evidence to be held in the product from day one: the "HR records not collected in V1" assumption and the partition list would need to be re-derived from the jurisdiction's matrix.
2. An observed administrator workflow requires hire and access grant as one atomic act: the account-boundary requirement would have to say how a single UI step composes two separately authorized operations without merging their authority.
3. A real school roster shows two staff legitimately sharing an email or phone: the explicit-proof linking requirement stays, but the "possible duplicate" signal threshold needs adjusting.
4. A legal review finds that scheduled-at-effective-time fencing delays a lawful immediate termination: the immediate-instant exit option must be first-class, not an exception.
5. The grant model cannot represent "manager of direct reports" as a verified relationship: the manager-scope requirement would need a new relationship type from Feature 21.

### 2. Implementation conformance

Chain per requirement: requirement -> acceptance criteria -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control. Detection is the anchor set plus the production signals; containment is the release-profile gate (no row is reachable unless a profile names it), the per-feature flag and the server-side kill switch; reversal is the expand/contract rollback or forward-recovery path in Rollout, Migration & Feature Flags.

| Requirement | ACs | Decision | Implementation boundary (graph tasks) | Independent evidence (D5 acceptance anchors) | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0216-001` | 1 | `DECISION::BP-BLUEPRINT-0216-001` | PRODUCT-D2..D5-BPA-EMPLOYMENT-RELATIONSHIPS | `backend/src/common/graph-employment-relationships-acceptance.spec.ts` | absence signal: zero payroll routes/jobs reachable (route inventory check) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001` | 1 | `DECISION::BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001` | PRODUCT-D2..D5-BPA-EMPLOYMENT-RELATIONSHIPS | `backend/src/common/graph-employment-relationships-acceptance.spec.ts` | `hr.exit.effected` lag; count of grants created by hire (must be zero) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-EMPLOYMENT-DATA-PURPOSE-001` | 1 | `DECISION::BP-EMPLOYMENT-DATA-PURPOSE-001` | PRODUCT-D2..D5-BPA-EMPLOYMENT-RELATIONSHIPS | `backend/src/common/graph-employment-relationships-acceptance.spec.ts` | `hr.partition.read` by partition; denials | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-EMPLOYMENT-IDENTITY-LINK-001` | 1 | `DECISION::BP-EMPLOYMENT-IDENTITY-LINK-001` | PRODUCT-D2..D5-BPA-EMPLOYMENT-RELATIONSHIPS | `backend/src/common/graph-employment-relationships-acceptance.spec.ts` | possible-duplicate signals awaiting review | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-EMPLOYMENT-TERMS-001` | 1 | `DECISION::BP-EMPLOYMENT-TERMS-001` | PRODUCT-D2..D5-BPA-EMPLOYMENT-RELATIONSHIPS | `backend/src/common/graph-employment-relationships-acceptance.spec.ts` | refused overlapping versions count | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |

A check counts as evidence only if it exercises the authoritative NestJS boundary, can fail (mutation proof, BP-GLOBAL-AC-012), and is bound to the exact tree and environment claimed; a green unit test, a contained release guard or a dormant route is not conformance evidence for the code behind it.

### 3. Completion path

- **IMPLEMENTED**: code written for D2 to D4; verification may still be open.
- **VERIFIED**: every anchor in the Test Coverage Map is green on the exact tree through the canonical backend battery.
- **CODE-CONVERGED**: the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; this proves repository convergence only.
- **RELEASE-READY**: exact artifact, migration, configuration, recovery, security and operational evidence ready for promotion under a named profile.
- **PRODUCTION-COMPLETE**: deployed, the critical journeys below and their SLO signals healthy through the observation window, follow-ups owned.
- **FIXED-NOT-LIVE**: repository work verified but a declared owner action (profile approval, counsel matrix, provider decision, deployment) remains; it is never called deployed or closed, and each such item has a named owner in Open Questions.

Critical journeys that define completion for this feature:

- Administrator hires a staff member; no access exists until a separate grant is issued.
- Administrator schedules an exit; at the effective instant grants and sessions are fenced and history remains.
- Manager views direct reports' assignment and contact fields and nothing else, through list, detail, export and search.
- Two applicants with matching identifiers produce no merge, account, payee or bank destination.

Observation window, SLO thresholds and the on-call owner are profile evidence and stay OPEN until the owner sets them (OWNER-OPS-001); no number is claimed here.

Reachability: none of the five rows is in FIRST_SCHOOL_PORTAL_V1 lists A, B or C; the staff module that exists today is admitted code serving the profile's staff-account and grant needs, but its HR behaviours (sensitive columns, role-on-hire, immediate offboarding, fixed leave defaults) are in audit scope and are not conformance evidence. Highest attainable claim for this feature in the first profile: VERIFIED and CODE-CONVERGED as dark target code. FIXED-NOT-LIVE items: labor/privacy authority and retention (counsel, LB-08), grant model (OWNER-GRANT-001), contract-evidence handling without uploads (OWNER-FILE-001).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
