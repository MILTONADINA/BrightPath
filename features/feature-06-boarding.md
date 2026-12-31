# Feature: Boarding: Placement, Occupancy, Roll Call, Leave, Departure, Handover, Return and Welfare

**Feature ID:** 06
**BrightPath feature:** BPA-BOARDING
**Branch pattern:** `feature/06-boarding`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Run a boarding school's accommodation as separate, versioned, custody-preserving transitions (placement, occupancy, roll call, leave approval, departure, handover, return, welfare) so that no reservation, approval or expected time is ever read as a physical fact and no dormitory view reveals welfare, conduct or clinical detail.
**Graph tasks:** PRODUCT-D1-BPA-BOARDING (spec) · PRODUCT-D2..D5-BPA-BOARDING (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): Graph-declared: GRAPH-SETUP and BLUEPRINT-SEMANTICS only (PRODUCT-D1..D5-BPA-BOARDING form a chain). Functional prerequisites from other series files: learner membership/enrolment (BPA-LEARNER-MEMBERSHIP), guardian relationship and custody (BPA-IDENTITY-RELATIONSHIPS), record boundaries (BPA-RECORD-BOUNDARIES), communication delivery (BPA-COMMUNICATION-MODERATION) and finance obligations for mess/hostel charges (BPA-FINANCE-COLLECTION). Boarding never borrows their authority.
**Related:** PRODUCT_SPEC: BP-BOARDING-CUSTODY-001, BP-BOARDING-PLACE-001, BP-BOARDING-OCCUPANCY-001, BP-BOARDING-ROLL-CALL-001, BP-BOARDING-LEAVE-APPROVE-001, BP-BOARDING-DEPART-001, BP-BOARDING-HANDOVER-001, BP-BOARDING-RETURN-001, BP-BOARDING-WELFARE-001 (scenario BP-CAND-0168). ADR-006, ADR-007. OWNER_DECISIONS_2026-10-07 LB-04 (planning default: day school, no boarding). Blueprint department row `BP-DEPT-BOARDING-001`.

---

## User Stories

### US-06.1: Preserve custody and confidentiality across boarding transitions
**As a** school safeguarding lead  
**I want** placement, leave, departure, handover and return to be distinct transitions that recheck custody and hide welfare detail  
**So that** approving leave never marks a departure, a handover always rechecks the recipient, a duplicate return reconciles once and the dormitory dashboard shows no welfare or clinical detail

**Priority:** P1  
**Independent test:** Approve leave, then check that the learner is still recorded as present; attempt a handover with an unrelated contact; replay a return; open the dormitory dashboard: no departure, no handover, one return, no welfare/clinical detail.  
**Acceptance scenarios:** see US-06.1 under Acceptance Criteria

### US-06.2: Place a learner in accommodation
**As a** boarding house leader  
**I want to** place a learner in a bed through a reviewed, capacity- and eligibility-checked decision  
**So that** a generic school role or an availability count can never assign a bed, conflicting placements refuse and placement history persists

**Priority:** P1  
**Independent test:** Attempt placement as a generic school role, into a full room, and into an already-occupied bed concurrently: refused or serialized to one; earlier placements remain in history; private welfare data is not copied into the placement.  
**Acceptance scenarios:** see US-06.2 under Acceptance Criteria

### US-06.3: Record physical occupancy separately from placement and leave
**As a** house parent or matron  
**I want to** record who is physically present, separately from reserved beds and granted leave  
**So that** a placement or granted leave never proves presence, and duplicate roll-forward or simultaneous moves conserve bed capacity and surface uncertainty

**Priority:** P1  
**Independent test:** Grant leave and place a learner, then read occupancy: neither changes presence; run duplicate roll-forward and two simultaneous moves: capacity is conserved and the uncertain case is listed for human reconciliation.  
**Acceptance scenarios:** see US-06.3 under Acceptance Criteria

### US-06.4: Record deliberate versioned roll call
**As a** house parent on duty  
**I want to** mark each learner deliberately from an explicit unmarked state  
**So that** unmarked learners never default to present or to misconduct, stale rosters keep both versions, and the app stays supplemental to physical safeguarding procedure

**Priority:** P1  
**Independent test:** Open a roll call, mark some learners, submit from a stale roster: unmarked stay unmarked, the stale submission is a conflict with both versions retained, nothing is labelled misconduct.  
**Acceptance scenarios:** see US-06.4 under Acceptance Criteria

### US-06.5: Approve or reject a leave request
**As an** authorized leave approver  
**I want to** approve or reject a leave request using current custody, policy and a human decision  
**So that** a parent message or a requested time can never grant leave and changed custody or policy forces a fresh review with reasons retained

**Priority:** P1  
**Independent test:** Submit a leave request, change custody before the decision, approve, reject and appeal: a parent message cannot grant leave, changed custody forces re-review, reasons and appeal/correction are retained.  
**Acceptance scenarios:** see US-06.5 under Acceptance Criteria

### US-06.6: Record a departure as its own custody transition
**As a** house parent at the gate or dormitory  
**I want to** record the actual departure with time and recipient evidence  
**So that** approved leave never means the learner left, and a duplicate response reconciles to the true transition

**Priority:** P1  
**Independent test:** With leave approved but no departure recorded, the learner stays on site; record departure with time and recipient evidence, replay it, and check the duplicate collapses to one transition under current scope.  
**Acceptance scenarios:** see US-06.6 under Acceptance Criteria

### US-06.7: Hand over custody to a currently authorized recipient
**As a** house parent releasing a learner  
**I want to** record an explicit handover to a recipient whose authority is checked now  
**So that** a leave approval, a guardian label or a phone number alone can never authorize a handover and disputed authority triggers the human safety procedure

**Priority:** P1  
**Independent test:** Attempt handover with only a leave approval, only a guardian label and only a contact number: all refused; with a disputed recipient the human safety procedure is triggered and minimum evidence is kept.  
**Acceptance scenarios:** see US-06.7 under Acceptance Criteria

### US-06.8: Record and reconcile a return
**As a** house parent receiving a learner  
**I want to** record the observed arrival and reconcile it against the expected return  
**So that** expected return is never treated as arrival, a duplicate capture restores occupancy once, and unresolved discrepancies stay visible without silently closing incident or health workflows

**Priority:** P1  
**Independent test:** Let the expected return time pass without arrival, record arrival twice, and leave a discrepancy open: occupancy is restored once, the discrepancy remains visible to welfare actors, and no incident or health workflow is closed.  
**Acceptance scenarios:** see US-06.8 under Acceptance Criteria

### US-06.9: Record a confidential welfare support event
**As a** matron or welfare officer  
**I want to** record a welfare support event visible only to a purpose-limited professional audience  
**So that** a dormitory dashboard never reveals health, conduct or counselling detail, support recording grants no disciplinary or clinical authority and lawful escalation stays separate

**Priority:** P2  
**Independent test:** Record a welfare event, then open the dormitory dashboard and the general learner profile as non-welfare staff: no detail; try to use the event as a disciplinary or clinical record: refused.  
**Acceptance scenarios:** see US-06.9 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BOARDING-CUSTODY-001): The platform MUST keep boarding placement, leave and return as separate transitions that preserve custody and confidentiality: approving leave MUST NOT mark departure or return, handover MUST recheck the authorized recipient, a duplicate return MUST reconcile once, and the dormitory dashboard MUST expose no welfare or clinical detail. This control prerequisite grants no end-user capability by itself.
  - Acceptance `BP-BOARDING-CUSTODY-AC-001`: Approve leave without marking departure/return; handover rechecks authorized recipient, duplicate return reconciles once and dormitory dashboard exposes no welfare/clinical details.
- **FR-002** (BP-BOARDING-PLACE-001): The platform MUST make a reviewed inclusive accommodation placement under capacity, eligibility and safeguarding policy. A generic school role or an availability count MUST NOT assign a bed; conflicting placements MUST be refused; private welfare data MUST be minimized in the placement; prior placement history MUST persist.
  - Acceptance `BP-BOARDING-PLACE-AC-001`: A generic school role or availability count cannot assign a bed; conflicting placements refuse, private welfare data is minimized and prior placement history persists.
- **FR-003** (BP-BOARDING-OCCUPANCY-001): The platform MUST record current physical occupancy separately from reserved placement and leave permission. A placement or granted leave MUST NOT prove presence or absence; duplicate roll-forward and simultaneous moves MUST conserve bed capacity and MUST expose uncertainty for human reconciliation.
  - Acceptance `BP-BOARDING-OCCUPANCY-AC-001`: A placement or granted leave cannot prove presence/absence; duplicate roll-forward and simultaneous moves conserve bed capacity and expose uncertainty for human reconciliation.
- **FR-004** (BP-BOARDING-ROLL-CALL-001): The platform MUST record deliberate versioned roll-call observations with an explicit unmarked state. Unmarked learners MUST NOT default to present or to misconduct; stale-roster submissions MUST preserve both versions; the application MUST remain supplemental to physical safeguarding procedures.
  - Acceptance `BP-BOARDING-ROLL-CALL-AC-001`: Unmarked learners never default to present or misconduct; stale-roster submissions preserve both versions and the app remains supplemental to physical safeguarding procedures.
- **FR-005** (BP-BOARDING-LEAVE-APPROVE-001): The platform MUST approve or reject one leave request using current custody, policy and an authorized human decision. A parent message or requested departure time MUST NOT grant leave; changed custody or policy MUST require fresh review; reasons and appeal/correction MUST be retained.
  - Acceptance `BP-BOARDING-LEAVE-APPROVE-AC-001`: A parent message or requested departure time cannot grant leave; changed custody or policy requires fresh review, with reasons and appeal/correction retained.
- **FR-006** (BP-BOARDING-DEPART-001): The platform MUST record a boarding departure only as its own authorized custody transition. Approved leave MUST NOT mean the learner departed; time and recipient evidence, current scope and duplicate-response reconciliation MUST preserve the actual transition.
  - Acceptance `BP-BOARDING-DEPART-AC-001`: Approved leave does not mean the learner departed; time/recipient evidence, current scope and duplicate-response reconciliation preserve the actual transition.
- **FR-007** (BP-BOARDING-HANDOVER-001): The platform MUST record explicit boarding custody handover to a currently authorized recipient. A leave approval, guardian label or contact number alone MUST NOT authorize handover; disputed recipient authority MUST trigger the approved human safety procedure and minimum evidence retention.
  - Acceptance `BP-BOARDING-HANDOVER-AC-001`: A leave approval, guardian label or contact number alone cannot authorize handover; disputed recipient authority triggers the approved human safety procedure and minimum evidence retention.
- **FR-008** (BP-BOARDING-RETURN-001): The platform MUST record and reconcile a learner's boarding return without silently ending incident or health workflows. Expected return time MUST NOT be treated as observed arrival; duplicate capture MUST restore occupancy once; unresolved discrepancies MUST remain visible to authorized welfare actors.
  - Acceptance `BP-BOARDING-RETURN-AC-001`: Expected return time is not observed arrival; duplicate capture restores occupancy once and unresolved discrepancies remain visible to authorized welfare actors.
- **FR-009** (BP-BOARDING-WELFARE-001): The platform MUST record a confidential boarding welfare support event under a purpose-limited professional audience. A dormitory dashboard MUST NOT reveal health, conduct or counselling detail; recording support MUST NOT grant disciplinary or clinical authority; lawful escalation MUST remain a separate operation.
  - Acceptance `BP-BOARDING-WELFARE-AC-001`: A dormitory dashboard cannot reveal health/conduct/counseling detail; support recording grants no disciplinary or clinical authority and lawful escalation remains separate.
- **FR-010** (BP-RELEASE-AC-001): While the release profile does not enable a boarding operation (none of the nine requirements is in FIRST_SCHOOL_PORTAL_V1), the operation MUST have no reachable success path: routes, navigation and jobs are absent or answer a typed denial at the server, including the legacy `/boarding/**` routes. Today the temporary `ReleaseAdmissionGuard` already answers 503 on every product operation in production/Vercel runtimes except two tenant-data-free probes; that is containment, not the future ADR-007 envelope.
- **FR-011** (INV-TENANCY-001, ADR-006): Every query and write MUST carry explicit `tenant_id` and the dormitory/learner school leaf `organization_id` and predicate the resource; Prisma `service_role` bypasses RLS, so RLS is never the isolation boundary.
- **FR-012** (INV-CONC-001, INV-CONC-002, INV-CONC-008): Capacity, occupancy and bed assignment MUST be serialized by the database (unique bed key, guarded counters), and every mutation MUST declare `ZERO_OR_ONE` effect cardinality bound to the operation, actor/scope, `intent_id` and effect digest.
- **FR-013** (INV-TRUTH-015, INV-SEC-005): An unknown or unrecorded physical state MUST be displayed as unknown/not recorded, never as present, absent or at-home; logs, telemetry and error bodies MUST NOT carry welfare, health or conduct content or recipient contact numbers.

- **FR-014** (boarding diet limits; CTO decision under the owner's delegation of 2026-12-23, owner-decisions record O81): Boarding MUST see only diet limits that a guardian declares. No boarding or catering operation MUST read, derive from, copy or backfill any clinical record (`medical_records`, clinic visits, welfare events) to state a diet need. The criteria below are normative; this clause enables nothing.
  - **DL-1 declare.** Only a current guardian of a live learner MUST be able to declare a diet limit (one line, 1 to 100 characters). The authority is the guardian link for that learner (and, while `identity.relationships` is on, a live guardian relationship), read in the write transaction. A role label MUST grant nothing and a link recorded with `custody_rights = none` MUST be refused. Everyone else, and an unknown, other-tenant or withdrawn learner, MUST get the same not-found answer and write nothing. The declaration and its audit fact MUST commit together, and the audit fact MUST NOT carry the limit text.
  - **DL-2 replay and bounds.** The same `intent_id` with the same learner and text MUST return the same declaration; with a different learner or text it MUST refuse `INTENT_CONFLICT`. Declaring a limit that the same guardian already has current (letter case ignored) MUST return that declaration. One guardian MUST NOT hold more than 10 current limits for one learner (an abuse bound, not a school policy value).
  - **DL-3 withdraw.** The declaring guardian, while still a current guardian, MUST be able to withdraw; another current guardian MUST be able to withdraw it only once the declarer is no longer one. Withdrawal MUST keep the row and carry its own `intent_id`; an intent already used to withdraw another declaration MUST refuse `INTENT_CONFLICT`. A repeat MUST return the same withdrawn declaration and write no second audit fact. A declaration stays in force until withdrawn: losing a guardian link MUST NOT silently lift a diet limit.
  - **DL-4 guardian read.** A current guardian MUST see the learner's declarations made to the learner's current school, keyset paged, at most 100 per page, with no guardian or principal identifier. The page MUST state its paging mode (`pagination: LIVE_KEYSET`, INV-VERIFY-202).
  - **DL-5 boarding view.** The catering dietary view MUST be built only from current declarations: distinct live learners per limit (letter case ignored), under the tenant and school predicate. A failed read MUST NOT be shown as empty, and an empty view means "none declared", never "no dietary need". The view MUST NOT drop a declared limit: every current limit MUST be returned, read in bounded pages until none remain, or the whole read MUST fail; a row cap MUST NOT cut the list.
  - **DL-6 stored data.** Declarations MUST live in a new tenant and leaf-school scoped table with RLS closed to client roles. No existing row is moved, rewritten or backfilled.
  - **DL-7 release.** The declaration routes MUST be absent from a release-restricted runtime (boarding family), and their catalogue entries admit nothing by themselves.

### Tertiary accommodation (J088, J104; owner-decisions record O81, 2026-12-23)

Decided: tertiary accommodation bills through the ONE fee ledger as its own fee category. These requirements cover university hostels (`university_hostels`, `hostel_rooms`) and hostel allocations (`hostel_allocations`) only. They admit nothing: no release profile, capability grant or catalogue admission is created.

- **FR-014** (J088, hostel lifecycle): A hostel MUST be created active for one leaf school, amended, retired and reopened; its rooms MUST be added, closed and reopened. A hostel with an allocation that is `allocated` or `checked_in` MUST NOT be retired, and a room with one MUST NOT be closed. A hostel code is unique in its school and a room number in its hostel: the same request again returns the existing record, a different one under the same key is a conflict. Room and capacity totals change only with the state change that causes them. Nothing is deleted.
- **FR-015** (J104, allocation lifecycle): An allocation MUST move only `allocated` -> `checked_in` -> `checked_out`, or `allocated` -> `cancelled`. It MUST name a room, a bed, a semester and an `active` programme enrolment of a live learner of the hostel's school, in an active hostel and an open room. Under one database lock, a room MUST NOT hold more allocations for a semester than its capacity, a bed MUST NOT have two holders for a semester, and a learner MUST NOT hold two for a semester. A repeated request returns the existing record. A check-in or check-out date is an observed fact and MUST NOT be in the school's future; check-out MUST NOT precede check-in; a bed or room still physically occupied refuses a check-in. Cancellation frees the bed and keeps the bed number in the audit fact. History is never deleted.
- **FR-016** (J104, O81, one ledger): Accommodation money MUST exist only in the fee ledger (`invoices`, `invoice_items`). A charge is an explicit act that issues one invoice from a published fee-policy version of the hostel's school whose lines are all in the fee category `accommodation`, whose cohort is all grades, whose currency is explicit and whose academic year is the semester's. One allocation MUST have at most one live accommodation invoice; the same charge again returns it. Every read of an allocation's invoices MUST carry the hostel's school and the allocation's learner, so another school's or learner's invoice under the same number is never returned; the number being taken is a conflict. A learner already billed the fee in the period, by a batch or by another hostel charge (FR-019), MUST NOT be charged: the charge is refused and names the invoice. An allocation with a live accommodation invoice MUST NOT be cancelled until finance has voided it. Check-out changes no money. `hostel_allocations.amount_due`, `amount_paid` and `payment_status` and `university_hostels.fee_per_semester` MUST NOT be written or read as a ledger. No charge timing, proration or refund rule is assumed. Issuing that invoice is an invoice issue, so the charge MUST pass the invoice-issue applicability decision (`BP-INVOICE-ISSUE-001`) before any read, as the ledger's batch issue does; while that row is not applicable the charge is refused `RELEASE.OPERATION.DISABLED` in every runtime.
- **FR-017** (INV-AUTHZ-001, INV-TENANCY-001; CTO order 2026-12-31, PROVISIONAL): Housing authority MUST come from a live stored grant of the learner's own institution: `tertiary.accommodation.read` (reads only), `tertiary.accommodation.draft` (read, draft, amend, propose) or `tertiary.accommodation.approve` (read, decide, start and end a stay), after a proven second factor, never from a role name. A revoked, future, ended, other-school or other-tenant grant and an impersonated request are refused. A charge needs `finance.invoice.issue` in the hostel's school. Every query carries the tenant predicate and the school predicate, reached through the hostel for rooms and allocations. Another tenant, another school and an unknown id answer the same not-found.
- **FR-019** (J088, J104 approval and dated stays; PROVISIONAL): A hostel and an allocation are recorded as drafts and MUST be approved by a second person before use: no learner is placed in a draft hostel and no draft stay starts. A stay names a planned first and last day. A full room or bed, a second stay of the same learner over any shared day, and a closed or unapproved hostel MUST be refused in a plain sentence; concurrent requests for the last place leave one winner. A withdrawn learner's stay ends on the withdrawal day. Screens choose schools, hostels, rooms and learners by name. A semester stays optional and is only needed to charge (no screen or route writes `semesters` today, so a stay recorded on these screens cannot be charged).
  - An approved hostel (and one recorded before approval existed) is not changed by one person: a change of name, kind, location, mess, status, or a room added, closed or reopened is a proposal by a drafter that takes effect only when a different person approves it; the approved version stays in force until then, a proposal made on an outdated hostel is refused, and one proposal per hostel fact is open at a time. A draft may be edited by drafters; nobody who authored it approves it. A hostel or room with living learners is not closed, and the refusal gives their number. Room capacity is never edited.
  - AC (`tertiary-housing.FR-019.spec.ts`): draft, self-approval refused, second-person approval; overlap, full room, closed hostel, last-place race; live, revoked, future, ended, other-school, other-tenant grant and role label; authors of a draft refused; direct change of an approved hostel refused; proposal, second-person decision, outdated base and living learners.
  - An approval sends the version its author read; another version is refused (409, "This changed since you opened it").
  - AC (`tertiary-hostel-changes.FR-019.repo-contract.test.ts`): the database itself refuses a change or removal of an author row, a direct delete of a proposal, and a hostel approval by anybody who authored the draft.
  - AC (`tertiary-accommodation-charge.FR-016.spec.ts`): an unapproved, cancelled or ended stay is refused a charge (409) and nothing is issued.
  - PROVISIONAL (owner confirms before main): each housing operation's release requirement id is the capability that opens it, so a profile that lists the capability also shows the menu entry.
  - AC (`tertiary-hostels.FR-014.spec.ts`): the hostel and waiting-change lists are keyset pages with `pagination: LIVE_KEYSET`.
  - PROVISIONAL (CTO 2026-12-31, owner confirms before main): every allocation has days (a semester allocation takes the semester's own); over any shared day a bed, a room's capacity and a learner are held once, whichever kind came first.
  - PROVISIONAL: a hostel bill is the same obligation as a fee batch's (feature 19 FR-019.a: fee lineage over all policies and versions, in the term covering the semester's first day). Either refuses after the other; a move inside a billed period is not billed and the refusal names the invoice. A price difference is finance's. An approved stay that ended unbilled can be charged once.
  - PROVISIONAL: a withdrawal never cancels a billed stay; it ends on the day, the invoice stays and an audit fact (`tertiary.hostel_allocation.billed_stay_ended`) lists it for finance.
  - AC (`tertiary-accommodation-charge.FR-016.spec.ts`, `tertiary-allocations.FR-015.spec.ts`, `tertiary-hostel-changes.FR-019.repo-contract.test.ts`).
  - AC (`TertiaryHousing.test.tsx`): learner, hostel and room chosen from lists; no identifier typed.
- **FR-018** (BP-RELEASE-AC-001, BP-BOARDING-PLACE-001 minimisation): Each route is listed in the release catalogue, under its own operation id, pending registration, and never a first-release one, without being admitted. A catalogued binding is routed in every build (feature 13 FR-003), so the routes are not withheld as a department family; a release-restricted runtime refuses each until a signed manifest admits its operation id. Every response is projected onto its declared response DTO, and each list read states the paging mode `LIVE_KEYSET`. Every mutation writes its audit fact in the same transaction, with opaque identifiers and the bed number only. `special_requirements` is neither accepted nor returned.

### Global acceptance contract (register cells, `BP-GLOBAL-AC-001`..`013`)

PRODUCT_SPEC section 6 makes each `BP-GLOBAL-AC-0NN` cell of `PRODUCT_REQUIREMENT_REGISTER.csv` binding per requirement: `APPLIES` (A) creates an evidence obligation that this feature MUST discharge for that requirement, and `PENDING` (P) blocks approval and activation of the named profile until a competent decision settles applicability. This file asserts no `N/A`; a bare "where applicable" is not traceability (`BP-GLOBAL-AC-013`). Cells are copied from the register and MUST be re-copied if the register changes through a governed rebind.

| Requirement | Kind | Profile | 001 | 002 | 003 | 004 | 005 | 006 | 007 | 008 | 009 | 010 | 011 | 012 | 013 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BP-BOARDING-CUSTODY-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BOARDING-DEPART-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BOARDING-HANDOVER-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BOARDING-LEAVE-APPROVE-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BOARDING-OCCUPANCY-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BOARDING-PLACE-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BOARDING-RETURN-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BOARDING-ROLL-CALL-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-BOARDING-WELFARE-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |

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
| `BP-BOARDING-CUSTODY-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BOARDING-DEPART-001`, `BP-BOARDING-HANDOVER-001`, `BP-BOARDING-LEAVE-APPROVE-001`, `BP-BOARDING-OCCUPANCY-001`, `BP-BOARDING-PLACE-001`, `BP-BOARDING-RETURN-001`, `BP-BOARDING-ROLL-CALL-001`, `BP-BOARDING-WELFARE-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

### Dormitory duty assignments (FR-019, FR-020; PROVISIONAL, CTO ruling 2026-12-23, ledger BM-152; owner confirms before main)

- **FR-019** (BP-BOARDING-WELFARE-001; PROVISIONAL, CTO ruling 2026-12-23, ledger BM-152; owner confirms before main): A school MUST record who holds `WELFARE_READ` or `WELFARE_WRITE` for one dormitory as appended, effective-dated decisions (issue, correction, revocation) under `/boarding/schools/{schoolId}/welfare-assignments`, with reason, evidence reference and provenance. No decision is edited or removed.
- **FR-020** (BP-BOARDING-PLACE-001; PROVISIONAL, CTO ruling 2026-12-23, ledger BM-152; owner confirms before main): A school MUST record who holds `BOARDING_PLACE` or `BOARDING_OCCUPANCY` for one dormitory in the same way under `/boarding/schools/{schoolId}/placement-assignments`.
- **Who decides and reads (FR-019, FR-020; PROVISIONAL, CTO ruling 2026-12-23, ledger BM-152; owner confirms before main)**: The caller MUST be a staff member of the school in the path (feature-30 FR-072, FR-073: a live school role grant), MUST hold that school's named-approver nomination for `boarding.welfare_assignments` or `boarding.placement_assignments` respectively (feature-30 FR-019, FR-022), and MUST hold no forbidden duty (feature-30 FR-037). The service checks the nomination; a nomination is never a catalogue capability. Nobody decides an assignment of their own (403 `ASSIGNMENT_SELF_APPROVAL_REFUSED`). Transitional: a person holding only a role label still passes RolesGuard today; the target is that a label alone admits nobody; the grant path is the one the designed chain uses. The acceptance criteria below are the grant-only ones.

Acceptance, for each of the two lifecycles (PROVISIONAL, CTO ruling 2026-12-23, ledger BM-152; owner confirms before main):

- **AS-BA-AC1**: A staff member who holds only a role grant can be named approver of the family by the school's issuer.
- **AS-BA-AC2**: A person the school did not name is refused (403 `ASSIGNMENT_NAMED_APPROVER_REQUIRED` on a decision, 403 on the history) and nothing is written.
- **AS-BA-AC3**: The named approver of one school gets at a sibling school, where they hold no grant, the same 404 as for a school that does not exist, on a decision and on the history, and nothing is written.
- **AS-BA-AC4**: The named approver records a decision at their school and reads it in the history.
- **AS-BA-AC5**: A revocation dated today brings forward an ending scheduled for later; after it, no later ending can be appended (409).
- **AS-BA-AC6**: A revocation also cancels a replacement that is scheduled and has not started; a scheduled replacement can itself be revoked. The history says who ended it and when, and after its start date the person holds nothing.
- **AS-BA-AC7**: An assignment and its scheduled replacement can be ended after their person is offboarded; creating or replacing needs a live staff member.
- **AS-BA-AC8**: The same intent replays the same decision; a changed reason, evidence reference or provenance is refused (409).
- **AS-BA-AC9**: Nobody can name themselves approver (`APPROVER_SELF_NAMING`). A named approver who is also the assignee is refused (403 `ASSIGNMENT_SELF_APPROVAL_REFUSED`) on an issue, a correction and a revocation of their own assignment, and nothing is written.
- **AS-BA-AC10** (PROVISIONAL, ledger BM-185): Whether the caller is the school's named approver is decided before any target is read. A staff member of the school who is not gets the same 403 `ASSIGNMENT_NAMED_APPROVER_REQUIRED` for a real target and an unknown one, and nothing is written.

- **Placement route admission (BP-BOARDING-PLACE-001; PROVISIONAL, CTO ruling 2026-12-23, ledger BM-152; owner confirms before main)**: `POST /boarding/placements` MUST take the school from the stored room under the caller's tenant, never from the request. Only a live staff member of that school (feature-30 FR-072) outside a support session is admitted, and the service still requires `BOARDING_PLACE` for the dormitory.

Acceptance of the placement route (PROVISIONAL, ledger BM-152):

- **AS-PR-AC1**: A staff member who holds only access grants and `BOARDING_PLACE` for the dormitory places a learner.
- **AS-PR-AC2**: A room of a sibling school where the caller is not staff answers 404 "Room not found", even when a `BOARDING_PLACE` assignment names the caller there.
- **AS-PR-AC3**: A room of another tenant and a room that does not exist answer the same 404 "Room not found".
- **AS-PR-AC4**: A support or impersonated session answers the same 404 "Room not found".
- **AS-PR-AC5**: A staff member of the school without `BOARDING_PLACE` is refused (403 `BOARDING_CAPABILITY_REQUIRED`).
- **AS-PR-AC6**: A staff member without `BOARDING_PLACE` gets the same 403 `BOARDING_CAPABILITY_REQUIRED` for a placed learner, an unknown learner, a placeable learner and a replayed intent, and no placement is returned.
- **AS-PR-AC7** (PROVISIONAL, ledger BM-185): `POST /boarding/placements/{id}/end` takes the rule of create: a staff member of the placement room's school who holds `BOARDING_PLACE` for its dormitory ends it, and a role label alone does not.
- **AS-PR-AC8** (PROVISIONAL, ledger BM-185): A caller without `BOARDING_PLACE` gets the same 403 `BOARDING_CAPABILITY_REQUIRED` for an existing placement and one that does not exist, and nothing is written.
- **AS-PR-AC9** (PROVISIONAL, ledger BM-185): A holder of `BOARDING_PLACE` gets the same 404 "Allocation not found" for a sibling school's placement and one that does not exist, and nothing is written.
- **AS-PR-AC10** (PROVISIONAL, ledger BM-206): `POST /boarding/allocations/{id}/end` takes the same rule as `POST /boarding/placements/{id}/end`: a caller who could not place in that room cannot end the allocation (403 `BOARDING_CAPABILITY_REQUIRED`), whatever role label they hold; another school's allocation is 404 "Allocation not found". The student soft-delete cascade releases beds on its own path, which no controller imports.
- **AS-PR-AC11** (PROVISIONAL, ledger BM-206): A lifecycle act that vacates a bed (enrolment withdrawal, student status change or delete, sync delete, erasure) acts under its own authority and needs no `BOARDING_PLACE`; the withdrawal records its actor.
- **AS-PR-AC12** (PROVISIONAL, ledger BM-232): Only allocations that hold a bed are unique per room, bed and academic year: after a placement ends, the same bed is filled again in the same year, and two live holders are still refused by the database.
- Every refusal above writes nothing.

Acceptance of the welfare event write order (BP-BOARDING-WELFARE-001; PROVISIONAL, ledger BM-185):

- **AS-WE-AC1**: A caller who holds no `WELFARE_WRITE` in scope gets the same 403 "Welfare capability required for this learner" for an unknown learner and a real one, and nothing is written; the duty is asked before the learner is read.

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 (draft) lists none of the nine boarding rows; the LB-04 planning default is a fee-charging day school with "no boarding, transport or clinic". The family is specified in full but ships disabled.
- The live `backend/src/boarding` module is legacy: `bed_allocations.status` defaults to `occupied` (placement and occupancy conflated), `dormitories.current_occupancy` is a stored counter, `exeat_requests` holds request, approval, `sign_out_*` and `sign_in_*` fields on one row, recipient is free text (`pickup_person_*`, `guardian_contact`), `POST /boarding/exeats/:id/return` may be called by teachers on any `approved` exeat, `hostel_attendance` is written by raw SQL, and roles are arrays (`BOARDING_WELFARE_READ_ROLES` etc.) rather than capabilities. Its spec files were listed; they cover legacy behaviour and, at most, fragments of the nine criteria, and none is reused as an anchor.
- Guardian identity, custody and consent are owned by BPA-IDENTITY-RELATIONSHIPS; this feature consumes verified custody facts at commit time and never stores a second copy of custody truth.
- The school's safeguarding, lawful/inclusive placement, custody/handover, emergency and confidential-welfare policies are inputs from the school and counsel (LB-07, LB-08); the platform enforces configured policy and invents no policy values.
- The mess and catering parts of the legacy module (`catering`, `mess-bills`) are not boarding requirements here and are outside this feature's criteria. Tertiary hostels and allocations are covered only by FR-014 to FR-018 (O81); they have no row in the requirement register, so they are not part of the graph tasks, the Gherkin anchors or any release profile.
- Capability names are working labels; `catalogue_operation_id` values come from the ADR-007 catalogue (LB-09).

---

## Edge Cases

- Leave approved and the expected departure time passes with no departure recorded: the learner stays on site; the case is listed for house-parent follow-up, never auto-marked departed.
- Departure recorded twice (lost response): same `intent_id` returns the same transition; a different recipient under the same key is a conflict.
- Handover to a person whose authority was valid at approval but revoked since: refused; the human safety procedure is triggered when the revocation is disputed.
- Custody changes (court order, guardian dispute) between request and decision: the approver must re-review; the earlier approval cannot be reused.
- Return recorded with no prior departure, or departure recorded after return: typed `TRANSITION_OUT_OF_ORDER`; both observations are retained for human reconciliation.
- Expected return time passes with no arrival: shown as "overdue, not arrived" (unknown), never "absent without leave" or a conduct label.
- Two house parents move the same learner or fill the same bed at once: one succeeds, the other receives a conflict; capacity is conserved and the uncertain state is listed.
- Roll call submitted from a stale roster: conflict with both versions kept; unmarked learners remain unmarked.
- Placement requested for a learner whose welfare data is private: the placement stores only what placement needs; welfare detail is never copied.
- Dormitory dashboard for a house parent with no welfare capability: counts and statuses only, no welfare, conduct or clinical content.
- Learner withdrawn or soft-deleted: active placement closes (active memberships only); historical placement, leave and return history is retained.
- Cross-tenant or cross-school ids in a path or body: answered as not found without confirming existence (INV-AUTHZ-025).

---

## Success Criteria

- **SC-001**: Every Gherkin scenario in this file has an executable anchor for each of PRODUCT-D1..D5-BPA-BOARDING (9 requirements x 1 AC x 5 tasks = 45 rows).
- **SC-002**: No code path sets a learner's physical state to "departed", "present" or "returned" from a placement, a leave approval, an expected time or a message (mutation proof: wire leave approval to set departure and watch the D3/D5 anchors fail).
- **SC-003**: Concurrent placement/move stress keeps `occupied beds <= capacity` for every room, and the occupancy counter equals the count of recorded occupants.
- **SC-004**: A search of dormitory dashboards, general learner profiles, reports and event payloads finds no welfare, health, conduct or counselling content.
- **SC-005**: Replaying any boarding mutation intent N times yields exactly one effect and one audit fact.
- **SC-006**: With the release profile lacking these operations, the inventory test finds no reachable success path and the portal exposes none of the controls.
- **SC-007**: Second tenant and sibling-leaf actors cannot read or write any boarding record of the first (two tenants, two sibling leaves in test).

---

## Data Ownership & Isolation

Scope discriminant: **SCHOOL** scope (exact `tenant_id` plus the dormitory/learner leaf `organization_id`), plus the resource relationship (house assignment, dormitory, learner membership). `dormitories` already carries `organization_id`; `bed_allocations`, `exeat_requests` and `hostel_attendance` carry only `tenant_id` today and need the leaf.

| Rule | Requirement |
|------|-------------|
| Read scope | House staff see roster, placement, occupancy and transitions only for their assigned dormitories; welfare content only with the welfare capability for that learner; guardians and learners see only their own projection once a later profile enables them. |
| Write scope | Placement, occupancy, roll call, leave approval, departure, handover, return and welfare are separate capabilities; holding one never implies another. A role label (`warden`, `matron`, `teacher`, `parent`) or rank grants none (INV-AUTHZ-001): today's `TEACHER` return and `PARENT` exeat request routes must become explicit capabilities. |
| Delegation ceiling | An approver cannot approve leave for a learner outside their dormitories, a house parent cannot approve their own leave handling, and a delegator cannot grant a custody-affecting capability they do not hold. |
| Separation of duties | The leave approver, the departure recorder and the recipient are distinct facts; the person who records a handover cannot be the recipient. |
| Custody facts | Read server-side at commit; never from the request body or a free-text `guardian_contact`. |
| Cross-scope access | Wrong tenant, wrong leaf, unknown id and unauthorized resource answer an identical not-found/denied body (INV-AUTHZ-025). |
| Implementation | One boarding scope helper per resource family (extending `boarding-organization-scope.helper.ts` and `boarding-request-scope.helper.ts`) used by every equivalent route (INV-AUTHZ-007). |

---

## Key Entities

- **Dormitory / Room / Bed**: capacity-bearing structure owned by one school leaf (existing `dormitories`, `dormitory_rooms`).
- **Placement / PlacementVersion**: reviewed assignment of a learner to a bed with reason and history (supersedes `bed_allocations.status = occupied`).
- **OccupancyObservation**: who is physically where, observed by whom and when; separate from placement and leave.
- **RollCall / RollCallEntry**: versioned roster observation with explicit `UNMARKED`.
- **LeaveRequest / LeaveDecision**: request, decision, reasons, appeal and correction; custody and policy snapshot reference.
- **DepartureEvent / HandoverEvent / ReturnEvent**: three distinct custody transitions with recipient evidence and times.
- **WelfareSupportEvent**: confidential, purpose-limited; never joined to dashboards.
- **Custody facts, Audit fact** (inputs/outputs owned elsewhere or cross-cutting).

---

## API Requirements

Proposed operations (`catalogue_operation_id` assigned by LB-09). All mutations require `Idempotency-Key` plus a stable `intent_id`, declare `ZERO_OR_ONE` cardinality and write a required audit fact atomically. Legacy `/boarding/**` routes stay behind the release gate and are not extended with these semantics.

| Method | Path (proposed) | Requirement | DTO / response | Notable errors |
|--------|-----------------|-------------|----------------|----------------|
| `POST` | `/boarding/placements` | BP-BOARDING-PLACE-001 | `PlaceLearnerDto` (`learner_id`, `bed_id`, `reason`) -> `PlacementDto` v1 | 409 `BED_TAKEN` / `CAPACITY_EXCEEDED`, 422 `NOT_ELIGIBLE` |
| `POST` | `/boarding/placements/{id}/end` | BP-BOARDING-PLACE-001 | `EndPlacementDto` (reason) | history retained |
| `POST` | `/boarding/occupancy-observations` | BP-BOARDING-OCCUPANCY-001 | `RecordOccupancyDto` (`learner_id`, `location`, `observed_at`) | 409 `UNCERTAIN_STATE` (listed for reconciliation) |
| `POST` | `/boarding/roll-calls` and `PUT /boarding/roll-calls/{id}` | BP-BOARDING-ROLL-CALL-001 | `SubmitRollCallDto` (`base_version`, entries with explicit status) | 409 `STALE_ROSTER` (both versions kept) |
| `POST` | `/boarding/leave-requests` | BP-BOARDING-LEAVE-APPROVE-001 | `RequestLeaveDto` | no grant by request |
| `POST` | `/boarding/leave-requests/{id}/decision` | BP-BOARDING-LEAVE-APPROVE-001 | `DecideLeaveDto` (`decision`, `reason`, `custody_snapshot_ref`) | 409 `CUSTODY_CHANGED`, 403 not approver |
| `POST` | `/boarding/departures` | BP-BOARDING-DEPART-001 | `RecordDepartureDto` (`leave_id`, `departed_at`, `recipient_evidence`) | 409 `TRANSITION_OUT_OF_ORDER` |
| `POST` | `/boarding/handovers` | BP-BOARDING-HANDOVER-001 | `RecordHandoverDto` (`recipient_ref`, `evidence`) | 422 `RECIPIENT_NOT_AUTHORIZED`, 409 `DISPUTED` -> safety procedure |
| `POST` | `/boarding/returns` | BP-BOARDING-RETURN-001 | `RecordReturnDto` (`leave_id`, `arrived_at`) | duplicate collapses to one |
| `POST` | `/boarding/welfare-events` | BP-BOARDING-WELFARE-001 | `RecordWelfareEventDto` (restricted) | 403 no welfare capability |
| `GET` | `/boarding/dormitories/{id}/dashboard` | BP-BOARDING-CUSTODY-001 | counts and statuses only | no welfare/clinical fields |
| `GET` | `/boarding/placements`, `/boarding/leave-requests` | all | cursor pagination `limit` <= 100, `LIVE_KEYSET` | 400 bad cursor |
| `GET` | `/boarding/dormitories/{id}/occupancy` | BP-BOARDING-OCCUPANCY-001 | latest observation per learner with `observed_at`, `observed_by`; a learner with no observation is `NOT_RECORDED`, never present/absent; cursor `limit` <= 100 | 404 out of scope |
| `GET` | `/boarding/reconciliation-items` | BP-BOARDING-OCCUPANCY-001, BP-BOARDING-RETURN-001 | open uncertain-occupancy, out-of-order transition and overdue/discrepant return items for the caller's dormitories (welfare detail only with the welfare capability); cursor `limit` <= 100 | 404 out of scope |
| `POST` | `/boarding/reconciliation-items/{id}/resolve` | BP-BOARDING-OCCUPANCY-001, BP-BOARDING-RETURN-001 | `ResolveReconciliationDto` (`resolution` from a closed set, `reason`, `base_version`, `intent_id`); appends a resolution fact, never edits the observations; closes no incident or health workflow | 409 `STALE_VERSION` |
| `GET` | `/boarding/roll-calls/{id}` | BP-BOARDING-ROLL-CALL-001 | current version plus any conflicting submitted versions with author and time | 404 out of scope |
| `POST` | `/boarding/leave-decisions/{id}/appeal` and `/boarding/leave-decisions/{id}/correction` | BP-BOARDING-LEAVE-APPROVE-001 | `AppealLeaveDto` / `CorrectLeaveDto` (`reason`, `base_version`, `intent_id`); new linked decision version, original retained; the original decider cannot decide the appeal | 409 `STALE_VERSION`, 403 conflicted reviewer |
| `GET` | `/boarding/welfare-events?learner_id=` | BP-BOARDING-WELFARE-001 | restricted projection for the purpose-limited audience only; every read writes a `welfare read` audit fact; cursor `limit` <= 100 | 404 for any caller outside the audience (no existence leak) |
| `POST` | `/boarding/diet-limits` | FR-014 DL-1, DL-2 | `DeclareDietLimitDto` (`intent_id`, `learner_id`, `diet_limit`) -> `DietLimitView`; guardian relationship only | 404 not a current guardian or unknown learner, 409 `INTENT_CONFLICT`, 422 limit cap |
| `GET` | `/boarding/diet-limits?learner_id=` | FR-014 DL-4 | guardian's view: `items`, `pagination: LIVE_KEYSET`, `total`, `next_cursor`; `limit` <= 100 | 404 as above |
| `POST` | `/boarding/diet-limits/{id}/withdraw` | FR-014 DL-3 | `WithdrawDietLimitDto` (`intent_id`) -> `DietLimitView` with `withdrawn_at`; row kept | 404 as above; 403 another current guardian's declaration while the declarer is still a guardian; 409 `INTENT_CONFLICT` |
| `GET` | `/boarding/catering/dietary-requirements` (existing) | FR-014 DL-5 | counts per declared limit; never a clinical source | unchanged |

Authorization predicate for every row: authenticated principal, exact capability, `tenant_id` + leaf `organization_id`, dormitory/learner relationship, then fresh custody and policy facts for leave, departure, handover and return. Rate limits: authenticated default plus a stricter per-actor bucket on departure, handover and return; provisional planning value 30 transitions per actor per minute and 60 roll-call submissions per dormitory per hour, calibrated by LB-34 (see the rate-limit contract below). LB-34 calibration MUST account for post-holiday bulk returns (planning assumption: up to 200 learners recorded in 30 minutes by one or two house parents). DTOs use class-validator and Swagger decorators; OpenAPI and generated clients are regenerated through the pinned scripts.

**Rate-limit contract (SECURITY_SPEC 1.2; applies to every operation above).** Limits are keyed by the verified principal, `tenant_id` and `catalogue_operation_id` (anonymous or pre-principal routes by normalized trusted-proxy IP plus route), never by the caller-controlled `X-BrightPath-Surface` header. Counters are atomic and shared across Vercel instances; a counter-store failure fails closed with `503` and never resets a caller to zero. An exceeded limit answers `429` with `Retry-After` and the shared error envelope, and its body never reveals whether an account, case or resource exists. Numeric values stated in this file are provisional planning values; the enforced numbers are the ones LB-34 calibrates for a school behind one shared NAT and records in the release profile, and a load/abuse test MUST show legitimate catch-up succeeds while one actor cannot exhaust another actor's budget. Each `429` increments a per-operation counter (no identifiers in labels).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7, `apps/portal/src/pages/boarding/`) is the only surface of the draft profile; the route table classes `/support/matron` as APP, so a Material 3 house-parent surface is the later-profile target.

| Screen | States that MUST exist |
|--------|------------------------|
| Dormitory dashboard | loading; empty; error with retry; denied; counts and statuses only; a visible "App supports, does not replace, physical safeguarding procedure" notice; no welfare/conduct/clinical field anywhere |
| Placement | loading; empty (no free bed); error with retry; denied; offline = online only; capacity and eligibility shown; conflict dialog; history list; "not eligible" and "bed taken" messages |
| Roll call | every learner starts "Unmarked" (no default, no colour-only state); stale-roster conflict showing both versions; offline = "online only", nothing saved locally |
| Leave: request / decision | loading; empty; error with retry; denied; offline = online only; custody-changed banner forcing re-review; reason required; appeal/correction path |
| Departure / handover / return | loading; error with retry; denied; offline = online only, nothing queued; "not confirmed" after a lost response with same-intent retry; three separate actions with evidence fields; "overdue, not arrived" shown as unknown; discrepancy list for welfare actors |
| Reconciliation list | loading; empty ("Nothing to reconcile"); error; denied; each item shows both observations and the resolution options; resolving never deletes an observation |
| Welfare | loading; empty; error; denied (indistinguishable from not found); restricted screen visible only to the welfare capability; never linked from the dashboard |

Accessibility: WCAG 2.2 AA, no gesture-only actions, status chips with text, long and multi-part names (BP-GLOBAL-AC-009).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only, RLS on every new table, `tenant_id` and leaf `organization_id` on each (school-scoped transactional data).

| Table (proposed) | Key columns and constraints |
|------------------|-----------------------------|
| `boarding_placements` / `_versions` | `learner_id`, `bed_id`, `status` (reserved, active, ended), `reason`; unique active placement per `(bed_id)` and per `(learner_id, academic_year_id)`; no `occupied` default |
| `boarding_occupancy_observations` | `learner_id`, `location`, `observed_at`, `observed_by`, `source`; append-only |
| `boarding_roll_calls` / `_entries` | `dormitory_id`, `roll_date`, `version`, entry `status` in the closed set (`UNMARKED`, `PRESENT_OBSERVED`, `NOT_SEEN`) with `UNMARKED` default; `NOT_SEEN` is an observation, never an absence, truancy or conduct label; adding a status needs a school policy value (LB-07) and a migration |
| `boarding_leave_requests` / `_decisions` | request, decision, reasons, `custody_snapshot_ref`, `policy_version`, appeal/correction links |
| `boarding_departures`, `boarding_handovers`, `boarding_returns` | one table per transition, `leave_id`, evidence refs, unique `(leave_id, intent_id)`; ordering guarded by constraint |
| `boarding_welfare_events` | restricted read grant, purpose-limited audience, no dashboard join |
| `boarding_diet_limits` (FR-014, delivered) | `tenant_id`, `organization_id`, `student_id`, `guardian_id`, `declared_by`, `intent_id`, `diet_limit`, `created_at` (served as `declared_at`), `withdrawn_at`, `withdrawn_by`, `withdraw_intent_id`; unique `(tenant_id, declared_by, intent_id)` and `(tenant_id, withdrawn_by, withdraw_intent_id)`; one current row per learner, guardian and lower-cased limit |

Existing `bed_allocations`, `dormitories.current_occupancy`, `exeat_requests` and raw-SQL `hostel_attendance` are migrated forward by expand/contract: backfill the leaf, split exeat approval from sign-out/sign-in into the new transition tables, derive occupancy from observations (counter becomes a verified projection), and retain all history (no cascading deletes of leave or return history). Never hand-edit generated Prisma/Supabase types.

---

## Security, Privacy & Offline

**Threats:** treating approval or expectation as physical fact (a child recorded as safe when not), release to an unauthorized adult, disclosure of welfare/health/conduct detail on shared dashboards, stale-roster overwrite, double-booking beds, replay of departure/return effects, cross-leaf access by a group-wide actor, enumeration of recipient contact numbers.

**PII classes:** minor identity, custody and recipient identity/contact, welfare notes (special class), location/time of departure. Recipient contact numbers are not free text in logs or dashboards.

**Audit events (atomic, redacted):** placement made/ended, occupancy observed, roll call submitted/conflicted, leave requested/decided, departure, handover, return, welfare event recorded, welfare read, safety-procedure triggered. A missing audit write blocks the mutation (BP-AUDIT-WRITE-001).

**Offline:** none in the draft profile. Roll call, departure, handover and return are online-only because custody and recipient authority must be rechecked at commit; the application is supplemental to physical procedure and paper roll books remain authoritative during outage. A later native profile may keep a locally saved roll-call draft with explicit unmarked state and replay it through an allowlisted, key-bound operation with conflict and indeterminate states (CLAUDE.md rule 6); departure and handover are never queued.

---

## Non-Functional Requirements

Budgets are planning values; thresholds are versioned profile evidence measured on a current, obtainable low-end Android phone and a constrained mobile network (CLAUDE.md rule 7).

| Area | Requirement |
|------|-------------|
| Latency (server, p95) | Transition mutations <= 500 ms (include custody read); roll-call submit for 200 learners <= 800 ms; list reads <= 300 ms at `limit=100`. |
| Portal / phone | Lazy-loaded boarding routes; dashboard renders counts without per-learner welfare fetches; usable on 2-3 GB RAM Android over 3G-class latency for the later native surface. |
| Scale | Planning ceiling per school: 20 dormitories, 600 beds, 1,000 boarders, 200 learners per roll call, 10,000 leave requests/year; indexes on `(tenant_id, organization_id, dormitory_id, ...)`. |
| Concurrency | Bed uniqueness and capacity by database constraint; roll call by `base_version`; transitions ordered by constraint and unique `(leave_id, intent_id)` (INV-CONC-001). |
| Availability / RPO / RTO | Online-only; acknowledged commits are durable in the primary database (a durability statement, not a platform RPO); outage never replaces physical roll books or gate procedure. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | English-only UI in the draft profile; local-time displays resolved once from the school timezone (INV-TIME-003); names long/multi-part safe. |
| Accessibility | WCAG 2.2 AA; unmarked/overdue never conveyed by colour alone. |
| Retention | Placement, leave, custody-transition and welfare retention periods are policy/legal values (LB-08); none assumed; history is never cascade-deleted. |

---

## Observability & Operations

- **Logs:** structured, redacted; operation id, intent id, outcome code, tenant/leaf hashes; no welfare text, recipient numbers or names.
- **Metrics:** transition counts and latency; refusal counters (`BED_TAKEN`, `CAPACITY_EXCEEDED`, `STALE_ROSTER`, `CUSTODY_CHANGED`, `RECIPIENT_NOT_AUTHORIZED`, `TRANSITION_OUT_OF_ORDER`); overdue-return and unresolved-discrepancy gauges; disputed-handover count.
- **Authorization denials:** counter `boarding_authz_denied_total{operation, reason_class}` (reason class from a closed set: capability, scope, relationship, custody, stale; no learner, dormitory, tenant or principal id in labels or log lines); a denial log line carries operation id, reason class and hashed scope only.
- **Traces:** spans for custody read, capacity guard and policy read.
- **Alerts / SLO impact:** page on any welfare field in a dashboard projection (invariant breach), on a handover committed without a custody-read span, on occupancy exceeding capacity, on audit-write failures; thresholds and runbook owner from OWNER-OPS-001, none invented.
- **Audit events:** as above; searchable by authorized audit search.
- **Runbook entries:** "learner not accounted for" (physical procedure first, system second), "disputed recipient" (human safety procedure), "mis-disclosed welfare detail", "occupancy mismatch reconciliation".
- **Support tooling:** read-only timeline of placement, leave and custody transitions for one learner for authorized purpose; support staff see metadata, never welfare content.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Network loss during a mutation | client timeout | "not confirmed", nothing queued | retry with same `intent_id`/key (INV-CONC-006) |
| Lost response after commit | retry with same key | original outcome shown | idempotency record returns the committed `effect_id` |
| Duplicate departure/return/handover | unique `(leave_id, intent_id)` | one transition | duplicate collapses; audited |
| Concurrent bed fill or move | unique bed key / guarded counter | one wins, other gets conflict | capacity conserved; uncertain state listed |
| Stale roll-call roster | `base_version` mismatch | conflict with both versions | house parent resolves deliberately |
| Custody changed mid-flow | commit-time custody read | `CUSTODY_CHANGED` | fresh review required |
| Recipient authority disputed | custody/dispute fact | handover blocked | human safety procedure; minimum evidence kept |
| Out-of-order transition | ordering constraint | `TRANSITION_OUT_OF_ORDER` | both observations kept for human reconciliation |
| Capability revoked mid-flow | authorization snapshot (INV-AUTHZ-022) | denied on next call | no partial write |
| Audit write fails | atomic transaction | mutation fails closed | retry; no unaudited custody change |
| Platform outage | health signal | outage banner | paper roll books/gate procedure authoritative; later entries marked late-entered |
| Overdue return | scheduled check | "overdue, not arrived" | welfare actors follow physical procedure; no automatic conduct label |

---

## Rollout, Migration & Feature Flags

- **Gating:** none of the nine rows is enabled in FIRST_SCHOOL_PORTAL_V1; each operation is gated by an ADR-007 profile entry; the legacy `/boarding/**` routes are gated the same way before real boarding data exists. Profile entry is the kill switch.
- **Migration order (expand / contract):** (1) add leaf `organization_id` to `bed_allocations`, `exeat_requests`, `hostel_attendance` and backfill unambiguously, failing closed on ambiguity (ADR-006 AC-007); (2) add placement/transition/welfare tables with RLS and restricted welfare grant; (3) dual-read legacy rows; split exeat approval from sign-out/sign-in; stop defaulting placement to `occupied`; (4) derive `current_occupancy` from observations; (5) replace role arrays with capability checks (remove `TEACHER` return and `PARENT` request privileges unless explicitly granted); (6) contract legacy columns after verification. All steps additive first and reversible; history never cascade-deleted.
- **Import from existing systems:** none; any import of existing boarders is a separate restartable batch with a per-item outcome list and needs its own spec.
- **Flags:** profile membership only.
- **Rollback:** disable the operation in the profile; keep tables and history; reconcile by `intent_id`/`effect_id`, never re-create.

---

## Dependencies, Risks & Open Questions

| Item | Type | Mitigation / owner |
|------|------|--------------------|
| Custody facts are not yet verified inputs (BPA-IDENTITY-RELATIONSHIPS) | upstream dependency | typed interface with contract-test fakes; family stays disabled |
| Legacy exeat `return` can be called on an approved exeat without a departure, by `TEACHER` | risk | gate routes now; transition constraint in the new model |
| `bed_allocations.status` default `occupied` conflates placement and occupancy | risk | migration step 3 |
| `hostel_attendance` is raw SQL outside the Prisma model | risk | inventory and migrate under the same scope helper |
| Welfare content may already sit in free-text `notes`/`special_requirements` | risk | inventory before any migration; restrict reads |
| Mess/catering/hostel billing modules share the namespace | dependency | out of scope; do not widen them while migrating |
| School safeguarding, placement and handover policy unknown | open question | school principal via LB-07; due before any profile enabling the family |
| Lawful basis/retention for minors' location and welfare data | open question | counsel via LB-08; due before real data |
| Does the later profile give guardians a leave-request view? | open question | owner: LB-04 revision with the guardian-actor profile |
| Native house-parent surface and offline roll call design | dependency | out of scope (BPA-NATIVE-OFFLINE-JOBS family; BPA-NATIVE-SESSION-CUSTODY) |
| Roll-call status vocabulary beyond `UNMARKED`/`PRESENT_OBSERVED`/`NOT_SEEN` (e.g. `ON_RECORDED_LEAVE`, `IN_SICK_BAY`) | OPEN | school principal via LB-07; recommended default: keep the three-value closed set, show recorded leave and sick-bay as separate read-only facts beside the mark, never as a mark; due before any profile enabling roll call |
| Reconciliation resolution vocabulary and who may resolve (house parent vs welfare officer) | OPEN | school safeguarding lead via LB-07; recommended default: closed set `CONFIRMED_PRESENT`, `CONFIRMED_ELSEWHERE_BY_PROCEDURE`, `ESCALATED_TO_PHYSICAL_PROCEDURE`, resolvable only by a holder of the occupancy capability for that dormitory, never by the actor who recorded either conflicting observation; due before enabling occupancy |

**Global acceptance applicability (OWNER-ONLY, STRUCT-GLOBAL-AC-PENDING; the disposition rule below is decided and binding, the cell values are owner and independent-review acts):** the register holds PENDING cells for `BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012` on this feature's requirements (see Requirements, Global acceptance contract). Owner: product owner with the competent reviewer per PRODUCT_SPEC section 6. Recommended default: activate no atomic requirement of this feature, and cite no control prerequisite of it as satisfied for a dependent row, until each cell is APPLIES (with evidence) or `N/A:<decision-receipt-ref>`; never infer N/A from a feature being disabled. Due: before any profile proposes enabling a requirement of this feature.

**Graph write scope (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared schema, migration, OpenAPI, client-projection and reference-document paths; the module and test paths named in this paragraph are not yet enumerated in STRUCT-MODULE-PATH-WIDEN and need the same per-feature GRAPH-TASKS edit before the owning task starts; executed as governed GRAPH-TASKS edits, not by this file, and not yet landed):** `graph_scope_policy.py` admits a product change only when its path is in the task's exact `write_paths` ("proposal exceeds current graph-declared scope"), and those lists name existing files only. Outside them today: `apps/portal/src/pages/boarding/BoardingDashboard.test.tsx` (D4), `apps/portal/src/pages/boarding/DormitoryManagement.test.tsx` (D4, no anchor since 2026-12-18), `apps/portal/src/pages/boarding/BoardingCustodyRows.test.tsx` (D4); every new implementation file named under Code Quality & Consistency that is not in a write path; and the `supabase/migrations/<timestamp>_*.sql` files the Data Model Requirements need (no D3 task of any feature declares a migration path). `new_paths` in `features/anchors/BPA-BOARDING.json` satisfies `check_specs.py` but does not widen graph scope. Owner: graph owner. Recommended default: a governed GRAPH-TASKS rebind adds each exact path to the owning D2-D5 task before that task starts; until then the task cannot be marked IMPLEMENTED, and no criterion may be satisfied by putting its logic or test into an unrelated existing file. Due: before PRODUCT-D2-BPA-BOARDING starts.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-03-1** (DECIDED). Does a later profile give guardians a view of participation, boarding leave or transport status (03, 06, 38 Q2)? **Decided value:** Not in release 1 and not before a guardian-actor profile (LB-04 revision) with feature 21 relationships and counsel's matrix; default staff-only.
- **O-06-1** (DECIDED-PENDING-EVIDENCE). Roll-call status vocabulary beyond UNMARKED / PRESENT_OBSERVED / NOT_SEEN (06). **Decided value:** Keep the three-value closed set; recorded leave and sick-bay are separate read-only facts shown beside the mark, never a mark. Evidence that changes it: the school's signed safeguarding policy (LB-07) requiring another observation value.
- **O-06-2** (DECIDED-PENDING-EVIDENCE). Reconciliation resolution vocabulary and who may resolve (06). **Decided value:** Closed set CONFIRMED_PRESENT, CONFIRMED_ELSEWHERE_BY_PROCEDURE, ESCALATED_TO_PHYSICAL_PROCEDURE; resolvable only by a holder of the occupancy capability for that dormitory, never by an actor who recorded either conflicting observation. Evidence that changes it: the school safeguarding lead's signed policy (LB-07).
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Test pyramid for this feature. Anchor counts come from the Test Coverage Map: D1 9 `SPEC-CASE requirement-trace`; D2 9; D3 9; D4 9; D5 9 (one anchor per `ac_map` entry per task; no AC is closed by another task's evidence).

| Layer | Scope for this feature | Runner / gate |
|---|---|---|
| Unit | Boarding scope helpers, transition-order state machine (reserved -> active; leave requested -> approved -> departed -> handed over -> returned), roll-call version logic, DTO bounds, pure capacity check, idempotency binding (Jest in `backend/src/boarding/**` and the D2 policy-helper spec). | Jest (backend), Vitest (portal), `flutter test` (only where a Dart anchor exists) |
| Integration (real PostgreSQL) | Real PostgreSQL: unique active bed per placement, capacity guard under concurrent moves, ordering constraints on transition tables, unique `(leave_id, intent_id)`, occupancy counter equals observations, welfare read grant, two-tenant and sibling-leaf isolation, audit row in the same transaction. | canonical backend verification in Docker (`node scripts/canonical-backend-verification.mjs run` then `check`) |
| Contract (OpenAPI / generated clients) | OpenAPI documents typed errors (`BED_TAKEN`, `CAPACITY_EXCEEDED`, `STALE_ROSTER`, `CUSTODY_CHANGED`, `RECIPIENT_NOT_AUTHORIZED`, `TRANSITION_OUT_OF_ORDER`); dashboard response schema contains no welfare property; generated clients refreshed. | `pnpm --filter backend swagger:export`; gates [25]-[27] (OpenAPI freshness, deterministic export, Dart SDK match); TypeScript projection typecheck gate [23] |
| End-to-end (Playwright) | None required in the draft profile (operations disabled); a Playwright journey for roll call and leave is added when a profile enables them. | Playwright chromium against a fresh production build, gate [32] |
| Device (Flutter integration) | None: no native surface in the draft profile; a native roll-call anchor (with offline draft and conflict states) is added with the first native profile. | `flutter test` / integration_test; gate [40] and [58] when a Dart anchor exists |
| Load / performance | Roll-call submit for 200 learners p95 <= 800 ms; 50 concurrent moves into one room keep `occupied <= capacity`; dashboard p95 <= 300 ms. | measured against the profile budgets (CLAUDE.md rule 7), thresholds are profile evidence |
| Security (authz / IDOR / isolation negative) | IDOR across tenants/leaves; role-label-only actors (`warden`, `matron`, `teacher`, `parent`) denied by default; handover by an unauthorized recipient; welfare content absent from dashboard, profile and logs; replay with changed body. | Jest negative suites with two tenants and two sibling leaves; semgrep ratchet gate [8]; gate [37] (role rank is never authorization) |

Anchor files (all new test names; an existing test is never reused as an anchor):

| File | Runner | Anchors by task | Status |
|---|---|---|---|
| `backend/src/common/graph-boarding-policy-helper.spec.ts` | jest | D2: 9 | declared write path |
| `backend/src/boarding/boarding-exeat-range.service.spec.ts` | jest | D3: 4 | declared write path |
| `backend/src/boarding/boarding.service.spec.ts` | jest | D3: 2 | declared write path |
| `backend/src/boarding/boarding-allocations.service.spec.ts` | jest | D3: 1 | declared write path |
| `backend/src/boarding/boarding-warden.service.spec.ts` | jest | D3: 1 | declared write path |
| `backend/src/boarding/boarding-matron-authorization.spec.ts` | jest | D3: 1 | declared write path |
| `apps/portal/src/pages/boarding/BoardingDashboard.test.tsx` | vitest | D4: 1 | new file (declared in `new_paths`) |
| `apps/portal/src/pages/boarding/BoardingCustodyRows.test.tsx` | vitest | D4: 5 | landed file (declared in `new_paths`) |
| `backend/src/boarding/boarding-exeat-mess.controller.spec.ts` | jest | D4: 3 | declared write path |
| `backend/src/common/graph-boarding-acceptance.spec.ts` | jest | D5: 9 | declared write path |

**Coverage and mutation expectation.** Mutation proof: make leave approval set departure, drop the bed-uniqueness constraint, drop the custody re-read on handover and add a welfare field to the dashboard DTO; each must make its D3 and D5 anchor fail, then restore and watch them pass. Backend coverage gate stays 99/99/99/81 (lines/statements/functions/branches); a test that cannot fail does not count (gates [11], [34], [34b] reject assertion-free and vacuous specs; gate [44] requires a behavioural proof for an invokable subject).

**Static and structural gates that must pass:** backend lint and the `tsc` build (ts-jest is transpile-only, so type errors are not caught by unit tests; gate [6]); god-file caps (gates [1]-[4]: backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200 - extract to `-helper.ts`/`-guard.ts`); no unbounded `findMany` (gate [5]); DTO runtime validation and column bounds (gates [42], [46], [54]); only applied-schema dependencies (gates [43], [52]); schema changes only via migrations (gate [55]); money and calendar semgrep rules (gates [8], [38]); spec-clause gate [41]. Run the whole mirror with `bash scripts/ci-local-gates.sh` before any claim of done.

**Canonical backend battery.** Check `docker info` first (a dead daemon gives an empty-log false green), then run the canonical backend verification and, immediately before reporting, its `check`; the receipt binds PASS to the exact HEAD and tracked/untracked backend inputs. Run the relevant section of `docs/audit/VERIFICATION.md` before marking any register entry closed.

---

## DevSecOps & Supply Chain

**STRIDE per operation group.** Rows below are the threats this feature adds beyond the platform baseline (SECURITY_SPEC, ADR-005 session boundary, ADR-006 scope).

| Operation group | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Placement / occupancy | Staff placing a learner outside their dormitories | Direct counter edit of `current_occupancy` | Move denied by the mover | Welfare data copied into the placement | Move storms exhausting capacity locks | Generic role assigns a bed |
| Roll call | Colleague marking on behalf of the duty parent | Stale roster overwriting another submission | Duty parent denies a mark | Roster shows welfare details | Large roster submit loops | Unmarked defaulted to present by a client |
| Leave / departure / handover / return | Impersonating a guardian by message or phone number | Back-dated departure or return | Release of a child denied by the releaser | Recipient contact numbers exposed | Duplicate transition storms | Leave approval treated as departure or handover authority |
| Welfare event / dashboard | Non-welfare staff posing as welfare actor | Editing a welfare event in place | Welfare actor denies a record | Dashboard reveals health/conduct/counselling detail | Dashboard query load | Welfare record used as disciplinary or clinical authority |

**OWASP mapping (API Security Top 10 2023 and ASVS 4.0).**

| Item | How this feature addresses it |
|---|---|
| API1 Broken object level authorization | Dormitory, bed, leave and learner ids resolved in `tenant_id` + leaf `organization_id` with a house/learner relationship; foreign ids answer the same not-found body. |
| API3 Broken object property level authorization | Welfare and custody properties live only in restricted DTOs; the dashboard DTO is an allow-list of counts and statuses. |
| API4 Unrestricted resource consumption | Lists capped at 100; roll-call batch bounded by dormitory size; per-actor buckets on transition routes. |
| API5 Broken function level authorization | One capability per transition; replaces role arrays (gate [37]); rank grants nothing. |
| API6 Unrestricted access to sensitive business flows | Departure and handover are idempotent, ordered, custody-rechecked and audited. |
| ASVS V4 / V8 / V13 | Data-layer access control, handling of minors' location and welfare data, runtime DTO validation. |

**SAST / DAST / semgrep.** Rules touched or relied on in `.claude/semgrep/brightpath-invariants.yml`: `brightpath-tenant-scope-on-service-id-lookups`, `brightpath-tenant-scope-on-skiproles-lookups`, `brightpath-no-success-false-200-in-controllers`, `brightpath-no-unguarded-console-log`, `brightpath-no-unlocked-count-then-cascade-delete`, `brightpath-no-device-school-weekday` and `brightpath-no-server-end-of-calendar-today` (roll-call dates and leave windows). The finding count may never exceed `.semgrep-baseline` (gate [8]); new invariants are added as rules there, not as one-off scripts. DAST: authorized active scans only against an allowlisted non-production origin (INV-SEC-019).

**Secrets and keys.** No secret, token or provider credential in code, tests, fixtures, logs or migrations (INV-SEC-001, gate [16]); test data is synthetic; any new configuration is read from the environment through the validated config module, and rotation follows OWNER-OPS-001 / OPS-KEYS-001. No new secret; recipient contact data is evidence data, never a credential.

**Dependencies and supply chain.** No new runtime dependency is introduced; any addition needs a licence check (INV-SEC-016), a pinned lockfile entry, CVE policy review, and appears in the SBOM (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`) / signed-release impact assessment of the release-trust work (ADR-007). Generated clients (`backend/openapi.json`, `packages/shared`, `packages/dart-sdk`) are regenerated only through the pinned scripts and never hand-edited.

**Least privilege.** The backend uses `service_role` and bypasses RLS, so least privilege is enforced in code: capability + tenant + school-leaf + resource predicates on every query, no caller-selected scope, no role-rank authority. Transition and welfare tables get a restricted grant for the backend role only; welfare tables have a separate read grant; no direct client grant.

---

## Code Quality & Consistency

**Layering.** controller (thin: DTO binding, guards, capability decorator, Swagger) -> service (use case, transaction, idempotency, audit) -> helper/guard files (`-helper.ts`, `-guard.ts`, uncapped) -> Prisma with explicit `tenant_id` and school-leaf predicates. DTOs use class-validator with bounds that fit the columns they write (gate [42]) and every input binding is a runtime-validated class (gates [46], [54]). Errors use the shared error envelope and registered error codes (INV-TRUTH-009: a failed mutation has a visible outcome; no `success:false` with HTTP 200).

**Existing modules to reuse (extend, do not duplicate):**

- `backend/src/boarding/boarding-organization-scope.helper.ts` and `boarding-request-scope.helper.ts` (scope resolution; extend with the leaf predicate)
- `boarding-exeat.service.ts` and `boarding-exeat-create.helper.ts` (leave request code to split into request / decision / transitions)
- `boarding-bed-allocation-write.helper.ts`, `boarding-student-lock.helper.ts` and `boarding-academic-year-lock.helper.ts` (serialization helpers for placement)
- `boarding-welfare.access.ts` (role arrays to be replaced by capabilities)
- `boarding-warden-dashboard.helper.ts` (raw-SQL attendance - migrate to the roll-call model)
- `apps/portal/src/pages/boarding/BoardingDashboard.tsx` and `DormitoryManagement.tsx` (the portal pages in the D4 write set)

**Declared write-path footprint of the D3 task** (from `PRODUCT_DEVELOPMENT_TASKS.json`; nothing outside these paths may change): `backend/src/boarding/` (38 files); `backend/src/boarding/dto/` (3 files).

**New code to add:**

- `backend/src/common/graph-boarding-policy-helper.ts` (D2): pure transition-order, capacity and custody decision functions, no I/O
- Transition services split into `*-helper.ts` files to respect the 200-line service cap
- Typed error classes and registered error codes per refusal reason
- Portal component tests next to each page (`BoardingDashboard.test.tsx`, `DormitoryManagement.test.tsx`)

**Naming and consistency.** Files are kebab-case with role suffixes (`*.controller.ts`, `*.service.ts`, `*-helper.ts`, `*.dto.ts`, `*.spec.ts`); DTO class names end in `Dto`; operation vocabulary is `catalogue_operation_id`, `intent_id`, `request_id`, `idempotency_key`, `effect_id` (never a bare `operation_id`); dates are school-calendar days resolved once from the tenant timezone; money (where present) is exact minor units. Web code uses MUI `sx`/`styled()` only (gate [49]); the portal uses `@brightpath/shared/api` and never calls Supabase for business data. Generated code (`backend/openapi.json`, `packages/*` generated files, `apps/portal/src/integrations/supabase/*`, `supabase/config.toml`) is never hand-edited.

- Mess, catering and university hostel sub-modules are left untouched.

---

## UX Content, Design System & Accessibility

**Design system.** Web: MUI v7 components with `sx`/`styled()` and the portal theme tokens (spacing, palette, typography); no Tailwind in new web code. Native (later profile only): Flutter Material 3 / Cupertino, no WebView. Information architecture follows `docs/architecture/ROUTE_CLASSIFICATION.md`. Boarding lives under the existing portal Boarding area; welfare is a separate restricted route that the dormitory dashboard never links to.

**Copy and microcopy.** Plain language, one idea per message, every error says what happened and what to do next, no blame, no internal codes in the visible text (codes appear only as a support reference). Registered messages for this feature:

| Situation | User-facing copy (English, draft profile) |
|---|---|
| Leave approved, not departed | Leave is approved. The learner has not been recorded as departed. |
| Handover refused | We can't confirm this person may collect the learner. Follow your school's safety procedure. |
| Custody changed | Custody details changed since this request. Review it again before deciding. |
| Bed taken | That bed was just taken. Choose another bed. |
| Stale roll call | Someone submitted this roll call after you opened it. Review both versions. |
| Overdue return | Overdue, not arrived. Follow your school's procedure to confirm where the learner is. |
| Physical procedure notice | This app supports, and does not replace, your physical safeguarding procedure. |
| Online only | You're offline. Nothing was saved. Reconnect and try again. |

**Localisation and RTL readiness.** The draft profile is English-only (OWNER-UX-001); all strings live in message catalogues keyed by id so later locales add translations without code changes; layouts use logical properties (`margin-inline`, `padding-inline`) so right-to-left scripts do not need a redesign; names, dates and numbers use locale-aware formatters with the school timezone; no string concatenation of sentence fragments. No language availability is claimed by this file.

**Responsive and low-bandwidth behaviour.** Lists are cursor-paged at <= 100 rows, roll-call renders only the selected dormitory, text-first with lazy chunks; every submit is single-flight and a lost response shows "not confirmed" with a safe same-intent retry.

**WCAG 2.2 AA checks and how they are tested.**

- Roll-call statuses (including Unmarked) are text plus icon and reachable without gestures; the stale-roster conflict view announces both versions.
- "Overdue, not arrived" and other unknown states are never conveyed by colour alone.
- Keyboard-only walkthrough, visible focus, no focus traps in dialogs, logical tab order, target size >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), contrast >= 4.5:1 text and 3:1 UI, status never by colour alone, labels and error text programmatically associated, live regions for async outcomes; verified by Vitest + Testing Library role/label queries, an axe pass in the existing Playwright accessibility spec pattern (`apps/portal/e2e/accessibility.spec.ts`), and a manual screen-reader pass recorded as profile evidence (BP-GLOBAL-AC-008).

---

## Compliance & Data Governance

**Data classes and minimisation.** Collect only what the operation needs; a field absent from the approved data inventory is not collected (FIRST_SCHOOL_PORTAL_V1 section 5 lists what V1 does not collect).

| Data class | Fields | Lawful basis / consent | Retention and deletion | Subject access / export |
|---|---|---|---|---|
| Minor identity and location | learner id, dormitory, bed, leave window, departure/return times | School safeguarding duty; counsel matrix (LB-08) | Counsel-set; history retained, never cascade-deleted | Through the school as controller |
| Custody / recipient | recipient reference, evidence reference, dispute flag | Custody facts owned by identity-relationships feature; school duty | Per custody feature; minimum evidence retained | Through the school |
| Welfare event | restricted professional note reference | Professional duty; purpose-limited | Counsel/professional retention | Through the school; welfare audience only |
| Audit facts | actor, capability, scope, outcome, reference ids | Legitimate interest / legal duty | Counsel-set audit retention | Authorized audit search |

**Lawful basis and consent.** Set by the legal and data-class matrix of the school's jurisdiction (LB-08, SECURITY_SPEC section 3); no basis, period or deadline is invented here and no real learner or staff data enters any environment, staging included, until the matrix exists. The school is the controller and BrightPath acts on its written instruction.

**Retention and deletion.** Periods are counsel-set planning values; history is retained by design (no cascading deletes of academic, financial, safeguarding or audit history); deletion periods must exceed the longest backup age-out or the procedure must purge backups on request (LB-08-RIGHTS-INCIDENT).

**Subject access, correction, restriction, erasure.** Handled manually through the school as controller in release 1 (BP-RIGHTS-* rows are list B, disabled), performed through an enabled product operation where one exists and otherwise by holding the record restricted; this is a planning assumption until counsel accepts it, not a legal conclusion.

**Cross-border transfer and processors.** Hosting regions and the subprocessor list are chosen once under LB-08-SUBPROCESSORS after counsel's transfer analysis; this feature adds no new processor.

**Audit trail.** Every protected mutation writes a required, redacted audit fact atomically with the effect (BP-AUDIT-WRITE-001); audit search is authorized and scope-limited (BP-AUDIT-SEARCH-001); audit retention is a counsel-set value.

- Minors' physical location and welfare data may carry in-country storage and registration rules; they are part of counsel's showstopper memo (LB-08) before any real data.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every controller and DTO (`@ApiOperation`, `@ApiResponse` for each typed error); `backend/openapi.json` regenerated with `pnpm --filter backend swagger:export`; generated clients refreshed through the pinned scripts; operation entries carry the `catalogue_operation_id` once LB-09 assigns it.
- House-parent guide: roll call, leave, departure, handover, return; what "unmarked" and "overdue" mean.
- Runbooks: learner not accounted for (physical procedure first), disputed recipient, mis-disclosed welfare detail, occupancy reconciliation.
- Admin note: boarding operations are disabled under FIRST_SCHOOL_PORTAL_V1; what enabling them requires (safeguarding policy, custody facts, profile).
- Training material: one-page card on the four distinct facts - reserved, approved, departed, present.
- **Release notes and living references:** release note entry stating the enabled/disabled state under the active release profile (never an availability claim beyond the profile); `docs/architecture/RBAC.md` and the route/operation inventory updated when capabilities or routes change; register cells changed only through the governed rebind.
- **Support routes:** the school administrator contacts the BrightPath operator through the controlled-release support channel defined with OWNER-OPS-001; operator runbooks above are the escalation path; support staff see operation metadata, never protected content.

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature are the department row `BP-DEPT-BOARDING-001` (section 5, L1425) and the family boundary bullet "Boarding: placement, occupancy, roll call, leave approval, departure, handover and return are distinct versioned transitions. Welfare/conduct/health details are not exposed on a general dormitory dashboard." (section 5.2, L1474-1478), reconciled as BP-CAND-0168. Both are NORMATIVE and ACCEPTED; canonical Blueprint admission (`INV-VERIFY-056`) is still pending, so nothing here is canonically approved. Consistent statements elsewhere: section 2.4 (L428-436) and section 4 (L1716-1722) partition boarding from the learner profile; section 12.7 (L2722-2728) gives boarding an independent safeguarding gate and forbids combining sensitive domains into risk labels.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirements in this feature |
|---|---|---|---|---|
| BP-CAND-0168 | Boarding placement, leave and return preserve custody and confidentiality. | BP-SPAN-0268 (BLUEPRINT.md L1425-1427, 5. Candidate Department Outcomes); BP-SPAN-0280 (BLUEPRINT.md L1474-1478, 5.2 Family-specific safety boundaries) | ACCEPTED | `BP-BOARDING-CUSTODY-001`, `BP-BOARDING-DEPART-001`, `BP-BOARDING-HANDOVER-001`, `BP-BOARDING-LEAVE-APPROVE-001`, `BP-BOARDING-OCCUPANCY-001`, `BP-BOARDING-PLACE-001`, `BP-BOARDING-RETURN-001`, `BP-BOARDING-ROLL-CALL-001`, `BP-BOARDING-WELFARE-001` |

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Blueprint 5.2: placement, occupancy, roll call, leave approval, departure, handover and return are distinct versioned transitions. | Live code: `exeat_requests` holds approval, `sign_out_*` and `sign_in_*` on one row; `bed_allocations.status` defaults to `occupied`; `dormitories.current_occupancy` is a stored counter. | Target: separate transition tables with ordering constraints; occupancy derived from observations; placement without an `occupied` default. Legacy routes are release-gated until migrated. | RESOLVED (design); implementation pending D3 |
| 2 | Blueprint section 5: boarding scope needs safeguarding, lawful/inclusive placement, custody/handover, emergency and confidential-welfare policy. | FIRST_SCHOOL_PORTAL_V1 and LB-04: day school, staff-only, no boarding. | The family ships disabled; no policy value is invented here. | RESOLVED (scope) / OPEN: LB-07, LB-08 |
| 3 | CLAUDE.md surface table: "Security guard rounds / Nurse clinic visits" are native; ROUTE_CLASSIFICATION classes `/support/matron` as APP while `/admin/boarding` is a portal route. | FIRST_SCHOOL_PORTAL_V1 is portal-only (D3.6) and the native apps are disabled until their release profile. | Portal pages under `apps/portal/src/pages/boarding` are the only surface this feature specifies; a native house-parent surface is a later-profile decision. | OPEN: OWNER-UX-001 and a native release profile |
| 4 | Blueprint implies a recipient's authority comes from custody/handover policy, not from a contact number. | Live exeat model stores `guardian_contact` and `pickup_person_phone` as free text. | Recipient authority is a verified custody fact; free-text contacts are evidence only and never authority. | RESOLVED (design) |
| 5 | Blueprint 12.7: software does not infer truancy or dangerousness or combine sensitive domains into risk labels. | Return/overdue handling could be implemented as an automatic absence or conduct flag. | Overdue return is shown as an unresolved discrepancy; no conduct, truancy or risk label is generated. | RESOLVED |
| 6 | BP-CAND-0168 is shared by nine requirements, each owning one criterion. | PRODUCT_DEVELOPMENT_PLAN: each phase requires its own evidence and cannot close another phase. | One scenario per AC with its own anchor in every task. | RESOLVED |

---

## Acceptance Criteria (Gherkin)

### US-06.1 — Preserve custody and confidentiality across boarding transitions

#### Scenario: Boarding custody control: approve leave without marking departure/return (`BP-BOARDING-CUSTODY-AC-001`, `BP-BOARDING-CUSTODY-001`)
*   **Given** a boarded learner with a placement, an approved leave request and a dormitory dashboard
*   **When** leave is approved, a handover or return is recorded or replayed, and the dormitory dashboard is read
*   **Then** approving leave marks neither departure nor return
*   **And** handover rechecks authorized recipient, duplicate return reconciles once and dormitory dashboard exposes no welfare/clinical details

---

### US-06.2 — Place a learner in accommodation

#### Scenario: Placement: a generic school role or availability count cannot assign a bed (`BP-BOARDING-PLACE-AC-001`, `BP-BOARDING-PLACE-001`)
*   **Given** a bed with capacity, an eligible learner and a placement reviewer holding the placement capability
*   **When** a reviewed accommodation placement is made, or a generic school role or an availability count is used to try to assign a bed
*   **Then** a generic school role or availability count cannot assign a bed
*   **And** conflicting placements refuse, private welfare data is minimized and prior placement history persists

---

### US-06.3 — Record physical occupancy separately from placement and leave

#### Scenario: Occupancy: a placement or granted leave cannot prove presence/absence (`BP-BOARDING-OCCUPANCY-AC-001`, `BP-BOARDING-OCCUPANCY-001`)
*   **Given** placements, granted leave and a current physical-occupancy record
*   **When** occupancy is recorded, rolled forward or moved, including duplicate and simultaneous attempts
*   **Then** a placement or granted leave cannot prove presence/absence
*   **And** duplicate roll-forward and simultaneous moves conserve bed capacity and expose uncertainty for human reconciliation

---

### US-06.4 — Record deliberate versioned roll call

#### Scenario: Roll call: unmarked learners never default to present or misconduct (`BP-BOARDING-ROLL-CALL-AC-001`, `BP-BOARDING-ROLL-CALL-001`)
*   **Given** an assigned house parent, a versioned dormitory roster and every learner initially unmarked
*   **When** the house parent records roll-call observations, or submits from a stale roster
*   **Then** unmarked learners never default to present or misconduct
*   **And** stale-roster submissions preserve both versions and the app remains supplemental to physical safeguarding procedures

---

### US-06.5 — Approve or reject a leave request

#### Scenario: Leave approval: a parent message or requested departure time cannot grant leave (`BP-BOARDING-LEAVE-APPROVE-AC-001`, `BP-BOARDING-LEAVE-APPROVE-001`)
*   **Given** a leave request, current custody facts and an authorized approver
*   **When** the approver approves or rejects the request, or a parent message or requested time is offered as the grant
*   **Then** a parent message or requested departure time cannot grant leave
*   **And** changed custody or policy requires fresh review, with reasons and appeal/correction retained

---

### US-06.6 — Record a departure as its own custody transition

#### Scenario: Departure: approved leave does not mean the learner departed (`BP-BOARDING-DEPART-AC-001`, `BP-BOARDING-DEPART-001`)
*   **Given** an approved leave and a house parent at the point of departure
*   **When** the house parent records the learner's actual departure, or the departure response is duplicated
*   **Then** approved leave does not mean the learner departed
*   **And** time/recipient evidence, current scope and duplicate-response reconciliation preserve the actual transition

---

### US-06.7 — Hand over custody to a currently authorized recipient

#### Scenario: Handover: a leave approval, guardian label or contact number alone cannot authorize handover (`BP-BOARDING-HANDOVER-AC-001`, `BP-BOARDING-HANDOVER-001`)
*   **Given** a learner leaving custody and a proposed recipient
*   **When** a custody handover is recorded to the recipient
*   **Then** a leave approval, guardian label or contact number alone cannot authorize handover
*   **And** disputed recipient authority triggers the approved human safety procedure and minimum evidence retention

---

### US-06.8 — Record and reconcile a return

#### Scenario: Return: expected return time is not observed arrival (`BP-BOARDING-RETURN-AC-001`, `BP-BOARDING-RETURN-001`)
*   **Given** a learner on leave with an expected return time and a house parent at arrival
*   **When** the learner's return is recorded, replayed or left unrecorded
*   **Then** expected return time is not observed arrival
*   **And** duplicate capture restores occupancy once and unresolved discrepancies remain visible to authorized welfare actors

---

### US-06.9 — Record a confidential welfare support event

#### Scenario: Welfare: a dormitory dashboard cannot reveal health/conduct/counseling detail (`BP-BOARDING-WELFARE-AC-001`, `BP-BOARDING-WELFARE-001`)
*   **Given** a welfare support need and a matron or welfare officer in a purpose-limited professional audience
*   **When** a welfare support event is recorded, or the dormitory dashboard is opened by other staff
*   **Then** a dormitory dashboard cannot reveal health/conduct/counseling detail
*   **And** support recording grants no disciplinary or clinical authority and lawful escalation remains separate

---

---

## Test Coverage Map

One row per `ac_map` entry of every graph task (anchors are mirrored in `features/anchors/BPA-BOARDING.json`). `SPEC-CASE requirement-trace` is the only anchor kind allowed for the D1 specification task. Every D2-D5 anchor names a new test case that proves the whole criterion; the existing specs in the declared files cover legacy behaviour and, at most, fragments of a criterion, so none is reused as an anchor. Test name convention: `describe("<FID> <Dn>")` + `it("<AC id>: <scenario title>")`.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| Boarding custody control: approve leave without marking departure/return | D1 | `BP-BOARDING-CUSTODY-001` | `BP-BOARDING-CUSTODY-AC-001` | `SPEC-CASE requirement-trace` |
| Departure: approved leave does not mean the learner departed | D1 | `BP-BOARDING-DEPART-001` | `BP-BOARDING-DEPART-AC-001` | `SPEC-CASE requirement-trace` |
| Handover: a leave approval, guardian label or contact number alone cannot authorize handover | D1 | `BP-BOARDING-HANDOVER-001` | `BP-BOARDING-HANDOVER-AC-001` | `SPEC-CASE requirement-trace` |
| Leave approval: a parent message or requested departure time cannot grant leave | D1 | `BP-BOARDING-LEAVE-APPROVE-001` | `BP-BOARDING-LEAVE-APPROVE-AC-001` | `SPEC-CASE requirement-trace` |
| Occupancy: a placement or granted leave cannot prove presence/absence | D1 | `BP-BOARDING-OCCUPANCY-001` | `BP-BOARDING-OCCUPANCY-AC-001` | `SPEC-CASE requirement-trace` |
| Placement: a generic school role or availability count cannot assign a bed | D1 | `BP-BOARDING-PLACE-001` | `BP-BOARDING-PLACE-AC-001` | `SPEC-CASE requirement-trace` |
| Return: expected return time is not observed arrival | D1 | `BP-BOARDING-RETURN-001` | `BP-BOARDING-RETURN-AC-001` | `SPEC-CASE requirement-trace` |
| Roll call: unmarked learners never default to present or misconduct | D1 | `BP-BOARDING-ROLL-CALL-001` | `BP-BOARDING-ROLL-CALL-AC-001` | `SPEC-CASE requirement-trace` |
| Welfare: a dormitory dashboard cannot reveal health/conduct/counseling detail | D1 | `BP-BOARDING-WELFARE-001` | `BP-BOARDING-WELFARE-AC-001` | `SPEC-CASE requirement-trace` |
| Boarding custody control: approve leave without marking departure/return | D2 | `BP-BOARDING-CUSTODY-001` | `BP-BOARDING-CUSTODY-AC-001` | `JEST-CASE backend/src/common/graph-boarding-policy-helper.spec.ts::BPA-BOARDING D2 BP-BOARDING-CUSTODY-AC-001: Boarding custody control: approve leave without marking departure/return` |
| Departure: approved leave does not mean the learner departed | D2 | `BP-BOARDING-DEPART-001` | `BP-BOARDING-DEPART-AC-001` | `JEST-CASE backend/src/common/graph-boarding-policy-helper.spec.ts::BPA-BOARDING D2 BP-BOARDING-DEPART-AC-001: Departure: approved leave does not mean the learner departed` |
| Handover: a leave approval, guardian label or contact number alone cannot authorize handover | D2 | `BP-BOARDING-HANDOVER-001` | `BP-BOARDING-HANDOVER-AC-001` | `JEST-CASE backend/src/common/graph-boarding-policy-helper.spec.ts::BPA-BOARDING D2 BP-BOARDING-HANDOVER-AC-001: Handover: a leave approval, guardian label or contact number alone cannot authorize handover` |
| Leave approval: a parent message or requested departure time cannot grant leave | D2 | `BP-BOARDING-LEAVE-APPROVE-001` | `BP-BOARDING-LEAVE-APPROVE-AC-001` | `JEST-CASE backend/src/common/graph-boarding-policy-helper.spec.ts::BPA-BOARDING D2 BP-BOARDING-LEAVE-APPROVE-AC-001: Leave approval: a parent message or requested departure time cannot grant leave` |
| Occupancy: a placement or granted leave cannot prove presence/absence | D2 | `BP-BOARDING-OCCUPANCY-001` | `BP-BOARDING-OCCUPANCY-AC-001` | `JEST-CASE backend/src/common/graph-boarding-policy-helper.spec.ts::BPA-BOARDING D2 BP-BOARDING-OCCUPANCY-AC-001: Occupancy: a placement or granted leave cannot prove presence/absence` |
| Placement: a generic school role or availability count cannot assign a bed | D2 | `BP-BOARDING-PLACE-001` | `BP-BOARDING-PLACE-AC-001` | `JEST-CASE backend/src/common/graph-boarding-policy-helper.spec.ts::BPA-BOARDING D2 BP-BOARDING-PLACE-AC-001: Placement: a generic school role or availability count cannot assign a bed` |
| Return: expected return time is not observed arrival | D2 | `BP-BOARDING-RETURN-001` | `BP-BOARDING-RETURN-AC-001` | `JEST-CASE backend/src/common/graph-boarding-policy-helper.spec.ts::BPA-BOARDING D2 BP-BOARDING-RETURN-AC-001: Return: expected return time is not observed arrival` |
| Roll call: unmarked learners never default to present or misconduct | D2 | `BP-BOARDING-ROLL-CALL-001` | `BP-BOARDING-ROLL-CALL-AC-001` | `JEST-CASE backend/src/common/graph-boarding-policy-helper.spec.ts::BPA-BOARDING D2 BP-BOARDING-ROLL-CALL-AC-001: Roll call: unmarked learners never default to present or misconduct` |
| Welfare: a dormitory dashboard cannot reveal health/conduct/counseling detail | D2 | `BP-BOARDING-WELFARE-001` | `BP-BOARDING-WELFARE-AC-001` | `JEST-CASE backend/src/common/graph-boarding-policy-helper.spec.ts::BPA-BOARDING D2 BP-BOARDING-WELFARE-AC-001: Welfare: a dormitory dashboard cannot reveal health/conduct/counseling detail` |
| Boarding custody control: approve leave without marking departure/return | D3 | `BP-BOARDING-CUSTODY-001` | `BP-BOARDING-CUSTODY-AC-001` | `JEST-CASE backend/src/boarding/boarding-exeat-range.service.spec.ts::BPA-BOARDING D3 BP-BOARDING-CUSTODY-AC-001: Boarding custody control: approve leave without marking departure/return` |
| Departure: approved leave does not mean the learner departed | D3 | `BP-BOARDING-DEPART-001` | `BP-BOARDING-DEPART-AC-001` | `JEST-CASE backend/src/boarding/boarding-exeat-range.service.spec.ts::BPA-BOARDING D3 BP-BOARDING-DEPART-AC-001: Departure: approved leave does not mean the learner departed` |
| Handover: a leave approval, guardian label or contact number alone cannot authorize handover | D3 | `BP-BOARDING-HANDOVER-001` | `BP-BOARDING-HANDOVER-AC-001` | `JEST-CASE backend/src/boarding/boarding-exeat-range.service.spec.ts::BPA-BOARDING D3 BP-BOARDING-HANDOVER-AC-001: Handover: a leave approval, guardian label or contact number alone cannot authorize handover` |
| Leave approval: a parent message or requested departure time cannot grant leave | D3 | `BP-BOARDING-LEAVE-APPROVE-001` | `BP-BOARDING-LEAVE-APPROVE-AC-001` | `JEST-CASE backend/src/boarding/boarding-exeat-range.service.spec.ts::BPA-BOARDING D3 BP-BOARDING-LEAVE-APPROVE-AC-001: Leave approval: a parent message or requested departure time cannot grant leave` |
| Occupancy: a placement or granted leave cannot prove presence/absence | D3 | `BP-BOARDING-OCCUPANCY-001` | `BP-BOARDING-OCCUPANCY-AC-001` | `JEST-CASE backend/src/boarding/boarding.service.spec.ts::BPA-BOARDING D3 BP-BOARDING-OCCUPANCY-AC-001: Occupancy: a placement or granted leave cannot prove presence/absence` |
| Placement: a generic school role or availability count cannot assign a bed | D3 | `BP-BOARDING-PLACE-001` | `BP-BOARDING-PLACE-AC-001` | `JEST-CASE backend/src/boarding/boarding-allocations.service.spec.ts::BPA-BOARDING D3 BP-BOARDING-PLACE-AC-001: Placement: a generic school role or availability count cannot assign a bed` |
| Return: expected return time is not observed arrival | D3 | `BP-BOARDING-RETURN-001` | `BP-BOARDING-RETURN-AC-001` | `JEST-CASE backend/src/boarding/boarding.service.spec.ts::BPA-BOARDING D3 BP-BOARDING-RETURN-AC-001: Return: expected return time is not observed arrival` |
| Roll call: unmarked learners never default to present or misconduct | D3 | `BP-BOARDING-ROLL-CALL-001` | `BP-BOARDING-ROLL-CALL-AC-001` | `JEST-CASE backend/src/boarding/boarding-warden.service.spec.ts::BPA-BOARDING D3 BP-BOARDING-ROLL-CALL-AC-001: Roll call: unmarked learners never default to present or misconduct` |
| Welfare: a dormitory dashboard cannot reveal health/conduct/counseling detail | D3 | `BP-BOARDING-WELFARE-001` | `BP-BOARDING-WELFARE-AC-001` | `JEST-CASE backend/src/boarding/boarding-matron-authorization.spec.ts::BPA-BOARDING D3 BP-BOARDING-WELFARE-AC-001: Welfare: a dormitory dashboard cannot reveal health/conduct/counseling detail` |
| Boarding custody control: approve leave without marking departure/return | D4 | `BP-BOARDING-CUSTODY-001` | `BP-BOARDING-CUSTODY-AC-001` | `VITEST-CASE apps/portal/src/pages/boarding/BoardingCustodyRows.test.tsx::BPA-BOARDING D4 BP-BOARDING-CUSTODY-AC-001: Boarding custody control: approve leave without marking departure/return` |
| Departure: approved leave does not mean the learner departed | D4 | `BP-BOARDING-DEPART-001` | `BP-BOARDING-DEPART-AC-001` | `JEST-CASE backend/src/boarding/boarding-exeat-mess.controller.spec.ts::BPA-BOARDING D4 BP-BOARDING-DEPART-AC-001: Departure: approved leave does not mean the learner departed` |
| Handover: a leave approval, guardian label or contact number alone cannot authorize handover | D4 | `BP-BOARDING-HANDOVER-001` | `BP-BOARDING-HANDOVER-AC-001` | `JEST-CASE backend/src/boarding/boarding-exeat-mess.controller.spec.ts::BPA-BOARDING D4 BP-BOARDING-HANDOVER-AC-001: Handover: a leave approval, guardian label or contact number alone cannot authorize handover` |
| Leave approval: a parent message or requested departure time cannot grant leave | D4 | `BP-BOARDING-LEAVE-APPROVE-001` | `BP-BOARDING-LEAVE-APPROVE-AC-001` | `JEST-CASE backend/src/boarding/boarding-exeat-mess.controller.spec.ts::BPA-BOARDING D4 BP-BOARDING-LEAVE-APPROVE-AC-001: Leave approval: a parent message or requested departure time cannot grant leave` |
| Occupancy: a placement or granted leave cannot prove presence/absence | D4 | `BP-BOARDING-OCCUPANCY-001` | `BP-BOARDING-OCCUPANCY-AC-001` | `VITEST-CASE apps/portal/src/pages/boarding/BoardingCustodyRows.test.tsx::BPA-BOARDING D4 BP-BOARDING-OCCUPANCY-AC-001: Occupancy: a placement or granted leave cannot prove presence/absence` |
| Placement: a generic school role or availability count cannot assign a bed | D4 | `BP-BOARDING-PLACE-001` | `BP-BOARDING-PLACE-AC-001` | `VITEST-CASE apps/portal/src/pages/boarding/BoardingCustodyRows.test.tsx::BPA-BOARDING D4 BP-BOARDING-PLACE-AC-001: Placement: a generic school role or availability count cannot assign a bed` |
| Return: expected return time is not observed arrival | D4 | `BP-BOARDING-RETURN-001` | `BP-BOARDING-RETURN-AC-001` | `VITEST-CASE apps/portal/src/pages/boarding/BoardingCustodyRows.test.tsx::BPA-BOARDING D4 BP-BOARDING-RETURN-AC-001: Return: expected return time is not observed arrival` |
| Roll call: unmarked learners never default to present or misconduct | D4 | `BP-BOARDING-ROLL-CALL-001` | `BP-BOARDING-ROLL-CALL-AC-001` | `VITEST-CASE apps/portal/src/pages/boarding/BoardingCustodyRows.test.tsx::BPA-BOARDING D4 BP-BOARDING-ROLL-CALL-AC-001: Roll call: unmarked learners never default to present or misconduct` |
| Welfare: a dormitory dashboard cannot reveal health/conduct/counseling detail | D4 | `BP-BOARDING-WELFARE-001` | `BP-BOARDING-WELFARE-AC-001` | `VITEST-CASE apps/portal/src/pages/boarding/BoardingDashboard.test.tsx::BPA-BOARDING D4 BP-BOARDING-WELFARE-AC-001: Welfare: a dormitory dashboard cannot reveal health/conduct/counseling detail` |
| Boarding custody control: approve leave without marking departure/return | D5 | `BP-BOARDING-CUSTODY-001` | `BP-BOARDING-CUSTODY-AC-001` | `JEST-CASE backend/src/common/graph-boarding-acceptance.spec.ts::BPA-BOARDING D5 BP-BOARDING-CUSTODY-AC-001: Boarding custody control: approve leave without marking departure/return` |
| Departure: approved leave does not mean the learner departed | D5 | `BP-BOARDING-DEPART-001` | `BP-BOARDING-DEPART-AC-001` | `JEST-CASE backend/src/common/graph-boarding-acceptance.spec.ts::BPA-BOARDING D5 BP-BOARDING-DEPART-AC-001: Departure: approved leave does not mean the learner departed` |
| Handover: a leave approval, guardian label or contact number alone cannot authorize handover | D5 | `BP-BOARDING-HANDOVER-001` | `BP-BOARDING-HANDOVER-AC-001` | `JEST-CASE backend/src/common/graph-boarding-acceptance.spec.ts::BPA-BOARDING D5 BP-BOARDING-HANDOVER-AC-001: Handover: a leave approval, guardian label or contact number alone cannot authorize handover` |
| Leave approval: a parent message or requested departure time cannot grant leave | D5 | `BP-BOARDING-LEAVE-APPROVE-001` | `BP-BOARDING-LEAVE-APPROVE-AC-001` | `JEST-CASE backend/src/common/graph-boarding-acceptance.spec.ts::BPA-BOARDING D5 BP-BOARDING-LEAVE-APPROVE-AC-001: Leave approval: a parent message or requested departure time cannot grant leave` |
| Occupancy: a placement or granted leave cannot prove presence/absence | D5 | `BP-BOARDING-OCCUPANCY-001` | `BP-BOARDING-OCCUPANCY-AC-001` | `JEST-CASE backend/src/common/graph-boarding-acceptance.spec.ts::BPA-BOARDING D5 BP-BOARDING-OCCUPANCY-AC-001: Occupancy: a placement or granted leave cannot prove presence/absence` |
| Placement: a generic school role or availability count cannot assign a bed | D5 | `BP-BOARDING-PLACE-001` | `BP-BOARDING-PLACE-AC-001` | `JEST-CASE backend/src/common/graph-boarding-acceptance.spec.ts::BPA-BOARDING D5 BP-BOARDING-PLACE-AC-001: Placement: a generic school role or availability count cannot assign a bed` |
| Return: expected return time is not observed arrival | D5 | `BP-BOARDING-RETURN-001` | `BP-BOARDING-RETURN-AC-001` | `JEST-CASE backend/src/common/graph-boarding-acceptance.spec.ts::BPA-BOARDING D5 BP-BOARDING-RETURN-AC-001: Return: expected return time is not observed arrival` |
| Roll call: unmarked learners never default to present or misconduct | D5 | `BP-BOARDING-ROLL-CALL-001` | `BP-BOARDING-ROLL-CALL-AC-001` | `JEST-CASE backend/src/common/graph-boarding-acceptance.spec.ts::BPA-BOARDING D5 BP-BOARDING-ROLL-CALL-AC-001: Roll call: unmarked learners never default to present or misconduct` |
| Welfare: a dormitory dashboard cannot reveal health/conduct/counseling detail | D5 | `BP-BOARDING-WELFARE-001` | `BP-BOARDING-WELFARE-AC-001` | `JEST-CASE backend/src/common/graph-boarding-acceptance.spec.ts::BPA-BOARDING D5 BP-BOARDING-WELFARE-AC-001: Welfare: a dormitory dashboard cannot reveal health/conduct/counseling detail` |

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 06 from @features/feature-06-boarding.md on branch `feature/06-boarding` for graph feature BPA-BOARDING.

Follow the graph task order: D2 (non-activating policy-input and target-contract boundary in backend/src/common/graph-boarding-policy-helper.ts) -> D3 (backend primitives under backend/src/boarding, migrations, DTOs, regenerate backend/openapi.json and the client projections through the pinned scripts) -> D4 (joined journey: portal pages apps/portal/src/pages/boarding) -> D5 (acceptance in backend/src/common/graph-boarding-acceptance.spec.ts).
Create every test named in the Test Coverage Map with the exact fullName `<FID> <Dn> <AC id>: <scenario title>` (describe `<FID> <Dn>`, it `<AC id>: <scenario title>`). Run the canonical backend verification (docker-verify) and the portal Vitest suite before finishing.
Every query predicates tenant_id and the school leaf organization_id; no role label grants a boarding operation; capacity and ordering are enforced by the database; departure, handover and return re-read custody at commit; unknown physical state is never rendered as a fact.
Do not enable any operation in a release profile and do not invent safeguarding, custody, retention or legal policy values (LB-07, LB-08).
Do not implement behaviour not in this spec. Update living references and the graph completion record in the same change.
```

**Reference updates for this feature:** `docs/architecture/RBAC.md` (boarding capabilities), `docs/architecture/ROUTE_CLASSIFICATION.md` (only if surface classification changes through OWNER-UX-001).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-BOARDING.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-BOARDING`: `backend/src/boarding/boarding.helper.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (D1 trace; D2-D5 Jest/Vitest)
- [ ] migrations applied and reversible; `backend/openapi.json` and generated projections regenerated and freshness checks green
- [ ] isolation / authorization negative tests pass: second tenant, sibling leaf, role-label-only actor, non-welfare staff on the dashboard, revoked capability
- [ ] mutation proof: wire leave approval to set departure, drop the bed-uniqueness constraint, drop the custody re-read on handover, add a welfare field to the dashboard DTO; each makes its anchor fail and is restored
- [ ] `bash scripts/ci-local-gates.sh` green (god-file caps, tsc, semgrep ratchet, OpenAPI freshness [25]-[27], DTO bounds [42]/[46]/[54]) and the canonical backend receipt `check` current for the exact tree
- [ ] every reconciliation, appeal/correction and read operation in API Requirements implemented with its denial and pagination tests; every `BP-GLOBAL-AC` A cell has evidence
- [ ] UX states (loading, empty, error, denied, conflict, unknown-not-fact, online-only) and WCAG 2.2 AA verified; no welfare field renders on the dormitory dashboard
- [ ] audit facts atomic with every mutation; logs and telemetry carry no welfare content or recipient numbers
- [ ] docs and living reference updated; graph product completion recorded; release-profile status updated (still disabled for FIRST_SCHOOL_PORTAL_V1)

---

## Out of Scope

- Mess, catering, meal plans, kitchen inventory and mess-bill payment state (legacy boarding sub-modules; finance side in BPA-FINANCE-COLLECTION). The one exception is FR-014: where the catering dietary view takes its data from.
- University hostels and semester hostel allocation (`hostel_allocations`, tertiary registration; graph features BPB-TERTIARY-REGISTRATION and related).
- School transport and boarding/alighting on routes (graph feature BPA-TRANSPORT).
- Clinical care of boarders (feature-07-clinical) and counselling referrals (graph feature BPA-COUNSELING); this feature only guarantees their detail never appears on the dormitory dashboard.
- Guardian identity, custody and consent collection (BPA-IDENTITY-RELATIONSHIPS).
- Guardian notification and emergency broadcast on leave, departure or missing learner (BPA-COMMUNICATION-MODERATION; Blueprint section 10.6).
- Disciplinary or conduct workflow (graph feature BPB-CONDUCT-DUE-PROCESS); overdue return never becomes a conduct label here.
- Native house-parent surface and native offline queues; any country-, institution- or language-availability claim.

---

## Release Status

| Requirement | Register profile | FIRST_SCHOOL_PORTAL_V1 status |
|---|---|---|
| `BP-BOARDING-CUSTODY-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-BOARDING-DEPART-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-BOARDING-HANDOVER-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-BOARDING-LEAVE-APPROVE-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-BOARDING-OCCUPANCY-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-BOARDING-PLACE-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-BOARDING-RETURN-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-BOARDING-ROLL-CALL-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-BOARDING-WELFARE-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |

FIRST_SCHOOL_PORTAL_V1 (draft, unapproved) enables none of these rows: all nine are full-scope proposal rows and the planning default school has no boarding. Rows waiting on owner decisions: the school's safeguarding, placement, custody/handover and welfare policy (LB-07), the legal matrix for minors' location and welfare data (LB-08) and the native surface decision (OWNER-UX-001). Post-launch: all nine rows, with custody and communication prerequisites, in a later profile for a boarding school. Until then the routes, navigation and jobs are absent or denied at the server, including the legacy `/boarding/**` routes.

**Activation blockers from the register (generated).** 9 of the 9 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The three parts below answer it; where the honest answer is "not in this release profile", that is stated rather than implied.

### 1. Specification integrity

What objective evidence shows this file is the correct, current, complete-enough expression of the approved outcome:

| Claim | Objective evidence |
|---|---|
| Requirement and AC text | 9 requirements and 9 acceptance-criterion rows copied from `PRODUCT_SPEC.md` by id (FR list, Gherkin and Test Coverage Map cite every id); their `APPROVED_REQUIREMENT` label is a preparer's label, not approval (independent review of the Blueprint reconciliation is still null, `INV-VERIFY-056`). |
| Blueprint basis | 2 NORMATIVE spans in 1 ACCEPTED candidates of `BLUEPRINT_RECONCILIATION.json`, listed with line ranges in Blueprint Reconciliation; contradictions are resolved or OPEN with a decision id. |
| Owner position | LB-04 planning default is a day school with no boarding; FIRST_SCHOOL_PORTAL_V1 lists none of the nine rows; LB-08 requires counsel's matrix before any real data; PRODUCT_SPEC scenario BP-CAND-0168 is the criterion source. |
| Observed code reality | `exeat_requests`, `bed_allocations`, `dormitories`, `boarding-exeat.service.ts` and `boarding-welfare.access.ts` were read in the live repo: approval, sign-out and sign-in share one row, placement defaults to `occupied`, occupancy is a stored counter, recipients are free text, `TEACHER` may record returns. |
| Constraints | ADR-006, ADR-007, Blueprint 2.4/4/5.2/12.7, INV-TENANCY-001, INV-AUTHZ-001/025, INV-CONC-001/002/008, INV-TRUTH-015, INV-SEC-005. |

What would prove this specification wrong (falsifiers - any one returns the work to the earliest affected phase before code or tests are made green against it):

- A boarding school's written safeguarding practice requires an operation the nine rows cannot express (for example departure and handover as one gate scan by a security officer).
- Counsel states minors' location/welfare data may not be held in the chosen hosting region (LB-08 showstopper).
- Observed practice shows house parents cannot work without offline roll call and handover (would require an allowlisted native offline operation record; handover must remain online-only).
- The independent Blueprint review re-classifies BP-CAND-0168 or finds welfare must be part of the counselling family rather than boarding.
- A guardian-facing profile requires leave requests by guardians to carry authority (would change the "parent message cannot grant leave" scenario).

### 2. Implementation conformance

Requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control, per reconciled candidate (the per-AC chain with executable anchors is the Test Coverage Map):

| Candidate | Requirements (acceptance criteria) | Decision | Implementation boundary and independent evidence | Production signal (detect) | Recovery control (reverse) |
|---|---|---|---|---|---|
| `BP-CAND-0168` | `BP-BOARDING-CUSTODY-001` (1 AC); `BP-BOARDING-DEPART-001` (1 AC); `BP-BOARDING-HANDOVER-001` (1 AC); `BP-BOARDING-LEAVE-APPROVE-001` (1 AC); `BP-BOARDING-OCCUPANCY-001` (1 AC); `BP-BOARDING-PLACE-001` (1 AC); `BP-BOARDING-RETURN-001` (1 AC); `BP-BOARDING-ROLL-CALL-001` (1 AC); `BP-BOARDING-WELFARE-001` (1 AC) | `DECISION-d6e3eae6dbd403fb0478` | `PRODUCT-D3-BPA-BOARDING`; D5 `backend/src/common/graph-boarding-acceptance.spec.ts` | occupancy/custody mismatch. | Reconcile exact handover and use safeguarding/manual roll call. |

**Detect, contain, reverse.** Detect: the production signals above plus the feature's observability alerts. Contain: the release profile (boarding operations and the legacy `/boarding/**` routes absent or denied at the server), the per-operation profile entry as kill switch, capability revocation and the physical safeguarding procedure that remains authoritative. Reverse: the recovery controls above; every mutation is reversible by a reasoned forward version or by the profile gate, never by deleting history.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | D2-D5 code merged on `feature/06-boarding` with every anchor of the Test Coverage Map present (verification may still be open). |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: canonical backend verification receipt current (`check`), portal/Dart suites where an anchor exists, OpenAPI and generated-client freshness, isolation and authorization negative tests, mutation proofs recorded. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H are valid for the whole contract (graph-level state; this file cannot declare it). |
| RELEASE-READY | The exact artifact, migrations (leaf backfill, transition tables, welfare grant, derived occupancy), configuration, recovery runbooks (learner not accounted for, disputed recipient, mis-disclosed welfare detail), security review of the custody paths and operational alerts are ready; for FIRST_SCHOOL_PORTAL_V1 this means the operations are proved absent/denied. |
| PRODUCTION-COMPLETE | Not claimed for FIRST_SCHOOL_PORTAL_V1: the family is disabled there, so its production-complete obligation is "disabled and contained" (no reachable boarding success path, no welfare field on any dashboard, through the observation window). Full PRODUCTION-COMPLETE needs a later profile for a boarding school, a deployed artifact, healthy critical journeys and SLO signals through its observation window, and owned follow-ups. |
| FIXED-NOT-LIVE | Repository work verified but a declared owner action remains: school safeguarding/placement/handover policy (LB-07), legal matrix for minors' location and welfare data (LB-08), the profile entry and the native surface decision. Never reported as deployed or closed. |

**Critical journeys and SLO signals.** Critical journeys when enabled: place a learner; roll call; request and decide leave; record departure; hand over; record return; record a welfare event. Signals: welfare-field-in-dashboard count (must be zero), occupied beds above capacity (must be zero), handover without custody-read span (must be zero), overdue-return and open-discrepancy gauges, audit-write failure rate, p95 latency of transitions.

**Owned follow-ups (nothing here may stay FIXED-NOT-LIVE without a named owner action):**

- School principal and safeguarding lead: placement, leave, custody/handover and welfare policy (LB-07) - due before any profile enabling the family.
- Counsel: lawful basis and retention for minors' location and welfare data, in-country rules (LB-08).
- Owner: decide the surface for house parents (portal now, native later) with OWNER-UX-001.
- Engineering: gate the legacy `/boarding/**` routes, replace role arrays with capabilities and migrate `exeat_requests` before any real boarding data.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---
