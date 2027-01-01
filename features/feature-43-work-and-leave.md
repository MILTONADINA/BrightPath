# Feature: Staff Work, Time and Leave

**Feature ID:** 43
**BrightPath feature:** BPA-WORK-AND-LEAVE
**Branch pattern:** `feature/43-work-and-leave`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Staff employment terms, planned schedules, observed time, timesheets, leave and performance are separate, versioned records, none of which can silently become absence, misconduct, pay or an adverse decision, and the optional capture channels (manual, QR, card, location, biometric) each need their own admission with biometrics and location off by default.
**Graph tasks:** PRODUCT-D1-BPA-WORK-AND-LEAVE (spec) · PRODUCT-D2..D5-BPA-WORK-AND-LEAVE (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): BPA-EMPLOYMENT-RELATIONSHIPS (employment relationship, effective-dated versions, school assignment); BPA-EMPLOYMENT-PROTECTED-DECISIONS (hiring, discipline, termination, protected decisions that performance and time data must not trigger); BPA-PAYROLL (payroll cohorts that consume approved inputs); BPA-RECRUITMENT; BPA-PRINCIPAL-CAPABILITIES and BPA-IDENTITY-RELATIONSHIPS (capabilities and person/principal binding); BPA-TENANT-ISOLATION; BPB-API-FILE-ISSUANCE for any leave evidence file (files are disabled in release 1).
**Related:** PRODUCT_SPEC requirements BP-EMPLOYMENT-CHANGE-001, -WORK-SCHEDULE-001, -TIME-EVIDENCE-001, -CLOCK-MANUAL-001, -CLOCK-QR-001, -CLOCK-CARD-001, -CLOCK-LOCATION-001, -CLOCK-BIOMETRIC-001, -TIMESHEET-APPROVE-001, -LEAVE-001, -PERFORMANCE-001 and BP-PAYROLL-TIME-INPUT-001 (BLUEPRINT.md sections 8.1 and 8.3; candidates BP-CAND-0219, 0229, 0230, 0231, 0232); ADR-005, ADR-006, ADR-007; BP-UX-WORKFLOW-SURFACE-001 (HR prototypes cannot be enabled by navigation or role); owner decisions LB-04, LB-05, OWNER-FILE-001, LB-08; release profile FIRST_SCHOOL_PORTAL_V1 (data classes: HR records not collected; no HR/leave row in list A).

---

## User Stories

### US-43.1: Employment changes are effective-dated versions with notice
**As a** school administrator changing a staff member's terms  
**I want to** schedule, location, compensation and benefits changes to create a new effective version that rejects a stale base and binds the required employee notice or acceptance to the exact version  
**So that** prior terms persist and a concurrent edit can never silently overwrite them

**Priority:** P2  
**Independent test:** Edit terms while another edit is pending: the second save is rejected on the stale base; the prior version is still readable; notice references the exact new version.  
**Acceptance scenarios:** see ### US-43.1 under Acceptance Criteria

### US-43.2: A schedule is planned work, not time evidence
**As a** head of department publishing a schedule  
**I want to** a versioned work schedule that is never treated as a clock event, approved timesheet, leave decision or payroll input  
**So that** schedule changes preserve the prior effective schedule and the employee notice obligations

**Priority:** P2  
**Independent test:** Publish a schedule change: the prior schedule remains effective for its dates; no timesheet or payroll record is created.  
**Acceptance scenarios:** see ### US-43.2 under Acceptance Criteria

### US-43.3: Missing time evidence is not absence or misconduct
**As a** staff member whose clock capture failed  
**I want to** a missing or failed clock event to remain unresolved time evidence, with manual entries recording their source, time uncertainty and correction history  
**So that** no one is marked absent or accused because a device or capture failed

**Priority:** P1  
**Independent test:** Fail a capture: the day shows "time evidence unresolved", not "absent"; a manual entry shows its source and uncertainty.  
**Acceptance scenarios:** see ### US-43.3 under Acceptance Criteria

### US-43.4: QR and card capture cannot be replayed or reassigned
**As a** security-conscious administrator enabling QR or card capture  
**I want to** QR and card events to bind the current person and device or card, reject copied, replayed, reassigned or duplicated credentials, and treat capture failure as an observation gap  
**So that** one person cannot clock another and presence is not pay

**Priority:** P3  
**Independent test:** Replay a copied QR: no trusted clock event is created; clock with a card reassigned to another employee: refused.  
**Acceptance scenarios:** see ### US-43.4 under Acceptance Criteria

### US-43.5: Location and biometric monitoring are off unless separately justified
**As a** privacy officer  
**I want to** location and biometric capture to default off and to require a separate necessity, privacy, alternatives and impact approval with an accessible alternative, and for ordinary attendance or device access never to enrol or collect them  
**So that** no staff member is monitored by default and a denied or missing reading never implies absence or an adverse outcome

**Priority:** P1  
**Independent test:** Enable ordinary attendance: no location is requested; attempt biometric enrolment through ordinary device access: refused.  
**Acceptance scenarios:** see ### US-43.5 under Acceptance Criteria

### US-43.6: Timesheets are approved by a human, not derived
**As a** approving manager  
**I want to** clock events and schedule totals never to self-approve a timesheet, and disputed entries, leave overlaps and stale versions to need explicit review that preserves the original observations  
**So that** approved time reflects a human decision with history

**Priority:** P2  
**Independent test:** Submit a timesheet with a disputed entry and a leave overlap: it cannot be auto-approved; approval creates a new version and keeps the observations.  
**Acceptance scenarios:** see ### US-43.6 under Acceptance Criteria

### US-43.7: Leave decisions keep one state, one balance and confidentiality
**As a** staff member and approving manager  
**I want to** racing requests, cancellations and partial approvals at the payroll cutoff to leave one effective leave state and exact balance, with health or bereavement evidence hidden from ordinary managers and payroll, and a manual emergency procedure surviving outages  
**So that** leave is fair, accurate and private

**Priority:** P1  
**Independent test:** Race two requests against one remaining day: exactly one is approved; the manager view shows leave type category, not the medical note; during an outage the manual procedure is documented.  
**Acceptance scenarios:** see ### US-43.7 under Acceptance Criteria

### US-43.8: Performance records are reasoned, visible and cannot decide pay or discipline
**As a** staff member being assessed  
**I want to** an assessment to use published job-related criteria and permitted evidence, to let me inspect the allowed evidence, respond and appeal, and never to commit a pay, promotion, discipline or termination effect on its own  
**So that** a rating, absence, health datum or opaque model cannot decide my employment

**Priority:** P2  
**Independent test:** Record an assessment: the employee can see permitted evidence and respond; no pay or discipline record changes; a concurrent correction returns a reviewable conflict.  
**Acceptance scenarios:** see ### US-43.8 under Acceptance Criteria

### US-43.9: Only approved, versioned time enters a payroll cohort
**As a** payroll preparer  
**I want to** unapproved clock data never to change pay, conflicting schedule, timesheet or leave versions to be rejected, and later corrections to be attributable payroll adjustments  
**So that** payroll is reproducible from approved inputs

**Priority:** P2  
**Independent test:** Submit a payroll time input from unapproved clock data: rejected; conflicting versions: rejected; a later correction creates an adjustment record.  
**Acceptance scenarios:** see ### US-43.9 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-EMPLOYMENT-CHANGE-001): Schedule, work location, compensation and benefits MUST be effective-dated versions, never overwritten fields. A change MUST use compare-and-swap on the base version, name the authorized actors, reason and prior version, link the required employee notice or acceptance to the exact new version, and provide a correction path; no in-place history rewrite and no unapproved probation default. *Verified by:* BP-EMPLOYMENT-CHANGE-AC-001.
- **FR-002** (BP-EMPLOYMENT-CHANGE-001): Each employment relationship MUST be tenant and leaf-school scoped with minimum approved contract evidence; cross-school references and stale or overlapping effective versions MUST be rejected. Hiring or employment status MUST NOT create system access, and access revocation is a separate durable security transition (BP-GRANT-REVOKE-001 and BP-SESSION-REVOKE-001). *Verified by:* BP-EMPLOYMENT-CHANGE-AC-001.
- **FR-003** (BP-EMPLOYMENT-WORK-SCHEDULE-001): A work schedule MUST be a versioned plan under the effective employment and calendar policy and MUST NOT be a clock event, approved timesheet, leave decision or payroll input. A schedule change MUST preserve the prior effective schedule and the employee notice obligations. *Verified by:* BP-EMPLOYMENT-WORK-SCHEDULE-AC-001.
- **FR-004** (BP-EMPLOYMENT-TIME-EVIDENCE-001): Time records MUST distinguish scheduled work, observed capture event, approved timesheet, leave and payroll input. A missing or failed clock event MUST leave unresolved time evidence rather than absence, and MUST NOT by itself establish misconduct; biometric and location capture MUST remain disabled without a separate impact assessment and an accessible alternative. *Verified by:* BP-EMPLOYMENT-TIME-EVIDENCE-AC-001.
- **FR-005** (BP-EMPLOYMENT-CLOCK-MANUAL-001): Manual time entry is its own admitted capability: an entry MUST record who entered it, the source and the time uncertainty, retain correction history, and a missing or disputed observation MUST NOT automatically establish absence or misconduct. *Verified by:* BP-EMPLOYMENT-CLOCK-MANUAL-AC-001.
- **FR-006** (BP-EMPLOYMENT-CLOCK-QR-001): QR capture is its own admitted capability bound to the approved device and identity contract: a copied or replayed QR, a wrong device or a wrong person binding MUST NOT create a trusted clock event, and a capture failure MUST remain an observation gap, not misconduct proof. *Verified by:* BP-EMPLOYMENT-CLOCK-QR-AC-001.
- **FR-007** (BP-EMPLOYMENT-CLOCK-CARD-001): Card capture is its own admitted capability: a card event MUST bind the current person-to-card assignment and handle replay; a reassigned or duplicated card MUST NOT clock another employee; card presence MUST NOT be an approved timesheet or payroll amount and disputed identity MUST remain reviewable. *Verified by:* BP-EMPLOYMENT-CLOCK-CARD-AC-001.
- **FR-008** (BP-EMPLOYMENT-CLOCK-LOCATION-001): Work-location evidence MUST default off and be collected only after necessity, labour/privacy, alternatives and retention approvals; enabling ordinary attendance MUST NOT collect location, and denied or missing location MUST NOT infer absence or an adverse employment outcome. *Verified by:* BP-EMPLOYMENT-CLOCK-LOCATION-AC-001.
- **FR-009** (BP-EMPLOYMENT-CLOCK-BIOMETRIC-001): Biometric-origin capture MUST default off and require the separately accepted impact, custody and alternatives contract; ordinary identity or device access MUST NOT enrol biometrics, raw templates MUST stay outside general staff records, and a failed capture MUST NOT establish misconduct. *Verified by:* BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001.
- **FR-010** (BP-EMPLOYMENT-TIMESHEET-APPROVE-001): A timesheet MUST be a versioned record approved or corrected by current configured human authority. Clock events and schedule totals MUST NOT self-approve; disputed entries, leave overlaps and stale versions MUST require explicit review; the original observations MUST be preserved. *Verified by:* BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001.
- **FR-011** (BP-EMPLOYMENT-LEAVE-001): Leave types, accruals, eligibility, evidence, pay effect, notice and approval MUST come from the effective labour/contract profile (no universal defaults); a configured rule MAY prepare a factual calculation but an authorized actor decides exceptions and disputes with reasons and appeal. *Verified by:* BP-EMPLOYMENT-LEAVE-AC-001.
- **FR-012** (BP-EMPLOYMENT-LEAVE-001): Concurrent requests, cancellation, partial approval, balance or policy change, handover and payroll cutoff MUST reconcile to one effective leave state and an exact balance. Health, pregnancy, disability, family and bereavement evidence MUST be minimum-necessary and hidden from ordinary managers and payroll views, and a denial or system outage MUST NOT erase the manual emergency leave procedure. *Verified by:* BP-EMPLOYMENT-LEAVE-AC-001.
- **FR-013** (BP-EMPLOYMENT-PERFORMANCE-001): A performance or development assessment MUST be one versioned record under published job-related criteria, permitted source versions and current purpose-limited human authority, independent of any employment or compensation decision. A rating (including a student or guardian rating), absence, health datum, protected trait or opaque analytic MUST NOT automatically change pay, discipline, promotion or employment, and a performance plan is support evidence, not a predetermined adverse outcome. *Verified by:* BP-EMPLOYMENT-PERFORMANCE-AC-001, BP-EMPLOYMENT-PERFORMANCE-AC-002.
- **FR-014** (BP-EMPLOYMENT-PERFORMANCE-001): The employee MUST be able to inspect the permitted evidence, submit a retained response or accommodation request, and appeal a reasoned, conflict-checked assessment. Wrong employee, school or purpose, conflicts, stale criteria or evidence and concurrent corrections MUST refuse or return an explicit reviewable conflict; replay MUST preserve one assessment and a correction MUST link prior versions; pay, promotion, discipline and termination effects require their separate admitted human decisions. *Verified by:* BP-EMPLOYMENT-PERFORMANCE-AC-001, BP-EMPLOYMENT-PERFORMANCE-AC-002.
- **FR-015** (BP-PAYROLL-TIME-INPUT-001): Payroll time input MUST admit only a versioned approved work or leave input into a frozen payroll cohort under the exact calculation policy: unapproved clock data MUST NOT directly change pay, conflicting schedule, timesheet or leave versions MUST be rejected, and later corrections MUST be attributable payroll adjustments. *Verified by:* BP-PAYROLL-TIME-INPUT-AC-001.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-EMPLOYMENT-CHANGE-001`, `BP-EMPLOYMENT-CLOCK-BIOMETRIC-001`, `BP-EMPLOYMENT-CLOCK-CARD-001`, `BP-EMPLOYMENT-CLOCK-LOCATION-001`, `BP-EMPLOYMENT-CLOCK-MANUAL-001`, `BP-EMPLOYMENT-CLOCK-QR-001`, `BP-EMPLOYMENT-LEAVE-001`, `BP-EMPLOYMENT-PERFORMANCE-001`, `BP-EMPLOYMENT-TIMESHEET-APPROVE-001`, `BP-EMPLOYMENT-WORK-SCHEDULE-001`, `BP-PAYROLL-TIME-INPUT-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-EMPLOYMENT-TIME-EVIDENCE-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- HR, time and leave are not in FIRST_SCHOOL_PORTAL_V1: the data-class table lists HR records as not collected, and BP-UX-WORKFLOW-SURFACE-AC-001 bars enabling HR prototypes by navigation or generic role; staff exit in V1 is grant revocation plus session revocation, not an HR operation. This feature is specification plus gated implementation with no reachable production success path.
- BLUEPRINT.md chapter 8 keeps BP-HR-001 (recruitment/employment) and BP-PAYROLL-001 as nonterminal, separately activatable candidates requiring a country-specific labour/privacy authority, accepted architecture, threat model and executable acceptance before any activation.
- Leave types, accruals, eligibility, notice, probation, retirement and benefits are employer/jurisdiction/contract values supplied by the school and counsel (LB-08); BrightPath provides no legal, tax, employment or medical judgment.
- Payroll itself (cohorts, calculation, bank export, payslips) belongs to BPA-PAYROLL; this feature defines only the approved time and leave inputs it may consume.
- Uploaded evidence (medical notes, contracts) needs the backend-issued one-purpose file capability, which is disabled in release 1 (OWNER-FILE-001); until then evidence is a typed reference or a paper record.
- Biometric and location capture, QR and card capture require device and identity contracts that do not exist; each is an independent capability defaulting off.

## Edge Cases

- Two edits to employment terms overlap with effective dates: the second is rejected; neither silently wins; a correction creates a linked version.
- A schedule change lands inside a pay period that already has an approved timesheet: the approved timesheet stays; the change takes effect on its effective date and employee notice is recorded.
- A staff member forgets to clock out: the entry is an observation gap; a manual entry with uncertainty is allowed under its capability; no automatic absence.
- Device clock skew on a QR scan: the authoritative server time is used with the device skew recorded; ambiguous events stay disputed.
- A card is lost then found: the old card binding is revoked; events from the revoked card are untrusted.
- Two requests for the last leave day: one approved, one rejected for insufficient balance; the loser sees the reason.
- A leave request is partly approved at payroll cutoff: the approved portion is the effective state; the remainder is an explicit denied or pending item; payroll reads only the approved portion.
- A manager is also the requester's relative or the subject of a grievance: conflict check blocks approval; another approver is required.
- The leave outage window: manual emergency procedure is used; later reconciliation creates the leave record once with minimum identity.
- An assessment cites an absence record: the absence is a permitted input only if declared in the criteria; it cannot trigger a pay or disciplinary effect.
- A staff member leaves the school: grants and sessions are revoked at the effective time; leave and time history is retained per policy; authorized payslip access is preserved by the payroll feature.

## Success Criteria

- **SC-001**: Zero employment-term updates in the acceptance run overwrite a prior version; every change has a prior-version link, reason and notice or acceptance reference where required.
- **SC-002**: Zero staff are marked absent, late or in breach solely from a missing or failed capture event; the state is "time evidence unresolved" in every report path.
- **SC-003**: Location and biometric capabilities are off for every tenant at creation, and zero location or biometric rows exist without an approved impact assessment and accessible alternative id.
- **SC-004**: A leave race test with at least 50 parallel requests against one balance leaves the balance never negative and exactly the permitted number of approvals; balance equals the sum of ledger entries.
- **SC-005**: No ordinary manager or payroll view returns leave evidence beyond the minimum category; verified by field-level authorization tests.
- **SC-006**: No assessment, rating, absence or health input creates a pay, promotion, discipline or termination record; those tables have no write path from assessment code.
- **SC-007**: Payroll time inputs contain zero rows derived from unapproved clock data and zero rows with conflicting versions.
- **SC-008**: Cross-tenant and cross-leaf probes (two tenants, two sibling leaves) return 404 on every operation; all 13 `ac_map` entries have named anchors per task and `check_specs.py` exits 0.

---

## Data Ownership & Isolation

All employment, schedule, time, timesheet, leave, assessment and payroll-input records carry `tenant_id` and the leaf `organization_id` (ADR-006); every query predicates both plus the caller's purpose-limited capability. Prisma as `service_role` bypasses RLS, so RLS is independent defence only. HR data is purpose-partitioned: no "complete staff profile" is broadly readable.

| Rule | Requirement |
|------|-------------|
| **Self service** | A staff member reads and requests only their own leave, time and assessments; the caller's staff id is derived from the authenticated principal, never from the request. |
| **Approver** | Approving leave, timesheets and assessments needs the exact capability for the relationship (line manager, HOD of the department, HR), a conflict check and, for assessments, no overlap with the assessed person's grievance or relationship; role labels (`HOD`, `ADMIN`, `PRINCIPAL`) used by today's leave controller create no authority. |
| **Confidential evidence** | Health, pregnancy, disability, family and bereavement evidence sits in a restricted partition readable only by the decision-maker for that request; ordinary managers and payroll receive category and dates only. |
| **Payroll** | Payroll preparers read approved time and leave inputs only, never raw observations or assessments. |
| **Capture channels** | Each channel capability is granted per tenant and per leaf with its approval ids; absence of a grant means the operation is refused as not admitted, with no success path. |
| **Cross-school** | Another tenant's or leaf's record is denied without disclosing existence (a not-found-class response, 404 proposed; final status per BPB-API-DTO-ERRORS, SEC-ERR-AC-002); sibling-school managers cannot approve each other's staff. |
| **Delegation ceiling** | No actor grants a capability above their own; separation of duties: requester != approver, assessor != subject, schedule publisher != timesheet approver where the policy says so. |

---

## Key Entities

- **EmploymentTermVersion**: effective dates, schedule, work location, compensation and benefits references, reason, prior version, notice and acceptance references.
- **WorkScheduleVersion** and **ScheduledShift**: planned work only.
- **TimeObservation**: source (MANUAL, QR, CARD, LOCATION, BIOMETRIC), person, device or card binding, observed instant, uncertainty, state (ACCEPTED, DISPUTED, GAP), correction link.
- **Timesheet**, **TimesheetVersion**, **TimesheetEntry**: human-approved record referencing observations and leave.
- **LeavePolicyVersion**: types, accruals, eligibility, evidence rules, pay effect, notice (employer-supplied).
- **LeaveRequest** and **LeaveRequestVersion**, **LeaveDecision**, **LeaveEvidence** (restricted), **LeaveBalanceLedgerEntry** (append-only).
- **PerformanceCriteriaVersion**, **PerformanceAssessment** and versions, **EmployeeResponse**, **AssessmentAppeal**.
- **CaptureCapabilitySetting**: per channel on/off with impact assessment and accessible alternative ids.
- **PayrollTimeInput**: versioned approved input admitted to a frozen cohort, with adjustment links.
- **ManualEmergencyLeaveRecord**: minimum identity record reconciled after an outage.

---

## API Requirements

NestJS operations with class-validator DTOs (`forbidNonWhitelisted`), Swagger decorators and generated TypeScript and Dart projections. None is ENABLED in FIRST_SCHOOL_PORTAL_V1; the current `/staff/leave/*` routes are guarded and re-pointed.

| Method | Path | Purpose | Idempotency / limits | Authorization predicate |
|--------|------|---------|----------------------|-------------------------|
| `POST` | `/staff/{id}/employment-terms` | New effective term version (CAS `expected_version`) | `Idempotency-Key` + `intent_id` | tenant + leaf + `employment.terms.change` |
| `POST` | `/staff/{id}/employment-terms/{v}/notice-acknowledgements` | Bind employee notice/acceptance to the exact version | `intent_id` | the employee or `employment.terms.notice` |
| `POST` | `/staff/schedules` and `/staff/schedules/{id}/publish` | Draft and publish schedule version | `intent_id` | `employment.schedule.publish` |
| `POST` | `/staff/time-observations/manual` | Manual entry with source and uncertainty | `intent_id` | `employment.clock.manual` |
| `POST` | `/staff/time-observations/qr` and `/card` | QR / card event (only if capability granted) | `intent_id`; replay protection | `employment.clock.qr` / `.card` + device binding |
| `POST` | `/staff/time-observations/location` and `/biometric` | Disabled by default; exist only with approvals | `intent_id` | `employment.clock.location` / `.biometric` + impact assessment id |
| `POST` | `/staff/timesheets/{id}/approve` and `/corrections` | Human approval or correction (new version) | `intent_id`; CAS | `employment.timesheet.approve`; requester != approver |
| `POST` | `/staff/leave/requests` | Create leave request (self) | `intent_id` | the employee |
| `POST` | `/staff/leave/requests/{id}/decisions` | Approve, partially approve, reject with reason | `intent_id`; CAS; balance ledger entry in one transaction | `employment.leave.decide`; conflict-checked |
| `POST` | `/staff/leave/requests/{id}/cancel` | Cancel (ledger refund if debited) | `intent_id` | owner or decider |
| `GET` | `/staff/leave/requests` | Keyset-paged (limit <= 100), category-only for ordinary managers | n/a | scope + minimum projection |
| `GET` | `/staff/leave/balance/{staffId}` | Exact balance from ledger | n/a | self or `employment.leave.read` |
| `POST` | `/staff/assessments` and `/{id}/responses` and `/{id}/appeals` | Record, respond, appeal | `intent_id` | `employment.assessment.record`; employee for responses |
| `POST` | `/payroll/time-inputs` | Admit approved input to a frozen cohort | `intent_id`; version | `payroll.input.admit` (feature BPA-PAYROLL) |

Error contract: 400 (unknown field such as `supporting_document_url`, `leave_days_default`), 401, 404 (cross-scope), 409 (stale base, insufficient balance, double decision), 422 (unapproved source, conflicting versions, missing criteria), 429. Today's separate `reject` and `deny` routes are merged into one decision operation.

### Principal dashboard leave projection (`BP-EMPLOYMENT-LEAVE-001`, supports FR-012)

The head-teacher dashboard's pending-leave queue and counts (`GET /principal/approvals/leave-requests`, `GET /principal/approvals/leave-requests/count` and the aggregate pending-approval counts) are read-only projections of the governed leave records. They approve, create, import and change nothing.

- **DLP-1 Source.** The queue and every leave count MUST read `leave_requests` and MUST NOT read the legacy `staff_leave_requests` table. A record is pending here only when its provenance is `NATIVE`, it pins a policy version and its state is `REQUESTED` or `APPEALED`. The queue and the counts use the same predicate.
- **DLP-2 Scope.** Every query of the projection, the staff name lookup included, predicates the tenant and, unless the leave grant is tenant-wide, the leaf schools of that grant. A name is shown only for a live staff record of the same school as the leave record; otherwise the staff, or the profile, is null.
- **DLP-3 Read authority.** The reader needs a named `employment.leave.read` grant. The leave scope comes from that grant and never from a role label or from the scope of another count. A missing grant source, a missing grant, a grant with no school or an unresolved caller or tenant withholds the leave records: the queue and the single leave count are refused with `403 WORK_LEAVE.CAPABILITY.NOT_GRANTED`. For a missing grant source, a missing grant or a grant with no school, the aggregate counts answer the leave section as unavailable (DLP-3a); an unresolved caller or tenant refuses the whole aggregate request (DLP-3a, DLP-4). A failure of the grant source propagates. Neither is ever shown as an empty queue or a zero.
- **DLP-3a Aggregate sections.** The aggregate pending-approval counts (`GET /principal/approvals/counts`) answer each section on its own, so one missing authority refuses only the figure that needs it. `assessments` is counted in the caller's approval scope. `leaveRequests` is `null` when the caller has no leave authority under DLP-3, and the leave table is then not queried. `expenses` is `null` for a caller whose approval scope is not tenant-wide: expense approval rows carry no school key, so no count is made. `null` means unavailable and is never replaced by `0`; a zero is published only for a count that was made. No count is made without a tenant: such a request, the single counts included, is refused with `403` and never answered with a zero. The response declares exactly these three fields, and the nulls reach the wire as `null`. A grant-source failure still propagates and fails the whole request, and a caller with no approval scope is still refused.
- **DLP-3b Single expense count.** `GET /principal/approvals/expenses/count` answers only a caller whose approval scope, resolved from the server-held profile and role rows as for the aggregate, is tenant-wide. A school-scoped caller is refused with `403 AUTH.CAPABILITY.DENIED` and a caller with no approval scope with `403`; neither refusal queries the expense table. No route hands a tenant expense total to a caller whose aggregate `expenses` is `null`.
- **DLP-4 One tenant.** If the tenant resolved for the leave grant differs from the tenant resolved for the other aggregate counts, or cannot be resolved, the whole request is refused with `403 WORK_LEAVE.CAPABILITY.NOT_GRANTED` before any count is read, whether or not a grant exists.
- **DLP-5 Minimum view.** The queue returns identity, category, dates and status. The compatibility field `reason` is always empty, and no reason or evidence field is returned (FR-012).
- **DLP-6 Bound.** The queue returns at most 100 records, newest first.
- **DLP-7 Paging.** Every pending record MUST be reachable. The queue accepts `limit` (1 to 100, default 100) and `cursor` (the id of the last record of the previous page) and continues after that record in newest-first order, ties broken by id. A cursor still works when its record has since been decided. A cursor that is not a record of the caller's tenant and leave schools is refused with `400 PAGE.CURSOR.INVALID`, and nothing about that record is revealed. A larger `limit`, a malformed cursor or an unknown query property is refused. Two points differ from the cross-spec conventions below and are current state to migrate: the default is 100, because existing callers send no `limit`, and the cursor is the record id, as on `GET /principal/orphaned-hods`, not the integrity-bound list cursor, because the response is a bare array.
- **DLP-8 Declared refusals.** The API description of the queue declares its `403` refusal, and those of the practice-test routes declare the `503` of PEC-1 and PEC-2 (features/feature-87-tertiary-examination.md).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) for staff and managers; native screens are a later profile (BLUEPRINT.md 13.3 allows approvals natively only when admitted).

- **My leave**: request form (type list from the effective policy, dates in the school calendar, evidence as typed reference or "I will provide this to HR"), balance from the ledger, status chips (Requested, Approved, Partly approved, Rejected, Cancelled). States: loading, empty, error (distinct from empty), denied (route absent), offline (connected-only; nothing saved locally), conflict (insufficient balance with the new balance shown), indeterminate (status/reconcile).
- **Manager leave queue**: shows leave category and dates only; "View confidential evidence" appears only for the designated decider and logs access; conflict banner when the manager is conflict-flagged.
- **Time**: day view distinguishing Scheduled, Observed, Approved timesheet, Leave; unresolved evidence shows "Time evidence unresolved" with a "Add manual entry" action when permitted; never "Absent".
- **Timesheet approval**: shows observations, disputes and leave overlap side by side; approval creates a new version; stale version shows a refresh prompt.
- **Assessments**: criteria shown before and after; employee view with evidence list, response box and appeal action; assessor view has conflict check result.
- **Capture settings (admin)**: per-channel toggle disabled with the reason "Requires impact assessment and accessible alternative" for location and biometrics.
- **Accessibility**: WCAG 2.2 AA, 48 px targets, status text plus icon, date entry keyboard-operable with school calendar, focus restoration, plain-language privacy copy.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migration `supabase/migrations/YYYYMMDDHHMMSS_work_time_leave.sql` (reversible; RLS on; `tenant_id` + leaf `organization_id` on every row; composite same-tenant FKs; server-clock `timestamptz`; school-local dates verified against the correct model type).

| Table | Key columns | Constraints |
|-------|-------------|-------------|
| `employment_term_versions` | `employment_id`, `version`, `effective_from`, `effective_to`, `schedule_ref`, `location_ref`, `compensation_ref`, `benefits_ref`, `reason`, `prior_version_id`, `notice_ref` | no overlapping effective ranges per employment (exclusion constraint); append-only |
| `work_schedule_versions` / `scheduled_shifts` | `staff_id`, `effective_from`, `shifts` | no link to observations |
| `time_observations` | `staff_id`, `source`, `observed_at`, `uncertainty_seconds`, `device_or_card_id`, `state`, `corrects_id`, `entered_by` | `source` in closed enum; LOCATION/BIOMETRIC rows require `capture_capability_id` |
| `capture_capabilities` | `tenant_id`, `organization_id`, `channel`, `enabled`, `impact_assessment_id`, `accessible_alternative_id` | defaults `enabled = false`; enabling LOCATION/BIOMETRIC requires both ids (CHECK) |
| `timesheets` / `_versions` / `_entries` | `period`, `version`, `approved_by`, `state`, `corrects_id` | approver <> subject; entries reference observations and leave |
| `leave_policy_versions` | types, accrual rules, eligibility, evidence rules, notice | employer-supplied; no code defaults |
| `leave_requests` / `_versions` / `_decisions` | `staff_id`, `leave_type_ref`, `period`, `state`, `decided_by`, `reason` | one effective decision per version (CAS); requester <> decider |
| `leave_evidence` | `leave_request_id`, `category`, `evidence_ref` | restricted partition; separate RLS policy; no URL column |
| `leave_balance_ledger` | `staff_id`, `leave_type_ref`, `entry_type`, `days numeric(6,2)` (exact; half-days allowed only where the policy version says so; never floating point), `intent_id`, `leave_request_version_id` | append-only; unique (`tenant_id`, `staff_id`, `intent_id`); balance is a SUM, not a stored mutable remaining |
| `performance_criteria_versions`, `performance_assessments` / `_versions`, `_responses`, `_appeals` | criteria ref, sources, assessor, reason, state | assessor <> subject; no FK to pay, discipline or termination tables |
| `payroll_time_inputs` | `cohort_id`, `source_timesheet_version_id`, `source_leave_version_id`, `adjusts_id` | source must be APPROVED; unique per cohort and staff |
| `manual_emergency_leave_records` | minimum identity, dates, `reconciled_request_id` | reconciled exactly once |

Legacy `staff_leave_requests` (`reason` free text, `supporting_document_url`, status text) and `staff_leave_balances` (mutable `used_days`/`remaining_days`, hard-coded defaults annual 21, sick 14, maternity 90, paternity 14, unpaid 30, bereavement 5, study 10, other 5 in `LeaveBalanceTxHelper.DEFAULT_DAYS`) are migrated to versioned requests and a ledger; the hard-coded defaults are removed and replaced by the school's policy version. Dates stay `@db.Date` as school-local calendar days; `total_days` is derived, not trusted from the client.

---

## Security, Privacy & Offline

**Threats.** Silent overwrite of terms, schedule treated as attendance, absence or misconduct inferred from failed capture, replay or sharing of QR/card credentials, covert location or biometric monitoring, leakage of health/bereavement evidence to managers or payroll, leave balance race and over-drawing, self-approval or conflicted approval, opaque analytics deciding pay or discipline, IDOR on staff, leave and assessments, cross-school manager access, tampering with payroll inputs.

**PII and data classes.** Employment terms and compensation (confidential); time observations (personal); leave evidence (special-category health/family, restricted partition); assessments (confidential, employee-visible); biometric templates and location (special/high-risk, off and outside staff records); payroll inputs (financial). HR records are not collected in the first profile.

**Audit events.** `employment.terms.versioned`, `employment.notice.acknowledged`, `time.observation.recorded/disputed/corrected`, `timesheet.approved/corrected`, `leave.requested/decided/cancelled`, `leave.evidence.read`, `assessment.recorded/responded/appealed`, `payroll.input.admitted/adjusted`, `capture.capability.changed`. Signals: `overlapping/foreign employment version`, `conflicting effective terms`, `unresolved time capture or unauthorized monitoring`, `leave balance/conflict/cutoff mismatch`, `opaque adverse inference/blocked response`. Recovery: suspend the invalid transition and correct by linked version; retain the prior lawful version and append the corrected agreement; use the approved manual timesheet and disable monitoring; reconcile the versioned request and use an authorized manual exception; freeze the decision and reopen a reviewed correction.

**Offline.** Online-only in release 1 (and the whole feature disabled). Leave and time effects require current server authorization; the portal queue is disabled (LB-18). During an outage the manual emergency leave procedure (paper, minimum identity) is used and later reconciled once. A native clock-in is a later-profile typed operation and would need its own offline custody; none is approved.

**Abuse controls.** Throttle requests and capture endpoints per principal; replay protection for QR/card; bounded text; no raw error text; denials logged with opaque ids; access to confidential evidence is itself audited.

---

## Non-Functional Requirements

- **Performance.** No numeric latency, launch or data budget is approved yet (UX_SPEC section 9; OWNER-UX-001 Q1): thresholds are frozen from measurement, not from this draft. Measurement targets are the named low-end Android phone (Android Go class, at most 3 GB RAM, bought by 2026-11-06) over a profile no better than Lighthouse Slow 4G (about 1.6 Mbps, 150 ms round trip), and current Chrome/Edge on Windows 10/11 laptops. Until frozen, each acceptance run records the measured p95 of its operations as evidence; list endpoints are keyset paginated at 100 rows or fewer.
- **Scale.** Capacity-planning limits of the first profile are 1 tenant, 1 school, up to 1,500 enrolments and 150 staff accounts (FIRST_SCHOOL_PORTAL_V1 section 9); designs must not preclude group tenants with several sibling leaf schools (ADR-006) or the 54-country reach objective, and isolation is proved with two tenants and two sibling leaves.
- **Availability and RPO/RTO.** Online-only portal; the recovery point is every acknowledged server commit; unsaved device input is lost and the UI says so. This feature claims no RPO/RTO figure of its own and inherits the platform backup and restore evidence (LB-32).
- **Localisation.** English-only UI in release 1; school-local dates use the configured IANA timezone and calendar semantics (BP-GLOBAL-AC-006); money is exact minor units with an explicit currency; long, multi-part and non-Western names must not corrupt identity (UX-LOCALE-AC-001).
- **Accessibility.** WCAG 2.2 AA on every enabled screen, 48 x 48 px minimum targets, keyboard and screen-reader operability, state never conveyed by colour alone (BP-GLOBAL-AC-008).
- **Retention.** Retention periods are legal values supplied by counsel (LB-08); this specification fixes no period.
- **Feature-specific.** Leave decision plus ledger entry is one transaction with a conditional guard (`remaining >= days`) so balance never goes negative under at least 50 parallel requests; balance reads are a ledger SUM with an index on (`staff_id`, `leave_type_ref`).
- **Time.** All instants are server `timestamptz`; school-local days come from the tenant's IANA timezone and calendar; QR/card device skew is recorded, not trusted.
- **Retention (channel-specific).** Biometric and location data (if ever enabled) have the shortest retention of any class here and are purged when the capability is disabled; all other periods are the LB-08 values above.

---

## Observability & Operations

- **Logs.** Structured and redacted: requestId, method, route template, status code, duration, release SHA and opaque tenantId/userId only (LB-26). No emails, IPs, tokens, free text, amounts or protected identifiers in log lines, error reports or metric labels; stable error codes replace raw exception text.
- **Audit.** Every protected mutation writes its audit fact in the same transaction (BP-AUDIT-WRITE-001); denial events are logged with opaque identifiers.
- **Telemetry limits.** Product analytics and session replay are off (LB-26); backend error diagnostics only after the seeded-canary scrub test passes; no browser telemetry provider.
- **Alerts and SLO impact.** Alert thresholds are owner values from OPS-ALERTING-001; this feature adds the named signals below to that list and no SLO of its own.
- **Signals.** `overlapping_or_foreign_employment_version`, `conflicting_effective_terms`, `unresolved_time_capture_or_unauthorized_monitoring`, `leave_balance_conflict_or_cutoff_mismatch`, `opaque_adverse_inference_or_blocked_response` (counters/gauges, opaque ids only).
- **Metrics.** Age of unresolved time evidence; pending leave age by approver; ledger-versus-request reconciliation mismatches; confidential evidence reads; capture capability changes.
- **Runbook entries.** (1) Correct an employment term by linked version; (2) apply the manual emergency leave procedure during an outage and reconcile; (3) disable monitoring and fall back to manual timesheets; (4) freeze an assessment-linked decision and reopen review; (5) reconcile a payroll input conflict with an attributable adjustment.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation and recovery |
|---------|-----------|------------------------|------------------------------|
| Network loss while requesting leave | request error | explicit offline state; nothing saved locally | retry online with same `intent_id` |
| Lost response on a leave decision | timeout | "checking" status | replay returns the committed decision and ledger entry |
| Concurrent decisions or requests | CAS / conditional guard | 409 or "insufficient balance" with new balance | the loser reviews the winner |
| Stale employment base | CAS on `expected_version` | 409 with both versions | merge and resubmit |
| Capture device failure | missing event | "Time evidence unresolved" | manual entry with uncertainty or approved timesheet; never absence |
| Replayed QR / duplicated card | replay protection, binding check | event untrusted | revoke credential, review disputed events |
| Payroll cutoff during partial approval | cutoff marker | approved portion effective; remainder pending | decision recorded; payroll reads approved portion |
| Provider/identity outage | auth failure | manual emergency leave procedure | reconcile record once with minimum identity |
| Conflicted approver | conflict check | approval blocked | assign another approver |
| Access revoked mid-flow | next boundary denies | locked state | re-authorize; no partial write |
| Duplicate request | idempotency | original result | no second ledger entry |
| Migration interruption | row-count reconciliation | none (feature disabled) | resume or roll back; originals archived |

---

## Rollout, Migration & Feature Flags

- **Release gating.** Every operation of this feature is classified in the operation catalogue and is absent from the ENABLED set of FIRST_SCHOOL_PORTAL_V1 unless the Release Status section says otherwise; an unadmitted operation answers through `ReleaseAdmissionGuard` and has no routable success path, navigation entry, job or deep link (BP-RELEASE-AC-001, ADR-007).
- **Migration order.** Expand (add tables/columns/constraints, RLS on) then backfill then contract, each step reversible; the contract step ships only after a revert-fail-restore-pass mutation proof of the new constraint. Generated OpenAPI, TypeScript and Dart projections are regenerated only through the pinned scripts and the whole diff reviewed.
- **Kill switch and rollback.** A per-capability flag fails closed (off means absent, not hidden); rollback disables the flag, leaves expanded schema in place and replays nothing; no data is deleted by rollback.
- **Profile row.** None of these operations is in list A; each family (terms, schedule, manual time, timesheet, leave, assessment, payroll input) and each capture channel is a separate later-profile row needing a country-specific labour/privacy authority, an accepted architecture and threat model (BLUEPRINT.md 8.6).
- **Order.** (1) leave ledger and policy-version tables, remove hard-coded defaults and `supporting_document_url`, (2) employment term and schedule versions, (3) time observations (manual first), (4) timesheets, (5) assessments, (6) payroll time input after BPA-PAYROLL, (7) QR/card last; location and biometrics only after impact assessment.
- **Import.** Legacy leave requests and balances migrate to versioned requests and a ledger with `LEGACY` provenance; staff records are not bulk-imported.
- **Flag.** `staff.hr.enabled` plus per-channel capture flags default off, server-evaluated from the signed profile; off means absent, including the `/hr/*` portal routes.

---

## Dependencies, Risks & Open Questions

- **Upstream.** BPA-EMPLOYMENT-RELATIONSHIPS, BPA-EMPLOYMENT-PROTECTED-DECISIONS, BPA-PAYROLL, BPA-PRINCIPAL-CAPABILITIES, file issuance for evidence, ADR-007.
- **Downstream.** BPA-PAYROLL consumes approved inputs; BPA-RECRUITMENT and protected decisions must not read assessments or absence automatically.
- **Risks.** (1) Jurisdiction-specific labour rules unknown (mitigation: policy-version model, no defaults, counsel input); (2) monitoring creep (mitigation: capabilities default off, CHECK constraints, impact assessment ids); (3) leave evidence leakage (mitigation: restricted partition, minimum projection, access audit); (4) HR prototype routes reachable by role (mitigation: absence at server and BP-UX-WORKFLOW-SURFACE-AC-001 test); (5) migration of hard-coded balances mistaken for policy (mitigation: `LEGACY` provenance, no entitlement claim).
- **Open questions** (each OPEN; none blocks release 1 because the whole feature is disabled there).
  - (a) Employer leave and working-time policy values per school. Owner: school owner with counsel (LB-08; proposed new HR section of the LB-07 questionnaire). Due: before any profile enables a leave or time row. Recommended default: no leave type, accrual or balance exists until the school supplies a signed policy version; legacy balances migrate with `LEGACY` provenance and are shown as "not confirmed by policy".
  - (b) Whether QR/card capture is ever wanted at a day school. Owner: product owner. Due: before step 7 of the rollout order. Recommended default: not built; manual entry plus human-approved timesheets only.
  - (c) Accessible alternative and impact assessment ownership. Owner: counsel and product owner (LB-08). Due: before any capture channel other than manual is enabled. Recommended default: location and biometric stay off permanently unless both ids exist (CHECK constraint).
  - (d) Separation-of-duties exceptions for one-person offices. Owner: product owner with the school. Due: before leave or timesheet approval is enabled. Recommended default: no self-approval exception; a second approver from the group root or the platform-assisted manual procedure is required, and the exception (if ever allowed) is a recorded, audited policy version, never a silent merge.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-16-2** (DECIDED). External or cross-school reviewer when a small school lacks an unconflicted reviewer (16; also 43 d, 48 c separation at small schools). **Decided value:** No self-review or self-approval exception. A conflicted step requires a second principal from the group root or the platform-assisted manual procedure; an exception, if ever allowed, is a recorded, audited policy version, never a silent merge. Protected employment decisions do not activate until a named unconflicted reviewer exists.
- **O-43-1** (DECIDED). Work and leave open questions (a) leave/time policy, (b) QR/card capture, (c) impact assessment, (d) one-person-office separation of duties. **Decided value:** (a) No leave type, accrual or balance exists until the school supplies a signed policy version; legacy balances migrate with LEGACY provenance shown as not confirmed by policy. (b) QR/card capture not built; manual entry plus human-approved timesheets. (c) Location and biometric capture stay off permanently unless both an impact-assessment id and an accessible-alternative id exist (CHECK constraint). (d) No self-approval exception (see O-16-2). The whole feature is disabled in release 1.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Pyramid.** Unit (Jest for backend helpers, services and DTOs; Vitest for portal components), integration against real PostgreSQL (the canonical backend battery runs in Docker: check `docker info` first, because a dead daemon makes the run exit 0 with an empty log, a false green), contract (OpenAPI regenerated with `cd backend && npm run swagger:export`; the `openapi-freshness` CI gate fails pull requests that change controllers or DTOs without regeneration; TypeScript and Dart projections regenerate only through the pinned scripts), end-to-end (Playwright, chromium, `apps/portal/e2e`) and device (Flutter `integration_test`) only for surfaces the profile enables, load/performance against the LB-33 and LB-34 calibration rather than invented thresholds, and security (authorization, IDOR, tenant and sibling-leaf isolation negative cases).
- **Canonical gates.** `node scripts/canonical-backend-verification.mjs run`, followed immediately before reporting by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the tsc gate (ts-jest is transpile-only, so unit tests alone do not catch type errors that break the deploy build); lint 0/0; `pnpm --filter @brightpath/portal test` for portal rows; `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true` for Dart rows.
- **Mutation proof.** Every new guard, constraint or filter is proved by revert, watch the named anchor fail, restore, watch it pass; that proof is the conformance proof for the clause (SDD loop VERIFY).
- **Size caps.** Backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal source <= 300, Flutter lib <= 200 (specs exempt); over the cap, extract a `-helper.ts`.
- **Unit/contract.** `dto/update-staff.dto.spec.ts`, `dto/create-staff.dto.spec.ts` and `leave/dto/create-leave-request.dto.spec.ts` reject unknown fields (`supporting_document_url`, defaults, status) and bad dates; `leave/leave.controller.spec.ts` and `leave.service.spec.ts` prove decision capability, conflict and merged reject/deny route; `leave-balance.service.spec.ts` and `leave-balance-tx.helper.spec.ts` prove ledger and guarded debit; `staff-hod.*`, `staff-by-user.*`, `staff.*` specs prove scope, person binding and capability separation.
- **Integration (real PostgreSQL).** (1) 50 parallel leave requests against one balance; (2) exclusion constraint blocks overlapping term versions by direct SQL; (3) CHECK blocks enabling LOCATION/BIOMETRIC without approval ids; (4) QR replay and card reassignment matrix; (5) timesheet cannot self-approve; (6) payroll input from unapproved source rejected; (7) assessment code has no write path to pay/discipline tables (static and runtime test); (8) legacy migration dry-run.
- **Isolation negatives.** Two tenants and two sibling leaves for every route; manager of sibling school denied; confidential evidence read denied for ordinary managers and payroll.
- **Portal (Vitest).** `LeaveManagement` shows ledger balance, category-only manager view, conflict state, "Time evidence unresolved", disabled capture toggles with reason; error distinct from empty; axe checks.
- **Not applicable.** Native and device clock-in tests are N/A (no native HR in the profile); biometric hardware tests are N/A while disabled (receipts).

---

## DevSecOps & Supply Chain

- **Standards mapping.** OWASP ASVS (V4 access control, V8 data protection, V13 API) and OWASP API Security Top 10 (API1 object-level authorization, API3 property-level authorization, API5 function-level authorization, API6 sensitive business flows) are mapped per operation in the STRIDE table below.
- **Static analysis.** Semgrep invariants in `.claude/semgrep/brightpath-invariants.yml` run as a ratchet (`scripts/semgrep-invariants-ratchet.sh`; `.semgrep-baseline` may never grow); new invariant checks are added there rather than as one-off scripts; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed.
- **Secrets.** Never in code, fixtures or logs; provider keys live only in the matching secret store with rotation owned by OPS-KEYS-001; supabase-js write results (`{ error }`, never thrown) are checked wherever loss would leave money, auth or entitlement state inconsistent.
- **Dependencies.** No new runtime dependency is planned unless stated below; any addition needs licence review, maintenance status, CVE policy (Dependabot monthly, at most 2), lockfile update and an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`).
- **Least privilege.** Prisma connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS is enabled on every new table as independent defence; clients make no direct Supabase business calls.
| Threat (STRIDE) | Operation | Control | Test |
|-----------------|-----------|---------|------|
| Spoofing a staff member | clock, leave | person-to-credential binding, principal-derived staff id | wrong-person event refused |
| Tampering with history | terms, timesheet, balance | append-only versions and ledger; CAS | overwrite impossible by constraint |
| Repudiation | decisions, access to evidence | audit facts with actor, authority, reason | audit presence |
| Information disclosure | leave evidence, assessments | restricted partition; minimum projection; access audit | manager/payroll field tests |
| Denial of service | capture endpoints | throttle; replay protection | throttle test |
| Elevation of privilege | approve, assess | capability not role label; separation of duties; ceiling | self-approval denied |

OWASP API: API1 (staff object scope), API3 (property whitelist, field-level evidence), API5 (separate functions per decision), API6 (leave and timesheet approval as sensitive flows). Special-category and biometric data: no raw templates in general tables; no biometric SDK added. No new dependency planned; any QR/card device integration requires a supply-chain review.

---

## Code Quality & Consistency

- **Layering.** controller (<= 150 lines) -> service (<= 200 lines) -> helper (`-helper.ts`, uncapped); DTOs validated with class-validator and documented with Swagger decorators; one error envelope with registered error codes; no raw exception text returned to clients.
- **Generated code.** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited.
- **Consistency.** Server-clock instants are `timestamptz`; school-local dates use the verified column type of the CORRECT model (`@db.Date` versus `@db.Timestamptz`); `@db.Decimal` serializes to a JSON string so money DTOs use the exact-money string type; every list is paginated at 100 or fewer.
- **Reuse.** `backend/src/staff/leave/*` (controller, service, `leave-balance-tx.helper`, `leave-self-staff.helper`), `staff-organization-scope.helper.ts`, `staff-offboarding*.ts`, `staff-by-user.*`, `staff-hod.*`; portal `LeaveManagement.tsx`, `LeaveManagementComponents.tsx`, `StaffDetails.tsx`, `StaffManagement.tsx`.
- **New helpers (names fixed).** `employment-term-version.helper.ts`, `time-observation.helper.ts`, `timesheet-approval.helper.ts`, `leave-ledger.helper.ts`, `leave-evidence-access.helper.ts`, `assessment-conflict.helper.ts`, `capture-capability.helper.ts`; new modules `employment` and `timekeeping` keep controllers <= 150 and services <= 200 lines.
- **Removal/merge.** Merge `reject`/`deny` routes; remove hard-coded `DEFAULT_DAYS`; remove `supporting_document_url`.
- **Consistency.** Same `intent_id`, 404-across-scope and error registry as sibling features; closed enums for capture sources; date types verified per model.

---

## UX Content, Design System & Accessibility

- **Components.** MUI v7 `Table`, `Chip` (state), `Stepper`, `Dialog`, `DatePicker` with school calendar, `Alert`.
- **Microcopy.** "Time evidence unresolved. Nobody has been marked absent." ; "Waiting for your manager's decision."; "You have 3 days left for annual leave. Another request is being decided, so this number may change."; "Your manager can see the type and dates of your leave, not the reason."; "This capture method is off. Turning it on needs a privacy impact assessment and an alternative for people who cannot use it."; "You can respond to this assessment and appeal it."
- **Navigation.** Staff > My leave, Time, Assessments; Manager > Leave queue, Timesheets; Admin > Capture settings; routes exist only when admitted (the current `/hr/*` routes are removed from release builds).
- **Localisation/RTL.** English only in release 1; school calendar and timezone; names and multi-part names preserved; logical CSS properties.
- **Low bandwidth.** Pages of 25; no images; calendar views fetch one month.
- **WCAG 2.2 AA.** Keyboard date entry and calendar navigation, announced balance changes, 48 px targets, status text plus icon, focus restoration, contrast in both themes; axe plus manual screen-reader pass recorded in LB-24.

---

## Compliance & Data Governance

- **Data classes.** Employment terms and compensation (confidential); time observations (personal); leave evidence (special-category, restricted); assessments (confidential); biometric and location (special/high risk, off); payroll inputs (financial). HR records are not collected in the first profile.
- **Minimisation and lawful basis.** Minimum necessary evidence; purpose-partitioned access; lawful basis and labour-law requirements per jurisdiction from the LB-08 matrix; monitoring requires necessity/proportionality, alternatives and an accepted impact assessment before any enablement.
- **Retention and deletion.** Counsel schedule for time, leave and assessments; shortest for biometric/location; deletion keeps payroll and statutory records; terminated staff history retained, not silently deleted.
- **Subject access/export.** Staff can see their own terms, time, leave and permitted assessment evidence; rights requests are handled manually through the school in V1 (LB-08-RIGHTS-INCIDENT); no export operation.
- **Cross-border/processors.** No new processor; any biometric or time-clock vendor would need the LB-08 subprocessor list.
- **Audit trail.** Audit events listed in Security; access to confidential evidence is audited.

---

## Documentation & Support

- Swagger for new operations; deprecation notices for the separate reject/deny routes and `supporting_document_url`.
- Guides: "Changing employment terms with notice", "Time evidence versus attendance", "Requesting and deciding leave (and what managers can see)", "Recording and responding to an assessment".
- Runbooks for the five signals, the manual emergency leave procedure, disabling monitoring and reconciling payroll inputs.
- Release notes per manifest revision with dates; living data-model reference updated; legal/privacy notes (impact assessment template) linked from LB-08 deliverables; support route: staff -> school administrator -> platform operator.

---

## Blueprint Reconciliation

**Spans.** BLUEPRINT.md 8.1 (identity, employment and access boundaries; span 0355) and 8.3 (employment, time, leave and development; spans 0368 to 0371) are the candidate sources; the chapter 8 preface (nonterminal BP-HR-001 and BP-PAYROLL-001 candidates, no universal defaults) and 8.6 (required acceptance evidence before activation, unavailable-at-every-boundary rule) are read as governing context. Candidates BP-CAND-0219 (employment relationships), BP-CAND-0229 (effective-dated terms), BP-CAND-0230 (time/clock/payroll input), BP-CAND-0231 (leave), BP-CAND-0232 (performance) (spans BP-SPAN-0355, 0368, 0369, 0370, 0371; all ACCEPTED in `BLUEPRINT_RECONCILIATION.json`); decisions `DECISION::<requirement id>` (APPROVED_REQUIREMENT).

| # | Contradiction or tension | Resolution |
|---|--------------------------|------------|
| 1 | Chapter 8 says HR and payroll do not belong to the pilot release; checked-in HR prototypes (`/hr/*` routes, staff leave module) are reachable code. | RESOLVED: FIRST_SCHOOL_PORTAL_V1 lists HR records as not collected and BP-UX-WORKFLOW-SURFACE-AC-001 bars enabling the prototypes; they are absent at the server. |
| 2 | 8.3 says leave types, accruals and examples are never universal defaults; `LeaveBalanceTxHelper.DEFAULT_DAYS` hard-codes annual 21, sick 14, maternity 90 etc. and `LeaveType` is a fixed enum. | RESOLVED: requirement governs; defaults removed; policy version model. OPEN under owner decision `OWNER-LEGAL-001` (jurisdiction and employer authority, with LB-08 legal and data-class matrix) plus a school policy value set not yet requested in LB-07: no recorded decision supplies employer leave, accrual or working-time values (the LB-07 questionnaire has no HR section), so leave stays disabled and no default is shipped. |
| 3 | 8.1 requires uploaded evidence to use the backend file capability and forbids URLs in generic fields; live `supporting_document_url` stores a URL. | RESOLVED: URL column removed; evidence as typed reference; files disabled in V1 (OWNER-FILE-001). |
| 4 | 8.3 hides health and bereavement evidence from ordinary managers and payroll; live `reason` is free text visible to ADMIN, PRINCIPAL and HOD. | RESOLVED: reason category plus restricted evidence partition. |
| 5 | 8.3 requires partial approval and payroll-cutoff reconciliation; live statuses are pending, approved, rejected, cancelled only, with separate `reject` and `deny` routes. | RESOLVED: decision model with partial approval and one decision route. |
| 6 | Live leave approval is by role label (HOD, ADMIN, PRINCIPAL); requirements need capability, relationship and conflict check. | RESOLVED: capability and conflict check; role labels create no authority (CLAUDE.md rule 10). |
| 7 | 8.5 (exit candidate) vs release profile "staff exit = revoke grants + sessions". | RESOLVED: V1 exit is grant and session revocation; HR exit is a separate candidate (BPA-EMPLOYMENT-PROTECTED-DECISIONS). |
| 8 | 8.3 allows biometric and location capture as capabilities; release profile data classes list biometrics and location as not collected. | RESOLVED: both off by default, off in V1; enabling needs an accepted impact assessment (OPEN under `OWNER-LEGAL-001` / LB-08, owner and counsel). |

---

## Acceptance Criteria (Gherkin)

### US-43.1 — Employment changes are effective-dated versions with notice

#### Scenario: Concurrent term change is rejected on a stale base (AC BP-EMPLOYMENT-CHANGE-AC-001; requirement BP-EMPLOYMENT-CHANGE-001)
*   **Given** a staff member with employment terms at version 3
*   **And** one administrator has a pending edit based on version 3
*   **When** another administrator changes schedule, location, compensation or benefits first
*   **And** the pending edit is then submitted
*   **Then** compare-and-swap rejects the stale base with a conflict
*   **And** prior terms persist as readable history
*   **And** required employee notice or acceptance binds the exact new version
*   **And** a correction is a new linked version and signal `conflicting effective terms` is emitted on overlap

---

### US-43.2 — A schedule is planned work, not time evidence

#### Scenario: A schedule is planned work and changes keep the prior schedule (AC BP-EMPLOYMENT-WORK-SCHEDULE-AC-001; requirement BP-EMPLOYMENT-WORK-SCHEDULE-001)
*   **Given** a published schedule and an employee with notice obligations
*   **When** the schedule is changed for a later effective date
*   **Then** the schedule is not treated as a clock event, approved timesheet, leave decision or payroll input
*   **And** the prior effective schedule is preserved for its dates
*   **And** the employee notice obligation is recorded
*   **And** no timesheet or payroll record is created

---

### US-43.3 — Missing time evidence is not absence or misconduct

#### Scenario: Missing clock event is unresolved evidence, not absence (AC BP-EMPLOYMENT-TIME-EVIDENCE-AC-001; requirement BP-EMPLOYMENT-TIME-EVIDENCE-001)
*   **Given** a staff member scheduled to work with no clock event
*   **And** biometric and location capture are disabled
*   **When** the day is reviewed and the timesheet is prepared
*   **Then** the day shows unresolved time evidence rather than absence
*   **And** biometric or location capture stays disabled without a separate impact assessment and an accessible alternative
*   **And** scheduled work, observed capture, approved timesheet, leave and payroll input remain distinct
*   **And** a manual timesheet remains available

#### Scenario: Manual entry records source, uncertainty and corrections (AC BP-EMPLOYMENT-CLOCK-MANUAL-AC-001; requirement BP-EMPLOYMENT-CLOCK-MANUAL-001)
*   **Given** manual time entry is admitted and a staff member has a missing clock event
*   **When** an authorized actor adds a manual entry and later corrects it
*   **Then** the entry records who entered it, the source and the time uncertainty
*   **And** correction history is retained
*   **And** a missing or disputed observation does not automatically establish absence or misconduct
*   **And** the original observation stays visible

---

### US-43.4 — QR and card capture cannot be replayed or reassigned

#### Scenario: A copied or replayed QR creates no trusted clock event (AC BP-EMPLOYMENT-CLOCK-QR-AC-001; requirement BP-EMPLOYMENT-CLOCK-QR-001)
*   **Given** QR capture is admitted under the device and identity contract
*   **When** a copied or replayed QR is scanned, or a wrong device or person binding is used
*   **And** capture fails
*   **Then** no trusted clock event is created
*   **And** the failure remains an observation gap
*   **And** it is not misconduct proof
*   **And** the attempt is audited with opaque ids

#### Scenario: A reassigned or duplicated card cannot clock another employee (AC BP-EMPLOYMENT-CLOCK-CARD-AC-001; requirement BP-EMPLOYMENT-CLOCK-CARD-001)
*   **Given** card capture is admitted for the school
*   **And** a card was reassigned from employee A to employee B and a duplicate exists
*   **When** the old or duplicate card is presented as A
*   **And** a card presence is read
*   **Then** the event is untrusted or refused against the current person-to-card binding
*   **And** card presence is not an approved timesheet or payroll amount
*   **And** disputed identity remains reviewable
*   **And** a replayed card read does not create a second trusted clock event

---

### US-43.5 — Location and biometric monitoring are off unless separately justified

#### Scenario: Location is not collected by ordinary attendance (AC BP-EMPLOYMENT-CLOCK-LOCATION-AC-001; requirement BP-EMPLOYMENT-CLOCK-LOCATION-001)
*   **Given** ordinary staff attendance is enabled and the location capability is off
*   **When** a staff member records attendance without a location
*   **And** location is denied or missing
*   **Then** no location is requested or stored
*   **And** the denied or missing reading does not infer absence or an adverse employment outcome
*   **And** enabling location later requires necessity, labour/privacy, alternatives and retention approvals
*   **And** signal `unresolved time capture or unauthorized monitoring` stays at zero

#### Scenario: Biometric capture is off and never enrolled through ordinary access (AC BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001; requirement BP-EMPLOYMENT-CLOCK-BIOMETRIC-001)
*   **Given** a tenant with ordinary identity and device access and no accepted biometric impact assessment
*   **When** a user attempts to enrol biometrics or submit a biometric-origin time observation
*   **And** a capture fails
*   **Then** the capability is off and the operation is refused as not admitted, with no success path
*   **And** ordinary identity or device access cannot enrol biometrics
*   **And** raw templates are absent from general staff records
*   **And** the failed capture is an observation gap and establishes no misconduct

---

### US-43.6 — Timesheets are approved by a human, not derived

#### Scenario: Clock events and schedules cannot self-approve a timesheet (AC BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001; requirement BP-EMPLOYMENT-TIMESHEET-APPROVE-001)
*   **Given** a timesheet with a disputed entry, a leave overlap and a stale version
*   **When** clock events and schedule totals are computed
*   **And** an approver reviews and approves or corrects
*   **Then** no timesheet self-approves from events or totals
*   **And** disputed entries, leave overlap and stale versions require explicit review
*   **And** approval or correction creates a new version
*   **And** the original observations are preserved

---

### US-43.7 — Leave decisions keep one state, one balance and confidentiality

#### Scenario: Leave races reconcile to one state and exact balance with confidentiality (AC BP-EMPLOYMENT-LEAVE-AC-001; requirement BP-EMPLOYMENT-LEAVE-001)
*   **Given** a staff member with one remaining leave day
*   **And** a payroll cutoff and a request carrying a bereavement evidence reference
*   **When** two requests, a cancellation and a partial approval race at the cutoff
*   **And** a manager and a payroll user read the request
*   **And** the leave service is unavailable
*   **Then** one effective leave state and an exact balance remain
*   **And** ordinary managers and payroll see no unnecessary health or bereavement evidence
*   **And** the outage preserves the manual emergency procedure and reconciles once
*   **And** signal `leave balance/conflict/cutoff mismatch` is emitted on divergence

---

### US-43.8 — Performance records are reasoned, visible and cannot decide pay or discipline

#### Scenario: Ratings and absence never change pay or employment (AC BP-EMPLOYMENT-PERFORMANCE-AC-001; requirement BP-EMPLOYMENT-PERFORMANCE-001)
*   **Given** an assessment with a low rating, an absence record and a health-related input
*   **When** the assessment is recorded
*   **And** the employee inspects the permitted evidence, responds and appeals
*   **Then** no pay, discipline or employment record changes automatically
*   **And** the employee can inspect permitted evidence, respond and appeal a reasoned, conflict-checked assessment
*   **And** any adverse effect needs its separate admitted human decision
*   **And** signal `opaque adverse inference/blocked response` stays at zero

#### Scenario: Assessments record exact criteria, refuse conflicts and keep one version on replay (AC BP-EMPLOYMENT-PERFORMANCE-AC-002; requirement BP-EMPLOYMENT-PERFORMANCE-001)
*   **Given** an authorized assessor, published criteria and permitted source versions
*   **And** a wrong employee, school, purpose or conflict, stale criteria and a concurrent correction
*   **When** the assessor records the assessment with reasons
*   **And** the employee responds
*   **And** the request is replayed and later corrected
*   **Then** the exact criteria and source versions are retained with reasons and the employee response or accommodation path is visible
*   **And** wrong employee, school, purpose, conflicts and stale evidence refuse or return a reviewable conflict
*   **And** replay preserves one assessment and the correction links prior versions
*   **And** no rating, absence, health datum or model commits a pay, promotion, discipline or termination effect

---

### US-43.9 — Only approved, versioned time enters a payroll cohort

#### Scenario: Only approved versioned time enters a payroll cohort (AC BP-PAYROLL-TIME-INPUT-AC-001; requirement BP-PAYROLL-TIME-INPUT-001)
*   **Given** a frozen payroll cohort and unapproved clock data
*   **When** a payroll time input is submitted from unapproved clock data or with conflicting schedule, timesheet or leave versions
*   **And** a later correction is needed
*   **Then** unapproved clock data cannot change pay directly
*   **And** conflicting versions are rejected
*   **And** a later correction is recorded as an attributable payroll adjustment
*   **And** approved inputs reference their source versions

---

## Test Coverage Map

One row per `ac_map` entry of every graph task, in `ac_map` order; the same rows are in `features/anchors/BPA-WORK-AND-LEAVE.json`. D1 rows are specification-trace anchors. D2 to D5 anchors name cases to be authored in the listed spec file unless a case of that name already exists; no row claims present coverage. Files outside a task's declared write paths are listed in `new_paths` of the anchors file and join that task's write scope.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Concurrent term change is rejected on a stale base | PRODUCT-D1-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CHANGE-001 | BP-EMPLOYMENT-CHANGE-AC-001 | `SPEC-CASE requirement-trace` |
| Biometric capture is off and never enrolled through ordinary access | PRODUCT-D1-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-BIOMETRIC-001 | BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001 | `SPEC-CASE requirement-trace` |
| A reassigned or duplicated card cannot clock another employee | PRODUCT-D1-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-CARD-001 | BP-EMPLOYMENT-CLOCK-CARD-AC-001 | `SPEC-CASE requirement-trace` |
| Location is not collected by ordinary attendance | PRODUCT-D1-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-LOCATION-001 | BP-EMPLOYMENT-CLOCK-LOCATION-AC-001 | `SPEC-CASE requirement-trace` |
| Manual entry records source, uncertainty and corrections | PRODUCT-D1-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-MANUAL-001 | BP-EMPLOYMENT-CLOCK-MANUAL-AC-001 | `SPEC-CASE requirement-trace` |
| A copied or replayed QR creates no trusted clock event | PRODUCT-D1-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-QR-001 | BP-EMPLOYMENT-CLOCK-QR-AC-001 | `SPEC-CASE requirement-trace` |
| Leave races reconcile to one state and exact balance with confidentiality | PRODUCT-D1-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-LEAVE-001 | BP-EMPLOYMENT-LEAVE-AC-001 | `SPEC-CASE requirement-trace` |
| Ratings and absence never change pay or employment | PRODUCT-D1-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-PERFORMANCE-001 | BP-EMPLOYMENT-PERFORMANCE-AC-001 | `SPEC-CASE requirement-trace` |
| Missing clock event is unresolved evidence, not absence | PRODUCT-D1-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-TIME-EVIDENCE-001 | BP-EMPLOYMENT-TIME-EVIDENCE-AC-001 | `SPEC-CASE requirement-trace` |
| Clock events and schedules cannot self-approve a timesheet | PRODUCT-D1-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-TIMESHEET-APPROVE-001 | BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001 | `SPEC-CASE requirement-trace` |
| A schedule is planned work and changes keep the prior schedule | PRODUCT-D1-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-WORK-SCHEDULE-001 | BP-EMPLOYMENT-WORK-SCHEDULE-AC-001 | `SPEC-CASE requirement-trace` |
| Only approved versioned time enters a payroll cohort | PRODUCT-D1-BPA-WORK-AND-LEAVE | BP-PAYROLL-TIME-INPUT-001 | BP-PAYROLL-TIME-INPUT-AC-001 | `SPEC-CASE requirement-trace` |
| Assessments record exact criteria, refuse conflicts and keep one version on replay | PRODUCT-D1-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-PERFORMANCE-001 | BP-EMPLOYMENT-PERFORMANCE-AC-002 | `SPEC-CASE requirement-trace` |
| Concurrent term change is rejected on a stale base | PRODUCT-D2-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CHANGE-001 | BP-EMPLOYMENT-CHANGE-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-policy-helper.spec.ts::graph-work-and-leave policy BP-EMPLOYMENT-CHANGE-AC-001 Concurrent term change is rejected on a stale base` |
| Biometric capture is off and never enrolled through ordinary access | PRODUCT-D2-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-BIOMETRIC-001 | BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-policy-helper.spec.ts::graph-work-and-leave policy BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001 Biometric capture is off and never enrolled through ordinary access` |
| A reassigned or duplicated card cannot clock another employee | PRODUCT-D2-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-CARD-001 | BP-EMPLOYMENT-CLOCK-CARD-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-policy-helper.spec.ts::graph-work-and-leave policy BP-EMPLOYMENT-CLOCK-CARD-AC-001 A reassigned or duplicated card cannot clock another employee` |
| Location is not collected by ordinary attendance | PRODUCT-D2-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-LOCATION-001 | BP-EMPLOYMENT-CLOCK-LOCATION-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-policy-helper.spec.ts::graph-work-and-leave policy BP-EMPLOYMENT-CLOCK-LOCATION-AC-001 Location is not collected by ordinary attendance` |
| Manual entry records source, uncertainty and corrections | PRODUCT-D2-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-MANUAL-001 | BP-EMPLOYMENT-CLOCK-MANUAL-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-policy-helper.spec.ts::graph-work-and-leave policy BP-EMPLOYMENT-CLOCK-MANUAL-AC-001 Manual entry records source, uncertainty and corrections` |
| A copied or replayed QR creates no trusted clock event | PRODUCT-D2-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-QR-001 | BP-EMPLOYMENT-CLOCK-QR-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-policy-helper.spec.ts::graph-work-and-leave policy BP-EMPLOYMENT-CLOCK-QR-AC-001 A copied or replayed QR creates no trusted clock event` |
| Leave races reconcile to one state and exact balance with confidentiality | PRODUCT-D2-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-LEAVE-001 | BP-EMPLOYMENT-LEAVE-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-policy-helper.spec.ts::graph-work-and-leave policy BP-EMPLOYMENT-LEAVE-AC-001 Leave races reconcile to one state and exact balance with confidentiality` |
| Ratings and absence never change pay or employment | PRODUCT-D2-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-PERFORMANCE-001 | BP-EMPLOYMENT-PERFORMANCE-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-policy-helper.spec.ts::graph-work-and-leave policy BP-EMPLOYMENT-PERFORMANCE-AC-001 Ratings and absence never change pay or employment` |
| Missing clock event is unresolved evidence, not absence | PRODUCT-D2-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-TIME-EVIDENCE-001 | BP-EMPLOYMENT-TIME-EVIDENCE-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-policy-helper.spec.ts::graph-work-and-leave policy BP-EMPLOYMENT-TIME-EVIDENCE-AC-001 Missing clock event is unresolved evidence, not absence` |
| Clock events and schedules cannot self-approve a timesheet | PRODUCT-D2-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-TIMESHEET-APPROVE-001 | BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-policy-helper.spec.ts::graph-work-and-leave policy BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001 Clock events and schedules cannot self-approve a timesheet` |
| A schedule is planned work and changes keep the prior schedule | PRODUCT-D2-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-WORK-SCHEDULE-001 | BP-EMPLOYMENT-WORK-SCHEDULE-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-policy-helper.spec.ts::graph-work-and-leave policy BP-EMPLOYMENT-WORK-SCHEDULE-AC-001 A schedule is planned work and changes keep the prior schedule` |
| Only approved versioned time enters a payroll cohort | PRODUCT-D2-BPA-WORK-AND-LEAVE | BP-PAYROLL-TIME-INPUT-001 | BP-PAYROLL-TIME-INPUT-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-policy-helper.spec.ts::graph-work-and-leave policy BP-PAYROLL-TIME-INPUT-AC-001 Only approved versioned time enters a payroll cohort` |
| Assessments record exact criteria, refuse conflicts and keep one version on replay | PRODUCT-D2-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-PERFORMANCE-001 | BP-EMPLOYMENT-PERFORMANCE-AC-002 | `JEST-CASE backend/src/common/graph-work-and-leave-policy-helper.spec.ts::graph-work-and-leave policy BP-EMPLOYMENT-PERFORMANCE-AC-002 Assessments record exact criteria, refuse conflicts and keep one version on replay` |
| Concurrent term change is rejected on a stale base | PRODUCT-D3-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CHANGE-001 | BP-EMPLOYMENT-CHANGE-AC-001 | `JEST-CASE backend/src/staff/dto/update-staff.dto.spec.ts::graph-work-and-leave D3 contract BP-EMPLOYMENT-CHANGE-AC-001 Concurrent term change is rejected on a stale base` |
| Biometric capture is off and never enrolled through ordinary access | PRODUCT-D3-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-BIOMETRIC-001 | BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001 | `JEST-CASE backend/src/staff/staff.controller.spec.ts::graph-work-and-leave D3 contract BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001 Biometric capture is off and never enrolled through ordinary access` |
| A reassigned or duplicated card cannot clock another employee | PRODUCT-D3-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-CARD-001 | BP-EMPLOYMENT-CLOCK-CARD-AC-001 | `JEST-CASE backend/src/staff/staff-by-user.controller.spec.ts::graph-work-and-leave D3 contract BP-EMPLOYMENT-CLOCK-CARD-AC-001 A reassigned or duplicated card cannot clock another employee` |
| Location is not collected by ordinary attendance | PRODUCT-D3-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-LOCATION-001 | BP-EMPLOYMENT-CLOCK-LOCATION-AC-001 | `JEST-CASE backend/src/staff/staff.controller.spec.ts::graph-work-and-leave D3 contract BP-EMPLOYMENT-CLOCK-LOCATION-AC-001 Location is not collected by ordinary attendance` |
| Manual entry records source, uncertainty and corrections | PRODUCT-D3-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-MANUAL-001 | BP-EMPLOYMENT-CLOCK-MANUAL-AC-001 | `JEST-CASE backend/src/staff/staff.controller.spec.ts::graph-work-and-leave D3 contract BP-EMPLOYMENT-CLOCK-MANUAL-AC-001 Manual entry records source, uncertainty and corrections` |
| A copied or replayed QR creates no trusted clock event | PRODUCT-D3-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-QR-001 | BP-EMPLOYMENT-CLOCK-QR-AC-001 | `JEST-CASE backend/src/staff/staff-by-user.controller.spec.ts::graph-work-and-leave D3 contract BP-EMPLOYMENT-CLOCK-QR-AC-001 A copied or replayed QR creates no trusted clock event` |
| Leave races reconcile to one state and exact balance with confidentiality | PRODUCT-D3-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-LEAVE-001 | BP-EMPLOYMENT-LEAVE-AC-001 | `JEST-CASE backend/src/staff/leave/leave.controller.spec.ts::graph-work-and-leave D3 contract BP-EMPLOYMENT-LEAVE-AC-001 Leave races reconcile to one state and exact balance with confidentiality` |
| Ratings and absence never change pay or employment | PRODUCT-D3-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-PERFORMANCE-001 | BP-EMPLOYMENT-PERFORMANCE-AC-001 | `JEST-CASE backend/src/staff/staff-hod.controller.spec.ts::graph-work-and-leave D3 contract BP-EMPLOYMENT-PERFORMANCE-AC-001 Ratings and absence never change pay or employment` |
| Missing clock event is unresolved evidence, not absence | PRODUCT-D3-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-TIME-EVIDENCE-001 | BP-EMPLOYMENT-TIME-EVIDENCE-AC-001 | `JEST-CASE backend/src/staff/staff.controller.spec.ts::graph-work-and-leave D3 contract BP-EMPLOYMENT-TIME-EVIDENCE-AC-001 Missing clock event is unresolved evidence, not absence` |
| Clock events and schedules cannot self-approve a timesheet | PRODUCT-D3-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-TIMESHEET-APPROVE-001 | BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001 | `JEST-CASE backend/src/staff/leave/leave.controller.spec.ts::graph-work-and-leave D3 contract BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001 Clock events and schedules cannot self-approve a timesheet` |
| A schedule is planned work and changes keep the prior schedule | PRODUCT-D3-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-WORK-SCHEDULE-001 | BP-EMPLOYMENT-WORK-SCHEDULE-AC-001 | `JEST-CASE backend/src/staff/dto/update-staff.dto.spec.ts::graph-work-and-leave D3 contract BP-EMPLOYMENT-WORK-SCHEDULE-AC-001 A schedule is planned work and changes keep the prior schedule` |
| Only approved versioned time enters a payroll cohort | PRODUCT-D3-BPA-WORK-AND-LEAVE | BP-PAYROLL-TIME-INPUT-001 | BP-PAYROLL-TIME-INPUT-AC-001 | `JEST-CASE backend/src/staff/leave/leave-balance.service.spec.ts::graph-work-and-leave D3 contract BP-PAYROLL-TIME-INPUT-AC-001 Only approved versioned time enters a payroll cohort` |
| Assessments record exact criteria, refuse conflicts and keep one version on replay | PRODUCT-D3-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-PERFORMANCE-001 | BP-EMPLOYMENT-PERFORMANCE-AC-002 | `JEST-CASE backend/src/staff/staff-hod.controller.spec.ts::graph-work-and-leave D3 contract BP-EMPLOYMENT-PERFORMANCE-AC-002 Assessments record exact criteria, refuse conflicts and keep one version on replay` |
| Concurrent term change is rejected on a stale base | PRODUCT-D4-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CHANGE-001 | BP-EMPLOYMENT-CHANGE-AC-001 | `JEST-CASE backend/src/staff/staff-core-crud.service.spec.ts::graph-work-and-leave D4 behaviour BP-EMPLOYMENT-CHANGE-AC-001 Concurrent term change is rejected on a stale base` |
| Biometric capture is off and never enrolled through ordinary access | PRODUCT-D4-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-BIOMETRIC-001 | BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001 | `JEST-CASE backend/src/staff/staff.service.spec.ts::graph-work-and-leave D4 behaviour BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001 Biometric capture is off and never enrolled through ordinary access` |
| A reassigned or duplicated card cannot clock another employee | PRODUCT-D4-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-CARD-001 | BP-EMPLOYMENT-CLOCK-CARD-AC-001 | `JEST-CASE backend/src/staff/staff-by-user.service.spec.ts::graph-work-and-leave D4 behaviour BP-EMPLOYMENT-CLOCK-CARD-AC-001 A reassigned or duplicated card cannot clock another employee` |
| Location is not collected by ordinary attendance | PRODUCT-D4-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-LOCATION-001 | BP-EMPLOYMENT-CLOCK-LOCATION-AC-001 | `JEST-CASE backend/src/staff/staff.service.spec.ts::graph-work-and-leave D4 behaviour BP-EMPLOYMENT-CLOCK-LOCATION-AC-001 Location is not collected by ordinary attendance` |
| Manual entry records source, uncertainty and corrections | PRODUCT-D4-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-MANUAL-001 | BP-EMPLOYMENT-CLOCK-MANUAL-AC-001 | `JEST-CASE backend/src/staff/staff-core-crud.service.spec.ts::graph-work-and-leave D4 behaviour BP-EMPLOYMENT-CLOCK-MANUAL-AC-001 Manual entry records source, uncertainty and corrections` |
| A copied or replayed QR creates no trusted clock event | PRODUCT-D4-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-QR-001 | BP-EMPLOYMENT-CLOCK-QR-AC-001 | `JEST-CASE backend/src/staff/staff-by-user.service.spec.ts::graph-work-and-leave D4 behaviour BP-EMPLOYMENT-CLOCK-QR-AC-001 A copied or replayed QR creates no trusted clock event` |
| Leave races reconcile to one state and exact balance with confidentiality | PRODUCT-D4-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-LEAVE-001 | BP-EMPLOYMENT-LEAVE-AC-001 | `VITEST-CASE apps/portal/src/tests/pages/staff/LeaveManagement.test.tsx::graph-work-and-leave D4 behaviour BP-EMPLOYMENT-LEAVE-AC-001 Leave races reconcile to one state and exact balance with confidentiality` |
| Ratings and absence never change pay or employment | PRODUCT-D4-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-PERFORMANCE-001 | BP-EMPLOYMENT-PERFORMANCE-AC-001 | `JEST-CASE backend/src/staff/staff-hod.service.spec.ts::graph-work-and-leave D4 behaviour BP-EMPLOYMENT-PERFORMANCE-AC-001 Ratings and absence never change pay or employment` |
| Missing clock event is unresolved evidence, not absence | PRODUCT-D4-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-TIME-EVIDENCE-001 | BP-EMPLOYMENT-TIME-EVIDENCE-AC-001 | `JEST-CASE backend/src/staff/staff.service.spec.ts::graph-work-and-leave D4 behaviour BP-EMPLOYMENT-TIME-EVIDENCE-AC-001 Missing clock event is unresolved evidence, not absence` |
| Clock events and schedules cannot self-approve a timesheet | PRODUCT-D4-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-TIMESHEET-APPROVE-001 | BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001 | `JEST-CASE backend/src/staff/staff-hod.service.spec.ts::graph-work-and-leave D4 behaviour BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001 Clock events and schedules cannot self-approve a timesheet` |
| A schedule is planned work and changes keep the prior schedule | PRODUCT-D4-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-WORK-SCHEDULE-001 | BP-EMPLOYMENT-WORK-SCHEDULE-AC-001 | `JEST-CASE backend/src/staff/staff-core.service.spec.ts::graph-work-and-leave D4 behaviour BP-EMPLOYMENT-WORK-SCHEDULE-AC-001 A schedule is planned work and changes keep the prior schedule` |
| Only approved versioned time enters a payroll cohort | PRODUCT-D4-BPA-WORK-AND-LEAVE | BP-PAYROLL-TIME-INPUT-001 | BP-PAYROLL-TIME-INPUT-AC-001 | `JEST-CASE backend/src/staff/leave/leave-balance-tx.helper.spec.ts::graph-work-and-leave D4 behaviour BP-PAYROLL-TIME-INPUT-AC-001 Only approved versioned time enters a payroll cohort` |
| Assessments record exact criteria, refuse conflicts and keep one version on replay | PRODUCT-D4-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-PERFORMANCE-001 | BP-EMPLOYMENT-PERFORMANCE-AC-002 | `JEST-CASE backend/src/staff/staff-hod.service.spec.ts::graph-work-and-leave D4 behaviour BP-EMPLOYMENT-PERFORMANCE-AC-002 Assessments record exact criteria, refuse conflicts and keep one version on replay` |
| Concurrent term change is rejected on a stale base | PRODUCT-D5-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CHANGE-001 | BP-EMPLOYMENT-CHANGE-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-acceptance.spec.ts::graph-work-and-leave acceptance BP-EMPLOYMENT-CHANGE-AC-001 Concurrent term change is rejected on a stale base` |
| Biometric capture is off and never enrolled through ordinary access | PRODUCT-D5-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-BIOMETRIC-001 | BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-acceptance.spec.ts::graph-work-and-leave acceptance BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001 Biometric capture is off and never enrolled through ordinary access` |
| A reassigned or duplicated card cannot clock another employee | PRODUCT-D5-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-CARD-001 | BP-EMPLOYMENT-CLOCK-CARD-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-acceptance.spec.ts::graph-work-and-leave acceptance BP-EMPLOYMENT-CLOCK-CARD-AC-001 A reassigned or duplicated card cannot clock another employee` |
| Location is not collected by ordinary attendance | PRODUCT-D5-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-LOCATION-001 | BP-EMPLOYMENT-CLOCK-LOCATION-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-acceptance.spec.ts::graph-work-and-leave acceptance BP-EMPLOYMENT-CLOCK-LOCATION-AC-001 Location is not collected by ordinary attendance` |
| Manual entry records source, uncertainty and corrections | PRODUCT-D5-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-MANUAL-001 | BP-EMPLOYMENT-CLOCK-MANUAL-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-acceptance.spec.ts::graph-work-and-leave acceptance BP-EMPLOYMENT-CLOCK-MANUAL-AC-001 Manual entry records source, uncertainty and corrections` |
| A copied or replayed QR creates no trusted clock event | PRODUCT-D5-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-CLOCK-QR-001 | BP-EMPLOYMENT-CLOCK-QR-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-acceptance.spec.ts::graph-work-and-leave acceptance BP-EMPLOYMENT-CLOCK-QR-AC-001 A copied or replayed QR creates no trusted clock event` |
| Leave races reconcile to one state and exact balance with confidentiality | PRODUCT-D5-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-LEAVE-001 | BP-EMPLOYMENT-LEAVE-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-acceptance.spec.ts::graph-work-and-leave acceptance BP-EMPLOYMENT-LEAVE-AC-001 Leave races reconcile to one state and exact balance with confidentiality` |
| Ratings and absence never change pay or employment | PRODUCT-D5-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-PERFORMANCE-001 | BP-EMPLOYMENT-PERFORMANCE-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-acceptance.spec.ts::graph-work-and-leave acceptance BP-EMPLOYMENT-PERFORMANCE-AC-001 Ratings and absence never change pay or employment` |
| Missing clock event is unresolved evidence, not absence | PRODUCT-D5-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-TIME-EVIDENCE-001 | BP-EMPLOYMENT-TIME-EVIDENCE-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-acceptance.spec.ts::graph-work-and-leave acceptance BP-EMPLOYMENT-TIME-EVIDENCE-AC-001 Missing clock event is unresolved evidence, not absence` |
| Clock events and schedules cannot self-approve a timesheet | PRODUCT-D5-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-TIMESHEET-APPROVE-001 | BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-acceptance.spec.ts::graph-work-and-leave acceptance BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001 Clock events and schedules cannot self-approve a timesheet` |
| A schedule is planned work and changes keep the prior schedule | PRODUCT-D5-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-WORK-SCHEDULE-001 | BP-EMPLOYMENT-WORK-SCHEDULE-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-acceptance.spec.ts::graph-work-and-leave acceptance BP-EMPLOYMENT-WORK-SCHEDULE-AC-001 A schedule is planned work and changes keep the prior schedule` |
| Only approved versioned time enters a payroll cohort | PRODUCT-D5-BPA-WORK-AND-LEAVE | BP-PAYROLL-TIME-INPUT-001 | BP-PAYROLL-TIME-INPUT-AC-001 | `JEST-CASE backend/src/common/graph-work-and-leave-acceptance.spec.ts::graph-work-and-leave acceptance BP-PAYROLL-TIME-INPUT-AC-001 Only approved versioned time enters a payroll cohort` |
| Assessments record exact criteria, refuse conflicts and keep one version on replay | PRODUCT-D5-BPA-WORK-AND-LEAVE | BP-EMPLOYMENT-PERFORMANCE-001 | BP-EMPLOYMENT-PERFORMANCE-AC-002 | `JEST-CASE backend/src/common/graph-work-and-leave-acceptance.spec.ts::graph-work-and-leave acceptance BP-EMPLOYMENT-PERFORMANCE-AC-002 Assessments record exact criteria, refuse conflicts and keep one version on replay` |

**Anchor files added to task write scope (`new_paths`):**

- PRODUCT-D4-BPA-WORK-AND-LEAVE: `apps/portal/src/tests/pages/staff/LeaveManagement.test.tsx`

---

## Agent implementation request

Copy this block when asking an agent to implement the feature (`@` this file and its anchors file):

```text
Implement feature 43 (Staff Work, Time and Leave) from features/feature-43-work-and-leave.md on branch `feature/43-work-and-leave`.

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

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-WORK-AND-LEAVE.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-WORK-AND-LEAVE`: `backend/src/staff/work-and-leave.controller.ts`, `backend/src/staff/work-and-leave.helper.ts`, `backend/src/staff/dto/work-and-leave.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated (`cd backend && npm run swagger:export`, then the pinned generators)
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong relationship, revoked grant, disabled operation)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] hard-coded `DEFAULT_DAYS`, `supporting_document_url` and the separate reject/deny routes removed and proved absent
- [ ] leave race suite (50 parallel requests) and ledger-equals-sum proof pass and are mutation-proved
- [ ] CHECK constraints for capture capability approvals proved by direct-SQL bypass tests

---

## Out of Scope

- Payroll calculation, cohorts, bank export and payslips: BPA-PAYROLL.
- Recruitment, hiring and applicant screening: BPA-RECRUITMENT.
- Employment relationships as such, grievance, safeguarding and exit decisions: BPA-EMPLOYMENT-RELATIONSHIPS and BPA-EMPLOYMENT-PROTECTED-DECISIONS.
- Credential custody, staff session revocation at exit and MFA: `features/feature-42-web-native-credentials.md`.
- Staff invitation, grant issue and revoke in the first release (BP-INVITATION-*, BP-GRANT-*): identity features.
- Surface admission and prototype containment rules: `features/feature-41-ux-journeys.md`.
- Uploaded leave evidence files and exports (OWNER-FILE-001, OWNER-EXPORT-001).
- Native Flutter clock-in or approvals and any offline operation (later profile).
- Legal, tax, employment or medical judgment (BrightPath provides none).

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|------|-----------------------------------|-------|
| Employment terms, schedules, time, timesheets | **Disabled / absent** (HR records not collected; no row in list A) | `ReleaseAdmissionGuard` 503; no navigation entry; `/hr/*` routes absent from the release build. |
| Leave requests and balances | **Disabled / absent** | BP-UX-WORKFLOW-SURFACE-AC-001: prototypes cannot be enabled by navigation or generic role. |
| Performance assessments | Disabled | |
| Payroll time input | Disabled (BPA-PAYROLL) | |
| QR / card / location / biometric capture | Disabled and off by default | Needs impact assessment (LB-08). |
| Staff exit in V1 | Grant revocation (row 14) plus session revocation (row 9) | Not an HR operation. |
| Employer policy values | **Waiting on owner and counsel** | Open question (a) under Dependencies, Risks & Open Questions. |
| Native app / PWA | Out of profile | |

**Global-criterion applicability (BP-GLOBAL-AC-013).** Register cells read on 2026-10-09 from `PRODUCT_REQUIREMENT_REGISTER.csv`: `BP-EMPLOYMENT-CHANGE-001`, `BP-EMPLOYMENT-CLOCK-BIOMETRIC-001`, `BP-EMPLOYMENT-CLOCK-CARD-001`, `BP-EMPLOYMENT-CLOCK-LOCATION-001`, `BP-EMPLOYMENT-CLOCK-MANUAL-001`, `BP-EMPLOYMENT-CLOCK-QR-001`, `BP-EMPLOYMENT-LEAVE-001`, `BP-EMPLOYMENT-PERFORMANCE-001`, `BP-EMPLOYMENT-TIME-EVIDENCE-001`, `BP-EMPLOYMENT-TIMESHEET-APPROVE-001`, `BP-EMPLOYMENT-WORK-SCHEDULE-001`, `BP-PAYROLL-TIME-INPUT-001` (FULL_SCOPE_PROPOSAL_UNAPPROVED): PENDING cells BP-GLOBAL-AC-001, 002, 003, 004, 005, 006, 007, 008, 009, 010, 011, 012. A `PENDING` cell blocks activation of its row in any profile. Before a profile may enable a row of this feature, every PENDING cell of that row MUST be resolved to `APPLIES` with the evidence named in this spec or to `N/A:<decision-receipt-ref>` (for example an RG-* receipt group of OWNER_DECISIONS_2026-10-07, effective only once TRUST-R2 has landed); a bare `N/A`, a family-level inheritance or an omitted cell is not acceptable. This spec does not resolve any cell; the register changes only through the governed rebind.

**Activation blockers from the register (generated).** 12 of the 12 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answers below are falsifiable; where evidence is missing the item is open, not assumed.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- Reconciled sources: PRODUCT_SPEC rows BP-EMPLOYMENT-* and BP-PAYROLL-TIME-INPUT-001 (APPROVED_REQUIREMENT, full-scope unapproved set); BLUEPRINT.md chapter 8 (8.1, 8.3, 8.6; spans BP-SPAN-0355, 0368 to 0371); BP-UX-WORKFLOW-SURFACE-001; FIRST_SCHOOL_PORTAL_V1 data classes (HR records not collected) and lists A/B/C; owner decisions LB-04, LB-05, OWNER-FILE-001, LB-08.
- Current-state evidence read on 2026-10-09: `staff_leave_requests` (free-text `reason`, `supporting_document_url`, status text), `staff_leave_balances` (mutable `used_days`/`remaining_days`), `LeaveBalanceTxHelper.DEFAULT_DAYS` hard-coded defaults, fixed `LeaveType` enum, role-label approval in `leave.controller.ts`, separate reject and deny routes; no timesheet, clock, assessment or payroll-input model in `schema.prisma`; `/hr/*` portal routes in `admin.routes.tsx`.
- Limits: no school labour policy has been supplied; no impact assessment exists; the observed-workflow evidence is the prototype itself, not task testing; owner decisions are unsigned.

Evidence that would prove this specification wrong (falsifiers) and what happens if one is observed:

- A school's written leave policy cannot be expressed as an effective-dated policy version (for example accrual by seniority bands): the policy model must be extended.
- Counsel finds that approving managers legitimately need the reason for certain leave types: the visibility rule changes, with explicit lawful basis.
- A 50-parallel leave race leaves a negative balance or two approvals for one day: the ledger model is wrong.
- Any report path marks a staff member absent from a missing capture: the evidence model is violated.
- A real small school has no distinct approver, assessor and subject: a documented separation-of-duties exception policy is required rather than silent merging.

A falsifier returns the work to the earliest affected phase and repairs the clause before any test or code is made green against it.

### 2. Implementation conformance

Chain per requirement: requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control.

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----|----------|-------------------------|----------------------|-------------------|------------------|
| BP-EMPLOYMENT-CHANGE-001 | BP-EMPLOYMENT-CHANGE-AC-001 | `DECISION::BP-EMPLOYMENT-CHANGE-001` (BP-CAND-0219, BP-CAND-0229) | `backend/src/common/graph-work-and-leave-policy-helper.ts`; `backend/src/staff/dto/update-staff.dto.spec.ts`; `backend/src/staff/staff-core-crud.service.spec.ts` | `graph-work-and-leave-acceptance.spec.ts` cases for BP-EMPLOYMENT-CHANGE-AC-001; `features/anchors/BPA-WORK-AND-LEAVE.json` | overlapping/foreign employment version. | Suspend invalid transition and correct by linked version. |
| BP-EMPLOYMENT-CLOCK-BIOMETRIC-001 | BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001 | `DECISION::BP-EMPLOYMENT-CLOCK-BIOMETRIC-001` (BP-CAND-0230) | `backend/src/common/graph-work-and-leave-policy-helper.ts`; `backend/src/staff/staff.controller.spec.ts`; `backend/src/staff/staff.service.spec.ts` | `graph-work-and-leave-acceptance.spec.ts` cases for BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001; `features/anchors/BPA-WORK-AND-LEAVE.json` | unresolved time capture or unauthorized monitoring. | Use approved manual timesheet and disable monitoring. |
| BP-EMPLOYMENT-CLOCK-CARD-001 | BP-EMPLOYMENT-CLOCK-CARD-AC-001 | `DECISION::BP-EMPLOYMENT-CLOCK-CARD-001` (BP-CAND-0230) | `backend/src/common/graph-work-and-leave-policy-helper.ts`; `backend/src/staff/staff-by-user.controller.spec.ts`; `backend/src/staff/staff-by-user.service.spec.ts` | `graph-work-and-leave-acceptance.spec.ts` cases for BP-EMPLOYMENT-CLOCK-CARD-AC-001; `features/anchors/BPA-WORK-AND-LEAVE.json` | unresolved time capture or unauthorized monitoring. | Use approved manual timesheet and disable monitoring. |
| BP-EMPLOYMENT-CLOCK-LOCATION-001 | BP-EMPLOYMENT-CLOCK-LOCATION-AC-001 | `DECISION::BP-EMPLOYMENT-CLOCK-LOCATION-001` (BP-CAND-0230) | `backend/src/common/graph-work-and-leave-policy-helper.ts`; `backend/src/staff/staff.controller.spec.ts`; `backend/src/staff/staff.service.spec.ts` | `graph-work-and-leave-acceptance.spec.ts` cases for BP-EMPLOYMENT-CLOCK-LOCATION-AC-001; `features/anchors/BPA-WORK-AND-LEAVE.json` | unresolved time capture or unauthorized monitoring. | Use approved manual timesheet and disable monitoring. |
| BP-EMPLOYMENT-CLOCK-MANUAL-001 | BP-EMPLOYMENT-CLOCK-MANUAL-AC-001 | `DECISION::BP-EMPLOYMENT-CLOCK-MANUAL-001` (BP-CAND-0230) | `backend/src/common/graph-work-and-leave-policy-helper.ts`; `backend/src/staff/staff.controller.spec.ts`; `backend/src/staff/staff-core-crud.service.spec.ts` | `graph-work-and-leave-acceptance.spec.ts` cases for BP-EMPLOYMENT-CLOCK-MANUAL-AC-001; `features/anchors/BPA-WORK-AND-LEAVE.json` | unresolved time capture or unauthorized monitoring. | Use approved manual timesheet and disable monitoring. |
| BP-EMPLOYMENT-CLOCK-QR-001 | BP-EMPLOYMENT-CLOCK-QR-AC-001 | `DECISION::BP-EMPLOYMENT-CLOCK-QR-001` (BP-CAND-0230) | `backend/src/common/graph-work-and-leave-policy-helper.ts`; `backend/src/staff/staff-by-user.controller.spec.ts`; `backend/src/staff/staff-by-user.service.spec.ts` | `graph-work-and-leave-acceptance.spec.ts` cases for BP-EMPLOYMENT-CLOCK-QR-AC-001; `features/anchors/BPA-WORK-AND-LEAVE.json` | unresolved time capture or unauthorized monitoring. | Use approved manual timesheet and disable monitoring. |
| BP-EMPLOYMENT-LEAVE-001 | BP-EMPLOYMENT-LEAVE-AC-001 | `DECISION::BP-EMPLOYMENT-LEAVE-001` (BP-CAND-0230, BP-CAND-0231) | `backend/src/common/graph-work-and-leave-policy-helper.ts`; `backend/src/staff/leave/leave.controller.spec.ts`; `apps/portal/src/tests/pages/staff/LeaveManagement.test.tsx` | `graph-work-and-leave-acceptance.spec.ts` cases for BP-EMPLOYMENT-LEAVE-AC-001; `features/anchors/BPA-WORK-AND-LEAVE.json` | unresolved time capture or unauthorized monitoring. | Use approved manual timesheet and disable monitoring. |
| BP-EMPLOYMENT-PERFORMANCE-001 | BP-EMPLOYMENT-PERFORMANCE-AC-001, BP-EMPLOYMENT-PERFORMANCE-AC-002 | `DECISION::BP-EMPLOYMENT-PERFORMANCE-001` (BP-CAND-0232) | `backend/src/common/graph-work-and-leave-policy-helper.ts`; `backend/src/staff/staff-hod.controller.spec.ts`; `backend/src/staff/staff-hod.service.spec.ts` | `graph-work-and-leave-acceptance.spec.ts` cases for BP-EMPLOYMENT-PERFORMANCE-AC-001, BP-EMPLOYMENT-PERFORMANCE-AC-002; `features/anchors/BPA-WORK-AND-LEAVE.json` | opaque adverse inference/blocked response. | Freeze decision and reopen reviewed correction. |
| BP-EMPLOYMENT-TIME-EVIDENCE-001 | BP-EMPLOYMENT-TIME-EVIDENCE-AC-001 | `DECISION::BP-EMPLOYMENT-TIME-EVIDENCE-001` (BP-CAND-0230) | `backend/src/common/graph-work-and-leave-policy-helper.ts`; `backend/src/staff/staff.controller.spec.ts`; `backend/src/staff/staff.service.spec.ts` | `graph-work-and-leave-acceptance.spec.ts` cases for BP-EMPLOYMENT-TIME-EVIDENCE-AC-001; `features/anchors/BPA-WORK-AND-LEAVE.json` | unresolved time capture or unauthorized monitoring. | Use approved manual timesheet and disable monitoring. |
| BP-EMPLOYMENT-TIMESHEET-APPROVE-001 | BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001 | `DECISION::BP-EMPLOYMENT-TIMESHEET-APPROVE-001` (BP-CAND-0230) | `backend/src/common/graph-work-and-leave-policy-helper.ts`; `backend/src/staff/leave/leave.controller.spec.ts`; `backend/src/staff/staff-hod.service.spec.ts` | `graph-work-and-leave-acceptance.spec.ts` cases for BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001; `features/anchors/BPA-WORK-AND-LEAVE.json` | unresolved time capture or unauthorized monitoring. | Use approved manual timesheet and disable monitoring. |
| BP-EMPLOYMENT-WORK-SCHEDULE-001 | BP-EMPLOYMENT-WORK-SCHEDULE-AC-001 | `DECISION::BP-EMPLOYMENT-WORK-SCHEDULE-001` (BP-CAND-0230) | `backend/src/common/graph-work-and-leave-policy-helper.ts`; `backend/src/staff/dto/update-staff.dto.spec.ts`; `backend/src/staff/staff-core.service.spec.ts` | `graph-work-and-leave-acceptance.spec.ts` cases for BP-EMPLOYMENT-WORK-SCHEDULE-AC-001; `features/anchors/BPA-WORK-AND-LEAVE.json` | unresolved time capture or unauthorized monitoring. | Use approved manual timesheet and disable monitoring. |
| BP-PAYROLL-TIME-INPUT-001 | BP-PAYROLL-TIME-INPUT-AC-001 | `DECISION::BP-PAYROLL-TIME-INPUT-001` (BP-CAND-0230) | `backend/src/common/graph-work-and-leave-policy-helper.ts`; `backend/src/staff/leave/leave-balance.service.spec.ts`; `backend/src/staff/leave/leave-balance-tx.helper.spec.ts` | `graph-work-and-leave-acceptance.spec.ts` cases for BP-PAYROLL-TIME-INPUT-AC-001; `features/anchors/BPA-WORK-AND-LEAVE.json` | unresolved time capture or unauthorized monitoring. | Use approved manual timesheet and disable monitoring. |

**Detect, contain, reverse.** Detection: the five employment signals, ledger-versus-request reconciliation, confidential-evidence read audit. Containment: `staff.hr.enabled` and per-channel capture flags off; operations and `/hr/*` routes absent from the release build; `ReleaseAdmissionGuard` as outer containment (not conformance evidence; the compiled prototype code stays in audit scope until verified or removed). Reversal: suspend the invalid transition and correct by linked version; use approved manual timesheets and disable monitoring; reconcile versioned requests and use an authorized manual exception; expand/contract migration with archive of legacy tables; rollback disables flags and keeps expanded schema.

### 3. Completion path

| State | What makes this feature reach it |
|-------|----------------------------------|
| IMPLEMENTED | Term/schedule/time/timesheet/leave/assessment/payroll-input services, ledger migration, portal pages and capability settings written; anchors authored for all 13 `ac_map` entries; hard-coded defaults and URL column removed. |
| VERIFIED | All anchors green on the exact tree (Docker battery `run` then `check`, coverage 99/99/99/81, Vitest for portal rows) with mutation proof of ledger guard, exclusion constraint, capability CHECKs and capture-failure handling; isolation negatives pass. |
| CODE-CONVERGED | Frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H. |
| RELEASE-READY | Exact artifact and reversible migration ready; employer policy values, labour/privacy authority, accepted architecture and threat model (BLUEPRINT.md 8.6) and impact assessments (if monitoring) in place; profile row admitted through the signed manifest. |
| PRODUCTION-COMPLETE | Deployed for a school that enabled HR; a pay period completes from approved time and leave with healthy signals through the observation window; manual emergency procedure rehearsed; follow-ups owned. Not reachable in FIRST_SCHOOL_PORTAL_V1. |

Owned follow-ups and FIXED-NOT-LIVE rules:

- FIXED-NOT-LIVE rule: repository work is never called live while employer policy values, labour/privacy authority or the profile row is missing.
- Owner actions: supply employer leave and working-time policy; decide whether any capture channel is wanted; commission impact assessments with counsel (LB-08) before any location or biometric enablement; name approvers and separation-of-duties exceptions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## PROVISIONAL 2026-12-23: no writer for capture settings (J172)

Safest default, pending the owner: O-43-1 stands and no operation writes `capture_capabilities`; a missing row stays off. The provisional grant table (branch `docs/owner-grant-001-provisional-20261223` at `a43d35e025`, line 885) proposes `employment.capture.configure` as a named grant, MFA required, but O-43-1 still says capture is not built, the id is not in `backend/src` and the work-and-leave grant source refuses everyone. Details: `docs/evidence/cloud-screens-people-report.json`.

## Governed school leave (J097, PROVISIONAL)

The prototype `/staff/leave/*` routes stay contained. A school runs leave through the routes below. Every operation is pending: no release list names it. The acting school of the session narrows every read and write; with no acting school the answer is refused.

| Method | Path | Capability (stored school grant) |
|--------|------|----------------------------------|
| `GET` | `/school-leave/policy` | `employment.leave.policy.draft` or `employment.leave.policy.publish` |
| `POST` | `/school-leave/policy/drafts` | `employment.leave.policy.draft`, second factor |
| `POST` | `/school-leave/policy/versions` | `employment.leave.policy.publish`, second factor |
| `GET` | `/school-leave/mine` | `employment.leave.request`, own staff record only |
| `POST` | `/school-leave/requests`, `/{id}/cancel`, `/{id}/appeals` | `employment.leave.request`, own requests only, second factor |
| `GET` | `/school-leave/decisions/pending` | `employment.leave.decide` |
| `POST` | `/school-leave/requests/{id}/decisions` | `employment.leave.decide`, second factor |

- A policy version is drafted by one person and published by another. Each kind of leave has typed days per year and notice days; the version has an effective date. Nobody who drafted since the last publication may publish. Only the newest draft is published, in the revision reviewed.
- Without a published policy in force on the first day of leave, a request is refused `WORK_LEAVE.POLICY.NOT_CONFIGURED`.
- Days per year is the entitlement of one calendar year. Nothing is carried over, and a request that crosses a year end is refused. A request later than the notice days allow is refused.
- Related people: nobody decides leave of a person recorded as related to them. Recorded means an employment complaint between the two (complainant and the person investigated, either way round), or both are guardians of one learner. A failed read refuses. An appeal is decided by another person than the decision appealed against.
- Each write stores one intent (person, school, act, content) in its own transaction. The same intent with another person or content is refused.
