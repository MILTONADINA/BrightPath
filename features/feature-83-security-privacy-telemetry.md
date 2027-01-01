# Feature: Privacy Rights, Consent and Bounded Telemetry

**Feature ID:** 83
**BrightPath feature:** BPB-SECURITY-PRIVACY-TELEMETRY
**Branch pattern:** `feature/83-security-privacy-telemetry`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Keep operational signals, product analytics, crash diagnostics and session replay as four separately approved, minimised and killable inventories that cannot borrow one another's approval or change a user outcome, and run privacy rights (access, correction, restriction, erasure) as versioned, identity-opaque cases that preserve immutable academic, financial and audit history while making every copy, provider and partial failure visible.
**Graph tasks:** PRODUCT-D1-BPB-SECURITY-PRIVACY-TELEMETRY (spec) · PRODUCT-D2..D5-BPB-SECURITY-PRIVACY-TELEMETRY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-08](feature-08-cohort-profiles.md) `PRODUCT-D3-BPA-COHORT-PROFILES` (before this feature's D4/D5); [feature-24](feature-24-locale-policy.md) `PRODUCT-D3-BPA-LOCALE-POLICY` (before this feature's D4/D5); [feature-42](feature-42-web-native-credentials.md) `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS` (before this feature's D4/D5); [feature-52](feature-52-api-cohort-export.md) `PRODUCT-D3-BPB-API-COHORT-EXPORT` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): Feature 81 (incident handling and device-signal rule) and feature 82 (principal authority) are consumed. Graph prerequisites below cover cohort profiles, locale policy, web-native credentials and the cohort-export lane. Graph prerequisites (other feature lanes): `PRODUCT-D3-BPA-COHORT-PROFILES`, `PRODUCT-D3-BPA-LOCALE-POLICY`, `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS`, `PRODUCT-D3-BPB-API-COHORT-EXPORT`.
**Related:** PRODUCT_SPEC `BP-OPS-TELEMETRY-001`, `BP-ANALYTICS-EVENT-001`, `BP-CRASH-EVENT-001`, `BP-BLUEPRINT-0434-CONSENT-001`, `BP-BLUEPRINT-0434-DISCLOSURE-001`, `BP-PRIVACY-RIGHTS-001`, `BP-RIGHTS-ACCESS-001`, `BP-RIGHTS-CORRECT-001`, `BP-RIGHTS-RESTRICT-001` (intake and erasure rows are cited through `BP-PRIVACY-RIGHTS-001`); BLUEPRINT.md sections 15.7, 15.8, 16.6, 17.12; SECURITY_SPEC section 3; INV-SEC-005, INV-TRUTH-004, INV-TRUTH-008, INV-TRUTH-013, INV-AUTHZ-012; owner decisions LB-26 (OWNER-TELEMETRY-001, J-C12, J-C13), LB-08-RIGHTS-INCIDENT (J-C21), LB-08 legal matrix; release profile FIRST_SCHOOL_PORTAL_V1 section 3 lists A, B, C

---

## User Stories

### US-83.1: Minimum operational signals for each enabled critical journey
**As a** solo on-call operator  
**I want to** an approved inventory of operational signals (purpose, source, fields, units, cardinality, sampling, correlation, redaction, access, retention, threshold, owner, runbook) for each enabled critical journey  
**So that** I can detect, contain and recover a failure, and a telemetry outage shows as unhealthy rather than as a healthy SLO

**Priority:** P1  
**Independent test:** Run the exact-artifact semantic test with PII, secret and cardinality mutations; units and outcomes are correct, labels bounded, a removed signal raises an alert with owner and runbook  
**Acceptance scenarios:** see ### US-83.1 under Acceptance Criteria

### US-83.2: Operational, analytics, crash and replay approvals are separate and non-transferable
**As a** privacy owner  
**I want to** approving operational latency counters to leave crash payloads, analytics and session replay off until each has its own approved inventory  
**So that** no SDK default or earlier approval widens collection

**Priority:** P1  
**Independent test:** Approve operational counters only, then enable crash payloads and replay; both remain off and each cites its own missing inventory  
**Acceptance scenarios:** see ### US-83.2 under Acceptance Criteria

### US-83.3: Optional product analytics emit only approved, consented, non-sensitive events
**As a** privacy owner  
**I want to** disabled, withdrawn, minor, sensitive, offline, retry, provider-outage and deleted states to emit no disallowed event or identifier and never affect the user outcome  
**So that** analytics stays an optional layer that cannot harm a learner or a school

**Priority:** P3  
**Independent test:** Seed each state with canary identifiers; nothing disallowed is emitted, queued replay obeys withdrawal immediately and the user action keeps its truthful result  
**Acceptance scenarios:** see ### US-83.3 under Acceptance Criteria

### US-83.4: Crash diagnostics are minimised at the source
**As a** engineer investigating a backend error  
**I want to** a crash event to carry only class, stack, route template, release and opaque ids  
**So that** credentials, content, child data, screenshots and breadcrumbs never leave the process

**Priority:** P2  
**Independent test:** Seed credential, content, child-data and screenshot canaries in a production-artifact error; the event is clean, routed to the approved environment, controllable, deletable and killable  
**Acceptance scenarios:** see ### US-83.4 under Acceptance Criteria

### US-83.5: Consent is specific, versioned, authorised and withdrawable
**As a** data subject or authorised representative  
**I want to** a grant to apply only to its exact purpose, scope and authority and to stop processing at the declared boundary on withdrawal  
**So that** queued processing never runs on a changed, withdrawn or wrong-authority grant

**Priority:** P2  
**Independent test:** Grant for one purpose, then change purpose, authority or withdraw before queued processing; only the original valid scope runs and lawful exceptions stay explicit  
**Acceptance scenarios:** see ### US-83.5 under Acceptance Criteria

### US-83.6: "Anonymized" is earned by disclosure analysis
**As a** report consumer  
**I want to** a projection to be labelled anonymized only after reviewed linkage and differencing analysis for its cohort, fields, joins and repeated queries  
**So that** small cohorts and adjacent-cohort differencing cannot re-identify a learner

**Priority:** P2  
**Independent test:** Attempt linkage and adjacent-cohort differencing on a synthetic fixture; identifiable output is suppressed, denied or relabelled and restricted while the approved projection succeeds  
**Acceptance scenarios:** see ### US-83.6 under Acceptance Criteria

### US-83.7: Open or reconcile one identity-opaque rights case
**As a** school administrator acting for a data subject  
**I want to** duplicate, impostor, guardian or agent, cross-tenant, inaccessible-channel and deadline-clock cases to resolve to exactly one case identity without revealing whether a subject exists  
**So that** requests cannot be used to probe records or to double-process a person

**Priority:** P2  
**Independent test:** Submit duplicate, impostor and cross-tenant requests; one case identity results and responses are indistinguishable for existing and absent subjects  
**Acceptance scenarios:** see ### US-83.7 under Acceptance Criteria

### US-83.8: Decide and fulfil an access or portability request without over-disclosure
**As a** verified data subject  
**I want to** a copy-by-copy completed or lawful-restriction receipt covering source inventory, third-party redaction, stable export, partial provider and backup state, secure delivery and appeal  
**So that** I get my data and nobody else's, and I can see what could not be completed

**Priority:** P2  
**Independent test:** Submit as an unrelated guardian (denied) and as the verified subject with a legal hold (receipt lists completed and restricted copies)  
**Acceptance scenarios:** see ### US-83.8 under Acceptance Criteria

### US-83.9: Correct records through append-only domain corrections
**As a** verified data subject  
**I want to** a correction to append a linked fact and reconcile lawful copies without overwriting payment, grade or audit history  
**So that** disputed evidence, third-party impact, propagation and partial failure never silently rewrite provenance

**Priority:** P2  
**Independent test:** Correct a payment and a published grade and request generic deletion; a linked correction is appended, copies reconcile, and immutable history is untouched  
**Acceptance scenarios:** see ### US-83.9 under Acceptance Criteria

### US-83.10: Apply and lift a processing restriction by purpose and data class
**As a** verified data subject  
**I want to** dependent processing, jobs and providers to stop at the effective boundary while safety, legal-hold and reconciliation exceptions stay explicit and least-privilege  
**So that** an objection or restriction is real, scoped and reversible

**Priority:** P2  
**Independent test:** Apply a restriction and run a dependent job; it halts at the boundary, exceptions are named, lifting restores processing  
**Acceptance scenarios:** see ### US-83.10 under Acceptance Criteria

### US-83.11: Execute an approved erasure or minimisation plan across the whole inventory
**As a** school as controller  
**I want to** an erasure plan to cover database, Auth, storage, search, caches, devices, providers, backups and tombstones with retry and visible partial failure  
**So that** nothing is called erased until every work item is complete or lawfully excepted

**Priority:** P2  
**Independent test:** Erase under a legal-hold conflict with a failing provider copy; the case stays open listing the failed and excepted work items and immutable facts are preserved  
**Acceptance scenarios:** see ### US-83.11 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-OPS-TELEMETRY-001`; control prerequisite; pilot-template row): The minimum operational signals needed to detect, contain and recover each enabled critical journey MUST be a release dependency. Each signal MUST have an inventory entry: purpose, source, fields, derivations, units, cardinality, sampling, tenant and operation correlation, redaction, access, retention, residency and provider, threshold, owner and runbook.
- **FR-002** (`BP-OPS-TELEMETRY-001`; control prerequisite; pilot-template row): Signals MUST prefer aggregate or server-side evidence and MUST NOT emit content, credentials, factor or recovery material, child identifiers or provider payloads merely because an SDK can collect them. Metric labels MUST be bounded; ids MUST NEVER be metric labels (LB-26).
- **FR-003** (`BP-OPS-TELEMETRY-001`; control prerequisite; pilot-template row): A telemetry outage or a missing signal MUST itself be visible and MUST NOT turn missing measurements into a healthy SLO; an exact-artifact semantic test plus PII, secret and cardinality mutation MUST prove unit, outcome, redaction, bounded labels, missing-signal detection, alert owner, runbook and retention (`BP-OPS-SIGNAL-AC-001`).
- **FR-004** (`BP-ANALYTICS-EVENT-001`; atomic requirement; pilot-template row): Product analytics MUST be a separately activated capability. Only a versioned, approved event inventory (purpose, lawful basis or consent, minimum fields, subject and audience, retention and deletion, offline behaviour, aggregation threshold, kill switch) MAY collect an event; an installed SDK or an enabled content capability supplies no analytics authority.
- **FR-005** (`BP-ANALYTICS-EVENT-001`; atomic requirement; pilot-template row): Disabled, withdrawn, minor, sensitive, offline, retry, provider-outage and deletion cases MUST emit no disallowed event or identifier and MUST NOT change the user operation outcome. Withdrawal MUST stop queued replay immediately and replay MUST obey the distinct approved inventory, retention and kill switch rather than an SDK default.
- **FR-006** (`BP-ANALYTICS-EVENT-001`; atomic requirement; pilot-template row): Grade, health, safeguarding, payment, device-fingerprint, root/jailbreak and source-map data MUST be denied by default; session replay MUST stay off absent a distinct impact decision and deny-by-default route and field proof. LMS activity MUST be denied unless an exact event and field inventory and lawful purpose exist; an enabled LMS metric MUST follow its approved subject, audience, retention, offline and minimum-cohort rules.
- **FR-007** (`BP-BLUEPRINT-0434-CONSENT-001`; control prerequisite; full-scope proposal, outside the pilot subset): A consent-dependent operation MUST require a valid, specific, informed, versioned grant for its purpose, field and audience and the correct age or representative authority. Other lawful bases are separately evidenced policy inputs; no consent or legal basis MAY be invented.
- **FR-008** (`BP-BLUEPRINT-0434-CONSENT-001`; control prerequisite; full-scope proposal, outside the pilot subset): Queued processing MUST re-check the grant at the declared boundary: a changed purpose, changed authority or withdrawal admits only the original valid scope and stops withdrawn processing, while independently authorised lawful exceptions remain explicit.
- **FR-009** (`BP-BLUEPRINT-0434-DISCLOSURE-001`; control prerequisite; full-scope proposal, outside the pilot subset): A projection MAY be labelled anonymized only after an independently reviewed re-identification analysis covering its approved cohort, fields, joins, repeated queries and recipient context; without the analysis the label and disclosure MUST be blocked, with consistent small-cohort suppression and exact denominators.
- **FR-010** (`BP-CRASH-EVENT-001`; atomic requirement; pilot-template row): A crash diagnostic MUST carry only the approved minimal fields (exception class, stack, route template, release SHA, opaque ids). Credentials, content, child data, screenshots and breadcrumbs MUST be absent or masked at the source; environment and provider routing, opt and control policy, deletion and a per-provider kill switch MUST work in the production artifact.
- **FR-011** (`BP-CRASH-EVENT-001`; atomic requirement; pilot-template row): Operational approval MUST NOT enable crash payloads or replay; analytics-consent withdrawal MUST stop queued crash replay immediately; grade, health, device-fingerprint and source-map canaries MUST be denied at collection.
- **FR-012** (`BP-PRIVACY-RIGHTS-001`; control prerequisite; pilot-template row): A rights request MUST be a versioned, auditable case: request type, requester or represented subject, identity and authority evidence, jurisdiction and policy version, tenant and scope, intake time and deadline clock, discovery inventory, third-party and confidentiality conflicts, lawful exemptions, decision and reason, work items across database, Auth, storage, search, caches, devices, providers and backups, partial or failed outcome, notice and appeal, and a closure receipt.
- **FR-013** (`BP-PRIVACY-RIGHTS-001`; control prerequisite; pilot-template row): Access or portability, correction, restriction or objection and erasure MUST be separate operations. Erasure MUST NOT overwrite immutable academic, financial or audit facts when retention authority requires preservation; preservation MUST NOT justify unrelated continued access or use.
  - **A legal hold wins over erasure.** An erasure case MUST be refused with `RIGHTS.ERASURE.LEGAL_HOLD` (409), with nothing erased, while a hold in the privacy legal-hold register (`privacy_legal_holds`; in force means not released, and no expiry or a later one) names the subject in the caller's tenant: by user id, by a learner, staff or guardian record id of that user, or by the case's subject reference. The school scope is the case's school plus each school where the subject has a learner, staff, role, profile or clinic-visit record, or a canonical access grant (`access_grants`: active and not revoked, scheduled grants included, the set the erasure ends), because the erasure reaches all of them; a subject with a tenant-wide role or a tenant-scope grant, or with no school at all, is held by a hold at any school of the tenant. A hold of another tenant, or of a school outside that scope, neither refuses nor is disclosed, and a refusal never carries a hold's ground, authority, subject or id.
  - A hold read that fails MUST refuse with `RIGHTS.ERASURE.LEGAL_HOLD_UNREADABLE` (503): an unreadable register never admits an erasure. The hold is read inside the erasure transaction, after the approval and scope checks, and no hold can be recorded between that read and the commit: the transaction takes a `SHARE` lock on the register first, and a lock that cannot be taken is an unreadable register. Replaying an already fulfilled case erases nothing and returns its recorded outcome, and the FR-015 restriction receipt is not refused.
  - Interim rule for the one-transaction cascade of `POST /gdpr/data-erasure`: the whole erasure is refused. Excepting only the held work items and removing the unrelated copies belongs to the plan-based case (US-83.11). Holds kept by other modules (conduct, counseling, communication evidence, files, security incidents, discussions) are not read by this check.
  - **Canonical grants bind a school-scoped caller.** A school-scoped caller MUST NOT export, erase or change the consents of another person who holds, in the caller's tenant, an active unrevoked canonical grant at a school outside the caller's scope, or a tenant-scope grant. A grant only refuses here; it never admits a subject whom the other records would refuse.
- **FR-014** (`BP-PRIVACY-RIGHTS-001`; control prerequisite; pilot-template row): Intake MUST be identity-opaque: duplicate, impostor, guardian or agent authority, cross-tenant subject, inaccessible channel and deadline-clock cases MUST expose no subject existence and produce one case identity. Deadlines and clock origins come from the active jurisdiction matrix, never from a built-in number of days.
- **FR-015** (`BP-RIGHTS-ACCESS-001`; atomic requirement; pilot-template row): An access or portability decision MUST use a source inventory, redact third-party data, produce a stable export, report partial provider and backup state, allow lawful denial, deliver securely and offer appeal, meeting `BP-EXPORT-001` without over-disclosure. "Securely" means: the export is never returned inline; it is delivered as a backend-issued, single-use, short-lived read capability bound to the verified requester and case (lifetime set by the export lane, BPB-API-COHORT-EXPORT), every issuance and download is audited, and release 1 delivers it manually through the school as controller. A request from an unrelated guardian MUST be denied; the verified subject with a legal hold MUST receive a copy-by-copy completed or lawful-restriction receipt.
- **FR-016** (`BP-RIGHTS-CORRECT-001`; atomic requirement; pilot-template row): A correction MUST use domain correction transitions: it appends a new fact or projection linked to the superseded version and MUST NOT mutate money, academic, audit or provider history in place. Disputed evidence, third-party impact, immutable history, provider and cache propagation, partial failure, notice and appeal MUST never silently overwrite provenance; "delete all" is not a safe transition.
- **FR-017** (`BP-RIGHTS-RESTRICT-001`; atomic requirement; pilot-template row): A restriction or objection MUST apply and lift by purpose and data class; dependent processing, jobs and providers MUST stop at the effective boundary while safety, legal-hold and reconciliation exceptions remain explicit and least-privilege.
- **FR-018** (`BP-OPS-TELEMETRY-001`): While no approved producer and published read of platform performance telemetry exist, the portal performance screen MUST state that telemetry is not available, MUST send no request for it, and MUST NOT show a latency, request count, error rate, uptime or series. *Verified by:* `apps/portal/src/tests/bindings-1/`.
- **FR-019** (`BP-OPS-TELEMETRY-001`): The portal performance screen MUST show the database size only as served by `GET /api/v1/analytics/performance/metrics`, never as telemetry: it MUST show loading while the read is pending, "not measured" when the server answers `unknown`, a sign-in message for 401, a not-allowed message for 403 and a load failure otherwise, each with a keyboard-operable retry, and no size in any of those states. *Verified by:* `apps/portal/src/tests/bindings-1/`.
- **FR-020** (`BP-CONSENT-CLASS-CHECK-001`; PROVISIONAL, journey J074): A holder of the stored school grant `consent.class_status.read`, with a second factor, MAY ask, for the current learners of one class of that school and one to ten consent purposes recorded at the school, whether each learner's consent is recorded. The answer is yes or no for each learner and purpose and MUST NOT carry a reason, a person who answered, a date or a note. Yes needs at least one recorded parental grant and no recorded parental refusal for that learner and purpose; never asked is no. (PROVISIONAL, 2027-01-01) A grant counts only when the account that recorded it is, at the time of the read, a guardian linked to that learner and no guardian case bars that person for the learner (held, disputed or ended); a grant no guardian account recorded does not count. A recorded refusal always counts. Learners are derived from the class by the server, at most 100 per page; another school's class, an unknown one and another tenant's are refused alike. The read writes nothing. *Verified by:* `backend/src/consents/consent-class-check.http.spec.ts`.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-ANALYTICS-EVENT-001`, `BP-CRASH-EVENT-001`, `BP-RIGHTS-ACCESS-001`, `BP-RIGHTS-CORRECT-001`, `BP-RIGHTS-RESTRICT-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |
| `BP-BLUEPRINT-0434-CONSENT-001`, `BP-BLUEPRINT-0434-DISCLOSURE-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-OPS-TELEMETRY-001`, `BP-PRIVACY-RIGHTS-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 is staff-only; the school is controller and BrightPath acts on the school's written instruction (LB-08-RIGHTS-INCIDENT). Rights rows are list B and run as a manual process in release 1; this spec defines the product case model so enabling them later does not re-open the design.
- LB-26 Option A is decided under delegation, not owner-approved: only Vercel runtime logs and metrics, scrubbed backend error reports after a seeded-canary pass, and synthetic probe results leave the system; portal Sentry, PostHog, replay and web-vitals are off and their provider hosts leave the CSP.
- Product analytics (`BP-ANALYTICS-EVENT-001`) and replay are list C (disabled) in release 1; their contracts are specified so no later enablement bypasses the denial rules.
- The existing `backend/src/analytics/**` module is school reporting (dashboards, risk, predictive, report datasets), not product telemetry; the only product-event writer in it is the onboarding event route. The two are not merged.
- The existing `gdpr` and `consents` modules provide a consent ledger and a user-initiated export/erasure; they are the base, not the full case model required here.
- Retention periods and legal holds come from counsel (LB-08); no number of days is a default.
- All rights and telemetry-control operations are online ceremonies; no offline queue exists for them.

## Edge Cases

- Operational approval exists; someone sets a crash DSN or replay key: collection stays off because the separate inventory is absent.
- Consent withdrawn while the device is offline with queued events: on reconnect the queue is purged, not replayed.
- A minor's event with guardian consent missing: no event; operation outcome unchanged.
- Provider outage while sending a diagnostic: the failure never changes a business outcome to success or failure.
- Seeded canary in a URL path or query string: masked by route template before send.
- Metric label tries to carry a user id: rejected by the bounded-cardinality check.
- Heartbeat or signal stops arriving: alert fires; dashboards show "no data" and never "healthy".
- Cohort of three learners in a grade distribution: suppressed consistently across report and export.
- Two adjacent cohorts queried repeatedly to difference out one learner: second query is denied or relabelled.
- Requester is a guardian of one child but asks about a sibling: denied with the same shape as a non-existent subject.
- Subject has a payment under legal hold and asks for deletion: erasure plan excepts that fact, records the lawful basis, and still removes unrelated copies.
- Backup contains the subject: case lists the backup as a work item with its age-out date; it is not claimed erased.
- Provider copy deletion fails after three retries: case stays open with the failed work item visible and a notice drafted.
- Correction requested for a published grade: a linked correction is appended; the original stays attributable and visible to authorised audit.

## Success Criteria

- **SC-001**: Every one of the 25 ac_map entries has a D1 requirement-trace case and a distinct case in each of D2, D3, D4 and D5 named in the Test Coverage Map.
- **SC-002**: Over a seeded canary set (credentials, grade, health, device fingerprint, source map, screenshot) zero canaries appear in any emitted or retained diagnostic, log or analytics payload in the production artifact.
- **SC-003**: With any one inventory removed (operational, analytics, crash, replay) the corresponding collection is off in 100 percent of cases and the others are unaffected.
- **SC-004**: After a withdrawal, zero queued analytics or crash events are replayed.
- **SC-005**: Every metric has a bounded label set verified by a mutation that adds an unbounded label and turns the test red.
- **SC-006**: Rights intake responses are byte-for-byte indistinguishable (status, shape, timing class) for existing and absent subjects in the seeded cases.
- **SC-007**: No rights closure receipt is issued while any work item is incomplete without a recorded lawful exception.
- **SC-008**: No immutable academic, financial or audit row is modified by any rights operation in the mutation suite.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Telemetry scope** | Signals carry opaque tenant and operation ids only as log fields (never metric labels); no cross-tenant aggregate is exposed to a tenant principal. Platform aggregates are platform-scope control-plane reads. |
| **Rights case scope** | A case belongs to one tenant (and school leaf where applicable), derived server-side from the authorised requester's relationship; a caller never supplies tenant or school in the body. Cross-tenant subjects produce the same response as absent subjects (INV-AUTHZ-025). |
| **Who may act** | Requester identity and authority are verified per case: the subject, a representative or guardian within a current relationship, or the school as controller on written instruction. An unrelated guardian is denied. Role rank is never enough (INV-AUTHZ-001). |
| **Delegation ceiling** | The case handler holds a time-bound, purpose-bound grant; case access never widens routine access to the record content. |
| **Consent identity** | Consent identity is canonical at the delivery boundary (INV-AUTHZ-012); a grant for one purpose or audience does not apply to another. |
| **Analytics cohorts** | A result describes one documented cohort (INV-TRUTH-008) with compatible units (INV-TRUTH-013); small cohorts are suppressed consistently across report and export. |
| **Immutable history** | Academic, financial and audit facts are append-only; rights operations append links, never overwrite. |
| **Tombstones** | Erased subjects keep a tombstone carrying only the minimum needed to prevent re-creation and to prove the receipt. |

---

## Key Entities

- **TelemetryInventory**: kind (`OPERATIONAL`, `ANALYTICS`, `CRASH`, `REPLAY`), version, approved fields, purpose, lawful basis, retention, provider, residency, kill switch, owner, approval receipt.
- **SignalDefinition**: name, unit, labels (bounded), source, threshold, owner, runbook, missing-signal rule.
- **ConsentGrant**: subject, representative authority, purpose, field and audience scope, version, granted-at, withdrawn-at, age basis.
- **DisclosureAnalysis**: projection id, cohort, fields, joins, repeated-query bound, minimum cohort, reviewer, outcome.
- **CrashDiagnostic**: class, stack, route template, release SHA, opaque ids; nothing else.
- **RightsCase**: id, type (`ACCESS`, `PORTABILITY`, `CORRECTION`, `RESTRICTION`, `ERASURE`), requester, subject, authority evidence, jurisdiction and policy version, tenant scope, intake instant, clock, status, decision, version.
- **RightsWorkItem**: case id, store (database, Auth, storage, search, cache, device, provider, backup), state (`PENDING`, `DONE`, `FAILED`, `EXCEPTED`), lawful exception reference, retry count.
- **RightsReceipt**: copy-by-copy completed or restricted list, notice, appeal path, closure instant.
- **ProcessingRestriction**: subject, purpose, data class, effective-from, lifted-at, exceptions.
- **CorrectionLink**: superseded fact id, new fact id, reason, actor.

---

## API Requirements

| Operation | Method and path | State | Authorization predicate |
|-----------|-----------------|-------|-------------------------|
| Consent check / grant / revoke / batch-check | `GET /consents/check`, `POST /consents`, `POST /consents/revoke`, `POST /consents/batch-check` | Existing | Authenticated tenant; batch behind admin/principal gate; grant binds purpose and version. |
| Consent history | `GET/POST /consents/history` | Existing | Self-scoped. |
| Tenant GDPR consents | `GET/POST/PATCH /gdpr/consents` | Existing | Version compare-and-set; subject tenant membership and route-authorizing school scope (INV-TENANCY-002/013/035, ADR-006); closed purposes `data_processing`, `data_storage`, `marketing`, `analytics`, `third_party_sharing`; consent-kind-only by-id access and consent-field-only responses (INV-TENANCY-089). No self-service grant is added to these administrative routes. |
| Export own data | `POST /gdpr/me/data-export` | Existing | Subject from JWT, never body. |
| Erase own data | `POST /gdpr/me/data-erasure` | Existing; extend to case model | Subject from JWT; erasure token; creates a case with work items. |
| Subject export / erasure by an authorised actor | `POST /gdpr/data-export`, `/gdpr/data-erasure` | Existing; extend | Tenant and organization-scope guards; 404 not 403 for out-of-scope subjects. |
| Rights case: open, read, decide, close, appeal | `/privacy/rights-cases/**` | **Deferred, disabled in release 1** (manual) | Control-plane/tenant class per case; idempotency key; paginated lists (<= 100); `409` on stale version; DTO-validated. |
| Apply / lift restriction | `POST /privacy/restrictions`, `/:id/lift` | Deferred, disabled | Purpose and data class bound; exceptions explicit. |
| Telemetry control | Environment keys and release manifest, not an HTTP route | Gate | Removing a provider key is the kill switch (LB-26). |
| Onboarding product event | `POST /analytics/onboarding/events` (engagement controller) | Existing; **gate behind inventory and consent** | Today persists the caller's event with no consent or inventory check; must deny when `BP-ANALYTICS-EVENT-001` is disabled. |

Contract rules for case operations: `Idempotency-Key` required on every mutation; same key with different payload is `409 IDEMPOTENCY_CONFLICT`; typed errors `RIGHTS_SUBJECT_UNRESOLVED` never distinguishable from not-found; responses for out-of-scope subjects are identical in status, shape and timing class; throttling per requester and per source (abuse-bounded, INV-SEC-014 class); all list endpoints paginate with `limit <= 100`.

**Policy functions (D2 helper, pure):** `telemetryAdmitted(kind, inventories)`, `eventAllowed(event, state)`, `redactDiagnostic(payload)`, `consentValid(grant, purpose, now)`, `queuedProcessingAdmitted(grant, queued)`, `anonymizationAllowed(analysis, projection)`, `rightsCaseIdentity(request, existing)`, `rightsClosable(case)`, `restrictionBoundary(restriction, job)`, `correctionIsAppend(op)`.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Release 1 has **no new rights or analytics screen** (manual process; analytics disabled). The enabled surface is operator-facing only. When the rights case model is enabled, the portal screens are staff-facing MUI v7 views under `/portal/privacy/*`; the native app has none.

| State | Requirement |
|-------|-------------|
| Loading | Skeleton table of cases; no content flash. |
| Empty | "No rights requests." with the manual-process note when the feature is disabled. |
| Error | Typed alert with correlation id; never raw errors or subject data. |
| Denied | Non-disclosing denial identical for absent subjects and unauthorised callers. |
| Conflict | Stale-version banner with reload. |
| Offline | Online-only; actions disabled with "needs a connection". |
| Receipts | Plain-language copy-by-copy table: done, restricted (with lawful basis), failed (with next retry). Printable and accessible (WCAG 2.2 AA; status by text and icon, not colour). |
| Consent UI (later) | Purpose, scope and version shown before grant; withdrawal as prominent as grant; localised copy; no pre-ticked box; minors' flows use the representative path. |
| Low data | No auto-refresh faster than 60 s; exports are links to short-lived capabilities, not inline bytes. |

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Release 1 adds **no table**. Enabling the case model requires migrations in `supabase/migrations/` (reversible, RLS enabled, `tenant_id` on tenant-scoped rows):

| Table | Notes |
|-------|-------|
| `rights_cases` | `tenant_id`, `organization_id` (ADR-006 leaf, nullable only for a tenant-level case; no legacy `school_id` column), `type`, `requester_ref`, `subject_ref` (opaque), `jurisdiction_policy_version`, `intake_at timestamptz`, `clock_basis`, `status`, `version`; unique `(tenant_id, dedupe_key)` to give one case identity. |
| `rights_work_items` | `tenant_id`, `case_id`, `store`, `state`, `lawful_exception_ref`, `retries`; no delete. |
| `rights_receipts` | `tenant_id`, `case_id`, receipt body reference; immutable closure receipts. |
| `processing_restrictions` | `tenant_id`, subject, purpose, data class, effective interval, exceptions. |
| `correction_links` | `tenant_id`, `superseded_fact_ref`, `new_fact_ref`, reason, actor; append-only. |
| `telemetry_inventories` | control-plane class, version, approval receipt, kill-switch key name (no secret). |

Constraints: `deadline` is derived from a policy-version reference, never a stored number of days default; no cascade delete from subjects to receipts or audit facts; tombstones minimal; `Decimal` money stays a string in JSON; dates `timestamptz` (INV-TIME-001 for display).

---

## Security, Privacy & Offline

**Threats:** telemetry used as a back channel for content, credentials or child data; SDK default collection; replayed queue after withdrawal; subject-existence probing; impostor or unrelated guardian access; over-disclosure of third-party data in an export; generic "delete all" destroying legal records; unreported partial erasure; re-identification by linkage or differencing; consent confusion across purposes; cardinality explosion hiding an outage.

**PII classes:** identity and contact, minors' data, health and safeguarding, grades and finance, device identifiers; all treated as denied-by-default for telemetry.

**Audit events:** case opened, deduplicated, decided, work item state change, receipt issued, appeal, restriction applied and lifted, correction link appended, consent granted and withdrawn, telemetry inventory approved or revoked, kill switch exercised, canary test result. Audit writes are atomic with the mutation (`BP-AUDIT-ATOMICITY-001`).

**Offline:** online-only. Reason: rights decisions, receipts and withdrawal enforcement are authoritative ceremonies; a queued decision could replay stale authority. Native sealed caches are purged by revocation and logout; queued analytics or diagnostics are dropped on withdrawal and never replayed.

**Retention:** per counsel (LB-08); request logs 1 day on the platform, opaque ids only; scrubbed backend error reports planning ceiling 30 days; deletion periods must exceed the longest backup age-out or the procedure purges those copies on request.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Latency | Planning values pending measurement (UX_SPEC section 9, LB-33); test targets, not approved budgets. Signal emission adds p95 <= 2 ms and no network call on the request path (asynchronous, bounded buffer, drop-on-full with a counter). Consent check p95 <= 50 ms. Rights intake acknowledgement p95 <= 2 s; export compilation is asynchronous. |
| Data budget | No client-side telemetry in the portal; web-vitals beacon removed; exports delivered as capability links, not inline. |
| Scale | Rights: dozens of cases per year per school; telemetry: label cardinality capped (for example < 50 series per metric). |
| Availability, RPO, RTO | Telemetry outage must never block a business request; consent store outage fails closed for consent-dependent operations only. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Notices and receipts are keyed strings; English at release 1; jurisdiction texts supplied by counsel; dates in the school timezone. |
| Accessibility | WCAG 2.2 AA; plain-language receipts; screen-reader friendly tables. |
| Retention | As in Security, Privacy and Offline; configured per data class from the legal matrix. |

---

## Observability & Operations

- **Plan-declared production signals (SOURCE-BP-CAND-0433, -0455, -0489, -0668):** `privacy_capture_denied`, `rights_request_age`, `copy_reconciliation_incomplete` (by safe data class), `event_schema_denied`, `exchange_schema_stale`, `external_disclosure_denied`, `analytics_field_denied`, `control_operation_denied`, `correction_lag`; the metrics below realise them.
- **Logs:** `requestId`, method, route template, status, duration, release SHA, opaque tenant and user ids; no client IP, no raw error text, no payloads (LB-26).
- **Metrics (bounded):** `telemetry_dropped_total{kind}`, `signal_missing{signal}`, `consent_denied_total{purpose}`, `analytics_events_denied_total{reason}`, `crash_events_scrubbed_total`, `rights_cases_open{type}`, `rights_work_items_failed`, `rights_clock_state{state}`.
- **Alerts:** page on a canary found in any payload (invariant, must be 0) and on a missing required signal for more than 15 minutes during school hours; ticket on a rights work item `FAILED` after its third retry, on a case within 5 calendar days of its jurisdiction deadline without a decision, and on consent-store errors above 1% of checks over 15 minutes. These are recommended defaults; thresholds and the on-call owner are set under OPS-ALERTING-001 / OWNER-OPS-001 (solo on-call in school hours) before PROFILE-R1.
- **Audit search:** `BP-AUDIT-SEARCH-001`; incident scoping relies on database audit facts alone (J-C13).
- **Runbooks:** rights request handling through the school as controller, restriction hold, erasure with backup age-out, canary test, kill-switch drill (remove key and redeploy).
- **Support tooling:** none that reads subject content; case handlers see case metadata and receipts.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Recovery |
|---------|-----------|------------------------|----------|
| Network loss on intake | No acknowledgement | "Not submitted" - never a false saved state | Resubmit with the same idempotency key; one case. |
| Provider copy deletion fails | Work item `FAILED` | Case stays open; receipt lists the failed copy | Retry schedule; manual runbook step; notice drafted. |
| Partial write across stores | Per-store work items | Case "in progress" with counts | Resume from work items; no double delete. |
| Duplicate request | Dedupe key | Same case identity returned | None. |
| Concurrent edit of a case | Version check | Conflict banner | Reload and re-apply. |
| Lost response on decision | Idempotent replay | Same decision | None. |
| Subject under a legal hold at erasure | Hold read in the erasure transaction | Refused (`RIGHTS.ERASURE.LEGAL_HOLD`); nothing erased | Run the case again after the hold is released or expires. |
| Legal-hold register unreadable at erasure | Failed read | Refused (`RIGHTS.ERASURE.LEGAL_HOLD_UNREADABLE`); nothing erased | Restore the register read and run the case again. |
| Revoked handler access mid-case | Per-request grant | Next action denied | Re-grant by platform authority. |
| Telemetry provider outage | Send error | No user effect | Drop with counter; alert on sustained loss. |
| Telemetry pipeline down | Missing-signal alert | Operations shows unhealthy | Fix pipeline; never read as healthy. |
| Canary leak found | Canary test | Release blocked | Remove field at source; re-run test. |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** `BP-OPS-SIGNAL-001` enabled (list A row 46); `BP-CRASH-EVENT-001` list B, enabled only after the production-artifact canary test passes, otherwise `SENTRY_DSN` stays unset; `BP-ANALYTICS-EVENT-001` and replay list C disabled; rights rows list B manual.
- **Migration order:** none in release 1. Later: expand (new tables, RLS on, no client policy) -> case writer behind the manifest row -> backfill none -> contract never removes history.
- **Cleanup in release 1 (code):** gate `POST /analytics/onboarding/events` behind the analytics inventory and consent check so it returns the disabled response and persists nothing while `BP-ANALYTICS-EVENT-001` is disabled (or remove the route from the release build); delete dead and optional initializers, unset `VITE_SENTRY_DSN`, `VITE_POSTHOG_KEY`, `VITE_ANALYTICS_ENDPOINT` in every release environment, record `telemetry-decision.ts` as DECIDED with permitted `[]` so the CSP drops provider hosts, remove the web-vitals beacon, drop client IP and raw error text from the request log line.
- **Flag and kill switch:** per-provider environment key removal plus redeploy; consent withdrawal is data, not a flag.
- **Rollback:** Vercel rollback; telemetry removal is safe to roll forward; case tables stay (additive).

---

## Dependencies, Risks & Open Questions

| Kind | Item | Mitigation or owner |
|------|------|---------------------|
| Upstream | Counsel's legal matrix (LB-08) for clocks, retention, recipients | Fields left blank until supplied; no defaults. |
| Upstream | Cohort-export lane (`BPB-API-COHORT-EXPORT`) for stable exports | Consumed as written. |
| Downstream | Every feature lane emits signals and handles personal data | One inventory template; canary test in CI. |
| Risk | Backend Sentry scrubs only email and IP; exception messages may carry values | Canary test is the gate; otherwise DSN unset (LB-26 reverses-if). |
| Risk | Existing onboarding-event writer collects without consent/inventory | Gate behind the inventory (API table) before go-live. |
| Risk | Generic erasure endpoint overreach | Replace with plan-based erasure and legal-hold exceptions before enabling the case model. |
| Open question | Does counsel accept manual rights handling? | Owner and counsel, LB-08, before PROFILE-R1; addendum cells (J-C21) after 2026-11-13. |
| Open question | Retention numbers | Counsel; planning ceiling 30 days for error reports only. |
| Open question | Is browser-side Sentry ever needed? | Owner, LB-26 reversal rule, after observation window. |
| Open question (OPEN) | Alert thresholds and on-call owner for missing signals, canary findings, failed rights work items, deadline proximity and consent-store errors | OWNER-OPS-001 / OPS-ALERTING-001, before PROFILE-R1 (row 46 is proposed ENABLED); recommended defaults are stated in Observability & Operations. |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-08-RIGHTS-MANUAL** (DECIDED-PENDING-EVIDENCE). Does counsel accept manual rights and incident handling for release 1 (24, 81, 83)? **Decided value:** Release 1 handles rights requests and incidents manually through the school as controller; BP-RIGHTS-* and BP-INCIDENT-MANAGE-001 stay disabled; the privacy-incident runbook carries the SECURITY_SPEC section 3 fields left blank until counsel fills them. The manual path never ships against counsel's objection. Evidence that changes it: counsel's matrix requiring a BrightPath rights-intake screen (then the BP-PRIVACY-RIGHTS-001 cells reopen under RG-C3).
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **O-83-3** (DECIDED). Is browser-side Sentry ever needed? **Decided value:** No in release 1 (no portal Sentry, PostHog or replay); revisit only under the LB-26 reversal rule after the observation window.
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.
- **O-74-2** (DECIDED). Which telemetry signals, to whom and for how long (LB-26 / OWNER-TELEMETRY-001)? **Decided value:** LB-26 Option A: Vercel runtime logs and metrics at platform retention with no drain or export, and scrubbed backend error reports only after the seeded-canary test passes; no portal telemetry; request logs keep only the LB-26-LOG-FIELDS identifiers; retention beyond platform default per counsel with a 30-day planning ceiling for error reports.


---

## Testing Strategy & Quality Gates

**Test pyramid for this feature** (every layer maps to anchors in the Test Coverage Map; D1 cases are requirement-trace, D2 pure policy, D3 domain/service, D4 surface/controller contract, D5 end-to-end acceptance):

| Layer | What it proves | Where |
|-------|----------------|-------|
| Unit | Pure policy functions, DTO validation, guards, helpers | Jest, `backend/src/**/*.spec.ts`; D2 policy-helper spec |
| Integration (real PostgreSQL) | Tenant, school and resource predicates, transactions, constraints, idempotency | Canonical backend verification in Docker |
| Contract | OpenAPI export fresh, generated TypeScript and Dart projections match, error envelope typed | `cd backend && npm run swagger:export`; CI `openapi-freshness`; contract specs |
| End to end | Declared journeys through the portal, PWA fallback excluded unless profile-approved | Playwright (`apps/portal/e2e`) when a screen exists |
| Device | Native flows when the native profile is enabled (N/A for FIRST_SCHOOL_PORTAL_V1) | Flutter `integration_test` (`FLUTTER_SUPPRESS_ANALYTICS=true`) |
| Load / performance | p95 budgets in Non-Functional Requirements on the named low-end Android profile and adverse network | k6 scripts under `k6/` and staging measurement |
| Security | Wrong-tenant, wrong-school, wrong-resource, stale-role, revoked-grant and replay negatives | Per-operation negative cases; mutation proof |

**Quality gates (all must pass before the feature is marked done):**
- `docker info` first (a dead daemon gives a false green); then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; coverage gate 99/99/99/81 (lines, statements, functions, branches).
- `bash scripts/ci-local-gates.sh` (includes the `tsc` gate because ts-jest is transpile-only, lint, god-file caps, the semgrep invariants ratchet `scripts/semgrep-invariants-ratchet.sh` and the spec-traceability gate).
- Mutation proof for every new guard: revert the guard, watch the anchor fail, restore, watch it pass (the proof IS the conformance proof, `INV-VERIFY-013`).
- God-file caps: backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal source <= 300, Flutter lib <= 200; extract to `-helper.ts` or `-guard.ts` when over.
- Generated files untouched (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, generated OpenAPI clients) except through the pinned generation scripts.
- Edge functions, if touched: `bash scripts/test-edge-functions.sh supabase/functions/<fn>/<test>.ts`.

**Feature-specific expectations:**
- Canary suite: seed credential, content, email, IP, grade, health, device-fingerprint, source-map, screenshot and breadcrumb canaries and assert none appear in any emitted or retained diagnostic, log line or analytics payload of the production artifact (INV-SEC-009: the diagnostic must measure the control it names).
- Inventory independence: removing each of the four inventories in turn turns exactly that collection off and no other.
- Withdrawal: queued-event purge test for analytics and crash; replay after withdrawal is zero.
- Cardinality: a mutation adds an unbounded label (user id) and the bounded-label check fails.
- Missing signal: removing a heartbeat produces an alert and an "unhealthy" read, not a healthy one.
- Rights: intake indistinguishability (status, shape, timing class) for existing and absent subjects; duplicate and impostor cases give one identity; closure refused while any work item is incomplete; immutable rows unchanged after correction and erasure plans (hash comparison of immutable tables).
- Disclosure: a synthetic dataset with linkage and differencing probes; suppression is consistent across report and export; denominators exact.
- Existing suites to keep green: `consents/*.spec.ts`, `gdpr/*.spec.ts` (tenant guards, 404-not-403, atomic erasure rollback), `analytics/*` scope specs.

---

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation or flow | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-------------------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| Telemetry emission (ops, crash) | Provider keys per environment | Fields allowlisted at source | Emission counted | Canary-tested redaction | Bounded buffer, drop-on-full | Provider cannot read tenant data |
| Consent grant / revoke | Subject or representative authority verified | Version CAS | Grant and withdrawal audited | Minimum fields only | Throttled | Purpose-bound, no broadening |
| Rights intake | Identity and authority verified; impostor handling | Case immutable after decision except by version | Every step audited | Identity-opaque responses | Per-requester throttle and case dedupe | Handler grant time-bound and purpose-bound |
| Export (access) | Short-lived capability to the verified subject | Stable, content-addressed bytes | Delivery receipt | Third-party redaction | Size and time bounds | No cross-tenant rows |
| Erasure / restriction | Authority and plan approval | Work-item state append-only | Per-store audit | Tombstones minimal | Retry budget | Legal holds respected, no generic delete |

**Standards mapping:** OWASP ASVS V2 (authentication), V3 (session), V4 (access control), V7 (error handling and logging), V8 (data protection), V13 (API); OWASP API Top 10 2023 API1 (object-level authorization), API2 (authentication), API3 (property-level authorization), API4 (resource consumption), API5 (function-level authorization), API6 (sensitive business flows), API8 (misconfiguration), API9 (inventory). Each is exercised by at least one anchor or a recorded N/A reason.

**Scanners and rules:** Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; any new invariant check is added there and the ratchet baseline (`.semgrep-baseline`) may only fall. SAST, dependency, secret and licence scans run on push to `main` per the owner CI policy; a scanner with a missing target or suppressed exit is a failure (INV-SEC-017). DAST only against an explicit allowlisted non-production origin (INV-SEC-019).

**Secrets:** never in code, migrations, fixtures or logs (INV-SEC-001, INV-SEC-005); provider keys live in the platform secret store with a rotation owner; verification masks `backend/.env` and admits no application environment; no live Supabase mutation by an agent (owner rule G-18).

**Dependencies:** no new runtime dependency is added unless listed below; any addition needs licence, maintenance, CVE policy and lockfile review (INV-SEC-016) and a frozen `pnpm-lock.yaml`.

**Supply chain and release:** the release artifact is immutable and content-addressed; the exact artifact digest and profile id bind the security verdict (ADR-007, `BP-RELEASE-ARTIFACT-001`); SBOM and signature impact: none added by this feature beyond the standard pipeline.

**Least privilege:** the backend connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS independently protects non-bypassing roles; no client receives a service key.

**Feature-specific:**
- Backend Sentry currently scrubs only email and IP (`sentry.service.ts`); exception messages can carry values. The canary gate decides whether `SENTRY_DSN` may be set; extend scrubbing to message text or leave the DSN unset (LB-26).
- Remove dead and optional portal initializers (old `sentry.ts` with replay, PostHog, LogRocket, Datadog, Bugsnag, web-vitals beacon) and prune the CSP to the singular narrow policy (INV-SEC-002).
- No new runtime dependency; a telemetry SDK is not added.

---

## Code Quality & Consistency

- **Layering:** controller (thin: auth decorators, DTO, delegate) -> service (orchestration, transactions) -> helper/policy (pure, testable). No business rule in a controller; no Prisma query in a controller.
- **Validation:** every endpoint has a class-validator DTO with `whitelist` and `forbidNonWhitelisted`; unknown fields are rejected, not stripped silently (INV-SEC-008, INV-CONTRACT-011).
- **Error envelope:** the canonical typed error contract (SECURITY_SPEC section 4); new error codes are registered once and reused; no free-text status decisions in clients.
- **Pagination and envelopes:** list endpoints paginate (`limit <= 100`, cursor) and return the standard `{ success, data, meta }` envelope without double nesting.
- **Naming:** files `kebab-case`, `*.service.ts`, `*.controller.ts`, `*-helper.ts`, `*-guard.ts`; DTOs `*.dto.ts`; specs beside the unit; migrations `YYYYMMDDHHMMSS_description.sql`.
- **File-size caps and generated code:** as in Testing Strategy; generated clients and `types.ts` are never hand-edited.
- **Consistency with siblings:** reuse the existing idempotency, audit, pagination and scope helpers rather than adding parallel ones.

**Reuse these existing modules and components:**
- `backend/src/consents/*` (ledger, transition helper), `backend/src/gdpr/*` (erasure subject guard, organization guard, complete-read helper, erasure token), `backend/src/analytics/analytics-failure-propagation` patterns.
- `backend/src/common/monitoring/sentry.service.ts` and `sentry-context.interceptor.ts` for backend diagnostics (outside this feature's write paths; changes need a graph amendment).
- The D2 policy helper `backend/src/common/graph-security-privacy-telemetry-policy-helper.ts` for the pure inventory, consent, disclosure and rights functions.

**Feature-specific:**
- Keep the analytics module (school reporting) and the telemetry inventory (platform control) separate; do not add telemetry switches to report services.
- Rights case logic is written as services plus helpers under 200 lines each; `gdpr.service.ts` is not grown.

---

## UX Content, Design System & Accessibility

- **Design system:** web uses MUI v7 only, styled with `sx` or `styled()`, theme tokens for colour, spacing and typography (no Tailwind in new web code); native uses Material 3 / Cupertino widgets and no WebView.
- **Information architecture:** each view has one primary action, breadcrumbs for nested views, and a visible state banner for denied, stale, conflict, offline and indeterminate cases; navigation absent for unauthorised routes is presentation only.
- **Copy and microcopy:** plain language at roughly grade 8, active voice, errors say what happened and what to do next ("Reload to see the latest version"), never blame the user, never expose codes or identifiers; destructive actions name the effect and require a typed confirmation where the invariants say so.
- **Localisation and RTL readiness:** all strings are message keys with ICU plural and date formats; layouts use logical properties (start/end) so RTL scripts work; English is the only enabled locale at release 1 (OWNER-UX-001) and others are candidates, not claims; school-local dates, times and currency formats come from the tenant profile.
- **Responsive and low bandwidth:** layouts reflow from 360 px; no horizontal page scroll; lists paginate; images are optional; no auto-refresh faster than 60 s; works on a 2-3 GB RAM Android phone over 3G within the data budget.
- **WCAG 2.2 AA:** keyboard operation and visible focus, screen-reader names and landmarks, `aria-live` for async results, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), status never by colour alone, reduced-motion respected. Tested with automated axe checks in Vitest/Playwright and a manual keyboard and screen-reader pass recorded as release evidence.

**Feature-specific:**
- Receipts and notices are written for non-specialists: "We removed X, we could not remove Y because the law requires the school to keep it until DATE" - never legal jargon alone.
- Consent copy states purpose, who sees what, how long, and how to withdraw; withdrawal is as prominent as grant; no pre-ticked boxes; separate controls per purpose.
- Minors and representative flows name the representative role plainly and never expose the child's data to the wrong party in notices.
- Operator telemetry dashboards show "No data" distinctly from "Healthy".

---

## Compliance & Data Governance

- **Data classes and minimisation:** only fields the operation needs are read, stored, returned or logged; sensitive classes (health, safeguarding, discipline, finance, minors data, biometrics) are partitioned and disclosed only to their named audience.
- **Lawful basis and consent:** BrightPath does not claim blanket GDPR, POPIA, NDPA/NDPR or pan-African compliance; no country enters a production profile until the counsel-approved legal matrix exists (SECURITY_SPEC section 3, LB-08). Consent is used only where valid, specific, informed, versioned and withdrawable; other lawful bases are separately evidenced inputs.
- **Retention and deletion:** retention triggers and periods come from the matrix, not from code defaults; immutable academic, financial and audit facts are corrected by append, never deleted by a generic request; backups, tombstones and legal holds are enumerated.
- **Subject access and export:** through the rights process (feature 83) and `BP-EXPORT-001`, with third-party redaction and no over-disclosure.
- **Cross-border transfer and processors:** provider, region and transfer mechanism are named by the profile; vendor marketing is not evidence; the sub-processor list is a counsel input (LB-08-SUBPROCESSORS).
- **Audit trail:** each protected mutation writes an audit fact atomically with the change (`BP-AUDIT-ATOMICITY-001`); audit search is authorised (`BP-AUDIT-SEARCH-001`); logs carry opaque ids only.
- **Decision links:** LB-04 (topology and actors), LB-07 (school policy values), LB-08 (legal and privacy matrix), LB-26 (telemetry), OWNER-DOC-001 (approval receipts).

**Feature-specific:**
- The school is controller and BrightPath acts on written instruction; rights requests reach BrightPath only from the school (LB-08-RIGHTS-INCIDENT).
- Telemetry data classes: operational signals with opaque ids; crash diagnostics with route template and release only; analytics and replay none in release 1. Retention: platform default 1 day for logs; planning ceiling 30 days for scrubbed error reports; counsel sets the rest.
- Third-party providers (Vercel logs and metrics, scrubbed backend Sentry only after the canary pass, synthetic probes) are the complete outbound list for counsel's sub-processor review (J-C13).
- "Anonymized" outputs are labelled only with a reviewed analysis; otherwise they are treated as personal data.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every new or changed endpoint; `backend/openapi.json` regenerated through `npm run swagger:export`; generated TypeScript and Dart projections refreshed through the pinned scripts.
- **Living references:** update `docs/architecture/ROUTE_CLASSIFICATION.md` when a route changes surface; `docs/architecture/RBAC.md` when a capability changes; the release profile and `PRODUCT_REQUIREMENT_REGISTER.csv` status through the governed rebind, never by hand-editing receipts.
- **Operator and teacher guides:** a short task-based guide in `docs/` for each affected role, in plain language, with screenshots only when the screen exists.
- **Runbooks:** each new operational failure mode gets an entry under `docs/ops/RUNBOOKS/` with detection, containment and recovery.
- **Release notes:** one entry in `CHANGELOG.md` per shipped behaviour change, naming the release profile and the feature.
- **Training and support routes:** support requests route to the solo operator in release 1 (OWNER-OPS-001); the support macro names the exact journey and the known limits.

**Feature-specific:**
- Publish the telemetry inventory (one table per kind) and the kill-switch drill in the operations runbooks.
- Add a rights-handling runbook for the school (what to send BrightPath, what receipt returns) and the backup age-out table.
- Update the privacy notice inputs for counsel: processors, data classes, retention placeholders.
- Remove references to PostHog and session replay from contributor documentation once the initializers are deleted.

---

## Blueprint Reconciliation

**BLUEPRINT.md spans behind this feature** (all `ACCEPTED`, `owner_decision` none):

| Span | Line | Section | Candidate | Requirement |
|------|------|---------|-----------|-------------|
| BP-SPAN-0677 | 3455 | 15.7 Durable audit and observability | BP-CAND-0433 | `BP-OPS-TELEMETRY-001`, `BP-CRASH-EVENT-001`, `BP-ANALYTICS-EVENT-001` |
| BP-SPAN-0680 | 3472 | 15.8 Privacy, legal and data rights | BP-CAND-0434 | `BP-BLUEPRINT-0434-CONSENT-001`, `BP-BLUEPRINT-0434-DISCLOSURE-001`, `BP-PRIVACY-RIGHTS-001`, `BP-RIGHTS-ACCESS-001`, `BP-RIGHTS-CORRECT-001`, `BP-RIGHTS-RESTRICT-001` (the candidate's own intake requirement `BP-RIGHTS-INTAKE-001` is carried by the locale-policy lane; this feature owns its `0434-R02` to `R04` acceptances) |
| BP-SPAN-0717 | 3676 | 16.6 Analytics, error and support providers | BP-CAND-0455 | `BP-ANALYTICS-EVENT-001`, `BP-CRASH-EVENT-001` (acceptances `0455-R01`, `0455-R02`) |
| BP-SPAN-0718 | 3684 | 16.6 | BP-CAND-0456 | `BP-ANALYTICS-EVENT-001`, `BP-CRASH-EVENT-001` (acceptances `0456-R01`, `0456-R02`) |
| BP-SPAN-0769 | 3956 | 17.12 Correction, deletion and incident workflows | BP-CAND-0489 | `BP-RIGHTS-CORRECT-001` |
| BP-SPAN-1147 | 6558 | Tracking Student Engagement (LMS) | BP-CAND-0668 | `BP-ANALYTICS-EVENT-001` (acceptance `BP-BLUEPRINT-0668-AC-001`) |

**Contradictions and resolutions**

| # | Conflict | Resolution |
|---|----------|------------|
| 1 | BLUEPRINT 16.6 names Sentry/Crashlytics-style services and PostHog-style analytics as candidates; the code starts Sentry and PostHog whenever their keys are set. | Resolved by LB-26 Option A: keys unset, hosts off the CSP, dead initializers deleted. Status DECIDED under delegation, not owner-approved. |
| 2 | LB-26's packet described a first-party web-vitals beacon; the backend has no such route. | Resolved by the decision: remove the beacon; no catalogue entry. |
| 3 | BLUEPRINT 15.8 describes full identity-verified rights workflows as product behaviour; the release profile and LB-08-RIGHTS-INCIDENT run them manually with rows disabled. | Resolved: contract stands here; release 1 satisfies it manually, conditional on counsel accepting the matrix. Reversal rule recorded in LB-08. Screen cells carved out of PROFILE-R1 (J-C21). |
| 4 | BLUEPRINT 17.12 forbids "delete all" as a generic transition; `POST /gdpr/data-erasure` exists and anonymises in one transaction. | Resolved by this spec: replace by plan-based erasure with exceptions before enablement; interim use only through the school as controller. |
| 5 | BLUEPRINT transcript text (BP-SPAN-0993, line 5400, owned by `BP-BLUEPRINT-0588-001` in the transcript lane, not by this feature) uses "KES 500" as a fee; PRODUCT_SPEC and LB-07 forbid example money values as defaults. | Resolved: historical example, non-normative (candidate BP-CAND-0588 notes the same); recorded here only because an access or portability request must never inherit an example fee. |
| 6 | The legacy portal Sentry file with session replay and the PostHog session-recording configuration contradict "replay off by default". | Resolved: dead code deleted; PostHog not started. |
| 7 | SECURITY_SPEC section 3 supersedes the 72-hour figure; some docs still cite fixed retention numbers. | Resolved: no number is a default; docs reconciled by the documentation lane. |
| 8 | Retention and deletion periods, jurisdiction clocks. | OPEN: counsel matrix, decision LB-08 (and OWNER-DOC-001 for the receipt form). |

---

## Acceptance Criteria (Gherkin)

Anchors named in the Test Coverage Map are `JEST-CASE <file>::<describe> <it>` strings (Jest full name = describe path and test name joined by one space). Every scenario below cites its PRODUCT_SPEC acceptance id and requirement id; control prerequisites are written as verification-gate behaviour.

### US-83.1 — Minimum operational signals for each enabled critical journey

#### Scenario: Exact-artifact semantic test with PII, secret and cardinality mutation proves the signal (BP-OPS-SIGNAL-AC-001 / BP-OPS-TELEMETRY-001)
*   **Given** an approved operational signal for a critical journey
*   **And** mutations that add a PII field, a secret and an unbounded label, and that remove the signal
*   **When** the exact-artifact semantic test runs
*   **Then** unit and outcome are correct
*   **And** the PII and secret mutations are redacted or rejected
*   **And** the unbounded label is refused
*   **And** removal raises a missing-signal alert with owner and runbook
*   **And** retention matches the inventory

#### Scenario: Operational counters approved alone leave crash and replay inventories off (BP-BLUEPRINT-0433-R01-AC-001 / BP-OPS-TELEMETRY-001)
*   **Given** an approved operational inventory with its bounded fields
*   **When** crash payloads or session replay are switched on
*   **Then** those separate inventories remain off
*   **And** the operational approval cannot be borrowed for them
*   **And** missing telemetry never converts to a healthy SLO

---

### US-83.2 — Operational, analytics, crash and replay approvals are separate and non-transferable

#### Scenario: Operational counters approval does not enable analytics collection (BP-BLUEPRINT-0433-R02-AC-001 / BP-ANALYTICS-EVENT-001)
*   **Given** an approved operational latency-counter inventory only
*   **And** a request to enable product analytics collection, and separately crash payloads or session replay
*   **When** collection is evaluated
*   **Then** analytics stays off
*   **And** crash payloads and session replay stay off as their own separate inventories
*   **And** the denial cites the missing analytics inventory
*   **And** the operational approval is not borrowed

#### Scenario: Operational counters approval does not enable crash payloads or replay (BP-BLUEPRINT-0433-R03-AC-001 / BP-CRASH-EVENT-001)
*   **Given** an approved operational latency-counter inventory only
*   **When** crash payloads or session replay are enabled
*   **Then** both stay off and cite their own missing inventories
*   **And** the operational approval cannot be borrowed

---

### US-83.3 — Optional product analytics emit only approved, consented, non-sensitive events

#### Scenario: Disabled, withdrawn, minor, sensitive, offline, retry, outage and deleted cases emit no disallowed event (BP-ANALYTICS-EVENT-AC-001 / BP-ANALYTICS-EVENT-001)
*   **Given** optional product analytics with each state in turn: disabled, consent withdrawn, minor, sensitive data, offline, retry, provider outage, subject deleted
*   **And** canary identifiers seeded into the event inputs
*   **When** a user performs the instrumented operation
*   **Then** no disallowed event or identifier is emitted or retained
*   **And** the user operation keeps its truthful outcome
*   **And** the onboarding event route is denied while the inventory is disabled

#### Scenario: Consent withdrawal with queued analytics events follows the distinct inventory and kill switch (BP-BLUEPRINT-0455-R01-AC-001 / BP-ANALYTICS-EVENT-001)
*   **Given** a device holding queued analytics events
*   **And** consent is withdrawn
*   **When** replay is attempted
*   **Then** queued events are not replayed
*   **And** replay obeys the approved event inventory, retention and kill switch, not the SDK default
*   **And** the withdrawal takes effect immediately

#### Scenario: Grade, health, device-fingerprint and source-map canaries are denied at collection (BP-BLUEPRINT-0456-R01-AC-001 / BP-ANALYTICS-EVENT-001)
*   **Given** canaries for grade, health, device fingerprint and source map placed in a crash or replay payload
*   **When** collection runs and, separately, consent is withdrawn
*   **Then** collection denies the canaries
*   **And** known withdrawal stops queued replay immediately

#### Scenario: LMS activity is denied without an exact event inventory and lawful purpose (BP-BLUEPRINT-0668-AC-001 / BP-ANALYTICS-EVENT-001)
*   **Given** only core content is enabled
*   **And** an LMS activity event
*   **When** collection is attempted, then an exact inventory is approved with purpose and retention, then purpose is withdrawn
*   **Then** without the inventory collection is denied
*   **And** with it only the approved event and fields are collected under subject, audience, retention, offline and minimum-cohort rules
*   **And** missing or withdrawn purpose or the kill switch stops collection and queued replay
*   **And** a content capability or installed SDK supplies no authority

---

### US-83.4 — Crash diagnostics are minimised at the source

#### Scenario: Seeded credentials, content, child data, screenshots and breadcrumbs never leave the process (BP-CRASH-EVENT-AC-001 / BP-CRASH-EVENT-001)
*   **Given** the production artifact with seeded canaries in credentials, content, child data, screenshots and breadcrumbs
*   **And** a deliberate backend exception
*   **When** a crash diagnostic is produced
*   **Then** canaries are absent or masked at the source
*   **And** only class, stack, route template, release SHA and opaque ids remain
*   **And** environment and provider routing, opt control, deletion and the kill switch work in that artifact

#### Scenario: Withdrawing consent with queued crash events stops replay under the crash inventory (BP-BLUEPRINT-0455-R02-AC-001 / BP-CRASH-EVENT-001)
*   **Given** a device with queued crash events
*   **And** consent withdrawn
*   **When** replay is attempted
*   **Then** queued crash events are dropped
*   **And** replay obeys the crash inventory, retention and kill switch

#### Scenario: Crash and replay canaries for grade, health, fingerprint and source maps are denied (BP-BLUEPRINT-0456-R02-AC-001 / BP-CRASH-EVENT-001)
*   **Given** grade, health, device-fingerprint and source-map canaries in a crash payload
*   **When** collection runs and consent is withdrawn
*   **Then** collection denies each canary
*   **And** known withdrawal stops queued replay immediately

---

### US-83.5 — Consent is specific, versioned, authorised and withdrawable

#### Scenario: Grant for an exact purpose then change or withdraw before queued processing (BP-BLUEPRINT-0434-CONSENT-AC-001 / BP-BLUEPRINT-0434-CONSENT-001)
*   **Given** a valid grant by the authorised subject or representative for one exact purpose
*   **And** queued processing under it
*   **When** the purpose or authority changes, or the grant is withdrawn, before the queue runs
*   **Then** only the original valid scope is admitted
*   **And** withdrawn processing stops at the declared boundary
*   **And** independently authorised lawful exceptions stay explicit

---

### US-83.6 — "Anonymized" is earned by disclosure analysis

#### Scenario: Linkage and adjacent-cohort differencing cannot re-identify a learner (BP-BLUEPRINT-0434-DISCLOSURE-AC-001 / BP-BLUEPRINT-0434-DISCLOSURE-001)
*   **Given** a reviewed synthetic disclosure fixture
*   **And** repeated adjacent-cohort queries
*   **When** linkage and differencing are attempted
*   **Then** identifiable output is suppressed, denied, or relabelled and restricted
*   **And** the approved non-identifying projection succeeds under the exact configured rule
*   **And** the "anonymized" label requires the reviewed analysis

---

### US-83.7 — Open or reconcile one identity-opaque rights case

#### Scenario: Duplicate, impostor, guardian, cross-tenant and inaccessible-channel requests resolve to one opaque case (BP-RIGHTS-INTAKE-AC-001 / BP-PRIVACY-RIGHTS-001)
*   **Given** duplicate and impostor requests, a guardian or agent request, a cross-tenant subject, an inaccessible channel and a deadline-clock edge
*   **When** intake runs for each
*   **Then** exactly one case identity results
*   **And** responses are indistinguishable for existing and absent subjects
*   **And** no subject existence is exposed
*   **And** the clock starts from the policy-defined origin

---

### US-83.8 — Decide and fulfil an access or portability request without over-disclosure

#### Scenario: Access request returns the source inventory, third-party redaction and a stable export (BP-RIGHTS-ACCESS-AC-001 / BP-PRIVACY-RIGHTS-001)
*   **Given** an authorised access or portability request with third-party data, a partial provider copy and a backup copy
*   **When** the request is decided and fulfilled
*   **Then** the source inventory is enumerated
*   **And** third-party data is redacted
*   **And** the export is stable and securely delivered
*   **And** partial provider and backup state is reported
*   **And** lawful denial and appeal remain available without over-disclosure

#### Scenario: Access fulfilment meets the export contract without over-disclosure (BP-RIGHTS-ACCESS-AC-001 / BP-RIGHTS-ACCESS-001)
*   **Given** an access request under `BP-RIGHTS-ACCESS-001` with a lawful denial of one third-party element
*   **When** fulfilment is prepared and delivered
*   **Then** delivery is secure and bounded
*   **And** the lawful denial is recorded with appeal
*   **And** output contains only the subject's data

#### Scenario: Unrelated guardian is denied; verified subject with a legal hold gets a copy-by-copy receipt (access) (BP-BLUEPRINT-0434-R02-AC-001 / BP-RIGHTS-ACCESS-001)
*   **Given** a rights request from an unrelated guardian
*   **And** the same request from the verified subject whose record is under a legal hold
*   **When** each request is decided
*   **Then** the guardian is denied without revealing the subject
*   **And** the subject receives a copy-by-copy receipt of completed copies and lawful restrictions

---

### US-83.9 — Correct records through append-only domain corrections

#### Scenario: Correction with disputed evidence appends and never overwrites provenance (BP-RIGHTS-CORRECT-AC-001 / BP-PRIVACY-RIGHTS-001)
*   **Given** a correction request with disputed evidence, third-party impact and a provider copy that fails to update
*   **When** the correction is decided and fulfilled
*   **Then** a linked superseding fact is appended
*   **And** history stays immutable
*   **And** provider and cache propagation and the partial failure are visible
*   **And** notice and appeal are available

#### Scenario: Correction decision never silently overwrites provenance (BP-RIGHTS-CORRECT-AC-001 / BP-RIGHTS-CORRECT-001)
*   **Given** a correction request under `BP-RIGHTS-CORRECT-001` with immutable history and a propagation failure
*   **When** the decision is made and fulfilled
*   **Then** correction uses the domain transition
*   **And** provenance and prior version stay attributable
*   **And** notice and appeal are issued

#### Scenario: Unrelated guardian is denied; verified subject with a legal hold gets a receipt (correction) (BP-BLUEPRINT-0434-R03-AC-001 / BP-RIGHTS-CORRECT-001)
*   **Given** an unrelated guardian and the verified subject, the latter with a legal hold
*   **When** each submits a correction request
*   **Then** the guardian is denied
*   **And** the subject receives a copy-by-copy completed or lawful-restriction receipt

#### Scenario: Payment or published-grade correction plus generic deletion appends a link and keeps lawful history (BP-BLUEPRINT-0489-R01-AC-001 / BP-RIGHTS-CORRECT-001)
*   **Given** a payment and a published grade needing correction
*   **And** a generic deletion request for the same record
*   **When** both are processed
*   **Then** a linked correction fact is appended for each
*   **And** lawful copies and holds are reconciled
*   **And** no immutable history is overwritten or deleted by the generic request

---

### US-83.10 — Apply and lift a processing restriction by purpose and data class

#### Scenario: Restriction stops dependent processing at the effective boundary (BP-RIGHTS-RESTRICT-AC-001 / BP-PRIVACY-RIGHTS-001)
*   **Given** an approved restriction by purpose and data class
*   **And** a dependent job and a provider
*   **When** the restriction takes effect, then is lifted
*   **Then** dependent processing stops at the boundary
*   **And** safety, legal-hold and reconciliation exceptions are named and least-privilege
*   **And** lifting restores only the lifted purpose

#### Scenario: Restriction dependent jobs and providers stop at the boundary with explicit exceptions (BP-RIGHTS-RESTRICT-AC-001 / BP-RIGHTS-RESTRICT-001)
*   **Given** an approved restriction under `BP-RIGHTS-RESTRICT-001` and dependent jobs and providers
*   **When** the restriction is applied and lifted
*   **Then** dependent processing stops at the effective boundary
*   **And** exceptions are explicit and least-privilege

#### Scenario: Unrelated guardian is denied; verified subject with a legal hold gets a receipt (restriction) (BP-BLUEPRINT-0434-R04-AC-001 / BP-RIGHTS-RESTRICT-001)
*   **Given** an unrelated guardian and the verified subject with a legal hold
*   **When** each submits a restriction or objection request
*   **Then** the guardian is denied
*   **And** the subject receives a copy-by-copy completed or lawful-restriction receipt

---

### US-83.11 — Execute an approved erasure or minimisation plan across the whole inventory

#### Scenario: Erasure plan stays open until every work item is complete or lawfully excepted (BP-RIGHTS-ERASE-AC-001 / BP-PRIVACY-RIGHTS-001)
*   **Given** an approved erasure plan covering database, Auth, storage, search, caches, devices, providers, backups and tombstones
*   **And** a legal-hold conflict, an immutable correction and a failing provider copy
*   **When** the plan executes with retries
*   **Then** legal-hold facts are excepted with their basis
*   **And** the failed provider item and backup age-out stay visible
*   **And** the case is not closed until every work item is complete or excepted
*   **And** retry is idempotent

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPB-SECURITY-PRIVACY-TELEMETRY.json`. The graph write-path set is closed: D3 and D4 anchors are cases to be added to the nearest declared spec file, and a new source file outside the declared paths needs a graph amendment rather than an ad hoc file. State: `trace` = requirement-trace specification case; `new` = case to be authored in the declared file. No anchor reuses an existing test: a reused test must already prove its full AC at the right surface, and the nearby existing tests prove only adjacent behaviour, so they are listed below the table as regression guards, never as AC evidence.

| Scenario | Task | Requirement | AC | Executable anchor | State |
|----------|------|-------------|----|-------------------|-------|
| Disabled, withdrawn, minor, sensitive, offline, retry, outage and deleted cases emit no disallowed event | D1 | `BP-ANALYTICS-EVENT-001` | `BP-ANALYTICS-EVENT-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Operational counters approval does not enable analytics collection | D1 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0433-R02-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Consent withdrawal with queued analytics events follows the distinct inventory and kill switch | D1 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0455-R01-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Grade, health, device-fingerprint and source-map canaries are denied at collection | D1 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0456-R01-AC-001` | `SPEC-CASE requirement-trace` | trace |
| LMS activity is denied without an exact event inventory and lawful purpose | D1 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0668-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Grant for an exact purpose then change or withdraw before queued processing | D1 | `BP-BLUEPRINT-0434-CONSENT-001` | `BP-BLUEPRINT-0434-CONSENT-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Linkage and adjacent-cohort differencing cannot re-identify a learner | D1 | `BP-BLUEPRINT-0434-DISCLOSURE-001` | `BP-BLUEPRINT-0434-DISCLOSURE-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Seeded credentials, content, child data, screenshots and breadcrumbs never leave the process | D1 | `BP-CRASH-EVENT-001` | `BP-CRASH-EVENT-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Operational counters approval does not enable crash payloads or replay | D1 | `BP-CRASH-EVENT-001` | `BP-BLUEPRINT-0433-R03-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Withdrawing consent with queued crash events stops replay under the crash inventory | D1 | `BP-CRASH-EVENT-001` | `BP-BLUEPRINT-0455-R02-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Crash and replay canaries for grade, health, fingerprint and source maps are denied | D1 | `BP-CRASH-EVENT-001` | `BP-BLUEPRINT-0456-R02-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Exact-artifact semantic test with PII, secret and cardinality mutation proves the signal | D1 | `BP-OPS-TELEMETRY-001` | `BP-OPS-SIGNAL-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Operational counters approved alone leave crash and replay inventories off | D1 | `BP-OPS-TELEMETRY-001` | `BP-BLUEPRINT-0433-R01-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Duplicate, impostor, guardian, cross-tenant and inaccessible-channel requests resolve to one opaque case | D1 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-INTAKE-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Access request returns the source inventory, third-party redaction and a stable export | D1 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-ACCESS-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Correction with disputed evidence appends and never overwrites provenance | D1 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-CORRECT-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Restriction stops dependent processing at the effective boundary | D1 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-RESTRICT-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Erasure plan stays open until every work item is complete or lawfully excepted | D1 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-ERASE-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Access fulfilment meets the export contract without over-disclosure | D1 | `BP-RIGHTS-ACCESS-001` | `BP-RIGHTS-ACCESS-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Unrelated guardian is denied; verified subject with a legal hold gets a copy-by-copy receipt (access) | D1 | `BP-RIGHTS-ACCESS-001` | `BP-BLUEPRINT-0434-R02-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Correction decision never silently overwrites provenance | D1 | `BP-RIGHTS-CORRECT-001` | `BP-RIGHTS-CORRECT-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Unrelated guardian is denied; verified subject with a legal hold gets a receipt (correction) | D1 | `BP-RIGHTS-CORRECT-001` | `BP-BLUEPRINT-0434-R03-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Payment or published-grade correction plus generic deletion appends a link and keeps lawful history | D1 | `BP-RIGHTS-CORRECT-001` | `BP-BLUEPRINT-0489-R01-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Restriction dependent jobs and providers stop at the boundary with explicit exceptions | D1 | `BP-RIGHTS-RESTRICT-001` | `BP-RIGHTS-RESTRICT-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Unrelated guardian is denied; verified subject with a legal hold gets a receipt (restriction) | D1 | `BP-RIGHTS-RESTRICT-001` | `BP-BLUEPRINT-0434-R04-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Disabled, withdrawn, minor, sensitive, offline, retry, outage and deleted cases emit no disallowed event | D2 | `BP-ANALYTICS-EVENT-001` | `BP-ANALYTICS-EVENT-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-ANALYTICS-EVENT-AC-001 Disabled, withdrawn, minor, sensitive, offline, retry, outage and deleted cases emit no disallowed event` | new |
| Operational counters approval does not enable analytics collection | D2 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0433-R02-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-BLUEPRINT-0433-R02-AC-001 Operational counters approval does not enable analytics collection` | new |
| Consent withdrawal with queued analytics events follows the distinct inventory and kill switch | D2 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0455-R01-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-BLUEPRINT-0455-R01-AC-001 Consent withdrawal with queued analytics events follows the distinct inventory and kill switch` | new |
| Grade, health, device-fingerprint and source-map canaries are denied at collection | D2 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0456-R01-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-BLUEPRINT-0456-R01-AC-001 Grade, health, device-fingerprint and source-map canaries are denied at collection` | new |
| LMS activity is denied without an exact event inventory and lawful purpose | D2 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0668-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-BLUEPRINT-0668-AC-001 LMS activity is denied without an exact event inventory and lawful purpose` | new |
| Grant for an exact purpose then change or withdraw before queued processing | D2 | `BP-BLUEPRINT-0434-CONSENT-001` | `BP-BLUEPRINT-0434-CONSENT-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-BLUEPRINT-0434-CONSENT-AC-001 Grant for an exact purpose then change or withdraw before queued processing` | new |
| Linkage and adjacent-cohort differencing cannot re-identify a learner | D2 | `BP-BLUEPRINT-0434-DISCLOSURE-001` | `BP-BLUEPRINT-0434-DISCLOSURE-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-BLUEPRINT-0434-DISCLOSURE-AC-001 Linkage and adjacent-cohort differencing cannot re-identify a learner` | new |
| Seeded credentials, content, child data, screenshots and breadcrumbs never leave the process | D2 | `BP-CRASH-EVENT-001` | `BP-CRASH-EVENT-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-CRASH-EVENT-AC-001 Seeded credentials, content, child data, screenshots and breadcrumbs never leave the process` | new |
| Operational counters approval does not enable crash payloads or replay | D2 | `BP-CRASH-EVENT-001` | `BP-BLUEPRINT-0433-R03-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-BLUEPRINT-0433-R03-AC-001 Operational counters approval does not enable crash payloads or replay` | new |
| Withdrawing consent with queued crash events stops replay under the crash inventory | D2 | `BP-CRASH-EVENT-001` | `BP-BLUEPRINT-0455-R02-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-BLUEPRINT-0455-R02-AC-001 Withdrawing consent with queued crash events stops replay under the crash inventory` | new |
| Crash and replay canaries for grade, health, fingerprint and source maps are denied | D2 | `BP-CRASH-EVENT-001` | `BP-BLUEPRINT-0456-R02-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-BLUEPRINT-0456-R02-AC-001 Crash and replay canaries for grade, health, fingerprint and source maps are denied` | new |
| Exact-artifact semantic test with PII, secret and cardinality mutation proves the signal | D2 | `BP-OPS-TELEMETRY-001` | `BP-OPS-SIGNAL-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-OPS-SIGNAL-AC-001 Exact-artifact semantic test with PII, secret and cardinality mutation proves the signal` | new |
| Operational counters approved alone leave crash and replay inventories off | D2 | `BP-OPS-TELEMETRY-001` | `BP-BLUEPRINT-0433-R01-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-BLUEPRINT-0433-R01-AC-001 Operational counters approved alone leave crash and replay inventories off` | new |
| Duplicate, impostor, guardian, cross-tenant and inaccessible-channel requests resolve to one opaque case | D2 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-INTAKE-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-RIGHTS-INTAKE-AC-001 Duplicate, impostor, guardian, cross-tenant and inaccessible-channel requests resolve to one opaque case` | new |
| Access request returns the source inventory, third-party redaction and a stable export | D2 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-ACCESS-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-RIGHTS-ACCESS-AC-001 Access request returns the source inventory, third-party redaction and a stable export` | new |
| Correction with disputed evidence appends and never overwrites provenance | D2 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-CORRECT-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-RIGHTS-CORRECT-AC-001 Correction with disputed evidence appends and never overwrites provenance` | new |
| Restriction stops dependent processing at the effective boundary | D2 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-RESTRICT-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-RIGHTS-RESTRICT-AC-001 Restriction stops dependent processing at the effective boundary` | new |
| Erasure plan stays open until every work item is complete or lawfully excepted | D2 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-ERASE-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-RIGHTS-ERASE-AC-001 Erasure plan stays open until every work item is complete or lawfully excepted` | new |
| Access fulfilment meets the export contract without over-disclosure | D2 | `BP-RIGHTS-ACCESS-001` | `BP-RIGHTS-ACCESS-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-RIGHTS-ACCESS-AC-001 Access fulfilment meets the export contract without over-disclosure` | new |
| Unrelated guardian is denied; verified subject with a legal hold gets a copy-by-copy receipt (access) | D2 | `BP-RIGHTS-ACCESS-001` | `BP-BLUEPRINT-0434-R02-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-BLUEPRINT-0434-R02-AC-001 Unrelated guardian is denied; verified subject with a legal hold gets a copy-by-copy receipt (access)` | new |
| Correction decision never silently overwrites provenance | D2 | `BP-RIGHTS-CORRECT-001` | `BP-RIGHTS-CORRECT-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-RIGHTS-CORRECT-AC-001 Correction decision never silently overwrites provenance` | new |
| Unrelated guardian is denied; verified subject with a legal hold gets a receipt (correction) | D2 | `BP-RIGHTS-CORRECT-001` | `BP-BLUEPRINT-0434-R03-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-BLUEPRINT-0434-R03-AC-001 Unrelated guardian is denied; verified subject with a legal hold gets a receipt (correction)` | new |
| Payment or published-grade correction plus generic deletion appends a link and keeps lawful history | D2 | `BP-RIGHTS-CORRECT-001` | `BP-BLUEPRINT-0489-R01-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-BLUEPRINT-0489-R01-AC-001 Payment or published-grade correction plus generic deletion appends a link and keeps lawful history` | new |
| Restriction dependent jobs and providers stop at the boundary with explicit exceptions | D2 | `BP-RIGHTS-RESTRICT-001` | `BP-RIGHTS-RESTRICT-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-RIGHTS-RESTRICT-AC-001 Restriction dependent jobs and providers stop at the boundary with explicit exceptions` | new |
| Unrelated guardian is denied; verified subject with a legal hold gets a receipt (restriction) | D2 | `BP-RIGHTS-RESTRICT-001` | `BP-BLUEPRINT-0434-R04-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-policy-helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY policy BP-BLUEPRINT-0434-R04-AC-001 Unrelated guardian is denied; verified subject with a legal hold gets a receipt (restriction)` | new |
| Disabled, withdrawn, minor, sensitive, offline, retry, outage and deleted cases emit no disallowed event | D3 | `BP-ANALYTICS-EVENT-001` | `BP-ANALYTICS-EVENT-AC-001` | `JEST-CASE backend/src/analytics/stats.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-ANALYTICS-EVENT-AC-001 Disabled, withdrawn, minor, sensitive, offline, retry, outage and deleted cases emit no disallowed event` | new |
| Operational counters approval does not enable analytics collection | D3 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0433-R02-AC-001` | `JEST-CASE backend/src/analytics/stats.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-BLUEPRINT-0433-R02-AC-001 Operational counters approval does not enable analytics collection` | new |
| Consent withdrawal with queued analytics events follows the distinct inventory and kill switch | D3 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0455-R01-AC-001` | `JEST-CASE backend/src/analytics/stats.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-BLUEPRINT-0455-R01-AC-001 Consent withdrawal with queued analytics events follows the distinct inventory and kill switch` | new |
| Grade, health, device-fingerprint and source-map canaries are denied at collection | D3 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0456-R01-AC-001` | `JEST-CASE backend/src/analytics/stats.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-BLUEPRINT-0456-R01-AC-001 Grade, health, device-fingerprint and source-map canaries are denied at collection` | new |
| LMS activity is denied without an exact event inventory and lawful purpose | D3 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0668-AC-001` | `JEST-CASE backend/src/analytics/stats.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-BLUEPRINT-0668-AC-001 LMS activity is denied without an exact event inventory and lawful purpose` | new |
| Grant for an exact purpose then change or withdraw before queued processing | D3 | `BP-BLUEPRINT-0434-CONSENT-001` | `BP-BLUEPRINT-0434-CONSENT-AC-001` | `JEST-CASE backend/src/consents/consents.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-BLUEPRINT-0434-CONSENT-AC-001 Grant for an exact purpose then change or withdraw before queued processing` | new |
| Linkage and adjacent-cohort differencing cannot re-identify a learner | D3 | `BP-BLUEPRINT-0434-DISCLOSURE-001` | `BP-BLUEPRINT-0434-DISCLOSURE-AC-001` | `JEST-CASE backend/src/analytics/grade-distribution.helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-BLUEPRINT-0434-DISCLOSURE-AC-001 Linkage and adjacent-cohort differencing cannot re-identify a learner` | new |
| Seeded credentials, content, child data, screenshots and breadcrumbs never leave the process | D3 | `BP-CRASH-EVENT-001` | `BP-CRASH-EVENT-AC-001` | `JEST-CASE backend/src/analytics/analytics-failure-propagation.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-CRASH-EVENT-AC-001 Seeded credentials, content, child data, screenshots and breadcrumbs never leave the process` | new |
| Operational counters approval does not enable crash payloads or replay | D3 | `BP-CRASH-EVENT-001` | `BP-BLUEPRINT-0433-R03-AC-001` | `JEST-CASE backend/src/analytics/analytics-failure-propagation.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-BLUEPRINT-0433-R03-AC-001 Operational counters approval does not enable crash payloads or replay` | new |
| Withdrawing consent with queued crash events stops replay under the crash inventory | D3 | `BP-CRASH-EVENT-001` | `BP-BLUEPRINT-0455-R02-AC-001` | `JEST-CASE backend/src/analytics/analytics-failure-propagation.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-BLUEPRINT-0455-R02-AC-001 Withdrawing consent with queued crash events stops replay under the crash inventory` | new |
| Crash and replay canaries for grade, health, fingerprint and source maps are denied | D3 | `BP-CRASH-EVENT-001` | `BP-BLUEPRINT-0456-R02-AC-001` | `JEST-CASE backend/src/analytics/analytics-failure-propagation.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-BLUEPRINT-0456-R02-AC-001 Crash and replay canaries for grade, health, fingerprint and source maps are denied` | new |
| Exact-artifact semantic test with PII, secret and cardinality mutation proves the signal | D3 | `BP-OPS-TELEMETRY-001` | `BP-OPS-SIGNAL-AC-001` | `JEST-CASE backend/src/analytics/analytics.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-OPS-SIGNAL-AC-001 Exact-artifact semantic test with PII, secret and cardinality mutation proves the signal` | new |
| Operational counters approved alone leave crash and replay inventories off | D3 | `BP-OPS-TELEMETRY-001` | `BP-BLUEPRINT-0433-R01-AC-001` | `JEST-CASE backend/src/analytics/analytics.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-BLUEPRINT-0433-R01-AC-001 Operational counters approved alone leave crash and replay inventories off` | new |
| Duplicate, impostor, guardian, cross-tenant and inaccessible-channel requests resolve to one opaque case | D3 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-INTAKE-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-erasure-subject.guard.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-RIGHTS-INTAKE-AC-001 Duplicate, impostor, guardian, cross-tenant and inaccessible-channel requests resolve to one opaque case` | new |
| Access request returns the source inventory, third-party redaction and a stable export | D3 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-ACCESS-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-subject-organization.guard.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-RIGHTS-ACCESS-AC-001 Access request returns the source inventory, third-party redaction and a stable export` | new |
| Correction with disputed evidence appends and never overwrites provenance | D3 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-CORRECT-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-consents.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-RIGHTS-CORRECT-AC-001 Correction with disputed evidence appends and never overwrites provenance` | new |
| Restriction stops dependent processing at the effective boundary | D3 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-RESTRICT-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-erasure.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-RIGHTS-RESTRICT-AC-001 Restriction stops dependent processing at the effective boundary` | new |
| Erasure plan stays open until every work item is complete or lawfully excepted | D3 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-ERASE-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-erasure.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-RIGHTS-ERASE-AC-001 Erasure plan stays open until every work item is complete or lawfully excepted` | new |
| Access fulfilment meets the export contract without over-disclosure | D3 | `BP-RIGHTS-ACCESS-001` | `BP-RIGHTS-ACCESS-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-complete-read.helper.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-RIGHTS-ACCESS-AC-001 Access fulfilment meets the export contract without over-disclosure` | new |
| Unrelated guardian is denied; verified subject with a legal hold gets a copy-by-copy receipt (access) | D3 | `BP-RIGHTS-ACCESS-001` | `BP-BLUEPRINT-0434-R02-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-data.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-BLUEPRINT-0434-R02-AC-001 Unrelated guardian is denied; verified subject with a legal hold gets a copy-by-copy receipt (access)` | new |
| Correction decision never silently overwrites provenance | D3 | `BP-RIGHTS-CORRECT-001` | `BP-RIGHTS-CORRECT-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-consents.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-RIGHTS-CORRECT-AC-001 Correction decision never silently overwrites provenance` | new |
| Unrelated guardian is denied; verified subject with a legal hold gets a receipt (correction) | D3 | `BP-RIGHTS-CORRECT-001` | `BP-BLUEPRINT-0434-R03-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-consents.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-BLUEPRINT-0434-R03-AC-001 Unrelated guardian is denied; verified subject with a legal hold gets a receipt (correction)` | new |
| Payment or published-grade correction plus generic deletion appends a link and keeps lawful history | D3 | `BP-RIGHTS-CORRECT-001` | `BP-BLUEPRINT-0489-R01-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-consents.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-BLUEPRINT-0489-R01-AC-001 Payment or published-grade correction plus generic deletion appends a link and keeps lawful history` | new |
| Restriction dependent jobs and providers stop at the boundary with explicit exceptions | D3 | `BP-RIGHTS-RESTRICT-001` | `BP-RIGHTS-RESTRICT-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-erasure.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-RIGHTS-RESTRICT-AC-001 Restriction dependent jobs and providers stop at the boundary with explicit exceptions` | new |
| Unrelated guardian is denied; verified subject with a legal hold gets a receipt (restriction) | D3 | `BP-RIGHTS-RESTRICT-001` | `BP-BLUEPRINT-0434-R04-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-erasure.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY domain BP-BLUEPRINT-0434-R04-AC-001 Unrelated guardian is denied; verified subject with a legal hold gets a receipt (restriction)` | new |
| Disabled, withdrawn, minor, sensitive, offline, retry, outage and deleted cases emit no disallowed event | D4 | `BP-ANALYTICS-EVENT-001` | `BP-ANALYTICS-EVENT-AC-001` | `JEST-CASE backend/src/analytics/analytics-metrics.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-ANALYTICS-EVENT-AC-001 Disabled, withdrawn, minor, sensitive, offline, retry, outage and deleted cases emit no disallowed event` | new |
| Operational counters approval does not enable analytics collection | D4 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0433-R02-AC-001` | `JEST-CASE backend/src/analytics/analytics-metrics.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-BLUEPRINT-0433-R02-AC-001 Operational counters approval does not enable analytics collection` | new |
| Consent withdrawal with queued analytics events follows the distinct inventory and kill switch | D4 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0455-R01-AC-001` | `JEST-CASE backend/src/analytics/analytics-metrics.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-BLUEPRINT-0455-R01-AC-001 Consent withdrawal with queued analytics events follows the distinct inventory and kill switch` | new |
| Grade, health, device-fingerprint and source-map canaries are denied at collection | D4 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0456-R01-AC-001` | `JEST-CASE backend/src/analytics/analytics-metrics.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-BLUEPRINT-0456-R01-AC-001 Grade, health, device-fingerprint and source-map canaries are denied at collection` | new |
| LMS activity is denied without an exact event inventory and lawful purpose | D4 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0668-AC-001` | `JEST-CASE backend/src/analytics/analytics-metrics.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-BLUEPRINT-0668-AC-001 LMS activity is denied without an exact event inventory and lawful purpose` | new |
| Grant for an exact purpose then change or withdraw before queued processing | D4 | `BP-BLUEPRINT-0434-CONSENT-001` | `BP-BLUEPRINT-0434-CONSENT-AC-001` | `JEST-CASE backend/src/consents/consents.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-BLUEPRINT-0434-CONSENT-AC-001 Grant for an exact purpose then change or withdraw before queued processing` | new |
| Linkage and adjacent-cohort differencing cannot re-identify a learner | D4 | `BP-BLUEPRINT-0434-DISCLOSURE-001` | `BP-BLUEPRINT-0434-DISCLOSURE-AC-001` | `JEST-CASE backend/src/analytics/report-datasets.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-BLUEPRINT-0434-DISCLOSURE-AC-001 Linkage and adjacent-cohort differencing cannot re-identify a learner` | new |
| Seeded credentials, content, child data, screenshots and breadcrumbs never leave the process | D4 | `BP-CRASH-EVENT-001` | `BP-CRASH-EVENT-AC-001` | `JEST-CASE backend/src/analytics/analytics-activity.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-CRASH-EVENT-AC-001 Seeded credentials, content, child data, screenshots and breadcrumbs never leave the process` | new |
| Operational counters approval does not enable crash payloads or replay | D4 | `BP-CRASH-EVENT-001` | `BP-BLUEPRINT-0433-R03-AC-001` | `JEST-CASE backend/src/analytics/analytics-activity.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-BLUEPRINT-0433-R03-AC-001 Operational counters approval does not enable crash payloads or replay` | new |
| Withdrawing consent with queued crash events stops replay under the crash inventory | D4 | `BP-CRASH-EVENT-001` | `BP-BLUEPRINT-0455-R02-AC-001` | `JEST-CASE backend/src/analytics/analytics-activity.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-BLUEPRINT-0455-R02-AC-001 Withdrawing consent with queued crash events stops replay under the crash inventory` | new |
| Crash and replay canaries for grade, health, fingerprint and source maps are denied | D4 | `BP-CRASH-EVENT-001` | `BP-BLUEPRINT-0456-R02-AC-001` | `JEST-CASE backend/src/analytics/analytics-activity.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-BLUEPRINT-0456-R02-AC-001 Crash and replay canaries for grade, health, fingerprint and source maps are denied` | new |
| Exact-artifact semantic test with PII, secret and cardinality mutation proves the signal | D4 | `BP-OPS-TELEMETRY-001` | `BP-OPS-SIGNAL-AC-001` | `JEST-CASE backend/src/analytics/analytics.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-OPS-SIGNAL-AC-001 Exact-artifact semantic test with PII, secret and cardinality mutation proves the signal` | new |
| Operational counters approved alone leave crash and replay inventories off | D4 | `BP-OPS-TELEMETRY-001` | `BP-BLUEPRINT-0433-R01-AC-001` | `JEST-CASE backend/src/analytics/analytics.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-BLUEPRINT-0433-R01-AC-001 Operational counters approved alone leave crash and replay inventories off` | new |
| Duplicate, impostor, guardian, cross-tenant and inaccessible-channel requests resolve to one opaque case | D4 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-INTAKE-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-me.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-RIGHTS-INTAKE-AC-001 Duplicate, impostor, guardian, cross-tenant and inaccessible-channel requests resolve to one opaque case` | new |
| Access request returns the source inventory, third-party redaction and a stable export | D4 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-ACCESS-AC-001` | `JEST-CASE backend/src/gdpr/gdpr.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-RIGHTS-ACCESS-AC-001 Access request returns the source inventory, third-party redaction and a stable export` | new |
| Correction with disputed evidence appends and never overwrites provenance | D4 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-CORRECT-AC-001` | `JEST-CASE backend/src/gdpr/gdpr.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-RIGHTS-CORRECT-AC-001 Correction with disputed evidence appends and never overwrites provenance` | new |
| Restriction stops dependent processing at the effective boundary | D4 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-RESTRICT-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-me.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-RIGHTS-RESTRICT-AC-001 Restriction stops dependent processing at the effective boundary` | new |
| Erasure plan stays open until every work item is complete or lawfully excepted | D4 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-ERASE-AC-001` | `JEST-CASE backend/src/gdpr/gdpr.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-RIGHTS-ERASE-AC-001 Erasure plan stays open until every work item is complete or lawfully excepted` | new |
| Access fulfilment meets the export contract without over-disclosure | D4 | `BP-RIGHTS-ACCESS-001` | `BP-RIGHTS-ACCESS-AC-001` | `JEST-CASE backend/src/gdpr/gdpr.service.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-RIGHTS-ACCESS-AC-001 Access fulfilment meets the export contract without over-disclosure` | new |
| Unrelated guardian is denied; verified subject with a legal hold gets a copy-by-copy receipt (access) | D4 | `BP-RIGHTS-ACCESS-001` | `BP-BLUEPRINT-0434-R02-AC-001` | `JEST-CASE backend/src/gdpr/gdpr.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-BLUEPRINT-0434-R02-AC-001 Unrelated guardian is denied; verified subject with a legal hold gets a copy-by-copy receipt (access)` | new |
| Correction decision never silently overwrites provenance | D4 | `BP-RIGHTS-CORRECT-001` | `BP-RIGHTS-CORRECT-AC-001` | `JEST-CASE backend/src/gdpr/gdpr.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-RIGHTS-CORRECT-AC-001 Correction decision never silently overwrites provenance` | new |
| Unrelated guardian is denied; verified subject with a legal hold gets a receipt (correction) | D4 | `BP-RIGHTS-CORRECT-001` | `BP-BLUEPRINT-0434-R03-AC-001` | `JEST-CASE backend/src/gdpr/gdpr.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-BLUEPRINT-0434-R03-AC-001 Unrelated guardian is denied; verified subject with a legal hold gets a receipt (correction)` | new |
| Payment or published-grade correction plus generic deletion appends a link and keeps lawful history | D4 | `BP-RIGHTS-CORRECT-001` | `BP-BLUEPRINT-0489-R01-AC-001` | `JEST-CASE backend/src/gdpr/gdpr.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-BLUEPRINT-0489-R01-AC-001 Payment or published-grade correction plus generic deletion appends a link and keeps lawful history` | new |
| Restriction dependent jobs and providers stop at the boundary with explicit exceptions | D4 | `BP-RIGHTS-RESTRICT-001` | `BP-RIGHTS-RESTRICT-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-me.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-RIGHTS-RESTRICT-AC-001 Restriction dependent jobs and providers stop at the boundary with explicit exceptions` | new |
| Unrelated guardian is denied; verified subject with a legal hold gets a receipt (restriction) | D4 | `BP-RIGHTS-RESTRICT-001` | `BP-BLUEPRINT-0434-R04-AC-001` | `JEST-CASE backend/src/gdpr/gdpr-me.controller.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY surface BP-BLUEPRINT-0434-R04-AC-001 Unrelated guardian is denied; verified subject with a legal hold gets a receipt (restriction)` | new |
| Disabled, withdrawn, minor, sensitive, offline, retry, outage and deleted cases emit no disallowed event | D5 | `BP-ANALYTICS-EVENT-001` | `BP-ANALYTICS-EVENT-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-ANALYTICS-EVENT-AC-001 Disabled, withdrawn, minor, sensitive, offline, retry, outage and deleted cases emit no disallowed event` | new |
| Operational counters approval does not enable analytics collection | D5 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0433-R02-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-BLUEPRINT-0433-R02-AC-001 Operational counters approval does not enable analytics collection` | new |
| Consent withdrawal with queued analytics events follows the distinct inventory and kill switch | D5 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0455-R01-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-BLUEPRINT-0455-R01-AC-001 Consent withdrawal with queued analytics events follows the distinct inventory and kill switch` | new |
| Grade, health, device-fingerprint and source-map canaries are denied at collection | D5 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0456-R01-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-BLUEPRINT-0456-R01-AC-001 Grade, health, device-fingerprint and source-map canaries are denied at collection` | new |
| LMS activity is denied without an exact event inventory and lawful purpose | D5 | `BP-ANALYTICS-EVENT-001` | `BP-BLUEPRINT-0668-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-BLUEPRINT-0668-AC-001 LMS activity is denied without an exact event inventory and lawful purpose` | new |
| Grant for an exact purpose then change or withdraw before queued processing | D5 | `BP-BLUEPRINT-0434-CONSENT-001` | `BP-BLUEPRINT-0434-CONSENT-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-BLUEPRINT-0434-CONSENT-AC-001 Grant for an exact purpose then change or withdraw before queued processing` | new |
| Linkage and adjacent-cohort differencing cannot re-identify a learner | D5 | `BP-BLUEPRINT-0434-DISCLOSURE-001` | `BP-BLUEPRINT-0434-DISCLOSURE-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-BLUEPRINT-0434-DISCLOSURE-AC-001 Linkage and adjacent-cohort differencing cannot re-identify a learner` | new |
| Seeded credentials, content, child data, screenshots and breadcrumbs never leave the process | D5 | `BP-CRASH-EVENT-001` | `BP-CRASH-EVENT-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-CRASH-EVENT-AC-001 Seeded credentials, content, child data, screenshots and breadcrumbs never leave the process` | new |
| Operational counters approval does not enable crash payloads or replay | D5 | `BP-CRASH-EVENT-001` | `BP-BLUEPRINT-0433-R03-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-BLUEPRINT-0433-R03-AC-001 Operational counters approval does not enable crash payloads or replay` | new |
| Withdrawing consent with queued crash events stops replay under the crash inventory | D5 | `BP-CRASH-EVENT-001` | `BP-BLUEPRINT-0455-R02-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-BLUEPRINT-0455-R02-AC-001 Withdrawing consent with queued crash events stops replay under the crash inventory` | new |
| Crash and replay canaries for grade, health, fingerprint and source maps are denied | D5 | `BP-CRASH-EVENT-001` | `BP-BLUEPRINT-0456-R02-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-BLUEPRINT-0456-R02-AC-001 Crash and replay canaries for grade, health, fingerprint and source maps are denied` | new |
| Exact-artifact semantic test with PII, secret and cardinality mutation proves the signal | D5 | `BP-OPS-TELEMETRY-001` | `BP-OPS-SIGNAL-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-OPS-SIGNAL-AC-001 Exact-artifact semantic test with PII, secret and cardinality mutation proves the signal` | new |
| Operational counters approved alone leave crash and replay inventories off | D5 | `BP-OPS-TELEMETRY-001` | `BP-BLUEPRINT-0433-R01-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-BLUEPRINT-0433-R01-AC-001 Operational counters approved alone leave crash and replay inventories off` | new |
| Duplicate, impostor, guardian, cross-tenant and inaccessible-channel requests resolve to one opaque case | D5 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-INTAKE-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-RIGHTS-INTAKE-AC-001 Duplicate, impostor, guardian, cross-tenant and inaccessible-channel requests resolve to one opaque case` | new |
| Access request returns the source inventory, third-party redaction and a stable export | D5 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-ACCESS-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-RIGHTS-ACCESS-AC-001 Access request returns the source inventory, third-party redaction and a stable export` | new |
| Correction with disputed evidence appends and never overwrites provenance | D5 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-CORRECT-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-RIGHTS-CORRECT-AC-001 Correction with disputed evidence appends and never overwrites provenance` | new |
| Restriction stops dependent processing at the effective boundary | D5 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-RESTRICT-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-RIGHTS-RESTRICT-AC-001 Restriction stops dependent processing at the effective boundary` | new |
| Erasure plan stays open until every work item is complete or lawfully excepted | D5 | `BP-PRIVACY-RIGHTS-001` | `BP-RIGHTS-ERASE-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-RIGHTS-ERASE-AC-001 Erasure plan stays open until every work item is complete or lawfully excepted` | new |
| Access fulfilment meets the export contract without over-disclosure | D5 | `BP-RIGHTS-ACCESS-001` | `BP-RIGHTS-ACCESS-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-RIGHTS-ACCESS-AC-001 Access fulfilment meets the export contract without over-disclosure` | new |
| Unrelated guardian is denied; verified subject with a legal hold gets a copy-by-copy receipt (access) | D5 | `BP-RIGHTS-ACCESS-001` | `BP-BLUEPRINT-0434-R02-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-BLUEPRINT-0434-R02-AC-001 Unrelated guardian is denied; verified subject with a legal hold gets a copy-by-copy receipt (access)` | new |
| Correction decision never silently overwrites provenance | D5 | `BP-RIGHTS-CORRECT-001` | `BP-RIGHTS-CORRECT-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-RIGHTS-CORRECT-AC-001 Correction decision never silently overwrites provenance` | new |
| Unrelated guardian is denied; verified subject with a legal hold gets a receipt (correction) | D5 | `BP-RIGHTS-CORRECT-001` | `BP-BLUEPRINT-0434-R03-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-BLUEPRINT-0434-R03-AC-001 Unrelated guardian is denied; verified subject with a legal hold gets a receipt (correction)` | new |
| Payment or published-grade correction plus generic deletion appends a link and keeps lawful history | D5 | `BP-RIGHTS-CORRECT-001` | `BP-BLUEPRINT-0489-R01-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-BLUEPRINT-0489-R01-AC-001 Payment or published-grade correction plus generic deletion appends a link and keeps lawful history` | new |
| Restriction dependent jobs and providers stop at the boundary with explicit exceptions | D5 | `BP-RIGHTS-RESTRICT-001` | `BP-RIGHTS-RESTRICT-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-RIGHTS-RESTRICT-AC-001 Restriction dependent jobs and providers stop at the boundary with explicit exceptions` | new |
| Unrelated guardian is denied; verified subject with a legal hold gets a receipt (restriction) | D5 | `BP-RIGHTS-RESTRICT-001` | `BP-BLUEPRINT-0434-R04-AC-001` | `JEST-CASE backend/src/common/graph-security-privacy-telemetry-acceptance.spec.ts::BPB-SECURITY-PRIVACY-TELEMETRY acceptance BP-BLUEPRINT-0434-R04-AC-001 Unrelated guardian is denied; verified subject with a legal hold gets a receipt (restriction)` | new |

**Adjacent existing tests (regression guards that must stay green; not anchors, because none proves its full AC):**

- D3 `BP-BLUEPRINT-0434-CONSENT-AC-001`: `JEST-CASE backend/src/consents/consents.service.spec.ts::ConsentsService checkConsent preserves a successful no-row result as an authoritative opt-out`
- D3 `BP-RIGHTS-INTAKE-AC-001`: `JEST-CASE backend/src/gdpr/gdpr-erasure-subject.guard.spec.ts::assertErasureSubjectInTenant refuses with 404, not 403, so user ids cannot be probed`
- D3 `BP-RIGHTS-ACCESS-AC-001`: `JEST-CASE backend/src/gdpr/gdpr-subject-organization.guard.spec.ts::GDPR arbitrary-subject organization authority blocks cross-school export before any PII materialization`
- D3 `BP-RIGHTS-ERASE-AC-001`: `JEST-CASE backend/src/gdpr/gdpr-erasure.service.spec.ts::GdprErasureService reports the anonymized student count in the audit event so a partial erasure is visible`
- D3 `BP-RIGHTS-ACCESS-AC-001`: `JEST-CASE backend/src/gdpr/gdpr-complete-read.helper.spec.ts::readCompleteGdprRows INV-TRUTH-006 shares one fail-closed budget across GDPR categories`
- D4 `BP-BLUEPRINT-0434-CONSENT-AC-001`: `JEST-CASE backend/src/consents/consents.controller.spec.ts::ConsentsController grants and revokes within authenticated tenant context`
- D4 `BP-RIGHTS-INTAKE-AC-001`: `JEST-CASE backend/src/gdpr/gdpr-me.controller.spec.ts::GdprMeController (audit #39 — subject-initiated rights) requestMyDataExport derives userId from the JWT (never from the body)`
- D4 `BP-RIGHTS-ACCESS-AC-001`: `JEST-CASE backend/src/gdpr/gdpr.service.spec.ts::GdprService requestDataExport INV-TRUTH-004 exhausts every export category before reporting completion`
- D4 `BP-RIGHTS-ERASE-AC-001`: `JEST-CASE backend/src/gdpr/gdpr.service.spec.ts::GdprService requestDataErasure — atomic transaction (R4-10) does NOT log "completed" and surfaces the error when a mid-flow PII write fails (rollback)`
- D4 `BP-RIGHTS-ACCESS-AC-001`: `JEST-CASE backend/src/gdpr/gdpr.service.spec.ts::GdprService requestDataExport INV-TRUTH-004 does not cap identity rows before export fan-out`

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 83 (BPB-SECURITY-PRIVACY-TELEMETRY) from @features/feature-83-security-privacy-telemetry.md on branch `feature/83-security-privacy-telemetry` (start from current `dev`; short-lived feature branch; PR to `dev` only).

Read first: CLAUDE.md, docs/architecture/MASTERPIECE_WORKFLOW.md, docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (clauses cited above), docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md and this file's Release Status section.

Layer order (graph packages): D1 specification trace -> D2 pure policy helper + its spec -> D3 backend operations, DTOs (class-validator), Swagger, migrations, generated-contract refresh -> D4 portal / native surfaces and controller contract tests -> D5 acceptance spec that exercises every scenario end to end.
Map every Gherkin scenario to its anchors in the Test Coverage Map and the machine-readable twin features/anchors/BPB-SECURITY-PRIVACY-TELEMETRY.json; every anchor must exist under exactly that file and full name. Write each test first, watch it fail, then implement.
Edit only the files declared in the task write_paths. Never hand-edit generated files or supabase/config.toml. Route all business data through NestJS; predicate tenant, school and resource scope explicitly on every Prisma query (service_role bypasses RLS). Keep god-file caps (services 200 lines, controllers 150).
Verification: check `docker info`, then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; run `bash scripts/ci-local-gates.sh`; prove each new guard with a mutation (revert, fail, restore, pass).
If routes, payloads, schema or product rules change, update the OpenAPI export, docs/architecture references and the living reference in the same PR.
Complete the Definition of Done. Do not implement behaviour that is not in this spec; where this spec says OPEN, stop at the decision id and ask the owner.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-SECURITY-PRIVACY-TELEMETRY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-SECURITY-PRIVACY-TELEMETRY`: `backend/src/analytics/security-privacy-telemetry.controller.ts`, `backend/src/analytics/security-privacy-telemetry.helper.ts`, `backend/src/analytics/dto/security-privacy-telemetry.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` for D2/D4/D5, `CANONICAL-MULTISURFACE-V1` for D3)
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated through the pinned scripts (`cd backend && npm run swagger:export`), whole diff reviewed
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school leaf, wrong resource, stale role rank, revoked grant)
- [ ] UX states + accessibility verified (loading, empty, error, denied, conflict, offline/online-only); docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated; no claim beyond the Release Status section
- [ ] `POST /analytics/onboarding/events` persists nothing and returns the disabled response while `BP-ANALYTICS-EVENT-001` is disabled, proved by a test that fails if the writer runs without an approved inventory and consent
- [ ] the PENDING global-criterion cells of `BP-OPS-TELEMETRY-001` (001-006, 008, 009) and `BP-CRASH-EVENT-001` (005, 006) are each resolved to APPLIES with evidence or `N/A:<receipt>` before PROFILE-R1 (BP-GLOBAL-AC-013)

---

## Out of Scope

- Incident handling, recovery rehearsal and the device-risk rule (feature 81).
- Principal authority, session custody and step-up ceremonies (feature 82).
- The export artifact mechanics, transcripts and cohort exports (`BPB-API-COHORT-EXPORT` and the export lanes); this feature only requires that rights exports meet `BP-EXPORT-001`.
- File upload, scan and storage custody (`BP-FILE-*`, disabled in release 1).
- Browser-side Sentry, PostHog, LogRocket, Datadog or Bugsnag initialisation (deleted by LB-26 Option A; re-entry needs a new decision).
- Parent or learner rights self-service screens (no guardian or learner logins in FIRST_SCHOOL_PORTAL_V1).
- School reporting analytics (attendance, risk, predictive, report cards) beyond the disclosure and cohort-suppression rule; those belong to the academic and attendance lanes (see feature 86 for attendance-based engagement inference).
- Counsel-owned legal matrix values: retention periods, clocks, recipients and content.

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 |
|------|----------------------------------|
| `BP-OPS-SIGNAL-001` (via `BP-OPS-TELEMETRY-001`) | **List A row 46, proposed ENABLED**: redacted operational signals for each enabled journey (LB-26, OWNER-OPS-001). |
| `BP-CRASH-EVENT-001` | List B: backend error diagnostics with scrubbing enabled only after the production-artifact canary test passes; browser diagnostics off. |
| `BP-ANALYTICS-EVENT-001`, session replay | List C: disabled. No transmission; keys unset. |
| `BP-PRIVACY-RIGHTS-001`, `BP-RIGHTS-*` | Control prerequisite plus list B rows: manual handling through the school as controller if counsel accepts; product rows disabled. |
| `BP-BLUEPRINT-0434-CONSENT-001`, `BP-BLUEPRINT-0434-DISCLOSURE-001` | `FULL_SCOPE_PROPOSAL_UNAPPROVED` control prerequisites outside the pilot subset: no row enabled and no consent flows in a staff-only profile; their rules still bind any future collection. |
| Waiting on owners | LB-08 counsel matrix and rights/incident contact (by 2026-12-04), LB-26 approval at PROFILE-R1, addendum cells after 2026-11-13. |
| Post-launch | Rights case model enablement, consent UI, product analytics, any browser diagnostics. |

Allowed claim: none beyond "specified".

**Global-criterion applicability (BP-GLOBAL-AC-013).** Register cells read on 2026-10-09 from `PRODUCT_REQUIREMENT_REGISTER.csv`: `BP-ANALYTICS-EVENT-001`, `BP-CRASH-EVENT-001`, `BP-RIGHTS-ACCESS-001`, `BP-RIGHTS-CORRECT-001`, `BP-RIGHTS-RESTRICT-001` (PILOT_TEMPLATE_UNAPPROVED): PENDING cells BP-GLOBAL-AC-005, 006; `BP-BLUEPRINT-0434-CONSENT-001`, `BP-BLUEPRINT-0434-DISCLOSURE-001` (FULL_SCOPE_PROPOSAL_UNAPPROVED): PENDING cells BP-GLOBAL-AC-001, 002, 003, 004, 005, 006, 007, 008, 009, 010, 011, 012; `BP-OPS-TELEMETRY-001`, `BP-PRIVACY-RIGHTS-001` (PILOT_TEMPLATE_UNAPPROVED): PENDING cells BP-GLOBAL-AC-001, 002, 003, 004, 005, 006, 008, 009. A `PENDING` cell blocks activation of its row in any profile. Before a profile may enable a row of this feature, every PENDING cell of that row MUST be resolved to `APPLIES` with the evidence named in this spec or to `N/A:<decision-receipt-ref>` (for example an RG-* receipt group of OWNER_DECISIONS_2026-10-07, effective only once TRUST-R2 has landed); a bare `N/A`, a family-level inheritance or an omitted cell is not acceptable. This spec does not resolve any cell; the register changes only through the governed rebind.

**Activation blockers from the register (generated).** 9 of the 9 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

**Guiding question:** if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answer below is conditional on the owner actions named in Release Status; nothing here may be called FIXED-NOT-LIVE without a named owner action.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**
- Nine requirements and twenty-five ac_map entries were mapped from `PRODUCT_SPEC.md`; BLUEPRINT.md spans 3455, 3472, 3676, 3684, 3956, 5400 and 6558 are `ACCEPTED`; LB-26 and LB-08-RIGHTS-INCIDENT were read for the release posture; the live portal and backend telemetry code was read and the gaps listed in the API and Rollout sections are observed facts, not assumptions.
- The mapping of repeated AC texts (0433, 0455, 0456, 0434-R02 to R04) to their owning requirement keeps each in its own scenario so no requirement is satisfied only by a sibling's test.
- Honest limit: LB-26 and LB-08 outcomes are decided under delegation and not counsel-approved; legal values remain blank.

**Falsifiers - evidence that would prove this specification wrong:**
- The production-artifact canary test finds a seeded value in a diagnostic: the minimisation claim is false and the DSN must stay unset.
- Counsel requires product-enforced rights workflows or a retention that conflicts with backup age-out: the manual path is not acceptable.
- Server evidence cannot explain browser-only failures in the observation window: browser diagnostics (LB-26 option B) would need a new decision.
- A disclosure probe re-identifies a learner from approved projections: suppression thresholds are insufficient.
- A rights case closes while a store still holds the subject: the work-item inventory is incomplete.

### 2. Implementation conformance

Traceability chain (requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement and AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|
| `BP-OPS-TELEMETRY-001` / `BP-OPS-SIGNAL-AC-001`, `0433-R01-AC-001` | LB-26, OWNER-OPS-001 | signal definitions; analytics service and controller specs | semantic test with PII, secret and cardinality mutations | `signal_missing{signal}` | Fix pipeline; runbook per signal |
| `BP-ANALYTICS-EVENT-001` / five ACs | LB-26 (disabled), BP-LEGAL-001 | onboarding event route gate; D2 `eventAllowed` | state matrix with canaries | `analytics_events_denied_total{reason}` | Kill switch; purge queue |
| `BP-CRASH-EVENT-001` / four ACs | LB-26 (canary-gated) | backend diagnostics scrubber (outside write paths: amendment needed) | production-artifact canary test | `crash_events_scrubbed_total` | Unset DSN |
| `BP-BLUEPRINT-0434-CONSENT-001`, `-DISCLOSURE-001` | LB-08, INV-TRUTH-008 | `consents/**`; report datasets; D2 functions | withdrawal and differencing cases | `consent_denied_total` | Revoke; suppress; relabel |
| `BP-PRIVACY-RIGHTS-001`, `BP-RIGHTS-ACCESS-001`, `-CORRECT-001`, `-RESTRICT-001` / ten ACs | LB-08-RIGHTS-INCIDENT, J-C21 | `gdpr/**`; deferred case model | indistinguishability, receipt and immutable-hash cases | `rights_cases_open`, `rights_work_items_failed` | Manual runbook; retry work items; appeal |

**Detect:** missing-signal alerts, canary failures in CI and on the production artifact, rights work items failing past budget, and cases past a decision point.

**Contain:** remove the provider key and redeploy; disable the rights row in the manifest; withdraw consent (data, immediate); restrict processing by purpose.

**Reverse:** Vercel rollback; telemetry removal is roll-forward safe; rights operations append links and never overwrite, so reversal is another appended fact.

A disabled profile row, release guard or kill switch contains current risk but is not conformance evidence for the code behind it: dormant admitted code stays in audit scope until independently verified, removed from the artifact or placed out of scope by an authorised disposition (current-impact versus activation reachability).

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | 125 anchors exist; onboarding event gated; initializers deleted; D2 helper in code. |
| VERIFIED | Canonical backend battery and portal Vitest green; canary test passes on the production artifact; mutation proofs recorded. |
| CODE-CONVERGED | Zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H. |
| RELEASE-READY | LB-26 recorded at PROFILE-R1, CSP pruned, counsel matrix filled for the manual rights path, sub-processor list reviewed. |
| PRODUCTION-COMPLETE | For the proposed-ENABLED (draft, unapproved) row 46 (`BP-OPS-SIGNAL-001`) and the backend crash diagnostics of `BP-CRASH-EVENT-001`: deployed artifact, the four-week observation window of OWNER-OPS-001 (solo on-call in school hours, paper dual-running) completed with every required signal present (no missing-signal alert left unresolved), zero canary findings, zero unowned rights requests, and a restore rehearsal plus one tabletop incident exercise recorded before go-live. All other rows of this feature are not production-complete in FIRST_SCHOOL_PORTAL_V1 (disabled or manual). |

**Owned follow-ups:**
- Owner and counsel: LB-08 matrix, rights/incident contact (by 2026-12-04), addendum cells after 2026-11-13.
- Engineering: amendment for the backend diagnostics scrubber path if message-text scrubbing is chosen over leaving the DSN unset.
- Post-launch: enable the rights case model, consent UI and any analytics only by new decisions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
