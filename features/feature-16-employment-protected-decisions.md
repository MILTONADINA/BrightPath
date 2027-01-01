# Feature: Protected Employment Decisions

**Feature ID:** 16  
**BrightPath feature:** BPA-EMPLOYMENT-PROTECTED-DECISIONS  
**Branch pattern:** `feature/16-employment-protected-decisions`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** Complaints, safeguarding reports, investigations, findings, high-impact employment decisions, appeals and employment endings are distinct protected states decided by accountable humans through the real country and contract process, with wages and lawful records never silently withheld.  
**Graph tasks:** PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS (spec) · PRODUCT-D2..D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-08](feature-08-cohort-profiles.md) `PRODUCT-D3-BPA-COHORT-PROFILES` (before this feature's D4/D5); [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-30](feature-30-principal-capabilities.md) `PRODUCT-D3-BPA-PRINCIPAL-CAPABILITIES` (before this feature's D4/D5); [feature-42](feature-42-web-native-credentials.md) `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 14 — Domain Persistence](feature-14-domain-persistence.md); [Feature 15 — Durable Process](feature-15-durable-process.md); [Feature 17 — Employment Relationships](feature-17-employment-relationships.md); [Feature 30 — Principal Capabilities](feature-30-principal-capabilities.md)
**Related:** PRODUCT_SPEC requirements BP-EMPLOYMENT-* (19 rows incl. BP-BLUEPRINT-0246-001; source candidates BP-CAND-0241 to 0244 and 0246); BLUEPRINT.md 8.5 and 8.6; ADR-006, ADR-007; FIRST_SCHOOL_PORTAL_V1 section 5 (HR records not collected); owner decisions LB-04, LB-06-F15, LB-08, OWNER-GRANT-001; CLAUDE.md rules 7 and 8

---

## User Stories

### US-16.1: Record a protected complaint or safeguarding report
**As a** staff member (complainant or reporter)  
**I want to** submit a complaint or a separate safeguarding report with confidentiality limits and anti-retaliation access boundaries explained  
**So that** my report is recorded as one case without creating a finding, sanction or external report, and my supervisor sees only the permitted minimum

**Priority:** P1  
**Independent test:** Submit the same complaint twice with one intent id: one case exists; a supervisor query returns only the permitted minimum; no finding or external contact is created  
**Covers:** `BP-EMPLOYMENT-GRIEVANCE-001`, `BP-EMPLOYMENT-COMPLAINT-INTAKE-001`, `BP-EMPLOYMENT-SAFEGUARDING-REPORT-001`  
**Acceptance scenarios:** see US-16.1 under Acceptance Criteria

### US-16.2: Investigate and record a reasoned finding separately
**As a** conflict-checked investigator and authorized finding officer  
**I want to** open an investigation, record the employee's response and evidence provenance, and record a finding only as a separate human act  
**So that** allegations, sentiment and history never predetermine guilt and a model score never creates a finding

**Priority:** P1  
**Independent test:** Complete an investigation; no finding exists until a finding officer with current authority records one with evidence version and notice  
**Covers:** `BP-EMPLOYMENT-INVESTIGATE-001`, `BP-EMPLOYMENT-FINDING-001`  
**Acceptance scenarios:** see US-16.2 under Acceptance Criteria

### US-16.3: Commit a high-impact decision only through the approved process
**As an** accountable decision-maker  
**I want to** commit a sanction, dismissal or redundancy only after evidence, employee response or accommodation, reasons and appeal gates are satisfied  
**So that** no category, allegation, absence, cost estimate or model score decides a person's employment

**Priority:** P1  
**Independent test:** Attempt dismissal from an allegation category with no employee response; the transition is refused and the case evidence is preserved  
**Covers:** `BP-EMPLOYMENT-DECIDE-001`, `BP-EMPLOYMENT-DISMISS-001`, `BP-EMPLOYMENT-REDUNDANCY-001`, `BP-EMPLOYMENT-TERMINATION-001`  
**Acceptance scenarios:** see US-16.3 under Acceptance Criteria

### US-16.4: Appeal and restore without erasing history
**As an** affected employee and independent appeal reviewer  
**I want to** appeal a decision to a reviewer who is not the deciding actor and, if upheld, receive a remedy as a new linked transition  
**So that** the original finding, response, reasons and consequences stay versioned and revoked security grants are not silently recreated

**Priority:** P1  
**Independent test:** The deciding actor cannot open the appeal; a successful appeal creates a new restoration transition and does not recreate revoked grants  
**Covers:** `BP-EMPLOYMENT-APPEAL-001`, `BP-EMPLOYMENT-RESTORE-001`  
**Acceptance scenarios:** see US-16.4 under Acceptance Criteria

### US-16.5: Process other employment endings under the actual contract
**As a** HR administrator  
**I want to** record resignation, contract end, retirement, death closure or transfer on the actual employee, contract and jurisdiction basis  
**So that** no unexplained absence, local clock, age field, unverified report or identifier change ends or moves employment

**Priority:** P2  
**Independent test:** Mark an employee absent for 30 days; no resignation, dismissal or contract end is created; a verified resignation creates a distinct resignation transition  
**Covers:** `BP-EMPLOYMENT-RESIGN-001`, `BP-EMPLOYMENT-CONTRACT-END-001`, `BP-EMPLOYMENT-RETIRE-001`, `BP-EMPLOYMENT-DEATH-CLOSE-001`, `BP-EMPLOYMENT-TRANSFER-001`  
**Acceptance scenarios:** see US-16.5 under Acceptance Criteria

### US-16.6: Coordinate exit duties, protect wages and contain prototype HR routes
**As a** school administrator and payroll officer  
**I want** an effective exit to revoke access at the next protected boundary while payslip access, asset handover and retention are tracked as separate work items, and no debt or allegation to hold wages automatically  
**So that** exit is safe, lawful and auditable; prototype HR routes cannot imply released behavior

**Priority:** P1  
**Independent test:** Record an exit effective now; the next protected request is denied while payslip access remains; a disputed debt creates no wage hold  
**Covers:** `BP-EMPLOYMENT-EXIT-CUSTODY-001`, `BP-EMPLOYMENT-WAGE-RIGHTS-001`, `BP-BLUEPRINT-0246-001`  
**Acceptance scenarios:** see US-16.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0246-001`): The platform MUST enumerate prototype HR and payroll HTTP, job, export and provider paths and MUST deny and not advertise every unadmitted operation; legitimate success and adverse evidence behind containment is required separately before conformance. Proven by 1 acceptance criterion: `BP-BLUEPRINT-0246-AC-001`.
- **FR-002** (`BP-EMPLOYMENT-APPEAL-001`): The platform MUST receive and resolve an employment appeal through the approved independent human review; the deciding actor MUST NOT silently self-review a conflicted appeal, and the original finding or decision, the permitted response, the reasons and the effective consequence MUST remain versioned. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-APPEAL-AC-001`.
- **FR-003** (`BP-EMPLOYMENT-COMPLAINT-INTAKE-001`): The platform MUST record a protected complaint as one case per intake intent (duplicate intake preserves one case identity), show ordinary supervisors only the permitted minimum, and MUST NOT create a finding, sanction or external report from submission. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001`.
- **FR-004** (`BP-EMPLOYMENT-CONTRACT-END-001`): The platform MUST process a contract ending under its exact effective terms and competent legal policy; a local clock or a missing document MUST NOT auto-dismiss, and renewal, dispute and required notice MUST be checked against the bound contract without rewriting history. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-CONTRACT-END-AC-001`.
- **FR-005** (`BP-EMPLOYMENT-DEATH-CLOSE-001`): The platform MUST record a verified death-related closure with minimum sensitive data and separately authorized estate and payroll handling; an unverified report MUST NOT terminate accounts or redirect pay, and no succession policy is invented. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-DEATH-CLOSE-AC-001`.
- **FR-006** (`BP-EMPLOYMENT-DECIDE-001`): The platform MUST commit a high-impact employment decision only through the actual approved human, legal and accommodation process; a finding or category MUST NOT select a sanction automatically, and stale authority, a missing employee response or an unresolved required review MUST block the decision while preserving case evidence. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-DECIDE-AC-001`.
- **FR-007** (`BP-EMPLOYMENT-DISMISS-001`): The platform MUST process dismissal only through the exact competent human and legal decision and the employee-rights workflow; a conduct category, allegation or absence MUST NOT authorize it, and evidence, response or accommodation, reasons and appeal MUST be present before the effective transition. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-DISMISS-AC-001`.
- **FR-008** (`BP-EMPLOYMENT-EXIT-CUSTODY-001`): The platform MUST, at an effective exit, revoke the specified access at the next protected boundary, preserve authorized payslip access and indeterminate payroll recovery, and report each asset, handover and retention work item separately and resumably under interruption. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-EXIT-CUSTODY-AC-001`.
- **FR-009** (`BP-EMPLOYMENT-FINDING-001`): The platform MUST record a finding only by a human with current authority citing a specific evidence version and notice, separate from allegation, investigation and action, with correction and appeal lineage; a completed investigation or model score MUST NOT create a finding. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-FINDING-AC-001`.
- **FR-010** (`BP-EMPLOYMENT-GRIEVANCE-001`): The platform MUST record allegation and sentiment history without producing guilt, sanction or external notification, route the case to a restricted reviewer with distinct investigation, decision and appeal states, and state confidentiality limits and retaliation protections. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-GRIEVANCE-AC-001`.
- **FR-011** (`BP-EMPLOYMENT-INVESTIGATE-001`): The platform MUST open an investigation only with conflict-checked actors and minimum evidence access, keep the employee's permitted response or accommodation and each evidence item's provenance attributable, and MUST NOT let allegations, sentiment or history predetermine guilt. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-INVESTIGATE-AC-001`.
- **FR-012** (`BP-EMPLOYMENT-REDUNDANCY-001`): The platform MUST process redundancy only through the separately approved lawful selection and consultation path; a role label, cost estimate or model score MUST NOT decide it, and configured evidence, response or accommodation, reasons and appeal gates MUST be satisfied. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-REDUNDANCY-AC-001`.
- **FR-013** (`BP-EMPLOYMENT-RESIGN-001`): The platform MUST record an attributable resignation under the actual contract, jurisdiction and response policy; a message or unexplained absence MUST NOT constitute resignation, and verified employee intent, effective date and linked exit duties MUST be preserved without guessed notice periods. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-RESIGN-AC-001`.
- **FR-014** (`BP-EMPLOYMENT-RESTORE-001`): The platform MUST implement an authorized restoration or remedy as a new employment transition linked to the appeal or correction; it MUST NOT erase the prior audit trail or silently recreate revoked security grants, and employment, access, custody and payroll remedies MUST be reconciled separately. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-RESTORE-AC-001`.
- **FR-015** (`BP-EMPLOYMENT-RETIRE-001`): The platform MUST process retirement on the actual employee, contract and jurisdiction basis; an age field alone MUST NOT terminate employment, and verified intent or lawful authority and the applicable terms MUST be retained with independent payroll, custody and access reconciliation. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-RETIRE-AC-001`.
- **FR-016** (`BP-EMPLOYMENT-SAFEGUARDING-REPORT-001`): The platform MUST record a safeguarding report separately from an HR complaint under the actual safety and reporting policy, keep urgent human escalation and lawful evidence custody explicit and separately authorized, and MUST NOT contact an external authority automatically from a complaint category. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001`.
- **FR-017** (`BP-EMPLOYMENT-TERMINATION-001`): The platform MUST keep exit types distinguishable: a resignation MUST NOT execute dismissal or severance defaults, and an involuntary exit MUST require authorized evidence, reason, employee response, appeal and effective policy. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-TERMINATION-AC-001`.
- **FR-018** (`BP-EMPLOYMENT-TRANSFER-001`): The platform MUST record an employment transfer under the actual contract and current source and destination authority; changing department or school identifiers MUST NOT transfer employment terms or compensation implicitly, and effective terms, consent or legal requirements and prior history MUST remain attributable. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-TRANSFER-AC-001`.
- **FR-019** (`BP-EMPLOYMENT-WAGE-RIGHTS-001`): The platform MUST NOT place an automatic hold on wages or lawful records because of a disputed debt, missing asset or allegation; any lawful recovery MUST be a separately approved process with purpose, reason and appeal. Proven by 1 acceptance criterion: `BP-EMPLOYMENT-WAGE-RIGHTS-AC-001`.

### Cross-cutting Requirements

- **FR-020**: Every employment case operation MUST be authorized by explicit capability plus case-level relationship (investigator, finding officer, decision-maker, appeal reviewer) with conflict checks evaluated at effect time; role labels such as ADMIN, PRINCIPAL or HR never confer case access.
- **FR-021**: Complaint, grievance, safeguarding report, investigation, finding, decision, appeal and restoration MUST be distinct persisted states with distinct actors; no operation may advance two states in one request.
- **FR-022**: No country-specific notice period, severance, retirement age or documentation rule is built into the product; each is a policy-version input supplied by competent authority, and absent policy keeps the dependent operation disabled.
- **FR-023**: Every transition MUST append a versioned audit fact in the same transaction and MUST NOT write evidence text, allegation text or compensation values to logs, metrics or telemetry.

### Global acceptance contract (register cells, `BP-GLOBAL-AC-001`..`013`)

PRODUCT_SPEC section 6 makes each `BP-GLOBAL-AC-0NN` cell of `PRODUCT_REQUIREMENT_REGISTER.csv` binding per requirement: `APPLIES` (A) creates an evidence obligation that this feature MUST discharge for that requirement, and `PENDING` (P) blocks approval and activation of the named profile until a competent decision settles applicability. This file asserts no `N/A`; a bare "where applicable" is not traceability (`BP-GLOBAL-AC-013`). Cells are copied from the register and MUST be re-copied if the register changes through a governed rebind.

| Requirement | Kind | Profile | 001 | 002 | 003 | 004 | 005 | 006 | 007 | 008 | 009 | 010 | 011 | 012 | 013 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0246-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-APPEAL-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-COMPLAINT-INTAKE-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-CONTRACT-END-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-DEATH-CLOSE-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-DECIDE-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-DISMISS-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-EXIT-CUSTODY-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-FINDING-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-GRIEVANCE-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-INVESTIGATE-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-REDUNDANCY-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-RESIGN-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-RESTORE-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-RETIRE-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-SAFEGUARDING-REPORT-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-TERMINATION-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-TRANSFER-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-EMPLOYMENT-WAGE-RIGHTS-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |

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
| `BP-BLUEPRINT-0246-001`, `BP-EMPLOYMENT-EXIT-CUSTODY-001`, `BP-EMPLOYMENT-GRIEVANCE-001`, `BP-EMPLOYMENT-TERMINATION-001`, `BP-EMPLOYMENT-WAGE-RIGHTS-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-EMPLOYMENT-APPEAL-001`, `BP-EMPLOYMENT-COMPLAINT-INTAKE-001`, `BP-EMPLOYMENT-CONTRACT-END-001`, `BP-EMPLOYMENT-DEATH-CLOSE-001`, `BP-EMPLOYMENT-DECIDE-001`, `BP-EMPLOYMENT-DISMISS-001`, `BP-EMPLOYMENT-FINDING-001`, `BP-EMPLOYMENT-INVESTIGATE-001`, `BP-EMPLOYMENT-REDUNDANCY-001`, `BP-EMPLOYMENT-RESIGN-001`, `BP-EMPLOYMENT-RESTORE-001`, `BP-EMPLOYMENT-RETIRE-001`, `BP-EMPLOYMENT-SAFEGUARDING-REPORT-001`, `BP-EMPLOYMENT-TRANSFER-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- No employment-decision workflow is enabled in FIRST_SCHOOL_PORTAL_V1: the profile does not collect HR records or national ID and has no HR or payroll rows; this feature specifies the full-scope target and its proofs.
- Jurisdiction rules (notice, consultation, appeal bodies, retention, mandatory reports) are owned by counsel and the school (LB-08); the product supplies the process mechanism only.
- The accountable decision-maker, investigator and appeal reviewer are always natural persons; the product never assigns these roles by title.
- Payroll calculation and bank export are owned by [Feature 29 — Payroll](feature-29-payroll.md); this feature only requires that employment decisions cannot silently alter wages and that exit work items link to payroll reconciliation.
- Access revocation reuses the existing offboarding mechanism (`staff-offboarding.helper.ts`: roles, sessions, assignments in one serializable transaction); this feature triggers it from an effective exit transition rather than from a free-form status edit.
- The prototype `staff.employment_status`, `termination_date` and `termination_reason` columns exist and may be written by `PATCH /staff/:id`; they are treated as legacy inventory, not as an approved process.

## Edge Cases

- A complaint names a supervisor who is also the line manager of the reviewer: the reviewer is conflicted and cannot view the case; the case is reassigned.
- Complaint submitted twice after a lost response: one case identity.
- An investigation finishes and a model or rule proposes a sanction: it is shown as a human-readable suggestion only if policy allows, never persisted as a decision.
- The employee does not respond within the response window: the decision stays blocked until the policy-defined waiver step is recorded by a human; silence is not consent.
- A decision-maker's authority is revoked between draft and commit: commit refuses (stale authority).
- An appeal is filed by a person other than the affected employee without a recorded representative: refused.
- The appeal reviewer is the original decider or reports to them: conflicted; blocked.
- Restoration after a dismissal: access grants are not recreated; a separate, authorized grant issuance is required.
- An employee is absent without leave: no resignation or dismissal is created; an attendance fact is not a decision.
- Contract end date passes with a renewal dispute open: no automatic termination.
- A death is reported by an unverified message: accounts stay active and pay does not move until verification and distinct custody authority.
- Transfer to another school in the same group: employment terms do not move implicitly; consent and effective terms are recorded.
- Exit effective-now while a payroll run is in flight: access is revoked at the next boundary; payroll reconciles separately; payslip access continues.
- A debt or missing asset is recorded against an employee: no wage hold is created; a recovery request needs its own approval and appeal.

## Success Criteria

- **SC-001**: For every one of the 19 requirements, an automated negative test shows the forbidden shortcut (category, absence, age, message, model score, identifier change, debt) leaves employment state unchanged.
- **SC-002**: Distinct states: no single API call advances more than one of complaint, investigation, finding, decision, appeal, restoration (verified by a state-machine test over the full transition table).
- **SC-003**: After an effective exit, 100% of tested protected endpoints deny at the next request while payslip document access (when enabled) still works.
- **SC-004**: Complaint intake replay with the same intent id across 50 concurrent requests yields exactly one case.
- **SC-005**: No log, metric, trace or audit payload contains allegation, evidence or compensation text (scan test).

- **SC-006**: All 19 acceptance criteria owned by the five graph tasks (see Test Coverage Map) are reachable from a passing executable anchor, and a mutation that removes the guarded predicate fails that anchor.

---

## Data Ownership & Isolation

Employment cases are staff-entered protected data; the backend uses `service_role` which bypasses RLS, so every predicate is explicit (CLAUDE.md rule 8).

| Rule | Requirement |
|------|-------------|
| **Tenant and school** | Every table has `tenant_id` and the employing leaf `organization_id`; every query predicates both from the verified principal. A transfer changes the employing leaf only through a transfer transition. |
| **Case relationship** | Read and write of case content requires a current case role (complainant, reviewer, investigator, finding officer, decision-maker, appeal reviewer, representative). Absence of the role returns `404`. |
| **Conflict check** | At effect time the actor must not be the subject, the subject's direct line manager (when policy says so), a named party, or the decider of the challenged decision. |
| **Supervisors** | Supervisors see only `{case_exists_for_my_report: boolean, status}` where policy permits; never the allegation or complainant identity. |
| **Delegation ceiling** | A grantor can issue an employment-case capability only at a scope and level it holds itself, and never the appeal-review capability for a decision it made. |
| **Platform operators** | No routine access to case content; exceptional support disclosure is audited by a separate authority. |
| **Denials** | Logged by operation id and scope class only. |

---

## Key Entities

- **EmploymentCase**: a protected case of kind `COMPLAINT | GRIEVANCE | SAFEGUARDING_REPORT` with confidentiality limits and retaliation-protection flags.
- **Investigation**: opened for a case with conflict-checked actors and an evidence access list.
- **EvidenceItem**: attributable evidence with provenance, version and access list.
- **EmployeeResponse**: the permitted response or accommodation request, with timestamps.
- **Finding**: a reasoned human finding bound to an evidence version, notice, correction and appeal lineage.
- **EmploymentDecision**: a high-impact outcome (sanction, dismissal, redundancy) with required gate checklist and effective time.
- **Appeal / AppealOutcome**: independent review with reasons; versioned.
- **Restoration**: a new transition linked to the appeal or correction.
- **EmploymentTransition**: kind `RESIGNATION | CONTRACT_END | RETIREMENT | DEATH_CLOSURE | TRANSFER | DISMISSAL | REDUNDANCY` with effective terms and basis reference.
- **ExitWorkItem**: access revocation, handover, asset reconciliation, payroll reconciliation, retention, document access; each independently resumable.
- **WageRightsGuard**: invariant that no case, debt or asset record creates a payroll or record hold; recovery is a separate approved process.
- **PolicyVersion (employment)**: jurisdiction and contract policy values supplied by competent authority.

---

## API Requirements

All operations: NestJS only, class-validator DTOs, OpenAPI documented, `Idempotency-Key`/`intent_id` required on every mutation, lists capped at 100 (default 25, keyset), `401` unauthenticated, `404` for out-of-scope or missing case role, `403` for known-resource capability denial where existence is not secret, `409` stale base or state conflict, `422` missing gate (reason enumerates the missing gates), `429` rate limit.

| Method | Path | DTO | Result | Authorization predicate |
|--------|------|-----|--------|--------------------------|
| `POST` | `/employment/complaints` | `CreateComplaintDto {subject_ref?, summary_short, intent_id}` | `201 CaseStatusDto` | `employment.complaint.create` (any staff principal) plus tenant+school |
| `POST` | `/employment/safeguarding-reports` | `CreateSafeguardingReportDto {summary_short, urgency, intent_id}` | `201` | `employment.safeguarding.report` |
| `GET` | `/employment/cases/mine` | `PageQueryDto` | `200 Page<CaseStatusDto>` | complainant projection only |
| `POST` | `/employment/cases/{id}/investigations` | `OpenInvestigationDto {investigator_ids[]}` | `201` | `employment.investigation.open` plus conflict check |
| `POST` | `/employment/cases/{id}/responses` | `EmployeeResponseDto` | `201` | subject or recorded representative |
| `POST` | `/employment/cases/{id}/findings` | `RecordFindingDto {evidence_version, reasons, notice_ref, base_version, intent_id}` | `201` | `employment.finding.record` plus current case role |
| `POST` | `/employment/cases/{id}/decisions` | `CommitDecisionDto {kind, reasons, gates_checked[], effective_at, intent_id}` | `201` or `422 {missing_gates}` | `employment.decision.commit`; all gates satisfied |
| `POST` | `/employment/decisions/{id}/appeals` | `FileAppealDto` | `201` | subject or representative |
| `POST` | `/employment/appeals/{id}/outcome` | `AppealOutcomeDto {outcome, reasons}` | `200` | `employment.appeal.review`; reviewer != decider |
| `POST` | `/employment/decisions/{id}/restorations` | `RestorationDto {remedies[]}` | `201` | `employment.restore.apply`; new transition |
| `POST` | `/employment/transitions` | `CreateTransitionDto {kind, staff_id, basis_ref, effective_at, intent_id}` | `201` or `422` | `employment.transition.record`; kind-specific gates |
| `GET` | `/employment/transitions/{id}/exit-work-items` | `PageQueryDto` | `200` | `employment.exit.read` |
| `POST` | `/employment/exit-work-items/{id}/complete` | `CompleteWorkItemDto` | `200` | `employment.exit.complete`; each item separately |
| `GET` | `/employment/cases/{id}` | none | `200 CaseWorkspaceDto` (fields filtered by the caller's case role) | current case role, conflict check at read; otherwise `404` |
| `GET` | `/employment/cases/{id}/evidence` | `PageQueryDto` | `200 Page<EvidenceItemDto>` (only items on the caller's access list; subject sees only items flagged disclosable) | case role + item access list |
| `POST` | `/employment/cases/{id}/evidence` | `AddEvidenceDto {provenance, body, disclosable_to_subject, intent_id}` | `201` new version (append-only) | `employment.evidence.add` + investigator case role |
| `POST` | `/employment/cases/{id}/roles` | `AssignCaseRoleDto {principal_id, role, reason, intent_id}` | `201` or `409 CONFLICTED_ACTOR` | `employment.case.assign`; conflict check of the assignee at effect time; never the appeal reviewer for the decider |
| `POST` | `/employment/cases/{id}/response-waivers` | `RecordResponseWaiverDto {policy_version, reason, intent_id}` | `201` | `employment.response.waive`; only when the bound policy defines a waiver step; silence is never a waiver |
| `POST` | `/employment/safeguarding-reports/{id}/escalations` | `EscalateSafeguardingDto {route, reason, intent_id}` | `201` (records the human escalation; contacts no external authority itself) | `employment.safeguarding.escalate`, separately granted |
| `POST` | `/employment/findings/{id}/corrections` | `CorrectFindingDto {reasons, evidence_version, base_version, intent_id}` | `201` new linked finding version | `employment.finding.record` + current case role |
| `GET` | `/employment/supervision/case-signals` | `PageQueryDto` | `200 Page<{case_exists_for_my_report, status}>` | supervisor relationship + policy permits; no allegation, complainant or evidence fields in the schema |
| `GET` | `/employment/cases/{id}/my-file` | none | `200` the subject's own case file with third-party data redacted | subject or recorded representative; LB-08 rights matrix decides availability |

Rate limits (provisional planning values until LB-34 calibration, see the rate-limit contract below): intake 10/min per principal; decisions and findings 20/min per principal; reads 120/min. The legacy `PATCH /staff/{id}` MUST reject `employment_status`, `termination_date` and `termination_reason` writes once these operations are admitted (see Blueprint Reconciliation C1). Prototype HR and payroll routes that are not admitted are absent from the artifact (`BP-BLUEPRINT-0246-AC-001`).

**Rate-limit contract (SECURITY_SPEC 1.2; applies to every operation above).** Limits are keyed by the verified principal, `tenant_id` and `catalogue_operation_id` (anonymous or pre-principal routes by normalized trusted-proxy IP plus route), never by the caller-controlled `X-BrightPath-Surface` header. Counters are atomic and shared across Vercel instances; a counter-store failure fails closed with `503` and never resets a caller to zero. An exceeded limit answers `429` with `Retry-After` and the shared error envelope, and its body never reveals whether an account, case or resource exists. Numeric values stated in this file are provisional planning values; the enforced numbers are the ones LB-34 calibrates for a school behind one shared NAT and records in the release profile, and a load/abuse test MUST show legitimate catch-up succeeds while one actor cannot exhaust another actor's budget. Each `429` increments a per-operation counter (no identifiers in labels).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal only (React 18 + MUI v7); no native screen. Shown only when operations are admitted and the principal holds the capability.

- **Report a concern** (any staff): short form that separates "complaint" from "safeguarding report", plain-language confidentiality limits, retaliation protection notice, no free-text field for third-party identifiers beyond need. States: loading, empty, error (plain, non-blaming), denied, offline ("Online required; nothing is saved here"), success (case status chip only).
- **My concerns**: status only; no allegation text of others.
- **Case workspace** (restricted reviewer): tabs Evidence, Responses, Investigation, Findings, Decisions, Appeals, Exit; each tab has denied and empty states; decision commit button disabled with the missing gates listed.
- **Staff detail** (existing `StaffDetails`, `StaffManagement`): the termination/status field is read-only and shows the current employment transition, not an editable text box.
- **Exit checklist**: work items with independent status and retry; interrupted state is visible and resumable.
- **Accessibility**: WCAG 2.2 AA; no color-only status; error summary announced; focus management in dialogs; text scaling to 200%; neutral wording that does not presume guilt.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

New tables via `supabase/migrations/YYYYMMDDHHMMSS_*.sql`, each with `tenant_id` and `organization_id` not null, RLS with `USING` and `WITH CHECK` for non-bypass roles, indexes, and a restore path. Prototype `staff` columns stay as inventory.

| Table | Key columns | Constraints |
|-------|-------------|-------------|
| `employment_cases` | `id`, `kind`, `reporter_principal_id`, `subject_staff_id?`, `status`, `intent_id`, `confidentiality_limits`, `created_at` | unique `(tenant_id, organization_id, reporter_principal_id, intent_id)` |
| `employment_case_roles` | `case_id`, `principal_id`, `role`, `effective_from`, `effective_to`, `conflict_checked_at` | no overlapping role per (case, principal) |
| `employment_evidence_items` | `case_id`, `version`, `provenance`, `body_encrypted`, `access_list` | append-only |
| `employment_responses` | `case_id`, `staff_id`, `kind`, `body_encrypted`, `received_at` | append-only |
| `employment_findings` | `case_id`, `finding`, `evidence_version`, `notice_ref`, `author`, `prev_finding_id` | append-only; versioned correction |
| `employment_decisions` | `case_id`, `kind`, `gates jsonb` (validated by schema), `reasons`, `effective_at`, `decided_by` | cannot insert unless required gate rows exist (check via trigger or service transaction) |
| `employment_appeals` | `decision_id`, `filed_by`, `reviewer_id`, `outcome`, `reasons` | `reviewer_id <> decided_by` |
| `employment_transitions` | `staff_id`, `kind`, `basis_ref`, `effective_at`, `linked_decision_id?`, `prior_transition_id?` | append-only history |
| `employment_exit_work_items` | `transition_id`, `kind`, `status`, `attempt`, `last_error_category` | each item unique per (transition, kind) |
| `employment_policy_versions` | jurisdiction and contract policy values | immutable once approved |

`gates` is validated JSON only for the checklist; status, authority and relationships are relational columns (BP-JSON-EXTENSION-BOUNDARY-AC-001). Money values (final pay) are owned by payroll with explicit currency and exact decimals; verify `@db.Date` versus `@db.Timestamptz` on the correct model before any date predicate.

---

## Security, Privacy & Offline

| Threat | Control |
|--------|---------|
| Retaliation through visibility of a complaint | Supervisor projection is minimal; complainant identity restricted; access to case content logged with a separate authority reviewing. |
| Automated sanction | No code path derives a decision from category, history, sentiment, absence, age or model score; static and data-flow tests. |
| Self-review of appeal | `reviewer_id <> decided_by` constraint plus service check. |
| IDOR on case/evidence ids | Tenant, school and case-role predicates; `404`. |
| Free-form status edit bypass | Legacy `employment_status` write path closed. |
| Wage withholding by side effect | `WageRightsGuard`: payroll and record reads/writes carry no dependency on case, debt or asset tables. |
| Log leakage | No allegation/evidence text, names or compensation in logs, traces or telemetry; PII mask at the logger. |

**PII classes**: allegation text, evidence, employee responses, accommodation (may reveal health), compensation, national identifiers. Encrypted at rest; excluded from search and exports unless a separate export operation is admitted.

**Audit events** (atomic with the write): `employment.case.created`, `employment.investigation.opened`, `employment.finding.recorded`, `employment.decision.committed`, `employment.decision.refused{missing_gates}`, `employment.appeal.filed|resolved`, `employment.restoration.applied`, `employment.transition.recorded`, `employment.exit.item.completed`, `employment.access.denied`.

**Offline**: online-only. No case content on devices (no Drift, service worker, IndexedDB or localStorage). Native HR surfaces would need their own threat model and profile row.

---

## Non-Functional Requirements

Provisional targets, frozen from measurement per OWNER-UX-001 (not waivers):

| Area | Requirement |
|------|-------------|
| Latency (p95) | intake <= 400 ms; finding/decision commit <= 600 ms (includes in-transaction audit and gate checks); case read <= 400 ms; exit work-item list <= 300 ms. |
| Size | lists <= 100 rows; case payload <= 60 KB gzip; evidence bodies bounded by policy (default limit 20,000 characters per item). |
| Portal budget (2-3 GB RAM Android, 3G-class link) | report-a-concern route adds <= 50 KB gzip; interactive within the frozen LB-24 budget; usable at 200% text scale. |
| Scale | per school up to 150 staff and 500 cases; per tenant 10x; indexes on `(tenant_id, organization_id, status)` and case role lookups. |
| Concurrency | concurrent findings or decisions on one case serialize on `(case_id, version)`; the loser gets `409`. |
| Availability, RPO/RTO | OWNER-OPS-001-TARGETS evidence-gated target only (RTO 4 h / RPO 24 h claimable only while the backup heartbeat is green (<= 26 h since last success), a real-artifact restore receipt on the production topology is <= 35 days old and paper registers run until PITR is live); until that evidence exists no RTO/RPO figure is stated to a school or in release documents; a decision acknowledged to the client is durable (committed in the same transaction as its audit fact). |
| Localisation | any Unicode script and RTL for names and text; no first/last assumptions (BP-LOCALE-NAMES-001); dates use school-local civil dates versus instants; no universal age, notice or severance. |
| Accessibility | WCAG 2.2 AA; neutral, plain language; accommodation request is available at every step. |
| Retention | per approved `employment_policy_versions`; legal hold overrides deletion; no default period invented. |

---

## Observability & Operations

- **Logs** (redacted): `catalogue_operation_id`, `request_id`, `intent_id`, tenant, school, case kind, state transition, outcome, missing-gate names. Never allegation, evidence, response, accommodation or compensation text.
- **Metrics**: `employment_case_created_total{kind}`, `employment_decision_refused_total{missing_gate}`, `employment_stale_authority_total`, `employment_conflicted_actor_denied_total`, `employment_exit_item_age_seconds` (oldest incomplete), latency histograms.
- **Traces**: one span per transition with child spans for gate checks and audit write.
- **Alerts and SLO**: page on any decision committed without all gate rows (must be zero; any occurrence is an invariant breach); ticket on exit work items older than the approved threshold (recommended default 72 h for access revocation items, 10 school days for asset/handover items; OPEN below) and on payroll-reconciliation items stuck indeterminate; alert on denial spikes by one principal.
- **Audit**: events under Security; case content is never in audit payloads.
- **Runbook**: wrong decision committed (appeal and restore path); suspected retaliation; stuck exit item; dual-actor conflict discovered late; death-report verification.
- **Support tooling**: support sees ids and states only; no case text.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation and recovery |
|---------|-----------|------------------------|------------------------------|
| Network loss on complaint submit | timeout | "Not confirmed. Retry sends the same request." No local copy. | Same `intent_id` returns the stored case. |
| Duplicate/concurrent intake | unique key | Same case | One row. |
| Partial write (decision row, audit fails) | transaction error | Fails, retryable | All of decision, gates, audit and idempotency rows roll back. |
| Concurrent finding/decision edits | `409` | "Case changed; review the latest version." | Reload; prior versions preserved. |
| Lost response after decision commit | client cannot confirm | Pending notice | Retry returns the stored decision; effects (access revocation) are driven by the durable transition, not by the retry. |
| Authority revoked mid-flow | effect-time check | Refusal | Draft preserved; reassign decider. |
| Conflict discovered after a view | conflict check at read and effect | Access removed; case reassigned | Audit shows the prior access; no deletion. |
| Provider outage during notices/payslip | provider error | Notice shown as pending in portal | Outbox retries with same operation identity; no blind resend. |
| Exit interrupted | work-item status | Remaining items visible | Each item resumes independently; revocation already effective stays effective. |
| Payroll indeterminate | reconciliation state | "Payment being confirmed" | Restricted reconciliation resolves the original identity; no rollback is fabricated. |
| Worker death during a scheduled effective-time job | lease expiry | None | Another instance claims the expired generation, rechecks authority, completes once. |

---

## Rollout, Migration & Feature Flags

- **Gating**: no catalogue operation id exists yet (LB-09); operations are `NOT_LISTED` and absent from production artifacts (LB-06-F15). Enabling needs a signed profile, counsel policy values and a written owner receipt per transition to `ENABLED` (LB-10-D10-8).
- **Migration order (expand/contract)**: (1) create new tables with RLS; (2) deploy services writing only new tables; (3) read-only mirror of legacy `employment_status` and termination columns; (4) after verification, close the legacy write path on `PATCH /staff/{id}` (contract); (5) archive legacy columns in a later reviewed migration. Each step reversible or restore-documented.
- **Import**: none automatic; existing `staff` termination data is shown as history `LEGACY_UNVERIFIED` and is never promoted to a decision.
- **Flag and kill switch**: per-operation profile flag plus platform emergency disable (`BP-RELEASE-RECOVERY-001`); disabling stops new transitions and keeps records.
- **Rollback**: roll back to the prior compatible artifact; tables stay (additive); in-flight transitions remain pending and visible.

---

## Dependencies, Risks & Open Questions

**Upstream/downstream**: [Feature 14](feature-14-domain-persistence.md) (schema, RLS), [Feature 15](feature-15-durable-process.md) (audit atomicity, jobs), [Feature 17 — employment relationships](feature-17-employment-relationships.md) (contracts and assignments), [Feature 29 — payroll](feature-29-payroll.md) (final pay), [Feature 30 — principal capabilities](feature-30-principal-capabilities.md) (grants), [Feature 43 — work and leave](feature-43-work-and-leave.md), [Feature 32 — recruitment](feature-32-recruitment.md).

| Risk | Mitigation |
|------|------------|
| Legal variance across countries | Policy-version inputs; no defaults; counsel sign-off before activation. |
| Reviewer conflicts in small schools | Conflict-check with escalation to an external or cross-school reviewer capability (policy-defined). |
| Legacy free-form status edits bypass the process | Close the write path in the contract step; test that `PATCH /staff` ignores/rejects those fields. |
| Evidence confidentiality versus employee right to respond | Evidence access lists with a "disclosable to subject" flag set by the reviewer; audit of every disclosure. |
| Exit coordination partial failures | Independent resumable work items. |

| Open question | Owner | Due |
|---------------|-------|-----|
| Which country-specific notice, consultation and appeal rules apply to the first specialist profile? | Counsel via owner (LB-08) | before activation; matrix target 2026-11-13 |
| Who is the external or cross-school reviewer when a small school lacks an unconflicted reviewer? | School governing body / product owner | profile planning |
| Retention for case files and legal hold periods | Counsel | with the matrix |
| Exit work-item age thresholds for alerting (recommended default: access revocation 72 h, asset/handover/retention 10 school days, payroll reconciliation indeterminate 1 payroll cycle) | Product owner with OWNER-OPS-001 on-call owner | before activation |
| Key custody and rotation for `body_encrypted` columns (recommended default: application-layer envelope encryption via `common/encryption.service.ts` with a tenant-scoped data key, key outside the database, rotation on the OPS-KEYS-001 cadence with re-wrap, decrypt only inside the case-role-checked service path, never in logs or exports) | Owner with security review (OPS-KEYS-001) | before any real case data |
| Accountable owner for employment workflows (a named human; OWNER-DOC-001-Q1 names only the accountable product owner, so this appointment has no decision id yet) | Product owner, through the future HR profile row (decision id to be assigned there) | before activation |

**Global acceptance applicability (OWNER-ONLY, STRUCT-GLOBAL-AC-PENDING; the disposition rule below is decided and binding, the cell values are owner and independent-review acts):** the register holds PENDING cells for `BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012` on this feature's requirements (see Requirements, Global acceptance contract). Owner: product owner with the competent reviewer per PRODUCT_SPEC section 6. Recommended default: activate no atomic requirement of this feature, and cite no control prerequisite of it as satisfied for a dependent row, until each cell is APPLIES (with evidence) or `N/A:<decision-receipt-ref>`; never infer N/A from a feature being disabled. Due: before any profile proposes enabling a requirement of this feature.

**Graph write scope (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared schema, migration, OpenAPI, client-projection and reference-document paths; the module and test paths named in this paragraph are not yet enumerated in STRUCT-MODULE-PATH-WIDEN and need the same per-feature GRAPH-TASKS edit before the owning task starts; executed as governed GRAPH-TASKS edits, not by this file, and not yet landed):** `graph_scope_policy.py` admits a product change only when its path is in the task's exact `write_paths` ("proposal exceeds current graph-declared scope"), and those lists name existing files only. Outside them today: `apps/portal/src/pages/staff/StaffDetails.test.tsx` (D4); every new implementation file named under Code Quality & Consistency that is not in a write path; and the `supabase/migrations/<timestamp>_*.sql` files the Data Model Requirements need (no D3 task of any feature declares a migration path). `new_paths` in `features/anchors/BPA-EMPLOYMENT-PROTECTED-DECISIONS.json` satisfies `check_specs.py` but does not widen graph scope. Owner: graph owner. Recommended default: a governed GRAPH-TASKS rebind adds each exact path to the owning D2-D5 task before that task starts; until then the task cannot be marked IMPLEMENTED, and no criterion may be satisfied by putting its logic or test into an unrelated existing file. Due: before PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS starts.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-10-2** (OWNER-ONLY). Who is the accountable professional owner for counseling case work, and for employment workflows (10, 16)? **Decided value:** Not decided here: the owner names a qualified human through the profile row that first adds counseling or HR (decision ids assigned there). No counseling or HR profile activates without that named person. Stays open, owner-only.
- **O-10-4** (DECIDED). Per-tenant encryption key separation for restricted content (counseling 10, staff case bodies 16, alumni contact partition 50). **Decided value:** Now: the platform envelope with key ids (feature 80 step 2) and an encryption_key_version column on every encrypted table, decrypt only inside the capability-checked service path, never in logs or exports. Before any counseling, HR-case or alumni profile activates, an ADR with OPS-KEYS-001 decides tenant-scoped data keys and crypto-shredding on tenant exit; tables re-encrypt in place. ENCRYPTION_KEY itself is not rotated until a re-encryption procedure exists (OPS-KEYS-001-CUSTODY).
- **O-16-2** (DECIDED). External or cross-school reviewer when a small school lacks an unconflicted reviewer (16; also 43 d, 48 c separation at small schools). **Decided value:** No self-review or self-approval exception. A conflicted step requires a second principal from the group root or the platform-assisted manual procedure; an exception, if ever allowed, is a recorded, audited policy version, never a silent merge. Protected employment decisions do not activate until a named unconflicted reviewer exists.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Test pyramid for this feature. Every acceptance criterion has at least one executable anchor (see Test Coverage Map and `features/anchors/BPA-EMPLOYMENT-PROTECTED-DECISIONS.json`); an anchor is re-pointed to an existing test only when that test is shown to prove the criterion.

| Layer | What is proven here | Where | Canonical check |
|-------|--------------------|-------|-----------------|
| Unit | D2 helper validates the gate checklist schema, the state-machine transition table (no request advances two protected states) and the policy-version input; DTO specs for every request body. | D2 policy-helper spec; DTO specs; pure helpers | `pnpm --filter backend test -- <file>` |
| Integration (real PostgreSQL) | Real-PostgreSQL cases: unique `(tenant, school, reporter, intent_id)` intake key; `reviewer_id <> decided_by` constraint; decision insert refused without gate rows; append-only evidence/finding tables reject UPDATE/DELETE; rollback of business+audit+idempotency rows on audit failure; RLS policies exercised under a non-bypass role. | D3 service specs plus the Docker-backed canonical run | `node scripts/canonical-backend-verification.mjs run` |
| Contract (OpenAPI / generated clients) | Every new or changed operation appears in `backend/openapi.json`; the TypeScript and Dart projections regenerate with no unexplained diff; a DTO change without regeneration fails. | `backend/openapi.json`, `packages/shared`, `packages/dart-sdk` | `npm run swagger:export` and the `openapi-freshness` CI gate |
| End-to-end (Playwright) | No Playwright journey in the first profile (operations disabled and absent). When a profile enables them: report-a-concern, conflicted-reviewer redirect, decision-blocked-with-missing-gates and exit-checklist resume, each as a Chromium spec. | `apps/portal/e2e` (only when the operation is enabled in a profile) | `pnpm --filter @brightpath/portal exec playwright test --project=chromium <spec>` |
| Device (Flutter integration) | Not applicable: no native screen and no offline portion (online-only); recorded as `NOT_APPLICABLE` with the reason, to be re-opened if a native HR surface is ever specified. | `apps/flutter/integration_test` | `cd apps/flutter && flutter test integration_test` |
| Load / performance | k6 scenario for intake bursts (50 concurrent replays of one intent) and decision commit under 20 concurrent writers; p95 targets from the Non-Functional section, frozen after LB-24 measurement. | k6 scripts under `k6/` or `load-tests/` | `k6 run <script>`; thresholds frozen from LB-24 measurement |
| Security (authz, IDOR, isolation negatives) | IDOR on case/evidence/decision ids across tenant, sibling school and case role; supervisor projection leak test; self-review of appeal; stale-authority commit; forbidden shortcut matrix (category, absence, age, message, model score, identifier change, debt) leaves state unchanged; log/metric scan for allegation or compensation text. | D5 acceptance spec plus D3/D4 negative cases | canonical backend run; pentest profile on a non-production target only |

**Coverage and mutation expectations**

- Mutation targets: remove the conflict check; remove the `reviewer_id <> decided_by` guard; allow a decision without gate rows; let a finding be created from an investigation completion; re-enable the free-form `employment_status` write; make the wage guard read case tables. Each mutation must fail at least one named anchor.
- Coverage: the touched backend files meet the 99/99/99/81 gate; branch coverage specifically includes each gate refusal path.
- Every authorization predicate (tenant, school, resource, relationship, capability) has a negative test that fails when the predicate is removed; a superset test never clears an adverse module on its own.
- Every status-code and error-code branch named in API Requirements has a test; error codes are registered in `ErrorCode` before use.

**Gates that must pass before the feature is reported done**

1. `docker info` shows a live daemon (a dead daemon makes the backend run exit 0 with an empty log); then `node scripts/canonical-backend-verification.mjs run` followed immediately by `... check`. Coverage gate 99/99/99/81 (lines/statements/functions/branches).
2. `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only, so unit tests do not catch deploy-build type errors) and the structural gates (god-file caps: service <= 200 lines, controller <= 150, portal src <= 300, Flutter lib <= 200).
3. OpenAPI freshness: `cd backend && npm run swagger:export`, then regenerate the TypeScript and Dart projections through the pinned scripts and review the whole diff (CI gate `openapi-freshness`).
4. Semgrep invariants ratchet: `bash scripts/semgrep-invariants-ratchet.sh` (finding count may not exceed `.semgrep-baseline`).
5. Portal (when a portal file changes): `pnpm --filter @brightpath/portal test` and the type check of every touched portal file.
6. Specification contract: `python3 -B features/check_specs.py <repo-root> BPA-EMPLOYMENT-PROTECTED-DECISIONS` exits 0.
7. Mutation proof recorded per guard (revert the guard, watch the anchor fail, restore, watch it pass) and the round entry in `scripts/masterpiece/state.json` carries the `spec_clauses` the feature satisfies.

---

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-----------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| Create complaint / safeguarding report | Forged subject or reporter id: identity from verified principal only | Altering report after submit: append-only versions | Reporter denies filing: audit fact with intent id | Allegation text in logs: redaction, encrypted body | Report flooding: rate limit 10/min/principal | Supervisor reads case via role label: case-role predicate |
| Record finding / commit decision | Decider impersonation: capability + case role at effect time | Editing past finding: new version only | Decision denial: audited with gate checklist | Evidence leakage to subject beyond disclosable flag: access lists | Lock contention: optimistic `409`, bounded transaction | Self-approval: separation-of-duties constraint |
| File / resolve appeal | Representative spoofing: recorded representative only | Changing original decision: versioned, never overwritten | Appeal denial: audit | Reasons leak: restricted read | Appeal spam: one open appeal per decision | Decider reviews own appeal: constraint + check |
| Record transition / exit work items | Forged basis reference: basis must resolve in tenant | Backdating effective time: policy window + audit | Employee denies resignation: verified intent artifact | Compensation in logs: redaction | Stuck job: lease + retry with same identity | Payroll hold via side effect: WageRightsGuard test |

**OWASP mapping**

- ASVS V4 (access control): V4.1 least privilege, V4.2 operation-level checks, V4.3 admin interfaces; V8 data protection (encrypted bodies, no logging); V7 error handling and logging; V13 API.
- API Top 10 2023: API1 BOLA (case/evidence ids), API3 property-level authorization (supervisor projection, no mass assignment of `status`), API5 function-level authorization (capability per operation), API6 sensitive business flows (decision commit rate limit and gates).

**SAST / DAST / Semgrep**

- Semgrep invariants touched: `brightpath-invariants.yml` tenant-predicate and unchecked-write rules apply to every new query; add a rule forbidding writes to `staff.employment_status` outside the transition service, ratcheted via `.semgrep-baseline`.
- No DAST in the first profile (operations absent); pentest profile against a non-production target covers IDOR and the shortcut matrix before any enablement.

**Secrets, dependencies and release integrity**

- No secret in code, tests, fixtures, logs or OpenAPI examples; test identities are isolated fixtures (INV-SEC rules). Keys and tokens live only in the matching secret store and rotate on the OPS-KEYS-001 cadence; this feature adds no new secret class unless stated in the feature-specific bullets above.
- No new runtime dependency is expected. If one is proposed it needs a recorded licence check, maintenance status, CVE review against the CVE policy, an exact pinned lockfile entry, and an SBOM line (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`); the portal uses MUI only (no Tailwind), and no WebView or desktop Flutter target is added.
- SBOM and signed release: the change ships inside the exact artifact set bound by the release manifest (ADR-007); it adds no unsigned artifact, and a disabled operation is absent from the artifact (LB-06-F15).
- Least privilege: backend `service_role` is used only through tenant/school/resource-scoped queries; any new database role or grant is listed in the migration and reviewed; browser code receives no provider token (ADR-005).

---

## Code Quality & Consistency

**Layering**: controller (thin; DTO validation by class-validator, capability guard, idempotency interceptor, throttler) -> service (business rules, explicit tenant+school+resource predicates, transaction) -> helper (pure or query helpers, uncapped files named `*-helper.ts` / `*.helper.ts` / `*-guard.ts`). Errors are thrown as `DomainException` with a registered `ErrorCode` (DOMAIN.CATEGORY.SPECIFIC) and rendered through the shared exception filter; no ad-hoc error shapes.

**Reuse (do not re-implement)**

- `backend/src/staff/staff-offboarding.helper.ts` (serializable access-revocation transaction) as the access-revocation work item.
- `common/organization-scope.helper.ts` (`ActorOrganizationScope`, `assertScopeCoversOrganization`) for leaf scope.
- `common/interceptors/idempotency.interceptor.ts` for `Idempotency-Key`; `common/guards/app-throttler.guard.ts` for rate limits; `common/guards/release-admission.guard.ts` for the compiled-but-not-enabled denial.
- `common/errors` (`DomainException`, `ErrorCode`) and `common/filters/http-exception.filter.ts`.
- `common/encryption.service.ts` for encrypted bodies; `common/pii-mask.util.ts` for log redaction.
- `AuditService` for audit facts (atomic with the write per Feature 15).

**Conventions**

- Names follow the sibling modules; files stay under the god-file caps (extract rather than grow); generated files (`apps/portal/src/integrations/supabase/*`, `supabase/config.toml`, generated OpenAPI clients) are never hand-edited.
- Migrations: `YYYYMMDDHHMMSS_description.sql`, RLS on, `tenant_id` on tenant-scoped tables; no schema change outside `supabase/migrations/`.
- Web uses MUI v7 with `sx` or `styled()` only; Flutter (if ever added) uses Material 3/Cupertino; no cross-surface code sharing beyond generated contracts.

**Consistency with sibling features**

- Mirrors the append-only versioning and assignment-predicate pattern of [Feature 10 — Counseling](feature-10-counseling.md).
- Uses the same capability-plus-relationship authorization as [Feature 30 — Principal Capabilities](feature-30-principal-capabilities.md).
- Employment endings share the exit-work-item pattern with [Feature 17 — Employment Relationships](feature-17-employment-relationships.md).

---

## UX Content, Design System & Accessibility

Portal screens for protected employment decisions are used rarely, under stress, by people who may be a complainant, a subject or a reviewer. The copy and layout must be calm, neutral and unambiguous about what is recorded, who can see it and what happens next.

**Design system and information architecture**

- Navigation: `Staff > Concerns` for the report form and My concerns; `Staff > Cases` appears only for principals with a case role; no navigation item exists for an operation that is not admitted.
- Components: MUI `Stepper` for the decision gate checklist, `Alert` for confidentiality limits, paginated MUI `Table` with status chips, `Dialog` for confirmations; tokens from the shared MUI theme (no custom colors).
- Patterns: one primary action per screen; destructive or irreversible actions (commit decision) require an explicit confirmation that restates the effect and the appeal right.

**Copy and microcopy** (plain language; every error says what happened and what to do next; never blames the user)

| Situation | Copy |
|-----------|------|
| Confidentiality notice on the report form | "What you write here is seen by a small group of reviewers. We tell you the limits before you send. Retaliation for reporting is not allowed." |
| Duplicate submission | "We already have this report. Nothing was added twice." |
| Decision blocked | "This decision cannot be recorded yet. Still needed: employee response, reasons. Nothing has changed for the employee." |
| Conflicted reviewer | "You cannot review this case because of a conflict. It has been passed to someone else. You can still see that it was reassigned." |
| Offline | "You are offline. Nothing was saved. Reconnect and try again." |
| Denied | "You do not have access to this page." |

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

- **Data classes and minimisation**: allegation text, evidence, employee responses, accommodation requests (may disclose health), compensation and national identifiers. Collect only fields a gate needs; free-text length limited; no data from attendance, grades or leave is imported into cases.
- **Lawful basis and consent**: employment-law basis varies by jurisdiction and is a counsel deliverable (LB-08 legal matrix); consent is not assumed as the basis for processing a complaint. Confidentiality limits are stated to the complainant at intake.
- **Retention and deletion**: only per approved `employment_policy_versions`; legal hold overrides; deletion is a tombstone-aware operation consistent with LB-06-F12 and the restore runbooks.
- **Subject access and export**: the employee's access to their own case file is an explicit operation with redaction of third-party data; export is a separate, currently disabled operation (OWNER-EXPORT-001).
- **Cross-border transfer**: case data resides only in the regions selected by the LB-08 transfer analysis; no model provider receives case text (AI is off for the tenant).
- **Processor obligations**: Supabase and Vercel are processors under the data-processing addendum (`docs/legal/DATA_PROCESSING_ADDENDUM.md`); no new subprocessor.
- **Audit trail**: events listed under Security, retained per the approved audit policy; access to audit is itself audited by a separate authority.
- **Links**: LB-08, LB-08-RIGHTS-INCIDENT (rights requests handled manually in release 1), LB-06-F12 (exit terms). OWNER-DOC-001-Q1 names the accountable product owner only; the accountable employment-workflow owner is a separate open appointment.

---

## Documentation & Support

Updated in the same change set (a feature is not done while any item is stale):

- `docs/architecture/RBAC.md`: employment capabilities and conflict rules.
- `docs/architecture/ROUTE_CLASSIFICATION.md`: employment routes classified portal-only and unreleased.
- `docs/admin-guide.md`: HR administrator guide (report handling, decision gates, appeal, exit checklist) written in plain language once an operation is admitted.
- `docs/incident-response.md`: suspected retaliation and wrongful disclosure runbooks.
- Training note for reviewers on conflicts and neutral recording; support route is the school administrator, then the platform operator for ids only (no case content).
- `backend/openapi.json` and the Swagger summaries/descriptions for every operation; error codes listed per operation.
- Release notes entry that states the profile status truthfully (disabled/absent versus enabled) and never claims capability the profile does not enable.

---

## Blueprint Reconciliation

BLUEPRINT.md 8.5 defines complaint, grievance, safeguarding report, investigation, finding, employment decision, appeal and restoration as distinct protected states and forbids inferring guilt or sanction from category, history, sentiment or a model, or contacting an external authority automatically; it also separates resignation, contract end, redundancy, retirement, dismissal, death and transfer, none of which has a universal age, notice or severance rule. 8.6 lists the independent evidence needed and says HR prototype routes exist in the repository but must be unavailable and not advertised until admitted. PRODUCT_SPEC turns these into 19 rows.

### BLUEPRINT.md spans behind this feature

| Candidate | Requirements | BLUEPRINT.md lines and heading | Reviewed outcome |
|-----------|--------------|--------------------------------|------------------|
| `BP-CAND-0241` | `BP-EMPLOYMENT-APPEAL-001`, `BP-EMPLOYMENT-COMPLAINT-INTAKE-001`, `BP-EMPLOYMENT-DECIDE-001`, `BP-EMPLOYMENT-FINDING-001` … | L1959-1964 (8.5 Grievance, safeguarding and exit candidate) | Staff grievances preserve distinct protected states and human judgment. |
| `BP-CAND-0242` | `BP-EMPLOYMENT-CONTRACT-END-001`, `BP-EMPLOYMENT-DEATH-CLOSE-001`, `BP-EMPLOYMENT-DISMISS-001`, `BP-EMPLOYMENT-REDUNDANCY-001` … | L1965-1970 (8.5 Grievance, safeguarding and exit candidate) | Employment endings follow the actual country and contract process. |
| `BP-CAND-0243` | `BP-EMPLOYMENT-EXIT-CUSTODY-001` | L1971-1981 (8.5 Grievance, safeguarding and exit candidate) | Exit coordinates separate security, custody, payroll and record duties. |
| `BP-CAND-0244` | `BP-EMPLOYMENT-WAGE-RIGHTS-001` | L1982-1985 (8.5 Grievance, safeguarding and exit candidate) | Debt or allegations cannot silently withhold wages or lawful records. |
| `BP-CAND-0246` | `BP-BLUEPRINT-0246-001` | L2000-2009 (8.6 Required acceptance evidence before activation) | Prototype HR/payroll routes cannot imply released or verified behavior. |

### Contradictions and their resolution

| # | BLUEPRINT.md / prototype says | PRODUCT_SPEC / owner decision / profile says | Resolution |
|---|-------------------------------|-----------------------------------------------|------------|
| C1 | Prototype `PATCH /staff/:id` allows `employment_status`, `termination_date`, `termination_reason` as plain updatable fields (`staff-update.helper.ts`, `update-staff.dto.ts`). | `BP-EMPLOYMENT-DISMISS-AC-001`, `BP-EMPLOYMENT-TERMINATION-AC-001`: a status edit or category cannot dismiss; exit types stay distinguishable. | Resolved by this spec (FR-007, FR-017, rollout step 4): the write path is closed once the transition operations are admitted; legacy values display as `LEGACY_UNVERIFIED`. |
| C2 | Prototype `DELETE /staff/:id` is documented as "the ONLY staff-termination path" and performs offboarding (roles, sessions, assignments) in one transaction. | BLUEPRINT.md 8.5: exit coordinates but does not conflate access revocation with employment decision. | Resolved: the offboarding transaction is retained as the *access-revocation work item* driven by an effective exit transition; it is no longer an employment decision. |
| C3 | BLUEPRINT.md 8.6: HR prototype routes "are not literally absent from the checked-in repository". | LB-06-F15: disabled rows are ABSENT from the production artifact. | Resolved for production by the profile build exclusion; the repository inventory remains total (admission gate A2). Conformance evidence behind containment is a separate requirement (`BP-BLUEPRINT-0246-AC-001`). |
| C4 | FIRST_SCHOOL_PORTAL_V1 section 5 lists HR records and national ID as "not collected in V1". | This feature records employment cases and decisions. | Resolved by scope: Release Status is disabled and absent; no V1 claim is made. |
| C5 | BLUEPRINT.md 8.5 gives no values for notice, severance, retirement age or consultation. | `BP-EMPLOYMENT-*-AC-001` forbid guessed notice periods and inventing succession policy. | OPEN, owner decision LB-08 (counsel in the school's jurisdiction) and a later HR profile: policy-version inputs are required before any dependent operation is enabled. |
| C6 | PRODUCT_SPEC marks the rows `APPROVED_REQUIREMENT`; BLUEPRINT.md says nothing is accepted before independent review. | `BLUEPRINT_RECONCILIATION.json` `independent_review` is null. | OPEN until the independent review lands (owner decision LB-06 subset review). Spec remains Draft. |
| C7 | The declared D3 to D5 write paths list only existing `backend/src/staff` files and specs and six existing staff pages (`LeaveManagement`, `StaffDashboard`, `StaffDetails`, `StaffDetailsEdit`, `StaffManagement` and its components); none lists `supabase/migrations`, `backend/prisma/schema.prisma`, `backend/openapi.json`, `packages/*`, new case/finding/decision/appeal services, or the "Report a concern", "My concerns" and case-workspace pages this spec requires. | The task catalogue is the graph's authority; D1 cannot rewrite it. | OPEN: write-path reconciliation by the engineering lead (same mechanism as [Feature 15](feature-15-durable-process.md) C1) before D3 starts. Until then the D4 `VITEST-CASE` anchors cover only the staff-detail status and exit-checklist criteria (dismissal, resignation, retirement, termination types, exit custody), and every case-workspace criterion is anchored in the nearest declared `backend/src/staff` spec, which is placement and not evidence that the prototype satisfies it. |

---

## Acceptance Criteria (Gherkin)

**Background** (applies to every scenario below)

*   **Given** tenant A with a standalone school S1, and tenant B with a group root and two sibling leaf schools S2 and S3, exist for isolation tests (ADR-006)
*   **And** a staff complainant E1, a subject employee E2, a conflict-checked investigator I, a finding officer F, a decision-maker D, an independent appeal reviewer R, an administrator M with a legacy ADMIN role but no case role, and a payroll officer P are authenticated
*   **And** the employment operations are enabled for the test profile and the active employment policy version supplies the gates used by the scenarios
*   **And** every protected mutation writes its audit fact in the same transaction

### US-16.1 — Record a protected complaint or safeguarding report

#### Scenario: BP-EMPLOYMENT-GRIEVANCE-AC-001: Record allegation and sentiment/history without producing
*   **Covers:** `BP-EMPLOYMENT-GRIEVANCE-001` / `BP-EMPLOYMENT-GRIEVANCE-AC-001`
*   **Given** a staff grievance exists with allegation and sentiment history
*   **When** the verification step is performed: Record allegation and sentiment/history without producing guilt/sanction/external notification
*   **Then** restricted reviewer conducts distinct investigation/decision/appeal and records confidentiality limits and retaliation protections

#### Scenario: BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001: Submitting a complaint cannot create a finding, sanction
*   **Covers:** `BP-EMPLOYMENT-COMPLAINT-INTAKE-001` / `BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001`
*   **Given** staff member E1 submits a complaint with an `intent_id`
*   **When** E1 submits the complaint twice with the same `intent_id`, and an ordinary supervisor then queries the case
*   **Then** submitting a complaint cannot create a finding, sanction or external report
*   **And** ordinary supervisors see only the permitted minimum and duplicate intake preserves one case identity

#### Scenario: BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001: An HR complaint category cannot automatically contact an external
*   **Covers:** `BP-EMPLOYMENT-SAFEGUARDING-REPORT-001` / `BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001`
*   **Given** staff member E1 files a safeguarding report that also touches an HR complaint category
*   **When** the report is recorded, the complaint category is evaluated for external contact, and a separately authorized human raises an urgent safety escalation
*   **Then** an HR complaint category cannot automatically contact an external authority
*   **And** urgent human safety escalation and lawful evidence custody remain explicit and separately authorized

---

### US-16.2 — Investigate and record a reasoned finding separately

#### Scenario: BP-EMPLOYMENT-INVESTIGATE-AC-001: Allegations, sentiment and history cannot predetermine guilt
*   **Covers:** `BP-EMPLOYMENT-INVESTIGATE-001` / `BP-EMPLOYMENT-INVESTIGATE-AC-001`
*   **Given** an investigation is opened on a case with a conflict-checked investigator I
*   **When** investigator I records the employee's response and the provenance of each evidence item while the allegation history and a sentiment indicator are visible in the case
*   **Then** allegations, sentiment and history cannot predetermine guilt
*   **And** the employee's permitted response/accommodation and evidence provenance remain attributable

#### Scenario: BP-EMPLOYMENT-FINDING-AC-001: A completed investigation or model score cannot auto-create
*   **Covers:** `BP-EMPLOYMENT-FINDING-001` / `BP-EMPLOYMENT-FINDING-AC-001`
*   **Given** an investigation is complete and a model score is available
*   **When** the investigation is marked complete and the model score is read, and a finding officer without current authority and one with current authority each attempt to record a finding
*   **Then** a completed investigation or model score cannot auto-create a finding
*   **And** current human authority, evidence version and notice are required with retained correction/appeal lineage

---

### US-16.3 — Commit a high-impact decision only through the approved process

#### Scenario: BP-EMPLOYMENT-DECIDE-AC-001: A finding/category cannot select a sanction automatically
*   **Covers:** `BP-EMPLOYMENT-DECIDE-001` / `BP-EMPLOYMENT-DECIDE-AC-001`
*   **Given** a finding exists and decision-maker D prepares a high-impact decision
*   **When** decision-maker D attempts to commit a sanction chosen from the finding category, then again with stale authority, with no employee response and with a required review unresolved
*   **Then** a finding/category cannot select a sanction automatically
*   **And** stale authority, missing employee response or unresolved required review blocks the decision while preserving case evidence

#### Scenario: BP-EMPLOYMENT-DISMISS-AC-001: A conduct category, allegation or absence does not authorize
*   **Covers:** `BP-EMPLOYMENT-DISMISS-001` / `BP-EMPLOYMENT-DISMISS-AC-001`
*   **Given** an allegation, a conduct category or an absence record exists for employee E2
*   **When** dismissal is requested for E2 from the conduct category, the allegation or the absence, and the effective transition is attempted before evidence, response or accommodation, reasons and appeal are in place
*   **Then** a conduct category, allegation or absence does not authorize dismissal
*   **And** evidence, response/accommodation, reasons and appeal remain required before the effective transition

#### Scenario: BP-EMPLOYMENT-REDUNDANCY-AC-001: A role label, cost estimate or model score cannot decide redundancy
*   **Covers:** `BP-EMPLOYMENT-REDUNDANCY-001` / `BP-EMPLOYMENT-REDUNDANCY-AC-001`
*   **Given** a cost estimate or model score proposes a redundancy for a role
*   **When** a redundancy is proposed from the role label, the cost estimate or the model score, and a decision is attempted before the configured evidence, response or accommodation, reasons and appeal gates are satisfied
*   **Then** a role label, cost estimate or model score cannot decide redundancy
*   **And** configured evidence, response/accommodation, reasons and appeal gates must be satisfied

#### Scenario: BP-EMPLOYMENT-TERMINATION-AC-001: A resignation cannot execute dismissal/severance defaults
*   **Covers:** `BP-EMPLOYMENT-TERMINATION-001` / `BP-EMPLOYMENT-TERMINATION-AC-001`
*   **Given** a resignation and an involuntary exit are both recorded for different employees
*   **When** the resignation is processed, and the involuntary exit is attempted without authorized evidence, reason, employee response or appeal
*   **Then** a resignation cannot execute dismissal/severance defaults
*   **And** involuntary exit requires authorized evidence/reason/employee response/appeal and effective policy, retaining distinguishable exit types

---

### US-16.4 — Appeal and restore without erasing history

#### Scenario: BP-EMPLOYMENT-APPEAL-AC-001: The deciding actor cannot silently self-review a conflicted appeal
*   **Covers:** `BP-EMPLOYMENT-APPEAL-001` / `BP-EMPLOYMENT-APPEAL-AC-001`
*   **Given** decision-maker D has committed a decision that employee E2 appeals
*   **When** decision-maker D attempts to open and review E2's appeal of D's own decision, and an independent reviewer then hears it
*   **Then** the deciding actor cannot silently self-review a conflicted appeal
*   **And** original finding/decision, permitted response, reasons and effective consequence remain versioned

#### Scenario: BP-EMPLOYMENT-RESTORE-AC-001: Restoration cannot erase the prior audit trail or silently recreate
*   **Covers:** `BP-EMPLOYMENT-RESTORE-001` / `BP-EMPLOYMENT-RESTORE-AC-001`
*   **Given** an appeal against a dismissal has been upheld
*   **When** the restoration is applied as a new linked transition, and the employment, access, custody and payroll remedies are reconciled one by one
*   **Then** restoration cannot erase the prior audit trail or silently recreate revoked security grants
*   **And** employment, access, custody and payroll remedies are reconciled separately

---

### US-16.5 — Process other employment endings under the actual contract

#### Scenario: BP-EMPLOYMENT-RESIGN-AC-001: A message or unexplained absence does not constitute resignation
*   **Covers:** `BP-EMPLOYMENT-RESIGN-001` / `BP-EMPLOYMENT-RESIGN-AC-001`
*   **Given** employee E2 sent a message or was absent without explanation
*   **When** the message or unexplained absence is processed, and E2's verified resignation with an effective date is then recorded
*   **Then** a message or unexplained absence does not constitute resignation
*   **And** verified employee intent, effective date and linked exit duties are preserved without guessed notice periods

#### Scenario: BP-EMPLOYMENT-CONTRACT-END-AC-001: A local clock or missing document cannot auto-dismiss
*   **Covers:** `BP-EMPLOYMENT-CONTRACT-END-001` / `BP-EMPLOYMENT-CONTRACT-END-AC-001`
*   **Given** a contract end date passes locally with a renewal or dispute pending
*   **When** the local clock passes the contract end date while the renewal or dispute is pending and the contract document is missing
*   **Then** a local clock or missing document cannot auto-dismiss
*   **And** renewal, dispute and required notice are checked against the bound contract without rewriting history

#### Scenario: BP-EMPLOYMENT-RETIRE-AC-001: An age field alone cannot terminate employment
*   **Covers:** `BP-EMPLOYMENT-RETIRE-001` / `BP-EMPLOYMENT-RETIRE-AC-001`
*   **Given** an employee's age field exceeds a common retirement age
*   **When** the age field is evaluated, and a verified retirement intent with its applicable terms is then recorded
*   **Then** an age field alone cannot terminate employment
*   **And** verified intent or lawful authority and applicable terms are retained with independent payroll/custody/access reconciliation

#### Scenario: BP-EMPLOYMENT-DEATH-CLOSE-AC-001: An unverified report cannot terminate accounts or redirect pay
*   **Covers:** `BP-EMPLOYMENT-DEATH-CLOSE-001` / `BP-EMPLOYMENT-DEATH-CLOSE-AC-001`
*   **Given** a death is reported by an unverified message
*   **When** the unverified message is processed, and a verified closure with evidence is then recorded by a separately authorized actor
*   **Then** an unverified report cannot terminate accounts or redirect pay
*   **And** evidence, appropriate confidentiality and distinct custody/payment authority are required without inventing succession policy

#### Scenario: BP-EMPLOYMENT-TRANSFER-AC-001: Changing department/school identifiers cannot transfer employment
*   **Covers:** `BP-EMPLOYMENT-TRANSFER-001` / `BP-EMPLOYMENT-TRANSFER-AC-001`
*   **Given** an employee's department or school identifier is changed
*   **When** the department or school identifier is changed, and a transfer transition with effective terms, consent and legal requirements is recorded separately
*   **Then** changing department/school identifiers cannot transfer employment terms or compensation implicitly
*   **And** effective terms, consent/legal requirements and prior history remain attributable

---

### US-16.6 — Coordinate exit duties, protect wages and contain prototype HR routes

#### Scenario: BP-EMPLOYMENT-EXIT-CUSTODY-AC-001: At effective exit revoke specified access at next boundary
*   **Covers:** `BP-EMPLOYMENT-EXIT-CUSTODY-001` / `BP-EMPLOYMENT-EXIT-CUSTODY-AC-001`
*   **Given** an exit is effective now while payroll and asset work items are open
*   **When** the exit takes effect, the employee's next protected request and a payslip request are made, and an asset, handover or retention work item is interrupted and resumed
*   **Then** at effective exit revoke specified access at next boundary, preserve authorized payslip access and indeterminate payroll recovery, and report each asset/handover/retention work item separately under interruption

#### Scenario: BP-EMPLOYMENT-WAGE-RIGHTS-AC-001: Add disputed debt/missing asset/allegation and request otherwise
*   **Covers:** `BP-EMPLOYMENT-WAGE-RIGHTS-001` / `BP-EMPLOYMENT-WAGE-RIGHTS-AC-001`
*   **Given** a disputed debt, a missing asset record and an allegation exist for employee E2
*   **When** the verification step is performed: Add disputed debt/missing asset/allegation and request otherwise permitted record/wage action
*   **Then** no automatic hold
*   **And** any lawful recovery requires separately approved purpose, reason and appeal

#### Scenario: BP-BLUEPRINT-0246-AC-001: Enumerate prototype HTTP/job/export/provider paths
*   **Covers:** `BP-BLUEPRINT-0246-001` / `BP-BLUEPRINT-0246-AC-001`
*   **Given** prototype HR and payroll HTTP, job, export and provider paths exist in the repository
*   **When** the verification step is performed: Enumerate prototype HTTP/job/export/provider paths
*   **Then** unadmitted operations deny and are not advertised
*   **And** separately require legitimate success/adverse evidence behind containment before conformance

---

## Test Coverage Map

One row per ac_map entry of every graph task (19 entries x 5 tasks = 95 rows). Anchors are the machine-readable copy in `features/anchors/BPA-EMPLOYMENT-PROTECTED-DECISIONS.json`. D1 rows are proven by the requirement-trace of this specification; D2 to D5 rows name the Jest or Vitest case that the owning task authors in its declared file. Each name is a target title: the case is added to the existing declared spec (or to a listed new file) and was not matched against titles already in the live repository, so placement in a prototype spec is not evidence that the prototype satisfies the criterion; if the owning task finds an existing test that already proves the criterion it re-titles or re-points to it. New files: `backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts`, `apps/portal/src/pages/staff/StaffDetails.test.tsx`, `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts`. A `VITEST-CASE` anchor (D4) proves only the visible projection of its criterion (what the screen shows, hides, disables and denies); the server-side clauses of the same criterion are proven by that criterion's D3 and D5 `JEST-CASE` anchors, and the criterion is VERIFIED only when all of its anchors pass.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| BP-BLUEPRINT-0246-AC-001: Enumerate prototype HTTP/job/export/provider paths | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-BLUEPRINT-0246-001` | `BP-BLUEPRINT-0246-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-APPEAL-AC-001: The deciding actor cannot silently self-review a conflicted appeal | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-APPEAL-001` | `BP-EMPLOYMENT-APPEAL-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001: Submitting a complaint cannot create a finding, sanction | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-COMPLAINT-INTAKE-001` | `BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-CONTRACT-END-AC-001: A local clock or missing document cannot auto-dismiss | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-CONTRACT-END-001` | `BP-EMPLOYMENT-CONTRACT-END-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-DEATH-CLOSE-AC-001: An unverified report cannot terminate accounts or redirect pay | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-DEATH-CLOSE-001` | `BP-EMPLOYMENT-DEATH-CLOSE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-DECIDE-AC-001: A finding/category cannot select a sanction automatically | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-DECIDE-001` | `BP-EMPLOYMENT-DECIDE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-DISMISS-AC-001: A conduct category, allegation or absence does not authorize | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-DISMISS-001` | `BP-EMPLOYMENT-DISMISS-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-EXIT-CUSTODY-AC-001: At effective exit revoke specified access at next boundary | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-EXIT-CUSTODY-001` | `BP-EMPLOYMENT-EXIT-CUSTODY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-FINDING-AC-001: A completed investigation or model score cannot auto-create | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-FINDING-001` | `BP-EMPLOYMENT-FINDING-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-GRIEVANCE-AC-001: Record allegation and sentiment/history without producing | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-GRIEVANCE-001` | `BP-EMPLOYMENT-GRIEVANCE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-INVESTIGATE-AC-001: Allegations, sentiment and history cannot predetermine guilt | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-INVESTIGATE-001` | `BP-EMPLOYMENT-INVESTIGATE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-REDUNDANCY-AC-001: A role label, cost estimate or model score cannot decide redundancy | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-REDUNDANCY-001` | `BP-EMPLOYMENT-REDUNDANCY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-RESIGN-AC-001: A message or unexplained absence does not constitute resignation | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-RESIGN-001` | `BP-EMPLOYMENT-RESIGN-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-RESTORE-AC-001: Restoration cannot erase the prior audit trail or silently recreate | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-RESTORE-001` | `BP-EMPLOYMENT-RESTORE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-RETIRE-AC-001: An age field alone cannot terminate employment | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-RETIRE-001` | `BP-EMPLOYMENT-RETIRE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001: An HR complaint category cannot automatically contact an external | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-SAFEGUARDING-REPORT-001` | `BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-TERMINATION-AC-001: A resignation cannot execute dismissal/severance defaults | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-TERMINATION-001` | `BP-EMPLOYMENT-TERMINATION-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-TRANSFER-AC-001: Changing department/school identifiers cannot transfer employment | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-TRANSFER-001` | `BP-EMPLOYMENT-TRANSFER-AC-001` | `SPEC-CASE requirement-trace` |
| BP-EMPLOYMENT-WAGE-RIGHTS-AC-001: Add disputed debt/missing asset/allegation and request otherwise | PRODUCT-D1-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-WAGE-RIGHTS-001` | `BP-EMPLOYMENT-WAGE-RIGHTS-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0246-AC-001: Enumerate prototype HTTP/job/export/provider paths | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-BLUEPRINT-0246-001` | `BP-BLUEPRINT-0246-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-BLUEPRINT-0246-AC-001: Enumerate prototype HTTP/job/export/provider paths` |
| BP-EMPLOYMENT-APPEAL-AC-001: The deciding actor cannot silently self-review a conflicted appeal | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-APPEAL-001` | `BP-EMPLOYMENT-APPEAL-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-APPEAL-AC-001: The deciding actor cannot silently self-review a conflicted appeal` |
| BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001: Submitting a complaint cannot create a finding, sanction | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-COMPLAINT-INTAKE-001` | `BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001: Submitting a complaint cannot create a finding, sanction` |
| BP-EMPLOYMENT-CONTRACT-END-AC-001: A local clock or missing document cannot auto-dismiss | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-CONTRACT-END-001` | `BP-EMPLOYMENT-CONTRACT-END-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-CONTRACT-END-AC-001: A local clock or missing document cannot auto-dismiss` |
| BP-EMPLOYMENT-DEATH-CLOSE-AC-001: An unverified report cannot terminate accounts or redirect pay | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-DEATH-CLOSE-001` | `BP-EMPLOYMENT-DEATH-CLOSE-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-DEATH-CLOSE-AC-001: An unverified report cannot terminate accounts or redirect pay` |
| BP-EMPLOYMENT-DECIDE-AC-001: A finding/category cannot select a sanction automatically | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-DECIDE-001` | `BP-EMPLOYMENT-DECIDE-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-DECIDE-AC-001: A finding/category cannot select a sanction automatically` |
| BP-EMPLOYMENT-DISMISS-AC-001: A conduct category, allegation or absence does not authorize | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-DISMISS-001` | `BP-EMPLOYMENT-DISMISS-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-DISMISS-AC-001: A conduct category, allegation or absence does not authorize` |
| BP-EMPLOYMENT-EXIT-CUSTODY-AC-001: At effective exit revoke specified access at next boundary | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-EXIT-CUSTODY-001` | `BP-EMPLOYMENT-EXIT-CUSTODY-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-EXIT-CUSTODY-AC-001: At effective exit revoke specified access at next boundary` |
| BP-EMPLOYMENT-FINDING-AC-001: A completed investigation or model score cannot auto-create | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-FINDING-001` | `BP-EMPLOYMENT-FINDING-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-FINDING-AC-001: A completed investigation or model score cannot auto-create` |
| BP-EMPLOYMENT-GRIEVANCE-AC-001: Record allegation and sentiment/history without producing | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-GRIEVANCE-001` | `BP-EMPLOYMENT-GRIEVANCE-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-GRIEVANCE-AC-001: Record allegation and sentiment/history without producing` |
| BP-EMPLOYMENT-INVESTIGATE-AC-001: Allegations, sentiment and history cannot predetermine guilt | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-INVESTIGATE-001` | `BP-EMPLOYMENT-INVESTIGATE-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-INVESTIGATE-AC-001: Allegations, sentiment and history cannot predetermine guilt` |
| BP-EMPLOYMENT-REDUNDANCY-AC-001: A role label, cost estimate or model score cannot decide redundancy | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-REDUNDANCY-001` | `BP-EMPLOYMENT-REDUNDANCY-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-REDUNDANCY-AC-001: A role label, cost estimate or model score cannot decide redundancy` |
| BP-EMPLOYMENT-RESIGN-AC-001: A message or unexplained absence does not constitute resignation | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-RESIGN-001` | `BP-EMPLOYMENT-RESIGN-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-RESIGN-AC-001: A message or unexplained absence does not constitute resignation` |
| BP-EMPLOYMENT-RESTORE-AC-001: Restoration cannot erase the prior audit trail or silently recreate | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-RESTORE-001` | `BP-EMPLOYMENT-RESTORE-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-RESTORE-AC-001: Restoration cannot erase the prior audit trail or silently recreate` |
| BP-EMPLOYMENT-RETIRE-AC-001: An age field alone cannot terminate employment | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-RETIRE-001` | `BP-EMPLOYMENT-RETIRE-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-RETIRE-AC-001: An age field alone cannot terminate employment` |
| BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001: An HR complaint category cannot automatically contact an external | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-SAFEGUARDING-REPORT-001` | `BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001: An HR complaint category cannot automatically contact an external` |
| BP-EMPLOYMENT-TERMINATION-AC-001: A resignation cannot execute dismissal/severance defaults | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-TERMINATION-001` | `BP-EMPLOYMENT-TERMINATION-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-TERMINATION-AC-001: A resignation cannot execute dismissal/severance defaults` |
| BP-EMPLOYMENT-TRANSFER-AC-001: Changing department/school identifiers cannot transfer employment | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-TRANSFER-001` | `BP-EMPLOYMENT-TRANSFER-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-TRANSFER-AC-001: Changing department/school identifiers cannot transfer employment` |
| BP-EMPLOYMENT-WAGE-RIGHTS-AC-001: Add disputed debt/missing asset/allegation and request otherwise | PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-WAGE-RIGHTS-001` | `BP-EMPLOYMENT-WAGE-RIGHTS-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-policy-helper.spec.ts::graph employment protected decisions policy helper BP-EMPLOYMENT-WAGE-RIGHTS-AC-001: Add disputed debt/missing asset/allegation and request otherwise` |
| BP-BLUEPRINT-0246-AC-001: Enumerate prototype HTTP/job/export/provider paths | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-BLUEPRINT-0246-001` | `BP-BLUEPRINT-0246-AC-001` | `JEST-CASE backend/src/staff/staff.controller.spec.ts::employment protected decisions server primitives BP-BLUEPRINT-0246-AC-001: Enumerate prototype HTTP/job/export/provider paths` |
| BP-EMPLOYMENT-APPEAL-AC-001: The deciding actor cannot silently self-review a conflicted appeal | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-APPEAL-001` | `BP-EMPLOYMENT-APPEAL-AC-001` | `JEST-CASE backend/src/staff/staff.service.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-APPEAL-AC-001: The deciding actor cannot silently self-review a conflicted appeal` |
| BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001: Submitting a complaint cannot create a finding, sanction | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-COMPLAINT-INTAKE-001` | `BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001` | `JEST-CASE backend/src/staff/staff-core.service.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001: Submitting a complaint cannot create a finding, sanction` |
| BP-EMPLOYMENT-CONTRACT-END-AC-001: A local clock or missing document cannot auto-dismiss | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-CONTRACT-END-001` | `BP-EMPLOYMENT-CONTRACT-END-AC-001` | `JEST-CASE backend/src/staff/dto/update-staff.dto.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-CONTRACT-END-AC-001: A local clock or missing document cannot auto-dismiss` |
| BP-EMPLOYMENT-DEATH-CLOSE-AC-001: An unverified report cannot terminate accounts or redirect pay | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-DEATH-CLOSE-001` | `BP-EMPLOYMENT-DEATH-CLOSE-AC-001` | `JEST-CASE backend/src/staff/staff-by-user.service.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-DEATH-CLOSE-AC-001: An unverified report cannot terminate accounts or redirect pay` |
| BP-EMPLOYMENT-DECIDE-AC-001: A finding/category cannot select a sanction automatically | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-DECIDE-001` | `BP-EMPLOYMENT-DECIDE-AC-001` | `JEST-CASE backend/src/staff/staff.service.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-DECIDE-AC-001: A finding/category cannot select a sanction automatically` |
| BP-EMPLOYMENT-DISMISS-AC-001: A conduct category, allegation or absence does not authorize | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-DISMISS-001` | `BP-EMPLOYMENT-DISMISS-AC-001` | `JEST-CASE backend/src/staff/staff-offboarding.helper.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-DISMISS-AC-001: A conduct category, allegation or absence does not authorize` |
| BP-EMPLOYMENT-EXIT-CUSTODY-AC-001: At effective exit revoke specified access at next boundary | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-EXIT-CUSTODY-001` | `BP-EMPLOYMENT-EXIT-CUSTODY-AC-001` | `JEST-CASE backend/src/staff/staff-offboarding.helper.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-EXIT-CUSTODY-AC-001: At effective exit revoke specified access at next boundary` |
| BP-EMPLOYMENT-FINDING-AC-001: A completed investigation or model score cannot auto-create | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-FINDING-001` | `BP-EMPLOYMENT-FINDING-AC-001` | `JEST-CASE backend/src/staff/staff.service.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-FINDING-AC-001: A completed investigation or model score cannot auto-create` |
| BP-EMPLOYMENT-GRIEVANCE-AC-001: Record allegation and sentiment/history without producing | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-GRIEVANCE-001` | `BP-EMPLOYMENT-GRIEVANCE-AC-001` | `JEST-CASE backend/src/staff/staff-core.service.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-GRIEVANCE-AC-001: Record allegation and sentiment/history without producing` |
| BP-EMPLOYMENT-INVESTIGATE-AC-001: Allegations, sentiment and history cannot predetermine guilt | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-INVESTIGATE-001` | `BP-EMPLOYMENT-INVESTIGATE-AC-001` | `JEST-CASE backend/src/staff/staff.service.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-INVESTIGATE-AC-001: Allegations, sentiment and history cannot predetermine guilt` |
| BP-EMPLOYMENT-REDUNDANCY-AC-001: A role label, cost estimate or model score cannot decide redundancy | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-REDUNDANCY-001` | `BP-EMPLOYMENT-REDUNDANCY-AC-001` | `JEST-CASE backend/src/staff/staff.service.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-REDUNDANCY-AC-001: A role label, cost estimate or model score cannot decide redundancy` |
| BP-EMPLOYMENT-RESIGN-AC-001: A message or unexplained absence does not constitute resignation | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-RESIGN-001` | `BP-EMPLOYMENT-RESIGN-AC-001` | `JEST-CASE backend/src/staff/staff-core-crud.service.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-RESIGN-AC-001: A message or unexplained absence does not constitute resignation` |
| BP-EMPLOYMENT-RESTORE-AC-001: Restoration cannot erase the prior audit trail or silently recreate | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-RESTORE-001` | `BP-EMPLOYMENT-RESTORE-AC-001` | `JEST-CASE backend/src/staff/staff.service.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-RESTORE-AC-001: Restoration cannot erase the prior audit trail or silently recreate` |
| BP-EMPLOYMENT-RETIRE-AC-001: An age field alone cannot terminate employment | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-RETIRE-001` | `BP-EMPLOYMENT-RETIRE-AC-001` | `JEST-CASE backend/src/staff/staff-core-crud.service.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-RETIRE-AC-001: An age field alone cannot terminate employment` |
| BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001: An HR complaint category cannot automatically contact an external | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-SAFEGUARDING-REPORT-001` | `BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001` | `JEST-CASE backend/src/staff/staff-core.service.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001: An HR complaint category cannot automatically contact an external` |
| BP-EMPLOYMENT-TERMINATION-AC-001: A resignation cannot execute dismissal/severance defaults | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-TERMINATION-001` | `BP-EMPLOYMENT-TERMINATION-AC-001` | `JEST-CASE backend/src/staff/staff-offboarding.helper.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-TERMINATION-AC-001: A resignation cannot execute dismissal/severance defaults` |
| BP-EMPLOYMENT-TRANSFER-AC-001: Changing department/school identifiers cannot transfer employment | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-TRANSFER-001` | `BP-EMPLOYMENT-TRANSFER-AC-001` | `JEST-CASE backend/src/staff/staff-offboarding.organization-scope.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-TRANSFER-AC-001: Changing department/school identifiers cannot transfer employment` |
| BP-EMPLOYMENT-WAGE-RIGHTS-AC-001: Add disputed debt/missing asset/allegation and request otherwise | PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-WAGE-RIGHTS-001` | `BP-EMPLOYMENT-WAGE-RIGHTS-AC-001` | `JEST-CASE backend/src/staff/leave/leave-balance.service.spec.ts::employment protected decisions server primitives BP-EMPLOYMENT-WAGE-RIGHTS-AC-001: Add disputed debt/missing asset/allegation and request otherwise` |
| BP-BLUEPRINT-0246-AC-001: Enumerate prototype HTTP/job/export/provider paths | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-BLUEPRINT-0246-001` | `BP-BLUEPRINT-0246-AC-001` | `JEST-CASE backend/src/staff/staff.controller.spec.ts::employment protected decisions joined journey BP-BLUEPRINT-0246-AC-001: Enumerate prototype HTTP/job/export/provider paths` |
| BP-EMPLOYMENT-APPEAL-AC-001: The deciding actor cannot silently self-review a conflicted appeal | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-APPEAL-001` | `BP-EMPLOYMENT-APPEAL-AC-001` | `JEST-CASE backend/src/staff/staff.controller.spec.ts::employment protected decisions joined journey BP-EMPLOYMENT-APPEAL-AC-001: The deciding actor cannot silently self-review a conflicted appeal` |
| BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001: Submitting a complaint cannot create a finding, sanction | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-COMPLAINT-INTAKE-001` | `BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001` | `JEST-CASE backend/src/staff/staff.controller.spec.ts::employment protected decisions joined journey BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001: Submitting a complaint cannot create a finding, sanction` |
| BP-EMPLOYMENT-CONTRACT-END-AC-001: A local clock or missing document cannot auto-dismiss | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-CONTRACT-END-001` | `BP-EMPLOYMENT-CONTRACT-END-AC-001` | `JEST-CASE backend/src/staff/staff.controller.spec.ts::employment protected decisions joined journey BP-EMPLOYMENT-CONTRACT-END-AC-001: A local clock or missing document cannot auto-dismiss` |
| BP-EMPLOYMENT-DEATH-CLOSE-AC-001: An unverified report cannot terminate accounts or redirect pay | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-DEATH-CLOSE-001` | `BP-EMPLOYMENT-DEATH-CLOSE-AC-001` | `JEST-CASE backend/src/staff/staff-by-user.controller.spec.ts::employment protected decisions joined journey BP-EMPLOYMENT-DEATH-CLOSE-AC-001: An unverified report cannot terminate accounts or redirect pay` |
| BP-EMPLOYMENT-DECIDE-AC-001: A finding/category cannot select a sanction automatically | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-DECIDE-001` | `BP-EMPLOYMENT-DECIDE-AC-001` | `JEST-CASE backend/src/staff/staff.controller.spec.ts::employment protected decisions joined journey BP-EMPLOYMENT-DECIDE-AC-001: A finding/category cannot select a sanction automatically` |
| BP-EMPLOYMENT-DISMISS-AC-001: A conduct category, allegation or absence does not authorize | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-DISMISS-001` | `BP-EMPLOYMENT-DISMISS-AC-001` | `VITEST-CASE apps/portal/src/pages/staff/StaffDetails.test.tsx::StaffDetails protected employment journey BP-EMPLOYMENT-DISMISS-AC-001: A conduct category, allegation or absence does not authorize` |
| BP-EMPLOYMENT-EXIT-CUSTODY-AC-001: At effective exit revoke specified access at next boundary | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-EXIT-CUSTODY-001` | `BP-EMPLOYMENT-EXIT-CUSTODY-AC-001` | `VITEST-CASE apps/portal/src/pages/staff/StaffDetails.test.tsx::StaffDetails protected employment journey BP-EMPLOYMENT-EXIT-CUSTODY-AC-001: At effective exit revoke specified access at next boundary` |
| BP-EMPLOYMENT-FINDING-AC-001: A completed investigation or model score cannot auto-create | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-FINDING-001` | `BP-EMPLOYMENT-FINDING-AC-001` | `JEST-CASE backend/src/staff/staff.controller.spec.ts::employment protected decisions joined journey BP-EMPLOYMENT-FINDING-AC-001: A completed investigation or model score cannot auto-create` |
| BP-EMPLOYMENT-GRIEVANCE-AC-001: Record allegation and sentiment/history without producing | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-GRIEVANCE-001` | `BP-EMPLOYMENT-GRIEVANCE-AC-001` | `JEST-CASE backend/src/staff/staff.controller.spec.ts::employment protected decisions joined journey BP-EMPLOYMENT-GRIEVANCE-AC-001: Record allegation and sentiment/history without producing` |
| BP-EMPLOYMENT-INVESTIGATE-AC-001: Allegations, sentiment and history cannot predetermine guilt | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-INVESTIGATE-001` | `BP-EMPLOYMENT-INVESTIGATE-AC-001` | `JEST-CASE backend/src/staff/staff.controller.spec.ts::employment protected decisions joined journey BP-EMPLOYMENT-INVESTIGATE-AC-001: Allegations, sentiment and history cannot predetermine guilt` |
| BP-EMPLOYMENT-REDUNDANCY-AC-001: A role label, cost estimate or model score cannot decide redundancy | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-REDUNDANCY-001` | `BP-EMPLOYMENT-REDUNDANCY-AC-001` | `JEST-CASE backend/src/staff/staff.controller.spec.ts::employment protected decisions joined journey BP-EMPLOYMENT-REDUNDANCY-AC-001: A role label, cost estimate or model score cannot decide redundancy` |
| BP-EMPLOYMENT-RESIGN-AC-001: A message or unexplained absence does not constitute resignation | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-RESIGN-001` | `BP-EMPLOYMENT-RESIGN-AC-001` | `VITEST-CASE apps/portal/src/pages/staff/StaffDetails.test.tsx::StaffDetails protected employment journey BP-EMPLOYMENT-RESIGN-AC-001: A message or unexplained absence does not constitute resignation` |
| BP-EMPLOYMENT-RESTORE-AC-001: Restoration cannot erase the prior audit trail or silently recreate | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-RESTORE-001` | `BP-EMPLOYMENT-RESTORE-AC-001` | `JEST-CASE backend/src/staff/staff.controller.spec.ts::employment protected decisions joined journey BP-EMPLOYMENT-RESTORE-AC-001: Restoration cannot erase the prior audit trail or silently recreate` |
| BP-EMPLOYMENT-RETIRE-AC-001: An age field alone cannot terminate employment | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-RETIRE-001` | `BP-EMPLOYMENT-RETIRE-AC-001` | `VITEST-CASE apps/portal/src/pages/staff/StaffDetails.test.tsx::StaffDetails protected employment journey BP-EMPLOYMENT-RETIRE-AC-001: An age field alone cannot terminate employment` |
| BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001: An HR complaint category cannot automatically contact an external | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-SAFEGUARDING-REPORT-001` | `BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001` | `JEST-CASE backend/src/staff/staff.controller.spec.ts::employment protected decisions joined journey BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001: An HR complaint category cannot automatically contact an external` |
| BP-EMPLOYMENT-TERMINATION-AC-001: A resignation cannot execute dismissal/severance defaults | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-TERMINATION-001` | `BP-EMPLOYMENT-TERMINATION-AC-001` | `VITEST-CASE apps/portal/src/pages/staff/StaffDetails.test.tsx::StaffDetails protected employment journey BP-EMPLOYMENT-TERMINATION-AC-001: A resignation cannot execute dismissal/severance defaults` |
| BP-EMPLOYMENT-TRANSFER-AC-001: Changing department/school identifiers cannot transfer employment | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-TRANSFER-001` | `BP-EMPLOYMENT-TRANSFER-AC-001` | `JEST-CASE backend/src/staff/staff-hod.controller.spec.ts::employment protected decisions joined journey BP-EMPLOYMENT-TRANSFER-AC-001: Changing department/school identifiers cannot transfer employment` |
| BP-EMPLOYMENT-WAGE-RIGHTS-AC-001: Add disputed debt/missing asset/allegation and request otherwise | PRODUCT-D4-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-WAGE-RIGHTS-001` | `BP-EMPLOYMENT-WAGE-RIGHTS-AC-001` | `JEST-CASE backend/src/staff/leave/leave.controller.spec.ts::employment protected decisions joined journey BP-EMPLOYMENT-WAGE-RIGHTS-AC-001: Add disputed debt/missing asset/allegation and request otherwise` |
| BP-BLUEPRINT-0246-AC-001: Enumerate prototype HTTP/job/export/provider paths | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-BLUEPRINT-0246-001` | `BP-BLUEPRINT-0246-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-BLUEPRINT-0246-AC-001: Enumerate prototype HTTP/job/export/provider paths` |
| BP-EMPLOYMENT-APPEAL-AC-001: The deciding actor cannot silently self-review a conflicted appeal | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-APPEAL-001` | `BP-EMPLOYMENT-APPEAL-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-APPEAL-AC-001: The deciding actor cannot silently self-review a conflicted appeal` |
| BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001: Submitting a complaint cannot create a finding, sanction | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-COMPLAINT-INTAKE-001` | `BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001: Submitting a complaint cannot create a finding, sanction` |
| BP-EMPLOYMENT-CONTRACT-END-AC-001: A local clock or missing document cannot auto-dismiss | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-CONTRACT-END-001` | `BP-EMPLOYMENT-CONTRACT-END-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-CONTRACT-END-AC-001: A local clock or missing document cannot auto-dismiss` |
| BP-EMPLOYMENT-DEATH-CLOSE-AC-001: An unverified report cannot terminate accounts or redirect pay | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-DEATH-CLOSE-001` | `BP-EMPLOYMENT-DEATH-CLOSE-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-DEATH-CLOSE-AC-001: An unverified report cannot terminate accounts or redirect pay` |
| BP-EMPLOYMENT-DECIDE-AC-001: A finding/category cannot select a sanction automatically | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-DECIDE-001` | `BP-EMPLOYMENT-DECIDE-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-DECIDE-AC-001: A finding/category cannot select a sanction automatically` |
| BP-EMPLOYMENT-DISMISS-AC-001: A conduct category, allegation or absence does not authorize | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-DISMISS-001` | `BP-EMPLOYMENT-DISMISS-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-DISMISS-AC-001: A conduct category, allegation or absence does not authorize` |
| BP-EMPLOYMENT-EXIT-CUSTODY-AC-001: At effective exit revoke specified access at next boundary | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-EXIT-CUSTODY-001` | `BP-EMPLOYMENT-EXIT-CUSTODY-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-EXIT-CUSTODY-AC-001: At effective exit revoke specified access at next boundary` |
| BP-EMPLOYMENT-FINDING-AC-001: A completed investigation or model score cannot auto-create | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-FINDING-001` | `BP-EMPLOYMENT-FINDING-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-FINDING-AC-001: A completed investigation or model score cannot auto-create` |
| BP-EMPLOYMENT-GRIEVANCE-AC-001: Record allegation and sentiment/history without producing | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-GRIEVANCE-001` | `BP-EMPLOYMENT-GRIEVANCE-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-GRIEVANCE-AC-001: Record allegation and sentiment/history without producing` |
| BP-EMPLOYMENT-INVESTIGATE-AC-001: Allegations, sentiment and history cannot predetermine guilt | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-INVESTIGATE-001` | `BP-EMPLOYMENT-INVESTIGATE-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-INVESTIGATE-AC-001: Allegations, sentiment and history cannot predetermine guilt` |
| BP-EMPLOYMENT-REDUNDANCY-AC-001: A role label, cost estimate or model score cannot decide redundancy | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-REDUNDANCY-001` | `BP-EMPLOYMENT-REDUNDANCY-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-REDUNDANCY-AC-001: A role label, cost estimate or model score cannot decide redundancy` |
| BP-EMPLOYMENT-RESIGN-AC-001: A message or unexplained absence does not constitute resignation | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-RESIGN-001` | `BP-EMPLOYMENT-RESIGN-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-RESIGN-AC-001: A message or unexplained absence does not constitute resignation` |
| BP-EMPLOYMENT-RESTORE-AC-001: Restoration cannot erase the prior audit trail or silently recreate | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-RESTORE-001` | `BP-EMPLOYMENT-RESTORE-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-RESTORE-AC-001: Restoration cannot erase the prior audit trail or silently recreate` |
| BP-EMPLOYMENT-RETIRE-AC-001: An age field alone cannot terminate employment | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-RETIRE-001` | `BP-EMPLOYMENT-RETIRE-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-RETIRE-AC-001: An age field alone cannot terminate employment` |
| BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001: An HR complaint category cannot automatically contact an external | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-SAFEGUARDING-REPORT-001` | `BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001: An HR complaint category cannot automatically contact an external` |
| BP-EMPLOYMENT-TERMINATION-AC-001: A resignation cannot execute dismissal/severance defaults | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-TERMINATION-001` | `BP-EMPLOYMENT-TERMINATION-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-TERMINATION-AC-001: A resignation cannot execute dismissal/severance defaults` |
| BP-EMPLOYMENT-TRANSFER-AC-001: Changing department/school identifiers cannot transfer employment | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-TRANSFER-001` | `BP-EMPLOYMENT-TRANSFER-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-TRANSFER-AC-001: Changing department/school identifiers cannot transfer employment` |
| BP-EMPLOYMENT-WAGE-RIGHTS-AC-001: Add disputed debt/missing asset/allegation and request otherwise | PRODUCT-D5-BPA-EMPLOYMENT-PROTECTED-DECISIONS | `BP-EMPLOYMENT-WAGE-RIGHTS-001` | `BP-EMPLOYMENT-WAGE-RIGHTS-AC-001` | `JEST-CASE backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts::employment protected decisions acceptance BP-EMPLOYMENT-WAGE-RIGHTS-AC-001: Add disputed debt/missing asset/allegation and request otherwise` |

---

## Agent implementation request

Copy when asking Cursor or Claude Code to implement this feature (`@` this file):

```text
Implement Feature 16 from @features/feature-16-employment-protected-decisions.md on branch `feature/16-employment-protected-decisions`.

Graph tasks in order: PRODUCT-D2-BPA-EMPLOYMENT-PROTECTED-DECISIONS (non-activating policy-input helper: gate checklist schema and state-machine table), D3 (server primitives in backend/src/staff), D4 (joined portal and controller journeys), D5 (acceptance and adverse cases). Author or re-point each anchor of @features/anchors/BPA-EMPLOYMENT-PROTECTED-DECISIONS.json in its declared file; new files are listed in the Test Coverage Map.
Layer order: migrations (RLS, tenant_id, organization_id) -> Prisma models -> DTOs with class-validator and Swagger -> services with tenant + school + case-role + conflict predicates -> controllers (capability guards, idempotency, rate limits) -> swagger export -> generated clients -> portal (MUI) -> tests. Reuse the offboarding transaction as the access-revocation work item; close the free-form employment_status write path in the contract step.
No country-specific rule may be hard-coded. No decision may be derived from category, history, sentiment, absence, age or a score. Respect god-file caps (service <= 200 lines, controller <= 150, portal src <= 300). Run the canonical backend verification and prove each guard by mutation. Do not implement behavior not in this spec.
```

**Reference updates for this feature:** `docs/architecture/RBAC.md` (employment capabilities), `docs/architecture/ROUTE_CLASSIFICATION.md`, `backend/openapi.json`.

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-EMPLOYMENT-PROTECTED-DECISIONS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-EMPLOYMENT-PROTECTED-DECISIONS`: `backend/src/staff/employment-protected-decisions.controller.ts`, `backend/src/staff/employment-protected-decisions.helper.ts`, `backend/src/staff/dto/employment-protected-decisions.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] the free-form employment status write path is closed or provably unreachable once operations are admitted
- [ ] a state-machine test covers the full transition table and proves no request advances two protected states
- [ ] each mutation target in Testing Strategy (conflict check, `reviewer_id <> decided_by`, gate-row requirement, finding-from-investigation, legacy status write, wage guard reading case tables) recorded as revert -> anchor fails -> restore -> anchor passes
- [ ] `bash scripts/ci-local-gates.sh` green and the canonical backend receipt `check` current for the exact tree (coverage 99/99/99/81)
- [ ] log/metric/trace/audit scan finds no allegation, evidence, response, accommodation or compensation text; every authorization denial is logged by operation id and scope class only
- [ ] every read and workflow operation in API Requirements (case workspace, evidence, role assignment, waiver, escalation, correction, supervisor signal, own file) has its happy, denial, conflict and pagination tests; every `BP-GLOBAL-AC` A cell has evidence
- [ ] counsel-supplied policy values are present, or the dependent operations remain disabled and documented as such
- [ ] the OPEN write-path reconciliation recorded in Blueprint Reconciliation (C7) is closed by the engineering lead before D3 starts, or the affected anchors stay labelled as placement in declared files

---

## Out of Scope

- Contracts, assignments, probation and employment relationships: [Feature 17 — Employment Relationships](feature-17-employment-relationships.md).
- Payroll calculation, deductions and bank export: [Feature 29 — Payroll](feature-29-payroll.md).
- Leave, time and work scheduling: [Feature 43 — Work and Leave](feature-43-work-and-leave.md).
- Recruitment, screening and onboarding: [Feature 32 — Recruitment](feature-32-recruitment.md).
- Learner counseling and safeguarding evidence: [Feature 10 — Counseling](feature-10-counseling.md).
- Role and grant issuance and delegation ceilings: [Feature 30 — Principal Capabilities](feature-30-principal-capabilities.md).
- Automatic external reporting to authorities (explicitly forbidden; human escalation only).
- Native (Flutter) HR surfaces and any offline copy of case content.
- Student conduct due process (a separate family).

---

## Release Status

| Row | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|-----|----------------------------------|-------|
| The 18 `BP-EMPLOYMENT-*` rows and `BP-BLUEPRINT-0246-001` | **Disabled and absent** (full-scope proposal rows; not in list A, B or C) | The profile collects no HR records (section 5) and names no HR or payroll operation; absence per LB-06-F15. |
| Prototype staff termination edits | Containment only | Not claimed as enabled; closure of the free-form status path is a precondition of any HR profile. |
| Waiting on owner decisions | LB-08 (jurisdiction policy), appointment of the accountable employment-workflow owner (no decision id yet; OWNER-DOC-001-Q1 covers the product owner only), LB-06 subset review, ADR-007 acceptance | Activation also needs payroll and employment-relationship features. |
| Post-launch | A later HR/specialist profile | Native HR surfaces are separate later rows. |

**Activation blockers from the register (generated).** 19 of the 19 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature: **only for the scope the release profile enables**; every other row ends at `VERIFIED` or `FIXED-NOT-LIVE` with a named owner action, and nothing below manufactures approval, deployment or production evidence.

### 1. Specification integrity

**Evidence that this spec is the correct, current, complete-enough expression of the intended outcome** (read on 2026-10-09 from the working copy):

- PRODUCT_SPEC rows `BP-EMPLOYMENT-*` (18 rows) and `BP-BLUEPRINT-0246-001`, with their 19 acceptance criteria, were read; FIRST_SCHOOL_PORTAL_V1 section 5 (HR records not collected) and section 2 (actors) were read.
- BLUEPRINT.md 8.5 and 8.6 (lines 1955 to 2012) and reconciled candidates BP-CAND-0241 to 0244 and 0246 were read.
- Owner decisions LB-04, LB-06-F15, LB-06-F12 (exit terms), LB-08 (counsel) and OWNER-GRANT-001 were read.
- Observed implementation: `PATCH /staff/:id` field allowlist (`employment_status`, `termination_date`, `termination_reason`), the offboarding transaction in `staff-offboarding.helper.ts`, leave module, and the portal `StaffDetails`/`StaffManagement` pages were inspected as inventory.
- Trace completeness: 19 PRODUCT_SPEC requirements, 19 acceptance criteria and 5 reviewed Blueprint candidates are all reachable from a story, a functional requirement, a Gherkin scenario and five anchor rows (the checker `features/check_specs.py` verifies ids, anchors and write-path membership).
- Status honesty: `canonical_blueprint_admission` is false for every requirement decision and `independent_review` is null in `BLUEPRINT_RECONCILIATION.json`, so this spec is `Draft`; it does not approve the requirements it traces.

**Falsifiers** (evidence that would prove this specification wrong, each with the action it triggers)

- If counsel states that a country requires a statutory step this process model lacks (for example a mandatory conciliation body), the gate checklist and state machine are incomplete.
- If small-school workflows show no unconflicted reviewer is ever available, the reviewer model needs an external-reviewer capability before activation.
- If an observed HR practice treats a verbal resignation as valid, the "verified intent" definition must be revisited with the owner and counsel.
- If any shortcut in the forbidden matrix changes employment state in a test, the corresponding FR is not implemented and the anchor correctly fails.
- Any contradiction row marked OPEN in Blueprint Reconciliation that is resolved against this text returns the work to the earliest affected phase (specification) before any anchor is made green.

### 2. Implementation conformance

Requirement to recovery chain (decision ids from `BLUEPRINT_REQUIREMENT_DECISIONS.json`; signals and recovery controls from the source scenarios in `PRODUCT_DEVELOPMENT_PLAN.md`):

| Requirement | ACs | Decision | Implementation boundary (D3/D4) | Independent evidence (D5 anchor file) | Production signal | Recovery control |
|-------------|-----|----------|----------------------------------|----------------------------------------|-------------------|------------------|
| `BP-BLUEPRINT-0246-001` | 1 | `DECISION::BP-BLUEPRINT-0246-001` | `backend/src/staff/staff.controller.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | prototype availability claim | Keep activation disabled and restore missing atomic backlog |
| `BP-EMPLOYMENT-APPEAL-001` | 1 | `DECISION::BP-EMPLOYMENT-APPEAL-001` | `backend/src/staff/staff.service.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unauthorized allegation disclosure/automatic sanction | Contain case access and invoke approved manual protection |
| `BP-EMPLOYMENT-COMPLAINT-INTAKE-001` | 1 | `DECISION::BP-EMPLOYMENT-COMPLAINT-INTAKE-001` | `backend/src/staff/staff-core.service.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unauthorized allegation disclosure/automatic sanction | Contain case access and invoke approved manual protection |
| `BP-EMPLOYMENT-CONTRACT-END-001` | 1 | `DECISION::BP-EMPLOYMENT-CONTRACT-END-001` | `backend/src/staff/dto/update-staff.dto.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unsupported exit/default rule | Hold adverse transition and use qualified review |
| `BP-EMPLOYMENT-DEATH-CLOSE-001` | 1 | `DECISION::BP-EMPLOYMENT-DEATH-CLOSE-001` | `backend/src/staff/staff-by-user.service.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unsupported exit/default rule | Hold adverse transition and use qualified review |
| `BP-EMPLOYMENT-DECIDE-001` | 1 | `DECISION::BP-EMPLOYMENT-DECIDE-001` | `backend/src/staff/staff.service.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unauthorized allegation disclosure/automatic sanction | Contain case access and invoke approved manual protection |
| `BP-EMPLOYMENT-DISMISS-001` | 1 | `DECISION::BP-EMPLOYMENT-DISMISS-001` | `backend/src/staff/staff-offboarding.helper.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unsupported exit/default rule | Hold adverse transition and use qualified review |
| `BP-EMPLOYMENT-EXIT-CUSTODY-001` | 1 | `DECISION::BP-EMPLOYMENT-EXIT-CUSTODY-001` | `backend/src/staff/staff-offboarding.helper.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | access past exit or stranded exit work | Durable revocation plus scoped handover/reconciliation |
| `BP-EMPLOYMENT-FINDING-001` | 1 | `DECISION::BP-EMPLOYMENT-FINDING-001` | `backend/src/staff/staff.service.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unauthorized allegation disclosure/automatic sanction | Contain case access and invoke approved manual protection |
| `BP-EMPLOYMENT-GRIEVANCE-001` | 1 | `DECISION::BP-EMPLOYMENT-GRIEVANCE-001` | `backend/src/staff/staff-core.service.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unauthorized allegation disclosure/automatic sanction | Contain case access and invoke approved manual protection |
| `BP-EMPLOYMENT-INVESTIGATE-001` | 1 | `DECISION::BP-EMPLOYMENT-INVESTIGATE-001` | `backend/src/staff/staff.service.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unauthorized allegation disclosure/automatic sanction | Contain case access and invoke approved manual protection |
| `BP-EMPLOYMENT-REDUNDANCY-001` | 1 | `DECISION::BP-EMPLOYMENT-REDUNDANCY-001` | `backend/src/staff/staff.service.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unsupported exit/default rule | Hold adverse transition and use qualified review |
| `BP-EMPLOYMENT-RESIGN-001` | 1 | `DECISION::BP-EMPLOYMENT-RESIGN-001` | `backend/src/staff/staff-core-crud.service.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unsupported exit/default rule | Hold adverse transition and use qualified review |
| `BP-EMPLOYMENT-RESTORE-001` | 1 | `DECISION::BP-EMPLOYMENT-RESTORE-001` | `backend/src/staff/staff.service.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unauthorized allegation disclosure/automatic sanction | Contain case access and invoke approved manual protection |
| `BP-EMPLOYMENT-RETIRE-001` | 1 | `DECISION::BP-EMPLOYMENT-RETIRE-001` | `backend/src/staff/staff-core-crud.service.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unsupported exit/default rule | Hold adverse transition and use qualified review |
| `BP-EMPLOYMENT-SAFEGUARDING-REPORT-001` | 1 | `DECISION::BP-EMPLOYMENT-SAFEGUARDING-REPORT-001` | `backend/src/staff/staff-core.service.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unauthorized allegation disclosure/automatic sanction | Contain case access and invoke approved manual protection |
| `BP-EMPLOYMENT-TERMINATION-001` | 1 | `DECISION::BP-EMPLOYMENT-TERMINATION-001` | `backend/src/staff/staff-offboarding.helper.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unsupported exit/default rule | Hold adverse transition and use qualified review |
| `BP-EMPLOYMENT-TRANSFER-001` | 1 | `DECISION::BP-EMPLOYMENT-TRANSFER-001` | `backend/src/staff/staff-offboarding.organization-scope.spec.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unsupported exit/default rule | Hold adverse transition and use qualified review |
| `BP-EMPLOYMENT-WAGE-RIGHTS-001` | 1 | `DECISION::BP-EMPLOYMENT-WAGE-RIGHTS-001` | `backend/src/staff/leave/leave-balance.service.ts` | `backend/src/common/graph-employment-protected-decisions-acceptance.spec.ts` | unsupported wage/document hold | Remove automatic block and route lawful recovery separately |

**Detect, contain, reverse if wrong**

- **Detect**: `employment_decision_refused_total{missing_gate}`, `employment_stale_authority_total`, exit work-item age, decisions without gate rows (must be zero).
- **Contain**: per-operation profile gate; capability and case-role revocation effective on the next request; emergency disable stops new transitions; access revocation at the next protected boundary.
- **Reverse**: appeal and restoration create new linked transitions (never deletion); roll back the artifact if a defect is in the code; wage and record access is never held by case state.
- Mutation proof per guard (revert, watch the anchor fail, restore, watch it pass) is recorded in the round entry of `scripts/masterpiece/state.json` with its `spec_clauses`; a superset check never clears an adverse module on its own.
- Convergence follows the workflow: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H: ledger integrity, a current Tier A receipt bound to H, and zero open critical-category hypotheses. Repeat counts and zero-finding sweeps are not stopping conditions; learning may change this contract only before the frozen zero anchor.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2 gate-schema/state-machine helper, D3 services in `backend/src/staff`, D4 controller and portal journeys merged; legacy status write path closed. |
| VERIFIED | All 95 anchors green on the exact tree; forbidden shortcut matrix leaves state unchanged; log scan clean; mutation proofs recorded. |
| CODE-CONVERGED | Frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H with no finding in staff employment code. |
| RELEASE-READY | Counsel policy values present, accountable owner named, payroll and employment-relationship features verified, signed profile listing the operations. Not achievable under FIRST_SCHOOL_PORTAL_V1. |
| PRODUCTION-COMPLETE | Deployed under an enabling HR profile; intake, decision and exit journeys healthy through the observation window; reconciliation-age signals owned. Not applicable to the first profile. |

**Owned follow-ups (nothing is `FIXED-NOT-LIVE` without a named owner action)**

- Owner/counsel (LB-08): country-specific notice, consultation, appeal and retention rules for the first HR profile.
- Product owner (through the future HR profile row): appoint the accountable owner for employment workflows (OWNER-DOC-001-Q1 covers the product owner only) and decide the external-reviewer arrangement for small schools.
- Product owner: schedule the HR profile after FIRST_SCHOOL_PORTAL_V1; until then no employment-decision success path is claimed.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## PROVISIONAL 2026-12-23: reading the current employment transition (J082) is not built

Safest default, pending the owner: no read route is added and the staff detail field keeps saying "Not available". The provisional grant table (branch `docs/owner-grant-001-provisional-20261223` at `a43d35e025`, line 886) proposes `employment.transition.record` as a named grant, MFA required, and has no `employment.exit.read` row. Neither id is in the school capability catalogue, and the code still maps both to role labels, so no grant holder is admitted today. Which row is "current" (future-dated, restoration) and who may read it are open. Details: `docs/evidence/cloud-screens-people-report.json`.

**PROVISIONAL (J082, 2026-12-31).** `GET /staff/{id}/employment-transitions/current` answers the transition of that staff member with the latest effective date that is not after today in the tenant's timezone (INV-TIME-001), or `current: null`. Only a stored school grant of `employment.exit.read` (no second factor) admits it; no role label does. A staff member outside the granted schools is not found. The operation is listed on the pending requirement `BP-EMPLOYMENT-CURRENTREAD-001` and is on no release list.

**PROVISIONAL (J082 way in, 2026-12-31).** A holder of only the stored `employment.exit.read` grant reaches the field through its own screen `/employment/current-transition`, never through the role-gated staff record, whose readers are unchanged.

- **AC-J082-1:** `GET /employment-exit/staff` answers, for a stored grant holder, the not-deleted staff of the granted schools in the session tenant as `{id, staff_number, full_name}` and a keyset cursor, at most 100 per page; no other staff column is selected. A person without the grant, a holder at another school or tenant, and a support session are refused or see no row of that school.
- **AC-J082-2:** the operation is listed on the pending requirement `BP-EMPLOYMENT-EXITSUBJECTLIST-001` (ledger BM-242), is on no release list and is refused in a release-restricted runtime.
- **AC-J082-3:** the screen is in the menu for a holder of the grant and for nobody without it; the staff member is picked from the list (no typed id); a failed read says "Could not load. Try again." with a retry and is never shown as no staff or no transition.
