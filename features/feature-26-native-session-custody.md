# Feature: Native Session Custody and Durable Cross-Cutting Controls

**Feature ID:** 26
**BrightPath feature:** BPA-NATIVE-SESSION-CUSTODY
**Branch pattern:** `feature/26-native-session-custody`
**Status:** Draft
**Created:** 2026-10-09
**Input:** One platform-backed authority holds native provider credentials with no reusable access token or duplicate durable copy, and the durability controls that every session, event, file and effect depends on (atomic audit, one identifier taxonomy, scoped isolation, cursor catch-up, push as a wake hint, capability-bounded file transfer, legal and operational gating) are specified once and proved so that no later feature can lose, duplicate, leak or over-claim.
**Graph tasks:** PRODUCT-D1-BPA-NATIVE-SESSION-CUSTODY (spec) · PRODUCT-D2..D5-BPA-NATIVE-SESSION-CUSTODY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-35](feature-35-surface-contracts.md) `PRODUCT-D3-BPA-SURFACE-CONTRACTS` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 35. Functional context (informative, not graph edges): [BPA-SURFACE-CONTRACTS](feature-35-surface-contracts.md) (surface and generated-client contract); [BPA-WEB-NATIVE-CREDENTIALS](feature-42-web-native-credentials.md) (web BFF and native credential ceremonies); [BPA-DURABLE-PROCESS](feature-15-durable-process.md) (durable jobs, outbox, file capability custody); [BPA-TENANT-ISOLATION](feature-37-tenant-isolation.md) (scope predicates); [BPB-SECURITY-PRINCIPAL-THREAT](feature-82-security-principal-threat.md) and [BPB-SECURITY-KEYS-SUPPLY-CHAIN](feature-80-security-keys-supply-chain.md) (native local authentication and transport trust, pending ADRs)
**Related:** BP-NATIVE-PROVIDER-CUSTODY-001, BP-AUDIT-ATOMICITY-001, BP-BLUEPRINT-0011-001, BP-EVENT-FEED-READ-001, BP-PUSH-WAKE-001, BP-FILE-TRANSFER-001, BP-FILE-REVOCATION-BOUNDARY-001, BP-IDENTIFIER-CONTRACT-001, BP-LEGAL-001, BP-OPS-READINESS-001 (60 acceptance entries incl. BP-GATE-AC-001 under two requirements); ADR-002, ADR-003, ADR-005, ADR-007; owner decisions OWNER-IDENTITY-001, OWNER-FILE-001, OWNER-API-001, OWNER-OPS-001, LB-08, LB-26, LB-28; CLAUDE.md rules 3, 5, 6, 8 and the recurring correctness invariants

---

## User Stories

### US-26.1: Native provider credentials have one protected authority and no reusable access token at rest
**As a** native app user and security reviewer  
**I want** the app to keep provider credentials in one platform-backed secure adapter, exposing them only to the authenticated NestJS transport, with no reusable access token persisted  
**So that** a lost, rooted or inspected phone yields no reusable credential, and if the chosen SDK cannot satisfy this the native release stays disabled

**Priority:** P1  
**Independent test:** After login, refresh, restart and background work, inspect platform storage on a test device: only the approved at-rest representation exists, no reusable access token is persisted and no duplicate copy exists in preferences, logs or the Drift database.  
**Acceptance scenarios:** see ### US-26.1 under Acceptance Criteria

### US-26.2: Audit and business state commit atomically; irreversible effects keep a durable pre-attempt fact
**As a** school administrator and auditor  
**I want** every protected reversible mutation to commit with its audit/outbox fact or roll back with a typed unavailable outcome, and every irreversible provider request to have a durable pre-attempt fact  
**So that** no business change exists without its audit record, no crash orphans a job, and an external effect is reconciled rather than relabeled

**Priority:** P1  
**Independent test:** Inject audit/outbox failure at each boundary of a reversible mutation (rolls back), then after provider initiation (new effects stop; reconciliation records the outcome); kill a worker before and after a provider effect (acceptance survives, lease/CAS prevents duplicate claim).  
**Acceptance scenarios:** see ### US-26.2 under Acceptance Criteria

### US-26.3: One identifier taxonomy makes every retry the same intent
**As a** client developer and operator  
**I want** catalogue operation, intent, request, idempotency key and server-issued effect identifiers to have one meaning each  
**So that** retrying under new request ids returns the same declared effect set, malformed bindings fail closed and status finds every node by the authorized intent

**Priority:** P1  
**Independent test:** Swap/reuse/omit each identifier, retry one intent under distinct request ids, reuse a key under a changed digest/scope/type, submit a caller-selected effect id and lose the response after an effect: each malformed binding fails closed and each retry reproduces the exact declared set.  
**Acceptance scenarios:** see ### US-26.3 under Acceptance Criteria

### US-26.4: Scoped backend data stays isolated despite the service-role RLS bypass
**As a** tenant owner  
**I want** every read, count and write to carry its tenant, school and resource predicate  
**So that** removing one predicate is detected by two-tenant sibling-school fixtures and an unclassified global query refuses

**Priority:** P1  
**Independent test:** Remove the tenant, school and resource predicate separately from a read, a count and a write; the two-tenant sibling fixture detects disclosure or effect in each case; an unclassified global query refuses.  
**Acceptance scenarios:** see ### US-26.4 under Acceptance Criteria

### US-26.5: Events are caught up from a durable scoped cursor; push is only a wake hint
**As a** native app user  
**I want** to catch up on authorized events through one opaque scoped cursor and to receive minimum-content push only as a wake hint  
**So that** a lost, late, duplicate or wrong-device push never loses business truth, leaks metadata or counts as read

**Priority:** P1  
**Independent test:** Publish on instance A, poll on B after a restart and past retention (event or explicit full resync); revoke mid-poll (denied at the next boundary); deliver duplicate, reordered, missing and wrong-device push (payload never treated as truth; catch-up still works).  
**Acceptance scenarios:** see ### US-26.5 under Acceptance Criteria

### US-26.6: File bytes move only through the exact one-purpose capability; revocation boundaries are stated honestly
**As a** user uploading or reading a file and compliance reviewer  
**I want** bytes to move only to or from the capability or proxy selected by the reservation or read decision, and revocation to stop at its declared boundary  
**So that** no client chooses paths or keeps authority-bearing URLs, no scan failure becomes usable, and nobody claims bytes already delivered were recalled

**Priority:** P2  
**Independent test:** Swap object/caller/scope, interrupt and restart a transfer, replay an expired capability, revoke a proxy stream mid-way: access never widens, only a non-authorizing checkpoint persists, the proxy stops at its next declared boundary, delivered bytes are not claimed recalled.  
**Acceptance scenarios:** see ### US-26.6 under Acceptance Criteria

### US-26.7: No capability activates without lawful, jurisdiction-specific evidence
**As a** owner, counsel and release steward  
**I want** legal, privacy, residency and provider evidence to be named per jurisdiction and data class before the dependent capability is enabled  
**So that** a generic law name, a guessed deadline, an advertised region or a sample constant never stands in for compliance, and unrelated safe capabilities keep working

**Priority:** P1  
**Independent test:** Present a capability whose legal/provider/operations evidence is missing, expired, sandbox-only or contradictory: it cannot enable or start new effects, unrelated capabilities and the reconciliation path still work.  
**Acceptance scenarios:** see ### US-26.7 under Acceptance Criteria

### US-26.8: Operational readiness is proved on the exact artifact, not inferred from green components
**As a** release owner and on-call engineer  
**I want** readiness to require journeys, SLOs, alerts, restore, rollback and an observation window for the exact deployed artifact  
**So that** a local green build, a successful backup job or a sandbox payment never becomes a release-ready or production-complete claim

**Priority:** P1  
**Independent test:** Present an artifact without signing/domain/provider/legal/activation receipts (rejected as release-ready); restore an exact backup and run authorized reads/writes (pass only on application recovery); inject queue delay and provider outage (bounded redacted alert).  
**Acceptance scenarios:** see ### US-26.8 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-AUDIT-ATOMICITY-001): For a protected reversible mutation whose audit is required, the business transition and the minimum append-only audit/outbox fact MUST commit in the same authoritative database transaction; inability to retain the fact MUST roll back the transition with a typed unavailable outcome.
- **FR-002** (BP-AUDIT-ATOMICITY-001): A sensitive read or export that policy requires to be audited MUST fail before disclosure if its durable authorization/disclosure receipt cannot be retained.
- **FR-003** (BP-AUDIT-ATOMICITY-001): Before an irreversible provider request the reservation/attempt fact MUST be durable; after initiation, audit failure MUST NOT undo or relabel the external world: new effects stop while least-privileged reconciliation records the eventual outcome. Routine read/denial audit classes are explicit profile policy, never silently assumed atomic.
- **FR-004** (BP-AUDIT-ATOMICITY-001): Jobs and outbox rows MUST be recoverable: after a crash between business transition and job insert there is atomic rollback or exactly one recoverable job; after a worker dies another instance claims only the expired generation, revalidates authority and reconciles the same effect, and a stale worker completion cannot win compare-and-set.
- **FR-005** (BP-BLUEPRINT-0011-001): Scoped backend data MUST remain isolated despite service-role RLS bypass: every tenant, school or resource-scoped read, count and write MUST explicitly predicate every applicable scope; removing any one predicate MUST be detectable by two-tenant sibling-school fixtures.
- **FR-006** (BP-BLUEPRINT-0011-001): An unclassified global query MUST refuse; global, public, provisioning and cross-tenant control-plane operations need a closed catalogue class, independent authorization and server-derived scope.
- **FR-007** (BP-EVENT-FEED-READ-001): Authorized minimal durable events MUST be caught up through one opaque scoped cursor that survives instance restarts; a cursor from another scope or a tampered cursor MUST be denied without leaking counts or metadata. A caller with no role label in the tenant MUST be admitted to the feed only by a current teacher grant (a live grant of the teacher role carrying `BP-ATTENDANCE-CAPTURE-001` or `BP-GRADE-DRAFT-001`), re-read on every poll. That caller receives the hints addressed to them (notification, message, conversation), each revalidated against the current recipient or participant row, and attendance hints only for classes of the granted schools that they are assigned to; a grade hint MUST NOT be delivered on this path (no grant-admitted read of the legacy grade exists), an impersonated request is refused, and the role-label admission is unchanged. A caller holding any recognised role label is served by the role rows alone, even when they also hold a teacher grant. Every feed answer MUST state its paging mode, `LIVE_KEYSET`. PROVISIONAL (ledger BM-242, supervisor ruling 2026-12-23, owner confirms before main): the catalogue row of the feed cites a pending requirement id of its own that is on no release list, so a release-restricted runtime refuses the feed as not enabled.
- **FR-008** (BP-EVENT-FEED-READ-001): Beyond retention, the response MUST be an authorized event or an explicit full resync; a duplicate, order gap or crash before checkpoint MUST NOT lose business truth.
- **FR-009** (BP-EVENT-FEED-READ-001): Revocation of authority or of a resource relationship MUST deny at the next protected boundary regardless of token expiry or cached authorization, and a retained payload MUST NOT supply past authority.
- **FR-010** (BP-FILE-REVOCATION-BOUNDARY-001): A direct bearer capability is bounded by its expiry and supported provider-side invalidation and cannot continuously recheck BrightPath authority after issuance; a NestJS-controlled proxy MUST revalidate principal, relationship, scope, purpose, object and profile generation before first byte and at every profile-bounded request, range or chunk boundary and stop before the next boundary on mismatch.
- **FR-011** (BP-FILE-REVOCATION-BOUNDARY-001): The profile MUST declare the maximum byte/time exposure per boundary; neither route can recall bytes already delivered, buffered or in flight, and product copy, audit, rights handling and incident procedures MUST state this irreversible boundary without claiming immediate revocation.
- **FR-012** (BP-FILE-TRANSFER-001): Bytes MUST be transferred only to or from the exact one-purpose capability or proxy selected by the reservation or read decision; a client MUST NOT choose or persist bucket paths or signed capabilities, and business metadata and client queues MUST NOT retain an authority-bearing URL.
- **FR-013** (BP-FILE-TRANSFER-001): Object, caller or scope swap, byte/range mismatch, interruption, process restart, capability replay or expiry and provider loss MUST NOT widen access or imply confirmation; only a non-authorizing reference/checkpoint persists and capability reacquisition under current authority obeys `BP-FILE-CAPABILITY-CUSTODY-001`.
- **FR-014** (BP-FILE-TRANSFER-001): Exact bytes MUST confirm only to quarantine; a failed scan MUST never become usable; usable files require a new attachment authorization; RESERVED-to-USABLE and QUARANTINED-to-attached shortcuts MUST NOT exist; a single PUT success MUST NOT imply resumability, which needs fresh-process acknowledged-offset recovery and one confirmed immutable object.
- **FR-015** (BP-FILE-TRANSFER-001): An abandoned reservation or rejected upload MUST enter its declared cleanup; active references or legal hold MUST deny purge; duplicate workers and lost provider responses MUST reconcile the same exact object without false purge or deletion of another object.
- **FR-016** (BP-IDENTIFIER-CONTRACT-001): Every published contract and durable record MUST use the identifier taxonomy without aliases: `catalogue_operation_id` identifies the immutable allowlisted type; `intent_id` one logical mutation; `request_id` one transport attempt; `idempotency_key` is validated against catalogue type + intent + actor/principal and tenant/resource scope + canonical semantic digest; the server alone assigns every `effect_id`.
- **FR-017** (BP-IDENTIFIER-CONTRACT-001): Each catalogue node MUST declare effect cardinality `NONE`, `ZERO_OR_ONE` or a finite profile-bounded per-item/effect graph with stable node identities; for one accepted intent every retry MUST return or reconcile the same server-issued effect set and MUST NOT add an undeclared node; at-most-one is guaranteed only where declared `ZERO_OR_ONE`, including atomic attendance commit and payment initiation.
- **FR-018** (BP-IDENTIFIER-CONTRACT-001): Reads without a mutation intent MUST carry `catalogue_operation_id` and `request_id` and MUST NOT invent intent, key or effect ids; each malformed binding MUST fail closed and reuse under a changed digest, scope or type MUST conflict, including after a lost response.
- **FR-019** (BP-LEGAL-001): A versioned jurisdiction and data-class matrix MUST name lawful purpose, controller/processor roles, consent or other basis, minimum fields, residency/transfer, access/export/correction/objection/erasure handling, retention, legal hold, backup treatment, incident deadlines, approver and effective date; no example number of days is a default policy.
- **FR-020** (BP-LEGAL-001): Missing, expired, contradictory, sandbox-only, unhealthy or unverified provider/legal/operations evidence MUST prevent the dependent capability from enabling or initiating new effects while leaving unrelated safe capabilities and the least-privileged reconciliation/containment path available; revoked or compromised credentials, stale authority, provider/account mismatch, configuration drift and failed audit-receipt retention have the same result.
- **FR-021** (BP-LEGAL-001): A generic law name, guessed breach deadline, advertised provider region or consent/domain wildcard MUST NOT prove compliance or residency; a data_region change without deployment/provider migration MUST NOT change any residency claim; sample leave, tax, age or notice constants MUST NOT be used without an effective employer/country/contract rule; protected or proxy fields MUST be absent from intake and reviewer packets without field-specific authority.
- **FR-022** (BP-NATIVE-PROVIDER-CUSTODY-001): Native credentials MUST have one protected authority: one native session authority owns provider credential custody through one platform-backed secure adapter and exposes credentials only to the authenticated NestJS transport, with no duplicate durable copies (no second token store, preference, log, Drift row or backup path).
- **FR-023** (BP-NATIVE-PROVIDER-CUSTODY-001): For the proposed refresh-only design, inspection of platform storage after login, refresh, restart and background work MUST show no reusable access token persisted; if the selected SDK cannot satisfy this, native activation MUST remain disabled. The exact safe at-rest representation is a pending threat-model/ADR decision and the native release profile stays disabled until it is approved and proved.
- **FR-024** (BP-OPS-READINESS-001): Each release profile MUST define critical journeys, SLOs, capacity, dashboards, actionable alerts, redaction, ownership, RTO/RPO, staging/canary procedure, abort thresholds, rollback/forward recovery and an observation window for the exact artifact.
- **FR-025** (BP-OPS-READINESS-001): A local green artifact without signing/domain/provider/legal/activation receipts MUST NOT be labelled release-ready or production-complete; a component test MUST NOT claim user success; a configured hostname alone MUST NOT pass TLS/ownership checks; no production correctness path may depend on a single instance, process memory, Render or Docker hosting.
- **FR-026** (BP-OPS-READINESS-001): Restore MUST be proved by restoring an exact backup and running authorized application reads/writes and bounded counts and comparing schema/OpenAPI/both projections (provider job success alone fails); queue delay, provider outage and restore corruption MUST raise alerts with bounded redacted fields; response headers (no-store, CSP, CORS, HSTS assumptions) MUST be verified on target paths through Vercel.
- **FR-027** (BP-PUSH-WAKE-001): A native push MUST carry minimum content (no learner or message content) and serve only as a wake hint for an enabled event class; a payload MUST NEVER be rendered as truth and the app MUST always perform authoritative catch-up.
- **FR-028** (BP-PUSH-WAKE-001): A wrong, stale or reused device token (another tenant or environment) MUST receive no wake event; logout and provider invalid-token feedback MUST remove the binding.
- **FR-029** (BP-PUSH-WAKE-001): Provider accepted, push wake and authenticated read MUST be three different states; callback reordering MUST NOT skip eligibility or invent acknowledgement; duplicate, out-of-order or missing push and provider outage MUST NOT skip catch-up.

### Global acceptance contract (register cells, `BP-GLOBAL-AC-001`..`013`)

PRODUCT_SPEC section 6 makes each `BP-GLOBAL-AC-0NN` cell of `PRODUCT_REQUIREMENT_REGISTER.csv` binding per requirement: `APPLIES` (A) creates an evidence obligation that this feature MUST discharge for that requirement, and `PENDING` (P) blocks approval and activation of the named profile until a competent decision settles applicability. This file asserts no `N/A`; a bare "where applicable" is not traceability (`BP-GLOBAL-AC-013`). Cells are copied from the register and MUST be re-copied if the register changes through a governed rebind.

| Requirement | Kind | Profile | 001 | 002 | 003 | 004 | 005 | 006 | 007 | 008 | 009 | 010 | 011 | 012 | 013 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BP-AUDIT-ATOMICITY-001` | control | `PILOT_TEMPLATE_UNAPPROVED` | P | P | P | P | P | P | A | P | P | A | A | A | A |
| `BP-BLUEPRINT-0011-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EVENT-FEED-READ-001` | atomic | `PILOT_TEMPLATE_UNAPPROVED` | A | A | A | A | P | A | A | A | A | A | A | A | A |
| `BP-FILE-REVOCATION-BOUNDARY-001` | control | `PILOT_TEMPLATE_UNAPPROVED` | A | A | A | A | P | P | A | P | P | A | A | A | A |
| `BP-FILE-TRANSFER-001` | atomic | `PILOT_TEMPLATE_UNAPPROVED` | A | A | A | A | P | P | A | A | A | A | A | A | A |
| `BP-IDENTIFIER-CONTRACT-001` | control | `PILOT_TEMPLATE_UNAPPROVED` | P | P | P | P | P | P | A | P | P | A | A | A | A |
| `BP-LEGAL-001` | control | `PILOT_TEMPLATE_UNAPPROVED` | P | P | P | P | P | P | A | P | P | A | A | A | A |
| `BP-NATIVE-PROVIDER-CUSTODY-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-OPS-READINESS-001` | control | `PILOT_TEMPLATE_UNAPPROVED` | P | P | P | P | P | P | A | P | P | A | A | A | A |
| `BP-PUSH-WAKE-001` | atomic | `PILOT_TEMPLATE_UNAPPROVED` | A | A | A | A | P | P | A | A | A | A | A | A | A |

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
| `BP-AUDIT-ATOMICITY-001`, `BP-IDENTIFIER-CONTRACT-001`, `BP-LEGAL-001`, `BP-OPS-READINESS-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |
| `BP-BLUEPRINT-0011-001`, `BP-NATIVE-PROVIDER-CUSTODY-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-EVENT-FEED-READ-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 006..013 | 005 |
| `BP-FILE-REVOCATION-BOUNDARY-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007, 010..013 | 005..006, 008..009 |
| `BP-FILE-TRANSFER-001`, `BP-PUSH-WAKE-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |

---

## Assumptions

- The graph binds this package to ten requirements and 60 acceptance entries (BP-GATE-AC-001 is bound to both BP-LEGAL-001 and BP-OPS-READINESS-001 and appears once per binding in the coverage map). Despite its name, only `BP-NATIVE-PROVIDER-CUSTODY-001` (one entry) is about native credentials; the other nine are cross-cutting durability and gating controls that native sessions, events and files depend on. They are proved here once.
- FIRST_SCHOOL_PORTAL_V1 is a portal-only profile: native apps are not part of it, `BP-EVENT-FEED-READ-001`, `BP-PUSH-WAKE-001` and `BP-FILE-TRANSFER-001` are disabled (list C / list B), and the native local-auth, transport-trust and distribution controls are N/A candidates. `BP-AUDIT-WRITE-001` (list A row 44) depends on `BP-AUDIT-ATOMICITY-001`, and `BP-LEGAL-001`, `BP-OPS-READINESS-001` and `BP-IDENTIFIER-CONTRACT-001` are control prerequisites that govern the enabled online operations; `BP-BLUEPRINT-0011-001` is a full-scope control that this package nevertheless proves because every enabled operation depends on it.
- The exact safe at-rest representation of a native provider session is a pending threat-model/ADR decision (CLAUDE.md rule 3); the native release profile stays disabled until it is approved and proved on device. This feature specifies the acceptance and does not choose the representation.
- The web session boundary is the ADR-005 BFF (opaque HttpOnly cookie, CSRF, no provider token in browser JavaScript); web credentials are owned by BPA-WEB-NATIVE-CREDENTIALS and are not redefined here.
- Backend hosting is Vercel serverless (ADR-002) and cross-instance events use durable storage, not process-local streams (ADR-003); no production correctness path may rely on a single instance.
- Legal and provider facts (matrix, residency, retention, deadlines) come only from owner/counsel decisions (LB-08); no number of days or region is asserted here.
- Catalogue operation ids are assigned by LB-09; shared control proofs use the register ids until the catalogue exists.

## Edge Cases

- Credential refresh in a background isolate while the app is locked: the single native session authority serves it; no second isolate copy of a token.
- OS backup or device-to-device transfer: no credential material enters backups (platform exclusion), and a restore on a new device requires sign-in.
- SDK upgrade changes storage behavior: the storage-inspection test is a release gate; native stays disabled if it fails.
- Audit table unavailable during a reversible mutation: the mutation fails closed with a typed unavailable outcome; during an irreversible provider call it stops new effects and reconciles.
- Worker dies after the provider accepted but before recording: lease expiry, another instance claims only the expired generation, reconciles the same effect.
- Same `idempotency_key` reused with a different digest, scope or catalogue type: conflict, also after a lost response.
- A route alias or older client path carries the same intent: same result, not a duplicate-conflict error.
- Cursor from tenant A presented in tenant B, or after retention expiry, or tampered: denied without leaking counts, or explicit full resync.
- Push for a revoked principal or an old device token: no wake, binding removed; catch-up on the next legitimate foreground still works.
- Upload interrupted at 60 percent then the process restarts: only a non-authorizing checkpoint persists; a new capability is acquired under current authority; no resume claim unless acknowledged-offset recovery exists.
- A proxy stream is revoked mid-file: stops at the next declared boundary; the UI says delivered bytes cannot be recalled.
- Counsel has not confirmed a data class or region: the dependent capability stays disabled; unrelated capabilities and reconciliation remain.
- Backup job succeeds but restore yields corrupt data: readiness fails because application recovery, not backup success, is the test.

## Success Criteria

- **SC-001**: On a test device after login, refresh, restart and background work, 0 reusable access tokens and 0 duplicate credential copies exist in platform storage, preferences, logs or the Drift database; otherwise native activation remains disabled.
- **SC-002**: For each injected audit/outbox failure boundary, reversible state rolls back (0 business changes without an audit fact) and irreversible effects keep a durable pre-attempt fact with reconciliation (0 relabeled external effects).
- **SC-003**: Retrying one intent under N distinct `request_id` values returns the identical server-issued effect set in 100 percent of runs and 0 undeclared nodes appear.
- **SC-004**: Removing any single tenant, school or resource predicate from a read, count or write is detected by the sibling-school fixture in 100 percent of cases; an unclassified global query refuses.
- **SC-005**: Across multi-instance publication, restart, retention gap, revocation and crash-before-checkpoint, 0 business events are lost and 0 unauthorized cursor/count disclosures occur; push never renders as truth.
- **SC-006**: For each file-transfer and revocation case 0 access widenings occur and 0 UI strings claim recall of delivered bytes.
- **SC-007**: For a capability with missing/expired/contradictory/sandbox legal or provider evidence, 0 new effects start while unrelated capabilities and reconciliation remain available.
- **SC-008**: No artifact lacking signing, domain, provider, legal and activation receipts is labelled release-ready or production-complete.
- **SC-009**: All 60 acceptance entries bound to this feature (one Gherkin scenario per distinct AC id) have an executable anchor in each of the four implementation tasks D2-D5 and a `SPEC-CASE requirement-trace` row in D1; `features/anchors/BPA-NATIVE-SESSION-CUSTODY.json` and `check_specs.py` agree row for row.
- **SC-010**: No claim of enablement, availability or release-readiness is made by this feature; its Release Status section is the only statement of profile standing, and it is derived from `FIRST_SCHOOL_PORTAL_V1` and the owner decisions of 2026-10-07.

---

## Data Ownership & Isolation

Every control in this feature is an isolation or authority-preserving control; the table fixes the rules the other features rely on.

| Rule | Requirement |
|---|---|
| **Predicates** | Every tenant, school or resource-scoped operation carries tenant AND applicable school AND resource predicates (INV-TENANCY); backend Prisma uses `service_role` and bypasses RLS, so RLS can never repair an unscoped query. Global/public/provisioning/control-plane operations need a closed catalogue class, independent authorization and server-derived scope. |
| **Credentials** | Provider credentials are held by one native session authority; only the authenticated NestJS transport receives them; the NestJS principal binding is the authorization root, not the provider token. |
| **Event cursors** | A cursor is opaque, scoped to principal, tenant and resource set; scope swap or tamper is denied; counts are never disclosed across scope. |
| **Push** | A device token is bound to one principal, tenant and environment; logout/invalid-token removes the binding. |
| **Files** | Capabilities are one-purpose, object- and caller-bound, issued by NestJS reservation; clients never choose paths; Storage is reached only by the backend-issued capability and confirmed through NestJS. |
| **Audit** | Audit/outbox facts are tenant-scoped append-only, written atomically with the transition. |
| **Roles** | Role names create no authority (feature 30); platform operator holds no school-content capability. |
| **Evidence control plane** | Legal/ops evidence and release receipts are control-plane catalogue classes with independent review; no tenant can write them. |

---

## Key Entities

- **Native session authority**: single component owning provider credential custody and exposing credentials only to the authenticated transport.
- **At-rest representation** (pending ADR): the exact approved protected form of the session; includes what is NOT stored (no reusable access token).
- **Audit/outbox fact**: minimal append-only record committed with the business transition.
- **Durable job / lease generation**: claimable unit with generation and compare-and-set completion.
- **Identifiers**: `catalogue_operation_id`, `intent_id`, `request_id`, `idempotency_key`, server-issued `effect_id` set and reconciliation id.
- **Event and cursor**: minimal durable event, opaque scoped cursor, retention horizon and full-resync marker.
- **Wake hint**: minimum-content push bound to a device token.
- **File reservation / capability / proxy boundary / checkpoint**: one-purpose capability, declared boundary exposure, non-authorizing checkpoint.
- **Jurisdiction and data-class matrix**: versioned legal facts with approver and effective date.
- **Readiness evidence**: critical journeys, SLOs, alerts, restore proof, rollback rehearsal, observation window and receipts bound to the exact artifact.

---

## API Requirements

Controls expressed as target operation classes and platform contracts (paths proposed or current neighbours; `catalogue_operation_id` by LB-09). DTOs validated (class-validator), unknown fields rejected; lists paginate at most 100 per page; public/auth endpoints and callbacks rate limited.

| Operation / contract | Current neighbour / proposal | Authorization predicate | Notes |
|---|---|---|---|
| Native session exchange / refresh | `POST /auth/session/login`, native auth ceremony + principal binding via NestJS | provider proof + NestJS principal binding | Native direct provider Auth is allowed only for Flutter; never for business data |
| Session revoke / list | BFF session endpoints (web); native: proposed `GET /auth/sessions` and `POST /auth/sessions/{id}/revoke` on the shared NestJS principal-session model (credential intake stays surface-specific) | owner principal + tenant; revoking another principal's session needs the step-up capability of OWNER-IDENTITY-001 | Revocation effective at the next protected boundary; list returns device class and last-seen only, never a token or handle; cursor pagination <= 100 |
| Event feed read | current `GET /events?after=<cursor>` (`backend/src/events/events.controller.ts`, `EventFeedQueryDto`, `events.service.ts`, `event-feed-cursor.service.ts`, `event-feed-query.helper.ts`) - extend, do not add a second feed; the `/events` prefix is shared with school-calendar routes in `backend/src/misc/misc-events*.controller.ts`, so no new static `/events/<word>` route may be added without a route-collision test | principal + tenant + resource set; cursor authenticated and bound to tenant and principal | `200` page (<= 100 hints, each naming a resource to refetch). Current and target behaviour for a cursor behind the retention watermark, or a tampered, foreign-scope, future or malformed cursor: the same `200` body shape with `resync_required: true` and a fresh anchor cursor (`EventFeedResponseDto`), so the client performs an authoritative bounded resync; no count, scope hint or distinguishable error is returned. Any change to this wire contract is an OpenAPI-versioned change with both generated projections |
| Device token register / unregister | current `POST /notifications/device-token` (`notification-broadcast.controller.ts`, `@SkipRoles`) - migrate onto the bound contract; proposed unregister `DELETE /notifications/device-token/{binding_id}` | principal + tenant + environment | Registration is idempotent per (principal, tenant, environment, token digest); logout and provider invalid-token feedback unbind; the token is stored as provider-required only and never logged |
| Push wake send (internal) | queue/outbox worker | system actor re-validates authority | Minimum content only |
| File reserve / confirm / read | current `POST /files/upload-url` and `POST /files/confirm` (`backend/src/files/files.controller.ts`) are the neighbours to migrate; proposed `POST /files/reservations`, `.../confirm`, `GET /files/:id/capability` or proxy `GET /files/:id/content` (file custody owned by BPA-DURABLE-PROCESS) | reservation/read decision; purpose + object + caller | Proxy re-checks at each boundary; direct capability bounded by expiry; no route returns a bucket path |
| Idempotent mutation envelope | every effectful operation | intent + key + digest | Declares `NONE`, `ZERO_OR_ONE` or bounded graph |
| Status / reconciliation | proposed (no route exists today) `GET /intents/:intent_id` | owner principal + tenant + the intent's scope; a foreign or unknown intent answers the same `404` | Returns the declared effect-graph outcome including `INDETERMINATE`; never creates an effect |
| Legal matrix / readiness evidence | control-plane read | audit/ops capability | No write path for tenants |

Errors use the single error envelope (feature 25). Stable idempotent replay returns the existing result. OpenAPI is generated from NestJS; the Dart projection carries identifiers unchanged.

**Rate-limit contract (SECURITY_SPEC 1.2; applies to every operation above).** Limits are keyed by the verified principal, `tenant_id` and `catalogue_operation_id` (anonymous or pre-principal routes by normalized trusted-proxy IP plus route), never by the caller-controlled `X-BrightPath-Surface` header. Counters are atomic and shared across Vercel instances; a counter-store failure fails closed with `503` and never resets a caller to zero. An exceeded limit answers `429` with `Retry-After` and the shared error envelope, and its body never reveals whether an account, case or resource exists. Numeric values stated in this file are provisional planning values; the enforced numbers are the ones LB-34 calibrates for a school behind one shared NAT and records in the release profile, and a load/abuse test MUST show legitimate catch-up succeeds while one actor cannot exhaust another actor's budget. Each `429` increments a per-operation counter (no identifiers in labels).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Native (Flutter, Material 3 / Cupertino).** *Sign-in and recovery screens* (existing `apps/flutter/lib/features/auth/screens`: login, MFA required, password change, identity unavailable) show loading, error (identity-opaque), offline ("sign-in needs a connection"), denied and locked states; the app never displays a token. *Session locked / repair state* after revocation or principal switch with the explicit lock/repair/loss vocabulary. *Notification permission* prompt explaining wake hints in plain language. *File transfer sheet*: progress, pause, "resume needs a connection", failure with no claim of confirmation. Accessibility: 48 dp targets, TalkBack/VoiceOver labels, text scaling, no colour-only state; low-end Android memory profile measured.

**Portal (MUI v7).** Operator/admin read views: audit search (existing list-A operation), release readiness evidence view (operator), legal-matrix status view; states loading, empty, error with correlation id, denied, offline. WCAG 2.2 AA.

**Copy.** "Your session ended. Sign in again - your saved work is safe." / "This file was shared at 10:02; copies already downloaded cannot be recalled." / "Notifications only tell the app to check for updates."

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Tenant-scoped (`tenant_id`, applicable school), RLS enabled, migrations only under `supabase/migrations/` (reversible, expand/contract).

- Existing server-only identity authority tables: `bff_session_principals`, `bff_sessions`, `bff_session_handle_history`, `bff_session_events` (web), `user_sessions`, `session_reauth_proofs`, `trusted_devices`; `idempotency_keys`; `audit_logs`, `security_audit_events`; `realtime_events`, `realtime_event_retention`.
- Required properties: `idempotency_keys` bind (catalogue type, intent, principal, tenant/resource scope, canonical digest); effect-graph nodes with stable ids and max shape; outbox/job table with `lease_generation`, `claimed_by`, compare-and-set completion; event table with monotonic scoped sequence, retention horizon and full-resync marker; device-token table with principal, tenant, environment, provider feedback state; file reservation/object tables (state machine RESERVED, CONFIRMED, QUARANTINED, USABLE, REJECTED, CLEANUP) with no client-visible path; `legal_matrix_entries` and `release_receipts` as control-plane catalogue classes (no `tenant_id` by design, closed class, server-derived scope, independent review per INV-AUTHZ-028).
- Device (Drift/SQLite): operation records with `owner_principal`, `tenant_id`, `organization_id`, `intent_id`, state; NO token, header or provider URL columns; credentials only in the platform-backed secure adapter.
- Audit atomicity is a transactional rule (same transaction), not an extra table.

---

## Security, Privacy & Offline

**Threats.** Token theft from device storage or backups; duplicate token copies in preferences/logs/Drift; business change without audit; orphaned or duplicate-claimed jobs; replay with swapped identifiers; predicate removal causing cross-tenant disclosure; cursor tamper/scope swap; push used as truth or to leak content; capability URL persistence and replay; false recall claims; unlawful processing from missing legal evidence; false readiness claims.

**Controls.** One secure adapter and storage-inspection gate; same-transaction audit/outbox; lease/CAS jobs; identifier binding with canonical digest; explicit predicates plus sibling fixtures; opaque scoped cursors with full-resync; minimum-content wake hints; backend-issued one-purpose capabilities and proxy boundaries; evidence-gated enablement; exact-artifact readiness receipts.

**PII classes.** Provider credentials (secret), device tokens (internal), events (minimal, scoped), files (per purpose class), legal matrix (non-personal).

**Audit events (atomic).** Session create/refresh/revoke, principal switch, event cursor denial, token bind/unbind, file reserve/confirm/scan/attach/read/purge, legal/readiness evidence changes, release receipts.

**Offline-capable portion.** None in FIRST_SCHOOL_PORTAL_V1 (online-only). For a later native profile: only allowlisted operation records of admitted journeys; credentials never leave the secure adapter; a revoked relationship, principal/tenant switch or lost device ends in an explicit lock/repair/loss state, never another principal's data or an invented server commit; exhausting storage or an interrupted key/schema migration retains permitted intent or an explicit state. Recovery point: server-acknowledged writes; unsynced device input is lost with the device and the UI says so.

---

## Non-Functional Requirements

**Performance (profile evidence, not defaults).** Secure-adapter reads add no network call; audit/outbox adds one row per protected mutation in the same transaction (measure p95 impact); event polling returns bounded pages (at most 100); proxy chunk size and per-boundary exposure are profile-declared. Native cold start, memory and battery are measured on a current, obtainable low-end Android phone over a constrained network and recorded as versioned profile evidence (CLAUDE.md rule 7); no number is asserted here.

**Scale.** V1 limits (1 tenant, 1 school, up to 150 staff) bound devices and events; design supports many instances (Vercel serverless) with durable cursor history.

**Availability / RPO / RTO.** RTO/RPO are profile values proved by restore drill (BP-OPS-READINESS-001); audit failure fails closed; events survive instance restart. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.

**Localisation.** English-only UI in V1; message keys; dates in school timezone; RTL-ready layouts.

**Accessibility.** WCAG 2.2 AA (web), platform guidance (native).

**Data retention.** Event retention horizon, audit retention, file retention and legal hold per the jurisdiction/data-class matrix; no default number here.

---

## Observability & Operations

- **Logs:** structured, redacted (no tokens, private ids, payloads); correlation id on every request.
- **Metrics:** `authz_denied_total{operation, reason_class}` (closed reason classes; no principal, tenant, device or resource id in labels or denial log lines), `audit_atomic_failure_total`, `job_lease_expired_total`, `job_cas_conflict_total`, `idempotency_conflict_total{reason}`, `event_feed_lag_seconds`, `event_full_resync_total`, `push_binding_removed_total`, `file_capability_denied_total`, `proxy_boundary_cutoff_total`, `readiness_receipt_missing` (gauge).
- **Alerts:** protected mutation without audit fact (page; must be zero, any occurrence is an invariant breach); orphaned job past lease; cursor scope-swap attempts; push invalid-token spike; proxy stream not cut at declared boundary; backup restore drill failure; synthetic indeterminate payment and callback-authentication failure raise distinct redacted owned alerts (sandbox or green UI cannot yield a live readiness receipt).
- **SLOs:** per enabled journey from OWNER-OPS-001/LB-33; thresholds from measurement.
- **Runbooks:** "audit store unavailable", "stuck job claim", "event feed full resync", "revoke compromised device", "capability leak response", "restore and verify".
- **Support tooling:** correlation-id lookup; readiness evidence dashboard for the operator; no school-content access.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---|---|---|---|---|
| Network loss | connectivity monitor | Offline state; queued is not saved | Same `intent_id`, new `request_id` | Bounded retry then attention |
| Provider outage | provider-degraded code | Provider-degraded screen | No new effect; status by intent | Retry when healthy |
| Partial write across effect graph | node outcomes | Per-item outcome | Retry reproduces exact declared set | Reconcile nodes |
| Duplicate request | key + digest | Same result | Existing result returned | none |
| Concurrent edit / stale worker | CAS on generation | Typed conflict (user) / ignored completion (worker) | Only expired generation claimed | Automatic |
| Lost response after provider success | timeout | "Checking the result" | Same identity; no new key; authenticated status | Resolve |
| Revoked access mid-flow | next-boundary re-check | Action removed; stream cut at next boundary | Initiated effects enter restricted reconciliation | New grant |
| Audit write fails | atomic failure | Reversible: rolled back, typed unavailable; irreversible: new effects stop | Durable pre-attempt fact then reconcile | Restore audit path |
| Push lost / duplicated / reordered | catch-up on foreground | Authoritative state after poll | Cursor idempotent | none |
| Cursor beyond retention | horizon check | "Refreshing everything" | Explicit full resync | Automatic |
| Device lost or rooted | revocation + inventory | Locked on next contact; no data to another principal | Sessions revoked server-side | Reinstall, sign in |
| Capability leaked | expiry + provider invalidation | New capability needs current authority | Proxy stops at boundary | Incident procedure |
| Legal/ops evidence expires | expiry job | Dependent capability disables; others unaffected | No new effects; reconciliation allowed | Renew evidence |

---

## Rollout, Migration & Feature Flags

- **Gating:** native session custody is dark in FIRST_SCHOOL_PORTAL_V1 (native not in profile). The cross-cutting controls (atomic audit, identifier contract, isolation, legal/ops gating) apply to enabled online operations from the first release. Kill-switch per capability; revocation/reconciliation paths are never disabled.
- **Migration order (expand/contract):** (1) identifier binding on `idempotency_keys` and effect graph nodes in report-only; (2) same-transaction audit/outbox for list-A mutations; (3) lease generation on jobs; (4) event cursor tables and retention horizon; (5) device-token binding; (6) file state machine; (7) legal/readiness control-plane tables; (8) native secure-adapter consolidation (remove duplicate token stores) behind the disabled native flag. Every step reversible.
- **Data import:** none; existing sessions are re-established by sign-in.
- **Rollback:** disable enforcement flags (report-only); never drop audit/outbox rows; native remains disabled.
- **Release order:** D2 policy boundary -> D3 server primitives -> D4 native/portal journeys -> D5 acceptance (device lane when native is approved).

---

## Dependencies, Risks & Open Questions

**Upstream:** BPA-DURABLE-PROCESS (jobs/files), BPA-WEB-NATIVE-CREDENTIALS, BPB-SECURITY-PRINCIPAL-THREAT/KEYS-SUPPLY-CHAIN (native local auth and transport trust ADRs), ADR-007, LB-08. **Downstream:** every feature with a mutation, event, push, file or legal dependency (features 25, 27, 28, 29, 30, 31, 32).

| Risk | Mitigation |
|---|---|
| SDK keeps a reusable access token | Storage-inspection release gate; native stays disabled |
| Duplicate durable credential copies (current code) | Consolidate into one adapter (Blueprint Reconciliation C1) |
| Audit becomes best-effort | Same-transaction rule; fail closed; alert on missing fact |
| Single-instance assumptions | Two-instance tests; lease/CAS; durable cursor |
| Push treated as truth | Wake-hint-only contract; no payload rendering |
| Over-claiming recall | Copy and incident procedure state the boundary |
| Legal evidence guessed | Control-plane matrix with approver/effective date; no defaults |
| The event-feed cursor key is derived from `SUPABASE_JWT_SECRET` (`event-feed-cursor.service.ts`): a provider secret is reused for a second purpose and every JWT-secret rotation silently invalidates all cursors | OPEN: recommended default is a dedicated cursor MAC key in the secret store, rotated on the OPS-KEYS-001 cadence with a two-key overlap window so rotation yields `resync_required: true` and an authoritative resync rather than an error; owner with security review before any native profile |

**Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (1) Approved at-rest session representation: threat-model/ADR owner (BPB-SECURITY-PRINCIPAL-THREAT); due before the native release profile is proposed; default: native stays disabled. (2) Whether any event feed or push class is enabled in the first native profile: owner; due with the native profile; default: none. (3) Per-boundary exposure limits for the file proxy: profile evidence; due before any file read is enabled; recommended default: 1 MiB or 30 s per boundary, whichever is first. (4) Retention horizon for events: counsel/LB-08; due with the legal matrix (target 2026-11-13); default: full resync beyond the watermark, no promised horizon. (5) Hosting/domain receipts: LB-28/LB-29; due before release-ready. (6) Native session list/revoke paths above are proposals pending LB-09 catalogue ids; owner: engineering lead with feature 42; due before D3.

**Global acceptance applicability (OWNER-ONLY, STRUCT-GLOBAL-AC-PENDING; the disposition rule below is decided and binding, the cell values are owner and independent-review acts):** the register holds PENDING cells for `BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012` on this feature's requirements (see Requirements, Global acceptance contract). Owner: product owner with the competent reviewer per PRODUCT_SPEC section 6. Recommended default: activate no atomic requirement of this feature, and cite no control prerequisite of it as satisfied for a dependent row, until each cell is APPLIES (with evidence) or `N/A:<decision-receipt-ref>`; never infer N/A from a feature being disabled. Due: before any profile proposes enabling a requirement of this feature.

**Graph write scope (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared schema, migration, OpenAPI, client-projection and reference-document paths; the module and test paths named in this paragraph are not yet enumerated in STRUCT-MODULE-PATH-WIDEN and need the same per-feature GRAPH-TASKS edit before the owning task starts; executed as governed GRAPH-TASKS edits, not by this file, and not yet landed):** `graph_scope_policy.py` admits a product change only when its path is in the task's exact `write_paths` ("proposal exceeds current graph-declared scope"), and those lists name existing files only. Outside them today: `backend/src/common/graph-event-feed-cursor.spec.ts` (D3), `backend/src/common/graph-file-revocation-boundary.spec.ts` (D3), `backend/src/common/graph-file-transfer-capability.spec.ts` (D3), `backend/src/common/graph-identifier-contract.spec.ts` (D3), `backend/src/common/graph-legal-matrix-gate.spec.ts` (D3), `backend/src/common/graph-ops-readiness-gate.spec.ts` (D3), `backend/src/common/graph-push-wake.spec.ts` (D3), `apps/flutter/test/core/api/file_transfer_capability_test.dart` (D4), `apps/flutter/test/core/auth/native_provider_custody_test.dart` (D4), `apps/flutter/test/core/notifications/push_wake_catchup_test.dart` (D4), `apps/flutter/test/core/realtime/event_feed_catchup_test.dart` (D4), `backend/src/common/graph-file-revocation-boundary.journey.spec.ts` (D4), `backend/src/common/graph-identifier-contract.journey.spec.ts` (D4), `backend/src/common/graph-legal-matrix-gate.journey.spec.ts` (D4), `backend/src/common/graph-ops-readiness-gate.journey.spec.ts` (D4), `apps/flutter/integration_test/native_session_custody_test.dart` (D5); every new implementation file named under Code Quality & Consistency that is not in a write path; and the `supabase/migrations/<timestamp>_*.sql` files the Data Model Requirements need (no D3 task of any feature declares a migration path). `new_paths` in `features/anchors/BPA-NATIVE-SESSION-CUSTODY.json` satisfies `check_specs.py` but does not widen graph scope. Owner: graph owner. Recommended default: a governed GRAPH-TASKS rebind adds each exact path to the owning D2-D5 task before that task starts; until then the task cannot be marked IMPLEMENTED, and no criterion may be satisfied by putting its logic or test into an unrelated existing file. Due: before PRODUCT-D2-BPA-NATIVE-SESSION-CUSTODY starts.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **STRUCT-PROPOSED-IDS** (DECIDED). Proposed decision ids not in the owner queue: OWNER-TVET-001, OWNER-TRANSCRIPT-001 (README), plus OWNER-SAAS-LIFECYCLE-001 (feature 93), OWNER-TRANSPORT-FAMILY-001 (feature 38), OWNER-SECURITY-FAMILY-001 (feature 33) and OWNER-NATIVE-SECURITY-001 (features 26, 34, 42). **Decided value:** Add all six to OWNER_DECISION_QUEUE.md as DEFERRED, each with its trigger: OWNER-TVET-001 and OWNER-TRANSCRIPT-001 when a tertiary or TVET profile is proposed (LB-04 reversal); OWNER-SAAS-LIFECYCLE-001 before any profile enables BP-SAAS-RENEW-001 or BP-SAAS-PAST-DUE-001 and before the 2027-04-30 agreement end; OWNER-TRANSPORT-FAMILY-001 before any transport row is proposed; OWNER-SECURITY-FAMILY-001 (security-operations section 5.1 responsible-owner family contract) before any security-operations row is proposed; OWNER-NATIVE-SECURITY-001 (native secure storage, key custody, compromise recovery) when a native profile is proposed (mandate D3.6). Their recommended defaults are the ones recorded in this decision set (O-90-1, O-91-1, O-92-1, O-93-1, O-38-3, O-33-4, OWNER-IDENTITY-001-NATIVE-CUSTODY). Specs stop labelling them 'proposed, not raised'.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-33** (DECIDED-PENDING-EVIDENCE). Performance and capacity budgets introduced by specs: circulation desk (23), revocation propagation and authorization overhead (30), revocation bound (21), timetable slot bounds (89), lease/heartbeat per queue (95), lease and change-log retention (57), export row/byte limits (52), file-proxy exposure (26), audit detection SLO and checkpoint cadence (78), replay window (56). **Decided value:** Adopt each spec's stated value as a provisional planning target, never a claim: loan/return/reserve p95 <= 400 ms and catalogue page p95 <= 600 ms and <= 50 KB gzip (23); revocation propagation p99 <= 5 s and authorization overhead p95 <= 10 ms (21, 30); 2,000 slots per timetable version and 500 per request (89); file proxy 1 MiB or 30 s per boundary (26); audit checkpoint every 1,000 facts or 5 minutes, verifier every 15 minutes, detect and page within 30 minutes (78); lease durations declared per operation and measured (95, 57). Journey latency thresholds are then frozen at 1.5 x measured staging p95 (OWNER-OPS-001-JOURNEYS). Evidence that changes it: LB-24/LB-33 staging measurements recorded with the device specification.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-IDENTITY-001-NATIVE-CUSTODY** (DECIDED). Approved at-rest native session representation and whether a native profile uses refresh-only custody (26 Q1, 34 Q3, 42 Q b). **Decided value:** No native profile until an accepted threat-model ADR (proposed INV-SEC-022) under owner decision OWNER-NATIVE-SECURITY-001 (queued DEFERRED, see STRUCT-PROPOSED-IDS) chooses the representation; native stays disabled and Bearer to enabled operations stays denied (ADR-007-A7). Default for that ADR to evaluate first: refresh-only custody in one platform-backed secure adapter (Keystore/Keychain), no persisted access token, access tokens in memory only, exposed only to the authenticated NestJS transport. Owner and independent security reviewer decide when the native profile is scheduled (post-launch).
- **CAPABILITY-NAMES** (DECIDED). Capability, event and metric names (13 department.read/manage, convention 20, 20 ICT capabilities, 26 native session paths, 57 catalogue ids per journey). **Decided value:** Names in specs are working labels. The target shape domain.resource.action is assigned together with catalogue_operation_id by LB-09 at the 2026-10-24 row freeze for list A, and at admission for anything later; metrics are snake_case with unit suffix and no tenant, learner or free-text label values. No name creates authority. The ICT capability set fits the OWNER-GRANT-001 grant model unchanged as catalogued per-operation capabilities (feature 20 stays disabled in release 1).
- **O-26-1** (DECIDED). Event-feed cursor MAC key derived from SUPABASE_JWT_SECRET. **Decided value:** Replace with a dedicated cursor MAC key in the secret store, purpose-separated, rotated on the OPS-KEYS-001 cadence with a two-key overlap so rotation yields resync_required: true and an authoritative resync, not an error. Required before any native or event-feed profile.
- **O-26-2** (DECIDED). Whether any event feed or push class is enabled in the first native profile. **Decided value:** None by default; push stays wake-hint only when a native profile later enables it.
- **O-26-6** (DECIDED). Native session list/revoke paths pending LB-09 ids. **Decided value:** They stay proposals; LB-06-F11 scopes release-1 revocation to self logout and revoke-all for one principal, with no per-device list.
- **O-80-2** (DECIDED). Move from SUPABASE_JWT_SECRET to provider signing keys. **Decided value:** On the new projects, use the provider's asymmetric signing keys (JWKS) from creation where available, validated with a dual-validation window and rollback for any migrating environment; retire the shared secret as a signing input before staging (2026-11-24); purpose-separated keys elsewhere (O-26-1).
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | What is proved | Anchor home |
|---|---|---|
| Unit (policy helper) | Custody rules (no reusable access token, one authority), audit-atomicity classification, identifier binding rules, gating by evidence | D2 `graph-native-session-custody-policy-helper.spec.ts` |
| Integration (real PostgreSQL, two instances) | Same-transaction audit/outbox; lease/CAS jobs; idempotency binding and effect graphs; sibling-school predicates; cursor catch-up across restart; device-token binding; file state machine; legal/readiness gates | D3 `backend/src/auth/*.spec.ts` (declared), `backend/src/common/graph-*.spec.ts` (new) |
| Contract | Generated TypeScript/Dart carry identifiers unchanged; OpenAPI lists event/file/device operations only when admitted | D3 shared suite |
| Flutter unit/widget | Native provider custody adapter; event-feed catch-up; push as wake hint; file transfer capability handling | D4 `apps/flutter/test/core/**` (new) |
| Journey (server) | Revoked-access cutoff for streams and cursors; legal/ops gating of dependent capabilities | D4 declared auth specs + new journey specs: `graph-file-revocation-boundary.journey.spec.ts`, `graph-legal-matrix-gate.journey.spec.ts`, `graph-ops-readiness-gate.journey.spec.ts`, `graph-identifier-contract.journey.spec.ts` (no unrelated existing guard spec is used as a host for a gate or contract journey) |
| Device (Flutter integration) | Storage inspection after login/refresh/restart/background; push wake then catch-up on a low-end Android device | D5 `apps/flutter/integration_test/native_session_custody_test.dart` (new) |
| Acceptance | All 60 entries end to end | D5 `graph-native-session-custody-acceptance.spec.ts` |
| Security | Token-at-rest inspection, cursor tamper, scope swap, capability replay, IDOR | D3-D5 |
| Load / chaos | Worker kill before/after provider effect; instance restart; queue delay; restore corruption | CI chaos lane (evidence only; thresholds from measurement) |

**Gates:** canonical backend verification `run` then `check`; `bash scripts/ci-local-gates.sh` (tsc gate); coverage 99/99/99/81; `openapi-freshness`; semgrep ratchet (no token persisted outside the secure adapter, no process-local correctness path, no unscoped Prisma query); god-file caps; Flutter `FLUTTER_SUPPRESS_ANALYTICS=true flutter test`; spec-clause gates. **Mutation proof** per anchor (revert guarded behavior, watch fail, restore, watch pass).

---

## DevSecOps & Supply Chain

**STRIDE.** Spoofing: replayed or swapped identifiers, reused device token. Tampering: cursor/payload tamper, DTO smuggling of effect ids. Repudiation: atomic audit with actor/intent. Information disclosure: token at rest, event metadata/counts, capability URL in logs, cross-tenant reads. Denial of service: event polling floods, retry storms, push floods. Elevation: stale authority after revocation, caller-selected ceilings, client-chosen storage paths.

**OWASP mapping.** MASVS-STORAGE and MASVS-AUTH (native custody), MASVS-NETWORK (transport trust - pending ADR); API1 BOLA, API2 broken authentication, API4 resource consumption, API8 misconfiguration (headers), API10 unsafe consumption of provider callbacks; ASVS V3 (session), V4, V8, V9 (communications), V12 (files), V14.

**Tooling.** Semgrep rules: forbid persistence of access tokens (`secure_storage.write(key: 'access_token'`) outside the approved adapter; forbid in-memory-only queues as correctness; forbid Prisma calls without tenant predicate in scoped modules; ratchet may not grow. Secrets: provider credentials only in the secure adapter and the provider custody lane; service-role keys never in clients; rotation per runbook. Dependencies: any change of the native auth SDK needs licence, maintenance and CVE review, lockfile entry and a rerun of the storage-inspection gate; no new push SDK without privacy review (payload minimization). SBOM and signed release: native signing is out of this profile; web artifacts keep Vercel provenance. Least privilege: reconciliation and audit reads use narrow roles; the app role cannot delete audit rows.

---

## Code Quality & Consistency

Layering: controller (DTO + Swagger) -> service -> helper; errors via `DomainException` with registered codes; audit/outbox through one transactional helper used by every protected mutation (no ad-hoc audit inserts); idempotency through the shared interceptor and `idempotency-fingerprint.helper`; scope predicates through `organization-scope.helper`, `sync-tenant-scope.helper` and the school-leaf helpers. Flutter: one `native session authority` class in `lib/core/auth/` replacing the split between `auth_token_store.dart`, `app_secure_storage.dart` and `secure_supabase_local_storage.dart` (consolidation, not a new parallel store); push handling in `lib/core/notifications/` (`push_event_feed_wake.dart` already routes to catch-up); event feed in `lib/core/realtime/durable_event_feed.dart`. Reuse names: `bff-session*.ts`, `session-tracking.helper.ts`, `impersonation-audit.service.ts`, `queues/job-drain.service.ts`, `common/interceptors/idempotency.interceptor.ts`. Caps: backend services 200, controllers 150; portal 300; Flutter lib 200 lines (extract helpers). Generated code (OpenAPI clients, supabase types) untouched. Naming: `*.helper.ts`, `*.service.ts`, Dart snake_case. Consistent with features 25, 27, 28, 30 and BPA-DURABLE-PROCESS.

---

## UX Content, Design System & Accessibility

Native uses Material 3/Cupertino widgets with the existing theme tokens; web uses MUI v7 `sx`/`styled()`. Information architecture: sign-in and recovery are the only pre-auth screens; session lock/repair is a dedicated state, not a toast; notification settings explain wake hints in plain words. Copy examples: "Your session ended. Sign in again - your saved work is safe." / "Notifications only tell the app to check for updates. Your messages are never shown on the lock screen." / "This file was shared at 10:02. Copies already downloaded cannot be recalled." Errors say what to do and never name internals. Localisation: message keys; RTL-ready logical layout; names and scripts preserved. Responsive and low-bandwidth: no remote images on auth/lock screens; short strings; resumable transfer messaging honest about needing a connection. WCAG 2.2 AA / platform accessibility: screen-reader labels naming state and action, 48 dp targets, text scaling to 200 percent, no colour-only status, focus management on lock/repair screens; tested with axe (portal), TalkBack/VoiceOver passes and Flutter semantics tests on a low-end Android device.

---

## Compliance & Data Governance

**Data classes.** Provider credentials and session material (secret), device tokens (internal personal data), events (minimal, scoped, may reference learners by opaque id), files (per purpose class: learner, staff, finance, health), audit facts (internal personal data of staff), legal matrix and readiness evidence (non-personal). **Minimisation.** Push carries no learner or message content; events are minimal; capabilities carry no personal data; logs carry correlation ids only. **Lawful basis / consent.** Push notification permission is an OS-level user choice; processing basis for each data class comes from the LB-08 jurisdiction and data-class matrix - none is asserted here. **Retention and deletion.** Event retention horizon, audit retention and file retention per the matrix; legal hold supersedes purge; device-side data purged on sign-out, revocation and profile withdrawal. **Subject access / export / correction.** Handled by the school as controller through the rights-handling procedure; file bytes already delivered cannot be recalled and the notice says so. **Cross-border.** `data_region` changes do not alter residency claims without deployment/provider migration and covering contracts for primary, backup and subprocessors. **Processor obligations.** Supabase, Vercel and any push provider named in the profile; none beyond the profile. **Audit trail.** Atomic audit and disclosure receipts. Links: LB-08, LB-26, LB-28, OWNER-FILE-001.

---

## Documentation & Support

Swagger decorators for event, device-token, file and status operations; regenerated OpenAPI and both client projections; `docs/architecture/NATIVE_APP_ARCHITECTURE.md` updated with the single native session authority and the pending at-rest representation; `docs/architecture/OFFLINE_SYNC.md` and `ADR-003` cross-references; runbooks listed under Observability; security assessment note for the storage-inspection gate; release notes: native remains disabled in the first release; operator guide for the readiness evidence view; counsel packet for the legal matrix fields; QA guide for two-instance and chaos tests; `PLATFORM_INVARIANTS_SPEC.md` clauses for same-transaction audit and wake-hint-only push added with the first fix (SPECIFY step).

---

## Blueprint Reconciliation

BLUEPRINT.md sections 1.2-1.9 (topology, hosting, durable asynchronous behavior, provider boundaries, production evidence), 2.8-2.14 (durable events, idempotency/jobs/outbox/audit, persistence evidence), 3.8-3.9 (residency, session and revocation), 4.4 and 4.10 (session/token management, authentication controls), 7-10 (admission, HR, payroll, finance and communication candidates whose legal or durability criteria are bound here), 11.6 (file transfer), 12.7 (privacy and residency), 13.10 and 14.7-14.9 (conformance, files, durable events), 15.5-15.7 and 17.8 (cryptography/files, audit, file lifecycle) are the sources: 48 candidates (listed below), all `ACCEPTED` future specifications; canonical Blueprint approval still awaits the captured independent review. Several acceptance entries are Blueprint-derived and owned by a requirement different from their natural chapter (for example the payroll, recruitment and enrolment criteria under `BP-LEGAL-001`); they are bound here exactly as the graph assigns them.

### Source spans

| Candidate | BLUEPRINT.md lines | Section | Owning requirement | Reviewed outcome | Disposition |
|---|---|---|---|---|---|
| `BP-CAND-0009` | 169-3596 | 1. System Architecture & Technical Foundation > 1.2 Canonical request and data topology | `BP-NATIVE-PROVIDER-CUSTODY-001` | Native credentials have one protected authority without duplicate durable copies. | ACCEPTED |
| `BP-CAND-0010` | 182-3606 | 1. System Architecture & Technical Foundation > 1.2 Canonical request and data topology | `BP-FILE-TRANSFER-001` | Clients transfer authorized bytes without gaining business-provider access. | ACCEPTED |
| `BP-CAND-0011` | 190-3599 | 1. System Architecture & Technical Foundation > 1.2 Canonical request and data topology | `BP-BLUEPRINT-0011-001` | Scoped backend data remains isolated despite service-role RLS bypass. | ACCEPTED |
| `BP-CAND-0012` | 201-205 | 1. System Architecture & Technical Foundation > 1.3 Hosting and deployment | `BP-OPS-READINESS-001` | Disposable hosting does not discard coordination state. | ACCEPTED |
| `BP-CAND-0013` | 212-218 | 1. System Architecture & Technical Foundation > 1.3 Hosting and deployment | `BP-RELEASE-ARTIFACT-001` | A release identifies real project, origin, region and operating limits. | ACCEPTED |
| `BP-CAND-0014` | 219-224 | 1. System Architecture & Technical Foundation > 1.3 Hosting and deployment | `BP-OPS-READINESS-001` | Geographic growth does not promise unproved infrastructure or recovery. | ACCEPTED |
| `BP-CAND-0015` | 227-231 | 1. System Architecture & Technical Foundation > 1.4 Durable asynchronous and realtime behavior | `BP-AUDIT-ATOMICITY-001` | Background effects survive crashes without duplicate or unauthorized work. | ACCEPTED |
| `BP-CAND-0016` | 232-237 | 1. System Architecture & Technical Foundation > 1.4 Durable asynchronous and realtime behavior | `BP-EVENT-FEED-READ-001` | Users catch up missed changes without relying on a live socket or push. | ACCEPTED |
| `BP-CAND-0021` | 271-279 | 1. System Architecture & Technical Foundation > 1.6 Provider and capability boundaries | `BP-IDENTIFIER-CONTRACT-001` | Retries, operation types and effects keep distinct identities. | ACCEPTED |
| `BP-CAND-0027` | 324-329 | 1. System Architecture & Technical Foundation > 1.9 Production evidence and ownership | `BP-OPS-READINESS-001` | Operators detect failing user outcomes and can restore usable service. | ACCEPTED |
| `BP-CAND-0028` | 330-334 | 1. System Architecture & Technical Foundation > 1.9 Production evidence and ownership | `BP-OPS-READINESS-001` | Engineering progress never fabricates external authority. | ACCEPTED |
| `BP-CAND-0060` | 501-506 | 2. Canonical Domain & Persistence Model > 2.8 Conversations, recipients and durable events | `BP-MESSAGE-DIRECT-001` | Availability, delivery and read receipts cannot be conflated. | ACCEPTED |
| `BP-CAND-0061` | 507-511 | 2. Canonical Domain & Persistence Model > 2.8 Conversations, recipients and durable events | `BP-EVENT-FEED-READ-001` | Durable scoped events survive instance replacement. | ACCEPTED |
| `BP-CAND-0066` | 556-2048 | 2. Canonical Domain & Persistence Model > 2.10 Idempotency, jobs, outbox and audit | `BP-IDENTIFIER-CONTRACT-001` | Idempotency binds semantic intent across aliases and retries. | ACCEPTED |
| `BP-CAND-0067` | 562-568 | 2. Canonical Domain & Persistence Model > 2.10 Idempotency, jobs, outbox and audit | `BP-IDENTIFIER-CONTRACT-001` | Durable jobs carry bounded recoverable effect state. | ACCEPTED |
| `BP-CAND-0068` | 569-574 | 2. Canonical Domain & Persistence Model > 2.10 Idempotency, jobs, outbox and audit | `BP-AUDIT-ATOMICITY-001` | Required audit cannot be lost while a business transition succeeds. | ACCEPTED |
| `BP-CAND-0075` | 627-633 | 2. Canonical Domain & Persistence Model > 2.14 Persistence acceptance evidence | `BP-OPS-READINESS-001` | Restore and load evidence prove usable scoped application state. | ACCEPTED |
| `BP-CAND-0094` | 787-794 | 3. Tenancy, Organization & Entitlement > 3.8 Residency and regional topology > Client path | `BP-LEGAL-001` | Residency claims require real data-flow evidence beyond a region field. | ACCEPTED |
| `BP-CAND-0095` | 795-799 | 3. Tenancy, Organization & Entitlement > 3.8 Residency and regional topology > Client path | `BP-LEGAL-001` | Multi-country operation preserves explicit transfer authority. | ACCEPTED |
| `BP-CAND-0097` | 809-1178 | 3. Tenancy, Organization & Entitlement > 3.9 Session, cache and revocation behavior > Client path | `BP-REVOCATION-001` | Revocation stops new authority without falsely recalling issued bytes or effects. | ACCEPTED |
| `BP-CAND-0125` | 1095-1097 | 4. Identity, Session & Capability Authorization > 4.4 Session and Token Management > Refresh, logout, and boun | `BP-SESSION-REVOKE-001` | Revocation is observed across disposable instances and event polls. | ACCEPTED |
| `BP-CAND-0157` | 1390-1394 | 4. Identity, Session & Capability Authorization > 4.10 Authentication Security Controls > Independent proof | `BP-OPS-SIGNAL-001` | Security telemetry minimizes identifiers and respects data-class retention. | ACCEPTED |
| `BP-CAND-0158` | 1395-1400 | 4. Identity, Session & Capability Authorization > 4.10 Authentication Security Controls > Independent proof | `BP-OPS-READINESS-001` | HTTP security policy matches each real response class and host. | ACCEPTED |
| `BP-CAND-0169` | 1429-1445 | 5. Candidate Department Outcomes > 5.1 Shared candidate contract > Independent proof | `BP-LEGAL-001` | Each specialist operation has an explicit policy and recoverable state contract. | ACCEPTED |
| `BP-CAND-0200` | 1678-1683 | 7. Learner Admission, Enrolment & Lifecycle > 7.2 Admission state machine > Independent proof | `BP-APPLICATION-SUBMIT-001` | Admission transitions commit required audit and intent atomically. | ACCEPTED |
| `BP-CAND-0201` | 1684-1692 | 7. Learner Admission, Enrolment & Lifecycle > 7.2 Admission state machine > Independent proof | `BP-APPLICATION-SUBMIT-001` | Applications exclude protected/proxy data without a specific necessity contract. | ACCEPTED |
| `BP-CAND-0203` | 1712-1716 | 7. Learner Admission, Enrolment & Lifecycle > 7.3 Principal and learner relationships > Independent proof | `BP-GUARDIAN-LINK-001` | Relationship transitions retain provenance and immediate backend revocation visibility. | ACCEPTED |
| `BP-CAND-0207` | 1744-1751 | 7. Learner Admission, Enrolment & Lifecycle > 7.5 Transfer > Independent proof | `BP-TRANSFER-EXTERNAL-OUT-001` | Transfer evidence and clearance follow lawful minimum disclosure. | ACCEPTED |
| `BP-CAND-0214` | 1795-1802 | 7. Learner Admission, Enrolment & Lifecycle > 7.7 Privacy, files and acceptance evidence > Independent proof | `BP-FILE-CONFIRM-001` | Learner documents obey purpose inventory and private-ingest lifecycle. | ACCEPTED |
| `BP-CAND-0217` | 1823-1827 | 8. Staff & HR Management > 7.7 Privacy, files and acceptance evidence > Independent proof | `BP-LEGAL-001` | Employment and payroll rules are versioned jurisdiction policy. | ACCEPTED |
| `BP-CAND-0224` | 1863-1867 | 8. Staff & HR Management > 8.2 Recruitment and hiring candidate > Independent proof | `BP-LEGAL-001` | Recruitment intake excludes unnecessary protected/proxy fields. | ACCEPTED |
| `BP-CAND-0233` | 1920-1925 | 8. Staff & HR Management > 8.4 Payroll candidate > Independent proof | `BP-LEGAL-001` | Payroll activation requires effective authoritative calculation rules. | ACCEPTED |
| `BP-CAND-0280` | 2223-2228 | 9. Finance & Payments > 9.9 Required acceptance and production evidence > Independent proof | `BP-OPS-SIGNAL-001` | Finance observability separates uncertain value from successful effects. | ACCEPTED |
| `BP-CAND-0283` | 2251-2256 | 10. Communication, Delivery & Moderation > 10.1 Conversation and content contract > Independent proof | `BP-MESSAGE-DIRECT-001` | Message editing and moderation preserve attributable content history. | ACCEPTED |
| `BP-CAND-0287` | 2278-2289 | 10. Communication, Delivery & Moderation > 10.3 Truthful delivery state machine > Independent proof | `BP-COMMS-PROVIDER-CHANNEL-001` | Communication states distinguish availability, delivery and acknowledgement. | ACCEPTED |
| `BP-CAND-0288` | 2290-2296 | 10. Communication, Delivery & Moderation > 10.3 Truthful delivery state machine > Independent proof | `BP-COMMS-PROVIDER-CHANNEL-001` | Ambiguous delivery remains reconcilable without blind resend. | ACCEPTED |
| `BP-CAND-0293` | 2312-2314 | 10. Communication, Delivery & Moderation > 10.4 Provider channels and preferences > Independent proof | `BP-PUSH-WAKE-001` | Push is an opaque wake hint with revocable device binding. | ACCEPTED |
| `BP-CAND-0301` | 2363-2367 | 10. Communication, Delivery & Moderation > 10.7 Localization, durability and evidence > Independent proof | `BP-AUDIT-ATOMICITY-001` | Communication acceptance is durable before worker dispatch. | ACCEPTED |
| `BP-CAND-0327` | 2508-2518 | 11. Offline & Degraded Operation > 11.6 File transfer under unreliable connectivity > Independent proof | `BP-FILE-RESERVE-001` | File byte capabilities do not authorize confirmation, scan or attachment. | ACCEPTED |
| `BP-CAND-0328` | 2519-2527 | 11. Offline & Degraded Operation > 11.6 File transfer under unreliable connectivity > Independent proof | `BP-FILE-TRANSFER-001` | File transport support claims follow measured interruption evidence. | ACCEPTED |
| `BP-CAND-0348` | 2709-3471 | 12. African Market, Country & Institution Profiles > 12.7 Privacy, residency and safeguarding > Independent pr | `BP-LEGAL-001` | Legal and residency claims require exact dated jurisdiction and project evidence. | ACCEPTED |
| `BP-CAND-0379` | 3004-3011 | 13. UI/UX & Service Design > 13.10 Review and conformance evidence > Independent proof | `BP-OPS-READINESS-001` | Production UX claims bind the deployed artifact and observed recovery. | ACCEPTED |
| `BP-CAND-0398` | 3190-5877 | 14. API & Contract Architecture > 14.7 Files and documents > Independent proof | `BP-FILE-TRANSFER-001` | Transfer only exact backend-issued object bytes without retaining provider paths or capabilities. | ACCEPTED |
| `BP-CAND-0409` | 3250-3926 | 14. API & Contract Architecture > 14.9 Durable events and notifications > Independent proof | `BP-EVENT-FEED-READ-001` | Use PostgreSQL-backed event cursors and NestJS catch-up with push as a wake hint. | ACCEPTED |
| `BP-CAND-0410` | 3256-3260 | 14. API & Contract Architecture > 14.9 Durable events and notifications > Independent proof | `BP-EVENT-FEED-READ-001` | Recheck event relationship authority and handle multi-instance duplicates, order and retention gaps. | ACCEPTED |
| `BP-CAND-0427` | 3412-3419 | 15. Security, Privacy & Assurance > 15.5 Cryptography, transport and files > Independent proof | `BP-FILE-REVOCATION-BOUNDARY-001` | Protect private files with exact capabilities and independently measured disclosure boundaries. | ACCEPTED |
| `BP-CAND-0431` | 3441-3447 | 15. Security, Privacy & Assurance > 15.7 Durable audit and observability > Independent proof | `BP-AUDIT-WRITE-001` | Commit mandatory audit/outbox evidence atomically with internal business state. | ACCEPTED |
| `BP-CAND-0480` | 3877-3887 | 17. Workflow & State-Machine Contract > 17.8 File and document lifecycle > Independent proof | `BP-FILE-RESERVE-001` | Enforce the reserved-to-quarantined-to-usable file state machine with separate attachment authority. | ACCEPTED |

### Contradictions and resolutions

| # | BLUEPRINT.md / source statement | Conflicts with | Resolution | Status |
|---|---|---|---|---|
| C1 | `BP-NATIVE-PROVIDER-CUSTODY-001`: one authority, no duplicate durable copies, no reusable access token | Repo: `apps/flutter/lib/core/auth/auth_token_store.dart` writes both `access_token` and `refresh_token` to secure storage, and `secure_supabase_local_storage.dart` separately persists the whole Supabase session string (which carries both tokens) in secure storage, so the same credentials exist in at least two durable copies | Target consolidates to one adapter and the approved representation; native stays disabled until the ADR and device proof | OPEN (decision: the pending native at-rest threat-model/ADR owned by BPB-SECURITY-PRINCIPAL-THREAT, with OWNER-IDENTITY-001; native release profile disabled; CLAUDE.md rule 3) |
| C2 | BLUEPRINT.md and CLAUDE.md allow direct provider Auth for Flutter | Business data must go through NestJS | Only the approved native auth ceremony may use the provider SDK; all business data via NestJS with principal binding | Resolved (CLAUDE.md rule 3) |
| C3 | BLUEPRINT.md lines 233-234 and 3252: process-local SSE, WebSocket emitter, timer or in-memory queue "cannot be the only correctness path" | ADR-003 allows an existing SSE route only during a measured compatibility window; the repo has no SSE route today (no `@Sse` or `text/event-stream` in `backend/src`) | Consistent: durable cursor catch-up is the only correctness channel; push and any stream are hints | Resolved (ADR-003) |
| C4 | BLUEPRINT.md lines 201-210: Vercel serverless is the accepted production target, with the three deployments listed | ADR-002 and `BP-BLUEPRINT-0012-R01`: no production correctness path may depend on Render, Docker hosting or process memory | Consistent; two-instance tests enforce it | Resolved (ADR-002) |
| C5 | AC `BP-BLUEPRINT-0014-R01/R02` and `0094-R01/R02` appear under both `BP-OPS-READINESS-001` and `BP-LEGAL-001` | Duplicate text under two owners | Both bindings kept (graph assignment) with distinct scenario titles; one underlying proof | Resolved |
| C6 | `BP-GATE-AC-001` bound to `BP-LEGAL-001` and `BP-OPS-READINESS-001` | Same id twice in the ac_map | Two coverage rows each, titled "(under ...)" | Resolved |
| C7 | BLUEPRINT.md lines 1388-1394: retention comes from the data-class/jurisdiction schedule, "not a universal two-year number"; line 4856 calls two years an example | `BP-LEGAL-001` and `BP-BLUEPRINT-0157-R02-AC-001`: no example number is a default | Consistent; retention is parameterized by the matrix only | Resolved |
| C8 | FIRST_SCHOOL_PORTAL_V1 lists `BP-EVENT-FEED-READ-001`, `BP-PUSH-WAKE-001` as disabled and `BP-FILE-TRANSFER-001` as disabled (no uploads) | These requirements are bound to this package | Controls specified and proved on fixtures; not enabled | Resolved (profile 3B/3C) |
| C9 | Declared graph write paths cover `backend/src/auth/**`, `backend/src/principal/**` and seven Flutter auth screens only | Event feed, push, file and legal/readiness proofs live elsewhere | Their tests are new files under `new_paths`; catalogue boundary to be amended | OPEN (catalogue reconciliation of decision anchors `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY::decision` and `PRODUCT-D4-BPA-NATIVE-SESSION-CUSTODY::decision` in PRODUCT_DEVELOPMENT_PLAN.md; owner: engineering lead) |

---

## Acceptance Criteria (Gherkin)

### US-26.1 — Native provider credentials have one protected authority and no reusable access token at rest

#### Scenario: BP-NATIVE-PROVIDER-CUSTODY-AC-001: For the proposed refresh-only design, inspect platform storage after login, refresh

*   **Given** a build of the native app with the proposed refresh-only credential design
*   **When** a tester signs in, refreshes, restarts the app and runs background work, inspecting platform storage, preferences, logs and the Drift database after each step
*   **Then** no reusable access token is persisted anywhere at rest
*   **And** exactly one platform-backed authority holds the session and exposes credentials only to the authenticated NestJS transport
*   **And** if the selected SDK cannot satisfy this, native activation remains disabled and the release profile stays disabled
*   **And** the outcome is recorded against `BP-NATIVE-PROVIDER-CUSTODY-AC-001` and its evidence appears in the Test Coverage Map

---

### US-26.2 — Audit and business state commit atomically; irreversible effects keep a durable pre-attempt fact

#### Scenario: BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves rollback-before-effect or durable pre-attempt

*   **Given** a protected reversible mutation, an irreversible provider request and a leased job on a multi-instance deployment
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** audit-write failure is injected at each boundary: before the business write, between write and audit, at commit, and after an irreversible provider request is initiated
*   **Then** a reversible mutation rolls back before any effect with a typed unavailable outcome
*   **And** after provider initiation a durable pre-attempt fact exists, new effects stop, and least-privileged reconciliation records the eventual outcome as `BP-AUDIT-ATOMICITY-001` specifies
*   **And** a sensitive read or export fails before disclosure if its receipt cannot be retained
*   **And** the outcome is recorded against `BP-AUDIT-WRITE-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0015-R01-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance

*   **Given** a protected reversible mutation, an irreversible provider request and a leased job on a multi-instance deployment
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** the process crashes between the business transition and the job/outbox insert, then a claim expires and another instance runs
*   **Then** the observable result is either an atomic rollback or exactly one recoverable job
*   **And** revoked authority prevents a new effect when the recovered job runs
*   **And** the outcome is recorded against `BP-BLUEPRINT-0015-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0067-R02-AC-001: After a leased job's worker dies, another instance claims only the expired generation

*   **Given** a leased job whose worker dies
*   **When** another instance claims after lease expiry and the original worker later tries to complete
*   **Then** the second instance claims only the expired generation, revalidates current authority and reconciles the same effect
*   **And** the stale worker's completion cannot win compare-and-set
*   **And** the outcome is recorded against `BP-BLUEPRINT-0067-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0068-R01-AC-001: Inject audit insertion failure into reversible mutation

*   **Given** a protected reversible mutation, an irreversible provider request and a leased job on a multi-instance deployment
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** audit insertion failure is injected into a reversible mutation, and separately after external initiation
*   **Then** the reversible mutation rolls back
*   **And** after external initiation the durable pre-attempt fact is retained and the effect is reconciled rather than relabeled as failed or successful
*   **And** the outcome is recorded against `BP-BLUEPRINT-0068-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0200-R04-AC-001: Inject audit/outbox failure at submission/decision/response/reservation boundaries

*   **Given** a protected reversible mutation, an irreversible provider request and a leased job on a multi-instance deployment
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** audit/outbox failure is injected at the submission, decision, response and reservation boundaries of an admission-style workflow
*   **Then** reversible state rolls back at each boundary
*   **And** external partial work remains explicit pending or indeterminate
*   **And** nothing partial is ever shown as admitted
*   **And** the outcome is recorded against `BP-BLUEPRINT-0200-R04-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0203-R03-AC-001: Race dispute/narrow/revoke with audit failure and queued disclosure

*   **Given** a protected reversible mutation, an irreversible provider request and a leased job on a multi-instance deployment
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** a dispute, a narrowing and a revocation race while the audit write fails and a disclosure is queued
*   **Then** one versioned relationship/audit outcome remains
*   **And** there is no partial grant and no invisible revocation
*   **And** the outcome is recorded against `BP-BLUEPRINT-0203-R03-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0301-R01-AC-001: Kill a Vercel worker before and after provider effect

*   **Given** a protected reversible mutation, an irreversible provider request and a leased job on a multi-instance deployment
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** a Vercel worker is killed before the provider effect and, in a second run, after it
*   **Then** the durable acceptance/outbox row survives in both runs
*   **And** lease and compare-and-set prevent a duplicate claim
*   **And** mutable authority is re-checked before any retry effect
*   **And** the outcome is recorded against `BP-BLUEPRINT-0301-R01-AC-001` and its evidence appears in the Test Coverage Map

---

### US-26.3 — One identifier taxonomy makes every retry the same intent

#### Scenario: BP-IDENTIFIER-CONTRACT-AC-001: Contract/schema and behavioral mutation tests swap/reuse/omit each identifier

*   **Given** an effectful operation whose catalogue entry declares its effect cardinality, and the generated TypeScript and Dart clients
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** contract and behavioral mutation tests swap, reuse or omit each identifier, retry one intent under distinct `request_id` values, reuse a key under a different catalogue type, intent, actor, scope or digest, submit a caller-selected `effect_id`, and lose the response after an effect
*   **Then** each malformed binding fails closed
*   **And** fixtures for `NONE`, `ZERO_OR_ONE`, partial and complete bounded fan-out, saga failure/compensation, per-item replay and an attempted extra graph node pass
*   **And** retries reproduce the exact declared server-issued set with no extra effect
*   **And** status and reconciliation find every node and its outcome by the authorized intent/effect relationship
*   **And** the outcome is recorded against `BP-IDENTIFIER-CONTRACT-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0015-R02-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance

*   **Given** an effectful operation whose catalogue entry declares its effect cardinality, and the generated TypeScript and Dart clients
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** the process crashes between the business transition and the job/outbox insert, then a claim expires and another instance runs
*   **Then** the observable result is either an atomic rollback or exactly one recoverable job
*   **And** revoked authority prevents a new effect when the recovered job runs
*   **And** the outcome is recorded against `BP-BLUEPRINT-0015-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0021-R01-AC-001: Swap catalogue type, intent, request, key or server effect ID and reject malformed binding

*   **Given** an effectful operation whose catalogue entry declares its effect cardinality, and the generated TypeScript and Dart clients
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** the catalogue type, intent, request, key or server effect id is swapped, and one intent is retried with new request ids
*   **Then** the malformed binding is rejected
*   **And** the retry returns the same declared effect graph
*   **And** the outcome is recorded against `BP-BLUEPRINT-0021-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0066-R01-AC-001: Replay identical intent through a route alias and observe the same result

*   **Given** an effectful operation whose catalogue entry declares its effect cardinality, and the generated TypeScript and Dart clients
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** an identical intent is replayed through a route alias, then its key is reused with a changed semantic digest, scope or type, including after a lost response
*   **Then** the alias replay returns the same result
*   **And** the changed-digest, scope or type reuse conflicts
*   **And** the outcome is recorded against `BP-BLUEPRINT-0066-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0067-R01-AC-001: After a leased job's worker dies, another instance claims only the expired generation

*   **Given** a leased job whose worker dies before completing a provider-backed effect
*   **When** another instance claims the expired generation, and the stale worker completes late
*   **Then** the same `intent_id` and server-issued `effect_id` set are reconciled and no new effect node appears
*   **And** the stale completion loses compare-and-set and the idempotent result is unchanged
*   **And** the outcome is recorded against `BP-BLUEPRINT-0067-R01-AC-001` and its evidence appears in the Test Coverage Map

---

### US-26.4 — Scoped backend data stays isolated despite the service-role RLS bypass

#### Scenario: BP-BLUEPRINT-0011-AC-001: Remove tenant, school or resource predicates separately from reads/counts/writes

*   **Given** the backend running as `service_role` (RLS bypassed) and two tenants with sibling schools
*   **When** the tenant predicate, the school predicate and the resource predicate are each removed separately from a read, a count and a write
*   **Then** the two-tenant sibling-school fixture detects the disclosure or effect in every case
*   **And** an unclassified global query refuses
*   **And** the outcome is recorded against `BP-BLUEPRINT-0011-AC-001` and its evidence appears in the Test Coverage Map

---

### US-26.5 — Events are caught up from a durable scoped cursor; push is only a wake hint

#### Scenario: BP-EVENT-FEED-READ-AC-001: Multi-instance publication, cursor tamper/scope swap, duplicate/order gap

*   **Given** an event feed published on instance A and polled on instance B by a scoped native client
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** an event is published on one instance and polled on another, the cursor is tampered or swapped to another scope, a duplicate and an order gap occur, the cursor passes the retention horizon, authority is revoked, and the process crashes before the checkpoint
*   **Then** business truth is never lost
*   **And** no event metadata or count leaks across scope
*   **And** a retention gap returns an authorized event or an explicit full resync
*   **And** the outcome is recorded against `BP-EVENT-FEED-READ-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0016-R01-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention

*   **Given** an event feed published on instance A and polled on instance B by a scoped native client
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** an event is created on instance A, polled on B, and the client reconnects beyond retention
*   **Then** the response is the authorized event or an explicit full resync
*   **And** a missing push cannot lose business truth
*   **And** the outcome is recorded against `BP-BLUEPRINT-0016-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0061-R01-AC-001: Publish on one instance, restart and poll from another

*   **Given** an event feed published on instance A and polled on instance B by a scoped native client
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** an event is published on one instance, that instance restarts and the client polls from another
*   **Then** the scoped schema, version and cursor survive
*   **And** an unauthorized cursor or count disclosure is denied
*   **And** the outcome is recorded against `BP-BLUEPRINT-0061-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0125-R02-AC-001: Revoke on A while B serves cached authorization and cursor polls

*   **Given** revocation recorded on instance A while instance B serves cached authorization
*   **When** the client polls with its cursor on B
*   **Then** B denies at the next protected boundary regardless of token expiry
*   **And** the outcome is recorded against `BP-BLUEPRINT-0125-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0288-R02-AC-001: Lose the response after provider acceptance

*   **Given** a provider that accepted a message while the response was lost
*   **When** the system retries and the client catches up
*   **Then** no blind resend occurs
*   **And** authenticated status resolves the same account, recipient and template operation
*   **And** authorized in-app catch-up still works
*   **And** the outcome is recorded against `BP-BLUEPRINT-0288-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0409-R01-AC-001: Restart one of two backend instances after event publication

*   **Given** two backend instances and an event published before one restarts
*   **When** one instance is restarted and the client polls
*   **Then** authorized polling catches up from the durable cursor history
*   **And** this holds even when the push was lost
*   **And** the outcome is recorded against `BP-BLUEPRINT-0409-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0410-AC-001: Revoke a resource relationship before polling an already-stored event

*   **Given** an event already stored for a resource relationship that is later revoked
*   **When** the client polls before retrieving it
*   **Then** retrieval denies
*   **And** a retained payload cannot supply past authority
*   **And** the outcome is recorded against `BP-BLUEPRINT-0410-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-PUSH-WAKE-AC-001: Wrong/stale device token, logged-out/revoked principal, duplicate/out-of-order/missing push

*   **Given** a registered device token bound to a principal, tenant and environment, and an enabled event class
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** a wrong or stale device token, a logged-out or revoked principal, duplicate, out-of-order and missing push, and a provider outage occur
*   **Then** no payload is rendered as truth
*   **And** authoritative catch-up is never skipped
*   **And** the outcome is recorded against `BP-PUSH-WAKE-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0016-R02-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention

*   **Given** a registered device token bound to a principal, tenant and environment, and an enabled event class
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** an event is created on instance A, polled on B, and the client reconnects beyond retention
*   **Then** the response is the authorized event or an explicit full resync
*   **And** a missing push cannot lose business truth
*   **And** the outcome is recorded against `BP-BLUEPRINT-0016-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0287-R03-AC-001: Provider accepted, push wake and authenticated read generate three different states

*   **Given** a registered device token bound to a principal, tenant and environment, and an enabled event class
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** provider acceptance, push wake and authenticated read occur, and callbacks are reordered
*   **Then** they generate three different states
*   **And** callback reordering cannot skip eligibility or invent acknowledgement
*   **And** the outcome is recorded against `BP-BLUEPRINT-0287-R03-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0293-R01-AC-001: A reused token from another tenant/environment receives no wake event

*   **Given** a registered device token bound to a principal, tenant and environment, and an enabled event class
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** a token reused from another tenant or environment is targeted, a user logs out, and the provider reports an invalid token
*   **Then** the foreign token receives no wake event
*   **And** logout and invalid-token feedback remove the binding
*   **And** payloads contain no learner or message content
*   **And** the outcome is recorded against `BP-BLUEPRINT-0293-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0409-R02-AC-001: Restart one of two backend instances after event publication

*   **Given** two backend instances and an event published before one restarts
*   **When** one instance is restarted and the client polls
*   **Then** authorized polling catches up from the durable cursor history
*   **And** this holds even when the push was lost
*   **And** the outcome is recorded against `BP-BLUEPRINT-0409-R02-AC-001` and its evidence appears in the Test Coverage Map

---

### US-26.6 — File bytes move only through the exact one-purpose capability; revocation boundaries are stated honestly

#### Scenario: BP-FILE-REVOCATION-BOUNDARY-AC-001: Tests revoke or narrow authority before issue, after direct-capability issue/before fetch

*   **Given** a direct capability and a NestJS proxy stream for the same object, and a revocation or narrowing of authority
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** authority is revoked or narrowed before issue, after direct-capability issue and before fetch, before the proxy's first byte, and between every supported proxy request, range and chunk boundary
*   **Then** renewal is denied and expiry/provider invalidation behaves as declared
*   **And** the proxy stops at the next boundary with profile-bounded buffered or in-flight exposure
*   **And** audit, UI and incident state are truthful
*   **And** no assertion treats issued capability bytes or already buffered, in-flight, downloaded, printed or shared bytes as recalled
*   **And** the outcome is recorded against `BP-FILE-REVOCATION-BOUNDARY-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0010-R02-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL

*   **Given** a direct capability and a NestJS proxy stream for the same object, and a revocation or narrowing of authority
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** the object, purpose or scope is changed, or Storage listing is called with an issued byte URL, and a proxy stream is revoked
*   **Then** the changed or listing request is denied
*   **And** the proxy stream stops at its next declared boundary
*   **And** delivered bytes are never claimed recalled
*   **And** the outcome is recorded against `BP-BLUEPRINT-0010-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0097-R02-AC-001: Revoke after capability issue or provider initiation

*   **Given** a direct capability and a NestJS proxy stream for the same object, and a revocation or narrowing of authority
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** authority is revoked after a capability is issued or after provider initiation
*   **Then** renewal and new work are denied
*   **And** a selected proxy applies its next-boundary cutoff
*   **And** authorized reconciliation of prior effects is retained
*   **And** the outcome is recorded against `BP-BLUEPRINT-0097-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0427-AC-001: Leak/replay a file capability and request a held or withdrawn object

*   **Given** a direct capability and a NestJS proxy stream for the same object, and a revocation or narrowing of authority
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** a file capability is leaked and replayed and a held or withdrawn object is requested
*   **Then** behavior matches the declared expiry and reauthorization boundary
*   **And** no object is publicly accessible
*   **And** the outcome is recorded against `BP-BLUEPRINT-0427-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-FILE-TRANSFER-AC-001: Object/caller/scope swap, byte/range mismatch, interruption, process restart

*   **Given** a file reservation issued by NestJS for one purpose, object and caller, with a one-purpose capability or proxy
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** the object, caller or scope is swapped, bytes or range mismatch, the transfer is interrupted, the process restarts, a capability is replayed or expires, or the provider loses the object
*   **Then** access never widens and nothing implies confirmation
*   **And** only a non-authorizing reference or checkpoint persists
*   **And** reacquiring a capability obeys `BP-FILE-CAPABILITY-CUSTODY-001` under current authority
*   **And** the outcome is recorded against `BP-FILE-TRANSFER-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0010-R01-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL

*   **Given** a file reservation issued by NestJS for one purpose, object and caller, with a one-purpose capability or proxy
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** the object, purpose or scope is changed, or Storage listing is called with an issued byte URL, and a proxy stream is revoked
*   **Then** the changed or listing request is denied
*   **And** the proxy stream stops at its next declared boundary
*   **And** delivered bytes are never claimed recalled
*   **And** the outcome is recorded against `BP-BLUEPRINT-0010-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0327-R02-AC-001: A client cannot choose/persist bucket paths or signed capabilities

*   **Given** a file reservation issued by NestJS for one purpose, object and caller, with a one-purpose capability or proxy
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** a client tries to choose or persist a bucket path or signed capability, and a file is confirmed, scanned and attached
*   **Then** the client cannot choose or persist them
*   **And** exact bytes confirm only to quarantine, a failed scan never becomes usable, and a usable file requires a new attachment authorization
*   **And** the outcome is recorded against `BP-BLUEPRINT-0327-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0328-R01-AC-001: A single PUT success cannot close path/capability custody defects or imply resumability

*   **Given** a file reservation issued by NestJS for one purpose, object and caller, with a one-purpose capability or proxy
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** a single PUT succeeds, and separately a resumable claim is made
*   **Then** the PUT success does not close path/capability custody defects or imply resumability
*   **And** a resumable claim requires fresh-process acknowledged-offset recovery and one confirmed immutable object
*   **And** the outcome is recorded against `BP-BLUEPRINT-0328-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0398-AC-001: Use provider-shaped URL text in an issued capability, then test persistence/log/export

*   **Given** a file reservation issued by NestJS for one purpose, object and caller, with a one-purpose capability or proxy
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** provider-shaped URL text appears in an issued capability and persistence, logs and exports are then inspected
*   **Then** the transient transfer may use the URL
*   **And** business metadata and client queues cannot retain that authority-bearing URL
*   **And** the outcome is recorded against `BP-BLUEPRINT-0398-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0480-R02-AC-001: Walk every file edge and attempt RESERVED-to-USABLE or QUARANTINED-to-attached shortcuts

*   **Given** a file reservation issued by NestJS for one purpose, object and caller, with a one-purpose capability or proxy
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** every file edge is walked, RESERVED-to-USABLE and QUARANTINED-to-attached shortcuts are attempted, a reservation is abandoned, a scanned upload is rejected, and workers duplicate or provider responses are lost
*   **Then** confirmation, scan and attachment remain separately authorized transitions
*   **And** the abandoned reservation and the rejected upload each enter their declared cleanup path
*   **And** active references or legal hold deny purge
*   **And** duplicate workers and lost responses reconcile the same exact object without false purge or deletion of another object
*   **And** the outcome is recorded against `BP-BLUEPRINT-0480-R02-AC-001` and its evidence appears in the Test Coverage Map

---

### US-26.7 — No capability activates without lawful, jurisdiction-specific evidence

#### Scenario: BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-LEGAL-001)

*   **Given** a capability that depends on legal, privacy, residency or provider evidence for one jurisdiction and data class
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** provider, legal or operations evidence is missing, expired, contradictory, sandbox-only, unhealthy or unverified, or credentials are revoked or compromised, authority is stale, provider/account mismatch or configuration drift occurs, or audit-receipt retention fails
*   **Then** the dependent capability cannot enable or initiate new effects
*   **And** unrelated safe capabilities stay available
*   **And** the least-privileged reconciliation and containment path for an already initiated effect remains available
*   **And** the outcome is recorded against `BP-GATE-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0014-R02-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow

*   **Given** a capability that depends on legal, privacy, residency or provider evidence for one jurisdiction and data class
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** a multi-region or dedicated-tenant proposal lacks consistency, data-flow, failover or restore evidence, and the legal matrix has no entry for it
*   **Then** it does not become an enabled topology and no residency claim is made
*   **And** the outcome is recorded against `BP-BLUEPRINT-0014-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0094-R01-AC-001: Change data_region without deployment/provider migration

*   **Given** a capability that depends on legal, privacy, residency or provider evidence for one jurisdiction and data class
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** `data_region` is changed without any deployment or provider migration
*   **Then** no residency claim changes
*   **And** activation requires contracts and configuration covering primary, backup and subprocessors
*   **And** the outcome is recorded against `BP-BLUEPRINT-0094-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0095-R01-AC-001: A network expansion missing processor/backup/transfer evidence cannot imply a regional replica

*   **Given** a capability that depends on legal, privacy, residency or provider evidence for one jurisdiction and data class
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** a network expansion lacks processor, backup or transfer evidence
*   **Then** it cannot imply a regional replica or a lawful cross-border flow merely from consent or a domain wildcard
*   **And** the outcome is recorded against `BP-BLUEPRINT-0095-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0157-R02-AC-001: Emit login/recovery events with seeded raw email/phone/IP/token

*   **Given** a capability that depends on legal, privacy, residency or provider evidence for one jurisdiction and data class
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** login and recovery events are emitted with seeded raw email, phone, IP and token
*   **Then** only approved transformed fields survive
*   **And** expiry follows the selected data-class schedule, not a fixed two-year default
*   **And** the outcome is recorded against `BP-BLUEPRINT-0157-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0169-R01-AC-001: Reject an activity/clinic/library/boarding operation proposal missing its actors

*   **Given** a capability that depends on legal, privacy, residency or provider evidence for one jurisdiction and data class
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** an activity, clinic, library or boarding operation proposal lacks its actors, privacy partition, adverse transitions, offline envelope or manual recovery
*   **Then** it is rejected
*   **And** sibling file, money and provider effects require separate accepted dependencies
*   **And** the outcome is recorded against `BP-BLUEPRINT-0169-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0201-R02-AC-001: Without field-specific necessity/basis/timing/audience approval

*   **Given** no field-specific necessity, basis, timing or audience approval
*   **When** religion, health, ethnicity, family-finance or photograph inputs are offered at intake
*   **Then** they are absent from intake, the reviewer packet and scoring
*   **And** unknown fields reject safely
*   **And** the outcome is recorded against `BP-BLUEPRINT-0201-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0207-R02-AC-001: Omit unapproved financial/clinical/conduct evidence from a handover packet and prevent debt/library

*   **Given** a capability that depends on legal, privacy, residency or provider evidence for one jurisdiction and data class
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** a handover packet is assembled and a debt or library clearance is evaluated
*   **Then** unapproved financial, clinical and conduct evidence is omitted
*   **And** clearance cannot withhold lawful records without specific proportionate authority
*   **And** the outcome is recorded against `BP-BLUEPRINT-0207-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0214-R05-AC-001: An application/health/identity document cannot attach after confirm alone or expose a separate

*   **Given** a capability that depends on legal, privacy, residency or provider evidence for one jurisdiction and data class
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** an application, health or identity document is confirmed
*   **Then** it cannot attach after confirm alone and exposes no separate provider path
*   **And** each field and object has purpose, recipients, retention and a current-authority read
*   **And** the outcome is recorded against `BP-BLUEPRINT-0214-R05-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0217-R01-AC-001: A deployment lacking an effective employer/country/contract rule cannot use sample leave, tax

*   **Given** a deployment with no effective employer, country or contract rule
*   **When** leave, tax, age or notice calculations are attempted
*   **Then** sample constants cannot be used
*   **And** configuration provenance must identify the actual authority
*   **And** the outcome is recorded against `BP-BLUEPRINT-0217-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0224-R01-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo

*   **Given** no field-specific necessity, timing, reviewer or fairness authority
*   **When** protected traits, photo, family or health, credit and social-media fields are offered
*   **Then** they stay absent from intake and reviewer packets
*   **And** unexpected inputs reject safely
*   **And** the outcome is recorded against `BP-BLUEPRINT-0224-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0233-R01-AC-001: Attempt pay calculation with missing/expired employer-country

*   **Given** a capability that depends on legal, privacy, residency or provider evidence for one jurisdiction and data class
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** pay calculation is attempted with missing or expired employer-country earnings, tax, contribution, rounding or rule provenance
*   **Then** the authoritative run is refused
*   **And** the missing inputs are identified
*   **And** the approved manual recovery is exposed
*   **And** the outcome is recorded against `BP-BLUEPRINT-0233-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0348-R01-AC-001: A generic law name, guessed breach deadline or advertised provider region cannot prove

*   **Given** a capability that depends on legal, privacy, residency or provider evidence for one jurisdiction and data class
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** a profile cites a generic law name, a guessed breach deadline or an advertised provider region
*   **Then** none of them proves compliance or residency
*   **And** the profile requires the actual controller and data-class purpose, transfer, retention and rights decisions
*   **And** the outcome is recorded against `BP-BLUEPRINT-0348-R01-AC-001` and its evidence appears in the Test Coverage Map

---

### US-26.8 — Operational readiness is proved on the exact artifact, not inferred from green components

#### Scenario: BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-OPS-READINESS-001)

*   **Given** a release profile and the exact deployed artifact with its operations evidence
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** provider, legal or operations evidence is missing, expired, contradictory, sandbox-only, unhealthy or unverified, or credentials are revoked or compromised, authority is stale, provider/account mismatch or configuration drift occurs, or audit-receipt retention fails
*   **Then** the dependent capability cannot enable or initiate new effects
*   **And** unrelated safe capabilities stay available
*   **And** the least-privileged reconciliation and containment path for an already initiated effect remains available
*   **And** the outcome is recorded against `BP-GATE-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0012-R01-AC-001: End one application instance after durable job claim and use another to reconcile

*   **Given** a release profile and the exact deployed artifact with its operations evidence
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** one application instance is ended after a durable job claim and another instance reconciles
*   **Then** the job completes on the second instance
*   **And** no production correctness path depends on Render, Docker hosting or process memory
*   **And** the outcome is recorded against `BP-BLUEPRINT-0012-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0013-R02-AC-001: Omit project/team/plan, origin, region or cron-limit evidence from an artifact proposal

*   **Given** a release profile and the exact deployed artifact with its operations evidence
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** an artifact proposal omits project, team, plan, origin, region or cron-limit evidence
*   **Then** readiness is rejected
*   **And** a configured hostname alone cannot pass TLS/ownership checks
*   **And** the outcome is recorded against `BP-BLUEPRINT-0013-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0014-R01-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow

*   **Given** a release profile and the exact deployed artifact with its operations evidence
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** a multi-region or dedicated-tenant proposal lacks consistency, data-flow, failover or restore evidence
*   **Then** it does not become an enabled topology
*   **And** the outcome is recorded against `BP-BLUEPRINT-0014-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0027-R01-AC-001: Inject queue delay, provider outage and restore corruption

*   **Given** a release profile and the exact deployed artifact with its operations evidence
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** queue delay, a provider outage and restore corruption are injected
*   **Then** alerts fire with bounded redacted fields
*   **And** application recovery is demonstrated, not merely a successful backup job
*   **And** the outcome is recorded against `BP-BLUEPRINT-0027-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0028-R01-AC-001: A local green artifact without signing/domain/provider/legal/activation receipts cannot be labelled

*   **Given** a local green artifact without signing, domain, provider, legal or activation receipts
*   **When** it is labelled for release
*   **Then** it cannot be labelled release-ready or production-complete
*   **And** the outcome is recorded against `BP-BLUEPRINT-0028-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0075-R01-AC-001: Restore an exact backup, execute authorized application reads/writes and bounded counts

*   **Given** a release profile and the exact deployed artifact with its operations evidence
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** an exact backup is restored, authorized application reads and writes and bounded counts are executed, and schema, OpenAPI and both projections are compared
*   **Then** readiness passes only if application recovery and the comparison succeed
*   **And** provider job success alone fails
*   **And** the outcome is recorded against `BP-BLUEPRINT-0075-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0094-R02-AC-001: Change data_region without deployment/provider migration

*   **Given** a release profile and the exact deployed artifact with its operations evidence
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** `data_region` is changed without any deployment or provider migration
*   **Then** no residency claim changes
*   **And** activation requires contracts and configuration covering primary, backup and subprocessors
*   **And** the outcome is recorded against `BP-BLUEPRINT-0094-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0158-R01-AC-001: Inspect authenticated JSON, error, redirect, static and download responses through Vercel

*   **Given** a release profile and the exact deployed artifact with its operations evidence
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** authenticated JSON, error, redirect, static and download responses are inspected through Vercel and no-store, CSP, CORS or the HSTS subdomain assumption is removed
*   **Then** the target-path checks fail
*   **And** an unsupported HSTS subdomain assumption fails
*   **And** the outcome is recorded against `BP-BLUEPRINT-0158-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0280-R02-AC-001: A synthetic indeterminate payment and callback authentication failure trigger distinct redacted

*   **Given** a release profile and the exact deployed artifact with its operations evidence
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, revoked and cross-tenant actors on a two-instance deployment
*   **When** a synthetic indeterminate payment and a callback authentication failure are triggered
*   **Then** two distinct redacted alerts with owners fire
*   **And** a sandbox or green UI cannot yield a live settlement readiness receipt
*   **And** the outcome is recorded against `BP-BLUEPRINT-0280-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0379-R01-AC-001: A green component test cannot claim user success

*   **Given** green component tests
*   **When** user success is claimed
*   **Then** the claim is rejected without exact deployed-journey synthetics, approved outcome signals, a rollback/disable rehearsal and an observation window
*   **And** the claim supports only its actual environment
*   **And** the outcome is recorded against `BP-BLUEPRINT-0379-R01-AC-001` and its evidence appears in the Test Coverage Map

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows, in the same order, are in `features/anchors/BPA-NATIVE-SESSION-CUSTODY.json`. D1 rows are specification traces; D2-D5 rows are executable. Anchors whose file is not in the task's declared write paths are listed under `new_paths` in the anchors file and in the open items of this feature.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves rollback-before-effect or durable pre-attempt | D1 | `BP-AUDIT-ATOMICITY-001` | `BP-AUDIT-WRITE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0015-R01-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance | D1 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0015-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0067-R02-AC-001: After a leased job's worker dies, another instance claims only the expired generation | D1 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0067-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0068-R01-AC-001: Inject audit insertion failure into reversible mutation | D1 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0068-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0200-R04-AC-001: Inject audit/outbox failure at submission/decision/response/reservation boundaries | D1 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0200-R04-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0203-R03-AC-001: Race dispute/narrow/revoke with audit failure and queued disclosure | D1 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0203-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0301-R01-AC-001: Kill a Vercel worker before and after provider effect | D1 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0301-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0011-AC-001: Remove tenant, school or resource predicates separately from reads/counts/writes | D1 | `BP-BLUEPRINT-0011-001` | `BP-BLUEPRINT-0011-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EVENT-FEED-READ-AC-001: Multi-instance publication, cursor tamper/scope swap, duplicate/order gap | D1 | `BP-EVENT-FEED-READ-001` | `BP-EVENT-FEED-READ-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0016-R01-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention | D1 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0016-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0061-R01-AC-001: Publish on one instance, restart and poll from another | D1 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0061-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0125-R02-AC-001: Revoke on A while B serves cached authorization and cursor polls | D1 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0125-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0288-R02-AC-001: Lose the response after provider acceptance | D1 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0288-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0409-R01-AC-001: Restart one of two backend instances after event publication | D1 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0409-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0410-AC-001: Revoke a resource relationship before polling an already-stored event | D1 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0410-AC-001` | `SPEC-CASE requirement-trace` |
| BP-FILE-REVOCATION-BOUNDARY-AC-001: Tests revoke or narrow authority before issue, after direct-capability issue/before fetch | D1 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-FILE-REVOCATION-BOUNDARY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0010-R02-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL | D1 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-BLUEPRINT-0010-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0097-R02-AC-001: Revoke after capability issue or provider initiation | D1 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-BLUEPRINT-0097-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0427-AC-001: Leak/replay a file capability and request a held or withdrawn object | D1 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-BLUEPRINT-0427-AC-001` | `SPEC-CASE requirement-trace` |
| BP-FILE-TRANSFER-AC-001: Object/caller/scope swap, byte/range mismatch, interruption, process restart | D1 | `BP-FILE-TRANSFER-001` | `BP-FILE-TRANSFER-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0010-R01-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL | D1 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0010-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0327-R02-AC-001: A client cannot choose/persist bucket paths or signed capabilities | D1 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0327-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0328-R01-AC-001: A single PUT success cannot close path/capability custody defects or imply resumability | D1 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0328-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0398-AC-001: Use provider-shaped URL text in an issued capability, then test persistence/log/export | D1 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0398-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0480-R02-AC-001: Walk every file edge and attempt RESERVED-to-USABLE or QUARANTINED-to-attached shortcuts | D1 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0480-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-IDENTIFIER-CONTRACT-AC-001: Contract/schema and behavioral mutation tests swap/reuse/omit each identifier | D1 | `BP-IDENTIFIER-CONTRACT-001` | `BP-IDENTIFIER-CONTRACT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0015-R02-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance | D1 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0015-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0021-R01-AC-001: Swap catalogue type, intent, request, key or server effect ID and reject malformed binding | D1 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0021-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0066-R01-AC-001: Replay identical intent through a route alias and observe the same result | D1 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0066-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0067-R01-AC-001: After a leased job's worker dies, another instance claims only the expired generation | D1 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0067-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-LEGAL-001) | D1 | `BP-LEGAL-001` | `BP-GATE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0014-R02-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow | D1 | `BP-LEGAL-001` | `BP-BLUEPRINT-0014-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0094-R01-AC-001: Change data_region without deployment/provider migration | D1 | `BP-LEGAL-001` | `BP-BLUEPRINT-0094-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0095-R01-AC-001: A network expansion missing processor/backup/transfer evidence cannot imply a regional replica | D1 | `BP-LEGAL-001` | `BP-BLUEPRINT-0095-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0157-R02-AC-001: Emit login/recovery events with seeded raw email/phone/IP/token | D1 | `BP-LEGAL-001` | `BP-BLUEPRINT-0157-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0169-R01-AC-001: Reject an activity/clinic/library/boarding operation proposal missing its actors | D1 | `BP-LEGAL-001` | `BP-BLUEPRINT-0169-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0201-R02-AC-001: Without field-specific necessity/basis/timing/audience approval | D1 | `BP-LEGAL-001` | `BP-BLUEPRINT-0201-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0207-R02-AC-001: Omit unapproved financial/clinical/conduct evidence from a handover packet and prevent debt/library | D1 | `BP-LEGAL-001` | `BP-BLUEPRINT-0207-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0214-R05-AC-001: An application/health/identity document cannot attach after confirm alone or expose a separate | D1 | `BP-LEGAL-001` | `BP-BLUEPRINT-0214-R05-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0217-R01-AC-001: A deployment lacking an effective employer/country/contract rule cannot use sample leave, tax | D1 | `BP-LEGAL-001` | `BP-BLUEPRINT-0217-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0224-R01-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo | D1 | `BP-LEGAL-001` | `BP-BLUEPRINT-0224-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0233-R01-AC-001: Attempt pay calculation with missing/expired employer-country | D1 | `BP-LEGAL-001` | `BP-BLUEPRINT-0233-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0348-R01-AC-001: A generic law name, guessed breach deadline or advertised provider region cannot prove | D1 | `BP-LEGAL-001` | `BP-BLUEPRINT-0348-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-NATIVE-PROVIDER-CUSTODY-AC-001: For the proposed refresh-only design, inspect platform storage after login, refresh | D1 | `BP-NATIVE-PROVIDER-CUSTODY-001` | `BP-NATIVE-PROVIDER-CUSTODY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-OPS-READINESS-001) | D1 | `BP-OPS-READINESS-001` | `BP-GATE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0012-R01-AC-001: End one application instance after durable job claim and use another to reconcile | D1 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0012-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0013-R02-AC-001: Omit project/team/plan, origin, region or cron-limit evidence from an artifact proposal | D1 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0013-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0014-R01-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow | D1 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0014-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0027-R01-AC-001: Inject queue delay, provider outage and restore corruption | D1 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0027-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0028-R01-AC-001: A local green artifact without signing/domain/provider/legal/activation receipts cannot be labelled | D1 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0028-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0075-R01-AC-001: Restore an exact backup, execute authorized application reads/writes and bounded counts | D1 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0075-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0094-R02-AC-001: Change data_region without deployment/provider migration | D1 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0094-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0158-R01-AC-001: Inspect authenticated JSON, error, redirect, static and download responses through Vercel | D1 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0158-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0280-R02-AC-001: A synthetic indeterminate payment and callback authentication failure trigger distinct redacted | D1 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0280-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0379-R01-AC-001: A green component test cannot claim user success | D1 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0379-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PUSH-WAKE-AC-001: Wrong/stale device token, logged-out/revoked principal, duplicate/out-of-order/missing push | D1 | `BP-PUSH-WAKE-001` | `BP-PUSH-WAKE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0016-R02-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention | D1 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0016-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0287-R03-AC-001: Provider accepted, push wake and authenticated read generate three different states | D1 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0287-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0293-R01-AC-001: A reused token from another tenant/environment receives no wake event | D1 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0293-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0409-R02-AC-001: Restart one of two backend instances after event publication | D1 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0409-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves rollback-before-effect or durable pre-attempt | D2 | `BP-AUDIT-ATOMICITY-001` | `BP-AUDIT-WRITE-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves rollback-before-effect or durable pre-attempt` |
| BP-BLUEPRINT-0015-R01-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance | D2 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0015-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0015-R01-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance` |
| BP-BLUEPRINT-0067-R02-AC-001: After a leased job's worker dies, another instance claims only the expired generation | D2 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0067-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0067-R02-AC-001: After a leased job's worker dies, another instance claims only the expired generation` |
| BP-BLUEPRINT-0068-R01-AC-001: Inject audit insertion failure into reversible mutation | D2 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0068-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0068-R01-AC-001: Inject audit insertion failure into reversible mutation` |
| BP-BLUEPRINT-0200-R04-AC-001: Inject audit/outbox failure at submission/decision/response/reservation boundaries | D2 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0200-R04-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0200-R04-AC-001: Inject audit/outbox failure at submission/decision/response/reservation boundaries` |
| BP-BLUEPRINT-0203-R03-AC-001: Race dispute/narrow/revoke with audit failure and queued disclosure | D2 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0203-R03-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0203-R03-AC-001: Race dispute/narrow/revoke with audit failure and queued disclosure` |
| BP-BLUEPRINT-0301-R01-AC-001: Kill a Vercel worker before and after provider effect | D2 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0301-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0301-R01-AC-001: Kill a Vercel worker before and after provider effect` |
| BP-BLUEPRINT-0011-AC-001: Remove tenant, school or resource predicates separately from reads/counts/writes | D2 | `BP-BLUEPRINT-0011-001` | `BP-BLUEPRINT-0011-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0011-AC-001: Remove tenant, school or resource predicates separately from reads/counts/writes` |
| BP-EVENT-FEED-READ-AC-001: Multi-instance publication, cursor tamper/scope swap, duplicate/order gap | D2 | `BP-EVENT-FEED-READ-001` | `BP-EVENT-FEED-READ-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-EVENT-FEED-READ-AC-001: Multi-instance publication, cursor tamper/scope swap, duplicate/order gap` |
| BP-BLUEPRINT-0016-R01-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention | D2 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0016-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0016-R01-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention` |
| BP-BLUEPRINT-0061-R01-AC-001: Publish on one instance, restart and poll from another | D2 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0061-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0061-R01-AC-001: Publish on one instance, restart and poll from another` |
| BP-BLUEPRINT-0125-R02-AC-001: Revoke on A while B serves cached authorization and cursor polls | D2 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0125-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0125-R02-AC-001: Revoke on A while B serves cached authorization and cursor polls` |
| BP-BLUEPRINT-0288-R02-AC-001: Lose the response after provider acceptance | D2 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0288-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0288-R02-AC-001: Lose the response after provider acceptance` |
| BP-BLUEPRINT-0409-R01-AC-001: Restart one of two backend instances after event publication | D2 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0409-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0409-R01-AC-001: Restart one of two backend instances after event publication` |
| BP-BLUEPRINT-0410-AC-001: Revoke a resource relationship before polling an already-stored event | D2 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0410-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0410-AC-001: Revoke a resource relationship before polling an already-stored event` |
| BP-FILE-REVOCATION-BOUNDARY-AC-001: Tests revoke or narrow authority before issue, after direct-capability issue/before fetch | D2 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-FILE-REVOCATION-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-FILE-REVOCATION-BOUNDARY-AC-001: Tests revoke or narrow authority before issue, after direct-capability issue/before fetch` |
| BP-BLUEPRINT-0010-R02-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL | D2 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-BLUEPRINT-0010-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0010-R02-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL` |
| BP-BLUEPRINT-0097-R02-AC-001: Revoke after capability issue or provider initiation | D2 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-BLUEPRINT-0097-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0097-R02-AC-001: Revoke after capability issue or provider initiation` |
| BP-BLUEPRINT-0427-AC-001: Leak/replay a file capability and request a held or withdrawn object | D2 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-BLUEPRINT-0427-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0427-AC-001: Leak/replay a file capability and request a held or withdrawn object` |
| BP-FILE-TRANSFER-AC-001: Object/caller/scope swap, byte/range mismatch, interruption, process restart | D2 | `BP-FILE-TRANSFER-001` | `BP-FILE-TRANSFER-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-FILE-TRANSFER-AC-001: Object/caller/scope swap, byte/range mismatch, interruption, process restart` |
| BP-BLUEPRINT-0010-R01-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL | D2 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0010-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0010-R01-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL` |
| BP-BLUEPRINT-0327-R02-AC-001: A client cannot choose/persist bucket paths or signed capabilities | D2 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0327-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0327-R02-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0328-R01-AC-001: A single PUT success cannot close path/capability custody defects or imply resumability | D2 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0328-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0328-R01-AC-001: A single PUT success cannot close path/capability custody defects or imply resumability` |
| BP-BLUEPRINT-0398-AC-001: Use provider-shaped URL text in an issued capability, then test persistence/log/export | D2 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0398-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0398-AC-001: Use provider-shaped URL text in an issued capability, then test persistence/log/export` |
| BP-BLUEPRINT-0480-R02-AC-001: Walk every file edge and attempt RESERVED-to-USABLE or QUARANTINED-to-attached shortcuts | D2 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0480-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0480-R02-AC-001: Walk every file edge and attempt RESERVED-to-USABLE or QUARANTINED-to-attached shortcuts` |
| BP-IDENTIFIER-CONTRACT-AC-001: Contract/schema and behavioral mutation tests swap/reuse/omit each identifier | D2 | `BP-IDENTIFIER-CONTRACT-001` | `BP-IDENTIFIER-CONTRACT-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-IDENTIFIER-CONTRACT-AC-001: Contract/schema and behavioral mutation tests swap/reuse/omit each identifier` |
| BP-BLUEPRINT-0015-R02-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance | D2 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0015-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0015-R02-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance` |
| BP-BLUEPRINT-0021-R01-AC-001: Swap catalogue type, intent, request, key or server effect ID and reject malformed binding | D2 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0021-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0021-R01-AC-001: Swap catalogue type, intent, request, key or server effect ID and reject malformed binding` |
| BP-BLUEPRINT-0066-R01-AC-001: Replay identical intent through a route alias and observe the same result | D2 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0066-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0066-R01-AC-001: Replay identical intent through a route alias and observe the same result` |
| BP-BLUEPRINT-0067-R01-AC-001: After a leased job's worker dies, another instance claims only the expired generation | D2 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0067-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0067-R01-AC-001: After a leased job's worker dies, another instance claims only the expired generation` |
| BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-LEGAL-001) | D2 | `BP-LEGAL-001` | `BP-GATE-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-LEGAL-001)` |
| BP-BLUEPRINT-0014-R02-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow | D2 | `BP-LEGAL-001` | `BP-BLUEPRINT-0014-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0014-R02-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow` |
| BP-BLUEPRINT-0094-R01-AC-001: Change data_region without deployment/provider migration | D2 | `BP-LEGAL-001` | `BP-BLUEPRINT-0094-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0094-R01-AC-001: Change data_region without deployment/provider migration` |
| BP-BLUEPRINT-0095-R01-AC-001: A network expansion missing processor/backup/transfer evidence cannot imply a regional replica | D2 | `BP-LEGAL-001` | `BP-BLUEPRINT-0095-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0095-R01-AC-001: A network expansion missing processor/backup/transfer evidence cannot imply a regional replica` |
| BP-BLUEPRINT-0157-R02-AC-001: Emit login/recovery events with seeded raw email/phone/IP/token | D2 | `BP-LEGAL-001` | `BP-BLUEPRINT-0157-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0157-R02-AC-001: Emit login/recovery events with seeded raw email/phone/IP/token` |
| BP-BLUEPRINT-0169-R01-AC-001: Reject an activity/clinic/library/boarding operation proposal missing its actors | D2 | `BP-LEGAL-001` | `BP-BLUEPRINT-0169-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0169-R01-AC-001: Reject an activity/clinic/library/boarding operation proposal missing its actors` |
| BP-BLUEPRINT-0201-R02-AC-001: Without field-specific necessity/basis/timing/audience approval | D2 | `BP-LEGAL-001` | `BP-BLUEPRINT-0201-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0201-R02-AC-001: Without field-specific necessity/basis/timing/audience approval` |
| BP-BLUEPRINT-0207-R02-AC-001: Omit unapproved financial/clinical/conduct evidence from a handover packet and prevent debt/library | D2 | `BP-LEGAL-001` | `BP-BLUEPRINT-0207-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0207-R02-AC-001: Omit unapproved financial/clinical/conduct evidence from a handover packet and prevent debt/library` |
| BP-BLUEPRINT-0214-R05-AC-001: An application/health/identity document cannot attach after confirm alone or expose a separate | D2 | `BP-LEGAL-001` | `BP-BLUEPRINT-0214-R05-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0214-R05-AC-001: An application/health/identity document cannot attach after confirm alone or expose a separate` |
| BP-BLUEPRINT-0217-R01-AC-001: A deployment lacking an effective employer/country/contract rule cannot use sample leave, tax | D2 | `BP-LEGAL-001` | `BP-BLUEPRINT-0217-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0217-R01-AC-001: A deployment lacking an effective employer/country/contract rule cannot use sample leave, tax` |
| BP-BLUEPRINT-0224-R01-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo | D2 | `BP-LEGAL-001` | `BP-BLUEPRINT-0224-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0224-R01-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo` |
| BP-BLUEPRINT-0233-R01-AC-001: Attempt pay calculation with missing/expired employer-country | D2 | `BP-LEGAL-001` | `BP-BLUEPRINT-0233-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0233-R01-AC-001: Attempt pay calculation with missing/expired employer-country` |
| BP-BLUEPRINT-0348-R01-AC-001: A generic law name, guessed breach deadline or advertised provider region cannot prove | D2 | `BP-LEGAL-001` | `BP-BLUEPRINT-0348-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0348-R01-AC-001: A generic law name, guessed breach deadline or advertised provider region cannot prove` |
| BP-NATIVE-PROVIDER-CUSTODY-AC-001: For the proposed refresh-only design, inspect platform storage after login, refresh | D2 | `BP-NATIVE-PROVIDER-CUSTODY-001` | `BP-NATIVE-PROVIDER-CUSTODY-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-NATIVE-PROVIDER-CUSTODY-AC-001: For the proposed refresh-only design, inspect platform storage after login, refresh` |
| BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-OPS-READINESS-001) | D2 | `BP-OPS-READINESS-001` | `BP-GATE-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-OPS-READINESS-001)` |
| BP-BLUEPRINT-0012-R01-AC-001: End one application instance after durable job claim and use another to reconcile | D2 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0012-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0012-R01-AC-001: End one application instance after durable job claim and use another to reconcile` |
| BP-BLUEPRINT-0013-R02-AC-001: Omit project/team/plan, origin, region or cron-limit evidence from an artifact proposal | D2 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0013-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0013-R02-AC-001: Omit project/team/plan, origin, region or cron-limit evidence from an artifact proposal` |
| BP-BLUEPRINT-0014-R01-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow | D2 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0014-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0014-R01-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow` |
| BP-BLUEPRINT-0027-R01-AC-001: Inject queue delay, provider outage and restore corruption | D2 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0027-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0027-R01-AC-001: Inject queue delay, provider outage and restore corruption` |
| BP-BLUEPRINT-0028-R01-AC-001: A local green artifact without signing/domain/provider/legal/activation receipts cannot be labelled | D2 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0028-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0028-R01-AC-001: A local green artifact without signing/domain/provider/legal/activation receipts cannot be labelled` |
| BP-BLUEPRINT-0075-R01-AC-001: Restore an exact backup, execute authorized application reads/writes and bounded counts | D2 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0075-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0075-R01-AC-001: Restore an exact backup, execute authorized application reads/writes and bounded counts` |
| BP-BLUEPRINT-0094-R02-AC-001: Change data_region without deployment/provider migration | D2 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0094-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0094-R02-AC-001: Change data_region without deployment/provider migration` |
| BP-BLUEPRINT-0158-R01-AC-001: Inspect authenticated JSON, error, redirect, static and download responses through Vercel | D2 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0158-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0158-R01-AC-001: Inspect authenticated JSON, error, redirect, static and download responses through Vercel` |
| BP-BLUEPRINT-0280-R02-AC-001: A synthetic indeterminate payment and callback authentication failure trigger distinct redacted | D2 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0280-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0280-R02-AC-001: A synthetic indeterminate payment and callback authentication failure trigger distinct redacted` |
| BP-BLUEPRINT-0379-R01-AC-001: A green component test cannot claim user success | D2 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0379-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0379-R01-AC-001: A green component test cannot claim user success` |
| BP-PUSH-WAKE-AC-001: Wrong/stale device token, logged-out/revoked principal, duplicate/out-of-order/missing push | D2 | `BP-PUSH-WAKE-001` | `BP-PUSH-WAKE-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-PUSH-WAKE-AC-001: Wrong/stale device token, logged-out/revoked principal, duplicate/out-of-order/missing push` |
| BP-BLUEPRINT-0016-R02-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention | D2 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0016-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0016-R02-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention` |
| BP-BLUEPRINT-0287-R03-AC-001: Provider accepted, push wake and authenticated read generate three different states | D2 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0287-R03-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0287-R03-AC-001: Provider accepted, push wake and authenticated read generate three different states` |
| BP-BLUEPRINT-0293-R01-AC-001: A reused token from another tenant/environment receives no wake event | D2 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0293-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0293-R01-AC-001: A reused token from another tenant/environment receives no wake event` |
| BP-BLUEPRINT-0409-R02-AC-001: Restart one of two backend instances after event publication | D2 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0409-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-policy-helper.spec.ts::policy: BP-BLUEPRINT-0409-R02-AC-001: Restart one of two backend instances after event publication` |
| BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves rollback-before-effect or durable pre-attempt | D3 | `BP-AUDIT-ATOMICITY-001` | `BP-AUDIT-WRITE-AC-001` | `JEST-CASE backend/src/auth/impersonation-audit.service.spec.ts::primitive: BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves rollback-before-effect or durable pre-attempt` |
| BP-BLUEPRINT-0015-R01-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance | D3 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0015-R01-AC-001` | `JEST-CASE backend/src/auth/passkey-ceremony-commit.spec.ts::primitive: BP-BLUEPRINT-0015-R01-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance` |
| BP-BLUEPRINT-0067-R02-AC-001: After a leased job's worker dies, another instance claims only the expired generation | D3 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0067-R02-AC-001` | `JEST-CASE backend/src/auth/bff-session-lifecycle.helper.spec.ts::primitive: BP-BLUEPRINT-0067-R02-AC-001: After a leased job's worker dies, another instance claims only the expired generation` |
| BP-BLUEPRINT-0068-R01-AC-001: Inject audit insertion failure into reversible mutation | D3 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0068-R01-AC-001` | `JEST-CASE backend/src/auth/impersonation.service.spec.ts::primitive: BP-BLUEPRINT-0068-R01-AC-001: Inject audit insertion failure into reversible mutation` |
| BP-BLUEPRINT-0200-R04-AC-001: Inject audit/outbox failure at submission/decision/response/reservation boundaries | D3 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0200-R04-AC-001` | `JEST-CASE backend/src/auth/signup-intents.service.spec.ts::primitive: BP-BLUEPRINT-0200-R04-AC-001: Inject audit/outbox failure at submission/decision/response/reservation boundaries` |
| BP-BLUEPRINT-0203-R03-AC-001: Race dispute/narrow/revoke with audit failure and queued disclosure | D3 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0203-R03-AC-001` | `JEST-CASE backend/src/auth/revoke-role-ceiling.spec.ts::primitive: BP-BLUEPRINT-0203-R03-AC-001: Race dispute/narrow/revoke with audit failure and queued disclosure` |
| BP-BLUEPRINT-0301-R01-AC-001: Kill a Vercel worker before and after provider effect | D3 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0301-R01-AC-001` | `JEST-CASE backend/src/auth/bff-session-lifecycle.helper.spec.ts::primitive: BP-BLUEPRINT-0301-R01-AC-001: Kill a Vercel worker before and after provider effect` |
| BP-BLUEPRINT-0011-AC-001: Remove tenant, school or resource predicates separately from reads/counts/writes | D3 | `BP-BLUEPRINT-0011-001` | `BP-BLUEPRINT-0011-AC-001` | `JEST-CASE backend/src/auth/auth-permission-organization-scope.spec.ts::primitive: BP-BLUEPRINT-0011-AC-001: Remove tenant, school or resource predicates separately from reads/counts/writes` |
| BP-EVENT-FEED-READ-AC-001: Multi-instance publication, cursor tamper/scope swap, duplicate/order gap | D3 | `BP-EVENT-FEED-READ-001` | `BP-EVENT-FEED-READ-AC-001` | `JEST-CASE backend/src/common/graph-event-feed-cursor.spec.ts::primitive: BP-EVENT-FEED-READ-AC-001: Multi-instance publication, cursor tamper/scope swap, duplicate/order gap` |
| BP-BLUEPRINT-0016-R01-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention | D3 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0016-R01-AC-001` | `JEST-CASE backend/src/common/graph-event-feed-cursor.spec.ts::primitive: BP-BLUEPRINT-0016-R01-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention` |
| BP-BLUEPRINT-0061-R01-AC-001: Publish on one instance, restart and poll from another | D3 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0061-R01-AC-001` | `JEST-CASE backend/src/common/graph-event-feed-cursor.spec.ts::primitive: BP-BLUEPRINT-0061-R01-AC-001: Publish on one instance, restart and poll from another` |
| BP-BLUEPRINT-0125-R02-AC-001: Revoke on A while B serves cached authorization and cursor polls | D3 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0125-R02-AC-001` | `JEST-CASE backend/src/auth/session-tracking.helper.spec.ts::primitive: BP-BLUEPRINT-0125-R02-AC-001: Revoke on A while B serves cached authorization and cursor polls` |
| BP-BLUEPRINT-0288-R02-AC-001: Lose the response after provider acceptance | D3 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0288-R02-AC-001` | `JEST-CASE backend/src/common/graph-event-feed-cursor.spec.ts::primitive: BP-BLUEPRINT-0288-R02-AC-001: Lose the response after provider acceptance` |
| BP-BLUEPRINT-0409-R01-AC-001: Restart one of two backend instances after event publication | D3 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0409-R01-AC-001` | `JEST-CASE backend/src/common/graph-event-feed-cursor.spec.ts::primitive: BP-BLUEPRINT-0409-R01-AC-001: Restart one of two backend instances after event publication` |
| BP-BLUEPRINT-0410-AC-001: Revoke a resource relationship before polling an already-stored event | D3 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0410-AC-001` | `JEST-CASE backend/src/common/graph-event-feed-cursor.spec.ts::primitive: BP-BLUEPRINT-0410-AC-001: Revoke a resource relationship before polling an already-stored event` |
| BP-FILE-REVOCATION-BOUNDARY-AC-001: Tests revoke or narrow authority before issue, after direct-capability issue/before fetch | D3 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-FILE-REVOCATION-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-file-revocation-boundary.spec.ts::primitive: BP-FILE-REVOCATION-BOUNDARY-AC-001: Tests revoke or narrow authority before issue, after direct-capability issue/before fetch` |
| BP-BLUEPRINT-0010-R02-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL | D3 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-BLUEPRINT-0010-R02-AC-001` | `JEST-CASE backend/src/common/graph-file-revocation-boundary.spec.ts::primitive: BP-BLUEPRINT-0010-R02-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL` |
| BP-BLUEPRINT-0097-R02-AC-001: Revoke after capability issue or provider initiation | D3 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-BLUEPRINT-0097-R02-AC-001` | `JEST-CASE backend/src/common/graph-file-revocation-boundary.spec.ts::primitive: BP-BLUEPRINT-0097-R02-AC-001: Revoke after capability issue or provider initiation` |
| BP-BLUEPRINT-0427-AC-001: Leak/replay a file capability and request a held or withdrawn object | D3 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-BLUEPRINT-0427-AC-001` | `JEST-CASE backend/src/common/graph-file-revocation-boundary.spec.ts::primitive: BP-BLUEPRINT-0427-AC-001: Leak/replay a file capability and request a held or withdrawn object` |
| BP-FILE-TRANSFER-AC-001: Object/caller/scope swap, byte/range mismatch, interruption, process restart | D3 | `BP-FILE-TRANSFER-001` | `BP-FILE-TRANSFER-AC-001` | `JEST-CASE backend/src/common/graph-file-transfer-capability.spec.ts::primitive: BP-FILE-TRANSFER-AC-001: Object/caller/scope swap, byte/range mismatch, interruption, process restart` |
| BP-BLUEPRINT-0010-R01-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL | D3 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0010-R01-AC-001` | `JEST-CASE backend/src/common/graph-file-transfer-capability.spec.ts::primitive: BP-BLUEPRINT-0010-R01-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL` |
| BP-BLUEPRINT-0327-R02-AC-001: A client cannot choose/persist bucket paths or signed capabilities | D3 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0327-R02-AC-001` | `JEST-CASE backend/src/common/graph-file-transfer-capability.spec.ts::primitive: BP-BLUEPRINT-0327-R02-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0328-R01-AC-001: A single PUT success cannot close path/capability custody defects or imply resumability | D3 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0328-R01-AC-001` | `JEST-CASE backend/src/common/graph-file-transfer-capability.spec.ts::primitive: BP-BLUEPRINT-0328-R01-AC-001: A single PUT success cannot close path/capability custody defects or imply resumability` |
| BP-BLUEPRINT-0398-AC-001: Use provider-shaped URL text in an issued capability, then test persistence/log/export | D3 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0398-AC-001` | `JEST-CASE backend/src/common/graph-file-transfer-capability.spec.ts::primitive: BP-BLUEPRINT-0398-AC-001: Use provider-shaped URL text in an issued capability, then test persistence/log/export` |
| BP-BLUEPRINT-0480-R02-AC-001: Walk every file edge and attempt RESERVED-to-USABLE or QUARANTINED-to-attached shortcuts | D3 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0480-R02-AC-001` | `JEST-CASE backend/src/common/graph-file-transfer-capability.spec.ts::primitive: BP-BLUEPRINT-0480-R02-AC-001: Walk every file edge and attempt RESERVED-to-USABLE or QUARANTINED-to-attached shortcuts` |
| BP-IDENTIFIER-CONTRACT-AC-001: Contract/schema and behavioral mutation tests swap/reuse/omit each identifier | D3 | `BP-IDENTIFIER-CONTRACT-001` | `BP-IDENTIFIER-CONTRACT-AC-001` | `JEST-CASE backend/src/common/graph-identifier-contract.spec.ts::primitive: BP-IDENTIFIER-CONTRACT-AC-001: Contract/schema and behavioral mutation tests swap/reuse/omit each identifier` |
| BP-BLUEPRINT-0015-R02-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance | D3 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0015-R02-AC-001` | `JEST-CASE backend/src/common/graph-identifier-contract.spec.ts::primitive: BP-BLUEPRINT-0015-R02-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance` |
| BP-BLUEPRINT-0021-R01-AC-001: Swap catalogue type, intent, request, key or server effect ID and reject malformed binding | D3 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0021-R01-AC-001` | `JEST-CASE backend/src/common/graph-identifier-contract.spec.ts::primitive: BP-BLUEPRINT-0021-R01-AC-001: Swap catalogue type, intent, request, key or server effect ID and reject malformed binding` |
| BP-BLUEPRINT-0066-R01-AC-001: Replay identical intent through a route alias and observe the same result | D3 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0066-R01-AC-001` | `JEST-CASE backend/src/common/graph-identifier-contract.spec.ts::primitive: BP-BLUEPRINT-0066-R01-AC-001: Replay identical intent through a route alias and observe the same result` |
| BP-BLUEPRINT-0067-R01-AC-001: After a leased job's worker dies, another instance claims only the expired generation | D3 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0067-R01-AC-001` | `JEST-CASE backend/src/common/graph-identifier-contract.spec.ts::primitive: BP-BLUEPRINT-0067-R01-AC-001: After a leased job's worker dies, another instance claims only the expired generation` |
| BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-LEGAL-001) | D3 | `BP-LEGAL-001` | `BP-GATE-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.spec.ts::primitive: BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-LEGAL-001)` |
| BP-BLUEPRINT-0014-R02-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow | D3 | `BP-LEGAL-001` | `BP-BLUEPRINT-0014-R02-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.spec.ts::primitive: BP-BLUEPRINT-0014-R02-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow` |
| BP-BLUEPRINT-0094-R01-AC-001: Change data_region without deployment/provider migration | D3 | `BP-LEGAL-001` | `BP-BLUEPRINT-0094-R01-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.spec.ts::primitive: BP-BLUEPRINT-0094-R01-AC-001: Change data_region without deployment/provider migration` |
| BP-BLUEPRINT-0095-R01-AC-001: A network expansion missing processor/backup/transfer evidence cannot imply a regional replica | D3 | `BP-LEGAL-001` | `BP-BLUEPRINT-0095-R01-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.spec.ts::primitive: BP-BLUEPRINT-0095-R01-AC-001: A network expansion missing processor/backup/transfer evidence cannot imply a regional replica` |
| BP-BLUEPRINT-0157-R02-AC-001: Emit login/recovery events with seeded raw email/phone/IP/token | D3 | `BP-LEGAL-001` | `BP-BLUEPRINT-0157-R02-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.spec.ts::primitive: BP-BLUEPRINT-0157-R02-AC-001: Emit login/recovery events with seeded raw email/phone/IP/token` |
| BP-BLUEPRINT-0169-R01-AC-001: Reject an activity/clinic/library/boarding operation proposal missing its actors | D3 | `BP-LEGAL-001` | `BP-BLUEPRINT-0169-R01-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.spec.ts::primitive: BP-BLUEPRINT-0169-R01-AC-001: Reject an activity/clinic/library/boarding operation proposal missing its actors` |
| BP-BLUEPRINT-0201-R02-AC-001: Without field-specific necessity/basis/timing/audience approval | D3 | `BP-LEGAL-001` | `BP-BLUEPRINT-0201-R02-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.spec.ts::primitive: BP-BLUEPRINT-0201-R02-AC-001: Without field-specific necessity/basis/timing/audience approval` |
| BP-BLUEPRINT-0207-R02-AC-001: Omit unapproved financial/clinical/conduct evidence from a handover packet and prevent debt/library | D3 | `BP-LEGAL-001` | `BP-BLUEPRINT-0207-R02-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.spec.ts::primitive: BP-BLUEPRINT-0207-R02-AC-001: Omit unapproved financial/clinical/conduct evidence from a handover packet and prevent debt/library` |
| BP-BLUEPRINT-0214-R05-AC-001: An application/health/identity document cannot attach after confirm alone or expose a separate | D3 | `BP-LEGAL-001` | `BP-BLUEPRINT-0214-R05-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.spec.ts::primitive: BP-BLUEPRINT-0214-R05-AC-001: An application/health/identity document cannot attach after confirm alone or expose a separate` |
| BP-BLUEPRINT-0217-R01-AC-001: A deployment lacking an effective employer/country/contract rule cannot use sample leave, tax | D3 | `BP-LEGAL-001` | `BP-BLUEPRINT-0217-R01-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.spec.ts::primitive: BP-BLUEPRINT-0217-R01-AC-001: A deployment lacking an effective employer/country/contract rule cannot use sample leave, tax` |
| BP-BLUEPRINT-0224-R01-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo | D3 | `BP-LEGAL-001` | `BP-BLUEPRINT-0224-R01-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.spec.ts::primitive: BP-BLUEPRINT-0224-R01-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo` |
| BP-BLUEPRINT-0233-R01-AC-001: Attempt pay calculation with missing/expired employer-country | D3 | `BP-LEGAL-001` | `BP-BLUEPRINT-0233-R01-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.spec.ts::primitive: BP-BLUEPRINT-0233-R01-AC-001: Attempt pay calculation with missing/expired employer-country` |
| BP-BLUEPRINT-0348-R01-AC-001: A generic law name, guessed breach deadline or advertised provider region cannot prove | D3 | `BP-LEGAL-001` | `BP-BLUEPRINT-0348-R01-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.spec.ts::primitive: BP-BLUEPRINT-0348-R01-AC-001: A generic law name, guessed breach deadline or advertised provider region cannot prove` |
| BP-NATIVE-PROVIDER-CUSTODY-AC-001: For the proposed refresh-only design, inspect platform storage after login, refresh | D3 | `BP-NATIVE-PROVIDER-CUSTODY-001` | `BP-NATIVE-PROVIDER-CUSTODY-AC-001` | `JEST-CASE backend/src/auth/auth-session.controller.spec.ts::primitive: BP-NATIVE-PROVIDER-CUSTODY-AC-001: For the proposed refresh-only design, inspect platform storage after login, refresh` |
| BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-OPS-READINESS-001) | D3 | `BP-OPS-READINESS-001` | `BP-GATE-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.spec.ts::primitive: BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-OPS-READINESS-001)` |
| BP-BLUEPRINT-0012-R01-AC-001: End one application instance after durable job claim and use another to reconcile | D3 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0012-R01-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.spec.ts::primitive: BP-BLUEPRINT-0012-R01-AC-001: End one application instance after durable job claim and use another to reconcile` |
| BP-BLUEPRINT-0013-R02-AC-001: Omit project/team/plan, origin, region or cron-limit evidence from an artifact proposal | D3 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0013-R02-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.spec.ts::primitive: BP-BLUEPRINT-0013-R02-AC-001: Omit project/team/plan, origin, region or cron-limit evidence from an artifact proposal` |
| BP-BLUEPRINT-0014-R01-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow | D3 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0014-R01-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.spec.ts::primitive: BP-BLUEPRINT-0014-R01-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow` |
| BP-BLUEPRINT-0027-R01-AC-001: Inject queue delay, provider outage and restore corruption | D3 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0027-R01-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.spec.ts::primitive: BP-BLUEPRINT-0027-R01-AC-001: Inject queue delay, provider outage and restore corruption` |
| BP-BLUEPRINT-0028-R01-AC-001: A local green artifact without signing/domain/provider/legal/activation receipts cannot be labelled | D3 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0028-R01-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.spec.ts::primitive: BP-BLUEPRINT-0028-R01-AC-001: A local green artifact without signing/domain/provider/legal/activation receipts cannot be labelled` |
| BP-BLUEPRINT-0075-R01-AC-001: Restore an exact backup, execute authorized application reads/writes and bounded counts | D3 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0075-R01-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.spec.ts::primitive: BP-BLUEPRINT-0075-R01-AC-001: Restore an exact backup, execute authorized application reads/writes and bounded counts` |
| BP-BLUEPRINT-0094-R02-AC-001: Change data_region without deployment/provider migration | D3 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0094-R02-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.spec.ts::primitive: BP-BLUEPRINT-0094-R02-AC-001: Change data_region without deployment/provider migration` |
| BP-BLUEPRINT-0158-R01-AC-001: Inspect authenticated JSON, error, redirect, static and download responses through Vercel | D3 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0158-R01-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.spec.ts::primitive: BP-BLUEPRINT-0158-R01-AC-001: Inspect authenticated JSON, error, redirect, static and download responses through Vercel` |
| BP-BLUEPRINT-0280-R02-AC-001: A synthetic indeterminate payment and callback authentication failure trigger distinct redacted | D3 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0280-R02-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.spec.ts::primitive: BP-BLUEPRINT-0280-R02-AC-001: A synthetic indeterminate payment and callback authentication failure trigger distinct redacted` |
| BP-BLUEPRINT-0379-R01-AC-001: A green component test cannot claim user success | D3 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0379-R01-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.spec.ts::primitive: BP-BLUEPRINT-0379-R01-AC-001: A green component test cannot claim user success` |
| BP-PUSH-WAKE-AC-001: Wrong/stale device token, logged-out/revoked principal, duplicate/out-of-order/missing push | D3 | `BP-PUSH-WAKE-001` | `BP-PUSH-WAKE-AC-001` | `JEST-CASE backend/src/common/graph-push-wake.spec.ts::primitive: BP-PUSH-WAKE-AC-001: Wrong/stale device token, logged-out/revoked principal, duplicate/out-of-order/missing push` |
| BP-BLUEPRINT-0016-R02-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention | D3 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0016-R02-AC-001` | `JEST-CASE backend/src/common/graph-push-wake.spec.ts::primitive: BP-BLUEPRINT-0016-R02-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention` |
| BP-BLUEPRINT-0287-R03-AC-001: Provider accepted, push wake and authenticated read generate three different states | D3 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0287-R03-AC-001` | `JEST-CASE backend/src/common/graph-push-wake.spec.ts::primitive: BP-BLUEPRINT-0287-R03-AC-001: Provider accepted, push wake and authenticated read generate three different states` |
| BP-BLUEPRINT-0293-R01-AC-001: A reused token from another tenant/environment receives no wake event | D3 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0293-R01-AC-001` | `JEST-CASE backend/src/common/graph-push-wake.spec.ts::primitive: BP-BLUEPRINT-0293-R01-AC-001: A reused token from another tenant/environment receives no wake event` |
| BP-BLUEPRINT-0409-R02-AC-001: Restart one of two backend instances after event publication | D3 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0409-R02-AC-001` | `JEST-CASE backend/src/common/graph-push-wake.spec.ts::primitive: BP-BLUEPRINT-0409-R02-AC-001: Restart one of two backend instances after event publication` |
| BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves rollback-before-effect or durable pre-attempt | D4 | `BP-AUDIT-ATOMICITY-001` | `BP-AUDIT-WRITE-AC-001` | `JEST-CASE backend/src/auth/auth-reauth.integration.spec.ts::journey: BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves rollback-before-effect or durable pre-attempt` |
| BP-BLUEPRINT-0015-R01-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance | D4 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0015-R01-AC-001` | `JEST-CASE backend/src/auth/bff-session-store.integration.spec.ts::journey: BP-BLUEPRINT-0015-R01-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance` |
| BP-BLUEPRINT-0067-R02-AC-001: After a leased job's worker dies, another instance claims only the expired generation | D4 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0067-R02-AC-001` | `JEST-CASE backend/src/auth/bff-session.store.spec.ts::journey: BP-BLUEPRINT-0067-R02-AC-001: After a leased job's worker dies, another instance claims only the expired generation` |
| BP-BLUEPRINT-0068-R01-AC-001: Inject audit insertion failure into reversible mutation | D4 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0068-R01-AC-001` | `JEST-CASE backend/src/auth/roles.controller.spec.ts::journey: BP-BLUEPRINT-0068-R01-AC-001: Inject audit insertion failure into reversible mutation` |
| BP-BLUEPRINT-0200-R04-AC-001: Inject audit/outbox failure at submission/decision/response/reservation boundaries | D4 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0200-R04-AC-001` | `JEST-CASE backend/src/auth/signup-intents.controller.spec.ts::journey: BP-BLUEPRINT-0200-R04-AC-001: Inject audit/outbox failure at submission/decision/response/reservation boundaries` |
| BP-BLUEPRINT-0203-R03-AC-001: Race dispute/narrow/revoke with audit failure and queued disclosure | D4 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0203-R03-AC-001` | `JEST-CASE backend/src/auth/role-context-delete.helper.spec.ts::journey: BP-BLUEPRINT-0203-R03-AC-001: Race dispute/narrow/revoke with audit failure and queued disclosure` |
| BP-BLUEPRINT-0301-R01-AC-001: Kill a Vercel worker before and after provider effect | D4 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0301-R01-AC-001` | `JEST-CASE backend/src/auth/bff-session-store.integration.spec.ts::journey: BP-BLUEPRINT-0301-R01-AC-001: Kill a Vercel worker before and after provider effect` |
| BP-BLUEPRINT-0011-AC-001: Remove tenant, school or resource predicates separately from reads/counts/writes | D4 | `BP-BLUEPRINT-0011-001` | `BP-BLUEPRINT-0011-AC-001` | `JEST-CASE backend/src/auth/roles-guard-organization-scope.spec.ts::journey: BP-BLUEPRINT-0011-AC-001: Remove tenant, school or resource predicates separately from reads/counts/writes` |
| BP-EVENT-FEED-READ-AC-001: Multi-instance publication, cursor tamper/scope swap, duplicate/order gap | D4 | `BP-EVENT-FEED-READ-001` | `BP-EVENT-FEED-READ-AC-001` | `DART-CASE apps/flutter/test/core/realtime/event_feed_catchup_test.dart::journey: BP-EVENT-FEED-READ-AC-001: Multi-instance publication, cursor tamper/scope swap, duplicate/order gap` |
| BP-BLUEPRINT-0016-R01-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention | D4 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0016-R01-AC-001` | `DART-CASE apps/flutter/test/core/realtime/event_feed_catchup_test.dart::journey: BP-BLUEPRINT-0016-R01-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention` |
| BP-BLUEPRINT-0061-R01-AC-001: Publish on one instance, restart and poll from another | D4 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0061-R01-AC-001` | `DART-CASE apps/flutter/test/core/realtime/event_feed_catchup_test.dart::journey: BP-BLUEPRINT-0061-R01-AC-001: Publish on one instance, restart and poll from another` |
| BP-BLUEPRINT-0125-R02-AC-001: Revoke on A while B serves cached authorization and cursor polls | D4 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0125-R02-AC-001` | `JEST-CASE backend/src/auth/auth-session.controller.spec.ts::journey: BP-BLUEPRINT-0125-R02-AC-001: Revoke on A while B serves cached authorization and cursor polls` |
| BP-BLUEPRINT-0288-R02-AC-001: Lose the response after provider acceptance | D4 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0288-R02-AC-001` | `DART-CASE apps/flutter/test/core/realtime/event_feed_catchup_test.dart::journey: BP-BLUEPRINT-0288-R02-AC-001: Lose the response after provider acceptance` |
| BP-BLUEPRINT-0409-R01-AC-001: Restart one of two backend instances after event publication | D4 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0409-R01-AC-001` | `DART-CASE apps/flutter/test/core/realtime/event_feed_catchup_test.dart::journey: BP-BLUEPRINT-0409-R01-AC-001: Restart one of two backend instances after event publication` |
| BP-BLUEPRINT-0410-AC-001: Revoke a resource relationship before polling an already-stored event | D4 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0410-AC-001` | `JEST-CASE backend/src/auth/roles-guard-cross-tenant-resource-target.spec.ts::journey: BP-BLUEPRINT-0410-AC-001: Revoke a resource relationship before polling an already-stored event` |
| BP-FILE-REVOCATION-BOUNDARY-AC-001: Tests revoke or narrow authority before issue, after direct-capability issue/before fetch | D4 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-FILE-REVOCATION-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-file-revocation-boundary.journey.spec.ts::journey: BP-FILE-REVOCATION-BOUNDARY-AC-001: Tests revoke or narrow authority before issue, after direct-capability issue/before fetch` |
| BP-BLUEPRINT-0010-R02-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL | D4 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-BLUEPRINT-0010-R02-AC-001` | `JEST-CASE backend/src/common/graph-file-revocation-boundary.journey.spec.ts::journey: BP-BLUEPRINT-0010-R02-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL` |
| BP-BLUEPRINT-0097-R02-AC-001: Revoke after capability issue or provider initiation | D4 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-BLUEPRINT-0097-R02-AC-001` | `JEST-CASE backend/src/common/graph-file-revocation-boundary.journey.spec.ts::journey: BP-BLUEPRINT-0097-R02-AC-001: Revoke after capability issue or provider initiation` |
| BP-BLUEPRINT-0427-AC-001: Leak/replay a file capability and request a held or withdrawn object | D4 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-BLUEPRINT-0427-AC-001` | `JEST-CASE backend/src/common/graph-file-revocation-boundary.journey.spec.ts::journey: BP-BLUEPRINT-0427-AC-001: Leak/replay a file capability and request a held or withdrawn object` |
| BP-FILE-TRANSFER-AC-001: Object/caller/scope swap, byte/range mismatch, interruption, process restart | D4 | `BP-FILE-TRANSFER-001` | `BP-FILE-TRANSFER-AC-001` | `DART-CASE apps/flutter/test/core/api/file_transfer_capability_test.dart::journey: BP-FILE-TRANSFER-AC-001: Object/caller/scope swap, byte/range mismatch, interruption, process restart` |
| BP-BLUEPRINT-0010-R01-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL | D4 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0010-R01-AC-001` | `DART-CASE apps/flutter/test/core/api/file_transfer_capability_test.dart::journey: BP-BLUEPRINT-0010-R01-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL` |
| BP-BLUEPRINT-0327-R02-AC-001: A client cannot choose/persist bucket paths or signed capabilities | D4 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0327-R02-AC-001` | `DART-CASE apps/flutter/test/core/api/file_transfer_capability_test.dart::journey: BP-BLUEPRINT-0327-R02-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0328-R01-AC-001: A single PUT success cannot close path/capability custody defects or imply resumability | D4 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0328-R01-AC-001` | `DART-CASE apps/flutter/test/core/api/file_transfer_capability_test.dart::journey: BP-BLUEPRINT-0328-R01-AC-001: A single PUT success cannot close path/capability custody defects or imply resumability` |
| BP-BLUEPRINT-0398-AC-001: Use provider-shaped URL text in an issued capability, then test persistence/log/export | D4 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0398-AC-001` | `DART-CASE apps/flutter/test/core/api/file_transfer_capability_test.dart::journey: BP-BLUEPRINT-0398-AC-001: Use provider-shaped URL text in an issued capability, then test persistence/log/export` |
| BP-BLUEPRINT-0480-R02-AC-001: Walk every file edge and attempt RESERVED-to-USABLE or QUARANTINED-to-attached shortcuts | D4 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0480-R02-AC-001` | `DART-CASE apps/flutter/test/core/api/file_transfer_capability_test.dart::journey: BP-BLUEPRINT-0480-R02-AC-001: Walk every file edge and attempt RESERVED-to-USABLE or QUARANTINED-to-attached shortcuts` |
| BP-IDENTIFIER-CONTRACT-AC-001: Contract/schema and behavioral mutation tests swap/reuse/omit each identifier | D4 | `BP-IDENTIFIER-CONTRACT-001` | `BP-IDENTIFIER-CONTRACT-AC-001` | `JEST-CASE backend/src/common/graph-identifier-contract.journey.spec.ts::journey: BP-IDENTIFIER-CONTRACT-AC-001: Contract/schema and behavioral mutation tests swap/reuse/omit each identifier` |
| BP-BLUEPRINT-0015-R02-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance | D4 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0015-R02-AC-001` | `JEST-CASE backend/src/auth/passkey-ceremony-commit.spec.ts::journey: BP-BLUEPRINT-0015-R02-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance` |
| BP-BLUEPRINT-0021-R01-AC-001: Swap catalogue type, intent, request, key or server effect ID and reject malformed binding | D4 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0021-R01-AC-001` | `JEST-CASE backend/src/common/graph-identifier-contract.journey.spec.ts::journey: BP-BLUEPRINT-0021-R01-AC-001: Swap catalogue type, intent, request, key or server effect ID and reject malformed binding` |
| BP-BLUEPRINT-0066-R01-AC-001: Replay identical intent through a route alias and observe the same result | D4 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0066-R01-AC-001` | `JEST-CASE backend/src/common/graph-identifier-contract.journey.spec.ts::journey: BP-BLUEPRINT-0066-R01-AC-001: Replay identical intent through a route alias and observe the same result` |
| BP-BLUEPRINT-0067-R01-AC-001: After a leased job's worker dies, another instance claims only the expired generation | D4 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0067-R01-AC-001` | `JEST-CASE backend/src/auth/bff-session-lifecycle.helper.spec.ts::journey: BP-BLUEPRINT-0067-R01-AC-001: After a leased job's worker dies, another instance claims only the expired generation` |
| BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-LEGAL-001) | D4 | `BP-LEGAL-001` | `BP-GATE-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.journey.spec.ts::journey: BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-LEGAL-001)` |
| BP-BLUEPRINT-0014-R02-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow | D4 | `BP-LEGAL-001` | `BP-BLUEPRINT-0014-R02-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.journey.spec.ts::journey: BP-BLUEPRINT-0014-R02-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow` |
| BP-BLUEPRINT-0094-R01-AC-001: Change data_region without deployment/provider migration | D4 | `BP-LEGAL-001` | `BP-BLUEPRINT-0094-R01-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.journey.spec.ts::journey: BP-BLUEPRINT-0094-R01-AC-001: Change data_region without deployment/provider migration` |
| BP-BLUEPRINT-0095-R01-AC-001: A network expansion missing processor/backup/transfer evidence cannot imply a regional replica | D4 | `BP-LEGAL-001` | `BP-BLUEPRINT-0095-R01-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.journey.spec.ts::journey: BP-BLUEPRINT-0095-R01-AC-001: A network expansion missing processor/backup/transfer evidence cannot imply a regional replica` |
| BP-BLUEPRINT-0157-R02-AC-001: Emit login/recovery events with seeded raw email/phone/IP/token | D4 | `BP-LEGAL-001` | `BP-BLUEPRINT-0157-R02-AC-001` | `JEST-CASE backend/src/auth/session-tracking.helper.spec.ts::journey: BP-BLUEPRINT-0157-R02-AC-001: Emit login/recovery events with seeded raw email/phone/IP/token` |
| BP-BLUEPRINT-0169-R01-AC-001: Reject an activity/clinic/library/boarding operation proposal missing its actors | D4 | `BP-LEGAL-001` | `BP-BLUEPRINT-0169-R01-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.journey.spec.ts::journey: BP-BLUEPRINT-0169-R01-AC-001: Reject an activity/clinic/library/boarding operation proposal missing its actors` |
| BP-BLUEPRINT-0201-R02-AC-001: Without field-specific necessity/basis/timing/audience approval | D4 | `BP-LEGAL-001` | `BP-BLUEPRINT-0201-R02-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.journey.spec.ts::journey: BP-BLUEPRINT-0201-R02-AC-001: Without field-specific necessity/basis/timing/audience approval` |
| BP-BLUEPRINT-0207-R02-AC-001: Omit unapproved financial/clinical/conduct evidence from a handover packet and prevent debt/library | D4 | `BP-LEGAL-001` | `BP-BLUEPRINT-0207-R02-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.journey.spec.ts::journey: BP-BLUEPRINT-0207-R02-AC-001: Omit unapproved financial/clinical/conduct evidence from a handover packet and prevent debt/library` |
| BP-BLUEPRINT-0214-R05-AC-001: An application/health/identity document cannot attach after confirm alone or expose a separate | D4 | `BP-LEGAL-001` | `BP-BLUEPRINT-0214-R05-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.journey.spec.ts::journey: BP-BLUEPRINT-0214-R05-AC-001: An application/health/identity document cannot attach after confirm alone or expose a separate` |
| BP-BLUEPRINT-0217-R01-AC-001: A deployment lacking an effective employer/country/contract rule cannot use sample leave, tax | D4 | `BP-LEGAL-001` | `BP-BLUEPRINT-0217-R01-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.journey.spec.ts::journey: BP-BLUEPRINT-0217-R01-AC-001: A deployment lacking an effective employer/country/contract rule cannot use sample leave, tax` |
| BP-BLUEPRINT-0224-R01-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo | D4 | `BP-LEGAL-001` | `BP-BLUEPRINT-0224-R01-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.journey.spec.ts::journey: BP-BLUEPRINT-0224-R01-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo` |
| BP-BLUEPRINT-0233-R01-AC-001: Attempt pay calculation with missing/expired employer-country | D4 | `BP-LEGAL-001` | `BP-BLUEPRINT-0233-R01-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.journey.spec.ts::journey: BP-BLUEPRINT-0233-R01-AC-001: Attempt pay calculation with missing/expired employer-country` |
| BP-BLUEPRINT-0348-R01-AC-001: A generic law name, guessed breach deadline or advertised provider region cannot prove | D4 | `BP-LEGAL-001` | `BP-BLUEPRINT-0348-R01-AC-001` | `JEST-CASE backend/src/common/graph-legal-matrix-gate.journey.spec.ts::journey: BP-BLUEPRINT-0348-R01-AC-001: A generic law name, guessed breach deadline or advertised provider region cannot prove` |
| BP-NATIVE-PROVIDER-CUSTODY-AC-001: For the proposed refresh-only design, inspect platform storage after login, refresh | D4 | `BP-NATIVE-PROVIDER-CUSTODY-001` | `BP-NATIVE-PROVIDER-CUSTODY-AC-001` | `DART-CASE apps/flutter/test/core/auth/native_provider_custody_test.dart::journey: BP-NATIVE-PROVIDER-CUSTODY-AC-001: For the proposed refresh-only design, inspect platform storage after login, refresh` |
| BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-OPS-READINESS-001) | D4 | `BP-OPS-READINESS-001` | `BP-GATE-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.journey.spec.ts::journey: BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-OPS-READINESS-001)` |
| BP-BLUEPRINT-0012-R01-AC-001: End one application instance after durable job claim and use another to reconcile | D4 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0012-R01-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.journey.spec.ts::journey: BP-BLUEPRINT-0012-R01-AC-001: End one application instance after durable job claim and use another to reconcile` |
| BP-BLUEPRINT-0013-R02-AC-001: Omit project/team/plan, origin, region or cron-limit evidence from an artifact proposal | D4 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0013-R02-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.journey.spec.ts::journey: BP-BLUEPRINT-0013-R02-AC-001: Omit project/team/plan, origin, region or cron-limit evidence from an artifact proposal` |
| BP-BLUEPRINT-0014-R01-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow | D4 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0014-R01-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.journey.spec.ts::journey: BP-BLUEPRINT-0014-R01-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow` |
| BP-BLUEPRINT-0027-R01-AC-001: Inject queue delay, provider outage and restore corruption | D4 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0027-R01-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.journey.spec.ts::journey: BP-BLUEPRINT-0027-R01-AC-001: Inject queue delay, provider outage and restore corruption` |
| BP-BLUEPRINT-0028-R01-AC-001: A local green artifact without signing/domain/provider/legal/activation receipts cannot be labelled | D4 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0028-R01-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.journey.spec.ts::journey: BP-BLUEPRINT-0028-R01-AC-001: A local green artifact without signing/domain/provider/legal/activation receipts cannot be labelled` |
| BP-BLUEPRINT-0075-R01-AC-001: Restore an exact backup, execute authorized application reads/writes and bounded counts | D4 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0075-R01-AC-001` | `JEST-CASE backend/src/auth/applied-schema-fallback.spec.ts::journey: BP-BLUEPRINT-0075-R01-AC-001: Restore an exact backup, execute authorized application reads/writes and bounded counts` |
| BP-BLUEPRINT-0094-R02-AC-001: Change data_region without deployment/provider migration | D4 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0094-R02-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.journey.spec.ts::journey: BP-BLUEPRINT-0094-R02-AC-001: Change data_region without deployment/provider migration` |
| BP-BLUEPRINT-0158-R01-AC-001: Inspect authenticated JSON, error, redirect, static and download responses through Vercel | D4 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0158-R01-AC-001` | `JEST-CASE backend/src/auth/bff-http-policy.helper.spec.ts::journey: BP-BLUEPRINT-0158-R01-AC-001: Inspect authenticated JSON, error, redirect, static and download responses through Vercel` |
| BP-BLUEPRINT-0280-R02-AC-001: A synthetic indeterminate payment and callback authentication failure trigger distinct redacted | D4 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0280-R02-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.journey.spec.ts::journey: BP-BLUEPRINT-0280-R02-AC-001: A synthetic indeterminate payment and callback authentication failure trigger distinct redacted` |
| BP-BLUEPRINT-0379-R01-AC-001: A green component test cannot claim user success | D4 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0379-R01-AC-001` | `JEST-CASE backend/src/common/graph-ops-readiness-gate.journey.spec.ts::journey: BP-BLUEPRINT-0379-R01-AC-001: A green component test cannot claim user success` |
| BP-PUSH-WAKE-AC-001: Wrong/stale device token, logged-out/revoked principal, duplicate/out-of-order/missing push | D4 | `BP-PUSH-WAKE-001` | `BP-PUSH-WAKE-AC-001` | `DART-CASE apps/flutter/test/core/notifications/push_wake_catchup_test.dart::journey: BP-PUSH-WAKE-AC-001: Wrong/stale device token, logged-out/revoked principal, duplicate/out-of-order/missing push` |
| BP-BLUEPRINT-0016-R02-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention | D4 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0016-R02-AC-001` | `DART-CASE apps/flutter/test/core/notifications/push_wake_catchup_test.dart::journey: BP-BLUEPRINT-0016-R02-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention` |
| BP-BLUEPRINT-0287-R03-AC-001: Provider accepted, push wake and authenticated read generate three different states | D4 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0287-R03-AC-001` | `DART-CASE apps/flutter/test/core/notifications/push_wake_catchup_test.dart::journey: BP-BLUEPRINT-0287-R03-AC-001: Provider accepted, push wake and authenticated read generate three different states` |
| BP-BLUEPRINT-0293-R01-AC-001: A reused token from another tenant/environment receives no wake event | D4 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0293-R01-AC-001` | `DART-CASE apps/flutter/test/core/notifications/push_wake_catchup_test.dart::journey: BP-BLUEPRINT-0293-R01-AC-001: A reused token from another tenant/environment receives no wake event` |
| BP-BLUEPRINT-0409-R02-AC-001: Restart one of two backend instances after event publication | D4 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0409-R02-AC-001` | `DART-CASE apps/flutter/test/core/notifications/push_wake_catchup_test.dart::journey: BP-BLUEPRINT-0409-R02-AC-001: Restart one of two backend instances after event publication` |
| BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves rollback-before-effect or durable pre-attempt | D5 | `BP-AUDIT-ATOMICITY-001` | `BP-AUDIT-WRITE-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-AUDIT-WRITE-AC-001: Injected audit-write failure at each boundary proves rollback-before-effect or durable pre-attempt` |
| BP-BLUEPRINT-0015-R01-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance | D5 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0015-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0015-R01-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance` |
| BP-BLUEPRINT-0067-R02-AC-001: After a leased job's worker dies, another instance claims only the expired generation | D5 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0067-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0067-R02-AC-001: After a leased job's worker dies, another instance claims only the expired generation` |
| BP-BLUEPRINT-0068-R01-AC-001: Inject audit insertion failure into reversible mutation | D5 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0068-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0068-R01-AC-001: Inject audit insertion failure into reversible mutation` |
| BP-BLUEPRINT-0200-R04-AC-001: Inject audit/outbox failure at submission/decision/response/reservation boundaries | D5 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0200-R04-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0200-R04-AC-001: Inject audit/outbox failure at submission/decision/response/reservation boundaries` |
| BP-BLUEPRINT-0203-R03-AC-001: Race dispute/narrow/revoke with audit failure and queued disclosure | D5 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0203-R03-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0203-R03-AC-001: Race dispute/narrow/revoke with audit failure and queued disclosure` |
| BP-BLUEPRINT-0301-R01-AC-001: Kill a Vercel worker before and after provider effect | D5 | `BP-AUDIT-ATOMICITY-001` | `BP-BLUEPRINT-0301-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0301-R01-AC-001: Kill a Vercel worker before and after provider effect` |
| BP-BLUEPRINT-0011-AC-001: Remove tenant, school or resource predicates separately from reads/counts/writes | D5 | `BP-BLUEPRINT-0011-001` | `BP-BLUEPRINT-0011-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0011-AC-001: Remove tenant, school or resource predicates separately from reads/counts/writes` |
| BP-EVENT-FEED-READ-AC-001: Multi-instance publication, cursor tamper/scope swap, duplicate/order gap | D5 | `BP-EVENT-FEED-READ-001` | `BP-EVENT-FEED-READ-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-EVENT-FEED-READ-AC-001: Multi-instance publication, cursor tamper/scope swap, duplicate/order gap` |
| BP-BLUEPRINT-0016-R01-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention | D5 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0016-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0016-R01-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention` |
| BP-BLUEPRINT-0061-R01-AC-001: Publish on one instance, restart and poll from another | D5 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0061-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0061-R01-AC-001: Publish on one instance, restart and poll from another` |
| BP-BLUEPRINT-0125-R02-AC-001: Revoke on A while B serves cached authorization and cursor polls | D5 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0125-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0125-R02-AC-001: Revoke on A while B serves cached authorization and cursor polls` |
| BP-BLUEPRINT-0288-R02-AC-001: Lose the response after provider acceptance | D5 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0288-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0288-R02-AC-001: Lose the response after provider acceptance` |
| BP-BLUEPRINT-0409-R01-AC-001: Restart one of two backend instances after event publication | D5 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0409-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0409-R01-AC-001: Restart one of two backend instances after event publication` |
| BP-BLUEPRINT-0410-AC-001: Revoke a resource relationship before polling an already-stored event | D5 | `BP-EVENT-FEED-READ-001` | `BP-BLUEPRINT-0410-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0410-AC-001: Revoke a resource relationship before polling an already-stored event` |
| BP-FILE-REVOCATION-BOUNDARY-AC-001: Tests revoke or narrow authority before issue, after direct-capability issue/before fetch | D5 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-FILE-REVOCATION-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-FILE-REVOCATION-BOUNDARY-AC-001: Tests revoke or narrow authority before issue, after direct-capability issue/before fetch` |
| BP-BLUEPRINT-0010-R02-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL | D5 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-BLUEPRINT-0010-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0010-R02-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL` |
| BP-BLUEPRINT-0097-R02-AC-001: Revoke after capability issue or provider initiation | D5 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-BLUEPRINT-0097-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0097-R02-AC-001: Revoke after capability issue or provider initiation` |
| BP-BLUEPRINT-0427-AC-001: Leak/replay a file capability and request a held or withdrawn object | D5 | `BP-FILE-REVOCATION-BOUNDARY-001` | `BP-BLUEPRINT-0427-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0427-AC-001: Leak/replay a file capability and request a held or withdrawn object` |
| BP-FILE-TRANSFER-AC-001: Object/caller/scope swap, byte/range mismatch, interruption, process restart | D5 | `BP-FILE-TRANSFER-001` | `BP-FILE-TRANSFER-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-FILE-TRANSFER-AC-001: Object/caller/scope swap, byte/range mismatch, interruption, process restart` |
| BP-BLUEPRINT-0010-R01-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL | D5 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0010-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0010-R01-AC-001: Change object/purpose/scope or call Storage listing with an issued byte URL` |
| BP-BLUEPRINT-0327-R02-AC-001: A client cannot choose/persist bucket paths or signed capabilities | D5 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0327-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0327-R02-AC-001: A client cannot choose/persist bucket paths or signed capabilities` |
| BP-BLUEPRINT-0328-R01-AC-001: A single PUT success cannot close path/capability custody defects or imply resumability | D5 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0328-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0328-R01-AC-001: A single PUT success cannot close path/capability custody defects or imply resumability` |
| BP-BLUEPRINT-0398-AC-001: Use provider-shaped URL text in an issued capability, then test persistence/log/export | D5 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0398-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0398-AC-001: Use provider-shaped URL text in an issued capability, then test persistence/log/export` |
| BP-BLUEPRINT-0480-R02-AC-001: Walk every file edge and attempt RESERVED-to-USABLE or QUARANTINED-to-attached shortcuts | D5 | `BP-FILE-TRANSFER-001` | `BP-BLUEPRINT-0480-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0480-R02-AC-001: Walk every file edge and attempt RESERVED-to-USABLE or QUARANTINED-to-attached shortcuts` |
| BP-IDENTIFIER-CONTRACT-AC-001: Contract/schema and behavioral mutation tests swap/reuse/omit each identifier | D5 | `BP-IDENTIFIER-CONTRACT-001` | `BP-IDENTIFIER-CONTRACT-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-IDENTIFIER-CONTRACT-AC-001: Contract/schema and behavioral mutation tests swap/reuse/omit each identifier` |
| BP-BLUEPRINT-0015-R02-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance | D5 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0015-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0015-R02-AC-001: Crash between business transition and job/outbox insert, then expire a claim on another instance` |
| BP-BLUEPRINT-0021-R01-AC-001: Swap catalogue type, intent, request, key or server effect ID and reject malformed binding | D5 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0021-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0021-R01-AC-001: Swap catalogue type, intent, request, key or server effect ID and reject malformed binding` |
| BP-BLUEPRINT-0066-R01-AC-001: Replay identical intent through a route alias and observe the same result | D5 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0066-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0066-R01-AC-001: Replay identical intent through a route alias and observe the same result` |
| BP-BLUEPRINT-0067-R01-AC-001: After a leased job's worker dies, another instance claims only the expired generation | D5 | `BP-IDENTIFIER-CONTRACT-001` | `BP-BLUEPRINT-0067-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0067-R01-AC-001: After a leased job's worker dies, another instance claims only the expired generation` |
| BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-LEGAL-001) | D5 | `BP-LEGAL-001` | `BP-GATE-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-LEGAL-001)` |
| BP-BLUEPRINT-0014-R02-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow | D5 | `BP-LEGAL-001` | `BP-BLUEPRINT-0014-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0014-R02-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow` |
| BP-BLUEPRINT-0094-R01-AC-001: Change data_region without deployment/provider migration | D5 | `BP-LEGAL-001` | `BP-BLUEPRINT-0094-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0094-R01-AC-001: Change data_region without deployment/provider migration` |
| BP-BLUEPRINT-0095-R01-AC-001: A network expansion missing processor/backup/transfer evidence cannot imply a regional replica | D5 | `BP-LEGAL-001` | `BP-BLUEPRINT-0095-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0095-R01-AC-001: A network expansion missing processor/backup/transfer evidence cannot imply a regional replica` |
| BP-BLUEPRINT-0157-R02-AC-001: Emit login/recovery events with seeded raw email/phone/IP/token | D5 | `BP-LEGAL-001` | `BP-BLUEPRINT-0157-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0157-R02-AC-001: Emit login/recovery events with seeded raw email/phone/IP/token` |
| BP-BLUEPRINT-0169-R01-AC-001: Reject an activity/clinic/library/boarding operation proposal missing its actors | D5 | `BP-LEGAL-001` | `BP-BLUEPRINT-0169-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0169-R01-AC-001: Reject an activity/clinic/library/boarding operation proposal missing its actors` |
| BP-BLUEPRINT-0201-R02-AC-001: Without field-specific necessity/basis/timing/audience approval | D5 | `BP-LEGAL-001` | `BP-BLUEPRINT-0201-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0201-R02-AC-001: Without field-specific necessity/basis/timing/audience approval` |
| BP-BLUEPRINT-0207-R02-AC-001: Omit unapproved financial/clinical/conduct evidence from a handover packet and prevent debt/library | D5 | `BP-LEGAL-001` | `BP-BLUEPRINT-0207-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0207-R02-AC-001: Omit unapproved financial/clinical/conduct evidence from a handover packet and prevent debt/library` |
| BP-BLUEPRINT-0214-R05-AC-001: An application/health/identity document cannot attach after confirm alone or expose a separate | D5 | `BP-LEGAL-001` | `BP-BLUEPRINT-0214-R05-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0214-R05-AC-001: An application/health/identity document cannot attach after confirm alone or expose a separate` |
| BP-BLUEPRINT-0217-R01-AC-001: A deployment lacking an effective employer/country/contract rule cannot use sample leave, tax | D5 | `BP-LEGAL-001` | `BP-BLUEPRINT-0217-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0217-R01-AC-001: A deployment lacking an effective employer/country/contract rule cannot use sample leave, tax` |
| BP-BLUEPRINT-0224-R01-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo | D5 | `BP-LEGAL-001` | `BP-BLUEPRINT-0224-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0224-R01-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo` |
| BP-BLUEPRINT-0233-R01-AC-001: Attempt pay calculation with missing/expired employer-country | D5 | `BP-LEGAL-001` | `BP-BLUEPRINT-0233-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0233-R01-AC-001: Attempt pay calculation with missing/expired employer-country` |
| BP-BLUEPRINT-0348-R01-AC-001: A generic law name, guessed breach deadline or advertised provider region cannot prove | D5 | `BP-LEGAL-001` | `BP-BLUEPRINT-0348-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0348-R01-AC-001: A generic law name, guessed breach deadline or advertised provider region cannot prove` |
| BP-NATIVE-PROVIDER-CUSTODY-AC-001: For the proposed refresh-only design, inspect platform storage after login, refresh | D5 | `BP-NATIVE-PROVIDER-CUSTODY-001` | `BP-NATIVE-PROVIDER-CUSTODY-AC-001` | `DEVICE-CASE apps/flutter/integration_test/native_session_custody_test.dart::acceptance: BP-NATIVE-PROVIDER-CUSTODY-AC-001: For the proposed refresh-only design, inspect platform storage after login, refresh` |
| BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-OPS-READINESS-001) | D5 | `BP-OPS-READINESS-001` | `BP-GATE-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-GATE-AC-001: Missing, expired, contradictory, sandbox-only, unhealthy (under BP-OPS-READINESS-001)` |
| BP-BLUEPRINT-0012-R01-AC-001: End one application instance after durable job claim and use another to reconcile | D5 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0012-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0012-R01-AC-001: End one application instance after durable job claim and use another to reconcile` |
| BP-BLUEPRINT-0013-R02-AC-001: Omit project/team/plan, origin, region or cron-limit evidence from an artifact proposal | D5 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0013-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0013-R02-AC-001: Omit project/team/plan, origin, region or cron-limit evidence from an artifact proposal` |
| BP-BLUEPRINT-0014-R01-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow | D5 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0014-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0014-R01-AC-001: A multi-region or dedicated-tenant proposal lacking consistency, data-flow` |
| BP-BLUEPRINT-0027-R01-AC-001: Inject queue delay, provider outage and restore corruption | D5 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0027-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0027-R01-AC-001: Inject queue delay, provider outage and restore corruption` |
| BP-BLUEPRINT-0028-R01-AC-001: A local green artifact without signing/domain/provider/legal/activation receipts cannot be labelled | D5 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0028-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0028-R01-AC-001: A local green artifact without signing/domain/provider/legal/activation receipts cannot be labelled` |
| BP-BLUEPRINT-0075-R01-AC-001: Restore an exact backup, execute authorized application reads/writes and bounded counts | D5 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0075-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0075-R01-AC-001: Restore an exact backup, execute authorized application reads/writes and bounded counts` |
| BP-BLUEPRINT-0094-R02-AC-001: Change data_region without deployment/provider migration | D5 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0094-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0094-R02-AC-001: Change data_region without deployment/provider migration` |
| BP-BLUEPRINT-0158-R01-AC-001: Inspect authenticated JSON, error, redirect, static and download responses through Vercel | D5 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0158-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0158-R01-AC-001: Inspect authenticated JSON, error, redirect, static and download responses through Vercel` |
| BP-BLUEPRINT-0280-R02-AC-001: A synthetic indeterminate payment and callback authentication failure trigger distinct redacted | D5 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0280-R02-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0280-R02-AC-001: A synthetic indeterminate payment and callback authentication failure trigger distinct redacted` |
| BP-BLUEPRINT-0379-R01-AC-001: A green component test cannot claim user success | D5 | `BP-OPS-READINESS-001` | `BP-BLUEPRINT-0379-R01-AC-001` | `JEST-CASE backend/src/common/graph-native-session-custody-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0379-R01-AC-001: A green component test cannot claim user success` |
| BP-PUSH-WAKE-AC-001: Wrong/stale device token, logged-out/revoked principal, duplicate/out-of-order/missing push | D5 | `BP-PUSH-WAKE-001` | `BP-PUSH-WAKE-AC-001` | `DEVICE-CASE apps/flutter/integration_test/native_session_custody_test.dart::acceptance: BP-PUSH-WAKE-AC-001: Wrong/stale device token, logged-out/revoked principal, duplicate/out-of-order/missing push` |
| BP-BLUEPRINT-0016-R02-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention | D5 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0016-R02-AC-001` | `DEVICE-CASE apps/flutter/integration_test/native_session_custody_test.dart::acceptance: BP-BLUEPRINT-0016-R02-AC-001: Create an event on instance A, poll on B, then reconnect beyond retention` |
| BP-BLUEPRINT-0287-R03-AC-001: Provider accepted, push wake and authenticated read generate three different states | D5 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0287-R03-AC-001` | `DEVICE-CASE apps/flutter/integration_test/native_session_custody_test.dart::acceptance: BP-BLUEPRINT-0287-R03-AC-001: Provider accepted, push wake and authenticated read generate three different states` |
| BP-BLUEPRINT-0293-R01-AC-001: A reused token from another tenant/environment receives no wake event | D5 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0293-R01-AC-001` | `DEVICE-CASE apps/flutter/integration_test/native_session_custody_test.dart::acceptance: BP-BLUEPRINT-0293-R01-AC-001: A reused token from another tenant/environment receives no wake event` |
| BP-BLUEPRINT-0409-R02-AC-001: Restart one of two backend instances after event publication | D5 | `BP-PUSH-WAKE-001` | `BP-BLUEPRINT-0409-R02-AC-001` | `DEVICE-CASE apps/flutter/integration_test/native_session_custody_test.dart::acceptance: BP-BLUEPRINT-0409-R02-AC-001: Restart one of two backend instances after event publication` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file and its anchors file):

```text
Implement Feature 26 from @features/feature-26-native-session-custody.md on branch `feature/26-native-session-custody`.

Use @features/anchors/BPA-NATIVE-SESSION-CUSTODY.json as the executable contract: every row is a test in the named file with the quoted case name; files outside a task's declared write paths are in `new_paths` (common/graph-*.spec.ts, Flutter tests and integration tests) and must be created.
Order: policy helper (D2) -> atomic audit/outbox, lease/CAS jobs, identifier binding, predicates, cursors, device-token binding, file state machine, legal/readiness gating (D3) -> native secure-adapter consolidation and portal/native journeys (D4) -> acceptance incl. device lane (D5).
Rules: never persist a reusable access token or a second credential copy; audit commits in the same transaction; no process-local correctness; every query carries tenant AND school AND resource predicates; push is a wake hint only; clients never choose storage paths; no legal number or region defaults.
Native stays disabled until the at-rest representation is approved and proved on device. Regenerate OpenAPI/clients through the pinned scripts; canonical backend verification `run` then `check`; Flutter: FLUTTER_SUPPRESS_ANALYTICS=true. Do not implement behavior not in this spec.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-NATIVE-SESSION-CUSTODY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY`: `backend/src/common/graph-event-feed-cursor.helper.ts`, `backend/src/common/graph-file-revocation-boundary.helper.ts`, `backend/src/common/graph-file-transfer-capability.helper.ts`, `backend/src/common/graph-identifier-contract.helper.ts`, `backend/src/common/graph-legal-matrix-gate.helper.ts`, `backend/src/common/graph-ops-readiness-gate.helper.ts`, `backend/src/common/graph-push-wake.helper.ts`, `backend/src/auth/native-session-custody.controller.ts`, `backend/src/auth/native-session-custody.helper.ts`, `backend/src/auth/dto/native-session-custody.dto.ts`
- `PRODUCT-D4-BPA-NATIVE-SESSION-CUSTODY`: `apps/flutter/lib/core/api/file_transfer_capability.dart`, `apps/flutter/lib/core/auth/native_provider_custody.dart`, `apps/flutter/lib/core/notifications/push_wake_catchup.dart`, `apps/flutter/lib/core/realtime/event_feed_catchup.dart`

---

## Definition of Done

- [ ] every anchor in `features/anchors/BPA-NATIVE-SESSION-CUSTODY.json` implemented and passing in its canonical check (D2 helper spec, D3 primitives, D4 journeys, D5 acceptance); no anchor weakened to pass
- [ ] migrations applied and reversible; OpenAPI + generated TypeScript and Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (two tenants, two sibling leaves, separately constructed authorized and forbidden actors)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] storage-inspection gate on a real device shows no reusable access token and a single credential authority; native flag remains off until the ADR is accepted
- [ ] multi-instance tests (publish on A/poll on B, revoke on A/deny on B, kill worker before/after provider effect) pass with revert/restore proofs
- [ ] removing any single scope predicate or audit-atomicity rule makes its anchor fail; sibling-school fixture catches each
- [ ] proxy boundary tests show cutoff at the next declared boundary and no UI claim of recalling delivered bytes
- [ ] no artifact is labelled release-ready without the signing/domain/provider/legal/activation receipts (script check)
- [ ] the existing `GET /events`, `POST /notifications/device-token` and `POST /files/upload-url`/`confirm` routes are migrated onto (or gated behind) the contracts above, with a route-collision test for the shared `/events` prefix; no second event feed or device-token store exists
- [ ] `bash scripts/ci-local-gates.sh` green including Flutter gates [40] and [58], and the canonical backend receipt `check` current for the exact tree; every authorization denial logged by operation and reason class only; every `BP-GLOBAL-AC` A cell has evidence

---

## Out of Scope

- Web BFF session, CSRF and login ceremonies: [BPA-WEB-NATIVE-CREDENTIALS](feature-42-web-native-credentials.md), [BPA-AUTH-CEREMONIES](feature-05-auth-ceremonies.md) (ADR-005).
- Native local authentication, biometric/PIN and transport pinning: [BPB-SECURITY-PRINCIPAL-THREAT](feature-82-security-principal-threat.md), [BPB-SECURITY-KEYS-SUPPLY-CHAIN](feature-80-security-keys-supply-chain.md) (disabled until accepted ADRs).
- File capability custody details and scan pipeline: [BPA-DURABLE-PROCESS](feature-15-durable-process.md), [BPB-API-FILE-ISSUANCE](feature-54-api-file-issuance.md).
- Grants, ceilings and revocation semantics: feature 30 [BPA-PRINCIPAL-CAPABILITIES](feature-30-principal-capabilities.md).
- Per-surface offline boundaries and error contract: features 27 and 25.
- Country-profile bounding: feature 28.
- Communication moderation, provider delivery receipts and message content: [BPA-COMMUNICATION-MODERATION](feature-09-communication-moderation.md), [BPB-PROVIDER-WEBHOOK-DELIVERY](feature-76-provider-webhook-delivery.md).
- Domain-specific criteria carried under BP-LEGAL-001 (payroll, recruitment, enrolment, handover, document attachment) are proved in their own features (29, 32, 31); here only the legal-matrix gating of unauthorized sample constants and protected fields is proved.
- Hosting migration, DNS and signing certificates: LB-28, LB-29, LB-10 (owner actions).

---

## Release Status

| Row | Standing in FIRST_SCHOOL_PORTAL_V1 | Evidence |
|---|---|---|
| `BP-AUDIT-ATOMICITY-001`, `BP-IDENTIFIER-CONTRACT-001`, `BP-LEGAL-001`, `BP-OPS-READINESS-001`, `BP-FILE-REVOCATION-BOUNDARY-001` (only if exports or files are enabled) | Control prerequisites: "referenced, never enabled"; they govern the proposed-ENABLED list-A operations (`BP-AUDIT-WRITE-001`, row 44) | Profile section 3 control list |
| `BP-BLUEPRINT-0011-001` (service-role isolation) | Full-scope control prerequisite, not in the profile's control list; the same property is exercised by the pre-release two-tenant, two-sibling-leaf isolation evidence (`BP-AUTHORITY-AC-002`, LB-21) | Profile section 1, LB-21; register |
| `BP-EVENT-FEED-READ-001`, `BP-PUSH-WAKE-001` | **Disabled** (list C) | Profile section 3C |
| `BP-FILE-TRANSFER-001` | **Disabled** (list B, no uploads) | Profile 3B; OWNER-FILE-001 |
| `BP-NATIVE-PROVIDER-CUSTODY-001` | Not in profile (native excluded); native local-auth/transport/distribution controls are N/A candidates | Profile sections 3 and 4 |

**Waiting on owner decisions:** the approved native at-rest representation (threat-model/ADR), signed PROFILE-R1/TRUST receipts (LB-05, LB-10), legal matrix (LB-08), hosting/domain (LB-28/LB-29), OWNER-OPS-001 SLOs. **Post-launch:** first native profile (credential custody device proof, event feed and push classes), file uploads/exports, additional jurisdictions.

### Register standing of each bound requirement

Generated from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (sections 3A, 3B, 3C and the control-prerequisite list); the register disposition `APPROVED_REQUIREMENT` is a preparer's label, not approval.

| Requirement | Kind | Register profile | FIRST_SCHOOL_PORTAL_V1 standing |
|---|---|---|---|
| `BP-AUDIT-ATOMICITY-001` | CONTROL_PREREQUISITE | PILOT_TEMPLATE_UNAPPROVED | Control prerequisite, referenced and never enabled |
| `BP-BLUEPRINT-0011-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-EVENT-FEED-READ-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Disabled (list C) |
| `BP-FILE-REVOCATION-BOUNDARY-001` | CONTROL_PREREQUISITE | PILOT_TEMPLATE_UNAPPROVED | Control prerequisite, referenced and never enabled |
| `BP-FILE-TRANSFER-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Owner-decision candidate (list B), disabled unless the packet enables it |
| `BP-IDENTIFIER-CONTRACT-001` | CONTROL_PREREQUISITE | PILOT_TEMPLATE_UNAPPROVED | Control prerequisite, referenced and never enabled |
| `BP-LEGAL-001` | CONTROL_PREREQUISITE | PILOT_TEMPLATE_UNAPPROVED | Control prerequisite, referenced and never enabled |
| `BP-NATIVE-PROVIDER-CUSTODY-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-OPS-READINESS-001` | CONTROL_PREREQUISITE | PILOT_TEMPLATE_UNAPPROVED | Control prerequisite, referenced and never enabled |
| `BP-PUSH-WAKE-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Disabled (list C) |

**Activation blockers from the register (generated).** 10 of the 10 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? This section answers it for this feature without claiming any state the evidence does not yet support.

### 1. Specification integrity

Evidence: 60 PRODUCT_SPEC acceptance entries across ten requirements; 48 `ACCEPTED` Blueprint candidates (listed above); CLAUDE.md rules 3, 5, 6, 8 and the recurring correctness invariants; ADR-002/003/005/007; FIRST_SCHOOL_PORTAL_V1 control-prerequisite list; owner decisions OWNER-IDENTITY-001, OWNER-FILE-001, OWNER-API-001, OWNER-OPS-001, LB-08. Limits stated: the native at-rest representation is undecided (threat-model/ADR pending); the package name is narrower than its content; the independent Blueprint review is not yet captured.

**Falsifiers (evidence that would prove this specification wrong):**

- Platform-storage inspection after login/refresh/restart/background finds a reusable access token or a second credential copy that cannot be removed with the chosen SDK (then the refresh-only design is wrong and native stays disabled).
- A protected reversible mutation commits without its audit/outbox fact, or an irreversible effect lacks a durable pre-attempt fact.
- Two instances disagree: an event is lost, a revoked actor is served from cache after the next protected boundary, or a stale worker completes a job.
- Removing a scope predicate is not detected by the sibling-school fixtures.
- A push payload is rendered as truth, or a file revocation test claims recall of delivered bytes.
- A capability enables without current legal/provider/ops evidence, or an artifact is labelled release-ready without receipts.

### 2. Implementation conformance

Chain, kept whole for every one of the 60 acceptance entries: requirement (FR list) -> acceptance criterion (Gherkin scenario) -> decision (owner decisions and ADRs in Related and Blueprint Reconciliation) -> implementation boundary (graph tasks `PRODUCT-D2..D5-BPA-NATIVE-SESSION-CUSTODY` and the write paths in the anchors file) -> independent evidence (the anchor named in the Test Coverage Map, with a revert/restore mutation proof) -> production signal (Observability & Operations) -> recovery control (Failure Modes & Recovery and Rollout). The two fresh-process exact-repeat zeros required for code convergence are taken against the unchanged, content-addressed anchor set `features/anchors/BPA-NATIVE-SESSION-CUSTODY.json`; learning may change this contract only before the zero anchor.

Detection: missing-audit-fact alert (zero), orphaned/duplicate job alerts, cursor scope-swap and revocation-lag metrics, storage-inspection gate in CI/device lane, readiness-receipt gauge. Containment: kill switches per capability (event feed, push class, file proxy), evidence expiry job disabling dependents, native flag, tenant restriction by the operator. Reversal: report-only modes, expand/contract migrations, append-only audit and events; no audit or outbox row is ever dropped.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | Atomic audit/outbox helper, lease/CAS jobs, identifier binding, predicates, cursor/event, device-token binding, file state machine, legal/readiness gating and the consolidated native session authority are merged (native behind the disabled flag). |
| VERIFIED | All 60 acceptance entries x D2-D5 anchors pass (two-instance integration, Flutter unit/widget, device storage-inspection lane when native is approved) with revert/restore proofs. |
| CODE-CONVERGED | Engineering-graph `next` reports no open node for the feature; semgrep ratchet shows no token-at-rest or unscoped-query regressions. The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; anchor set `features/anchors/BPA-NATIVE-SESSION-CUSTODY.json`; no weakened or deleted anchor. |
| RELEASE-READY | Native at-rest ADR accepted; legal matrix and operations evidence accepted; PROFILE-R1/R2 and TRUST-R1/R2 receipts signed; hosting/domain receipts (LB-28/LB-29) in place; signing receipts for the artifact. |
| PRODUCTION-COMPLETE | Observation window on the deployed artifact: zero missing audit facts, zero lost events, revocation effective at the next protected boundary across instances, restore drill passed, no readiness claim without receipts; native: device-lane evidence on the first approved profile. |

**Owned follow-ups (nothing here may be FIXED-NOT-LIVE without a named owner action):**

- Threat-model/ADR owner: decide and approve the native at-rest session representation (CLAUDE.md rule 3); until then native stays disabled.
- Owner: sign PROFILE-R1/R2 and TRUST-R1/R2 (LB-05, LB-10); confirm hosting and domain receipts (LB-28, LB-29).
- Counsel (LB-08): fill the jurisdiction and data-class matrix rows these controls reference (retention horizon, residency, incident deadlines).
- Owner (OWNER-OPS-001): SLOs, restore drill schedule, observation window length.
- Owner (OWNER-FILE-001): whether any file or export capability is enabled after V1.
- Engineering lead: amend declared write paths for the new common specs and Flutter tests; schedule consolidation of the three native token stores.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
