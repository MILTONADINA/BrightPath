# Feature: Security Operations: Visitors, Rounds, Incidents and Work Orders

**Feature ID:** 33  
**BrightPath feature:** BPA-SECURITY-OPERATIONS
**Branch pattern:** `feature/33-security-operations`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** Give security staff separate, minimised records for visitor entry/exit, assigned guard rounds, restricted incident evidence and facilities work orders, so that no record infers danger, fabricates a completed physical round or replaces the school's physical access, evacuation and emergency procedures  
**Graph tasks:** PRODUCT-D1-BPA-SECURITY-OPERATIONS (spec) · PRODUCT-D2..D5-BPA-SECURITY-OPERATIONS (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 36 — Tenancy Lifecycle](feature-36-tenancy-lifecycle.md) (tenant and school-leaf scope) and [Feature 37 — Tenant Isolation](feature-37-tenant-isolation.md) (scoped reads and audit); [Feature 54 — API File Issuance](feature-54-api-file-issuance.md) and [Feature 73 — Provider Custody](feature-73-provider-custody.md) for any incident evidence attachment (disabled in release 1, OWNER-FILE-001); candidate-family gate of BLUEPRINT.md section 5.1 must be approved before activation
**Related:** PRODUCT_SPEC BP-SECURITY-VISITOR-ENTRY-001, BP-SECURITY-ROUND-001, BP-SECURITY-INCIDENT-001, BP-FACILITY-WORK-ORDER-001, BP-SECURITY-OPERATION-PRIVACY-001; BLUEPRINT.md 5.1-5.3 (BP-DEPT-SECURITY-001, BP-CAND-0167); ADR-006; SECURITY_SPEC 3; owner decisions LB-04, LB-08, LB-18; release profile FIRST_SCHOOL_PORTAL_V1 (not listed)

---

## User Stories

### US-33.1: Record a purpose-limited visitor entry and exit
**As a** security officer at a school gate  
**I want to** record who is on site, why, who they are visiting and when they left, using only the identity the school's entry procedure needs  
**So that** the school has an auditable minimum visitor history without the register ever granting access to anything or replacing the physical entry check

**Priority:** P2  
**Independent test:** Register a visitor, exit them, correct a mistake and let the entry expire; the history shows each step, no tenant permission appears, and the identity fields are the configured minimum  
**Acceptance scenarios:** see ### US-33.1 under Acceptance Criteria

### US-33.2: Record an assigned guard round with truthful completion
**As a** security officer on patrol  
**I want to** log each checkpoint observation of my assigned round, including when I am offline, without the system ever marking a physical round complete that I did not walk  
**So that** supervisors see the true patrol state and late or duplicate syncs cannot invent a finished round or expose unrelated learners or locations

**Priority:** P2  
**Independent test:** Log two checkpoints offline with no GPS fix, sync late and twice; the round shows two observations, the late flag, an incomplete status and no duplicate  
**Acceptance scenarios:** see ### US-33.2 under Acceptance Criteria

### US-33.3: Record restricted incident evidence without prejudging it
**As a** security officer or school administrator  
**I want to** record an incident and its evidence as an allegation that only current incident actors can read  
**So that** no category, label or prior history infers dangerousness or triggers external reporting, and evidence is held only as long as lawful retention allows

**Priority:** P2  
**Independent test:** Record an incident, change an actor, then read as a former actor and as a current actor; the former actor is denied and no external report was sent  
**Acceptance scenarios:** see ### US-33.3 under Acceptance Criteria

### US-33.4: Run a facilities work order under its own authority
**As a** facilities coordinator  
**I want to** create, assign and close a maintenance work order whose access and completion are decided by facilities authority, not by a security report  
**So that** a security report cannot unlock maintenance access and a closed order never declares a site safe without the actual authority having said so

**Priority:** P3  
**Independent test:** File a security report naming a room; no maintenance access appears. Close an order without completion evidence; the close is refused  
**Acceptance scenarios:** see ### US-33.4 under Acceptance Criteria

### US-33.5: Keep visitor, round and incident records distinct and manual-first
**As a** school administrator  
**I want** each security record type to hold only its own minimum data and the app to present the manual procedure whenever it cannot confirm physical state  
**So that** a guard can log a round without reading visitor identities or incident evidence, and an outage never tells staff that evacuation or access control is complete

**Priority:** P1  
**Independent test:** As a guard, record a round and attempt to read visitors and incident evidence (both denied); simulate an outage and see the manual procedure instead of any completion claim  
**Acceptance scenarios:** see ### US-33.5 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-FACILITY-WORK-ORDER-001): A facilities work order MUST have its own actor set and authority (creator, assignee, approver, completer), distinct from any security report; creating or linking a security report MUST NOT create, widen or imply maintenance access to a location.
- **FR-002** (BP-FACILITY-WORK-ORDER-001): Closing a work order MUST require the completion evidence configured for its type, and closure MUST NOT set, imply or display "site safe" unless an authority with the safety decision has recorded that decision separately.
- **FR-003** (BP-FACILITY-WORK-ORDER-001): Work orders MUST carry tenant and leaf-school scope server-derived from the caller; assignment, completion and reads predicate the same scope, and replaying a create or close with the same intent returns the one prior outcome.
- **FR-004** (BP-SECURITY-INCIDENT-001): A security incident MUST be stored as a restricted record of an allegation: category, severity and prior incident history MUST NOT be used to compute dangerousness, a risk score or a person label, and MUST NOT trigger automatic external reporting (police or authority contact is a separate, human, separately authorized act).
- **FR-005** (BP-SECURITY-INCIDENT-001): Evidence (descriptions, persons involved, witnesses, attachments) MUST be readable only by the incident's current actors (reporter, assigned handler, reviewers added as actors by a holder of `security.incident.review` in the same leaf school); no role label, school-wide authority or title grants evidence access by itself, access MUST be re-evaluated at every read, and it MUST end when the actor is removed or lawful retention expires.
- **FR-006** (BP-SECURITY-INCIDENT-001): Retention and deletion of incident evidence MUST follow the lawful retention class chosen by the school's legal matrix (LB-08); expiry and legal hold are enforced by the server, and a correction appends a new version without erasing the original.
- **FR-007** (BP-SECURITY-OPERATION-PRIVACY-001): Visitor entries, guard rounds, incidents and work orders MUST be four distinct records with separate capabilities; a principal holding only the round capability MUST NOT be able to read visitor identity or incident evidence, directly or through a join, list, search, export or sync pull.
- **FR-008** (BP-SECURITY-OPERATION-PRIVACY-001): When connectivity or a backend dependency is unavailable, the surfaces MUST show the approved manual procedure and MUST NOT report physical evacuation, headcount or access control as complete, in any status, badge, summary or notification.
- **FR-009** (BP-SECURITY-OPERATION-PRIVACY-001): Security operations MUST NOT replace physical access control, evacuation or emergency authority; the product states this in the UI copy and the runbook, and no operation is named or documented as an emergency control.
- **FR-010** (BP-SECURITY-ROUND-001): A guard round observation MUST be recorded against a round the guard is assigned to, carrying its capture provenance: device-captured time, sync time, whether a location fix was present, and whether it arrived late; the server MUST NOT derive "completed" from sync time or from the mere presence of rows.
- **FR-011** (BP-SECURITY-ROUND-001): A round is completed only when every required checkpoint has an observation whose provenance satisfies the configured rule; missing GPS, missing network or late sync MUST leave the round incomplete or flagged and MUST NOT fabricate a physical completion.
- **FR-012** (BP-SECURITY-ROUND-001): Offline round observations MUST replay as allowlisted typed operations with a stable client `id`/`intent_id`; duplicates reconcile to exactly one observation, a replay never overwrites a later correction, and a response never reveals other learners, locations or officers.
- **FR-013** (BP-SECURITY-VISITOR-ENTRY-001): A visitor entry MUST hold only the identity fields the school's configured entry procedure requires (name and purpose by default; an identity-document number, phone or email only where the procedure names them), with a stated retention class; the existing `visitor_logs` columns for ID number, phone and email MUST NOT be collected by default.
- **FR-014** (BP-SECURITY-VISITOR-ENTRY-001): Registering a visitor MUST NOT create a user, role, session, invitation or tenant permission, and MUST NOT open a door or satisfy a physical entry procedure; the entry records that staff performed the procedure, not that the visitor is cleared.
- **FR-015** (BP-SECURITY-VISITOR-ENTRY-001): Exit, expiry (auto-close after the configured day boundary) and corrections MUST append auditable history entries keeping the minimum data; a correction never deletes the original entry, and reads are limited to the school's security capability holders.
- **FR-016** (BP-FACILITY-WORK-ORDER-001): Publishing a work-order type and recording a safety decision MUST require a current school appointment for that exact operation, tenant, leaf school and principal, made by a different person, inside its validity window, with an opaque authority reference, for a principal who is currently a member of that school; a role title grants nothing. With no appointment source bound the operation MUST refuse with `SECURITY_LIFECYCLE_AUTHORITY_NOT_AVAILABLE`, otherwise a missing or failing appointment MUST refuse with `SECURITY_LIFECYCLE_AUTHORITY_REQUIRED`, including on a retry of an earlier success; neither writes anything. **Appointment source (supervisor ruling, PROVISIONAL, owner confirms before main):** the appointment is the school's named-approver nomination (feature 30 FR-025..FR-028), family `security.work_order_types` for a type publication and `security.facility_safety` for a safety decision. The appointer is the nomination's `granted_by` (never the appointee), the window is its effective window (a nomination with no end date is no appointment here), and the authority reference is `access_grant:<id>`. A module that binds this source answers 403, never `SECURITY_LIFECYCLE_AUTHORITY_NOT_AVAILABLE`.
- **FR-017** (BP-FACILITY-WORK-ORDER-001): A work-order type publication MUST append the next immutable version after the publisher's expected predecessor, refuse a stale predecessor and a malformed command before any effect, leave earlier versions and the orders bound to them unchanged, serialize per school, and write its audit receipt in the same transaction. A repeated publication id replays only for the same actor and the same command, proven by that receipt; anything else refuses with `SECURITY_LIFECYCLE_STALE_OR_REUSED`. Every read it makes predicates tenant and leaf school. **Drafter and publisher (defaults 22, PROVISIONAL):** a type is drafted and edited by a `facility.workorder.manage` holder; each revision is an append-only record that names its author. It is published by an appointed person (FR-016) who wrote no revision of that draft, with a fresh step-up, against the reviewed revision: an author refuses with `SECURITY_LIFECYCLE_SECOND_PERSON_REQUIRED` and a draft changed since review refuses as stale. The publication route that carries no draft refuses an appointed caller with `SECURITY_LIFECYCLE_DRAFT_REQUIRED` and writes nothing. An appointment itself needs no second administrator.
- **FR-018** (BP-FACILITY-WORK-ORDER-001): A safety decision MUST be appended, never edited: a correction names the latest decision of that order and carries a later time, the order's own status is not changed, only an order of the caller's own school can receive one, and the decision and its audit receipt commit together; retries follow FR-017. A `not_safe` decision (stop use) takes effect at once on one appointee's act. A `site_safe` that releases it MUST come from an appointee who recorded none of the `not_safe` decisions of that order since its last `site_safe` (`SECURITY_LIFECYCLE_SECOND_PERSON_REQUIRED`).
- **FR-019** (BP-SECURITY-ROUND-001): A round assignment MUST be issued, revoked or reassigned only by a person the school has named for round assignments, who is a current member of that school and is not the assigned officer, for an officer who is a current member of the same school; with no approver source bound it refuses with `SECURITY_ROUND_APPROVER_NOT_AVAILABLE`, otherwise a refusal is `SECURITY_ROUND_APPROVER_REQUIRED`. Checkpoints, window and completion rule are explicit, never defaulted. A revocation is a separate append-only record (the database refuses update, delete and truncate, and client database roles cannot read it); the original assignment is not rewritten; a reassignment revokes and issues in one transaction or not at all; the same officer is not reissued for the same round; each change writes an audit receipt with opaque reason and evidence references in the same transaction. Another school's or tenant's assignment answers as not found and nothing is written.
- **FR-020** (BP-SECURITY-ROUND-001): After a revocation the officer's new observation, repeated observation and round read MUST refuse with `SYNC.PRELOAD.SCOPE_REVOKED` and the assignment list MUST omit it; an observation write re-checks revocation under the same lock as the revocation; earlier observations are kept.
- **FR-021** (BP-SECURITY-VISITOR-ENTRY-001, BP-SECURITY-INCIDENT-001): Superseded by the governed record lifecycles FR-029 (entry procedures) and FR-030 (retention policies): there is no separate refusing operation, and publication is refused by those lifecycles until the school has named a publisher. The lawful identity and retention values stay with the school and counsel (LB-08).
- **FR-022** (BP-SECURITY-OPERATION-PRIVACY-001): A refused lifecycle or round-assignment authority MUST be logged, and the log line MUST NOT carry a person, tenant, school or record identifier or any command content.
- **FR-023** (BP-FACILITY-WORK-ORDER-001, BP-SECURITY-ROUND-001): The database MUST refuse update, delete and truncate of work-order type publications, safety decisions and round assignments, and update or delete of the audit receipts of a publication, safety decision, assignment issue and revocation, which replay relies on. The only exceptions: rows removed with their tenant or school, the audited retention purge of receipts, and clearing a receipt's user reference when that user account is deleted.
- **FR-024** (BP-FACILITY-WORK-ORDER-001): The assignee or completer of a work order MUST NOT record its safety decision (`SECURITY_LIFECYCLE_SELF_DECISION`); nobody certifies their own work. Neither MUST the person who reported the work: who raised the work order, or who reported the incident it is linked to.
- **FR-025** (BP-FACILITY-WORK-ORDER-001, BP-SECURITY-ROUND-001, BP-SECURITY-VISITOR-ENTRY-001, BP-SECURITY-INCIDENT-001): Every governed lifecycle operation above MUST be reachable only through an authenticated NestJS route, gated by the school-named appointment or approver port (deny by default) and, where an existing capability names the family (type publication and reads of types and decisions), by that capability too, with a validated DTO that takes no tenant, school, actor or time from the caller; its lists are keyset pages of at most 100 rows of the caller's own tenant and school; the routes are registered with the security family's controllers, so a release-restricted runtime has none of them.
- **FR-026** (BP-SECURITY-OPERATION-PRIVACY-001): A refused lifecycle or round-assignment authority on a route MUST also leave a denied audit receipt holding the operation only, with no target identifier and no command content.
- **FR-027** (BP-FACILITY-WORK-ORDER-001, BP-SECURITY-ROUND-001): When the bound source says the school has named nobody for the family or operation, the step MUST refuse with `SECURITY_LIFECYCLE_APPOINTEE_NOT_NAMED` or `SECURITY_ROUND_APPROVER_NOT_NAMED`, carrying `prompt: name_approver` and the family, so a screen can offer to invite and name one; nothing is written.

### Governed record lifecycles (FR-028..FR-033)

These clauses give the records product code already reads their one producer. Behaviour that another spec owns is built against, not restated: the security profile's parameter catalogue, deployment binding and activation comparison (feature 34, FR-004, FR-005) and the redirect matcher and its refusal code (feature 79, FR-008).

- **FR-028** (every governed record): a record MUST be produced only by drafting a version and publishing that draft. Drafts and publications are append-only in the database (no update, delete or truncate); a correction is a new version that supersedes. A publisher MUST differ from the drafter. A write carries a client `intent_id` and is applied once; the same id with a different request is refused. A publication whose draft was written against a version that is no longer the latest MUST be refused as stale. Existing rows are neither rewritten nor imported. No value is seeded.
- **FR-029** (visitor entry procedures): a school staff member holding `security.visitor.record` drafts; a person the school named for family `security.entry_procedures` publishes (the port `isNamedApprover` refuses by default, and the refusal carries the invite-and-name-an-approver prompt). The version in force is the newest published row of `security_entry_procedures` for that tenant and school; a draft is never that row. Publication takes effect at once.
- **FR-030** (retention policies): a staff member of the school holding the record kind's capability (`security.incident.review` for incident evidence, `security.visitor.record` for visitor entries, `security.round.record` for round observations) drafts; a person named for family `security.retention_policy` publishes. The period is data the school enters: none is seeded, defaulted or derived (LB-08, open question 5). Versions are numbered per school and record kind so that the newest version is the newest publication.
- **FR-031** (security profile versions, platform control-plane, feature 34): one platform operator drafts, a different one approves, through a port that refuses by default. The draft must pass feature 34's closed parameter schema. A draft that is weaker than the version in force on any setting whose ordering the code defines (an entry that admits a value the earlier rule refused, an entry removed or added, a required provider feature removed, a larger `evidence_max_age_seconds`) MUST be refused unless the approver's publication names every weakened setting and records a reason. The first version of a new profile id is compared with the version the deployment is bound to. The deployment binding stays feature 34's: publication never re-binds a running deployment. **What a draft's parameters are, and their limits:** `entries` gives, for any of the 16 settings of feature 34's closed catalogue (each at most once), one rule: a range (`min` not above `max`) or a set of 1 to 32 allowed values. **Three limits of a draft:** (1) it holds no text value in a rule, so it cannot carry an algorithm name (feature 34, FR-004); (2) every number is whole, from 0 to 2147483647, so no negative value and no fraction; (3) a new setting needs a migration, because the database check names the catalogue. Each of today's settings is a count or a duration. `required_provider_features` holds at most 32 names, each 1 to 64 characters of letters, digits, `_`, `.` and `-`. A draft is kept in typed columns, not in a JSON document, and these limits are refused by the service (`SECURITY.VERSION.INVALID`) and by database checks; a request over the size limits is refused before that, at validation (400).
- **FR-032** (redirect allowlist, platform control-plane, feature 79): one platform operator drafts, a different one approves. A version is the complete list of exact origins (scheme, host, port) for one surface: no pattern, no prefix, no path. With a version in force for a surface the reader admits only its origins; with none it behaves as before. Nothing outside publication adds an origin.

  **FR-032 operator binding (job J199; PROVISIONAL until the owner registers `BP-REDIRECT-ALLOWLIST-PUBLISH-001`).** The port is bound to the existing live platform-operator grant (INV-AUTHZ-044): a tenant-less account with a live PLATFORM grant, read on every request; no new grant, role or capability. A school-bound account and an impersonated session are refused. Drafting and publishing additionally require the signed operator roster (feature 30 FR-091/FR-092) to name the person for that exact duty (PROVISIONAL, CTO default 5, 2026-12-31): `platform.redirect_allowlist.draft.create` to draft, `platform.redirect_allowlist.publish` to publish. An absent or unverified roster refuses both. The three reads need the live grant AND one of the two duties above, read from the same verified roster and recorded mark, without recording anything (J199 brief ruling 2, PROVISIONAL). A read never records a roster order; a read whose roster is not exactly the recorded mark is refused like a write. Drafting and publishing need a fresh step-up of the current BFF session (existing purpose `PLATFORM_ROLE_GRANT`, PROVISIONAL); a Bearer session of a tenant-less operator cannot step up and is refused. Publication needs a second, different operator. The routes are catalogued under the pending id on no release list, so a release-restricted runtime refuses them. Each row is also `deny_only` (PROVISIONAL, CTO default 19, 2026-12-31): the refusal holds even if a profile names the operation, until an owner-signed release profile and its execution binding change the row.

  Acceptance criteria (`backend/src/common/security-content/redirect-allowlist-lifecycle.http.spec.ts` unless named):
  - `BP-REDIRECT-ALLOWLIST-PUBLISH-AC-001`: through the real routes and guards, one live operator drafts, a second publishes, and the drafts, versions and origins in force read back; the drafter cannot publish.
  - `...-AC-002`: an account with no live grant, a school-bound account holding a grant row, and an impersonated session are refused and nothing is written; so is a live operator the roster does not name for that duty, and a rostered person without a live grant.
  - `...-AC-002b`: with a verified roster, a live operator named for neither duty is refused every read; a live operator named for either duty reads all three lists; a rostered duty holder with no live grant is refused; with no verified roster every read is refused.
  - `...-AC-003`: a write without a live step-up, and a Bearer-channel write, are refused and nothing is written.
  - `...-AC-004`: every route has one catalogue row under the pending id, and a release-restricted runtime refuses every route (`release-catalogue/fragments/redirect-allowlist.entries.spec.ts`).
  - `...-AC-005`: the portal screen `/platform-admin/redirect-allowlist` has a menu entry, picks the surface and the draft from lists, shows a failed read as "Could not load. Try again." and never as empty (`RedirectAllowlistPage.test.tsx`).

  **FR-032 return addresses (brief b0101, J199; PROVISIONAL, the owner may change it before main).**
  - **Ending.** Any live operator the roster names for either duty, with a fresh step-up, may end one origin of a surface alone: `POST /platform/redirect-allowlist/endings` with `intent_id`, `reason`, `surface` and `origin`. Ending only narrows, so it needs no second person. It is the sixth route of this family. An ended origin is refused from the next request on. A later publication that names the origin again admits it again; a draft written before the ending and naming the origin MUST NOT be published (`SECURITY.VERSION.STALE`). An origin that is not admitted now cannot be ended. The product's own origin cannot be ended.
  - **Publication names what was reviewed.** The approval carries the draft's `base_version`, compared under the lock; only the newest draft of the version in force can be published (`SECURITY.VERSION.STALE`).
  - **Read again in the writing transaction.** After the lock, each write reads again the live platform-operator grant, the roster duty and this session's second factor; each act stores its own intent with person, act and content, and the same intent with other content or by another person is refused.
  - **An empty list.** With no admitted origin for the portal surface (no version and no usable older row, a version with no origin, or every origin ended) exactly the product's own origin (the configured `FRONTEND_URL`) passes. A publication whose draft cannot be read still admits nothing. Other surfaces admit nothing when empty.
  - **Scheme.** https only; `http://localhost` and `http://127.0.0.1` pass only in an explicit development or test runtime (INV-SEC-057).
  - **Path.** This family lists origins; a version holds no path (FR-032 above), although the brief asks for a match on the path too.
- **FR-033** (second-factor records): the identity provider is the only second-factor authority (feature 05, FR-002, FR-012). `public.user_2fa` is quarantined legacy material and MUST NOT gain a producer.

Refusal codes: `SECURITY.VERSION.APPROVER_REQUIRED` (403), `SECURITY.VERSION.SELF_APPROVAL` (403), `SECURITY.VERSION.OPERATOR_REQUIRED` (403), `SECURITY.VERSION.STALE` (409), `SECURITY.VERSION.ALREADY_PUBLISHED` (409), `SECURITY.VERSION.INVALID` (422), `SECURITY.VERSION.WEAKENING_UNACKNOWLEDGED` (409), plus the existing `SECURITY.RECORD.NOT_FOUND`, `SECURITY.CAPABILITY.REQUIRED` and `IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST`.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-FACILITY-WORK-ORDER-001`, `BP-SECURITY-INCIDENT-001`, `BP-SECURITY-ROUND-001`, `BP-SECURITY-VISITOR-ENTRY-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-SECURITY-OPERATION-PRIVACY-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- BLUEPRINT.md section 5 treats Security/facilities as a candidate family (BP-DEPT-SECURITY-001): its requirements are approved as specification only, and no route, navigation item, SDK operation, sync type or job may be advertised until the section 5.1 family contract and ADR-007 admission exist.
- FIRST_SCHOOL_PORTAL_V1 does not list any of these rows (staff-only, no boarding, transport or clinic by planning default, LB-04); they ship disabled and denied at the server in the first release.
- CLAUDE.md routes guard rounds and security operations to the native app "when separately specified/enabled"; the first cohort is portal-only and online-only (LB-18), so the offline behavior here is a specified target, not a launch promise.
- Today's code is a prototype: `backend/src/security-ops/` (rounds, incidents) and `backend/src/security/` (visitors, gate passes, on-prem) plus `backend/src/maintenance/`; their presence is inventory, not conformance.
- Work orders are modelled in this feature as their own typed operation; whether they reuse the `maintenance_requests` tables is an OPEN design decision recorded in Dependencies, Risks & Open Questions.

## Edge Cases

- Visitor registered with no identity document where the procedure requires one: the entry is refused with a typed validation error that preserves the entered fields.
- Visitor still on site after the day boundary: the entry auto-expires and is shown as "expired, not confirmed departed" - never as departed.
- Round synced with `round_time` more than 5 minutes ahead of server time: rejected with `SYNC.ROUND_TIME_AHEAD` (existing contract); the client may retry with the corrected time.
- Two officers replay the same round id: the second officer's replay is refused with `ROUND_NOT_ASSIGNED` (no exception for supervisors or administrators, who read but never write observations on another officer's behalf); a replay never re-owns the row.
- GPS permission denied or no fix: the observation is accepted with `location_present=false`, and completion rules decide the round state.
- Incident reporter removed from the school: reporter access ends; evidence remains for current actors and the legal retention clock continues.
- Security report mentions a location under maintenance: the link is informational and carries no access.
- Outage during a drill: no "all clear", no auto-completed headcount; the manual procedure panel is the only content.

## Success Criteria

- **SC-001**: Every AC row of the five requirements has a passing anchor in all four implementation tasks (D2-D5).
- **SC-002**: In an adversarial run, a guard with only the round capability reads zero visitor identities and zero incident evidence through list, get, search, export and sync pull.
- **SC-003**: Across 100 randomized offline replays (duplicates, reordering, late sync, missing GPS), the system produces zero fabricated completed rounds and exactly one observation per client id.
- **SC-004**: No incident, visitor or round row ever causes an automatic external call (verified by a test double that fails on any outbound request).
- **SC-005**: The visitor register stores only the configured minimum fields; a schema test fails if a new identity column is added without a procedure binding.

---

## Data Ownership & Isolation

Scope is always tenant plus leaf school (ADR-006); the school is derived from the caller's principal, never from a client field.

| Rule | Requirement |
|------|-------------|
| **Read scope** | Rounds: assigned officer, school security supervisors, school admin/principal within their leaf. Visitors: security capability holders at that school. Incidents: current incident actors only (reporter, assigned handler and reviewers added as actors within the same leaf). Work orders: facilities actors for that school. |
| **Write scope** | Every write predicates `tenant_id` and the leaf `organization_id`; the officer id is server-derived from the session. |
| **Capability separation** | `security.round.record`, `security.visitor.record`, `security.incident.record`, `security.incident.review`, `facility.workorder.manage`, `facility.workorder.complete` are independent; no role label implies another (RBAC.md). |
| **Cross-school / cross-tenant** | Other school or tenant is answered with the registered non-disclosing code (404-class for resource reads, an empty set for lists) so that existence is never confirmed; the status mapping lives in the BP-ERROR-CONTRACT-001 registry. |
| **Delegation ceiling** | An administrator may grant a security capability only up to their own; a guard cannot grant or widen. |
| **Implementation** | Shared helpers `security-record-scope.helper.ts` and `security-round-ownership.guard.ts` own scope and ownership; services never re-implement them. Prisma bypasses RLS, so every query carries the explicit predicates; RLS is the independent second layer. |

---

## Key Entities

- **Visitor entry**: purpose-limited record of one person's time on site (minimum identity, purpose, host, entry, exit/expiry, correction chain).
- **Guard round**: an assigned patrol with required checkpoints and a computed completion state.
- **Round observation**: one checkpoint capture with provenance (captured_at, synced_at, location_present, late).
- **Security incident**: restricted allegation record with evidence partitions, actors and retention class.
- **Incident actor**: reporter, handler or reviewer with an effective window.
- **Facility work order**: maintenance task with assignee, approver, completion evidence and a separate safety decision.
- **Manual procedure**: school-approved text shown when the app cannot confirm physical state.

---

## API Requirements

Existing prototype routes under `/security-ops` (rounds, incidents) remain the base; additions are proposed and are not advertised until admitted (ADR-007). All endpoints: `SupabaseGuard` + `RolesGuard` today, replaced by catalogue-bound capability checks; DTOs validated with class-validator; Swagger decorated; lists bounded to 100 (`limit` default 25; today's offset `page` parameter, max 100000, is current-state only: every new or reshaped list uses keyset `cursor` pagination with `has_more`/`next_cursor` per API_DESIGN_SPEC); typed error envelope; mutations carry `id` (client UUID) as the `intent_id`, replay-safe; rate limits via the platform throttler.

| Method | Endpoint | Auth / capability | Purpose |
|--------|----------|-------------------|---------|
| `POST` | `/security-ops/visitor-entries` | `security.visitor.record` | Register a purpose-limited visitor entry (minimum identity per procedure) |
| `POST` | `/security-ops/visitor-entries/:id/exit` | same | Record departure; idempotent |
| `POST` | `/security-ops/visitor-entries/:id/corrections` | same | Append a reasoned correction |
| `GET` | `/security-ops/visitor-entries` | same | Paginated list for the caller's school |
| `GET` | `/security-ops/rounds`, `/rounds/today` | `security.round.record` / supervisors | Existing paginated reads, scoped |
| `POST` | `/security-ops/rounds/:roundId/observations` | `security.round.record` + assignment | Record one checkpoint observation with provenance |
| `GET` | `/security-ops/rounds/:roundId` | assigned officer or supervisor | Round with computed completion state |
| `POST` | `/security-ops/incidents` | `security.incident.record` | Record an incident (allegation); no external effect |
| `GET` | `/security-ops/incidents/:id` | current incident actor | Evidence read, re-authorized per call |
| `POST` | `/security-ops/incidents/:id/actors` | `security.incident.review` | Add or end an actor |
| `POST` | `/security-ops/work-orders` , `/:id/assign`, `/:id/complete` | `facility.workorder.manage` / `.complete` | Create, assign, close with evidence |

Governed record lifecycles (FR-028..FR-032). Each family has the same five routes: `POST <base>/drafts`, `POST <base>/drafts/:draftId/publish`, `GET <base>/drafts`, `GET <base>/versions`, `GET <base>/in-force`. Lists are keyset-paginated (at most 100) and every write carries `intent_id`.

| Base | Draft | Publish | Purpose |
|------|-------|---------|---------|
| `/security-ops/entry-procedures` | `security.visitor.record` | named for `security.entry_procedures` | Visitor entry procedure versions |
| `/security-ops/retention-policies` | capability of the record kind (FR-030) | named for `security.retention_policy` | Retention policy versions |
| `/platform/security-profiles` | platform operator | a different platform operator | Security profile versions (feature 34) |
| `/platform/redirect-allowlist` | platform operator | a different platform operator | Redirect origin versions (feature 79) |

Round create request (existing, extended): `{ "id": "<uuid>", "checkpoint": "Gate A", "captured_at": "<iso>", "location_present": false, "status": "clear" }`. Error codes: `SYNC.ROUND_TIME_AHEAD`, `ROUND_NOT_ASSIGNED`, `OBSERVATION_DUPLICATE_RECONCILED`, `INCIDENT_ACCESS_ENDED`, `WORK_ORDER_EVIDENCE_REQUIRED`. Cross-scope access: 404.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Native (Flutter, Material 3) - primary for rounds and incidents when enabled**: Today's Rounds list, Round detail with checkpoint checklist and provenance chips ("captured offline", "no location", "late"), Record Observation, Report Incident, Visitor Entry. Large targets (min 48 dp), one-hand reachable primary action, high-contrast status that is never colour-only.
**Portal (MUI v7) - supervisors and administrators**: Visitor register, Rounds overview, Incident review (restricted), Work orders.

States for every view: **loading** skeleton; **empty** ("No rounds assigned today. Follow the school's manual patrol procedure."); **error** with typed next action and preserved input; **offline** banner stating exactly which captures are queued, with the manual procedure panel pinned - never an "all clear"; **denied** neutral "You do not have access" with no existence hint. Completion is shown only as "N of M checkpoints observed"; there is no "round complete" badge unless the server computed it. Accessibility: WCAG 2.2 AA, screen-reader labels on every checkpoint, text scale to 200 percent, RTL-ready layout.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

All via `supabase/migrations/`, RLS enabled, `tenant_id` and leaf `organization_id` on every table. Existing prototype tables: `visitor_logs` (stores visitor_id_type, visitor_id_number, visitor_phone, visitor_email: over-collection), `security_rounds` (no assignment, no provenance), `security_incidents` (witnesses, persons_involved, attachments inline), `gate_passes`.

| Table (new/changed) | Key columns | Rules |
|---------------------|-------------|-------|
| `security_entry_procedure_drafts`, `security_entry_procedure_publications` | tenant_id, organization_id, content, base_version, drafted_by, published_by, version | Append-only; publisher differs from drafter; publication appends the `security_entry_procedures` row |
| `security_retention_policy_drafts`, `security_retention_policy_publications` | tenant_id, organization_id, record_kind, retention_class, period_days, version | Append-only; same rules; appends the `security_retention_policies` row |
| `security_profile_version_drafts`, `security_profile_version_publications` | profile_id, range_settings, range_minimums, range_maximums, allowed_settings, allowed_values, required_provider_features (FR-031), weakened_settings, drafted_by, approved_by | Platform control-plane (no tenant); append-only; appends `security_profile_versions` |
| `redirect_allowlist_version_drafts`, `redirect_allowlist_version_publications` | surface, origins, version, drafted_by, approved_by | Platform control-plane (no tenant); append-only; the reader uses the newest publication |
| `security_visitor_entries` | id, tenant_id, organization_id, name, purpose, host, entered_at, exited_at, expired_at, retention_class | Minimum identity by procedure; no auth link; append-only `security_visitor_entry_events` for corrections |
| `security_round_assignments` | id, tenant_id, organization_id, officer_id, window, required_checkpoints | Unique (round, officer) |
| `security_round_observations` | id (client uuid), tenant_id, organization_id, round_id, officer_id, checkpoint, captured_at, synced_at, location_present, late | Unique (tenant_id, id); completion computed, never stored as truth |
| `security_incidents` (changed) | add retention_class, legal_hold; move persons/witnesses/attachments to restricted partitions | RLS limits to actor set |
| `security_incident_actors` | tenant_id, organization_id, incident_id, principal_id, role, effective_from, effective_to | Read gate |
| `facility_work_orders` | id, tenant_id, organization_id, type, assignee, approver, evidence_required, safety_decision_id | Separate safety decision row |

Migration: expand (new tables, dual-write), backfill with minimization (drop ID number/phone/email unless a procedure binds them; quarantine first), contract after one release. Reversible; no value copied into receipts.

---

## Security, Privacy & Offline

**Threats**: over-collection of visitor identity; wrongful inference of dangerousness; fabricated patrol completion; guessed-UUID re-ownership of a round; cross-school evidence reads; automatic external reporting; app availability mistaken for physical safety.

**PII classes**: visitor name (and optional document number, phone) - personal; incident persons involved and witnesses - sensitive, restricted; learner identifiers must never appear in round observations; location is coarse (checkpoint label), not GPS trails.

**Audit events**: visitor entry, exit, expiry, correction; round assignment and observation (with provenance); incident created, actor change, evidence read; work-order create, assign, complete; denied access attempts (no payload).

**Offline**: the offline-capable portion is round observation capture and incident draft capture on the native app only, as allowlisted typed operations (`security_round_observation.record`, `security_incident.record`) in the Drift outbox with durable intent, explicit `conflict`/`indeterminate` states and custody-aware purge on logout; preload authority is the officer's own assignment window; capacity is bounded by item/byte limits. Visitor entry and work orders are online-only. Never a generic HTTP queue. FIRST_SCHOOL_PORTAL_V1 enables none of this offline (online-only, LB-18). Device-loss RPO: unsynced observations on a lost device are lost and the supervisor sees the round as incomplete.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Latency | p95 under 400 ms for observation and visitor writes and under 600 ms for list reads at one school (to be frozen from measurement on the named low-end Android phone over the constrained profile, OWNER-UX-001). |
| Data budget | Observation payload under 1 KB; a day of rounds under 100 KB per officer. |
| Device | Cold start and queue replay measured on a 2-3 GB RAM Android phone over a 3G profile; no foreground blocking while replaying. |
| Scale | Per school: up to 500 visitor entries per day, 50 rounds per day with up to 30 checkpoints, 20 incidents per month. |
| Availability / RPO / RTO | Follows platform targets (RPO 24 h, RTO 4 h for the first release); the manual procedure is the availability fallback by design. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Strings externalised; English first, others only with a reviewed translation receipt; local time zone display with UTC storage. |
| Accessibility | WCAG 2.2 AA; no colour-only status; screen-reader order follows the checkpoint order. |
| Retention | Visitor entries, incident evidence and round observations each carry a retention class whose period comes from the LB-08 legal matrix; no period is a code default. OPEN (Dependencies, Open question 5): the recommended planning value submitted to counsel is 12 months for visitor entries and round observations. |

---

## Observability & Operations

- **Metrics** (no school, learner or officer labels): `security_round_observation_total{late,location_present}`, `security_round_incomplete_total`, `security_visitor_entry_total`, `security_incident_access_denied_total`, `security_outbox_pending_age_seconds` (native).
- **Logs/traces**: redacted; visitor names, incident text and checkpoint labels are never logged; request ids correlate to audit rows.
- **Alerts / SLO**: page on any outbound call from these modules (invariant, must be 0) and on any round stored as complete without a qualifying observation per checkpoint (must be 0); ticket on denied incident reads and on observation replay failures. Thresholds and owner come from OPS-ALERTING-001/OWNER-OPS-001 (OPEN, Open question 6); recommended defaults: denied incident reads > 5 per principal per hour, replay failure ratio > 2% of replays over 1 hour, `security_outbox_pending_age_seconds` > 24 h.
- **Audit**: as listed; written in the same transaction as the effect.
- **Runbook entries**: "round shows incomplete after sync", "visitor over-collection discovered", "incident evidence access question", "outage during drill - manual procedure".
- **Support tooling**: operator can view counts and states, never evidence content.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Network loss while recording a round | client outbox | "Saved on this device, not yet confirmed" | Replays with the same id; one observation results |
| Lost response on observation create | id exists on retry | Normal success on retry | Idempotent replay returns the existing observation |
| Late sync after the round window | `late=true` | Observation kept, flagged late; round not fabricated complete | Supervisor decides; no auto-complete |
| Duplicate or concurrent replay | unique (tenant, id) | One row | Concurrent winner returned |
| Revoked officer mid-flow | live authority recheck | Replay denied before effect | Supervisor sees incomplete round |
| Partial write (visitor + event) | transaction | All or nothing | Retry |
| Incident actor removed while reading | per-read authorization | Next read denied | Evidence retained for current actors |
| Backend outage during a drill | health | Manual procedure panel only | Resume capture after recovery; no back-filled completion |

### Effect contract: round observation refusals before any write

On `POST /security-ops/rounds/:roundId/observations`, the refusals `SECURITY.ROUND.NOT_ASSIGNED` and `SYNC.ROUND_TIME_AHEAD` are raised only when this request has written nothing: before its transaction opens, or after that transaction rolled back on a unique violation. Both MUST carry `provenNoEffect`, so the `Idempotency-Key` reservation is released and a re-send with the same key reaches the handler, which decides again (for `SYNC.ROUND_TIME_AHEAD` this includes a re-send with the corrected time). A refusal or failure raised after a write, or with an unknown outcome, MUST keep the key claimed (INV-CONC-002); neither refusal may be raised there. Proof: `backend/src/security-ops/security-round-observations.idempotency.spec.ts`.

---

## Rollout, Migration & Feature Flags

- **Release-profile gating**: all five rows are `NOT_LISTED` in FIRST_SCHOOL_PORTAL_V1 and absent from navigation, OpenAPI discovery and the SDK; the server denies them until a later profile enables them through ADR-007.
- **Migration order**: new tables and RLS first; dual-write; backfill with minimization; switch reads; contract. Reversible at each step.
- **Import from existing systems**: paper visitor books are not imported; existing `visitor_logs` rows are minimized, not copied.
- **Flag / kill switch**: per-operation catalogue gate plus a tenant containment switch; disabling stops new writes while keeping reads for current actors.
- **Rollback**: revert the profile manifest; data remains; the manual procedure continues.

---

## Dependencies, Risks & Open Questions

**Upstream**: Features 36 and 37 (scope and audit), ADR-006, ADR-007. **Downstream**: BP-DEPT-BOARDING-001 and transport share the custody/handover vocabulary but are separate features.

| Risk | Mitigation |
|------|-----------|
| Prototype over-collection persists after launch | Minimization migration and a schema test that fails on unbound identity columns |
| Guard role confusion widens access | Independent capabilities and negative tests per capability |
| Staff read "app says all clear" as physical safety | Copy rules and tests that forbid completion language on outage |
| Work-order scope sprawl | Separate safety decision row; closure evidence mandatory |

**Open questions**
1. Does the work order reuse `maintenance_requests` or a new table? Owner: technical owner; before D3 work starts.
2. Visitor retention period and which identity fields a school may require. Owner: school/counsel via LB-08 legal matrix; open.
3. The write set of this feature excludes `backend/src/security/` (visitors, gate passes) and `backend/src/maintenance/`; visitor and work-order anchors therefore use new files under `backend/src/security-ops/`. Owner: graph owner to confirm or widen the write set.
4. Section 5.1 family contract (users, non-goals, operators, retention, fallback, owner) is not yet approved by the responsible owner.
5. OPEN: retention periods for visitor entries, round observations and incident evidence. Owner: counsel via LB-08; due before any profile enables a security row. Recommended planning value: 12 months for visitor entries and observations, incident evidence per legal matrix with legal hold; no real data is collected before counsel's value exists.
6. OPEN: alert thresholds and on-call owner for the signals in Observability & Operations. Owner: OWNER-OPS-001 / OPS-ALERTING-001; due before any profile enables a security row. Recommended defaults are stated in Observability & Operations.
7. OPEN: incident evidence attachments need the backend-issued one-purpose file capability (BPB-API-FILE-ISSUANCE, quarantine-first lifecycle in BPB-PROVIDER-CUSTODY), which OWNER-FILE-001 keeps disabled in release 1. Until a profile enables files, incident evidence is text and typed references only and no attachment column or upload route exists. Owner: OWNER-FILE-001.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **DC-2** (DECIDED). Consistency-pass change 2: feature 81's security_incidents* tables renamed privacy_incidents*. **Decided value:** Confirmed. Feature 81 uses privacy_incidents* for data-protection incident records; the live security_incidents table remains feature 33's physical-security log and is not repurposed.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **STRUCT-PROPOSED-IDS** (DECIDED). Proposed decision ids not in the owner queue: OWNER-TVET-001, OWNER-TRANSCRIPT-001 (README), plus OWNER-SAAS-LIFECYCLE-001 (feature 93), OWNER-TRANSPORT-FAMILY-001 (feature 38), OWNER-SECURITY-FAMILY-001 (feature 33) and OWNER-NATIVE-SECURITY-001 (features 26, 34, 42). **Decided value:** Add all six to OWNER_DECISION_QUEUE.md as DEFERRED, each with its trigger: OWNER-TVET-001 and OWNER-TRANSCRIPT-001 when a tertiary or TVET profile is proposed (LB-04 reversal); OWNER-SAAS-LIFECYCLE-001 before any profile enables BP-SAAS-RENEW-001 or BP-SAAS-PAST-DUE-001 and before the 2027-04-30 agreement end; OWNER-TRANSPORT-FAMILY-001 before any transport row is proposed; OWNER-SECURITY-FAMILY-001 (security-operations section 5.1 responsible-owner family contract) before any security-operations row is proposed; OWNER-NATIVE-SECURITY-001 (native secure storage, key custody, compromise recovery) when a native profile is proposed (mandate D3.6). Their recommended defaults are the ones recorded in this decision set (O-90-1, O-91-1, O-92-1, O-93-1, O-38-3, O-33-4, OWNER-IDENTITY-001-NATIVE-CUSTODY). Specs stop labelling them 'proposed, not raised'.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-EXPORT-FILE-SUCCESSORS** (DECIDED). Successors to OWNER-EXPORT-001 and OWNER-FILE-001 (README), including 15 formats/scanner, 17 contract-proof classes, 23 digital resources, 33 Q7 incident attachments, 52 Q1/54 Q3 shared table, 54 Q1 immutability, 60 Q4 evidence types, 69 API-FILE-002, 73 scanner vendor, 74 Q1, 81 O-81-1. **Decided value:** No successor in release 1: no uploads, downloads, attachments, exports, report cards or tenant-facing /backup/* routes, all absent from the build. Evidence and provenance fields are typed references, not attachments (17 contract proof = typed reference class plus issuer and date; 33 incident evidence and 60 evidence = text plus typed references with custody events). A later profile may add files or exports only after (a) a named scanner/malware policy version or a written sig-v1-only risk acceptance, (b) D3-FILE ingestion finished, (c) the G-23 eTag check, (d) counsel-approved recipients and retention, and (e) its own LB-06 cells. Design for that later profile: one shared artifact store (bytes, digest, expiry, retrieval capability) with separate export and issued-document state machines referencing it (52/54); immutability by promotion to an address the issuing capability cannot write, otherwise the object stays quarantined (54 Q1); API-FILE-002 stays open for every profile until then (69). Report cards (Option B) are considered only under the OWNER-EXPORT-001 trigger.
- **O-33-1** (DECIDED). Does the security work order reuse maintenance_requests or a new table? **Decided value:** A new security work-order aggregate with its own safety decision and mandatory closure evidence, optionally linking a maintenance_requests row by id; maintenance_requests is not widened.
- **O-33-4** (DECIDED). Section 5.1 family contracts for security operations (33) and transport (38) not yet approved. **Decided value:** They remain drafts; approval is deferred to the profile that first enables the family, under OWNER-SECURITY-FAMILY-001 (security operations) and OWNER-TRANSPORT-FAMILY-001 (transport), both queued as DEFERRED (STRUCT-PROPOSED-IDS). Neither family is in release 1.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

**Canonical gates every task of this feature must pass (identical for all features):**
- Backend: `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run`, and immediately before reporting `... check`; coverage floor 99/99/99/81 (lines/statements/functions/branches).
- Local CI mirror: `bash scripts/ci-local-gates.sh` (tsc is a gate because ts-jest is transpile-only; semgrep ratchet gate 8 may never exceed `.semgrep-baseline`; god-file caps; `openapi-freshness`; gate [41] requires every gate to be cited by a spec clause).
- Portal: `pnpm --filter @brightpath/portal test` (Vitest) and Playwright for browser journeys; Flutter: `FLUTTER_SUPPRESS_ANALYTICS=true flutter test` in `apps/flutter` plus `integration_test` device cases on the named low-end Android phone.
- Mutation proof (INV-VERIFY): for each enforcement boundary revert it, watch the focused anchor fail, restore it, watch it pass; the proof is recorded through the registered check, with full logs kept.
- Every anchor in the Test Coverage Map is written RED first; no anchor is renamed; a test that always passes (assertion-free) fails the assertion-free ratchet.

**Feature-specific pyramid**
- Unit: DTO validation (`security-ops.dto.spec.ts`), ownership guard (`security-round-ownership.guard.spec.ts`), completion-state function, retention-class evaluator, minimum-identity binder.
- Integration (real PostgreSQL): RLS and scope predicates for visitor entries, round observations, incident actors and work orders using two tenants and two sibling leaf schools (`BP-AUTHORITY-AC-002`); unique-key idempotency under concurrent replay.
- Contract: OpenAPI and generated TypeScript/Dart projections for the new DTOs; error codes registered.
- End-to-end (Playwright, portal): supervisor views rounds and incident review; denied views reveal nothing.
- Device (Flutter `integration_test`, native, when enabled): offline round observation with and without a location fix, late sync, duplicate replay, logout purge.
- Security: IDOR on every `:id`, guessed-UUID re-ownership, guard with round capability only reading visitors/incidents, former incident actor reads, outbound-call tripwire that fails the run on any external request.
- Load: 50 rounds x 30 checkpoints replayed by 20 officers over a 3G profile.
- Coverage/mutation: new files meet the 99/99/99/81 floor; mutation targets are the completion rule, the actor re-check, the minimum-identity binder and the manual-procedure copy gate.

---

## DevSecOps & Supply Chain

**Baseline for every feature:** backend Prisma runs as `service_role` and bypasses RLS, so every tenant/school/resource-scoped query carries explicit predicates (RLS is the independent second layer). Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; new invariant checks are added there, not as one-off scripts. No secret appears in code, fixtures, logs or receipts; keys rotate through the secret store. A new dependency needs a licence check (`scripts/check-production-licenses.mjs`), a frozen lockfile, an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`) and a CVE policy decision. No Edge Function is deployed in the first profile (J-C16). Service roles are least privilege.

**STRIDE (per operation family):** Spoofing - officer id always from the session, never the body; Tampering - append-only visitor/incident event tables, observation unique key; Repudiation - audit with actor, device-captured time and sync time; Information disclosure - capability separation, restricted partitions, 404 on foreign scope; Denial of service - bounded lists (<=100), throttler, bounded observation payloads; Elevation of privilege - independent capabilities, delegation ceiling, no role-title implication.
**ASVS/API Top 10:** API1 (BOLA) per-resource scope; API3 (excessive data exposure) minimum fields and projections; API5 (function-level authz) capability checks; API6 (sensitive business flows) no automatic external reporting.
**SAST/semgrep:** existing invariants for unscoped Prisma queries and unchecked writes must stay at or below the ratchet; add a rule forbidding outbound HTTP in `security-ops/`.
**New dependencies:** none expected; any mapping or GPS library is deferred (location is a boolean presence flag only).

---

## Code Quality & Consistency

**Baseline for every feature:** controller -> service -> helper layering; class-validator DTOs on every endpoint; typed error envelope with registered error codes; god-file caps (backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200; specs exempt) met by extracting `-helper.ts`/`-guard.ts` files; generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, OpenAPI clients) are never hand-edited; all schema changes through `supabase/migrations/YYYYMMDDHHMMSS_description.sql` with RLS enabled.

**Reuse (name them):** `security-record-scope.helper.ts` (scope SQL and `assertSecurityPrincipalInScope`), `security-round-ownership.guard.ts` (`assertRoundOwnership`), `common/organization-scope.helper.ts`, `common/tenant-timezone.util.ts`, `sync/sync-security-round.runner.ts` (replaced by the typed operation in Feature 39), `AuditService`. New services stay under the 200-line cap by extracting `*-helper.ts` files. Naming follows the existing `security-<noun>.service.ts` pattern. Consistent with sibling candidate families (transport, boarding): same custody vocabulary, same `intent_id` replay rule.

---

## UX Content, Design System & Accessibility

- **Design system:** MUI v7 on the portal (`sx`/`styled()`, no Tailwind); Flutter Material 3 on native with Cupertino parity. Status chips pair icon + text; thresholds and colours are theme tokens subject to contrast checks (BP-UX-THEME-CONTRACT-001).
- **Information architecture:** native bottom navigation "Rounds / Visitors / Incidents"; portal side navigation under "Security", absent unless the capability is held.
- **Microcopy:** plain language, no blame: "Saved on this device. It will upload when you are online." Outage panel: "The app cannot confirm this. Follow your school's manual procedure." Never "All clear" or "Evacuation complete".
- **Localisation/RTL:** strings externalised; English first; layouts mirror for RTL; checkpoint labels are free text in the school's language.
- **Responsive / low-bandwidth:** single-column phone layout, no images, payload under 1 KB per observation, queue indicator never blocks capture.
- **WCAG 2.2 AA checks:** keyboard order, screen-reader labels per checkpoint, 4.5:1 contrast, 48 dp / 48 x 48 CSS px targets (24 px only as a recorded exception), text scale 200 percent, focus return after dialogs; tested with axe in Playwright and with TalkBack on the named phone.

---

## Compliance & Data Governance

- **Data classes:** visitor name (personal), optional document number/phone (collected only if the procedure names them), incident persons/witnesses (sensitive), round observation (staff operational), work order (operational).
- **Minimisation:** stop collecting visitor ID number, phone and email by default; no learner identifiers in rounds; no GPS trail.
- **Lawful basis and consent:** school as controller; basis and notices per the LB-08 legal matrix (open); visitors are informed at the gate by the school's procedure, not by the app.
- **Retention/deletion:** per retention class with periods set by counsel in the LB-08 matrix (planning value proposed to counsel: 12 months for visitor entries and observations; incident evidence per legal matrix and legal hold); until counsel sets a value no real visitor or incident data is collected; deletion by server-enforced expiry, tombstoned.
- **Subject access/export:** school administrator handles requests manually in the first release (BP-RIGHTS-* handled manually, LB-08); the product supplies retrievable records but no export operation is enabled.
- **Cross-border:** hosting per LB-28 (Vercel, Supabase); no processor outside the subprocessor list.
- **Audit trail:** as in Security; incident evidence reads are audited.

---

## Documentation & Support

**Baseline for every feature:** Swagger decorators on every endpoint and `backend/openapi.json` regenerated with `npm run swagger:export` (CI gate `openapi-freshness`); the living reference documents named under "Reference updates" are changed in the same pull request; the owner-facing runbook entries listed in Observability & Operations exist before the feature is marked done.

Swagger for every new route; admin guide "Setting up visitor procedure and retention"; officer quick card (offline capture, what "incomplete" means); supervisor guide (round states); incident handling runbook (manual per BP-INCIDENT-MANAGE-001); release note stating "security operations are not enabled in this release"; support route: owner (solo operator) per OWNER-OPS-001.

---

## Blueprint Reconciliation

BLUEPRINT.md spans: section 5 table row `BP-DEPT-SECURITY-001` (line 1424), section 5.2 "Security/facilities" (lines 1471-1473), section 5.1 shared contract (lines 1427-1450) and section 5.3 evidence (lines 1478-1493). One candidate, BP-CAND-0167 (`ACCEPTED`), binds all five requirements to `PRODUCT-D3-BPA-SECURITY-OPERATIONS`.

| # | BLUEPRINT.md says | PRODUCT_SPEC / decision / profile / code says | Resolution |
|---|-------------------|----------------------------------------------|------------|
| 1 | Family is "discovery input only"; no accepted atomic requirement | PRODUCT_SPEC accepts five atomic/control rows as future specification | **Resolved**: spec acceptance only; activation stays blocked by 5.1/5.3 and ADR-007 |
| 2 | Visitors have "minimum data" | `visitor_logs` stores ID type/number, phone, email | **Resolved by requirement** (FR on minimum identity); migration required |
| 3 | Rounds have "offline evidence"; app never replaces physical procedures | Controller text marks rounds and incidents "offline-capable"; the profile is online-only; sync round runner is last-write-wins | **Resolved**: offline only as typed allowlisted operations on native, disabled for launch; generic LWW path is retired by Feature 39 |
| 4 | Incident evidence has "separate actors" | `security_incidents` holds persons/witnesses/attachments inline with a `tenant_id` column only (no leaf school column) | **Resolved by requirement**; actor table required |
| 5 | Work orders belong to the security/facilities family | Code has a `maintenance` module; no security-linked work-order code | **OPEN**: reuse vs new table, owner technical owner (see Open question 1) |
| 6 | Responsible-owner family contract (5.1) | Not approved; no decision id exists | **OPEN**: no decision id; needs a new owner packet (suggested: OWNER-SECURITY-FAMILY-001) |
| 7 | CLAUDE.md routes guard rounds to native | Profile D3.6 is portal-only | **Resolved**: all rows disabled at launch; native later |
| 8 | Round "assigned" | Code has no assignment concept | **Resolved by requirement**: assignment table added |

---

## Acceptance Criteria (Gherkin)

### US-33.1 — Record a purpose-limited visitor entry and exit

#### Scenario: BP-SECURITY-VISITOR-ENTRY-AC-001 — visitor registration grants no access; expiry, departure and corrections keep minimum history
*Requirement BP-SECURITY-VISITOR-ENTRY-001; PRODUCT_SPEC criterion BP-SECURITY-VISITOR-ENTRY-AC-001.*  
*   **Given** a visitor registered with the configured minimum identity
*   **And** a school whose entry procedure still requires a physical check
*   **When** the visitor is registered, corrected, exited and, for another entry, left to expire
*   **And** the visitor presents an API token or tries to sign in with the registration data
*   **Then** no user, role, session or tenant permission exists for the visitor and the physical entry procedure is unchanged
*   **And** each correction, exit and expiry is an appended history entry holding only the minimum data

---

### US-33.2 — Record an assigned guard round with truthful completion

#### Scenario: BP-SECURITY-ROUND-AC-001 — missing GPS, network or late sync cannot fabricate a completed round
*Requirement BP-SECURITY-ROUND-001; PRODUCT_SPEC criterion BP-SECURITY-ROUND-AC-001.*  
*   **Given** an assigned round with three required checkpoints and a configured completion rule that requires a location fix and capture inside the round window
*   **And** all three checkpoints captured offline without a location fix and synced the next day, one of them twice
*   **When** the observations are replayed
*   **Then** the duplicate reconciles to exactly one observation and the late and no-fix provenance of each observation is stored
*   **And** the round is never marked physically completed: it stays incomplete or flagged because no observation satisfies the configured rule
*   **And** a variant whose third checkpoint is missing is also incomplete, and a control round whose observations all satisfy the rule does complete
*   **And** the response reveals no unrelated learner, location or officer

---

### US-33.3 — Record restricted incident evidence without prejudging it

#### Scenario: BP-SECURITY-INCIDENT-AC-001 — category or history cannot infer dangerousness; evidence follows current actors
*Requirement BP-SECURITY-INCIDENT-001; PRODUCT_SPEC criterion BP-SECURITY-INCIDENT-AC-001.*  
*   **Given** an incident of category "weapon" involving a learner with prior incidents
*   **And** a former handler who has since been removed from the incident and a current handler
*   **When** the incident is recorded and read by the current handler and by the former handler
*   **And** the lawful retention period of the incident evidence expires
*   **Then** no dangerousness flag, risk score, person label or automatic external report is produced from the category or the prior history
*   **And** the current handler reads the evidence, the former handler is denied, and after retention expiry, absent a legal hold, no actor can read the evidence

---

### US-33.4 — Run a facilities work order under its own authority

#### Scenario: BP-FACILITY-WORK-ORDER-AC-001 — security report cannot authorize maintenance access; closure needs evidence
*Requirement BP-FACILITY-WORK-ORDER-001; PRODUCT_SPEC criterion BP-FACILITY-WORK-ORDER-AC-001.*  
*   **Given** a security report that names a classroom block and a facilities coordinator with work-order authority
*   **And** a work order type that requires completion evidence
*   **When** the report is filed
*   **And** the order is later closed once without evidence and once with the configured evidence
*   **Then** no maintenance access, assignment or approval exists as a result of the report alone
*   **And** closure without evidence is refused and closure with evidence does not set a site-safe state unless the safety authority has recorded one

---

### US-33.5 — Keep visitor, round and incident records distinct and manual-first

#### Scenario: BP-SECURITY-OPERATION-PRIVACY-AC-001 — round capability reads no visitor or incident data; outage shows manual procedure
*Requirement BP-SECURITY-OPERATION-PRIVACY-001; PRODUCT_SPEC criterion BP-SECURITY-OPERATION-PRIVACY-AC-001.*  
*   **Given** a guard holding only the round capability
*   **And** visitor identities and incident evidence exist in the same school
*   **When** the guard records an assigned round, then tries to list or search visitors and incidents
*   **And** connectivity is lost during an evacuation drill
*   **Then** the round is recorded and every visitor or incident read is denied without revealing existence
*   **And** the app shows the approved manual procedure and never reports evacuation or access control as complete

---

## Test Coverage Map

Rows follow `features/anchors/BPA-SECURITY-OPERATIONS.json` exactly: one row per `ac_map` entry of each graph task. "existing" marks a case already present in the live repository whose full name is quoted verbatim and covers the criterion's core (extend it where the criterion adds sub-cases); "new" marks a case the owning task must add RED-first under the quoted full name (describe + test title).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-33.4 BP-FACILITY-WORK-ORDER-AC-001 — security report cannot authorize maintenance access; closure needs evidence (spec) | D1 | BP-FACILITY-WORK-ORDER-001 | BP-FACILITY-WORK-ORDER-AC-001 | `SPEC-CASE requirement-trace` |
| US-33.3 BP-SECURITY-INCIDENT-AC-001 — category or history cannot infer dangerousness; evidence follows current actors (spec) | D1 | BP-SECURITY-INCIDENT-001 | BP-SECURITY-INCIDENT-AC-001 | `SPEC-CASE requirement-trace` |
| US-33.5 BP-SECURITY-OPERATION-PRIVACY-AC-001 — round capability reads no visitor or incident data; outage shows manual procedure (spec) | D1 | BP-SECURITY-OPERATION-PRIVACY-001 | BP-SECURITY-OPERATION-PRIVACY-AC-001 | `SPEC-CASE requirement-trace` |
| US-33.2 BP-SECURITY-ROUND-AC-001 — missing GPS, network or late sync cannot fabricate a completed round (spec) | D1 | BP-SECURITY-ROUND-001 | BP-SECURITY-ROUND-AC-001 | `SPEC-CASE requirement-trace` |
| US-33.1 BP-SECURITY-VISITOR-ENTRY-AC-001 — visitor registration grants no access; expiry, departure and corrections keep minimum history (spec) | D1 | BP-SECURITY-VISITOR-ENTRY-001 | BP-SECURITY-VISITOR-ENTRY-AC-001 | `SPEC-CASE requirement-trace` |
| US-33.4 BP-FACILITY-WORK-ORDER-AC-001 — security report cannot authorize maintenance access; closure needs evidence (new) | D2 | BP-FACILITY-WORK-ORDER-001 | BP-FACILITY-WORK-ORDER-AC-001 | `JEST-CASE backend/src/common/graph-security-operations-policy-helper.spec.ts::BPA-SECURITY-OPERATIONS D2 BP-FACILITY-WORK-ORDER-AC-001: security report cannot authorize maintenance access; closure needs evidence` |
| US-33.3 BP-SECURITY-INCIDENT-AC-001 — category or history cannot infer dangerousness; evidence follows current actors (new) | D2 | BP-SECURITY-INCIDENT-001 | BP-SECURITY-INCIDENT-AC-001 | `JEST-CASE backend/src/common/graph-security-operations-policy-helper.spec.ts::BPA-SECURITY-OPERATIONS D2 BP-SECURITY-INCIDENT-AC-001: category or history cannot infer dangerousness; evidence follows current actors` |
| US-33.5 BP-SECURITY-OPERATION-PRIVACY-AC-001 — round capability reads no visitor or incident data; outage shows manual procedure (new) | D2 | BP-SECURITY-OPERATION-PRIVACY-001 | BP-SECURITY-OPERATION-PRIVACY-AC-001 | `JEST-CASE backend/src/common/graph-security-operations-policy-helper.spec.ts::BPA-SECURITY-OPERATIONS D2 BP-SECURITY-OPERATION-PRIVACY-AC-001: round capability reads no visitor or incident data; outage shows manual procedure` |
| US-33.2 BP-SECURITY-ROUND-AC-001 — missing GPS, network or late sync cannot fabricate a completed round (new) | D2 | BP-SECURITY-ROUND-001 | BP-SECURITY-ROUND-AC-001 | `JEST-CASE backend/src/common/graph-security-operations-policy-helper.spec.ts::BPA-SECURITY-OPERATIONS D2 BP-SECURITY-ROUND-AC-001: missing GPS, network or late sync cannot fabricate a completed round` |
| US-33.1 BP-SECURITY-VISITOR-ENTRY-AC-001 — visitor registration grants no access; expiry, departure and corrections keep minimum history (new) | D2 | BP-SECURITY-VISITOR-ENTRY-001 | BP-SECURITY-VISITOR-ENTRY-AC-001 | `JEST-CASE backend/src/common/graph-security-operations-policy-helper.spec.ts::BPA-SECURITY-OPERATIONS D2 BP-SECURITY-VISITOR-ENTRY-AC-001: visitor registration grants no access; expiry, departure and corrections keep minimum history` |
| US-33.4 BP-FACILITY-WORK-ORDER-AC-001 — security report cannot authorize maintenance access; closure needs evidence (new) | D3 | BP-FACILITY-WORK-ORDER-001 | BP-FACILITY-WORK-ORDER-AC-001 | `JEST-CASE backend/src/security-ops/facility-work-orders.service.spec.ts::BPA-SECURITY-OPERATIONS D3 BP-FACILITY-WORK-ORDER-AC-001: security report cannot authorize maintenance access; closure needs evidence` |
| US-33.3 BP-SECURITY-INCIDENT-AC-001 — category or history cannot infer dangerousness; evidence follows current actors (new) | D3 | BP-SECURITY-INCIDENT-001 | BP-SECURITY-INCIDENT-AC-001 | `JEST-CASE backend/src/security-ops/security-incidents.service.spec.ts::BPA-SECURITY-OPERATIONS D3 BP-SECURITY-INCIDENT-AC-001: category or history cannot infer dangerousness; evidence follows current actors` |
| US-33.5 BP-SECURITY-OPERATION-PRIVACY-AC-001 — round capability reads no visitor or incident data; outage shows manual procedure (new) | D3 | BP-SECURITY-OPERATION-PRIVACY-001 | BP-SECURITY-OPERATION-PRIVACY-AC-001 | `JEST-CASE backend/src/security-ops/security-rounds.service.spec.ts::BPA-SECURITY-OPERATIONS D3 BP-SECURITY-OPERATION-PRIVACY-AC-001: round capability reads no visitor or incident data; outage shows manual procedure` |
| US-33.2 BP-SECURITY-ROUND-AC-001 — missing GPS, network or late sync cannot fabricate a completed round (new) | D3 | BP-SECURITY-ROUND-001 | BP-SECURITY-ROUND-AC-001 | `JEST-CASE backend/src/security-ops/security-rounds.service.spec.ts::BPA-SECURITY-OPERATIONS D3 BP-SECURITY-ROUND-AC-001: missing GPS, network or late sync cannot fabricate a completed round` |
| US-33.1 BP-SECURITY-VISITOR-ENTRY-AC-001 — visitor registration grants no access; expiry, departure and corrections keep minimum history (new) | D3 | BP-SECURITY-VISITOR-ENTRY-001 | BP-SECURITY-VISITOR-ENTRY-AC-001 | `JEST-CASE backend/src/security-ops/security-visitor-entries.service.spec.ts::BPA-SECURITY-OPERATIONS D3 BP-SECURITY-VISITOR-ENTRY-AC-001: visitor registration grants no access; expiry, departure and corrections keep minimum history` |
| US-33.4 BP-FACILITY-WORK-ORDER-AC-001 — security report cannot authorize maintenance access; closure needs evidence (new) | D4 | BP-FACILITY-WORK-ORDER-001 | BP-FACILITY-WORK-ORDER-AC-001 | `JEST-CASE backend/src/security-ops/security-ops.controller.spec.ts::BPA-SECURITY-OPERATIONS D4 BP-FACILITY-WORK-ORDER-AC-001: security report cannot authorize maintenance access; closure needs evidence` |
| US-33.3 BP-SECURITY-INCIDENT-AC-001 — category or history cannot infer dangerousness; evidence follows current actors (new) | D4 | BP-SECURITY-INCIDENT-001 | BP-SECURITY-INCIDENT-AC-001 | `JEST-CASE backend/src/security-ops/security-ops.controller.spec.ts::BPA-SECURITY-OPERATIONS D4 BP-SECURITY-INCIDENT-AC-001: category or history cannot infer dangerousness; evidence follows current actors` |
| US-33.5 BP-SECURITY-OPERATION-PRIVACY-AC-001 — round capability reads no visitor or incident data; outage shows manual procedure (new) | D4 | BP-SECURITY-OPERATION-PRIVACY-001 | BP-SECURITY-OPERATION-PRIVACY-AC-001 | `JEST-CASE backend/src/security-ops/security-ops.controller.spec.ts::BPA-SECURITY-OPERATIONS D4 BP-SECURITY-OPERATION-PRIVACY-AC-001: round capability reads no visitor or incident data; outage shows manual procedure` |
| US-33.2 BP-SECURITY-ROUND-AC-001 — missing GPS, network or late sync cannot fabricate a completed round (new) | D4 | BP-SECURITY-ROUND-001 | BP-SECURITY-ROUND-AC-001 | `JEST-CASE backend/src/security-ops/security-ops.controller.spec.ts::BPA-SECURITY-OPERATIONS D4 BP-SECURITY-ROUND-AC-001: missing GPS, network or late sync cannot fabricate a completed round` |
| US-33.1 BP-SECURITY-VISITOR-ENTRY-AC-001 — visitor registration grants no access; expiry, departure and corrections keep minimum history (new) | D4 | BP-SECURITY-VISITOR-ENTRY-001 | BP-SECURITY-VISITOR-ENTRY-AC-001 | `JEST-CASE backend/src/security-ops/security-ops.controller.spec.ts::BPA-SECURITY-OPERATIONS D4 BP-SECURITY-VISITOR-ENTRY-AC-001: visitor registration grants no access; expiry, departure and corrections keep minimum history` |
| US-33.4 BP-FACILITY-WORK-ORDER-AC-001 — security report cannot authorize maintenance access; closure needs evidence (new) | D5 | BP-FACILITY-WORK-ORDER-001 | BP-FACILITY-WORK-ORDER-AC-001 | `JEST-CASE backend/src/common/graph-security-operations-acceptance.spec.ts::BPA-SECURITY-OPERATIONS D5 BP-FACILITY-WORK-ORDER-AC-001: security report cannot authorize maintenance access; closure needs evidence` |
| US-33.3 BP-SECURITY-INCIDENT-AC-001 — category or history cannot infer dangerousness; evidence follows current actors (new) | D5 | BP-SECURITY-INCIDENT-001 | BP-SECURITY-INCIDENT-AC-001 | `JEST-CASE backend/src/common/graph-security-operations-acceptance.spec.ts::BPA-SECURITY-OPERATIONS D5 BP-SECURITY-INCIDENT-AC-001: category or history cannot infer dangerousness; evidence follows current actors` |
| US-33.5 BP-SECURITY-OPERATION-PRIVACY-AC-001 — round capability reads no visitor or incident data; outage shows manual procedure (new) | D5 | BP-SECURITY-OPERATION-PRIVACY-001 | BP-SECURITY-OPERATION-PRIVACY-AC-001 | `JEST-CASE backend/src/common/graph-security-operations-acceptance.spec.ts::BPA-SECURITY-OPERATIONS D5 BP-SECURITY-OPERATION-PRIVACY-AC-001: round capability reads no visitor or incident data; outage shows manual procedure` |
| US-33.2 BP-SECURITY-ROUND-AC-001 — missing GPS, network or late sync cannot fabricate a completed round (new) | D5 | BP-SECURITY-ROUND-001 | BP-SECURITY-ROUND-AC-001 | `JEST-CASE backend/src/common/graph-security-operations-acceptance.spec.ts::BPA-SECURITY-OPERATIONS D5 BP-SECURITY-ROUND-AC-001: missing GPS, network or late sync cannot fabricate a completed round` |
| US-33.1 BP-SECURITY-VISITOR-ENTRY-AC-001 — visitor registration grants no access; expiry, departure and corrections keep minimum history (new) | D5 | BP-SECURITY-VISITOR-ENTRY-001 | BP-SECURITY-VISITOR-ENTRY-AC-001 | `JEST-CASE backend/src/common/graph-security-operations-acceptance.spec.ts::BPA-SECURITY-OPERATIONS D5 BP-SECURITY-VISITOR-ENTRY-AC-001: visitor registration grants no access; expiry, departure and corrections keep minimum history` |

**Anchor scope notes.** Rule for every feature in this batch: an anchor case proves the facet of its criterion that lives at the surface of its spec file, and is written RED first under its quoted full name with assertions on that facet only; the facets it cannot reach are carried by the D2 policy-helper case (pure verdict), a D3 script, Dart or Vitest case, or a Definition of Done item, never by a vacuous or renamed backend case. Here the executable anchors are backend cases (the write set of D3-D5 is backend only). Three facets of the criteria cannot be proved by a Jest case and are therefore mandatory Definition of Done items rather than extra anchors: (1) the outage or manual-procedure panel on the native app and the portal (BP-SECURITY-OPERATION-PRIVACY-AC-001; FR-008) needs a Flutter widget test and a Vitest component test asserting that no status, badge, summary or notification contains completion language, and the D2 policy-helper case proves the same rule on the server-supplied state; (2) offline capture of round observations (FR-012) needs the Drift outbox device cases named in Testing Strategy; (3) the incident-evidence retention clock (FR-006) is proved at the server with an injected clock, never by a wall-clock sleep.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 33 (Security Operations: Visitors, Rounds, Incidents and Work Orders) from @features/feature-33-security-operations.md on branch `feature/33-security-operations`.

Work the graph tasks in order: PRODUCT-D2-BPA-SECURITY-OPERATIONS (policy-input and target-contract boundary, non-activating), then D3 (the server or client
trust/data primitive), D4 (the joined journey across admitted surfaces), D5 (adverse, mutation and mixed-version acceptance). D1 is this
specification and creates no approval. For every task, take its ac_map rows from the Test Coverage Map; write each quoted anchor case RED
first, then the minimum code that turns it green, and never rename an anchor.
Layer order: migration (supabase/migrations only) -> backend DTO/service/guard (NestJS, class-validator, Swagger) -> regenerate OpenAPI and
both client projections -> portal (MUI v7 only) -> native (Flutter Material 3/Cupertino, no WebView) where the feature lists a native screen.
Every query predicates tenant plus the applicable school/resource scope on the backend path; client guards are presentation only.
Honour the profile: FIRST_SCHOOL_PORTAL_V1 is portal-only and online-only; a row that profile does not enable ships disabled and denied at the
server, and no route, navigation item or SDK operation advertises it.
Run the canonical verification (docker info first, then node scripts/canonical-backend-verification.mjs run, then check) and bash scripts/ci-local-gates.sh.
Do not implement behavior that is not in this spec. Where this spec says OPEN, stop and record the owning decision instead of choosing.
```

**Reference updates for this feature:** `docs/architecture/specs/SECURITY_SPEC.md`, `docs/architecture/specs/UX_SPEC.md`, `docs/architecture/RBAC.md`, `docs/architecture/ROUTE_CLASSIFICATION.md`, `docs/product/PRODUCT_SPEC.md`

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-SECURITY-OPERATIONS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-SECURITY-OPERATIONS`: `backend/src/security-ops/facility-work-orders.service.ts`, `backend/src/security-ops/security-visitor-entries.service.ts`, `backend/src/security-ops/security-operations.controller.ts`, `backend/src/security-ops/security-operations.helper.ts`, `backend/src/security-ops/dto/security-operations.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] visitor over-collection migration rehearsed (quarantine, restore) with no value in receipts
- [ ] outage and manual-procedure panel verified on native and portal with a copy gate that forbids any completion language (FR-008, FR-009)
- [ ] every operation is in the ADR-007 catalogue as disabled-by-default and absent from OpenAPI discovery under FIRST_SCHOOL_PORTAL_V1
- [ ] all 33 functional requirements (FR-001..FR-033) and all Success Criteria (SC-001..SC-005) satisfied
- [ ] Test Coverage Map complete: 5 requirement/criterion rows x 5 graph tasks = 25 anchors, none renamed

---

## Out of Scope

- Transport boarding/alighting and custody transitions (see [Feature 38](feature-38-transport.md)).
- Physical access control integration (doors, turnstiles), CCTV, alarm and emergency-services integration: never an application effect here.
- Weapon or threat assessment, behavioral risk scoring, automatic reporting to authorities.
- Gate passes for learner exit (outside the five requirements; existing prototype remains disabled).
- Maintenance procurement, inventory and cost tracking.
- Incident evidence file upload, scanning and signed read URLs (see [Feature 54](feature-54-api-file-issuance.md) and [Feature 73](feature-73-provider-custody.md); disabled by OWNER-FILE-001 in release 1).
- Generic offline sync retirement (see [Feature 39](feature-39-typed-offline.md)).
- Security operations recovery and incident management as an organizational process (see [Feature 81 — Security Operations, Recovery and Incident Management](feature-81-security-operations-incidents.md)).
- Boarding custody, leave and roll call (see [Feature 06 — Boarding](feature-06-boarding.md)).
- Audit evidence export and tamper detection (see [Feature 78 — Audit Evidence Export and Tamper Detection](feature-78-security-audit.md)).

---

## Release Status

| Row | FIRST_SCHOOL_PORTAL_V1 | Status |
|-----|------------------------|--------|
| BP-SECURITY-VISITOR-ENTRY-001 | Not listed; disabled and denied | Post-launch; waiting on family contract (5.1) and LB-08 retention |
| BP-SECURITY-ROUND-001 | Not listed; native rounds need the native profile | Post-launch; waiting on native custody and typed offline |
| BP-SECURITY-INCIDENT-001 | Not listed; the profile runs incident management as a manual runbook (BP-INCIDENT-MANAGE-001, list B, no product operation) | Post-launch; waiting on LB-08 |
| BP-FACILITY-WORK-ORDER-001 | Not listed | Post-launch; waiting on design decision Open question 1 |
| BP-SECURITY-OPERATION-PRIVACY-001 (control) | Applies as a boundary: no security operation is reachable | Enforced by absence plus denial proof |

**Global-criterion applicability (BP-GLOBAL-AC-013).** Register cells read on 2026-10-09 from `PRODUCT_REQUIREMENT_REGISTER.csv`: `BP-FACILITY-WORK-ORDER-001`, `BP-SECURITY-INCIDENT-001`, `BP-SECURITY-OPERATION-PRIVACY-001`, `BP-SECURITY-ROUND-001`, `BP-SECURITY-VISITOR-ENTRY-001` (FULL_SCOPE_PROPOSAL_UNAPPROVED): PENDING cells BP-GLOBAL-AC-001, 002, 003, 004, 005, 006, 007, 008, 009, 010, 011, 012. A `PENDING` cell blocks activation of its row in any profile. Before a profile may enable a row of this feature, every PENDING cell of that row MUST be resolved to `APPLIES` with the evidence named in this spec or to `N/A:<decision-receipt-ref>` (for example an RG-* receipt group of OWNER_DECISIONS_2026-10-07, effective only once TRUST-R2 has landed); a bare `N/A`, a family-level inheritance or an omitted cell is not acceptable. This spec does not resolve any cell; the register changes only through the governed rebind.

**Activation blockers from the register (generated).** 5 of the 5 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows the release profile enables and only through the evidence below; everything else stays honestly disabled.

1. **Specification integrity.** Evidence: the five PRODUCT_SPEC requirements and criteria (all `APPROVED_REQUIREMENT`), BLUEPRINT.md 5.1-5.3 and BP-CAND-0167, ADR-006 scope, LB-04 (staff-only, no boarding/transport/clinic planning default) and the live prototype code inventory in Data Model Requirements. The spec is a future specification for a candidate family: it is not an availability claim.
   - *Falsifiers (evidence that would prove this spec wrong):*
     - A school's written entry procedure that cannot work without collecting a document number: the minimum-identity rule would need a procedure binding, not removal.
     - Counsel (LB-08) requiring visitor or incident retention shorter or longer than the classes assumed here.
     - Evidence that guards must share a device or account (the per-officer authority model would fail).
     - The responsible owner declining the section 5.1 family contract (the family would stay a discovery input).

2. **Implementation conformance.** The traced chain for every row is requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:
   - Requirement and criterion: the 5 rows of the Test Coverage Map (D1 `SPEC-CASE requirement-trace` binds each to PRODUCT_SPEC).
   - Decision: the owner decisions and ADRs named in Related and in Blueprint Reconciliation; OPEN items name their owning packet.
   - Implementation boundary: `backend/src/security-ops/` (DTOs, services, guard, scope helper), new visitor/work-order services under the same module, `backend/src/common/graph-security-operations-policy-helper.ts`, migrations under `supabase/migrations/`, and the generated client projections.
   - Independent evidence: the four implementation tasks' anchors (policy helper D2, primitive D3, journey D4, acceptance with mutation and mixed-version cases D5), the canonical backend battery and the mutation proof (revert, fail, restore, pass).
   - Production signal: Redacted metrics in Observability & Operations (denied-read spikes, observation replay failures, outbound-call tripwire); no outcome claim is made for security until a profile enables the rows and a pilot observation window exists.
   - Detect, contain, reverse: Per-operation catalogue gate and tenant containment switch (stop new writes, keep reads for current actors); the manual procedure continues independently; reversal by profile revert, data retained; minimization migrations are reversible until the contract step.

3. **Completion path.** Critical journeys (when enabled): record a round offline then sync, register and exit a visitor, record an incident and review it as a current actor. SLO signals: p95 write latency, zero fabricated completions, zero cross-scope reads. Observation window: set by the enabling profile (not launched in FIRST_SCHOOL_PORTAL_V1). Owned follow-ups: section 5.1 family contract approval, retention values from LB-08, work-order design decision, widening or confirming the write set.
   - IMPLEMENTED: every anchor exists and passes in its canonical check; VERIFIED: independent run of the canonical battery with mutation proofs; CODE-CONVERGED: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW); RELEASE-READY and PRODUCTION-COMPLETE: only through the profile receipts, the observation window and the named owner actions - never inferred from tests.
   - Nothing here may be reported FIXED-NOT-LIVE without a named owner action; the owner-action items are listed in Release Status and in Dependencies, Risks & Open Questions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## PROVISIONAL: the school of invited staff (feature 30 FR-073)

A security route takes the school from the caller's profile. When the profile names none, as for invited staff, it takes the one school where the caller's own live grants hold a security capability, as a staff member of that school. No such school, or two or more, refuses with `SECURITY.SCOPE.SCHOOL_REQUIRED` or `SECURITY.CAPABILITY.REQUIRED`. The school is never read from the request and an impersonated session is refused. A named approver who holds no security capability is not covered. Owner confirms before main.

## Portal screens: work-order types (J132) and site-safety decisions (J133), PROVISIONAL

The appointment source for FR-016 is the school's named-approver nomination; the screens show the server's refusal to a caller who is not appointed.

- **AC-J132-1**: a person whose only authority is a stored `facility.workorder.manage` grant at their school lists that school's work-order type versions; no grant, a grant at another school or tenant, an ended or revoked grant and a support session are refused. Publication by a holder who is not appointed, or with no second person's draft, is refused and writes nothing.
- **AC-J132-2**: the portal screen `/security/work-order-types` lists the published versions; a failed read is never shown as empty; its menu entry is shown to a holder of the grant only.
- **AC-J133-1**: a holder of a stored `facility.workorder.manage` or `facility.workorder.complete` grant lists the school's work orders and reads one order's safety history; the same refusals as AC-J132-1 apply and an order of another school is not found. Recording by a holder who is not appointed is refused and writes nothing.
- **AC-J133-2**: the portal screen `/security/site-safety` picks an order from a list, shows its decision history and, once the history is read, records "stop use" or "release for use" against the newest decision; the server decides who may, and its refusal is shown; its menu entry is shown to a holder of either grant only.
- **AC-J133-3**: listing work orders is catalogued under the pending requirement `BP-FACILITY-WORKORDER-LIST-READ-001` (criterion `BP-FACILITY-WORKORDER-LIST-READ-AC-001`), on no release list, and is refused in a release-restricted runtime (ledger BM-242).

**Menu entry for the incident review (J129 second person; PROVISIONAL).**

- **AC-MENU-IR** "Incident Review" (`/security/incidents`) is offered to a
  holder of the stored `security.incident.review` grant and can be opened; a
  person without it is offered no entry, and a release build offers none.
- **AC-J132-3**: a holder of `facility.workorder.manage` saves a type draft and another appointed person publishes it once; an author of any revision, a changed draft, a stale session, no grant, another school and a support session are refused and write nothing.
- **AC-J133-4**: from a type drafted and published by two people, a work order of that type is created and stopped as unsafe, and a second appointed person releases it.
- **AC-J129-1**: the screen `/security/entry-procedures` shows the procedure in force and its drafts, saves a draft and publishes another person's draft; refusals are shown and a failed read is never shown as empty; its menu entry is shown to a holder of `security.visitor.record` only.
- **AC-J130-2**: the screen `/security/round-appointments` lists the school's round assignments and revokes one; its menu entry is shown to a holder of `security.round.record` only.
- **AC-J129-2**: the approver naming dialog says when the chosen person lacks the capability that gives the family's screen its menu entry, and never says so from a failed or partial read.
- **AC-J129-3**: publishing an entry procedure asks for a fresh step-up, read again in the writing transaction; without it nothing is written, the refusal says nothing had an effect and the same intent is accepted after stepping up; only the newest draft of the version in force is offered and published (PROVISIONAL).
- **AC-J130-3**: on `/security/round-appointments` the named round approver picks a round and a guard from lists (100 guards at most), never typing an id, and assigns the round once per content; another school's named approver, an unnamed person, another tenant and a support session are refused (PROVISIONAL).
- **AC-J130-4**: on `/security/record-round` a holder of a stored `security.round.record` grant records an observation for a school they hold it at, picking the school only when there are several; no grant, a role label only, another school, another tenant and a support session are refused and write nothing (PROVISIONAL).
- **AC-J130-5**: a new guard round carries its school; an older round without one is shown as "no school recorded", nobody can edit it and no assignment can be issued on it (PROVISIONAL).
- **AC-J131-1**: on `/security/retention-policies` one person drafts a retention policy version with no period filled in for them and a different named approver publishes the newest draft after a fresh step-up; the drafter, a draft that was replaced, no approver naming, another school and a support session are refused and write nothing (PROVISIONAL).
- **AC-J132-4**: on `/security/work-order-types` a holder of the manage grant drafts a type version and a different appointed person publishes the newest draft of the version in force after a fresh step-up; the screen offers no older draft, and the drafter's own publication is refused (PROVISIONAL).
- **AC-J132-5**: the guard-round, round-list and guard-list routes are catalogued under pending requirements, on no release list, and refused in a release-restricted runtime (PROVISIONAL).
